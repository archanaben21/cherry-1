
import Dexie from 'dexie';

export const db = new Dexie('CHERRY_Database');

db.version(1).stores({
  memories: '++id, title, date, createdAt',
  notes: '++id, title, createdAt',
  collections: '++id, name, createdAt'
});
