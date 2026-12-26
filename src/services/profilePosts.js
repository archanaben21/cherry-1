
import { db } from '../database/db';
import { getActiveMasterKey } from './localKeyService';
import {
  encryptRecord,
  decryptRecord
} from './encryptionService';

const VERSION = 1;
const IV_LENGTH = 12;
const migrationPromises = new Map();

function requireOwner(ownerId) {
  if (!ownerId) {
    throw new Error('Your local CHERRY account is missing.');
  }

  return ownerId;
}

function isEncrypted(post) {
  return (
    post?.encryptionVersion === VERSION &&
    post?.encryptedMetadata &&
    post?.encryptedPhoto
  );
}

function getMetadata(post) {
  const {
    id,
    ownerId,
    photo,
    encryptedMetadata,
    encryptedPhoto,
    encryptionVersion,
    ...metadata
  } = post;

  return metadata;
}

async function encryptPhoto(blob) {
  if (!(blob instanceof Blob)) {
    throw new Error('A valid profile photo is required.');
  }

  const iv = crypto.getRandomValues(
    new Uint8Array(IV_LENGTH)
  );

  const encrypted = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      tagLength: 128
    },
    getActiveMasterKey(),
    await blob.arrayBuffer()
  );

  return {
    version: VERSION,
    algorithm: 'AES-256-GCM',
    iv,
    ciphertext: encrypted
  };
}

async function decryptPhoto(encryptedPhoto, type) {
  if (
    !encryptedPhoto ||
    encryptedPhoto.version !== VERSION ||
    encryptedPhoto.algorithm !== 'AES-256-GCM'
  ) {
    throw new Error('Invalid encrypted profile photo.');
  }

  const iv = new Uint8Array(encryptedPhoto.iv);

  if (
    iv.length !== IV_LENGTH ||
    !encryptedPhoto.ciphertext ||
    encryptedPhoto.ciphertext.byteLength < 16
  ) {
    throw new Error('The encrypted profile photo is damaged.');
  }

  try {
    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
        tagLength: 128
      },
      getActiveMasterKey(),
      encryptedPhoto.ciphertext
    );

    return new Blob([decrypted], {
      type: type || 'image/jpeg'
    });
  } catch {
    throw new Error(
      'Could not decrypt this profile photo.'
    );
  }
}

async function createEncryptedPost(
  ownerId,
  metadata,
  photo,
  id
) {
  const [encryptedMetadata, encryptedPhoto] =
    await Promise.all([
      encryptRecord(metadata),
      encryptPhoto(photo)
    ]);

  const result = {
    ownerId,
    encryptionVersion: VERSION,
    encryptedMetadata,
    encryptedPhoto
  };

  if (id !== undefined) {
    result.id = id;
  }

  return result;
}

async function decryptPost(post) {
  if (!isEncrypted(post)) {
    throw new Error('This profile post is not encrypted.');
  }

  const metadata = await decryptRecord(
    post.encryptedMetadata
  );

  const photo = await decryptPhoto(
    post.encryptedPhoto,
    metadata.type
  );

  return {
    ...metadata,
    id: post.id,
    ownerId: post.ownerId,
    photo
  };
}

async function migrateProfilePosts(ownerId) {
  const owner = requireOwner(ownerId);
  const markerKey =
    `cherry-profile-posts-encryption-v1:${owner}`;

  if (await db.appMeta.get(markerKey)) {
    return;
  }

  const posts = await db.profilePosts
    .where('ownerId')
    .equals(owner)
    .toArray();

  const snapshots = posts.filter(
    post => !isEncrypted(post)
  );

  const replacements = await Promise.all(
    snapshots.map(async original => {
      if (!(original.photo instanceof Blob)) {
        throw new Error(
          `Profile post ${original.id} has an invalid photo.`
        );
      }

      const metadata = {
        ...getMetadata(original),
        type: original.photo.type || 'image/jpeg'
      };

      return {
        original,
        replacement: await createEncryptedPost(
          owner,
          metadata,
          original.photo,
          original.id
        )
      };
    })
  );

  await db.transaction(
    'rw',
    db.appMeta,
    db.profilePosts,
    async () => {
      if (await db.appMeta.get(markerKey)) {
        return;
      }

      for (const item of replacements) {
        const current = await db.profilePosts.get(
          item.original.id
        );

        if (
          !current ||
          current.ownerId !== owner ||
          !(current.photo instanceof Blob) ||
          current.photo.size !== item.original.photo.size ||
          current.photo.type !== item.original.photo.type ||
          JSON.stringify(getMetadata(current)) !==
            JSON.stringify(getMetadata(item.original))
        ) {
          throw new Error(
            'A profile post changed during encryption. Please try again.'
          );
        }

        await db.profilePosts.put(item.replacement);
      }

      await db.appMeta.put({
        key: markerKey,
        ownerId: owner,
        completedAt: new Date().toISOString(),
        encryptedPosts: replacements.length,
        version: VERSION
      });
    }
  );
}

async function ensureEncrypted(ownerId) {
  const owner = requireOwner(ownerId);

  if (!migrationPromises.has(owner)) {
    const migration = migrateProfilePosts(owner)
      .catch(error => {
        migrationPromises.delete(owner);
        throw error;
      });

    migrationPromises.set(owner, migration);
  }

  return migrationPromises.get(owner);
}

export const profilePostsService = {
  async getAll(ownerId) {
    const owner = requireOwner(ownerId);

    await ensureEncrypted(owner);

    const posts = await db.profilePosts
      .where('ownerId')
      .equals(owner)
      .toArray();

    const decrypted = await Promise.all(
      posts.map(decryptPost)
    );

    return decrypted.sort(
      (a, b) =>
        new Date(b.createdAt) - new Date(a.createdAt)
    );
  },

  async add(ownerId, file, caption = '') {
    const owner = requireOwner(ownerId);

    if (!(file instanceof Blob) || file.size === 0) {
      throw new Error('Please select a valid photo.');
    }

    if (file.type && !file.type.startsWith('image/')) {
      throw new Error('Please select an image file.');
    }

    await ensureEncrypted(owner);

    const metadata = {
      caption: caption.trim(),
      createdAt: new Date().toISOString(),
      type: file.type || 'image/jpeg'
    };

    const encryptedPost = await createEncryptedPost(
      owner,
      metadata,
      file
    );

    return db.profilePosts.add(encryptedPost);
  },

  async delete(ownerId, postId) {
    const owner = requireOwner(ownerId);

    const post = await db.profilePosts.get(postId);

    if (!post || post.ownerId !== owner) {
      return false;
    }

    await db.profilePosts.delete(postId);

    return true;
  }
};
