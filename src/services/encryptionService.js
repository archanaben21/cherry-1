
import { getActiveMasterKey } from './localKeyService';

const ALGORITHM = 'AES-GCM';
const IV_LENGTH = 12;
const TAG_LENGTH = 128;

function requireCrypto() {
  if (
    !globalThis.crypto?.subtle ||
    !globalThis.crypto?.getRandomValues
  ) {
    throw new Error('Secure Web Crypto API is unavailable.');
  }
}

function toBase64(bytes) {
  let binary = '';

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
}

function fromBase64(value) {
  if (typeof value !== 'string' || !value) {
    throw new Error('Invalid encrypted data.');
  }

  const binary = atob(value);

  return Uint8Array.from(
    binary,
    character => character.charCodeAt(0)
  );
}

function validateKey(key) {
  if (
    !key ||
    key.algorithm?.name !== ALGORITHM ||
    key.algorithm?.length !== 256 ||
    !key.usages?.includes('encrypt') ||
    !key.usages?.includes('decrypt')
  ) {
    throw new Error('A valid CHERRY AES-256 master key is required.');
  }
}

/**
 * Encrypts text using CHERRY's existing master key.
 * A fresh random IV is generated for every encryption.
 */
export async function encryptText(text, key = getActiveMasterKey()) {
  requireCrypto();
  validateKey(key);

  if (typeof text !== 'string') {
    throw new Error('Text must be a string.');
  }

  const iv = crypto.getRandomValues(
    new Uint8Array(IV_LENGTH)
  );

  const encrypted = await crypto.subtle.encrypt(
    {
      name: ALGORITHM,
      iv,
      tagLength: TAG_LENGTH
    },
    key,
    new TextEncoder().encode(text)
  );

  return {
    version: 1,
    algorithm: 'AES-256-GCM',
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(encrypted))
  };
}

/**
 * Decrypts text using CHERRY's existing master key.
 */
export async function decryptText(
  encryptedData,
  key = getActiveMasterKey()
) {
  requireCrypto();
  validateKey(key);

  if (
    !encryptedData ||
    encryptedData.version !== 1 ||
    encryptedData.algorithm !== 'AES-256-GCM'
  ) {
    throw new Error('Invalid or unsupported encrypted data.');
  }

  const iv = fromBase64(encryptedData.iv);
  const ciphertext = fromBase64(encryptedData.ciphertext);

  if (iv.length !== IV_LENGTH || ciphertext.length < 16) {
    throw new Error('Encrypted data is damaged or incomplete.');
  }

  try {
    const decrypted = await crypto.subtle.decrypt(
      {
        name: ALGORITHM,
        iv,
        tagLength: TAG_LENGTH
      },
      key,
      ciphertext
    );

    return new TextDecoder().decode(decrypted);
  } catch {
    throw new Error(
      'Could not decrypt this data. Check that the correct CHERRY master key is unlocked.'
    );
  }
}

/**
 * Encrypts a complete JavaScript record.
 */
export async function encryptRecord(record) {
  if (
    !record ||
    typeof record !== 'object' ||
    Array.isArray(record)
  ) {
    throw new Error('A valid record is required.');
  }

  return encryptText(JSON.stringify(record));
}

/**
 * Decrypts a complete JavaScript record.
 */
export async function decryptRecord(encryptedData) {
  const text = await decryptText(encryptedData);

  try {
    const record = JSON.parse(text);

    if (
      !record ||
      typeof record !== 'object' ||
      Array.isArray(record)
    ) {
      throw new Error();
    }

    return record;
  } catch {
    throw new Error('The decrypted record has an invalid format.');
  }
}

/**
 * Compatibility test using the active CHERRY master key.
 * CHERRY must be unlocked before running this test.
 */
export async function runEncryptionTest() {
  const originalText =
    'My private memory belongs only to me.';

  const encryptedData = await encryptText(originalText);
  const decryptedText = await decryptText(encryptedData);

  return {
    originalText,
    encryptedData,
    decryptedText,
    successful: originalText === decryptedText
  };
}
