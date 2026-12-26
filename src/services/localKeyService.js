
import { db } from '../database/db';

const META_KEY = 'cherry-local-master-key-v1';
const LEGACY_OWNER_ID = 'cherry-development';
const VERSION = 1;
const DEFAULT_ITERATIONS = 310000;

const PIN_CONTEXT = 'CHERRY-LOCAL-MASTER-KEY-PIN-V1';
const RECOVERY_CONTEXT = 'CHERRY-LOCAL-MASTER-KEY-RECOVERY-V1';

let activeMasterKey = null;

export function getLocalMasterKeyRecordKey(ownerId = LEGACY_OWNER_ID) {
  return ownerId === LEGACY_OWNER_ID
    ? META_KEY
    : `${META_KEY}:${ownerId}`;
}

function requireCrypto() {
  if (
    !globalThis.crypto?.subtle ||
    !globalThis.crypto?.getRandomValues
  ) {
    throw new Error(
      'Secure encryption is unavailable. Please use HTTPS or localhost.'
    );
  }
}

function randomBytes(length) {
  requireCrypto();
  return crypto.getRandomValues(new Uint8Array(length));
}

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex) {
  if (
    typeof hex !== 'string' ||
    !/^[0-9a-f]+$/i.test(hex) ||
    hex.length % 2 !== 0
  ) {
    throw new Error('Invalid encrypted data or recovery key.');
  }

  const bytes = new Uint8Array(hex.length / 2);

  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }

  return bytes;
}

function encodeText(value) {
  return new TextEncoder().encode(value);
}

function validatePin(pin) {
  if (!/^\d{4}$/.test(String(pin))) {
    throw new Error('Your PIN must contain exactly 4 digits.');
  }
}

async function derivePinKey(
  pin,
  salt,
  iterations = DEFAULT_ITERATIONS
) {
  requireCrypto();
  validatePin(pin);

  if (
    !Number.isInteger(iterations) ||
    iterations < 100000 ||
    iterations > 2000000
  ) {
    throw new Error('The saved encryption settings are invalid.');
  }

  const pinMaterial = await crypto.subtle.importKey(
    'raw',
    encodeText(String(pin)),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256'
    },
    pinMaterial,
    {
      name: 'AES-GCM',
      length: 256
    },
    false,
    ['encrypt', 'decrypt']
  );
}

async function importRecoveryKey(recoveryKey) {
  requireCrypto();

  const normalized = String(recoveryKey)
    .trim()
    .replace(/^CHERRY-/i, '');

  const recoveryBytes = hexToBytes(normalized);

  if (recoveryBytes.length !== 32) {
    throw new Error('The recovery key is invalid.');
  }

  return crypto.subtle.importKey(
    'raw',
    recoveryBytes,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptMasterKey(
  masterKeyBytes,
  wrappingKey,
  context
) {
  const iv = randomBytes(12);

  const ciphertext = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: encodeText(context)
    },
    wrappingKey,
    masterKeyBytes
  );

  return {
    algorithm: 'AES-256-GCM',
    iv: bytesToHex(iv),
    ciphertext: bytesToHex(new Uint8Array(ciphertext))
  };
}

async function decryptMasterKey(
  bundle,
  wrappingKey,
  context
) {
  if (
    !bundle ||
    bundle.algorithm !== 'AES-256-GCM' ||
    !bundle.iv ||
    !bundle.ciphertext
  ) {
    throw new Error('The encrypted master-key backup is invalid.');
  }

  const iv = hexToBytes(bundle.iv);
  const ciphertext = hexToBytes(bundle.ciphertext);

  if (iv.length !== 12 || ciphertext.length !== 48) {
    throw new Error('The encrypted master-key backup is damaged.');
  }

  const plaintext = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: encodeText(context)
    },
    wrappingKey,
    ciphertext
  );

  if (plaintext.byteLength !== 32) {
    throw new Error('The master key has an invalid length.');
  }

  return new Uint8Array(plaintext);
}

async function importMasterKey(masterKeyBytes) {
  return crypto.subtle.importKey(
    'raw',
    masterKeyBytes,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt']
  );
}

async function activateMasterKey(masterKeyBytes) {
  const importedKey = await importMasterKey(masterKeyBytes);
  activeMasterKey = importedKey;
  return importedKey;
}

async function getKeyRecord(ownerId = LEGACY_OWNER_ID) {
  const record = await db.appMeta.get(getLocalMasterKeyRecordKey(ownerId));

  if (!record || record.version !== VERSION) {
    throw new Error('No compatible master-key backup was found.');
  }

  return record;
}

/**
 * Creates the master key and its PIN/recovery backups.
 * Returns the recovery key once. The user must save it safely.
 */
