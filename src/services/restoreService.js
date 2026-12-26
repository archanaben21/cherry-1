
import { db } from '../database/db';

import {
  getLocalMasterKeyRecordKey,
  prepareRestoredMasterKeyRecord
} from './localKeyService';

import { verifyPin } from './pinService';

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
  if (!globalThis.crypto?.subtle) {
    throw new Error('Secure Web Crypto API is unavailable.');
  }
}

function base64ToBytes(value) {
  if (
    typeof value !== 'string' ||
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)
  ) {
    throw new Error('The backup contains invalid binary data.');
  }

  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes;
}

function hexToBytes(hex) {
  if (
    typeof hex !== 'string' ||
    !/^[0-9a-f]+$/i.test(hex) ||
    hex.length % 2 !== 0
  ) {
    throw new Error('Invalid master-key backup data.');
  }

  return Uint8Array.from(
    hex.match(/.{2}/g),
    byte => parseInt(byte, 16)
  );
}

function parseRecoveryKey(recoveryKey) {
  if (typeof recoveryKey !== 'string') {
    throw new Error('Please enter your CHERRY recovery key.');
  }

  const hex = recoveryKey.trim().replace(/^CHERRY-/i, '');

  if (!/^[0-9a-f]{64}$/i.test(hex)) {
    throw new Error('The recovery key format is invalid.');
  }

  return hexToBytes(hex);
}

async function deriveBackupKey(recoveryBytes, salt) {
  const material = await crypto.subtle.importKey(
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
    material,
    {
      name: 'AES-GCM',
      length: 256
    },
    false,
    ['decrypt']
  );
}

function decodeValue(value) {
  if (Array.isArray(value)) {
    return value.map(decodeValue);
  }

  if (!value || typeof value !== 'object') {
    return value;
  }

  if (value.__cherryBackupType === 'Blob') {
    if (typeof value.type !== 'string') {
      throw new Error('Invalid Blob metadata in backup.');
    }

    return new Blob(
      [base64ToBytes(value.data)],
      { type: value.type }
    );
  }

  if (value.__cherryBackupType === 'ArrayBuffer') {
    return base64ToBytes(value.data).buffer;
  }

  if (value.__cherryBackupType === 'TypedArray') {
    const bytes = base64ToBytes(value.data);

    const constructors = {
      Int8Array,
      Uint8Array,
      Uint8ClampedArray,
      Int16Array,
      Uint16Array,
      Int32Array,
      Uint32Array,
      Float32Array,
      Float64Array,
      BigInt64Array,
      BigUint64Array,
      DataView
    };

    const Constructor = constructors[value.constructor];

    if (!Constructor) {
      throw new Error('Unsupported typed array in backup.');
    }

    if (value.constructor === 'DataView') {
      return new DataView(bytes.buffer);
    }

    if (bytes.byteLength % Constructor.BYTES_PER_ELEMENT !== 0) {
      throw new Error('Damaged typed-array data in backup.');
    }

    return new Constructor(bytes.buffer);
  }

  if (value.__cherryBackupType === 'Date') {
    const date = new Date(value.data);

    if (Number.isNaN(date.getTime())) {
      throw new Error('Invalid date in backup.');
    }

    return date;
  }

  const result = Object.create(null);

  for (const [key, item] of Object.entries(value)) {
    if (
      key === '__proto__' ||
      key === 'constructor' ||
      key === 'prototype'
    ) {
      throw new Error('Invalid object field in backup.');
    }

    result[key] = decodeValue(item);
  }

  return result;
}

