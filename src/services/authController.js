
import { supabase } from './supabase';

import {
  signUp,
  resendVerificationEmail,
  sendDeviceLoginLink,
  requestPinRecovery,
  signOut
} from './authService';

import {
  setupPin,
  hasPin,
  verifyPin
} from './pinService';

import {
  saveDeviceAccount,
  getDeviceAccount,
  clearDeviceAccount,
  setAppLocked
} from './authStorage';

import { claimLegacyData } from './dataService';

async function requireSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error) throw error;

  const user = data.session?.user;

  if (!user?.id || !user?.email_confirmed_at) {
    throw new Error(
      'Your verified account session has expired. Please verify your email again.'
    );
  }

  return user;
}

export async function registerAccount(details) {
  return signUp(details);
}

export async function resendSignupVerification(email) {
  return resendVerificationEmail(email);
}

export async function requestDeviceVerification(email) {
  return sendDeviceLoginLink(email);
}

export async function completeEmailVerification(user) {
  const sessionUser = await requireSession();

  if (!user?.id || sessionUser.id !== user.id) {
    throw new Error('The verified account does not match this session.');
  }

  await claimLegacyData(sessionUser.id);

  saveDeviceAccount(sessionUser);
  setAppLocked(true);

  return {
    user: sessionUser,
    needsPinSetup: !hasPin(sessionUser.id)
  };
}

export async function createDevicePin(pin) {
  const user = await requireSession();
  const account = getDeviceAccount();

  if (!account || account.id !== user.id) {
    throw new Error('Please verify your account on this device first.');
  }

  await setupPin(user.id, pin);
  setAppLocked(false);

  return true;
}

export async function unlockDevice(pin) {
  const user = await requireSession();
  const account = getDeviceAccount();

  if (!account || account.id !== user.id) {
    throw new Error('Please verify your account on this device again.');
  }

  await verifyPin(user.id, pin);
  setAppLocked(false);

  return true;
}

export function lockDevice() {
  setAppLocked(true);
}

export async function getDeviceAuthState() {
  const user = await requireSession();
  const account = getDeviceAccount();

  if (!account || account.id !== user.id) {
    return {
      authenticated: false,
      needsEmailVerification: true,
      needsPinSetup: false
    };
  }

  return {
    authenticated: true,
    needsEmailVerification: false,
    needsPinSetup: !hasPin(user.id),
    user
  };
}

export async function recoverDevicePin(email) {
  return requestPinRecovery(email);
}

// Save a replacement PIN after the recovery email has been verified.
export async function completePinRecovery(pin) {
  const user = await requireSession();

  await claimLegacyData(user.id);
  saveDeviceAccount(user);

  await setupPin(user.id, pin);

  setAppLocked(false);

  return true;
}

export async function logoutAccount() {
  await signOut();
  clearDeviceAccount();

  return true;
}