export async function createLocalMasterKey(pin, ownerId = LEGACY_OWNER_ID) {
  requireCrypto();
  validatePin(pin);

  const recordKey = getLocalMasterKeyRecordKey(ownerId);
  const existing = await db.appMeta.get(recordKey);

  if (existing) {
    throw new Error(
      'A master key already exists. Do not create another one.'
    );
  }

  const masterKeyBytes = randomBytes(32);

  try {
    const pinSalt = randomBytes(16);
    const recoveryBytes = randomBytes(32);

    const pinWrappingKey = await derivePinKey(pin, pinSalt);

    const recoveryWrappingKey = await crypto.subtle.importKey(
      'raw',
      recoveryBytes,
      { name: 'AES-GCM' },
      false,
      ['encrypt', 'decrypt']
    );

    const pinBackup = await encryptMasterKey(
      masterKeyBytes,
      pinWrappingKey,
      PIN_CONTEXT
    );

    const recoveryBackup = await encryptMasterKey(
      masterKeyBytes,
      recoveryWrappingKey,
      RECOVERY_CONTEXT
    );

    const record = {
      key: recordKey,
      ownerId,
      version: VERSION,
      algorithm: 'AES-256-GCM',
      kdf: 'PBKDF2-SHA256',
      iterations: DEFAULT_ITERATIONS,
      pinSalt: bytesToHex(pinSalt),
      pinBackup,
      recoveryBackup,
      createdAt: new Date().toISOString()
    };

    const importedKey = await importMasterKey(masterKeyBytes);

    await db.transaction('rw', db.appMeta, async () => {
      const current = await db.appMeta.get(recordKey);

      if (current) {
        throw new Error('A master key already exists.');
      }

      await db.appMeta.add(record);
    });

    activeMasterKey = importedKey;

    return {
      recoveryKey: `CHERRY-${bytesToHex(recoveryBytes)}`,
      message: 'Your master key was created successfully.'
    };
  } finally {
    masterKeyBytes.fill(0);
  }
}

/**
 * Unlocks the master key using the existing PIN.
 */
export async function unlockLocalMasterKey(pin, ownerId = LEGACY_OWNER_ID) {
  requireCrypto();
  validatePin(pin);

  clearActiveMasterKey();

  const record = await getKeyRecord(ownerId);
  const salt = hexToBytes(record.pinSalt);

  if (salt.length !== 16) {
    throw new Error('The saved PIN encryption settings are damaged.');
  }

  const wrappingKey = await derivePinKey(
    pin,
    salt,
    record.iterations
  );

  let masterKeyBytes;

  try {
    masterKeyBytes = await decryptMasterKey(
      record.pinBackup,
      wrappingKey,
      PIN_CONTEXT
    );

    await activateMasterKey(masterKeyBytes);

    return true;
  } catch {
    clearActiveMasterKey();
    throw new Error('Unable to unlock the encryption key. Check your PIN.');
  } finally {
    masterKeyBytes?.fill(0);
  }
}

/**
 * Prepares the original master key for restoration on another device.
 * Preserves the destination PIN and original recovery key.
 * Does not write to IndexedDB until the restore transaction.
 */
export async function prepareRestoredMasterKeyRecord(
  sourceRecord,
  recoveryKey,
  destinationPin,
  destinationOwnerId = LEGACY_OWNER_ID
) {
  requireCrypto();
  validatePin(destinationPin);

  if (
    !sourceRecord ||
    !sourceRecord.key?.startsWith(META_KEY) ||
    sourceRecord.version !== VERSION ||
    sourceRecord.algorithm !== 'AES-256-GCM' ||
    sourceRecord.kdf !== 'PBKDF2-SHA256' ||
    !Number.isInteger(sourceRecord.iterations) ||
    sourceRecord.iterations < 100000 ||
    sourceRecord.iterations > 2000000
  ) {
    throw new Error('The backup master-key settings are invalid.');
  }

  let masterKeyBytes;

  try {
    const recoveryWrappingKey =
      await importRecoveryKey(recoveryKey);

    masterKeyBytes = await decryptMasterKey(
      sourceRecord.recoveryBackup,
      recoveryWrappingKey,
      RECOVERY_CONTEXT
    );

    const pinSalt = randomBytes(16);

    const pinWrappingKey = await derivePinKey(
      destinationPin,
      pinSalt,
      sourceRecord.iterations
    );

    const pinBackup = await encryptMasterKey(
      masterKeyBytes,
      pinWrappingKey,
      PIN_CONTEXT
    );

    const recoveryBackup = await encryptMasterKey(
      masterKeyBytes,
      recoveryWrappingKey,
      RECOVERY_CONTEXT
    );

    const importedKey = await importMasterKey(masterKeyBytes);

    const record = {
      key: getLocalMasterKeyRecordKey(destinationOwnerId),
      ownerId: destinationOwnerId,
      version: VERSION,
      algorithm: 'AES-256-GCM',
      kdf: 'PBKDF2-SHA256',
      iterations: sourceRecord.iterations,
      pinSalt: bytesToHex(pinSalt),
      pinBackup,
      recoveryBackup,
      createdAt: new Date().toISOString()
    };

    return {
      record,
      activate() {
        activeMasterKey = importedKey;
      }
    };
  } catch {
    throw new Error(
      'Unable to prepare the original encryption key. Check the recovery key and destination PIN.'
    );
  } finally {
    masterKeyBytes?.fill(0);
  }
}

