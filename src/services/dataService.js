
import { db } from '../database/db';

const timestamp = () => new Date().toISOString();

export const dataService = {
  memories: {
    getAll: () => db.memories.orderBy('createdAt').reverse().toArray(),
    add: (data) => db.memories.add({ ...data, createdAt: timestamp() }),
    update: (id, data) => db.memories.update(id, data),
    delete: (id) => db.memories.delete(id)
  },

  notes: {
    getAll: () => db.notes.orderBy('createdAt').reverse().toArray(),
    add: (data) => db.notes.add({ ...data, createdAt: timestamp() }),
    update: (id, data) => db.notes.update(id, data),
    delete: (id) => db.notes.delete(id)
  },

  collections: {
    getAll: () => db.collections.orderBy('createdAt').reverse().toArray(),
    add: (data) => db.collections.add({
      ...data,
      memoryIds: [],
      createdAt: timestamp()
    }),
    update: (id, data) => db.collections.update(id, data),
    delete: (id) => db.collections.delete(id)
  }
};
