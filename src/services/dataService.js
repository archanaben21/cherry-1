
import { db } from '../database/db';
import {
  encryptRecord,
  decryptRecord
} from './encryptionService';

const timestamp = () => new Date().toISOString();
const migrationPromises = new Map();

function requireOwner(ownerId) {
  if (!ownerId) {
    throw new Error('Your CHERRY account is not authenticated.');
  }

  return ownerId;
}

function isEncryptedRecord(record) {
  return (
    record?.encryptionVersion === 1 &&
    record?.encryptedData
  );
}

// Remove database metadata before encrypting the actual record.
function getRecordContent(record) {
  const {
    id,
    ownerId,
    encryptedData,
    encryptionVersion,
    ...content
  } = record;

  return content;
}

async function createEncryptedRecord(content, ownerId, id) {
  const encryptedData = await encryptRecord(content);

  const result = {
    ownerId,
    encryptionVersion: 1,
    encryptedData
  };

  if (id !== undefined) {
    result.id = id;
  }

  return result;
}

async function decryptStoredRecord(record) {
  if (!record) {
    throw new Error('Record not found.');
  }

  const content = isEncryptedRecord(record)
    ? await decryptRecord(record.encryptedData)
    : getRecordContent(record);

  return {
    ...content,
    id: record.id,
    ownerId: record.ownerId
  };
}

// Migrate existing plaintext records safely.
// Encryption happens before the database transaction.
// The transaction replaces all records together or none of them.
async function migrateOwnerData(ownerId) {
  const owner = requireOwner(ownerId);
  const markerKey = `cherry-data-encryption-v1:${owner}`;

  const existingMarker = await db.appMeta.get(markerKey);

  if (existingMarker) {
    return;
  }

  const tables = [
    db.memories,
    db.notes,
    db.collections
  ];

  const snapshots = [];

  for (const table of tables) {
    const records = await table
      .where('ownerId')
      .equals(owner)
      .toArray();

    for (const record of records) {
      if (!isEncryptedRecord(record)) {
        snapshots.push({
          table,
          original: record
        });
      }
    }
  }

  // Prepare encrypted copies outside the transaction.
  const replacements = await Promise.all(
    snapshots.map(async ({ table, original }) => ({
      table,
      original,
      replacement: await createEncryptedRecord(
        getRecordContent(original),
        owner,
        original.id
      )
    }))
  );

  // Replace records atomically.
  await db.transaction(
    'rw',
    db.appMeta,
    ...tables,
    async () => {
      const marker = await db.appMeta.get(markerKey);

      if (marker) {
        return;
      }

      for (const item of replacements) {
        const current = await item.table.get(item.original.id);

        if (
          !current ||
          JSON.stringify(current) !==
            JSON.stringify(item.original)
        ) {
          throw new Error(
            'Your CHERRY data changed during encryption. Please try again.'
          );
        }

        // put() replaces the old record completely.
        // This prevents old plaintext fields remaining in IndexedDB.
        await item.table.put(item.replacement);
      }

      await db.appMeta.put({
        key: markerKey,
        ownerId: owner,
        completedAt: timestamp(),
        encryptedRecords: replacements.length,
        version: 1
      });
    }
  );
}

async function ensureEncryptedData(ownerId) {
  const owner = requireOwner(ownerId);

  if (!migrationPromises.has(owner)) {
    const migration = migrateOwnerData(owner)
      .catch(error => {
        migrationPromises.delete(owner);
        throw error;
      });

    migrationPromises.set(owner, migration);
  }

  return migrationPromises.get(owner);
}

async function getAllRecords(table, ownerId) {
  const owner = requireOwner(ownerId);

  await ensureEncryptedData(owner);

  const storedRecords = await table
    .where('ownerId')
    .equals(owner)
    .toArray();

  const records = await Promise.all(
    storedRecords.map(decryptStoredRecord)
  );

  return records.sort((a, b) =>
    String(b.createdAt || '').localeCompare(
      String(a.createdAt || '')
    )
  );
}