function validateBackupData(data) {
  if (
    !data ||
    typeof data !== 'object' ||
    typeof data.ownerId !== 'string' ||
    !data.ownerId ||
    data.databaseName !== 'CHERRY_Database' ||
    data.databaseVersion !== 8 ||
    !data.stores ||
    typeof data.stores !== 'object'
  ) {
    throw new Error('The backup data structure is invalid.');
  }

  for (const storeName of STORE_NAMES) {
    const records = data.stores[storeName];

    if (!Array.isArray(records)) {
      throw new Error(`The backup is missing the ${storeName} store.`);
    }

    for (const record of records) {
      if (
        !record ||
        typeof record !== 'object' ||
        record.ownerId !== data.ownerId ||
        !Number.isSafeInteger(record.id) ||
        record.id < 1
      ) {
        throw new Error(`Invalid record found in ${storeName}.`);
      }
    }
  }

  const meta = data.stores.appMeta;

  if (!Array.isArray(meta)) {
    throw new Error('The backup is missing app metadata.');
  }

  const metaKeys = new Set();

  for (const record of meta) {
    if (
      !record ||
      typeof record.key !== 'string' ||
      !record.key ||
      metaKeys.has(record.key)
    ) {
      throw new Error('Invalid or duplicate app metadata record.');
    }

    metaKeys.add(record.key);
  }

  const masterRecord = meta.find(
    record => record.key === getLocalMasterKeyRecordKey(data.ownerId)
  );

  if (
    !masterRecord ||
    masterRecord.version !== 1 ||
    masterRecord.algorithm !== 'AES-256-GCM' ||
    masterRecord.kdf !== 'PBKDF2-SHA256' ||
    !Number.isInteger(masterRecord.iterations) ||
    masterRecord.iterations < 100000 ||
    masterRecord.iterations > 2000000 ||
    !masterRecord.pinBackup ||
    !masterRecord.recoveryBackup
  ) {
    throw new Error('The master-key recovery record is invalid.');
  }

  if (
    data.preferences !== undefined &&
    (
      !data.preferences ||
      typeof data.preferences !== 'object' ||
      Array.isArray(data.preferences)
    )
  ) {
    throw new Error('The backup preferences are invalid.');
  }

  return data;
}

async function decryptBackupFile(file, recoveryKey) {
  if (!(file instanceof Blob)) {
    throw new Error('Please select a valid CHERRY backup file.');
  }

  if (file.size <= 0 || file.size > 1024 * 1024 * 1024) {
    throw new Error('The backup file is empty or exceeds the 1 GB limit.');
  }

  let envelope;

  try {
    envelope = JSON.parse(await file.text());
  } catch {
    throw new Error('The selected file is not a valid CHERRY backup.');
  }

  if (
    envelope?.format !== BACKUP_FORMAT ||
    envelope.version !== BACKUP_VERSION ||
    envelope.algorithm !== BACKUP_ALGORITHM ||
    envelope.keyDerivation !== KEY_DERIVATION
  ) {
    throw new Error('Unsupported CHERRY backup format or version.');
  }

  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);

  if (
    salt.length !== 16 ||
    iv.length !== 12 ||
    ciphertext.length < 16
  ) {
    throw new Error('The encrypted backup is damaged.');
  }

  const recoveryBytes = parseRecoveryKey(recoveryKey);

  let key;

  try {
    key = await deriveBackupKey(recoveryBytes, salt);
  } finally {
    recoveryBytes.fill(0);
  }

  const additionalData = new TextEncoder().encode(
    `${BACKUP_FORMAT}:V${BACKUP_VERSION}`
  );

  let plaintext;

  try {
    plaintext = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
        additionalData,
        tagLength: 128
      },
      key,
      ciphertext
    );
  } catch {
    throw new Error(
      'Unable to decrypt this backup. Check the recovery key or file.'
    );
  }

  let decoded;

  try {
    decoded = JSON.parse(new TextDecoder().decode(plaintext));
  } catch {
    throw new Error('The decrypted backup data is invalid.');
  } finally {
    new Uint8Array(plaintext).fill(0);
  }

  return validateBackupData(decodeValue(decoded));
}

function validateUniqueIds(records, storeName) {
  const ids = new Set();

  for (const record of records) {
    if (ids.has(record.id)) {
      throw new Error(`Duplicate record IDs found in ${storeName}.`);
    }

    ids.add(record.id);
  }
}

/**
 * Destination must contain no user data.
 * Its only permitted appMeta entry is its own master-key record.
 */
async function ensureDatabaseReadyForRestore(ownerId) {
  for (const storeName of STORE_NAMES) {
    const count = await db.table(storeName).count();

    if (count !== 0) {
      throw new Error(
        `Restore stopped: ${storeName} already contains ${count} records. Nothing was restored.`
      );
    }
  }

  const metadata = await db.appMeta.toArray();

  if (
    metadata.length !== 1 ||
    metadata[0]?.key !== getLocalMasterKeyRecordKey(ownerId)
  ) {
    throw new Error(
      'Restore requires a newly configured device with only its own master-key record in appMeta. Existing data and metadata will not be overwritten.'
    );
  }

  if (metadata[0].version !== 1) {
    throw new Error('The destination master-key record is incompatible.');
  }
}

