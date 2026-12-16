
import { db } from '../database/db';
import exifr from 'exifr';

// =========================================
// OWNER VALIDATION
// =========================================

function requireOwner(ownerId) {
  if (!ownerId) {
    throw new Error('Your local CHERRY account is missing.');
  }

  return ownerId;
}

// =========================================
// EXIF DATE PARSING
// =========================================

function parseExifDate(value) {
  if (!value) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === 'string') {
    // EXIF format: YYYY:MM:DD HH:mm:ss
    const match = value.match(
      /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/
    );

    if (match) {
      const [, year, month, day, hour, minute, second] = match;

      const date = new Date(
        Number(year),
        Number(month) - 1,
        Number(day),
        Number(hour),
        Number(minute),
        Number(second)
      );

      return Number.isNaN(date.getTime()) ? null : date;
    }
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

// =========================================
// EXIF METADATA EXTRACTION
// =========================================

async function extractExifMetadata(file) {
  try {
    const [exifResult, gpsResult] = await Promise.allSettled([
      exifr.parse(file),
      exifr.gps(file)
    ]);

    const exif =
      exifResult.status === 'fulfilled' ? exifResult.value : null;

    const gps =
      gpsResult.status === 'fulfilled' ? gpsResult.value : null;

    const capturedDate =
      parseExifDate(exif?.DateTimeOriginal) ||
      parseExifDate(exif?.CreateDate) ||
      parseExifDate(exif?.MediaCreateDate) ||
      parseExifDate(exif?.ModifyDate);

    return {
      capturedDate,
      latitude: gps?.latitude ?? null,
      longitude: gps?.longitude ?? null
    };
  } catch {
    return {
      capturedDate: null,
      latitude: null,
      longitude: null
    };
  }
}

// =========================================
// CAPTURED DATE
// =========================================

function getCapturedDate(file, metadata = {}, exifMetadata = {}) {
  const suppliedDate = parseExifDate(metadata.capturedAt);

  if (suppliedDate) {
    return { date: suppliedDate, source: 'provided' };
  }

  if (exifMetadata.capturedDate) {
    return { date: exifMetadata.capturedDate, source: 'exif' };
  }

  if (file.lastModified) {
    const modifiedDate = new Date(file.lastModified);

    if (!Number.isNaN(modifiedDate.getTime())) {
      return { date: modifiedDate, source: 'file-modified' };
    }
  }

  return { date: new Date(), source: 'import-date' };
}

// =========================================
// GPS VALIDATION
// =========================================

function validCoordinate(value, minimum, maximum) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const number = Number(value);

  if (!Number.isFinite(number)) return null;

  return number >= minimum && number <= maximum ? number : null;
}

// =========================================
// PHOTO FINGERPRINT
// =========================================

async function createFingerprint(file) {
  if (globalThis.crypto?.subtle) {
    const buffer = await file.arrayBuffer();

    const digest = await globalThis.crypto.subtle.digest(
      'SHA-256',
      buffer
    );

    return Array.from(new Uint8Array(digest))
      .map(byte => byte.toString(16).padStart(2, '0'))
      .join('');
  }

  return [
    file.name || 'photo',
    file.size,
    file.lastModified || 0,
    file.type || 'unknown'
  ].join('-');
}

// =========================================
// IMPORT ONE PHOTO
// =========================================

