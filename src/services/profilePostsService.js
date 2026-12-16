
import { db } from '../database/db';

function requireOwner(ownerId) {
  if (!ownerId) {
    throw new Error('Your local CHERRY account is missing.');
  }

  return ownerId;
}

export const profilePostsService = {
  async addPhoto(ownerId, file, caption = '') {
    const owner = requireOwner(ownerId);

    if (!(file instanceof Blob) || file.size === 0) {
      throw new Error('Please select a valid photo.');
    }

    if (file.type && !file.type.startsWith('image/')) {
      throw new Error('Please select an image file.');
    }

    const now = new Date().toISOString();

    const post = {
      ownerId: owner,
      photo: file,
      name: file.name || 'cherry-profile-photo',
      type: file.type || 'image/jpeg',
      caption: String(caption).trim(),
      createdAt: now,
      updatedAt: now
    };

    const id = await db.profilePosts.add(post);

    return { ...post, id };
  },

  async getAll(ownerId) {
    const owner = requireOwner(ownerId);

    const posts = await db.profilePosts
      .where('ownerId')
      .equals(owner)
      .toArray();

    return posts.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() -
        new Date(a.createdAt).getTime()
    );
  },

  async get(ownerId, postId) {
    const owner = requireOwner(ownerId);
    const post = await db.profilePosts.get(postId);

    if (!post || post.ownerId !== owner) {
      return null;
    }

    return post;
  },

  async updateCaption(ownerId, postId, caption) {
    const owner = requireOwner(ownerId);
    const post = await db.profilePosts.get(postId);

    if (!post || post.ownerId !== owner) {
      throw new Error('Private profile post not found.');
    }

    const updates = {
      caption: String(caption).trim(),
      updatedAt: new Date().toISOString()
    };

    await db.profilePosts.update(postId, updates);

    return { ...post, ...updates };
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
