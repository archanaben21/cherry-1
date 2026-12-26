
import Dexie from 'dexie';

export const db = new Dexie('CHERRY_Database');

// Version 1: Original database.
db.version(1).stores({
  memories: '++id, title, date, createdAt',
  notes: '++id, title, createdAt',
  collections: '++id, name, createdAt'
});

// Version 2: Add account ownership.
db.version(2).stores({
  memories: '++id, title, date, createdAt, ownerId',
  notes: '++id, title, createdAt, ownerId',
  collections: '++id, name, createdAt, ownerId'
});

// Version 3: App metadata.
db.version(3).stores({
  memories: '++id, title, date, createdAt, ownerId',
  notes: '++id, title, createdAt, ownerId',
  collections: '++id, name, createdAt, ownerId',
  appMeta: '&key'
});

// Version 4: Private local image storage.
db.version(4).stores({
  memories: '++id, title, date, createdAt, ownerId',
  notes: '++id, title, createdAt, ownerId',
  collections: '++id, name, createdAt, ownerId',
  appMeta: '&key',
  localPhotos: '++id, ownerId, createdAt'
});

// Version 5: Independent photo library.
db.version(5).stores({
  memories: '++id, title, date, createdAt, ownerId',
  notes: '++id, title, createdAt, ownerId',
  collections: '++id, name, createdAt, ownerId',
  appMeta: '&key',
  localPhotos: '++id, ownerId, createdAt',
  photoLibrary:
    '++id, ownerId, capturedAt, year, month, latitude, longitude, fingerprint, createdAt'
});

// Version 6: Separate private Profile Posts.
db.version(6).stores({
  memories: '++id, title, date, createdAt, ownerId',
  notes: '++id, title, createdAt, ownerId',
  collections: '++id, name, createdAt, ownerId',
  appMeta: '&key',
  localPhotos: '++id, ownerId, createdAt',
  photoLibrary:
    '++id, ownerId, capturedAt, year, month, latitude, longitude, fingerprint, createdAt',
  profilePosts: '++id, ownerId, createdAt'
});

// Version 7: Encrypted Social Posts and Saved Posts.
db.version(7).stores({
  memories: '++id, title, date, createdAt, ownerId',
  notes: '++id, title, createdAt, ownerId',
  collections: '++id, name, createdAt, ownerId',
  appMeta: '&key',
  localPhotos: '++id, ownerId, createdAt',
  photoLibrary:
    '++id, ownerId, capturedAt, year, month, latitude, longitude, fingerprint, createdAt',
  profilePosts: '++id, ownerId, createdAt',
  socialPosts: '++id, ownerId, createdAt'
});


// Version 8: Staged encrypted Photo Library.
// Original photoLibrary records remain untouched.
db.version(8).stores({
  memories: '++id, title, date, createdAt, ownerId',
  notes: '++id, title, createdAt, ownerId',
  collections: '++id, name, createdAt, ownerId',
  appMeta: '&key',
  localPhotos: '++id, ownerId, createdAt',
  photoLibrary:
    '++id, ownerId, capturedAt, year, month, latitude, longitude, fingerprint, createdAt',
  profilePosts: '++id, ownerId, createdAt',
  socialPosts: '++id, ownerId, createdAt',
  photoLibrarySecure: '++id, ownerId'
});