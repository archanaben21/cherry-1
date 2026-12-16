
import { db } from '../database/db';

const timestamp = () => new Date().toISOString();

function requireOwner(ownerId) {
  if (!ownerId) {
    throw new Error('Your CHERRY account is not authenticated.');
  }

  return ownerId;
}

// Claim existing unassigned records for the first verified account.
// This operation is atomic across all three data tables.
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
          // Never overwrite ownership already assigned to a record.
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
    getAll: async ownerId => {
      const owner = requireOwner(ownerId);

      const records = await db.memories
        .where('ownerId')
        .equals(owner)
        .toArray();

      return records.sort((a, b) =>
        String(b.createdAt || '').localeCompare(
          String(a.createdAt || '')
        )
      );
    },

    add: (ownerId, data) =>
      db.memories.add({
        ...data,
        ownerId: requireOwner(ownerId),
        createdAt: timestamp()
      }),

    update: async (ownerId, id, data) => {
      const owner = requireOwner(ownerId);
      const record = await db.memories.get(id);

      if (!record || record.ownerId !== owner) {
        throw new Error('Memory not found in this account.');
      }

      return db.memories.update(id, {
        ...data,
        ownerId: owner
      });
    },

    delete: async (ownerId, id) => {
      const owner = requireOwner(ownerId);
      const record = await db.memories.get(id);

      if (!record || record.ownerId !== owner) {
        throw new Error('Memory not found in this account.');
      }

      return db.memories.delete(id);
    }
  },

  notes: {
    getAll: async ownerId => {
      const owner = requireOwner(ownerId);

      const records = await db.notes
        .where('ownerId')
        .equals(owner)
        .toArray();

      return records.sort((a, b) =>
        String(b.createdAt || '').localeCompare(
          String(a.createdAt || '')
        )
      );
    },

    add: (ownerId, data) =>
      db.notes.add({
        ...data,
        ownerId: requireOwner(ownerId),
        createdAt: timestamp()
      }),

    update: async (ownerId, id, data) => {
      const owner = requireOwner(ownerId);
      const record = await db.notes.get(id);

      if (!record || record.ownerId !== owner) {
        throw new Error('Note not found in this account.');
      }

      return db.notes.update(id, {
        ...data,
        ownerId: owner
      });
    },

    delete: async (ownerId, id) => {
      const owner = requireOwner(ownerId);
      const record = await db.notes.get(id);

      if (!record || record.ownerId !== owner) {
        throw new Error('Note not found in this account.');
      }

      return db.notes.delete(id);
    }
  },

  collections: {
    getAll: async ownerId => {
      const owner = requireOwner(ownerId);

      const records = await db.collections
        .where('ownerId')
        .equals(owner)
        .toArray();

      return records.sort((a, b) =>
        String(b.createdAt || '').localeCompare(
          String(a.createdAt || '')
        )
      );
    },

    add: (ownerId, data) =>
      db.collections.add({
        ...data,
        ownerId: requireOwner(ownerId),
        memoryIds: [],
        createdAt: timestamp()
      }),

    update: async (ownerId, id, data) => {
      const owner = requireOwner(ownerId);
      const record = await db.collections.get(id);

      if (!record || record.ownerId !== owner) {
        throw new Error('Collection not found in this account.');
      }

      return db.collections.update(id, {
        ...data,
        ownerId: owner
      });
    },

    delete: async (ownerId, id) => {
      const owner = requireOwner(ownerId);
      const record = await db.collections.get(id);

      if (!record || record.ownerId !== owner) {
        throw new Error('Collection not found in this account.');
      }

      return db.collections.delete(id);
    }
  }
};