/**
 * Restores the existing master key using the recovery key.
 */
export async function recoverLocalMasterKey(
  recoveryKey,
  ownerId = LEGACY_OWNER_ID
) {
  requireCrypto();
  clearActiveMasterKey();

  const record = await getKeyRecord(ownerId);
  let masterKeyBytes;

  try {
    const recoveryWrappingKey = await importRecoveryKey(recoveryKey);

    masterKeyBytes = await decryptMasterKey(
      record.recoveryBackup,
      recoveryWrappingKey,
      RECOVERY_CONTEXT
    );

    await activateMasterKey(masterKeyBytes);

    return true;
  } catch {
    clearActiveMasterKey();
    throw new Error('The recovery key is incorrect or invalid.');
  } finally {
    masterKeyBytes?.fill(0);
  }
}

/**
 * Changes the recovery key without changing the master key.
 * The old recovery key must be supplied.
 *
 * Save the returned new recovery key immediately.
 */
export async function rotateLocalRecoveryKey(
  oldRecoveryKey,
  ownerId = LEGACY_OWNER_ID
) {
  requireCrypto();

  const record = await getKeyRecord(ownerId);

  let masterKeyBytes;
  let newRecoveryBytes;

  try {
    const oldWrappingKey = await importRecoveryKey(oldRecoveryKey);

    masterKeyBytes = await decryptMasterKey(
      record.recoveryBackup,
      oldWrappingKey,
      RECOVERY_CONTEXT
    );

    newRecoveryBytes = randomBytes(32);

    const newWrappingKey = await crypto.subtle.importKey(
      'raw',
      newRecoveryBytes,
      { name: 'AES-GCM' },
      false,
      ['encrypt', 'decrypt']
    );

    const newRecoveryBackup = await encryptMasterKey(
      masterKeyBytes,
      newWrappingKey,
      RECOVERY_CONTEXT
    );

    await db.transaction('rw', db.appMeta, async () => {
      const recordKey = getLocalMasterKeyRecordKey(ownerId);
      const current = await db.appMeta.get(recordKey);

      if (!current || current.version !== VERSION) {
        throw new Error('The master-key record has changed.');
      }

      await db.appMeta.update(recordKey, {
        recoveryBackup: newRecoveryBackup,
        updatedAt: new Date().toISOString()
      });
    });

    return {
      recoveryKey: `CHERRY-${bytesToHex(newRecoveryBytes)}`,
      message: 'Your recovery key has been replaced.'
    };
  } finally {
    masterKeyBytes?.fill(0);
    newRecoveryBytes?.fill(0);
  }
}

/**
 * Changes the PIN wrapping without changing the master key.
 * The old PIN and new PIN are both required.
 */
export async function changeLocalPin(
  oldPin,
  newPin,
  ownerId = LEGACY_OWNER_ID
) {
  requireCrypto();
  validatePin(oldPin);
  validatePin(newPin);

  const record = await getKeyRecord(ownerId);
  let masterKeyBytes;

  try {
    const oldSalt = hexToBytes(record.pinSalt);

    const oldWrappingKey = await derivePinKey(
      oldPin,
      oldSalt,
      record.iterations
    );

    masterKeyBytes = await decryptMasterKey(
      record.pinBackup,
      oldWrappingKey,
      PIN_CONTEXT
    );

    const newSalt = randomBytes(16);
    const newWrappingKey = await derivePinKey(newPin, newSalt);

    const newPinBackup = await encryptMasterKey(
      masterKeyBytes,
      newWrappingKey,
      PIN_CONTEXT
    );

    await db.transaction('rw', db.appMeta, async () => {
      const recordKey = getLocalMasterKeyRecordKey(ownerId);
      const current = await db.appMeta.get(recordKey);

      if (!current || current.version !== VERSION) {
        throw new Error('The master-key record has changed.');
      }

      await db.appMeta.update(recordKey, {
        pinSalt: bytesToHex(newSalt),
        pinBackup: newPinBackup,
        updatedAt: new Date().toISOString()
      });
    });

    await activateMasterKey(masterKeyBytes);

    return true;
  } catch {
    throw new Error(
      'Could not change the PIN. Check your current PIN and try again.'
    );
  } finally {
    masterKeyBytes?.fill(0);
  }
}

/**
 * Returns the active key to trusted encryption services.
 */
export function getActiveMasterKey() {
  if (!activeMasterKey) {
    throw new Error(
      'CHERRY is locked. Unlock it before accessing private data.'
    );
  }

  return activeMasterKey;
}

/**
 * Clears the in-memory master key when CHERRY locks.
 */
export function clearActiveMasterKey() {
  activeMasterKey = null;
}

/**
 * Checks whether a compatible local master key exists.
 */
export async function hasLocalMasterKey(ownerId = LEGACY_OWNER_ID) {
  const record = await db.appMeta.get(
    getLocalMasterKeyRecordKey(ownerId)
  );

  return Boolean(record && record.version === VERSION);
}
