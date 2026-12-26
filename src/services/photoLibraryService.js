
import { db } from '../database/db';
import exifr from 'exifr';
import { getActiveMasterKey } from './localKeyService';
import { encryptRecord, decryptRecord } from './encryptionService';

const VERSION = 1;
const ALGORITHM = 'AES-GCM';
const IV_LENGTH = 12;
const migrationPromises = new Map();

function requireOwner(ownerId) {
  if (!ownerId) {
    throw new Error('Your local CHERRY account is missing.');
  }
  return ownerId;
}

function requireCrypto() {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
    throw new Error('Secure Web Crypto API is unavailable.');
  }
}

function isEncryptedPhoto(photo) {
  return Boolean(
    photo?.encryptionVersion === VERSION &&
    photo?.encryptedMetadata &&
    photo?.encryptedBlob
  );
}

function parseExifDate(value) {
  if (!value) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  if (typeof value === 'string') {
    const match = value.match(
      /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/
    );

    if (match) {
      const [, y, m, d, h, min, s] = match;

      const date = new Date(
        Number(y),
        Number(m) - 1,
        Number(d),
        Number(h),
        Number(min),
        Number(s)
      );

      return Number.isNaN(date.getTime()) ? null : date;
    }
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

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

    return {
      capturedDate:
        parseExifDate(exif?.DateTimeOriginal) ||
        parseExifDate(exif?.CreateDate) ||
        parseExifDate(exif?.MediaCreateDate) ||
        parseExifDate(exif?.ModifyDate),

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

function getCapturedDate(file, metadata = {}, exif = {}) {
  const supplied = parseExifDate(metadata.capturedAt);

  if (supplied) {
    return { date: supplied, source: 'provided' };
  }

  if (exif.capturedDate) {
    return { date: exif.capturedDate, source: 'exif' };
  }

  if (file.lastModified) {
    const date = new Date(file.lastModified);

    if (!Number.isNaN(date.getTime())) {
      return { date, source: 'file-modified' };
    }
  }

  return { date: new Date(), source: 'import-date' };
}

function validCoordinate(value, minimum, maximum) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) &&
    number >= minimum &&
    number <= maximum
    ? number
    : null;
}

async function createFingerprint(file) {
  requireCrypto();

  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    await file.arrayBuffer()
  );

  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function encryptBlob(blob) {
  requireCrypto();

  if (!(blob instanceof Blob)) {
    throw new Error('A valid photo is required.');
  }

  const iv = globalThis.crypto.getRandomValues(
    new Uint8Array(IV_LENGTH)
  );

  const encrypted = await globalThis.crypto.subtle.encrypt(
    {
      name: ALGORITHM,
      iv,
      tagLength: 128
    },
    getActiveMasterKey(),
    await blob.arrayBuffer()
  );

  return {
    version: VERSION,
    algorithm: 'AES-256-GCM',
    iv,
    ciphertext: encrypted
  };
}

async function decryptBlob(encryptedBlob, type) {
  requireCrypto();

  if (
    !encryptedBlob ||
    encryptedBlob.version !== VERSION ||
    encryptedBlob.algorithm !== 'AES-256-GCM'
  ) {
    throw new Error('Invalid or unsupported encrypted photo.');
  }

  const iv = new Uint8Array(encryptedBlob.iv);
  const ciphertext = encryptedBlob.ciphertext;

  if (
    iv.length !== IV_LENGTH ||
    !ciphertext ||
    ciphertext.byteLength < 16
  ) {
    throw new Error('The encrypted photo is damaged.');
  }

  try {
    const decrypted = await globalThis.crypto.subtle.decrypt(
      {
        name: ALGORITHM,
        iv,
        tagLength: 128
      },
      getActiveMasterKey(),
      ciphertext
    );

    return new Blob([decrypted], {
      type: type || 'image/jpeg'
    });
  } catch {
    throw new Error(
      'Could not decrypt this photo. Check your CHERRY master key.'
    );
  }
}

function getLegacyMetadata(photo) {
  const {
    id,
    ownerId,
    blob,
    ...metadata
  } = photo;

  return metadata;
}

async function createEncryptedPhoto(ownerId, blob, metadata, id) {
  const [encryptedMetadata, encryptedBlob] = await Promise.all([
    encryptRecord(metadata),
    encryptBlob(blob)
  ]);

  const record = {
    ownerId,
    encryptionVersion: VERSION,
    encryptedMetadata,
    encryptedBlob
  };

  if (id !== undefined) {
    record.id = id;
  }

  return record;
}

async function decryptPhoto(photo) {
  if (!isEncryptedPhoto(photo)) {
    throw new Error('This photo has not been encrypted.');
  }

  const metadata = await decryptRecord(photo.encryptedMetadata);

  const blob = await decryptBlob(
    photo.encryptedBlob,
    metadata.type
  );

  return {
    ...metadata,
    id: photo.id,
    ownerId: photo.ownerId,
    blob
  };
}

// =========================================
// SAFE STAGED MIGRATION
// =========================================

async function migrateExistingPhotos(ownerId) {
  const owner = requireOwner(ownerId);

  const markerKey =
    `cherry-photo-library-encryption-v1:${owner}`;

  const marker = await db.appMeta.get(markerKey);

  if (marker) return;

  const originals = await db.photoLibrary
    .where('ownerId')
    .equals(owner)
    .toArray();

  const replacements = await Promise.all(
    originals.map(async original => {
      let blob;
      let metadata;

      if (isEncryptedPhoto(original)) {
        const decrypted = await decryptPhoto(original);

        blob = decrypted.blob;
        metadata = { ...decrypted };

        delete metadata.id;
        delete metadata.ownerId;
        delete metadata.blob;
      } else {
        blob = original.blob;
        metadata = getLegacyMetadata(original);
      }

      if (!(blob instanceof Blob) || blob.size === 0) {
        throw new Error(
          `Photo ${original.id} does not contain a valid image.`
        );
      }

      const encrypted = await createEncryptedPhoto(
        owner,
        blob,
        metadata,
        original.id
      );

      const verified = await decryptPhoto(encrypted);

      if (
        verified.blob.size !== blob.size ||
        verified.blob.type !== blob.type
      ) {
        throw new Error(
          `Photo ${original.id} failed encryption verification.`
        );
      }

      const [originalFingerprint, verifiedFingerprint] =
        await Promise.all([
          createFingerprint(blob),
          createFingerprint(verified.blob)
        ]);

      if (originalFingerprint !== verifiedFingerprint) {
        throw new Error(
          `Photo ${original.id} failed integrity verification.`
        );
      }

      return {
        original,
        originalFingerprint,
        encrypted
      };
    })
  );

  // Verify originals again BEFORE opening the transaction.
  // Cryptographic operations must stay outside IndexedDB transactions.
  for (const item of replacements) {
    const current = await db.photoLibrary.get(item.original.id);

    if (
      !current ||
      current.ownerId !== owner ||
      !(current.blob instanceof Blob)
    ) {
      throw new Error('An original photo is missing or changed.');
    }

    const currentFingerprint = await createFingerprint(current.blob);

    if (
      currentFingerprint !== item.originalFingerprint ||
      JSON.stringify(getLegacyMetadata(current)) !==
        JSON.stringify(getLegacyMetadata(item.original))
    ) {
      throw new Error(
        'An original photo changed during migration. Please try again.'
      );
    }
  }

  // Stage encrypted copies atomically.
  // Original plaintext records are deliberately preserved.
  await db.transaction(
    'rw',
    db.appMeta,
    db.photoLibrary,
    db.photoLibrarySecure,
    async () => {
      if (await db.appMeta.get(markerKey)) return;

      for (const item of replacements) {
        const current = await db.photoLibrary.get(item.original.id);

        if (
          !current ||
          current.ownerId !== owner ||
          !(current.blob instanceof Blob) ||
          current.blob.size !== item.original.blob.size ||
          current.blob.type !== item.original.blob.type ||
          current.updatedAt !== item.original.updatedAt
        ) {
          throw new Error(
            'An original photo changed during migration. Please try again.'
          );
        }

        await db.photoLibrarySecure.put(item.encrypted);
      }

      await db.appMeta.put({
        key: markerKey,
        ownerId: owner,
        completedAt: new Date().toISOString(),
        encryptedPhotos: replacements.length,
        originalsPreserved: true,
        version: VERSION
      });
    }
  );
}

async function ensurePhotosEncrypted(ownerId) {
  const owner = requireOwner(ownerId);

  if (!migrationPromises.has(owner)) {
    const migration = migrateExistingPhotos(owner).catch(error => {
      migrationPromises.delete(owner);
      throw error;
    });

    migrationPromises.set(owner, migration);
  }

  return migrationPromises.get(owner);
}

// =========================================
// IMPORT
// =========================================

async function importOne(ownerId, file, metadata = {}) {
  if (!(file instanceof Blob) || file.size === 0) {
    throw new Error('Invalid or empty photo.');
  }

  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Please select an image file.');
  }

  const fingerprint = await createFingerprint(file);

  const existingPhotos = await db.photoLibrarySecure
    .where('ownerId')
    .equals(ownerId)
    .toArray();

  for (const stored of existingPhotos) {
    const existing = await decryptPhoto(stored);

    if (
      !existing.deletedAt &&
      existing.fingerprint === fingerprint
    ) {
      return {
        status: 'duplicate',
        id: existing.id,
        name: file.name
      };
    }
  }

  const exif = await extractExifMetadata(file);
  const captured = getCapturedDate(file, metadata, exif);

  const record = {
    name: file.name || 'cherry-photo',
    type: file.type || 'image/jpeg',
    size: file.size,

    capturedAt: captured.date.toISOString(),
    year: captured.date.getFullYear(),
    month: captured.date.getMonth() + 1,
    capturedAtSource: captured.source,

    latitude: validCoordinate(
      metadata.latitude ?? exif.latitude,
      -90,
      90
    ),

    longitude: validCoordinate(
      metadata.longitude ?? exif.longitude,
      -180,
      180
    ),

    locationName: metadata.locationName || null,
    caption: metadata.caption || '',
    fingerprint,

    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const encrypted = await createEncryptedPhoto(
    ownerId,
    file,
    record
  );

  const id = await db.photoLibrarySecure.add(encrypted);

  return {
    status: 'imported',
    id,
    name: record.name
  };
}

// =========================================
// PUBLIC SERVICE
// =========================================

export const photoLibraryService = {

  async importMany(ownerId, files, metadata = {}) {
    const owner = requireOwner(ownerId);

    await ensurePhotosEncrypted(owner);

    const results = [];

    for (const file of Array.from(files || [])) {
      try {
        const fileMetadata =
          typeof metadata === 'function'
            ? metadata(file)
            : metadata;

        results.push(
          await importOne(owner, file, fileMetadata || {})
        );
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
      imported: results.filter(x => x.status === 'imported').length,
      duplicates: results.filter(x => x.status === 'duplicate').length,
      failed: results.filter(x => x.status === 'failed').length
    };
  },

  async getAll(ownerId) {
    const owner = requireOwner(ownerId);

    await ensurePhotosEncrypted(owner);

    const stored = await db.photoLibrarySecure
      .where('ownerId')
      .equals(owner)
      .toArray();

    const photos = await Promise.all(
      stored.map(decryptPhoto)
    );

    return photos
      .filter(photo => !photo.deletedAt)
      .sort((a, b) =>
        String(b.capturedAt || '').localeCompare(
          String(a.capturedAt || '')
        )
      );
  },

  async get(ownerId, photoId) {
    const owner = requireOwner(ownerId);

    await ensurePhotosEncrypted(owner);

    const stored = await db.photoLibrarySecure.get(photoId);

    if (!stored || stored.ownerId !== owner) return null;

    const photo = await decryptPhoto(stored);

    return photo.deletedAt ? null : photo;
  },

  async updateDetails(ownerId, photoId, details = {}) {
    const owner = requireOwner(ownerId);

    await ensurePhotosEncrypted(owner);

    const stored = await db.photoLibrarySecure.get(photoId);

    if (!stored || stored.ownerId !== owner) {
      throw new Error('Photo not found in your CHERRY library.');
    }

    const photo = await decryptPhoto(stored);

    if (photo.deletedAt) {
      throw new Error('This photo has been deleted.');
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
      const date = parseExifDate(details.capturedAt);

      if (!date) {
        throw new Error('Please enter a valid photo date and time.');
      }

      updates.capturedAt = date.toISOString();
      updates.year = date.getFullYear();
      updates.month = date.getMonth() + 1;
      updates.capturedAtSource = 'user-edited';
    }

    if (Object.keys(updates).length === 0) {
      return photo;
    }

    const updatedMetadata = {
      ...photo,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    delete updatedMetadata.id;
    delete updatedMetadata.ownerId;
    delete updatedMetadata.blob;

    const replacement = await createEncryptedPhoto(
      owner,
      photo.blob,
      updatedMetadata,
      photoId
    );

    await db.photoLibrarySecure.put(replacement);

    return {
      ...updatedMetadata,
      id: photoId,
      ownerId: owner,
      blob: photo.blob
    };
  },

  async delete(ownerId, photoId) {
    const owner = requireOwner(ownerId);

    await ensurePhotosEncrypted(owner);

    const stored = await db.photoLibrarySecure.get(photoId);

    if (!stored || stored.ownerId !== owner) {
      return false;
    }

    const photo = await decryptPhoto(stored);

    if (photo.deletedAt) return false;

    const metadata = { ...photo };

    delete metadata.id;
    delete metadata.ownerId;
    delete metadata.blob;

    metadata.deletedAt = new Date().toISOString();
    metadata.updatedAt = metadata.deletedAt;

    const replacement = await createEncryptedPhoto(
      owner,
      photo.blob,
      metadata,
      photoId
    );

    await db.photoLibrarySecure.put(replacement);

    // Original plaintext is retained until verified backup cleanup.
    return true;
  }
};
