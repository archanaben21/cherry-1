
import { db } from '../database/db';
import { encryptRecord, decryptRecord } from './encryptionService';

const PROFILE_DEFAULTS = {
  displayName: 'Your name',
  username: '',
  email: '',
  bio: '',
  isPrivate: true,
  photo: ''
};

function getProfileKey(ownerId) {
  if (!ownerId) {
    throw new Error('A valid CHERRY owner is required.');
  }

  return `profile-encryption-v1:${ownerId}`;
}

function validateProfile(profile) {
  if (
    !profile ||
    typeof profile !== 'object' ||
    Array.isArray(profile)
  ) {
    throw new Error('Invalid profile data.');
  }

  return {
    ...PROFILE_DEFAULTS,
    ...profile
  };
}

/**
 * Loads an encrypted profile.
 * If no encrypted profile exists, safely migrates
 * the existing plaintext profile from localStorage.
 *
 * The original plaintext profile is retained as a
 * backup until migration is separately verified.
 */
export async function loadProfile(ownerId, legacyStorageKey) {
  const key = getProfileKey(ownerId);

  const existing = await db.appMeta.get(key);

  if (existing) {
    if (
      existing.ownerId !== ownerId ||
      existing.encryptionVersion !== 1
    ) {
      throw new Error('Profile encryption record is invalid.');
    }

    return validateProfile(
      await decryptRecord(existing.encryptedData)
    );
  }

  let legacyProfile = {};

  try {
    const saved = localStorage.getItem(legacyStorageKey);

    if (saved) {
      legacyProfile = JSON.parse(saved);

      if (
        !legacyProfile ||
        typeof legacyProfile !== 'object' ||
        Array.isArray(legacyProfile)
      ) {
        throw new Error('Existing profile data is invalid.');
      }
    }
  } catch {
    throw new Error(
      'Could not read your existing profile. Your original data has not been deleted.'
    );
  }

  const profile = validateProfile(legacyProfile);
  const encryptedData = await encryptRecord(profile);

  await db.appMeta.put({
    key,
    ownerId,
    encryptionVersion: 1,
    encryptedData,
    updatedAt: new Date().toISOString()
  });

  // Verify that the saved record can be decrypted.
  const savedRecord = await db.appMeta.get(key);

  if (!savedRecord) {
    throw new Error('Could not verify encrypted profile storage.');
  }

  const verifiedProfile = validateProfile(
    await decryptRecord(savedRecord.encryptedData)
  );

  if (JSON.stringify(profile) !== JSON.stringify(verifiedProfile)) {
    throw new Error('Profile encryption verification failed.');
  }

  return verifiedProfile;
}

/**
 * Saves and verifies an encrypted profile.
 */
export async function saveProfile(ownerId, profile) {
  const key = getProfileKey(ownerId);
  const validProfile = validateProfile(profile);
  const encryptedData = await encryptRecord(validProfile);

  await db.appMeta.put({
    key,
    ownerId,
    encryptionVersion: 1,
    encryptedData,
    updatedAt: new Date().toISOString()
  });

  const savedRecord = await db.appMeta.get(key);

  if (!savedRecord || savedRecord.ownerId !== ownerId) {
    throw new Error('Could not verify your saved profile.');
  }

  const verifiedProfile = validateProfile(
    await decryptRecord(savedRecord.encryptedData)
  );

  if (
    JSON.stringify(validProfile) !==
    JSON.stringify(verifiedProfile)
  ) {
    throw new Error('Saved profile verification failed.');
  }

  return verifiedProfile;
}
