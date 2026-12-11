
import { useEffect, useState } from 'react';
import {
  House,
  Compass,
  NotebookPen,
  Users,
  UserRound,
  MapPin,
  Layers3,
  Plus,
  Search,
  Trash2,
  Pencil,
  X,
  ImagePlus,
  Heart,
  ChevronRight,
  Sparkles,
  ArrowLeft,
  Save,
  Upload,
  Menu
} from 'lucide-react';

import { dataService } from './services/dataService';
import MemoryMap from './components/MemoryMap';
import SocialFeed from './components/SocialFeed';
import ProfilePosts from './components/ProfilePosts';
import ProfileEdit from './components/ProfileEdit';
import Settings from './components/Settings';
import HomeDashboard from './components/HomeDashboard';

import './styles/cherry.css';
import './styles/cherry-layout.css';
import './styles/cherry-map.css';
import './styles/cherry-profile.css';
import './styles/cherry-social.css';
import './styles/cherry-settings.css';
import './styles/cherry-themes.css';
import './styles/cherry-home.css';

const emptyMemory = {
  title: '',
  description: '',
  date: '',
  photo: '',
  location: '',
  latitude: '',
  longitude: ''
};

const emptyNote = {
  title: '',
  content: ''
};

const emptyCollection = {
  name: '',
  description: ''
};

const navigation = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'notes', label: 'Notes', icon: NotebookPen },
  { id: 'social', label: 'Social', icon: Users },
  { id: 'profile', label: 'Profile', icon: UserRound }
];

