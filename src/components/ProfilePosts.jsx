
import { useEffect, useState } from 'react';
import {
  X,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';

import { profilePostsService } from '../services/profilePosts';

export default function ProfilePosts({
  ownerId,
  profile = {},
  onCountChange = () => {},
  refreshTrigger = 0,
}) {
  const [posts, setPosts] = useState([]);
  const [selectedPost, setSelectedPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [showAllPosts, setShowAllPosts] = useState(false);

  // Load private profile posts.
  useEffect(() => {
    let active = true;
    const imageUrls = [];

    async function loadPosts() {
      if (!ownerId) {
        setPosts([]);
        onCountChange(0);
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
        onCountChange(preparedPosts.length);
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
  }, [ownerId, onCountChange, refreshTrigger]);

  const sortedPosts = [...posts].sort(
    (a, b) =>
      new Date(b.createdAt || 0).getTime() -
      new Date(a.createdAt || 0).getTime()
  );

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

      setPosts(current => current.filter(item => item.id !== post.id));
      onCountChange(Math.max(0, posts.length - 1));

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
        <h2>Profile Posts</h2>
        {sortedPosts.length > 6 && (
          <button
            type="button"
            className="cherry-posts-view-all"
            onClick={() => setShowAllPosts(value => !value)}
          >
            {showAllPosts ? 'Show less' : 'View all'}
          </button>
        )}
      </div>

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
          {(showAllPosts ? sortedPosts : sortedPosts.slice(0, 6)).map(post => (
            <button
              key={post.id}
              type="button"
              className={`cherry-profile-grid-item ${
                post.photo ? 'has-photo' : 'text-post'
              }`}
              onClick={() => setSelectedPost(post)}
              aria-label={`Open ${post.caption || 'private photo'}`}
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
                {profile.photo ? (
                  <img src={profile.photo} alt="" />
                ) : (
                  (profile.displayName || 'Y').trim().charAt(0).toUpperCase()
                )}
              </div>

              <div className="cherry-post-modal-author-copy">
                <span>PRIVATE PHOTO</span>
                <strong>{profile.displayName || 'Your collection'}</strong>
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

        .cherry-posts-heading h2 {
          margin: 6px 0;
          color: #33332f;
          font-size: 23px;
          font-weight: 700;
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

          .cherry-posts-heading h2 {
            font-size: 21px;
          }

          .cherry-profile-posts {
            margin-top: 27px;
          }

        }

        .cherry-post-modal-backdrop {
          padding: 28px;
          background: rgba(28, 33, 27, .78);
          backdrop-filter: blur(12px);
        }

        .cherry-post-modal {
          display: grid;
          grid-template-columns: minmax(0, 1.25fr) minmax(230px, .75fr);
          grid-template-rows: auto auto 1fr auto;
          gap: 12px 20px;
          width: min(100%, 940px);
          max-width: 940px;
          max-height: 90vh;
          padding: 15px;
          border-color: #e6e2d7;
          border-radius: 22px;
          background: #fffdf8;
          box-shadow: 0 24px 80px rgba(0, 0, 0, .24);
        }

        .cherry-post-modal-close {
          top: 10px;
          right: 10px;
          width: 38px;
          height: 38px;
          color: #536b50;
          border: 1px solid #e3e5da;
          background: #fffdf8;
        }

        .cherry-post-modal-header {
          grid-column: 2;
          grid-row: 1;
          align-self: center;
          margin: 0;
          padding: 4px 42px 10px 0;
          border-bottom: 1px solid #ecebe3;
        }

        .cherry-post-modal-avatar {
          overflow: hidden;
          color: #526b50;
          background: #e8eadf;
        }

        .cherry-post-modal-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .cherry-post-modal-author-copy {
          display: grid;
          gap: 3px;
        }

        .cherry-post-modal-author-copy span:first-child {
          color: #78866e;
          font-size: 8px;
          font-weight: 700;
          letter-spacing: 1.1px;
        }

        .cherry-post-modal-header strong { color: #30362e; font-size: 13px; }
        .cherry-post-modal-header span:last-child { color: #77776d; font-size: 10px; }

        .cherry-post-modal-image {
          display: grid;
          grid-column: 1;
          grid-row: 1 / 5;
          min-height: 420px;
          place-items: center;
          border: 1px solid #e6e7dc;
          border-radius: 16px;
          background: linear-gradient(145deg, #f1f1e7, #f8f6ef);
        }

        .cherry-post-modal-image img {
          width: 100%;
          height: 100%;
          max-height: calc(90vh - 32px);
          object-fit: contain;
        }

        .cherry-post-modal-caption {
          grid-column: 2;
          grid-row: 2;
          align-self: start;
          margin: 5px 0;
          color: #596052;
          font-size: 13px;
          line-height: 1.7;
        }

        .cherry-post-modal-stats {
          grid-column: 2;
          grid-row: 3;
          align-self: end;
          gap: 8px;
          padding-top: 12px;
          border-color: #ecebe3;
          color: #6e7869;
          font-size: 10px;
        }

        .cherry-post-modal-stats span {
          min-height: 31px;
          align-items: center;
          padding: 0 10px;
          border: 1px solid #e2e4d9;
          border-radius: 999px;
          background: #f5f5ee;
        }

        .cherry-post-modal .social-delete-button {
          grid-column: 2;
          grid-row: 4;
          display: inline-flex;
          width: 100%;
          min-height: 40px;
          align-items: center;
          justify-content: center;
          gap: 7px;
          margin: 0;
          color: #9c5260;
          border: 1px solid #eedcde;
          border-radius: 11px;
          background: #fbf1f1;
          font-size: 11px;
          font-weight: 600;
        }

        .cherry-post-modal .social-delete-button:hover { background: #f5e5e6; }

        @media (hover: none) and (pointer: coarse) {
          .cherry-profile-grid-item .cherry-grid-overlay {
            align-items: flex-end;
            padding-bottom: 7px;
            box-sizing: border-box;
            background: linear-gradient(transparent 45%, rgba(35, 40, 33, .38));
            opacity: 1;
          }

          .cherry-profile-grid-item .cherry-grid-overlay > span {
            padding: 4px 8px;
            border: 1px solid rgba(255, 253, 248, .45);
            border-radius: 999px;
            background: rgba(36, 43, 35, .55);
            font-size: 9px;
          }
        }

        @media (max-width: 700px) {
          .cherry-post-modal-backdrop {
            align-items: center;
            padding: 12px;
          }

          .cherry-post-modal {
            grid-template-columns: minmax(0, 1fr);
            grid-template-rows: auto auto auto auto auto;
            gap: 10px;
            max-height: 92vh;
            padding: 11px;
            border-radius: 17px;
          }

          .cherry-post-modal-image {
            grid-column: 1;
            grid-row: 1;
            min-height: 0;
            height: min(43vh, 360px);
            border-radius: 12px;
          }

          .cherry-post-modal-image img { max-height: 43vh; }

          .cherry-post-modal-header {
            grid-column: 1;
            grid-row: 2;
            padding: 5px 42px 8px 0;
          }

          .cherry-post-modal-caption { grid-column: 1; grid-row: 3; margin: 2px 0; }
          .cherry-post-modal-stats { grid-column: 1; grid-row: 4; }
          .cherry-post-modal .social-delete-button { grid-column: 1; grid-row: 5; }
        }
      `}</style>
    </section>
  );
}