async function addRecord(table, ownerId, data) {
  const owner = requireOwner(ownerId);

  await ensureEncryptedData(owner);

  const content = {
    ...data,
    createdAt: timestamp()
  };

  const encryptedRecord = await createEncryptedRecord(
    content,
    owner
  );

  return table.add(encryptedRecord);
}

async function updateRecord(table, ownerId, id, data, label) {
  const owner = requireOwner(ownerId);

  await ensureEncryptedData(owner);

  const storedRecord = await table.get(id);

  if (!storedRecord || storedRecord.ownerId !== owner) {
    throw new Error(`${label} not found in this account.`);
  }

  const existingContent = await decryptStoredRecord(storedRecord);

  const updatedContent = {
    ...existingContent,
    ...data
  };

  const encryptedRecord = await createEncryptedRecord(
    getRecordContent(updatedContent),
    owner,
    id
  );

  // Replace the entire record so plaintext fields are not retained.
  return table.put(encryptedRecord);
}

async function deleteRecord(table, ownerId, id, label) {
  const owner = requireOwner(ownerId);

  const record = await table.get(id);

  if (!record || record.ownerId !== owner) {
    throw new Error(`${label} not found in this account.`);
  }

  return table.delete(id);
}

// Claim existing unassigned records for the first verified account.
export async function claimLegacyData(ownerId) {
  const owner = requireOwner(ownerId);

  return db.transaction(
    'rw',
    db.appMeta,
    db.memories,
    db.notes,
    db.collections,
    async () => {
      const claim = await db.appMeta.get('legacy-data-owner');

      if (claim) {
        if (claim.ownerId !== owner) {
          throw new Error(
            'Existing CHERRY data has already been assigned to another account.'
          );
        }

        return {
          claimed: true,
          alreadyClaimed: true
        };
      }

      const tables = [
        db.memories,
        db.notes,
        db.collections
      ];

      let transferred = 0;

      for (const table of tables) {
        const records = await table.toArray();

        for (const record of records) {
          if (!record.ownerId) {
            await table.update(record.id, {
              ownerId: owner
            });

            transferred += 1;
          }
        }
      }

      await db.appMeta.add({
        key: 'legacy-data-owner',
        ownerId: owner,
        claimedAt: timestamp(),
        transferred
      });

      return {
        claimed: true,
        alreadyClaimed: false,
        transferred
      };
    }
  );
}

export const dataService = {
  memories: {
    getAll: ownerId =>
      getAllRecords(db.memories, ownerId),

    add: (ownerId, data) =>
      addRecord(db.memories, ownerId, data),

    update: (ownerId, id, data) =>
      updateRecord(db.memories, ownerId, id, data, 'Memory'),

    delete: (ownerId, id) =>
      deleteRecord(db.memories, ownerId, id, 'Memory')
  },

  notes: {
    getAll: ownerId =>
      getAllRecords(db.notes, ownerId),

    add: (ownerId, data) =>
      addRecord(db.notes, ownerId, data),

    update: (ownerId, id, data) =>
      updateRecord(db.notes, ownerId, id, data, 'Note'),

    delete: (ownerId, id) =>
      deleteRecord(db.notes, ownerId, id, 'Note')
  },

  collections: {
    getAll: ownerId =>
      getAllRecords(db.collections, ownerId),

    add: async (ownerId, data) => {
      const owner = requireOwner(ownerId);

      return addRecord(
        db.collections,
        owner,
        {
          ...data,
          memoryIds: []
        }
      );
    },

    update: (ownerId, id, data) =>
      updateRecord(
        db.collections,
        ownerId,
        id,
        data,
        'Collection'
      ),

    delete: (ownerId, id) =>
      deleteRecord(db.collections, ownerId, id, 'Collection')
  }
};
