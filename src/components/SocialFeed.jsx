
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Heart,
  MessageCircle,
  ImagePlus,
  Send,
  Trash2,
  X,
} from 'lucide-react';

import {
  getSocialPosts,
  saveSocialPosts,
  subscribeToSocialPosts,
} from '../services/socialPosts';

const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function SocialFeed({ profile, addTrigger = 0 }) {
  const [posts, setPosts] = useState(getSocialPosts);
  const [caption, setCaption] = useState('');
  const [photo, setPhoto] = useState('');
  const [commentDrafts, setCommentDrafts] = useState({});
  const [notice, setNotice] = useState('');

  const fileRef = useRef(null);
  const composerRef = useRef(null);

  const displayName =
    profile?.displayName?.trim() ||
    profile?.name?.trim() ||
    'Archana';

  useEffect(() => {
    return subscribeToSocialPosts(updatedPosts => {
      setPosts(updatedPosts);
    });
  }, []);

  useEffect(() => {
    if (addTrigger > 0) {
      composerRef.current?.focus();
      composerRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [addTrigger]);

  const sortedPosts = useMemo(
    () =>
      [...posts].sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
      ),
    [posts]
  );

  function commitPosts(nextPosts) {
    const saved = saveSocialPosts(nextPosts);

    if (!saved) {
      setNotice(
        'Storage is full. Try removing a photo from an older post.'
      );
      return false;
    }

    setPosts(nextPosts);
    return true;
  }

  function choosePhoto(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setNotice('Please select an image file.');
      event.target.value = '';
      return;
    }

    if (file.size > MAX_PHOTO_BYTES) {
      setNotice('Please choose an image smaller than 3 MB.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setPhoto(reader.result);
      setNotice('');
    };

    reader.onerror = () => {
      setNotice('Could not read this image. Please try another photo.');
    };

    reader.readAsDataURL(file);
    event.target.value = '';
  }

  function createPost() {
    if (!caption.trim() && !photo) {
      setNotice('Write something or add a photo first.');
      return;
    }

    const newPost = {
      id: makeId(),
      author: displayName,
      username: profile?.username || 'your-collection',
      avatar: profile?.photo || '',
      caption: caption.trim(),
      photo,
      createdAt: Date.now(),
      likes: [],
      comments: [],
    };

    if (commitPosts([newPost, ...posts])) {
      setCaption('');
      setPhoto('');
      setNotice('Your moment has been shared!');
    }
  }

  function toggleLike(postId) {
    const nextPosts = posts.map(post => {
      if (post.id !== postId) return post;

      const likes = Array.isArray(post.likes) ? post.likes : [];
      const liked = likes.includes('you');

      return {
        ...post,
        likes: liked
          ? likes.filter(id => id !== 'you')
          : [...likes, 'you'],
      };
    });

    commitPosts(nextPosts);
  }

  function addComment(postId) {
    const text = commentDrafts[postId]?.trim();

    if (!text) return;

    const comment = {
      id: makeId(),
      author: displayName,
      text,
      createdAt: Date.now(),
    };

    const nextPosts = posts.map(post =>
      post.id === postId
        ? {
            ...post,
            comments: [
              ...(Array.isArray(post.comments) ? post.comments : []),
              comment,
            ],
          }
        : post
    );

    if (commitPosts(nextPosts)) {
      setCommentDrafts(current => ({
        ...current,
        [postId]: '',
      }));
    }
  }

  function deletePost(postId) {
    if (!window.confirm('Delete this post?')) return;

    commitPosts(posts.filter(post => post.id !== postId));
  }

  function formatDate(timestamp) {
    return new Date(timestamp).toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  return (
    <div className="social-page">

      {notice && (
        <div className="social-notice">
          <span>{notice}</span>
          <button
            onClick={() => setNotice('')}
            aria-label="Dismiss"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* POST COMPOSER */}
      <section className="social-composer">

        <div className="social-composer-heading">
          <h2>Share a moment <span>♥</span></h2>
          <p>Every little moment deserves a place.</p>
        </div>

        <div className="social-composer-header">
          <div className="social-avatar">
            {profile?.photo ? (
              <img src={profile.photo} alt="" />
            ) : (
              displayName.charAt(0).toUpperCase()
            )}
          </div>

          <div className="social-composer-user">
            <strong>{displayName}</strong>
            <span>Creating a little memory</span>
          </div>
        </div>

        <textarea
          ref={composerRef}
          value={caption}
          onChange={event => setCaption(event.target.value)}
          placeholder="What's happening in your little world today?"
          rows={3}
        />

        {photo && (
          <div className="social-photo-preview">
            <img src={photo} alt="Selected upload" />
            <button
              onClick={() => setPhoto('')}
              aria-label="Remove photo"
              className="social-remove-photo"
            >
              <X size={16} />
            </button>
          </div>
        )}

        <div className="social-composer-actions">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={choosePhoto}
          />

          <button
            className="social-photo-button"
            onClick={() => fileRef.current?.click()}
          >
            <ImagePlus size={18} />
            Add a photo
          </button>

          <button
            className="social-post-button"
            onClick={createPost}
          >
            Share moment
            <Send size={16} />
          </button>
        </div>
      </section>

      {/* FEED HEADING */}
      <div className="social-feed-heading">
        <h2>My Feed</h2>

        <span className="social-post-count">
          {posts.length} {posts.length === 1 ? 'moment' : 'moments'}
        </span>
      </div>

      {/* EMPTY FEED */}
      {sortedPosts.length === 0 ? (
        <div className="social-empty">
          <div className="social-empty-icon">
            <Heart size={27} />
          </div>

          <h3>No moments yet</h3>
          <p>Your shared moments will appear here.</p>
        </div>
      ) : (

        /* POSTS */
        <div className="social-feed">
          {sortedPosts.map(post => {
            const likes = Array.isArray(post.likes)
              ? post.likes
              : [];

            const comments = Array.isArray(post.comments)
              ? post.comments
              : [];

            const liked = likes.includes('you');

            return (
              <article className="social-post" key={post.id}>

                <div className="social-post-header">
                  <div className="social-avatar">
                    {post.avatar ? (
                      <img src={post.avatar} alt="" />
                    ) : (
                      (post.author || 'A').charAt(0).toUpperCase()
                    )}
                  </div>

                  <div className="social-post-author">
                    <strong>{post.author || 'Archana'}</strong>
                    <span>{formatDate(post.createdAt)}</span>
                  </div>

                  <button
                    className="social-delete-button"
                    onClick={() => deletePost(post.id)}
                    aria-label="Delete post"
                    title="Delete post"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>

                {post.caption && (
                  <p className="social-post-caption">
                    {post.caption}
                  </p>
                )}

                {post.photo && (
                  <div className="social-post-image">
                    <img src={post.photo} alt="Post" />
                  </div>
                )}

                {/* LIKE AND COMMENT ACTIONS */}
                <div className="social-post-actions">
                  <button
                    className={
                      liked ? 'social-action liked' : 'social-action'
                    }
                    onClick={() => toggleLike(post.id)}
                  >
                    <Heart
                      size={20}
                      fill={liked ? 'currentColor' : 'none'}
                    />
                    <span>{likes.length}</span>
                  </button>

                  <span className="social-action">
                    <MessageCircle size={20} />
                    <span>{comments.length}</span>
                  </span>
                </div>

                {/* COMMENTS */}
                {comments.length > 0 && (
                  <div className="social-comments">
                    {comments.map(comment => (
                      <div
                        className="social-comment"
                        key={comment.id}
                      >
                        <strong>{comment.author || 'Archana'}</strong>
                        <span>{comment.text}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* COMMENT INPUT */}
                <div className="social-comment-input">
                  <div className="social-comment-avatar">
                    {displayName.charAt(0).toUpperCase()}
                  </div>

                  <input
                    type="text"
                    placeholder="Add a comment..."
                    value={commentDrafts[post.id] || ''}
                    onChange={event =>
                      setCommentDrafts(current => ({
                        ...current,
                        [post.id]: event.target.value,
                      }))
                    }
                    onKeyDown={event => {
                      if (event.key === 'Enter') {
                        addComment(post.id);
                      }
                    }}
                  />

                  <button
                    onClick={() => addComment(post.id)}
                    disabled={!commentDrafts[post.id]?.trim()}
                    aria-label="Send comment"
                    title="Send comment"
                  >
                    <Send size={17} />
                  </button>
                </div>

              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
