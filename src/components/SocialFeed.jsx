
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageCircle,
  ImagePlus,
  Send,
  Trash2,
  X,
  ChevronDown,
  Compass,
  UserPlus,
  Bookmark,
  Repeat2,
  Share2,
  Search,
  UserRound,
  Check,
  Clock,
} from 'lucide-react';

import {
  getSocialPosts,
  saveSocialPosts,
  subscribeToSocialPosts,
} from '../services/socialPosts';

const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
const SAVED_KEY = 'cherry_saved_social_posts';

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read this photo.'));
    reader.readAsDataURL(file);
  });
}

function readSavedPosts() {
  try {
    return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
  } catch {
    return [];
  }
}

export default function SocialFeed({
  profile,
  addTrigger = 0,
  initialPhoto = null,
  people = [],
  incomingRequests = [],
  sentRequests = [],
  onSendFriendRequest,
  onAcceptRequest,
  onDeclineRequest,
  onCancelRequest,
  onOpenProfile,
  onShareToFriend,
}) {
  const [posts, setPosts] = useState(getSocialPosts);
  const [title, setTitle] = useState('');
  const [photo, setPhoto] = useState('');
  const [commentDrafts, setCommentDrafts] = useState({});
  const [notice, setNotice] = useState('');
  const [activeTab, setActiveTab] = useState('feed');
  const [composerOpen, setComposerOpen] = useState(false);
  const [savedPosts, setSavedPosts] = useState(readSavedPosts);
  const [search, setSearch] = useState('');
  const [commentOpen, setCommentOpen] = useState({});
  const [requestingIds, setRequestingIds] = useState([]);

  const fileRef = useRef(null);
  const composerRef = useRef(null);

  const displayName =
    profile?.displayName?.trim() ||
    profile?.name?.trim() ||
    'Archana';

  const username = profile?.username || 'your-collection';

  useEffect(() => {
    return subscribeToSocialPosts(updatedPosts => {
      setPosts(updatedPosts);
    });
  }, []);

  useEffect(() => {
    if (addTrigger > 0) {
      setActiveTab('feed');
      setComposerOpen(true);
    }
  }, [addTrigger]);

  useEffect(() => {
    if (!initialPhoto) return;

    let active = true;

    async function preparePhoto() {
      try {
        if (!(initialPhoto instanceof Blob)) {
          throw new Error('Invalid photo received.');
        }

        if (!initialPhoto.type.startsWith('image/')) {
          throw new Error('Please select a valid image.');
        }

        if (initialPhoto.size > MAX_PHOTO_BYTES) {
          throw new Error('Please choose a photo smaller than 3 MB.');
        }

        const dataUrl = await fileToDataUrl(initialPhoto);

        if (!active) return;

        setPhoto(dataUrl);
        setNotice('');
        setActiveTab('feed');
        setComposerOpen(true);
      } catch (error) {
        if (active) setNotice(error.message || 'Could not load your photo.');
      }
    }

    preparePhoto();

    return () => {
      active = false;
    };
  }, [initialPhoto]);

  useEffect(() => {
    if (!composerOpen || activeTab !== 'feed') return;

    const frame = requestAnimationFrame(() => {
      composerRef.current?.focus();
      composerRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [composerOpen, activeTab]);

  const sortedPosts = useMemo(
    () =>
      [...posts].sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
      ),
    [posts]
  );

  const filteredPeople = useMemo(() => {
    const term = search.trim().toLowerCase();

    return people.filter(person => {
      const name = person.displayName || person.name || '';
      const handle = person.username || '';

      return (
        !term ||
        name.toLowerCase().includes(term) ||
        handle.toLowerCase().includes(term)
      );
    });
  }, [people, search]);

  function commitPosts(nextPosts) {
    const saved = saveSocialPosts(nextPosts);

    if (!saved) {
      setNotice('Storage is full. Try removing a photo from an older post.');
      return false;
    }

    setPosts(nextPosts);
    return true;
  }

  function persistSavedPosts(nextSaved) {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(nextSaved));
      setSavedPosts(nextSaved);
      return true;
    } catch {
      setNotice('Could not save this post. Your storage may be full.');
      return false;
    }
  }

  async function choosePhoto(event) {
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

    try {
      setPhoto(await fileToDataUrl(file));
      setNotice('');
    } catch {
      setNotice('Could not read this image. Please try another photo.');
    }

    event.target.value = '';
  }

  // Every new post requires a photo and a title.
  function createPost() {
    if (!photo) {
      setNotice('Please add a photo first.');
      return;
    }

    if (!title.trim()) {
      setNotice('Please add a title for your photo.');
      return;
    }

    const newPost = {
      id: makeId(),
      author: displayName,
      username,
      avatar: profile?.photo || '',
      title: title.trim(),
      photo,
      createdAt: Date.now(),
      comments: [],
      repostOf: null,
    };

    if (commitPosts([newPost, ...posts])) {
      setTitle('');
      setPhoto('');
      setComposerOpen(false);
      setNotice('Your moment has been shared!');
    }
  }

  function toggleSave(post) {
    const alreadySaved = savedPosts.some(item => item.id === post.id);

    const nextSaved = alreadySaved
      ? savedPosts.filter(item => item.id !== post.id)
      : [{ ...post, savedAt: Date.now() }, ...savedPosts];

    if (persistSavedPosts(nextSaved)) {
      setNotice(alreadySaved ? 'Removed from your saved posts.' : 'Post saved privately.');
    }
  }

  function isSaved(postId) {
    return savedPosts.some(item => item.id === postId);
  }

  function addComment(postId) {
    const text = commentDrafts[postId]?.trim();
    if (!text) return;

    const comment = {
      id: makeId(),
      author: displayName,
      username,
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
      setCommentDrafts(current => ({ ...current, [postId]: '' }));
      setCommentOpen(current => ({ ...current, [postId]: true }));
    }
  }

  function repost(post) {
    const alreadyReposted = posts.some(
      item =>
        item.repostOf === (post.repostOf || post.id) &&
        item.username === username
    );

    if (alreadyReposted) {
      setNotice('You have already reposted this moment.');
      return;
    }

    const originalTitle = post.repostOf
      ? post.originalTitle || post.originalCaption || post.title || post.caption || ''
      : post.title || post.caption || '';

    const originalPhoto = post.repostOf
      ? post.originalPhoto || post.photo
      : post.photo;

    const originalAuthor = post.repostOf
      ? post.originalAuthor || post.author
      : post.author;

    const originalUsername = post.repostOf
      ? post.originalUsername || post.username
      : post.username;

    const originalAvatar = post.repostOf
      ? post.originalAvatar || post.avatar
      : post.avatar;

    const repostedPost = {
      id: makeId(),
      author: displayName,
      username,
      avatar: profile?.photo || '',
      title: '',
      photo: '',
      createdAt: Date.now(),
      comments: [],
      repostOf: post.repostOf || post.id,
      originalAuthor,
      originalUsername,
      originalAvatar,
      originalTitle,
      originalPhoto,
    };

    if (commitPosts([repostedPost, ...posts])) {
      setNotice('Moment reposted to your feed!');
    }
  }

  function undoRepost(postId) {
    const nextPosts = posts.filter(
      post =>
        !(
          post.repostOf === postId &&
          post.username === username
        )
    );

    if (commitPosts(nextPosts)) {
      setNotice('Your repost has been removed.');
    }
  }

  async function sharePost(post) {
    const postTitle = post.originalTitle || post.title || post.originalCaption || post.caption || '';
    const text = `${post.author || 'A friend'} shared "${postTitle}" on CHERRY.`;

    try {
      if (onShareToFriend) {
        onShareToFriend(post);
        return;
      }

      if (navigator.share) {
        await navigator.share({
          title: postTitle || 'A moment on CHERRY',
          text,
        });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setNotice('Post details copied. You can share them with a friend.');
      } else {
        setNotice('Sharing is not available in this browser.');
      }
    } catch (error) {
      if (error.name !== 'AbortError') {
        setNotice('Could not share this post.');
      }
    }
  }

  function deletePost(postId) {
    if (!window.confirm('Delete this post?')) return;
    commitPosts(posts.filter(post => post.id !== postId));
  }

  function openProfile(person) {
    if (onOpenProfile) {
      onOpenProfile(person);
    } else {
      setNotice('Profile navigation will be connected next.');
    }
  }

  async function sendRequest(person) {
    if (!onSendFriendRequest) {
      setNotice('Friend requests need to be connected to your Friends service.');
      return;
    }

    setRequestingIds(current => [...current, person.id]);

    try {
      await onSendFriendRequest(person);
      setNotice('Friend request sent!');
    } catch {
      setNotice('Could not send the friend request.');
    } finally {
      setRequestingIds(current => current.filter(id => id !== person.id));
    }
  }

  function formatDate(timestamp) {
    if (!timestamp) return '';

    return new Date(timestamp).toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  function renderAvatar(src, name, className = 'social-avatar') {
    return (
      <div className={className}>
        {src ? (
          <img src={src} alt="" />
        ) : (
          (name || '?').charAt(0).toUpperCase()
        )}
      </div>
    );
  }

  function renderPost(post) {
    const comments = Array.isArray(post.comments) ? post.comments : [];
    const ownPost = post.username === username;
    const saved = isSaved(post.id);
    const isRepost = Boolean(post.repostOf);

    const postTitle = isRepost
      ? post.originalTitle || post.originalCaption || ''
      : post.title || post.caption || '';

    const postPhoto = isRepost
      ? post.originalPhoto
      : post.photo;

    const originalPerson = {
      username: isRepost ? post.originalUsername : post.username,
      displayName: isRepost ? post.originalAuthor : post.author,
      photo: isRepost ? post.originalAvatar : post.avatar,
    };

    return (
      <article className="social-post cherry-masonry-card" key={post.id}>
        {isRepost && (
          <div className="social-repost-label">
            <Repeat2 size={14} />
            Reposted by {post.author}
          </div>
        )}

        <div className="social-post-header">
          <button
            className="social-profile-link"
            onClick={() => openProfile(originalPerson)}
          >
            {renderAvatar(
              originalPerson.photo,
              originalPerson.displayName
            )}

            <span className="social-post-author">
              <strong>{originalPerson.displayName}</strong>
              <span>{formatDate(post.createdAt)}</span>
            </span>
          </button>

          {ownPost && !isRepost && (
            <button
              className="social-delete-button"
              onClick={() => deletePost(post.id)}
              aria-label="Delete post"
              title="Delete post"
            >
              <Trash2 size={17} />
            </button>
          )}

          {isRepost && ownPost && (
            <button
              className="social-delete-button"
              onClick={() => undoRepost(post.repostOf)}
              aria-label="Undo repost"
              title="Undo repost"
            >
              <X size={17} />
            </button>
          )}
        </div>

        <div className="social-post-image">
          {postPhoto && (
            <img
              src={postPhoto}
              alt={postTitle || 'Shared moment'}
              loading="lazy"
            />
          )}
        </div>

        {postTitle && (
          <h3 className="social-post-title">{postTitle}</h3>
        )}

        <div className="cherry-post-actions">
          <button
            className={saved ? 'cherry-post-action selected' : 'cherry-post-action'}
            onClick={() => toggleSave(post)}
            title={saved ? 'Unsave' : 'Save'}
          >
            <Bookmark size={18} fill={saved ? 'currentColor' : 'none'} />
            <span>{saved ? 'Saved' : 'Save'}</span>
          </button>

          <button
            className="cherry-post-action"
            onClick={() =>
              setCommentOpen(current => ({
                ...current,
                [post.id]: !current[post.id],
              }))
            }
          >
            <MessageCircle size={18} />
            <span>Comment</span>
          </button>

          <button
            className="cherry-post-action"
            onClick={() => repost(post)}
          >
            <Repeat2 size={18} />
            <span>Repost</span>
          </button>

          <button
            className="cherry-post-action"
            onClick={() => sharePost(post)}
          >
            <Share2 size={18} />
            <span>Share</span>
          </button>

          <button
            className="cherry-post-action"
            onClick={() => openProfile(originalPerson)}
          >
            <UserRound size={18} />
            <span>Profile</span>
          </button>
        </div>

        {commentOpen[post.id] && (
          <div className="social-comments-area">
            {comments.map(comment => (
              <div className="social-comment" key={comment.id}>
                <strong>{comment.author}</strong>
                <span>{comment.text}</span>
              </div>
            ))}

            <div className="social-comment-input">
              {renderAvatar(profile?.photo, displayName, 'social-comment-avatar')}

              <input
                type="text"
                placeholder="Write a comment..."
                value={commentDrafts[post.id] || ''}
                onChange={event =>
                  setCommentDrafts(current => ({
                    ...current,
                    [post.id]: event.target.value,
                  }))
                }
                onKeyDown={event => {
                  if (event.key === 'Enter') addComment(post.id);
                }}
              />

              <button
                onClick={() => addComment(post.id)}
                disabled={!commentDrafts[post.id]?.trim()}
                aria-label="Send comment"
              >
                <Send size={17} />
              </button>
            </div>
          </div>
        )}
      </article>
    );
  }

  return (
    <div className="social-page friends-page cherry-friends-page">

      <div className="friends-tabs" role="tablist" aria-label="Friends sections">
        {[
          { id: 'feed', label: 'Feed' },
          { id: 'discover', label: 'Discover' },
          { id: 'requests', label: 'Requests' },
        ].map(tab => (
          <button
            key={tab.id}
            className={activeTab === tab.id ? 'active' : ''}
            onClick={() => setActiveTab(tab.id)}
            role="tab"
            aria-selected={activeTab === tab.id}
          >
            {tab.label}
            {tab.id === 'requests' && incomingRequests.length > 0 && (
              <span className="friends-tab-count">{incomingRequests.length}</span>
            )}
          </button>
        ))}
      </div>

      {notice && (
        <div className="social-notice">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} aria-label="Dismiss">
            <X size={15} />
          </button>
        </div>
      )}

      {/* FEED */}
      {activeTab === 'feed' && (
        <>
          <button
            className="friends-share-toggle"
            onClick={() => setComposerOpen(open => !open)}
            aria-expanded={composerOpen}
          >
            <span>Share a moment ♥</span>
            <ChevronDown
              size={18}
              className={composerOpen ? 'rotated' : ''}
            />
          </button>

          {composerOpen && (
            <section className="social-composer">
              <div className="social-composer-heading">
                <h2>Share a moment <span>♥</span></h2>
                <p>Every little moment deserves a place.</p>
              </div>

              <div className="social-composer-header">
                {renderAvatar(profile?.photo, displayName)}
                <div className="social-composer-user">
                  <strong>{displayName}</strong>
                  <span>Creating a little memory</span>
                </div>
              </div>

              <input
                ref={composerRef}
                type="text"
                className="social-title-input"
                value={title}
                onChange={event => setTitle(event.target.value)}
                placeholder="Give this photo a title..."
                maxLength={80}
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

                <button className="social-post-button" onClick={createPost}>
                  Share moment
                  <Send size={16} />
                </button>
              </div>
            </section>
          )}

          <div className="social-feed-heading">
            <h2>Friends' moments</h2>
            <span className="social-post-count">
              {sortedPosts.length} {sortedPosts.length === 1 ? 'moment' : 'moments'}
            </span>
          </div>

          {sortedPosts.length === 0 ? (
            <div className="social-empty">
              <div className="social-empty-icon">
                <Compass size={27} />
              </div>
              <h3>Your visual world starts here</h3>
              <p>Share a moment or discover people to connect with.</p>
            </div>
          ) : (
            <div className="cherry-masonry-feed">
              {sortedPosts.map(renderPost)}
            </div>
          )}
        </>
      )}

      {/* DISCOVER */}
      {activeTab === 'discover' && (
        <section className="cherry-friends-section">
          <div className="cherry-section-heading">
            <div>
              <h2>Discover people</h2>
              <p>Find people and explore their little worlds.</p>
            </div>
            <Compass size={25} />
          </div>

          <div className="cherry-friends-search">
            <Search size={18} />
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search by name or username..."
            />
            {search && (
              <button onClick={() => setSearch('')} aria-label="Clear search">
                <X size={16} />
              </button>
            )}
          </div>

          {filteredPeople.length === 0 ? (
            <div className="social-empty">
              <UserPlus size={30} />
              <h3>{search ? 'No people found' : 'Your discovery space'}</h3>
              <p>
                {search
                  ? 'Try another name or username.'
                  : 'People will appear here when the Friends directory is connected.'}
              </p>
            </div>
          ) : (
            <div className="cherry-people-grid">
              {filteredPeople.map(person => (
                <article className="cherry-person-card" key={person.id}>
                  <button
                    className="cherry-person-profile"
                    onClick={() => openProfile(person)}
                  >
                    {renderAvatar(
                      person.photo || person.avatar,
                      person.displayName || person.name,
                      'cherry-person-avatar'
                    )}
                    <strong>{person.displayName || person.name}</strong>
                    <span>@{person.username || 'member'}</span>
                  </button>

                  {person.bio && <p>{person.bio}</p>}

                  <button
                    className="cherry-add-friend"
                    disabled={requestingIds.includes(person.id)}
                    onClick={() => sendRequest(person)}
                  >
                    <UserPlus size={16} />
                    Add friend
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* REQUESTS */}
      {activeTab === 'requests' && (
        <section className="cherry-friends-section">
          <div className="cherry-section-heading">
            <div>
              <h2>Friend requests</h2>
              <p>Manage the people who want to connect with you.</p>
            </div>
            <UserPlus size={25} />
          </div>

          <h3 className="cherry-subheading">
            Incoming requests
            <span>{incomingRequests.length}</span>
          </h3>

          {incomingRequests.length === 0 ? (
            <div className="cherry-request-empty">
              <UserPlus size={25} />
              <p>No incoming requests right now.</p>
            </div>
          ) : (
            <div className="cherry-request-list">
              {incomingRequests.map(request => {
                const person = request.from || request.user || request;
                const name = person.displayName || person.name || 'CHERRY member';

                return (
                  <article className="cherry-request-card" key={request.id}>
                    <button
                      className="cherry-person-profile"
                      onClick={() => openProfile(person)}
                    >
                      {renderAvatar(
                        person.photo || person.avatar,
                        name,
                        'cherry-person-avatar'
                      )}
                      <strong>{name}</strong>
                      <span>@{person.username || 'member'}</span>
                    </button>

                    <div className="cherry-request-actions">
                      <button
                        className="cherry-add-friend"
                        onClick={() => onAcceptRequest?.(request)}
                      >
                        <Check size={16} />
                        Accept
                      </button>
                      <button
                        className="cherry-decline-friend"
                        onClick={() => onDeclineRequest?.(request)}
                      >
                        Decline
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <h3 className="cherry-subheading cherry-sent-heading">
            Sent requests
            <span>{sentRequests.length}</span>
          </h3>

          {sentRequests.length === 0 ? (
            <div className="cherry-request-empty">
              <Clock size={23} />
              <p>No pending sent requests.</p>
            </div>
          ) : (
            <div className="cherry-request-list">
              {sentRequests.map(request => {
                const person = request.to || request.user || request;
                const name = person.displayName || person.name || 'CHERRY member';

                return (
                  <article className="cherry-request-card" key={request.id}>
                    <button
                      className="cherry-person-profile"
                      onClick={() => openProfile(person)}
                    >
                      {renderAvatar(
                        person.photo || person.avatar,
                        name,
                        'cherry-person-avatar'
                      )}
                      <strong>{name}</strong>
                      <span>@{person.username || 'member'}</span>
                    </button>

                    <button
                      className="cherry-pending-button"
                      onClick={() => onCancelRequest?.(request)}
                    >
                      <Clock size={15} />
                      Pending · Cancel
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