function CherryMark() {
  return (
    <span className="cherry-mark" aria-label="Cherry">
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M23.5 17.5C22 10.5 25 6 31.5 4"
          stroke="var(--teal)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M27 10C31 4 37 5 39 8C35 12 31 13 27 10Z"
          fill="var(--teal)"
        />
        <path
          d="M23.5 17.5C17 13 10 15 8 22C5 31 12 40 20 39C26 38 28 32 25 25"
          fill="var(--burgundy)"
        />
        <path
          d="M24 17.5C30 13 38 15 40 22C43 31 36 40 28 39C22 38 20 32 23 25"
          fill="var(--cherry)"
        />
        <path
          d="M16 21C13 23 12 27 13 30"
          stroke="var(--blush)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M31 21C34 23 35 27 34 30"
          stroke="var(--blush)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

export default function App() {
  const [page, setPage] = useState('home');

  const [memories, setMemories] = useState([]);
  const [notes, setNotes] = useState([]);
  const [collections, setCollections] = useState([]);

  const [search, setSearch] = useState('');

  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [editingId, setEditingId] = useState(null);

  const [selectedCollection, setSelectedCollection] = useState(null);
  const [exploreView, setExploreView] = useState('overview');

  const [socialAddTrigger, setSocialAddTrigger] = useState(0);

  // Profile editing screen state.
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  // Load the saved appearance preference.
  const [appearance, setAppearance] = useState(() => {
    try {
      const preferences = JSON.parse(
        localStorage.getItem('cherry-settings') || '{}'
      );

      return preferences.appearance === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  // Keep the theme class available throughout the app.
  useEffect(() => {
    document.documentElement.dataset.theme = appearance;
  }, [appearance]);

  // Local app session state.
  const [isAppOpen, setIsAppOpen] = useState(true);

  // Profile information is stored locally.
  const [profile, setProfile] = useState(() => {
    try {
      return {
        displayName: 'Your name',
        username: '',
        email: '',
        bio: '',
        isPrivate: true,
        photo: '',
        ...JSON.parse(localStorage.getItem('cherry-profile') || '{}')
      };
    } catch {
      return {
        displayName: 'Your name',
        username: '',
        email: '',
        bio: '',
        isPrivate: true,
        photo: ''
      };
    }
  });

  // Load memories, notes and collections.
  async function loadData() {
    const [m, n, c] = await Promise.all([
      dataService.memories.getAll(),
      dataService.notes.getAll(),
      dataService.collections.getAll()
    ]);

    setMemories(m);
    setNotes(n);
    setCollections(c);

    if (selectedCollection) {
      setSelectedCollection(
        c.find(item => item.id === selectedCollection.id) || null
      );
    }
  }

  useEffect(() => {
    loadData().catch(console.error);
  }, []);

  // Handle local logout without deleting saved information.
  function handleLogout() {
    const confirmed = window.confirm(
      'Log out of CHERRY? Your saved data will remain on this device.'
    );

    if (!confirmed) return;

    setIsAppOpen(false);
    setPage('home');
    setSearch('');
    setModal(null);
    setForm({});
    setEditingId(null);
    setSelectedCollection(null);
    setExploreView('overview');
    setIsEditingProfile(false);
  }

  // Navigate between app pages.
  function navigate(nextPage) {
    setPage(nextPage);
    setSearch('');
    setIsEditingProfile(false);
    setSelectedCollection(null);

    if (nextPage === 'explore') {
      setExploreView('overview');
    }
  }

  // Handle back navigation.
  function goBack() {
    if (page === 'settings') {
      navigate('profile');
      return;
    }

    if (page === 'explore') {
      if (selectedCollection) {
        setSelectedCollection(null);
        return;
      }

      if (exploreView !== 'overview') {
        setExploreView('overview');
        return;
      }
    }

    navigate('home');
  }

  // Handle the header add button.
  function handleHeaderAdd() {
    if (page === 'home') {
      openNew('memory');
      return;
    }

    if (page === 'explore') {
      if (exploreView === 'collections') {
        openNew('collection');
      } else {
        openNew('memory');
      }
      return;
    }

    if (page === 'notes') {
      openNew('note');
      return;
    }

    if (page === 'social') {
      setSocialAddTrigger(current => current + 1);
    }
  }

  // Open a new item form.
  function openNew(type) {
    setEditingId(null);

    setForm(
      type === 'memory'
        ? { ...emptyMemory }
        : type === 'note'
          ? { ...emptyNote }
          : { ...emptyCollection }
    );

    setModal(type);
  }

  // Open an existing item for editing.
  function openEdit(type, item) {
    setEditingId(item.id);
    setForm({ ...item });
    setModal(type);
  }

  // Save a memory, note or collection.
  async function saveItem() {
    if (modal === 'memory' && !form.title?.trim()) return;
    if (modal === 'note' && !form.title?.trim()) return;
    if (modal === 'collection' && !form.name?.trim()) return;

    const service =
      modal === 'memory'
        ? dataService.memories
        : modal === 'note'
          ? dataService.notes
          : dataService.collections;

    const dataToSave =
      modal === 'memory'
        ? {
            ...form,
            latitude:
              form.latitude === '' ? null : Number(form.latitude),
            longitude:
              form.longitude === '' ? null : Number(form.longitude)
          }
        : form;

    if (editingId) {
      await service.update(editingId, dataToSave);
    } else {
      await service.add(dataToSave);
    }

    setModal(null);
    setForm({});
    setEditingId(null);

    await loadData();
  }

  // Delete an item.
  async function deleteItem(type, id) {
    if (!window.confirm('Delete this item?')) return;

    const service =
      type === 'memory'
        ? dataService.memories
        : type === 'note'
          ? dataService.notes
          : dataService.collections;

    await service.delete(id);

    if (selectedCollection?.id === id) {
      setSelectedCollection(null);
    }

    await loadData();
  }

  // Get the current device location.
  function useCurrentLocation() {
    if (!navigator.geolocation) {
      alert('Location is not available in this browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      position => {
        setForm(previous => ({
          ...previous,
          latitude: String(position.coords.latitude),
          longitude: String(position.coords.longitude)
        }));
      },
      () => {
        alert(
          'Could not get your location. Check browser location permissions.'
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 10000
      }
    );
  }

  // Handle memory photo uploads.
  function handlePhoto(file) {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file.');
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      alert('Please choose an image smaller than 8 MB.');
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      setForm(previous => ({
        ...previous,
        photo: reader.result
      }));
    };

    reader.readAsDataURL(file);
  }

  // Add or remove a memory from a collection.
  async function toggleMemory(collection, memoryId) {
    const ids = collection.memoryIds || [];

    const updated = ids.includes(memoryId)
      ? ids.filter(id => id !== memoryId)
      : [...ids, memoryId];

    await dataService.collections.update(collection.id, {
      memoryIds: updated
    });

    const refreshed = await dataService.collections.getAll();

    setCollections(refreshed);

    setSelectedCollection(
      refreshed.find(item => item.id === collection.id) || null
    );
  }

  // Search results.
  const filteredMemories = memories.filter(item =>
    `${item.title || ''} ${item.description || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const filteredNotes = notes.filter(item =>
    `${item.title || ''} ${item.content || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const filteredCollections = collections.filter(item =>
    `${item.name || ''} ${item.description || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  // Page title.
  const pageTitle =
    page === 'settings'
      ? 'Settings'
      : page === 'profile' && isEditingProfile
        ? 'Edit Profile'
        : page === 'explore' && exploreView === 'maps'
          ? 'Map'
          : navigation.find(item => item.id === page)?.label || 'Home';

  // Welcome screen after local logout.
  if (!isAppOpen) {
    return (
      <div className={`cherry-welcome-screen theme-${appearance}`}>
        <div className="welcome-card">
          <CherryMark />

          <h1>CHERRY</h1>
          <p>Your personal space.</p>

          <span>
            A little space for everything that matters.
          </span>

          <button
            className="primary-button"
            onClick={() => setIsAppOpen(true)}
          >
            Enter CHERRY
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`app-shell theme-${appearance}`}>
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <CherryMark />

          <div>
            <div className="brand-name">CHERRY</div>
            <div className="brand-subtitle">
              YOUR PERSONAL SPACE
            </div>
          </div>
        </div>

        <div className="nav-label">MENU</div>

        <nav className="navigation">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={
                page === id ? 'nav-item active' : 'nav-item'
              }
              onClick={() => navigate(id)}
            >
              <Icon size={19} strokeWidth={1.8} />
              {label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-decoration">
            <Sparkles size={17} />
            <span>
              A little space for everything that matters.
            </span>
          </div>

          <span className="version">
            CHERRY · PERSONAL SPACE
          </span>
        </div>
      </aside>

      {/* Main application */}
      <main className="main-area">
        <section className="content">

          {/* Page header */}
          <header className="page-header">
            <div className="page-header-left">
              {page === 'home' ? (
                <button
                  className="page-header-button cherry-home-button"
                  onClick={() => navigate('home')}
                  aria-label="Home"
                >
                  <CherryMark />
                </button>
              ) : (
                <button
                  className="page-header-button"
                  onClick={() => {
                    if (page === 'profile' && isEditingProfile) {
                      setIsEditingProfile(false);
                    } else {
                      goBack();
                    }
                  }}
                  aria-label="Go back"
                >
                  <ArrowLeft size={19} />
                </button>
              )}
            </div>

            <div className="page-header-center">
              <h1>{pageTitle}</h1>
            </div>

            <div className="page-header-right">
              {page === 'profile' ? (
                <button
                  className="page-header-button"
                  onClick={() => navigate('settings')}
                  aria-label="Open settings"
                  title="Settings"
                >
                  <Menu size={21} />
                </button>
              ) : page !== 'settings' ? (
                <button
                  className="page-header-button primary"
                  onClick={handleHeaderAdd}
                  aria-label="Add"
                  title="Add"
                >
                  <Plus size={20} />
                </button>
              ) : null}
            </div>
          </header>

          {/* Home dashboard */}
          {page === 'home' && (
            <HomeDashboard
              profile={profile}
              memories={memories}
              filteredMemories={filteredMemories}
              notes={notes}
              collections={collections}
              search={search}
              setSearch={setSearch}
              onAddMemory={() => openNew('memory')}
              onNavigate={navigate}
              onEditMemory={item => openEdit('memory', item)}
              onDeleteMemory={id => deleteItem('memory', id)}
            />
          )}

          {/* Explore */}
          {page === 'explore' && (
            <>
              {!selectedCollection &&
                exploreView === 'overview' && (
                  <div className="explore-grid">
                    <button
                      className="explore-card map-explore-card"
                      onClick={() => setExploreView('maps')}
                    >
                      <div className="explore-card-art map-art">
                        <MapPin size={34} />
                      </div>

                      <div className="explore-card-copy">
                        <h2>Map</h2>

                        <span className="explore-link">
                          Open map <ChevronRight size={16} />
                        </span>
                      </div>
                    </button>

                    <button
                      className="explore-card"
                      onClick={() =>
                        setExploreView('collections')
                      }
                    >
                      <div className="explore-card-art collection-art">
                        <Layers3 size={34} />
                      </div>

                      <div className="explore-card-copy">
                        <h2>My Collections</h2>

                        <span className="explore-link">
                          View collections <ChevronRight size={16} />
                        </span>
                      </div>
                    </button>
                  </div>
                )}

              {exploreView === 'maps' && (
                <div className="feature-panel">
                  <h2 className="map-page-title">
                    Memories on Map
                  </h2>

                  <MemoryMap memories={memories} />
                </div>
              )}

              {(exploreView === 'collections' ||
                selectedCollection) && (
                <>
                  <div className="section-title-row">
                    <div>
                      <h2>
                        {selectedCollection
                          ? selectedCollection.name
                          : 'My Collections'}
                      </h2>
                    </div>

                    {selectedCollection && (
                      <button
                        className="text-button"
                        onClick={() =>
                          setSelectedCollection(null)
                        }
                      >
                        <ArrowLeft size={15} />
                        All collections
                      </button>
                    )}
                  </div>

                  {!selectedCollection ? (
                    filteredCollections.length ? (
                      <div className="collection-grid">
                        {filteredCollections.map(item => (
                          <article
                            className="collection-card"
                            key={item.id}
                          >
                            <div className="collection-art">
                              <Heart size={28} />
                            </div>

                            <div className="collection-info">
                              <h3>{item.name}</h3>

                              <p>
                                {item.description ||
                                  'A collection of special moments.'}
                              </p>

                              <span>
                                {(item.memoryIds || []).length} memories
                              </span>
                            </div>

                            <button
                              className="collection-open"
                              onClick={() =>
                                setSelectedCollection(item)
                              }
                            >
                              Open collection
                              <ChevronRight size={16} />
                            </button>

                            <div className="collection-actions">
                              <button
                                onClick={() =>
                                  openEdit('collection', item)
                                }
                                aria-label="Edit collection"
                              >
                                <Pencil size={16} />
                              </button>

                              <button
                                onClick={() =>
                                  deleteItem('collection', item.id)
                                }
                                aria-label="Delete collection"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <EmptyState
                        title="Your collections start here"
                        text="Create a collection for the things you love."
                        action={() => openNew('collection')}
                      />
                    )
                  ) : (
                    <div className="collection-detail">
                      <p>{selectedCollection.description}</p>

                      <h3 className="section-heading">
                        Memories in this collection
                      </h3>

                      <div className="memory-grid">
                        {memories
                          .filter(memory =>
                            (selectedCollection.memoryIds || []).includes(
                              memory.id
                            )
                          )
                          .map(item => (
                            <MemoryCard
                              key={item.id}
                              item={item}
                              onEdit={() =>
                                openEdit('memory', item)
                              }
                              onDelete={() =>
                                deleteItem('memory', item.id)
                              }
                              footer={
                                <button
                                  className="remove-link"
                                  onClick={() =>
                                    toggleMemory(
                                      selectedCollection,
                                      item.id
                                    )
                                  }
                                >
                                  Remove from collection
                                </button>
                              }
                            />
                          ))}
                      </div>

                      <h3 className="section-heading">
                        Add memories
                      </h3>

                      <div className="memory-picker">
                        {memories
                          .filter(
                            memory =>
                              !(selectedCollection.memoryIds || []).includes(
                                memory.id
                              )
                          )
                          .map(item => (
                            <button
                              key={item.id}
                              onClick={() =>
                                toggleMemory(
                                  selectedCollection,
                                  item.id
                                )
                              }
                            >
                              <Plus size={15} />
                              {item.title}
                            </button>
                          ))}

                        {!memories.length && (
                          <p className="muted-copy">
                            Create memories on Home before adding them here.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* Notes */}
          {page === 'notes' && (
            <>
              <div className="toolbar">
                <div className="search-box">
                  <Search size={18} />

                  <input
                    value={search}
                    onChange={event =>
                      setSearch(event.target.value)
                    }
                    placeholder="Search notes..."
                  />

                  {search && (
                    <button
                      onClick={() => setSearch('')}
                      aria-label="Clear search"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              </div>

              {filteredNotes.length ? (
                <div className="notes-grid">
                  {filteredNotes.map(item => (
                    <article
                      className="note-card"
                      key={item.id}
                    >
                      <div className="note-top">
                        <span className="note-dot" />
                        <span>PERSONAL NOTE</span>

                        <div className="note-actions">
                          <button
                            onClick={() =>
                              openEdit('note', item)
                            }
                            aria-label="Edit note"
                          >
                            <Pencil size={16} />
                          </button>

                          <button
                            onClick={() =>
                              deleteItem('note', item.id)
                            }
                            aria-label="Delete note"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>

                      <h3>{item.title}</h3>
                      <p>{item.content}</p>

                      <span className="note-date">
                        {item.createdAt
                          ? new Date(
                              item.createdAt
                            ).toLocaleDateString()
                          : ''}
                      </span>
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="A blank page"
                  text="Write down something worth keeping."
                  action={() => openNew('note')}
                />
              )}
            </>
          )}

          {/* Social */}
          {page === 'social' && (
            <SocialFeed
              profile={profile}
              addTrigger={socialAddTrigger}
            />
          )}

          {/* Profile */}
          {page === 'profile' && (
            <div className="profile-page">

              {isEditingProfile ? (
                <ProfileEdit
                  profile={profile}
                  onCancel={() => setIsEditingProfile(false)}
                  onSave={updatedProfile => {
                    try {
                      localStorage.setItem(
                        'cherry-profile',
                        JSON.stringify(updatedProfile)
                      );

                      setProfile(updatedProfile);
                      setIsEditingProfile(false);
                    } catch {
                      alert(
                        'Could not save your profile. Try using a smaller photo.'
                      );
                    }
                  }}
                />
              ) : (
                <>
                  <section className="profile-preview-card cherry-profile-display">

                    <div className="profile-large-avatar">
                      {profile.photo ? (
                        <img
                          src={profile.photo}
                          alt="Profile"
                        />
                      ) : (
                        <span>
                          {(profile.displayName || 'C')
                            .trim()
                            .charAt(0)
                            .toUpperCase()}
                        </span>
                      )}
                    </div>

                    <h2>{profile.displayName || 'Your name'}</h2>

                    <p>
                      {profile.username
                        ? `@${profile.username.replace(/^@/, '')}`
                        : '@yourusername'}
                    </p>

                    {profile.bio && (
                      <p className="profile-bio-preview">
                        {profile.bio}
                      </p>
                    )}

                    <button
                      className="primary-button"
                      onClick={() => setIsEditingProfile(true)}
                    >
                      <Pencil size={16} />
                      Edit Profile
                    </button>

                  </section>

                  <ProfilePosts
                    onAddPost={() => {
                      setSocialAddTrigger(value => value + 1);
                      setPage('social');
                    }}
                  />
                </>
              )}

            </div>
          )}

          {/* Settings */}
          {page === 'settings' && (
            <Settings
              profile={profile}
              setProfile={setProfile}
              onEditProfile={() => {
                setPage('profile');
                setIsEditingProfile(true);
              }}
              memories={memories}
              notes={notes}
              collections={collections}
              onAppearanceChange={setAppearance}
              onLogout={handleLogout}
            />
          )}

        </section>
      </main>

      {/* Create/edit modal */}
      {modal && (
        <div
          className="modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) {
              setModal(null);
            }
          }}
        >
          <div className="modal">
            <div className="modal-header">
              <div>
                <span className="eyebrow">
                  {editingId ? 'EDIT' : 'CREATE NEW'}
                </span>

                <h2>
                  {editingId ? 'Edit' : 'New'} {modal}
                </h2>
              </div>

              <button
                className="close-button"
                onClick={() => setModal(null)}
                aria-label="Close"
              >
                <X />
              </button>
            </div>

            {/* Memory form */}
            {modal === 'memory' && (
              <>
                <label>Title</label>

                <input
                  className="form-input"
                  placeholder="Give this memory a name"
                  value={form.title || ''}
                  onChange={event =>
                    setForm({
                      ...form,
                      title: event.target.value
                    })
                  }
                />

                <label>Date</label>

                <input
                  className="form-input"
                  type="date"
                  value={form.date || ''}
                  onChange={event =>
                    setForm({
                      ...form,
                      date: event.target.value
                    })
                  }
                />

                <label>Description</label>

                <textarea
                  className="form-input"
                  rows="3"
                  placeholder="Tell the story..."
                  value={form.description || ''}
                  onChange={event =>
                    setForm({
                      ...form,
                      description: event.target.value
                    })
                  }
                />

                <label>Place name (optional)</label>

                <input
                  className="form-input"
                  placeholder="e.g. Surat"
                  value={form.location || ''}
                  onChange={event =>
                    setForm({
                      ...form,
                      location: event.target.value
                    })
                  }
                />

                <div className="coordinate-heading">
                  <label>Map coordinates (optional)</label>

                  <button
                    type="button"
                    className="text-button"
                    onClick={useCurrentLocation}
                  >
                    <MapPin size={15} />
                    Use my current location
                  </button>
                </div>

                <div className="coordinate-fields">
                  <input
                    className="form-input"
                    type="number"
                    step="any"
                    placeholder="Latitude"
                    value={form.latitude ?? ''}
                    onChange={event =>
                      setForm({
                        ...form,
                        latitude: event.target.value
                      })
                    }
                  />

                  <input
                    className="form-input"
                    type="number"
                    step="any"
                    placeholder="Longitude"
                    value={form.longitude ?? ''}
                    onChange={event =>
                      setForm({
                        ...form,
                        longitude: event.target.value
                      })
                    }
                  />
                </div>

                <label>Photo</label>

                <label className="upload-box">
                  <ImagePlus size={23} />

                  <span>
                    {form.photo ? 'Change photo' : 'Choose a photo'}
                  </span>

                  <input
                    type="file"
                    accept="image/*"
                    onChange={event =>
                      handlePhoto(event.target.files?.[0])
                    }
                  />
                </label>

                {form.photo && (
                  <img
                    className="upload-preview"
                    src={form.photo}
                    alt="Preview"
                  />
                )}
              </>
            )}

            {/* Note form */}
            {modal === 'note' && (
              <>
                <label>Title</label>

                <input
                  className="form-input"
                  placeholder="Note title"
                  value={form.title || ''}
                  onChange={event =>
                    setForm({
                      ...form,
                      title: event.target.value
                    })
                  }
                />

                <label>Your note</label>

                <textarea
                  className="form-input note-editor"
                  rows="8"
                  placeholder="Start writing..."
                  value={form.content || ''}
                  onChange={event =>
                    setForm({
                      ...form,
                      content: event.target.value
                    })
                  }
                />
              </>
            )}

            {/* Collection form */}
            {modal === 'collection' && (
              <>
                <label>Collection name</label>

                <input
                  className="form-input"
                  placeholder="e.g. Little adventures"
                  value={form.name || ''}
                  onChange={event =>
                    setForm({
                      ...form,
                      name: event.target.value
                    })
                  }
                />

                <label>Description</label>

                <textarea
                  className="form-input"
                  rows="4"
                  placeholder="What brings these memories together?"
                  value={form.description || ''}
                  onChange={event =>
                    setForm({
                      ...form,
                      description: event.target.value
                    })
                  }
                />
              </>
            )}

            <div className="modal-footer">
              <button
                className="cancel-button"
                onClick={() => setModal(null)}
              >
                Cancel
              </button>

              <button
                className="primary-button"
                onClick={saveItem}
              >
                Save {modal}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Memory card used in Explore and Collections.
function MemoryCard({ item, onEdit, onDelete, footer }) {
  return (
    <article className="memory-card">
      <div className="memory-image">
        {item.photo ? (
          <img src={item.photo} alt={item.title} />
        ) : (
          <div className="image-placeholder">
            <ImagePlus size={32} />
          </div>
        )}

        <div className="memory-actions">
          <button onClick={onEdit} aria-label="Edit memory">
            <Pencil size={16} />
          </button>

          <button onClick={onDelete} aria-label="Delete memory">
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <div className="memory-info">
        <span className="date-label">
          {item.date || 'A special moment'}
        </span>

        <h3>{item.title}</h3>

        <p>
          {item.description || 'A moment worth keeping.'}
        </p>
      </div>

      {footer}
    </article>
  );
}

// Empty state used in Explore and Notes.
function EmptyState({ title, text, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Sparkles size={27} />
      </div>

      <h2>{title}</h2>
      <p>{text}</p>

      <button
        className="primary-button"
        onClick={action}
      >
        <Plus size={17} />
        Get started
      </button>
    </div>
  );
}
