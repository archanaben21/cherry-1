
import { db } from '../database/db';

function requireOwner(ownerId) {
  if (!ownerId) {
    throw new Error('Your local CHERRY account is missing.');
  }

  return ownerId;
}

export const profilePostsService = {
  async getAll(ownerId) {
    const owner = requireOwner(ownerId);

    const posts = await db.profilePosts
      .where('ownerId')
      .equals(owner)
      .toArray();

    return posts.sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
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

    const post = {
      ownerId: owner,
      photo: file,
      caption: caption.trim(),
      createdAt: new Date().toISOString(),
    };

    return db.profilePosts.add(post);
  },

  async delete(ownerId, postId) {
    const owner = requireOwner(ownerId);

    const post = await db.profilePosts.get(postId);

    if (!post || post.ownerId !== owner) {
      return false;
    }

    await db.profilePosts.delete(postId);

    return true;
  },
};
