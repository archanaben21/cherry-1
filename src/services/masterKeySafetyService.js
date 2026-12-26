
import { db } from '../database/db';

// Checks for records that depend on the existing master key.
// This function only reads IndexedDB. It never changes or deletes data.
export async function hasEncryptedUserData(ownerId) {
  if (!ownerId) {
    throw new Error('A valid CHERRY account is required.');
  }

  const encryptedRecord = record => {
    if (!record) return false;

    return (
      record.encryptionVersion !== undefined ||
      Object.keys(record).some(key =>
        key.startsWith('encrypted')
      )
    );
  };

  const tables = [
    db.memories,
    db.notes,
    db.collections,
    db.localPhotos,
    db.profilePosts,
    db.socialPosts
  ];

  for (const table of tables) {
    const records = await table
      .where('ownerId')
      .equals(ownerId)
      .toArray();

    if (records.some(encryptedRecord)) {
      return true;
    }
  }

  // Profile encryption may be stored in appMeta.
  const metadata = await db.appMeta.toArray();

  const encryptedMetadata = metadata.some(record =>
    record.ownerId === ownerId &&
    encryptedRecord(record)
  );

  return encryptedMetadata;
}
