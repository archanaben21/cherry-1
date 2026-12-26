
const ITERATIONS = 310000;
const STORAGE_PREFIX = 'cherry-device-pin-';
const LOCKOUT_PREFIX = 'cherry-pin-lockout-';

const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION = 5 * 60 * 1000;

function getStorageKey(userId) {
  return `${STORAGE_PREFIX}${userId}`;
}

function getLockoutKey(userId) {
  return `${LOCKOUT_PREFIX}${userId}`;
}

function getCrypto() {
  if (!globalThis.crypto?.subtle) {
    throw new Error(
      'Secure PIN storage requires HTTPS or localhost.'
    );
  }

  return globalThis.crypto;
}

function toBase64(bytes) {
  return btoa(String.fromCharCode(...bytes));
}

function fromBase64(value) {
  return Uint8Array.from(atob(value), char => char.charCodeAt(0));
}

async function derivePinHash(pin, salt) {
  const crypto = getCrypto();

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: ITERATIONS,
      hash: 'SHA-256'
    },
    keyMaterial,
    256
  );

  return new Uint8Array(derivedBits);
}

// Used only to prevent two local profiles from sharing the same PIN.
// It does not update a profile's failed-attempt counter.
export async function pinMatches(userId, pin) {
  if (!userId || !/^\d{4}$/.test(String(pin))) return false;

  const stored = localStorage.getItem(getStorageKey(userId));
  if (!stored) return false;

  try {
    const record = JSON.parse(stored);
    if (
      record.version !== 1 ||
      record.algorithm !== 'PBKDF2-SHA256' ||
      record.iterations !== ITERATIONS ||
      !record.salt ||
      !record.hash
    ) return false;

    const expectedHash = fromBase64(record.hash);
    const actualHash = await derivePinHash(
      String(pin),
      fromBase64(record.salt)
    );

    return actualHash.length === expectedHash.length &&
      actualHash.every((value, index) => value === expectedHash[index]);
  } catch {
    return false;
  }
}

// Save a PIN verifier for the authenticated account on this device.
export async function setupPin(userId, pin) {
  if (!userId) {
    throw new Error('Your account session is missing.');
  }

  if (!/^\d{4}$/.test(pin)) {
    throw new Error('PIN must contain exactly 4 digits.');
  }

  const crypto = getCrypto();
  const salt = crypto.getRandomValues(new Uint8Array(16));

  const hash = await derivePinHash(pin, salt);

  const record = {
    version: 1,
    algorithm: 'PBKDF2-SHA256',
    iterations: ITERATIONS,
    salt: toBase64(salt),
    hash: toBase64(hash)
  };

  localStorage.setItem(
    getStorageKey(userId),
    JSON.stringify(record)
  );

  localStorage.removeItem(getLockoutKey(userId));

  return true;
}

// Check whether this account has a PIN configured on this device.
export function hasPin(userId) {
  if (!userId) return false;

  return Boolean(localStorage.getItem(getStorageKey(userId)));
}

// Verify the PIN and enforce a basic local lockout.
export async function verifyPin(userId, pin) {
  if (!userId) {
    throw new Error('Your account session is missing.');
  }

  if (!/^\d{4}$/.test(pin)) {
    throw new Error('Enter your 4-digit PIN.');
  }

  const lockoutKey = getLockoutKey(userId);

  let lockout = {};

  try {
    lockout = JSON.parse(localStorage.getItem(lockoutKey) || '{}');
  } catch {
    lockout = {};
  }

  const now = Date.now();

  if (lockout.lockedUntil > now) {
    const remaining = Math.ceil(
      (lockout.lockedUntil - now) / 1000
    );

    throw new Error(
      `Too many attempts. Try again in ${remaining} seconds.`
    );
  }

  const stored = localStorage.getItem(getStorageKey(userId));

  if (!stored) {
    throw new Error('No PIN is configured on this device.');
  }

  let record;

  try {
    record = JSON.parse(stored);
  } catch {
    throw new Error('PIN data is invalid. Please recover your account.');
  }

  if (
    record.version !== 1 ||
    record.algorithm !== 'PBKDF2-SHA256' ||
    record.iterations !== ITERATIONS ||
    !record.salt ||
    !record.hash
  ) {
    throw new Error('PIN configuration is invalid.');
  }

  const salt = fromBase64(record.salt);
  const expectedHash = fromBase64(record.hash);
  const actualHash = await derivePinHash(pin, salt);

  const matches =
    actualHash.length === expectedHash.length &&
    actualHash.every((value, index) => value === expectedHash[index]);

  if (matches) {
    localStorage.removeItem(lockoutKey);
    return true;
  }

  const attempts = (lockout.attempts || 0) + 1;

  localStorage.setItem(
    lockoutKey,
    JSON.stringify({
      attempts,
      lockedUntil:
        attempts >= MAX_ATTEMPTS
          ? now + LOCKOUT_DURATION
          : 0
    })
  );

  if (attempts >= MAX_ATTEMPTS) {
    throw new Error(
      'Too many incorrect PIN attempts. Try again in 5 minutes.'
    );
  }

  throw new Error(
    `Incorrect PIN. ${MAX_ATTEMPTS - attempts} attempts remaining.`
  );
}

// Remove the local PIN when the account is removed from this device.
export function removePin(userId) {
  if (!userId) return;

  localStorage.removeItem(getStorageKey(userId));
  localStorage.removeItem(getLockoutKey(userId));
}