async function importOne(ownerId, file, metadata = {}) {
  if (!(file instanceof Blob) || file.size === 0) {
    throw new Error('Invalid or empty photo.');
  }

  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Please select an image file.');
  }

  const fingerprint = await createFingerprint(file);

  const existing = await db.photoLibrary
    .where('ownerId')
    .equals(ownerId)
    .filter(photo => photo.fingerprint === fingerprint)
    .first();

  if (existing) {
    return {
      status: 'duplicate',
      id: existing.id,
      name: file.name
    };
  }

  const exifMetadata = await extractExifMetadata(file);

  const captured = getCapturedDate(file, metadata, exifMetadata);

  const latitude = validCoordinate(
    metadata.latitude ?? exifMetadata.latitude,
    -90,
    90
  );

  const longitude = validCoordinate(
    metadata.longitude ?? exifMetadata.longitude,
    -180,
    180
  );

  const record = {
    ownerId,
    blob: file,
    name: file.name || 'cherry-photo',
    type: file.type || 'image/jpeg',
    size: file.size,

    capturedAt: captured.date.toISOString(),
    year: captured.date.getFullYear(),
    month: captured.date.getMonth() + 1,
    capturedAtSource: captured.source,

    latitude,
    longitude,
    locationName: metadata.locationName || null,
    caption: metadata.caption || '',

    fingerprint,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const id = await db.photoLibrary.add(record);

  return {
    status: 'imported',
    id,
    name: record.name
  };
}

// =========================================
// PHOTO LIBRARY SERVICE
// =========================================

export const photoLibraryService = {

  // Import multiple photos
  async importMany(ownerId, files, metadata = {}) {
    const owner = requireOwner(ownerId);
    const results = [];

    for (const file of Array.from(files || [])) {
      try {
        const fileMetadata =
          typeof metadata === 'function'
            ? metadata(file)
            : metadata;

        const result = await importOne(
          owner,
          file,
          fileMetadata || {}
        );

        results.push(result);
      } catch (error) {
        results.push({
          status: 'failed',
          name: file?.name || 'Unknown photo',
          error: error.message || 'Photo import failed.'
        });
      }
    }

    return {
      results,
      imported: results.filter(item => item.status === 'imported').length,
      duplicates: results.filter(item => item.status === 'duplicate').length,
      failed: results.filter(item => item.status === 'failed').length
    };
  },

  // Get all photos belonging to the account
  async getAll(ownerId) {
    const owner = requireOwner(ownerId);

    const photos = await db.photoLibrary
      .where('ownerId')
      .equals(owner)
      .toArray();

    return photos.sort((a, b) =>
      String(b.capturedAt || '').localeCompare(
        String(a.capturedAt || '')
      )
    );
  },

  // Get one photo
  async get(ownerId, photoId) {
    const owner = requireOwner(ownerId);
    const photo = await db.photoLibrary.get(photoId);

    if (!photo || photo.ownerId !== owner) {
      return null;
    }

    return photo;
  },

  // Update photo details
  async updateDetails(ownerId, photoId, details = {}) {
    const owner = requireOwner(ownerId);
    const photo = await db.photoLibrary.get(photoId);

    if (!photo || photo.ownerId !== owner) {
      throw new Error('Photo not found in your CHERRY library.');
    }

    const updates = {};

    if (Object.hasOwn(details, 'caption')) {
      if (typeof details.caption !== 'string') {
        throw new Error('Caption must be text.');
      }

      updates.caption = details.caption.trim();
    }

    if (Object.hasOwn(details, 'locationName')) {
      if (typeof details.locationName !== 'string') {
        throw new Error('Location must be text.');
      }

      updates.locationName = details.locationName.trim() || null;
    }

    if (Object.hasOwn(details, 'capturedAt')) {
      const correctedDate = parseExifDate(details.capturedAt);

      if (!correctedDate) {
        throw new Error('Please enter a valid photo date and time.');
      }

      updates.capturedAt = correctedDate.toISOString();
      updates.year = correctedDate.getFullYear();
      updates.month = correctedDate.getMonth() + 1;
      updates.capturedAtSource = 'user-edited';
    }

    if (Object.keys(updates).length === 0) {
      return photo;
    }

    updates.updatedAt = new Date().toISOString();

    await db.photoLibrary.update(photoId, updates);

    return {
      ...photo,
      ...updates
    };
  },

  // Delete photo
  async delete(ownerId, photoId) {
    const owner = requireOwner(ownerId);
    const photo = await db.photoLibrary.get(photoId);

    if (!photo || photo.ownerId !== owner) {
      return false;
    }

    await db.photoLibrary.delete(photoId);

    return true;
  }
};
