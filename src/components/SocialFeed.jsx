
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageCircle,
  ImagePlus,
  Send,
  X,
  ChevronDown,
  Compass,
  UserPlus,
  Search,
  UserRound,
  Check,
  Clock,
  Heart,
  EllipsisVertical,
  LoaderCircle,
} from 'lucide-react';
import heroImage from '../assets/hero.png';

import {
  loadSocialData,
  saveSocialData,
  subscribeToSocialData,
} from '../services/socialPosts';
import { prepareSocialPhoto } from '../services/socialPhotoService';

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function SocialFeed({
  profile,
  ownerId,
  addTrigger = 0,
  searchTrigger = 0,
  initialPhoto = null,
  people = [],
  incomingRequests = [],
  sentRequests = [],
  onSendFriendRequest,
  onAcceptRequest,
  onDeclineRequest,
  onCancelRequest,
  onOpenProfile,
}) {
  const [posts, setPosts] = useState([]);
  const [socialLoading, setSocialLoading] = useState(true);

  const [title, setTitle] = useState('');
  const [photo, setPhoto] = useState('');
  const [commentDrafts, setCommentDrafts] = useState({});
  const [notice, setNotice] = useState('');
  const [photoPreparing, setPhotoPreparing] = useState(false);
  const [activeTab, setActiveTab] = useState('feed');
  const [composerOpen, setComposerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [commentOpen, setCommentOpen] = useState({});
  const [requestingIds, setRequestingIds] = useState([]);

  const fileRef = useRef(null);
  const composerRef = useRef(null);
  const searchInputRef = useRef(null);

  const displayName =
    profile?.displayName?.trim() ||
    profile?.name?.trim() ||
    'Archana';

  const username = profile?.username || 'your-collection';

  // Load encrypted Social data and subscribe to updates.
  useEffect(() => {
    if (!ownerId) {
      setSocialLoading(false);
      setNotice('Your CHERRY account could not be identified.');
      return;
    }

    let active = true;

    const unsubscribe = subscribeToSocialData(ownerId, data => {
      if (!active) return;

      setPosts(data.posts);
    });

    async function loadData() {
      try {
        const data = await loadSocialData(ownerId);

        if (!active) return;

        setPosts(data.posts);
      } catch (error) {
        console.error('Could not load encrypted Social data:', error);

        if (active) {
          setNotice('Could not load your Social data. Please try again.');
        }
      } finally {
        if (active) setSocialLoading(false);
      }
    }

    loadData();

    return () => {
      active = false;
      unsubscribe();
    };
  }, [ownerId]);

  useEffect(() => {
    if (addTrigger > 0) {
      setActiveTab('feed');
      setComposerOpen(true);
    }
  }, [addTrigger]);

  useEffect(() => {
    if (searchTrigger <= 0) return;
    setActiveTab('discover');
    requestAnimationFrame(() => searchInputRef.current?.focus());
  }, [searchTrigger]);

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

        setPhotoPreparing(true);
        const dataUrl = await prepareSocialPhoto(initialPhoto);

        if (!active) return;

        setPhoto(dataUrl);
        setNotice('');
        setActiveTab('feed');
        setComposerOpen(true);
      } catch (error) {
        if (active) {
          setNotice(error.message || 'Could not load your photo.');
        }
      } finally {
        if (active) setPhotoPreparing(false);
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

  const followingPosts = useMemo(
    () => sortedPosts.filter(post => post.username !== username),
    [sortedPosts, username]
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

  // Save feed posts to encrypted IndexedDB.
  async function commitPosts(nextPosts) {
    if (!ownerId) {
      setNotice('Your CHERRY account could not be identified.');
      return false;
    }

    try {
      await saveSocialData(ownerId, {
        posts: nextPosts,
      });

      setPosts(nextPosts);
      return true;
    } catch (error) {
      console.error('Could not save Social posts:', error);
      setNotice('Could not save your post. Please try again.');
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

    try {
      setPhotoPreparing(true);
      setNotice('Preparing your photo…');
      setPhoto(await prepareSocialPhoto(file));
      setNotice('');
    } catch (error) {
      setNotice(error.message || 'Could not prepare this image. Please try another photo.');
    } finally {
      setPhotoPreparing(false);
    }

    event.target.value = '';
  }

  // Every new post requires a photo and a title.
  async function createPost() {
    if (photoPreparing) return;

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

    if (await commitPosts([newPost, ...posts])) {
      setTitle('');
      setPhoto('');
      setComposerOpen(false);
      setNotice('Your moment has been shared!');
    }
  }

  async function toggleLike(post) {
    const likes = Array.isArray(post.likes) ? post.likes : [];
    const hasLiked = likes.includes(username);
    const nextLikes = hasLiked
      ? likes.filter(person => person !== username)
      : [...likes, username];
    const nextPosts = posts.map(item =>
      item.id === post.id ? { ...item, likes: nextLikes } : item
    );
    await commitPosts(nextPosts);
  }

  async function addComment(postId) {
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

    if (await commitPosts(nextPosts)) {
      setCommentDrafts(current => ({ ...current, [postId]: '' }));
      setCommentOpen(current => ({ ...current, [postId]: true }));
    }
  }

  async function deletePost(postId) {
    if (!window.confirm('Delete this post?')) return;

    const nextPosts = posts.filter(post => post.id !== postId);

    if (await commitPosts(nextPosts)) {
      setNotice('Your post has been deleted.');
    }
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

          {ownPost && (
            <button
              className="social-delete-button"
              onClick={() => deletePost(post.id)}
              aria-label="Delete post"
              title="Delete post"
            >
              <EllipsisVertical size={18} />
            </button>
          )}

        </div>

        {postTitle && (
          <h3 className="social-post-title">{postTitle}</h3>
        )}

        <div className="social-post-image">
          {postPhoto && (
            <img
              src={postPhoto}
              alt={postTitle || 'Shared moment'}
              loading="lazy"
            />
          )}
        </div>

        <div className="cherry-post-actions">
          <button
            className={post.likes?.includes(username) ? 'cherry-post-action selected' : 'cherry-post-action'}
            onClick={() => toggleLike(post)}
            aria-pressed={Boolean(post.likes?.includes(username))}
            aria-label="Like post"
          >
            <Heart size={18} fill={post.likes?.includes(username) ? 'currentColor' : 'none'} />
            <span>{post.likes?.length || 0}</span>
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
            <span>{comments.length}</span>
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
              {renderAvatar(
                profile?.photo,
                displayName,
                'social-comment-avatar'
              )}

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
          { id: 'following', label: 'Following' },
          { id: 'discover', label: 'Discover' },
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
          {socialLoading ? (
            <div className="social-empty">
              <p>Loading your encrypted moments...</p>
            </div>
          ) : (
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
                      disabled={photoPreparing}
                    >
                      {photoPreparing
                        ? <LoaderCircle size={18} className="photo-spinner" />
                        : <ImagePlus size={18} />}
                      {photoPreparing ? 'Preparing photo...' : 'Add a photo'}
                    </button>

                    <button
                      className="social-post-button"
                      onClick={createPost}
                      disabled={photoPreparing}
                    >
                      {photoPreparing ? 'Preparing photo...' : 'Share moment'}
                      {photoPreparing
                        ? <LoaderCircle size={16} className="photo-spinner" />
                        : <Send size={16} />}
                    </button>
                  </div>
                  <p className="social-photo-helper">
                    Large photos are automatically optimized for sharing.
                  </p>
                </section>
              )}

              <div className="social-feed-heading">
                <h2>Friends' moments</h2>
                <span className="social-post-count">
                  {sortedPosts.length} {sortedPosts.length === 1 ? 'moment' : 'moments'}
                </span>
              </div>

              {sortedPosts.length === 0 ? (
                <article className="cherry-friends-first-post">
                  <div className="cherry-friends-first-post-header">
                    {renderAvatar(profile?.photo, displayName)}
                    <span>
                      <strong>{displayName}</strong>
                      <small>Your private Friends feed</small>
                    </span>
                    <EllipsisVertical size={18} aria-hidden="true" />
                  </div>
                  <p>Your first moment will live here and on your profile.</p>
                  <img src={heroImage} alt="A quiet landscape waiting for your first memory" />
                  <div className="cherry-friends-first-post-footer">
                    <span><Heart size={17} /> 0</span>
                    <span><MessageCircle size={17} /> 0</span>
                    <button type="button" onClick={() => setComposerOpen(true)}>Create a post</button>
                  </div>
                </article>
              ) : (
                <div className="cherry-masonry-feed">
                  {sortedPosts.map(renderPost)}
                </div>
              )}
            </>
          )}
        </>
      )}

      {activeTab === 'following' && (
        <section className="cherry-friends-section">
          <div className="cherry-section-heading">
            <div>
              <h2>Following</h2>
              <p>Moments from the people you keep close.</p>
            </div>
            <UserRound size={25} />
          </div>

          {followingPosts.length ? (
            <div className="cherry-masonry-feed">
              {followingPosts.map(renderPost)}
            </div>
          ) : (
            <div className="social-empty">
              <UserRound size={30} />
              <h3>Your following feed is quiet</h3>
              <p>When you connect with friends, their shared moments will appear here.</p>
              <button type="button" className="cherry-add-friend" onClick={() => setActiveTab('discover')}>
                <Compass size={16} />
                Discover people
              </button>
            </div>
          )}
        </section>
      )}

      {/* DISCOVER */}
      {activeTab === 'discover' && (
        <section className="cherry-friends-section">
          <div className="cherry-section-heading">
            <div>
              <h2>Discover people</h2>
              <p>Find people and explore their little worlds.</p>
            </div>
            <button
              type="button"
              className="friends-requests-link"
              onClick={() => setActiveTab('requests')}
            >
              Requests
              {incomingRequests.length > 0 && <span>{incomingRequests.length}</span>}
            </button>
          </div>

          <div className="cherry-friends-search">
            <Search size={18} />
            <input
              ref={searchInputRef}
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