/**
 * Restores an encrypted CHERRY backup onto a newly configured device.
 *
 * file: selected .cherry backup file
 * recoveryKey: original backup recovery key
 * destinationPin: existing four-digit PIN on this device
 * destinationOwnerId: current local account ID
 */
export async function restoreEncryptedBackup(
  file,
  recoveryKey,
  destinationPin,
  destinationOwnerId
) {
  requireCrypto();

  if (
    typeof destinationOwnerId !== 'string' ||
    !destinationOwnerId
  ) {
    throw new Error('The destination account ID is missing.');
  }

  // Authenticate the destination PIN before proceeding.
  await verifyPin(destinationOwnerId, destinationPin);

  // Decrypt and validate the complete backup before database changes.
  const data = await decryptBackupFile(file, recoveryKey);

  // Prevent restoring records into a different account.
  if (data.ownerId !== destinationOwnerId) {
    throw new Error(
      'The backup belongs to a different account. Restore was stopped.'
    );
  }

  for (const storeName of STORE_NAMES) {
    validateUniqueIds(data.stores[storeName], storeName);
  }

  // Prepare the original master key for the destination PIN.
  // This also verifies the original recovery key.
  const sourceMasterRecord = data.stores.appMeta.find(
    record => record.key === getLocalMasterKeyRecordKey(destinationOwnerId)
  );

  const preparedMasterKey = await prepareRestoredMasterKeyRecord(
    sourceMasterRecord,
    recoveryKey,
    destinationPin,
    destinationOwnerId
  );

  await ensureDatabaseReadyForRestore(destinationOwnerId);

  // Replace the destination master-key record with the rewrapped
  // source key, and restore all other data in one transaction.
  const tables = [
    ...STORE_NAMES.map(name => db.table(name)),
    db.appMeta
  ];

  await db.transaction('rw', tables, async () => {
    // Recheck inside the transaction to prevent concurrent changes.
    for (const storeName of STORE_NAMES) {
      const count = await db.table(storeName).count();

      if (count !== 0) {
        throw new Error(
          `Restore stopped: ${storeName} is no longer empty.`
        );
      }
    }

    const currentMeta = await db.appMeta.toArray();

    if (
      currentMeta.length !== 1 ||
      currentMeta[0]?.key !== getLocalMasterKeyRecordKey(destinationOwnerId)
    ) {
      throw new Error(
        'Destination metadata changed during restore. Nothing was restored.'
      );
    }

    // Restore all user data stores.
    for (const storeName of STORE_NAMES) {
      const records = data.stores[storeName];

      if (records.length) {
        await db.table(storeName).bulkAdd(records);
      }
    }

    // Replace only the destination master-key record.
    await db.appMeta.put(preparedMasterKey.record);

    // Restore remaining backup metadata without copying the
    // source device's old PIN-wrapped master-key record.
    const remainingMetadata = data.stores.appMeta.filter(
      record => record.key !== getLocalMasterKeyRecordKey(destinationOwnerId)
    );

    if (remainingMetadata.length) {
      await db.appMeta.bulkAdd(remainingMetadata);
    }
  });

  // Activate only after the complete database transaction succeeds.
  preparedMasterKey.activate();

  // Restore application preferences, excluding PIN and lockout keys.
  for (const key of LOCAL_STORAGE_KEYS) {
    const value = data.preferences?.[key];

    if (typeof value === 'string') {
      try {
        localStorage.setItem(key, value);
      } catch {
        // Database and master-key restoration have already succeeded.
        // A preference storage failure must not invalidate restored data.
      }
    }
  }

  const counts = {};

  for (const storeName of [...STORE_NAMES, 'appMeta']) {
    counts[storeName] = await db.table(storeName).count();
  }

  return {
    success: true,
    ownerId: data.ownerId,
    createdAt: data.createdAt,
    counts,
    masterKeyActivated: true,
    destinationPinPreserved: true
  };
}
