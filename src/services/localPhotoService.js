
import { db } from '../database/db';
import { getActiveMasterKey } from './localKeyService';
import {
  encryptRecord,
  decryptRecord
} from './encryptionService';

const ENCRYPTION_VERSION = 1;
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
  if (
    !globalThis.crypto?.subtle ||
    !globalThis.crypto?.getRandomValues
  ) {
    throw new Error('Secure Web Crypto API is unavailable.');
  }
}

function isEncryptedPhoto(photo) {
  return (
    photo?.encryptionVersion === ENCRYPTION_VERSION &&
    photo?.encryptedMetadata &&
    photo?.encryptedBlob
  );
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

async function encryptBlob(blob) {
  requireCrypto();

  if (!(blob instanceof Blob)) {
    throw new Error('A valid photo is required.');
  }

  const key = getActiveMasterKey();

  const iv = crypto.getRandomValues(
    new Uint8Array(IV_LENGTH)
  );

  const encrypted = await crypto.subtle.encrypt(
    {
      name: ALGORITHM,
      iv,
      tagLength: 128
    },
    key,
    await blob.arrayBuffer()
  );

  return {
    version: ENCRYPTION_VERSION,
    algorithm: 'AES-256-GCM',
    iv,
    ciphertext: encrypted
  };
}

async function decryptBlob(encryptedBlob, type) {
  requireCrypto();

  if (
    !encryptedBlob ||
    encryptedBlob.version !== ENCRYPTION_VERSION ||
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
    const decrypted = await crypto.subtle.decrypt(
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
      'Could not decrypt this photo. Check that CHERRY is unlocked with the correct master key.'
    );
  }
}

async function createEncryptedPhoto(
  ownerId,
  blob,
  metadata,
  id
) {
  const [encryptedMetadata, encryptedBlob] =
    await Promise.all([
      encryptRecord(metadata),
      encryptBlob(blob)
    ]);

  const record = {
    ownerId,
    encryptionVersion: ENCRYPTION_VERSION,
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

  const metadata = await decryptRecord(
    photo.encryptedMetadata
  );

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

// Migrate existing local photos without deleting the originals
// unless all encrypted replacements can be committed together.
async function migrateExistingPhotos(ownerId) {
  const owner = requireOwner(ownerId);
  const markerKey = `cherry-local-photos-encryption-v1:${owner}`;

  const marker = await db.appMeta.get(markerKey);

  if (marker) {
    return;
  }

  const photos = await db.localPhotos
    .where('ownerId')
    .equals(owner)
    .toArray();

  const snapshots = photos.filter(
    photo => !isEncryptedPhoto(photo)
  );

  // Encrypt outside the IndexedDB transaction.
  const replacements = await Promise.all(
    snapshots.map(async original => {
      if (!(original.blob instanceof Blob)) {
        throw new Error(
          `Photo ${original.id} does not contain a valid image.`
        );
      }

      return {
        original,
        replacement: await createEncryptedPhoto(
          owner,
          original.blob,
          getLegacyMetadata(original),
          original.id
        )
      };
    })
  );

  // Commit every replacement and the migration marker atomically.
  await db.transaction(
    'rw',
    db.appMeta,
    db.localPhotos,
    async () => {
      const currentMarker = await db.appMeta.get(markerKey);

      if (currentMarker) {
        return;
      }

      for (const item of replacements) {
        const current = await db.localPhotos.get(
          item.original.id
        );

        if (
          !current ||
          current.ownerId !== owner ||
          !(current.blob instanceof Blob) ||
          current.blob.size !== item.original.blob.size ||
          current.blob.type !== item.original.blob.type ||
          JSON.stringify(getLegacyMetadata(current)) !==
            JSON.stringify(getLegacyMetadata(item.original))
        ) {
          throw new Error(
            'A photo changed during encryption. Please try again.'
          );
        }

        await db.localPhotos.put(item.replacement);
      }

      await db.appMeta.put({
        key: markerKey,
        ownerId: owner,
        completedAt: new Date().toISOString(),
        encryptedPhotos: replacements.length,
        version: ENCRYPTION_VERSION
      });
    }
  );
}

async function ensurePhotosEncrypted(ownerId) {
  const owner = requireOwner(ownerId);

  if (!migrationPromises.has(owner)) {
    const migration = migrateExistingPhotos(owner)
      .catch(error => {
        migrationPromises.delete(owner);
        throw error;
      });

    migrationPromises.set(owner, migration);
  }

  return migrationPromises.get(owner);
}

export const localPhotoService = {
  async save(ownerId, file, metadata = {}) {
    const owner = requireOwner(ownerId);

    if (!(file instanceof Blob) || file.size === 0) {
      throw new Error('Please select a valid photo.');
    }

    await ensurePhotosEncrypted(owner);

    const photoMetadata = {
      name: file.name || 'memory-photo',
      type: file.type || 'image/jpeg',
      size: file.size,
      capturedAt: metadata.capturedAt || null,
      latitude: metadata.latitude ?? null,
      longitude: metadata.longitude ?? null,
      locationName: metadata.locationName || null,
      createdAt: new Date().toISOString()
    };

    const encryptedPhoto = await createEncryptedPhoto(
      owner,
      file,
      photoMetadata
    );

    return db.localPhotos.add(encryptedPhoto);
  },

  async get(ownerId, photoId) {
    const owner = requireOwner(ownerId);

    await ensurePhotosEncrypted(owner);

    const photo = await db.localPhotos.get(photoId);

    if (!photo || photo.ownerId !== owner) {
      return null;
    }

    return decryptPhoto(photo);
  },

  async delete(ownerId, photoId) {
    const owner = requireOwner(ownerId);
    const photo = await db.localPhotos.get(photoId);

    if (!photo || photo.ownerId !== owner) {
      return false;
    }

    await db.localPhotos.delete(photoId);

    return true;
  }
};
