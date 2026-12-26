
import { db } from '../database/db';
import { encryptRecord, decryptRecord } from './encryptionService';

const POSTS_KEY = 'cherry-social-posts';
const SAVED_KEY = 'cherry_saved_social_posts';
const EVENT_NAME = 'cherry-social-data-updated';

function requireOwner(ownerId) {
  if (!ownerId) {
    throw new Error('Your CHERRY account is not authenticated.');
  }

  return ownerId;
}

function readLegacyArray(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function normalisePosts(posts) {
  if (!Array.isArray(posts)) return [];

  return posts.map(post => ({
    ...post,
    likes: Array.isArray(post.likes) ? post.likes : [],
    comments: Array.isArray(post.comments) ? post.comments : [],
    createdAt: post.createdAt || Date.now(),
  }));
}

function markerKey(ownerId) {
  return `social-data-encryption-v1:${ownerId}`;
}

async function getStoredSocialData(ownerId) {
  const marker = await db.appMeta.get(markerKey(ownerId));

  if (!marker?.recordId) return null;

  const record = await db.socialPosts.get(marker.recordId);

  if (!record?.encryptedData || record.ownerId !== ownerId) {
    throw new Error(
      'Encrypted Social data could not be found. Your original backup has not been deleted.'
    );
  }

  return decryptRecord(record.encryptedData);
}

/**
 * Load encrypted Social data.
 * On first use, migrate existing localStorage data.
 * Original localStorage backups are deliberately retained.
 */
export async function loadSocialData(ownerId) {
  const owner = requireOwner(ownerId);

  const existing = await getStoredSocialData(owner);

  if (existing) {
    return {
      posts: normalisePosts(existing.posts),
      savedPosts: normalisePosts(existing.savedPosts),
    };
  }

  const socialData = {
    posts: normalisePosts(readLegacyArray(POSTS_KEY)),
    savedPosts: normalisePosts(readLegacyArray(SAVED_KEY)),
  };

  const encryptedData = await encryptRecord(socialData);

  await db.transaction(
    'rw',
    db.socialPosts,
    db.appMeta,
    async () => {
      const existingMarker = await db.appMeta.get(markerKey(owner));

      if (existingMarker?.recordId) return;

      const recordId = await db.socialPosts.add({
        ownerId: owner,
        encryptionVersion: 1,
        encryptedData,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      await db.appMeta.put({
        key: markerKey(owner),
        ownerId: owner,
        recordId,
        encryptionVersion: 1,
        migratedAt: new Date().toISOString(),
      });
    }
  );

  const migratedData = await getStoredSocialData(owner);

  if (!migratedData) {
    throw new Error('Social data migration could not be verified.');
  }

  return {
    posts: normalisePosts(migratedData.posts),
    savedPosts: normalisePosts(migratedData.savedPosts),
  };
}

/**
 * Save feed posts and saved posts together.
 * Only encrypted data is written to the socialPosts table.
 */
export async function saveSocialData(ownerId, data) {
  const owner = requireOwner(ownerId);

  const current = await loadSocialData(owner);

  const socialData = {
    posts: normalisePosts(data?.posts ?? current.posts),
    savedPosts: normalisePosts(data?.savedPosts ?? current.savedPosts),
  };

  const encryptedData = await encryptRecord(socialData);
  const key = markerKey(owner);

  await db.transaction(
    'rw',
    db.socialPosts,
    db.appMeta,
    async () => {
      const marker = await db.appMeta.get(key);

      if (!marker?.recordId) {
        throw new Error('Social data storage is not initialised.');
      }

      const record = await db.socialPosts.get(marker.recordId);

      if (!record || record.ownerId !== owner) {
        throw new Error('Your encrypted Social data could not be updated.');
      }

      await db.socialPosts.put({
        ...record,
        encryptionVersion: 1,
        encryptedData,
        updatedAt: new Date().toISOString(),
      });
    }
  );

  const verified = await getStoredSocialData(owner);

  if (!verified) {
    throw new Error('Social data save could not be verified.');
  }

  window.dispatchEvent(
    new CustomEvent(EVENT_NAME, {
      detail: {
        ownerId: owner,
        posts: socialData.posts,
        savedPosts: socialData.savedPosts,
      },
    })
  );

  return true;
}

/**
 * Listen for updates within this browser window.
 */
export function subscribeToSocialData(ownerId, callback) {
  const owner = requireOwner(ownerId);

  function handleUpdate(event) {
    if (event.detail?.ownerId !== owner) return;

    callback({
      posts: normalisePosts(event.detail.posts),
      savedPosts: normalisePosts(event.detail.savedPosts),
    });
  }

  window.addEventListener(EVENT_NAME, handleUpdate);

  return () => {
    window.removeEventListener(EVENT_NAME, handleUpdate);
  };
}
