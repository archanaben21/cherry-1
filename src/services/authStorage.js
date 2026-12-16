
const DEVICE_ACCOUNT_KEY = 'cherry-device-account';
const APP_LOCK_KEY = 'cherry-app-locked';

export function saveDeviceAccount(user) {
  if (!user?.id || !user?.email) {
    throw new Error('A verified account is required.');
  }

  const account = {
    id: user.id,
    email: user.email,
    username: user.user_metadata?.username || '',
    fullName: user.user_metadata?.full_name || '',
    verifiedAt: new Date().toISOString()
  };

  localStorage.setItem(
    DEVICE_ACCOUNT_KEY,
    JSON.stringify(account)
  );

  setAppLocked(true);
}

export function getDeviceAccount() {
  try {
    const account = JSON.parse(
      localStorage.getItem(DEVICE_ACCOUNT_KEY) || 'null'
    );

    return account?.id ? account : null;
  } catch {
    return null;
  }
}

export function clearDeviceAccount() {
  localStorage.removeItem(DEVICE_ACCOUNT_KEY);
  localStorage.removeItem(APP_LOCK_KEY);
}

export function setAppLocked(locked) {
  localStorage.setItem(
    APP_LOCK_KEY,
    String(Boolean(locked))
  );
}

export function isAppLocked() {
  return localStorage.getItem(APP_LOCK_KEY) !== 'false';
}
