
import { supabase } from "./supabase";

const ALGORITHM = "AES-GCM";
const KEY_LENGTH = 256;
const IV_LENGTH = 12;
const RECOVERY_BYTES = 32;
const VERSION = 1;

const MASTER_KEY_CONTEXT = new TextEncoder().encode(
  "CHERRY-MASTER-KEY-RECOVERY-V1"
);

function checkCrypto() {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Secure Web Crypto API unavailable.");
  }
}

function bytesToBase64URL(bytes) {
  let binary = "";

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64URLToBytes(value) {
  if (
    typeof value !== "string" ||
    !/^[A-Za-z0-9_-]+$/.test(value)
  ) {
    throw new Error("Invalid encoded data.");
  }

  const base64 = value
    .replace(/-/g, "+")
    .replace(/_/g, "/");

  const binary = atob(
    base64 + "=".repeat((4 - base64.length % 4) % 4)
  );

  return Uint8Array.from(
    binary,
    character => character.charCodeAt(0)
  );
}

async function getAuthenticatedUser() {
  const { data, error } = await supabase.auth.getUser();

  if (error) throw error;

  if (!data.user?.id) {
    throw new Error("Please sign in first.");
  }

  return data.user;
}

export function generateRecoveryKey() {
  checkCrypto();

  return bytesToBase64URL(
    crypto.getRandomValues(new Uint8Array(RECOVERY_BYTES))
  );
}

export function validateRecoveryKey(recoveryKey) {
  try {
    return base64URLToBytes(recoveryKey).length === RECOVERY_BYTES;
  } catch {
    return false;
  }
}

async function importRecoveryKey(recoveryKey) {
  if (!validateRecoveryKey(recoveryKey)) {
    throw new Error("Invalid recovery key.");
  }

  const bytes = base64URLToBytes(recoveryKey);

  try {
    return await crypto.subtle.importKey(
      "raw",
      bytes,
      { name: ALGORITHM },
      false,
      ["encrypt", "decrypt"]
    );
  } finally {
    bytes.fill(0);
  }
}

function validateWrappedMasterKey(bundle) {
  if (
    !bundle ||
    bundle.version !== VERSION ||
    bundle.algorithm !== "AES-256-GCM"
  ) {
    throw new Error("Unsupported recovery backup.");
  }

  const iv = base64URLToBytes(bundle.iv);
  const ciphertext = base64URLToBytes(bundle.ciphertext);

  if (iv.length !== IV_LENGTH || ciphertext.length !== 48) {
    throw new Error("Invalid recovery backup.");
  }

  return true;
}

// Generate master key and encrypted recovery backup.
export async function createRecoveryBundle() {
  checkCrypto();

  const temporaryMasterKey =
    await crypto.subtle.generateKey(
      {
        name: ALGORITHM,
        length: KEY_LENGTH
      },
      true,
      ["encrypt", "decrypt"]
    );

  const recoveryKey = generateRecoveryKey();

  const masterBytes = new Uint8Array(
    await crypto.subtle.exportKey(
      "raw",
      temporaryMasterKey
    )
  );

  try {
    const wrappingKey = await importRecoveryKey(recoveryKey);

    const iv = crypto.getRandomValues(
      new Uint8Array(IV_LENGTH)
    );

    const ciphertext = await crypto.subtle.encrypt(
      {
        name: ALGORITHM,
        iv,
        additionalData: MASTER_KEY_CONTEXT,
        tagLength: 128
      },
      wrappingKey,
      masterBytes
    );

    const masterKey = await crypto.subtle.importKey(
      "raw",
      masterBytes,
      { name: ALGORITHM },
      false,
      ["encrypt", "decrypt"]
    );

    return {
      masterKey,
      recoveryKey,
      wrappedMasterKey: {
        version: VERSION,
        algorithm: "AES-256-GCM",
        iv: bytesToBase64URL(iv),
        ciphertext: bytesToBase64URL(
          new Uint8Array(ciphertext)
        )
      }
    };
  } finally {
    masterBytes.fill(0);
  }
}

// Restore master key using recovery key.
export async function restoreMasterKey(
  recoveryKey,
  wrappedMasterKey
) {
  checkCrypto();

  validateWrappedMasterKey(wrappedMasterKey);

  const iv = base64URLToBytes(wrappedMasterKey.iv);
  const ciphertext = base64URLToBytes(
    wrappedMasterKey.ciphertext
  );

  const wrappingKey = await importRecoveryKey(recoveryKey);

  const masterBytes = new Uint8Array(
    await crypto.subtle.decrypt(
      {
        name: ALGORITHM,
        iv,
        additionalData: MASTER_KEY_CONTEXT,
        tagLength: 128
      },
      wrappingKey,
      ciphertext
    )
  );

  try {
    if (masterBytes.length !== 32) {
      throw new Error("Invalid master key.");
    }

    return await crypto.subtle.importKey(
      "raw",
      masterBytes,
      { name: ALGORITHM },
      false,
      ["encrypt", "decrypt"]
    );
  } finally {
    masterBytes.fill(0);
  }
}

// Save encrypted master-key backup.
// Deliberately refuses to overwrite an existing backup.
export async function saveMasterKeyBackup(wrappedMasterKey) {
  validateWrappedMasterKey(wrappedMasterKey);

  const user = await getAuthenticatedUser();

  const { data: existing, error: readError } = await supabase
    .from("user_key_backups")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (readError) throw readError;

  if (existing) {
    throw new Error(
      "A master-key backup already exists. Refusing to overwrite it."
    );
  }

  const { error } = await supabase
    .from("user_key_backups")
    .insert({
      user_id: user.id,
      wrapped_master_key: wrappedMasterKey,
      key_version: VERSION
    });

  if (error) throw error;

  return true;
}

// Retrieve encrypted backup for current authenticated user.
export async function getMasterKeyBackup() {
  const user = await getAuthenticatedUser();

  const { data, error } = await supabase
    .from("user_key_backups")
    .select("wrapped_master_key, key_version, created_at, updated_at")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    return null;
  }

  if (data.key_version !== VERSION) {
    throw new Error("Unsupported master-key backup version.");
  }

  validateWrappedMasterKey(data.wrapped_master_key);

  return data.wrapped_master_key;
}

// Retrieve and restore master key using recovery key.
export async function restoreMasterKeyFromSupabase(recoveryKey) {
  const backup = await getMasterKeyBackup();

  if (!backup) {
    throw new Error("No master-key backup found for this account.");
  }

  return restoreMasterKey(recoveryKey, backup);
}
