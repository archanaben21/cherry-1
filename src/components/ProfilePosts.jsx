
import { useEffect, useState } from 'react';
import {
  X,
  Image as ImageIcon,
  Images,
  Plus,
  Trash2,
} from 'lucide-react';

import { profilePostsService } from '../services/profilePosts';

export default function ProfilePosts({
  ownerId,
  onAddPost,
  refreshTrigger = 0,
}) {
  const [posts, setPosts] = useState([]);
  const [selectedPost, setSelectedPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');

  // Load private profile posts.
  useEffect(() => {
    let active = true;
    const imageUrls = [];

    async function loadPosts() {
      if (!ownerId) {
        setPosts([]);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setNotice('');

        const savedPosts = await profilePostsService.getAll(ownerId);

        if (!active) return;

        const preparedPosts = savedPosts.map(post => {
          const photoUrl = URL.createObjectURL(post.photo);
          imageUrls.push(photoUrl);

          return {
            ...post,
            photoUrl,
          };
        });

        setPosts(preparedPosts);
      } catch (error) {
        if (active) {
          setNotice(error.message || 'Could not load private posts.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPosts();

    return () => {
      active = false;
      imageUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [ownerId, refreshTrigger]);

  const sortedPosts = [...posts].sort(
    (a, b) =>
      new Date(b.createdAt || 0).getTime() -
      new Date(a.createdAt || 0).getTime()
  );

  const photoPosts = sortedPosts.filter(post => post.photo);

  function formatDate(timestamp) {
    const date = new Date(timestamp || Date.now());

    if (Number.isNaN(date.getTime())) return '';

    return date.toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  function closePost() {
    setSelectedPost(null);
  }

  // Close the selected post with Escape.
  useEffect(() => {
    if (!selectedPost) return;

    function handleKeyDown(event) {
      if (event.key === 'Escape') closePost();
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedPost]);

  // Delete a private post.
  async function deletePost(post) {
    if (!window.confirm('Delete this private post?')) return;

    try {
      const deleted = await profilePostsService.delete(
        ownerId,
        post.id
      );

      if (!deleted) {
        setNotice('This post could not be found.');
        return;
      }

      setPosts(current =>
        current.filter(item => item.id !== post.id)
      );

      setSelectedPost(null);
      setNotice('Private post deleted.');
    } catch (error) {
      setNotice(error.message || 'Could not delete this post.');
    }
  }

  return (
    <section className="cherry-profile-posts">

      {/* HEADING */}
      <div className="cherry-posts-heading">
        <div>
          <span className="cherry-posts-eyebrow">
            YOUR PERSONAL COLLECTION
          </span>

          <h2>My posts</h2>

          <p>Your private photos, thoughts and little moments.</p>
        </div>

        <div className="cherry-posts-heading-actions">
          <button
            type="button"
            className="cherry-add-post-button"
            onClick={onAddPost}
            aria-label="Add a private post"
            title="Add a private post"
          >
            <Plus size={22} strokeWidth={2.2} />
          </button>

          <div className="cherry-posts-total">
            <Images size={17} />
            <span>{posts.length}</span>
          </div>
        </div>
      </div>

      {/* PRIVATE POST STATS */}
      <div className="cherry-profile-stats">
        <div className="cherry-profile-stat">
          <strong>{posts.length}</strong>
          <span>Posts</span>
        </div>

        <div className="cherry-profile-stat">
          <strong>{photoPosts.length}</strong>
          <span>Photos</span>
        </div>

        <div className="cherry-profile-stat">
          <strong>Private</strong>
          <span>Visibility</span>
        </div>
      </div>

      <div className="cherry-posts-divider" />

      {/* NOTICES */}
      {notice && (
        <div className="social-notice">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            aria-label="Dismiss"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* LOADING */}
      {loading ? (
        <div className="cherry-profile-empty">
          <p>Loading your private posts...</p>
        </div>
      ) : sortedPosts.length === 0 ? (

        /* EMPTY STATE */
        <div className="cherry-profile-empty">
          <div className="cherry-profile-empty-icon">
            <ImageIcon size={30} />
          </div>

          <h3>Your collection starts here</h3>

          <p>
            Add your first private photo using the + button.
            It will appear here automatically.
          </p>
        </div>

      ) : (

        /* PRIVATE PHOTO GRID */
        <div className="cherry-profile-grid">
          {sortedPosts.map(post => (
            <button
              key={post.id}
              type="button"
              className={`cherry-profile-grid-item ${
                post.photo ? 'has-photo' : 'text-post'
              }`}
              onClick={() => setSelectedPost(post)}
              aria-label="Open your private post"
            >
              {post.photoUrl ? (
                <img
                  src={post.photoUrl}
                  alt={post.caption || 'Your private photo'}
                  loading="lazy"
                />
              ) : (
                <span className="cherry-text-post-preview">
                  {post.caption || 'A little moment'}
                </span>
              )}

              <span className="cherry-grid-overlay">
                <span>Open post</span>
              </span>
            </button>
          ))}
        </div>
      )}

      {/* POST DETAILS */}
      {selectedPost && (
        <div
          className="cherry-post-modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) {
              closePost();
            }
          }}
        >
          <article
            className="cherry-post-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Private post details"
          >
            <button
              type="button"
              className="cherry-post-modal-close"
              onClick={closePost}
              aria-label="Close post"
            >
              <X size={20} />
            </button>

            <div className="cherry-post-modal-header">
              <div className="cherry-post-modal-avatar">
                You
              </div>

              <div>
                <strong>Your private post</strong>
                <span>{formatDate(selectedPost.createdAt)}</span>
              </div>
            </div>

            {selectedPost.photoUrl && (
              <div className="cherry-post-modal-image">
                <img
                  src={selectedPost.photoUrl}
                  alt={selectedPost.caption || 'Your private post'}
                />
              </div>
            )}

            {selectedPost.caption && (
              <p className="cherry-post-modal-caption">
                {selectedPost.caption}
              </p>
            )}

            <div className="cherry-post-modal-stats">
              <span>
                <ImageIcon size={17} />
                Private photo
              </span>
            </div>

            <button
              type="button"
              className="social-delete-button"
              onClick={() => deletePost(selectedPost)}
              aria-label="Delete private post"
              title="Delete private post"
            >
              <Trash2 size={17} />
              Delete post
            </button>
          </article>
        </div>
      )}

      {/* EXISTING CHERRY PROFILE STYLING */}
      <style>{`
        .cherry-profile-posts {
          width: 100%;
          margin-top: 36px;
          font-family: Arial, sans-serif;
          color: #33332f;
        }

        .cherry-posts-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 15px;
          margin-bottom: 20px;
        }

        .cherry-posts-heading-actions {
          display: flex;
          align-items: center;
          gap: 12px;
          flex-shrink: 0;
        }

        .cherry-add-post-button {
          display: grid;
          width: 42px;
          height: 42px;
          flex-shrink: 0;
          place-items: center;
          border: none;
          border-radius: 50%;
          background: #963d50;
          color: #fff;
          cursor: pointer;
          box-shadow: 0 4px 12px rgba(150, 61, 80, 0.18);
          transition: transform .2s ease, background .2s ease;
        }

        .cherry-add-post-button:hover {
          background: #7f3042;
          transform: translateY(-2px);
        }

        .cherry-add-post-button:focus-visible {
          outline: 3px solid #d9b8bf;
          outline-offset: 3px;
        }

        .cherry-posts-eyebrow {
          color: #397d76;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 1.4px;
        }

        .cherry-posts-heading h2 {
          margin: 6px 0;
          color: #33332f;
          font-size: 23px;
          font-weight: 700;
        }

        .cherry-posts-heading p {
          margin: 0;
          color: #898078;
          font-size: 13px;
          line-height: 1.5;
        }

        .cherry-posts-total {
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 9px 13px;
          border-radius: 30px;
          background: #f4f8f6;
          color: #397d76;
          font-size: 13px;
          font-weight: 700;
        }

        .cherry-profile-stats {
          display: flex;
          gap: 36px;
          padding: 13px 0 19px;
        }

        .cherry-profile-stat {
          display: grid;
          gap: 4px;
        }

        .cherry-profile-stat strong {
          color: #963d50;
          font-size: 19px;
        }

        .cherry-profile-stat span {
          color: #898078;
          font-size: 11px;
        }

        .cherry-posts-divider {
          height: 1px;
          margin-bottom: 18px;
          background: #eee5df;
        }

        .cherry-profile-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 10px;
        }

        .cherry-profile-grid-item {
          position: relative;
          display: block;
          width: 100%;
          aspect-ratio: 1;
          padding: 0;
          overflow: hidden;
          border: 1px solid #eee5df;
          border-radius: 12px;
          background: #f7f4ee;
          cursor: pointer;
          text-align: center;
        }

        .cherry-profile-grid-item > img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform .3s ease;
        }

        .cherry-profile-grid-item:hover > img {
          transform: scale(1.045);
        }

        .cherry-text-post-preview {
          display: flex;
          width: 100%;
          height: 100%;
          box-sizing: border-box;
          align-items: center;
          justify-content: center;
          padding: 13px;
          overflow: hidden;
          color: #963d50;
          font-size: 12px;
          line-height: 1.6;
          overflow-wrap: anywhere;
          background: linear-gradient(145deg, #fff8f8, #f1f8f5);
        }

        .cherry-grid-overlay {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(35, 32, 30, .48);
          color: white;
          opacity: 0;
          transition: opacity .2s ease;
        }

        .cherry-profile-grid-item:hover .cherry-grid-overlay,
        .cherry-profile-grid-item:focus-visible .cherry-grid-overlay {
          opacity: 1;
        }

        .cherry-profile-empty {
          padding: 42px 20px;
          border: 1px dashed #e4dcd5;
          border-radius: 18px;
          background: #fff;
          text-align: center;
        }

        .cherry-profile-empty-icon {
          display: grid;
          width: 55px;
          height: 55px;
          margin: 0 auto 15px;
          place-items: center;
          border-radius: 50%;
          background: #f1f8f5;
          color: #57958a;
        }

        .cherry-profile-empty h3 {
          margin: 0 0 8px;
          color: #33332f;
          font-size: 16px;
        }

        .cherry-profile-empty p {
          max-width: 330px;
          margin: 0 auto;
          color: #898078;
          font-size: 13px;
          line-height: 1.65;
        }

        .cherry-post-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 3000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 18px;
          background: rgba(35, 32, 30, .68);
          backdrop-filter: blur(4px);
        }

        .cherry-post-modal {
          position: relative;
          width: 100%;
          max-width: 520px;
          max-height: 90vh;
          box-sizing: border-box;
          overflow-y: auto;
          padding: 20px;
          border: 1px solid #eee5df;
          border-radius: 19px;
          background: #fff;
          box-shadow: 0 20px 65px rgba(0, 0, 0, .17);
        }

        .cherry-post-modal-close {
          position: absolute;
          top: 14px;
          right: 14px;
          z-index: 2;
          display: grid;
          width: 36px;
          height: 36px;
          place-items: center;
          border: 0;
          border-radius: 50%;
          background: #f7f4ee;
          color: #514b45;
          cursor: pointer;
        }

        .cherry-post-modal-header {
          display: flex;
          align-items: center;
          gap: 11px;
          margin-bottom: 16px;
          padding-right: 42px;
        }

        .cherry-post-modal-avatar {
          display: grid;
          width: 40px;
          height: 40px;
          flex-shrink: 0;
          place-items: center;
          border-radius: 50%;
          background: #f7e9eb;
          color: #963d50;
          font-size: 14px;
          font-weight: 700;
        }

        .cherry-post-modal-header > div:last-child {
          display: grid;
          gap: 4px;
        }

        .cherry-post-modal-header strong {
          color: #33332f;
          font-size: 14px;
        }

        .cherry-post-modal-header span {
          color: #898078;
          font-size: 11px;
        }

        .cherry-post-modal-image {
          overflow: hidden;
          border-radius: 13px;
          background: #f7f4ee;
        }

        .cherry-post-modal-image img {
          display: block;
          width: 100%;
          max-height: 58vh;
          object-fit: contain;
        }

        .cherry-post-modal-caption {
          margin: 16px 0;
          color: #514b45;
          font-size: 14px;
          line-height: 1.7;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .cherry-post-modal-stats {
          display: flex;
          flex-wrap: wrap;
          gap: 20px;
          padding-top: 14px;
          border-top: 1px solid #eee5df;
          color: #817b74;
          font-size: 12px;
        }

        .cherry-post-modal-stats span {
          display: flex;
          align-items: center;
          gap: 7px;
        }

        @media (max-width: 600px) {
          .cherry-profile-grid {
            gap: 5px;
          }

          .cherry-profile-grid-item {
            border-radius: 8px;
          }

          .cherry-profile-stats {
            justify-content: space-around;
            gap: 12px;
          }

          .cherry-posts-heading h2 {
            font-size: 21px;
          }

          .cherry-profile-posts {
            margin-top: 27px;
          }

          .cherry-grid-overlay {
            opacity: 1;
            inset: auto 0 0;
            padding: 7px 2px;
            background: linear-gradient(transparent, rgba(35, 32, 30, .55));
          }

          .cherry-add-post-button {
            width: 39px;
            height: 39px;
          }

          .cherry-posts-heading-actions {
            gap: 8px;
          }
        }
      `}</style>
    </section>
  );
}
