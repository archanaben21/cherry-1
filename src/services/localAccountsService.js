import { hasPin, pinMatches } from './pinService';

const ACCOUNTS_KEY = 'cherry-local-profiles-v1';
const LEGACY_OWNER_ID = 'cherry-development';

function readAccounts() {
  try {
    const accounts = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '[]');
    return Array.isArray(accounts)
      ? accounts.filter(account =>
          typeof account?.id === 'string' &&
          typeof account?.name === 'string'
        )
      : [];
  } catch {
    return [];
  }
}

function writeAccounts(accounts) {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function getLegacyProfileName() {
  try {
    const profile = JSON.parse(
      localStorage.getItem('cherry-profile-development') || '{}'
    );
    const name = profile?.displayName?.trim();
    return name && name !== 'Your name' ? name : 'Your name';
  } catch {
    return 'Your name';
  }
}

export function getLocalAccounts() {
  const accounts = readAccounts();
  if (accounts.length || !hasPin(LEGACY_OWNER_ID)) return accounts;

  // Keep the existing single-profile installation and encrypted data intact.
  const migrated = [{
    id: LEGACY_OWNER_ID,
    name: getLegacyProfileName()
  }];
  writeAccounts(migrated);
  return migrated;
}

export function saveLocalAccount({ id, name }) {
  const cleanName = String(name || '').trim();
  if (!id || !cleanName) {
    throw new Error('Enter the name for this CHERRY profile.');
  }

  const accounts = getLocalAccounts();
  const duplicate = accounts.some(account =>
    account.id !== id && account.name.toLocaleLowerCase() === cleanName.toLocaleLowerCase()
  );
  if (duplicate) {
    throw new Error('That name is already used on this device. Choose a different name.');
  }

  const next = accounts.filter(account => account.id !== id);
  next.push({ id, name: cleanName });
  writeAccounts(next);
  return { id, name: cleanName };
}

export function updateLocalAccountName(id, name) {
  const cleanName = String(name || '').trim();
  if (!id || !cleanName) return;

  const accounts = getLocalAccounts();
  if (!accounts.some(account => account.id === id)) return;
  saveLocalAccount({ id, name: cleanName });
}

export async function isLocalPinInUse(pin) {
  const accounts = getLocalAccounts();
  for (const account of accounts) {
    if (await pinMatches(account.id, pin)) return true;
  }
  return false;
}

export function findLocalAccountByName(name) {
  const normalized = String(name || '').trim().toLocaleLowerCase();
  if (!normalized) return null;
  return getLocalAccounts().find(account =>
    account.name.toLocaleLowerCase() === normalized
  ) || null;
}

export function getLegacyLocalOwnerId() {
  return LEGACY_OWNER_ID;
}
