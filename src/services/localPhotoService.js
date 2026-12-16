
import { db } from '../database/db';

function requireOwner(ownerId) {
  if (!ownerId) {
    throw new Error('Your local CHERRY account is missing.');
  }

  return ownerId;
}

export const localPhotoService = {
  async save(ownerId, file, metadata = {}) {
    const owner = requireOwner(ownerId);

    if (!(file instanceof Blob) || file.size === 0) {
      throw new Error('Please select a valid photo.');
    }

    return db.localPhotos.add({
      ownerId: owner,
      blob: file,
      name: file.name || 'memory-photo',
      type: file.type || 'image/jpeg',
      size: file.size,
      capturedAt: metadata.capturedAt || null,
      latitude: metadata.latitude ?? null,
      longitude: metadata.longitude ?? null,
      locationName: metadata.locationName || null,
      createdAt: new Date().toISOString()
    });
  },

  async get(ownerId, photoId) {
    const owner = requireOwner(ownerId);
    const photo = await db.localPhotos.get(photoId);

    if (!photo || photo.ownerId !== owner) {
      return null;
    }

    return photo;
  },

  async delete(ownerId, photoId) {
    const owner = requireOwner(ownerId);
    const photo = await db.localPhotos.get(photoId);

    if (!photo || photo.ownerId !== owner) {
      return false;
    }

    await db.localPhotos.delete(photoId);
    return true;
  }
};
