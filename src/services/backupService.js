
import { db } from '../database/db';
import {
  getLocalMasterKeyRecordKey,
  recoverLocalMasterKey
} from './localKeyService';

const BACKUP_FORMAT = 'CHERRY-ENCRYPTED-BACKUP';
const BACKUP_VERSION = 1;
const BACKUP_ALGORITHM = 'AES-256-GCM';
const KEY_DERIVATION = 'HKDF-SHA-256';

const BACKUP_CONTEXT = 'CHERRY-BACKUP-ENCRYPTION-V1';

const STORE_NAMES = [
  'memories',
  'notes',
  'collections',
  'localPhotos',
  'photoLibrary',
  'profilePosts',
  'socialPosts',
  'photoLibrarySecure'
];

const LOCAL_STORAGE_KEYS = [
  'cherry-settings',
  'cherry-theme',
  'cherry-profile-development',
  'cherry-profile',
  'cherry-social-posts',
  'cherry_saved_social_posts'
];

function requireCrypto() {
  if (
    !globalThis.crypto?.subtle ||
    !globalThis.crypto?.getRandomValues
  ) {
    throw new Error('Secure Web Crypto API is unavailable.');
  }
}

function parseRecoveryKey(recoveryKey) {
  if (typeof recoveryKey !== 'string') {
    throw new Error('Please enter your CHERRY recovery key.');
  }

  const hex = recoveryKey
    .trim()
    .replace(/^CHERRY-/i, '');

  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error(
      'Invalid recovery key. Please check your CHERRY recovery key.'
    );
  }

  return Uint8Array.from(
    hex.match(/.{2}/g),
    byte => parseInt(byte, 16)
  );
}

function bytesToBase64(bytes) {
  const chunkSize = 0x8000;
  let binary = '';

  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(i, i + chunkSize)
    );
  }

  return btoa(binary);
}

// Preserve binary photo data during JSON serialization.
async function encodeValue(value) {
  if (value instanceof Blob) {
    return {
      __cherryBackupType: 'Blob',
      type: value.type,
      data: bytesToBase64(
        new Uint8Array(await value.arrayBuffer())
      )
    };
  }

  if (value instanceof ArrayBuffer) {
    return {
      __cherryBackupType: 'ArrayBuffer',
      data: bytesToBase64(new Uint8Array(value))
    };
  }

  if (ArrayBuffer.isView(value)) {
    return {
      __cherryBackupType: 'TypedArray',
      constructor: value.constructor.name,
      data: bytesToBase64(
        new Uint8Array(
          value.buffer,
          value.byteOffset,
          value.byteLength
        )
      )
    };
  }

  if (value instanceof Date) {
    return {
      __cherryBackupType: 'Date',
      data: value.toISOString()
    };
  }

  if (Array.isArray(value)) {
    return Promise.all(value.map(encodeValue));
  }

  if (value && typeof value === 'object') {
    const result = {};

    for (const [key, item] of Object.entries(value)) {
      result[key] = await encodeValue(item);
    }

    return result;
  }

  return value;
}

function selectAppMeta(records, ownerId) {
  const masterKeyRecord = getLocalMasterKeyRecordKey(ownerId);
  return records.filter(record => {
    if (record.ownerId === ownerId) return true;

    if (record.key === masterKeyRecord) return true;

    if (
      record.key === 'legacy-data-owner' &&
      record.value === ownerId
    ) {
      return true;
    }

    if (
      typeof record.key === 'string' &&
      record.key.startsWith(
        `photoLibraryMonthCover:${ownerId}:`
      )
    ) {
      return true;
    }

    if (
      record.key === `profile-encryption-v1:${ownerId}`
    ) {
      return true;
    }

    return false;
  });
}

async function collectBackupData(ownerId) {
  const stores = {};

  for (const storeName of STORE_NAMES) {
    const records = await db.table(storeName).toArray();

    stores[storeName] = await encodeValue(
      records.filter(record => record.ownerId === ownerId)
    );
  }

  const allMeta = await db.appMeta.toArray();

  const selectedMeta = selectAppMeta(allMeta, ownerId);

  if (
    !selectedMeta.some(
      record => record.key === getLocalMasterKeyRecordKey(ownerId)
    )
  ) {
    throw new Error(
      'Your local master-key recovery record is missing. Backup cannot continue safely.'
    );
  }

  stores.appMeta = await encodeValue(selectedMeta);

  const preferences = {};

  for (const key of LOCAL_STORAGE_KEYS) {
    const value = localStorage.getItem(key);

    if (value !== null) {
      preferences[key] = value;
    }
  }

  return {
    ownerId,
    createdAt: new Date().toISOString(),
    databaseName: 'CHERRY_Database',
    databaseVersion: 8,
    stores,
    preferences
  };
}

async function deriveBackupKey(recoveryBytes, salt) {
  const recoveryMaterial = await crypto.subtle.importKey(
    'raw',
    recoveryBytes,
    'HKDF',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt,
      info: new TextEncoder().encode(BACKUP_CONTEXT)
    },
    recoveryMaterial,
    {
      name: 'AES-GCM',
      length: 256
    },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function createEncryptedBackup(
  ownerId,
  recoveryKey
) {
  requireCrypto();

  if (!ownerId) {
    throw new Error('Your CHERRY account is unavailable.');
  }

  const recoveryBytes = parseRecoveryKey(recoveryKey);

  // Verify the recovery key against the existing master-key record.
  // This activates the existing master key without creating a new one.
  await recoverLocalMasterKey(recoveryKey, ownerId);

  const masterKeyRecord = await db.appMeta.get(
    getLocalMasterKeyRecordKey(ownerId)
  );

  if (
    !masterKeyRecord?.recoveryBackup ||
    !masterKeyRecord?.pinBackup
  ) {
    throw new Error(
      'Your master-key recovery information is incomplete. Backup stopped.'
    );
  }

  const backupData = await collectBackupData(ownerId);

  const json = JSON.stringify(await encodeValue(backupData));

  const plaintext = new TextEncoder().encode(json);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const key = await deriveBackupKey(recoveryBytes, salt);

  const additionalData = new TextEncoder().encode(
    `${BACKUP_FORMAT}:V${BACKUP_VERSION}`
  );

  const encrypted = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData,
      tagLength: 128
    },
    key,
    plaintext
  );

  const envelope = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    algorithm: BACKUP_ALGORITHM,
    keyDerivation: KEY_DERIVATION,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(
      new Uint8Array(encrypted)
    ),
    createdAt: backupData.createdAt
  };

  const backupText = JSON.stringify(envelope);

  // Verify that the archive can be decrypted before returning it.
  const verified = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData,
      tagLength: 128
    },
    key,
    encrypted
  );

  const verifiedData = JSON.parse(
    new TextDecoder().decode(verified)
  );

  if (
    verifiedData.ownerId !== ownerId ||
    !verifiedData.stores?.appMeta
  ) {
    throw new Error(
      'Backup verification failed. No backup file was created.'
    );
  }

  const blob = new Blob(
    [backupText],
    { type: 'application/vnd.cherry.backup+json' }
  );

  const date = new Date()
    .toISOString()
    .replace(/[:.]/g, '-');

  return {
    blob,
    filename: `CHERRY-Backup-${date}.cherry`,
    size: blob.size,
    createdAt: backupData.createdAt,
    verified: true
  };
}
