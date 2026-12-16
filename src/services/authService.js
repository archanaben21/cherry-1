
import { supabase } from './supabase';

// Check username availability.
export async function checkUsernameAvailable(username) {
  const cleanUsername = username.trim().toLowerCase();

  if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
    throw new Error(
      'Username must be 3–20 characters and contain only letters, numbers or underscores.'
    );
  }

  const { data, error } = await supabase.rpc(
    'is_username_available',
    { candidate_username: cleanUsername }
  );

  if (error) throw error;

  return data === true;
}

// Create an account and send its verification link.
export async function signUp({ fullName, username, email }) {
  const cleanName = fullName.trim();
  const cleanUsername = username.trim().toLowerCase();
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanName || !cleanUsername || !cleanEmail) {
    throw new Error('Please complete all required fields.');
  }

  if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
    throw new Error(
      'Username must be 3–20 characters and contain only letters, numbers or underscores.'
    );
  }

  const available = await checkUsernameAvailable(cleanUsername);

  if (!available) {
    throw new Error('That username is already taken.');
  }

  const { data, error } = await supabase.auth.signInWithOtp({
    email: cleanEmail,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${window.location.origin}/?auth=callback`,
      data: {
        full_name: cleanName,
        username: cleanUsername
      }
    }
  });

  if (error) throw error;

  return data;
}

// Resend a verification link to an existing account.
export async function resendVerificationEmail(email) {
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanEmail) {
    throw new Error('Please enter your email address.');
  }

  const { data, error } = await supabase.auth.signInWithOtp({
    email: cleanEmail,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${window.location.origin}/?auth=callback`
    }
  });

  if (error) throw error;

  return data;
}

// Verify an existing account on a new device.
export async function sendDeviceLoginLink(email) {
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanEmail) {
    throw new Error('Please enter your email address.');
  }

  const { data, error } = await supabase.auth.signInWithOtp({
    email: cleanEmail,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${window.location.origin}/?auth=callback`
    }
  });

  if (error) throw error;

  return data;
}

// Request an account recovery email.
export async function requestPinRecovery(email) {
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanEmail) {
    throw new Error('Please enter your account email.');
  }

  const { data, error } = await supabase.auth.resetPasswordForEmail(
    cleanEmail,
    {
      redirectTo: `${window.location.origin}/?auth=recovery`
    }
  );

  if (error) throw error;

  return data;
}

// Get the current Supabase session.
export async function getCurrentSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error) throw error;

  return data.session;
}

// Listen for Supabase authentication changes.
export function listenToAuthChanges(callback) {
  const { data } = supabase.auth.onAuthStateChange(
    (event, session) => callback(event, session)
  );

  return () => data.subscription.unsubscribe();
}

// Sign out from this device.
export async function signOut() {
  const { error } = await supabase.auth.signOut({
    scope: 'local'
  });

  if (error) throw error;
}
