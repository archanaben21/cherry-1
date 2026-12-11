
const STORAGE_KEY = 'cherry-social-posts';
const POSTS_EVENT = 'cherry-posts-updated';

export function getSocialPosts() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || '[]'
    );

    if (!Array.isArray(saved)) return [];

    return saved.map(post => ({
      ...post,
      likes: Array.isArray(post.likes) ? post.likes : [],
      comments: Array.isArray(post.comments) ? post.comments : [],
      createdAt: post.createdAt || Date.now(),
    }));
  } catch {
    return [];
  }
}

export function saveSocialPosts(posts) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));

    window.dispatchEvent(
      new CustomEvent(POSTS_EVENT, {
        detail: posts,
      })
    );

    return true;
  } catch {
    return false;
  }
}

export function subscribeToSocialPosts(callback) {
  function handleUpdate(event) {
    callback(
      Array.isArray(event.detail)
        ? event.detail
        : getSocialPosts()
    );
  }

  window.addEventListener(POSTS_EVENT, handleUpdate);

  window.addEventListener('storage', handleUpdate);

  return () => {
    window.removeEventListener(POSTS_EVENT, handleUpdate);
    window.removeEventListener('storage', handleUpdate);
  };
}
