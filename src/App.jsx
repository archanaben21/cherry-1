
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import {
  House,
  Compass,
  Users,
  UserRound,
  MapPin,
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
  Settings as SettingsIcon,
  Lock,
  LogOut,
  Share2,
  Images,
  RotateCcw
} from 'lucide-react';

import { dataService } from './services/dataService';
import { localPhotoService } from './services/localPhotoService';
import { photoService } from './services/photoService';
import { photoLibraryService } from './services/photoLibraryService';
import { profilePostsService } from './services/profilePosts';
import { loadSocialData, saveSocialData } from './services/socialPosts';
import { prepareSocialPhoto } from './services/socialPhotoService';
import { loadProfile, saveProfile } from './services/profileService';
import { updateLocalAccountName } from './services/localAccountsService';

import MemoryMap from './components/MemoryMap';
import SocialFeed from './components/SocialFeed';
import ProfilePosts from './components/ProfilePosts';
import ProfileEdit from './components/ProfileEdit';
import Settings from './components/Settings';
import HomeDashboard from './components/HomeDashboard';
import ItemEditor from './components/ItemEditor';
import PhotoLibrary from './components/PhotoLibrary';
import Notes from './components/Notes';
import FutureLetters from './components/FutureLetters';
import MemoryAssistant from './components/MemoryAssistant';

import './styles/cherry.css';
import './styles/cherry-layout.css';
import './styles/cherry-map.css';
import './styles/cherry-profile.css';
import './styles/cherry-social.css';
import './styles/cherry-settings.css';
import './styles/cherry-themes.css';
import './styles/cherry-home.css';
import './styles/cherry-design.css';

const emptyMemory = {
  title: '',
  description: '',
  date: '',
  photo: '',
  photoId: null,
  photoStoragePath: null,
  localPhotoId: null,
  location: '',
  latitude: '',
  longitude: ''
};

function getLocalDateInputValue(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
}

const emptyNote = {
  title: '',
  content: '',
  category: 'Thoughts',
  availableAt: ''
};

const emptyCollection = {
  name: '',
  description: ''
};

const navigation = [
  { id: 'home', label: 'Home', icon: House },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'social', label: 'Friends', icon: Users },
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

function getChapterSummary(collection, memories) {
  const ids = new Set(collection.memoryIds || []);
  const chapterMemories = memories.filter(memory => ids.has(memory.id));
  const years = chapterMemories
    .map(memory => new Date(memory.date || memory.createdAt || '').getFullYear())
    .filter(year => Number.isFinite(year) && year > 0);
  const firstYear = years.length ? Math.min(...years) : null;
  const lastYear = years.length ? Math.max(...years) : null;

  return {
    count: chapterMemories.length,
    coverPhoto: chapterMemories.find(memory => memory.photo)?.photo || '',
    years: firstYear
      ? firstYear === lastYear
        ? String(firstYear)
        : `${firstYear} – ${lastYear}`
      : 'Your story'
  };
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read this photo.'));
    reader.readAsDataURL(file);
  });
}

export default function App({ user, onLogout, onLock }) {
  const ownerId = user?.id;
  const isLocalMode = user?.isLocal === true;

  const profileStorageKey =
    isLocalMode || user?.isDevelopment
      ? 'cherry-profile-development'
      : 'cherry-profile';

  const localPhotoUrlsRef = useRef(new Set());

  const [page, setPage] = useState('home');

  const [memories, setMemories] = useState([]);
  const [notes, setNotes] = useState([]);
  const [collections, setCollections] = useState([]);

  const [search, setSearch] = useState('');
  const [isExploreSearchOpen, setIsExploreSearchOpen] = useState(false);

  const [editorType, setEditorType] = useState(null);
  const [returnPage, setReturnPage] = useState('home');
  const [form, setForm] = useState({});
  const [editingId, setEditingId] = useState(null);

  const [selectedPhotoFile, setSelectedPhotoFile] = useState(null);
  const [selectedPhotoRecordId, setSelectedPhotoRecordId] = useState(null);
  const [uploadedPhoto, setUploadedPhoto] = useState(null);

  const [photoPreview, setPhotoPreview] = useState('');
  const [uploadProgress, setUploadProgress] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [selectedCollection, setSelectedCollection] = useState(null);
  const [exploreView, setExploreView] = useState('memories');
  const [isMemoryAssistantOpen, setIsMemoryAssistantOpen] = useState(false);
  const exploreSearchRef = useRef(null);

  const [socialAddTrigger, setSocialAddTrigger] = useState(0);
  const [socialSearchTrigger, setSocialSearchTrigger] = useState(0);
  const [socialPhotoToShare, setSocialPhotoToShare] = useState(null);

  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profilePostsRefreshTrigger, setProfilePostsRefreshTrigger] =
    useState(0);
  const [profilePostCount, setProfilePostCount] = useState(0);
  const [isPostComposerOpen, setIsPostComposerOpen] = useState(false);
  const [profilePostFile, setProfilePostFile] = useState(null);
  const [profilePostPreview, setProfilePostPreview] = useState('');
  const [profilePostCaption, setProfilePostCaption] = useState('');
  const [profilePostSaving, setProfilePostSaving] = useState(false);

  useEffect(() => {
    if (!profilePostFile) {
      setProfilePostPreview('');
      return;
    }
    const url = URL.createObjectURL(profilePostFile);
    setProfilePostPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [profilePostFile]);

  // Camera photo and multi-page photo workflow.
  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [capturedPhotoPreview, setCapturedPhotoPreview] = useState('');
  const [photoActionBusy, setPhotoActionBusy] = useState(false);
  const [photoActionStep, setPhotoActionStep] = useState('preview');
  const [cameraTrigger, setCameraTrigger] = useState(0);

  // =========================================
  // CHERRY + AQUA THEME SYSTEM
  // =========================================

  const [theme, setTheme] = useState('cherry');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (page === 'explore' && exploreView === 'memories' && isExploreSearchOpen) {
      exploreSearchRef.current?.focus();
    }
  }, [page, exploreView, isExploreSearchOpen]);

  // =========================================
  // ENCRYPTED PROFILE
  // =========================================

  const [profile, setProfile] = useState({
    displayName: 'Your name',
    username: '',
    email: '',
    bio: '',
    isPrivate: true,
    photo: ''
  });

  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const [profileLoadError, setProfileLoadError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadEncryptedProfile() {
      setIsProfileLoading(true);
      setProfileLoadError('');

      try {
        if (!ownerId) {
          throw new Error('Your CHERRY account is not available.');
        }

        let savedProfile = await loadProfile(
          ownerId,
          profileStorageKey
        );

        if (
          isLocalMode &&
          (!savedProfile.displayName || savedProfile.displayName === 'Your name') &&
          user?.user_metadata?.full_name
        ) {
          savedProfile = await saveProfile(ownerId, {
            ...savedProfile,
            displayName: user.user_metadata.full_name
          });
        }

        if (active) {
          setProfile(savedProfile);
        }
      } catch (error) {
        console.error('Could not load encrypted profile:', error);

        if (active) {
          setProfileLoadError(
            error.message || 'Could not load your profile.'
          );
        }
      } finally {
        if (active) {
          setIsProfileLoading(false);
        }
      }
    }

    loadEncryptedProfile();

    return () => {
      active = false;
    };
  }, [ownerId, profileStorageKey, isLocalMode, user?.user_metadata?.full_name]);

  async function handleProfileSave(updatedProfile) {
    try {
      const savedProfile = await saveProfile(
        ownerId,
        updatedProfile
      );

      if (isLocalMode) {
        updateLocalAccountName(ownerId, savedProfile.displayName);
      }

      setProfile(savedProfile);
      setIsEditingProfile(false);

      return true;
    } catch (error) {
      console.error('Could not save encrypted profile:', error);

      alert(
        error.message ||
        'Could not save your profile. Please try again with another photo.'
      );

      return false;
    }
  }

  // =========================================
  // PHOTO CLEANUP
  // =========================================

  useEffect(() => {
    return () => {
      if (photoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  useEffect(() => {
    return () => {
      if (capturedPhotoPreview.startsWith('blob:')) {
        URL.revokeObjectURL(capturedPhotoPreview);
      }
    };
  }, [capturedPhotoPreview]);

  useEffect(() => {
    const photoUrls = localPhotoUrlsRef.current;

    return () => {
      photoUrls.forEach(url => URL.revokeObjectURL(url));
      photoUrls.clear();
    };
  }, []);

  function clearSelectedPhoto() {
    setSelectedPhotoFile(null);
    setSelectedPhotoRecordId(null);
    setUploadedPhoto(null);
    setPhotoPreview('');
    setUploadProgress(null);
  }

  function clearCapturedPhoto() {
    setCapturedPhoto(null);
    setCapturedPhotoPreview('');
    setPhotoActionStep('preview');
  }

  function retakeCapturedPhoto() {
    clearCapturedPhoto();
    setCameraTrigger(value => value + 1);
  }

  // =========================================
  // LOAD DATA
  // =========================================

  const loadData = useCallback(async () => {
    if (!ownerId) {
      throw new Error('Your CHERRY account is not authenticated.');
    }

    const [m, n, c] = await Promise.all([
      dataService.memories.getAll(ownerId),
      dataService.notes.getAll(ownerId),
      dataService.collections.getAll(ownerId)
    ]);

    localPhotoUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
    localPhotoUrlsRef.current.clear();

    let displayMemories = m;

    if (isLocalMode) {
      displayMemories = await Promise.all(
        m.map(async memory => {
          if (!memory.localPhotoId) {
            return memory;
          }

          try {
            const photo = await localPhotoService.get(
              ownerId,
              memory.localPhotoId
            );

            if (!photo?.blob) {
              return { ...memory, photo: '' };
            }

            const url = URL.createObjectURL(photo.blob);
            localPhotoUrlsRef.current.add(url);

            return {
              ...memory,
              photo: url
            };
          } catch (error) {
            console.error('Could not load local photo:', error);
            return { ...memory, photo: '' };
          }
        })
      );
    } else {
      try {
        const photos = await photoService.getPhotos();

        const photoById = new Map(
          photos.map(photo => [photo.id, photo])
        );

        displayMemories = await Promise.all(
          m.map(async memory => {
            if (!memory.photoId) {
              return memory;
            }

            const photo = photoById.get(memory.photoId);

            if (!photo || photo.upload_status !== 'complete') {
              return {
                ...memory,
                photo: memory.photo || ''
              };
            }

            try {
              const signedUrl = await photoService.getPhotoUrl(
                photo.storage_path
              );

              return {
                ...memory,
                photo: signedUrl,
                photoStoragePath: photo.storage_path
              };
            } catch (error) {
              console.error('Could not create photo display URL:', error);

              return {
                ...memory,
                photo: ''
              };
            }
          })
        );
      } catch (error) {
        console.error('Could not load cloud photo metadata:', error);
      }
    }

    setMemories(displayMemories);
    setNotes(n);
    setCollections(c);

    if (selectedCollection) {
      setSelectedCollection(
        c.find(item => item.id === selectedCollection.id) || null
      );
    }
  }, [ownerId, isLocalMode, selectedCollection]);

  useEffect(() => {
    if (!ownerId) return;

    let active = true;

    loadData().catch(error => {
      if (active) {
        console.error('Could not load CHERRY data:', error);
      }
    });

    return () => {
      active = false;
    };
  }, [ownerId, loadData]);

  // =========================================
  // NAVIGATION
  // =========================================

  function navigate(nextPage) {
    setPage(nextPage);
    setSearch('');
    setIsEditingProfile(false);
    setSelectedCollection(null);

    if (nextPage === 'explore') {
      setExploreView('memories');
      setIsExploreSearchOpen(false);
    }
  }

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

      if (exploreView !== 'memories') {
        setExploreView('memories');
        return;
      }
    }

    navigate('home');
  }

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

    if (page === 'letters') {
      openNew('note');
      return;
    }

    if (page === 'social') {
      setSocialAddTrigger(current => current + 1);
    }

    if (page === 'profile') {
      setIsEditingProfile(true);
    }
  }

  // =========================================
  // MEMORY / NOTE / COLLECTION EDITORS
  // =========================================

  function openNew(type) {
    clearSelectedPhoto();
    setEditingId(null);

    setForm(
      type === 'memory'
        ? { ...emptyMemory, date: getLocalDateInputValue() }
        : type === 'note'
          ? { ...emptyNote }
          : { ...emptyCollection }
    );

    setReturnPage(page);
    setEditorType(type);
  }

  function openFutureLetter() {
    const availableDate = new Date();
    availableDate.setDate(availableDate.getDate() + 1);
    const localDate = [
      availableDate.getFullYear(),
      String(availableDate.getMonth() + 1).padStart(2, '0'),
      String(availableDate.getDate()).padStart(2, '0')
    ].join('-');

    openNew('note');
    setForm({ ...emptyNote, availableAt: localDate });
  }

  function openEdit(type, item) {
    clearSelectedPhoto();
    setEditingId(item.id);
    setForm({ ...item });

    setReturnPage(page);
    setEditorType(type);
  }

  function closeEditor() {
    clearSelectedPhoto();
    setEditorType(null);
    setEditingId(null);
    setForm({});
    setPage(returnPage);
  }

  // =========================================
  // MEMORY PHOTO SELECTION
  // =========================================

  function handlePhoto(file) {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file.');
      return;
    }

    if (file.size === 0) {
      alert('This file is empty. Please choose another image.');
      return;
    }

    if (photoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(photoPreview);
    }

    const previewUrl = URL.createObjectURL(file);

    setSelectedPhotoFile(file);
    setSelectedPhotoRecordId(null);
    setUploadedPhoto(null);
    setPhotoPreview(previewUrl);
    setUploadProgress(null);
  }

  // =========================================
  // CAMERA CAPTURE
  // =========================================

  function handleCameraCapture(file) {
    if (!file) return;

    if (!file.type?.startsWith('image/')) {
      alert('Please capture an image.');
      return;
    }

    if (file.size === 0) {
      alert('This photo is empty. Please try again.');
      return;
    }

    if (capturedPhotoPreview.startsWith('blob:')) {
      URL.revokeObjectURL(capturedPhotoPreview);
    }

    setCapturedPhoto(file);
    setCapturedPhotoPreview(URL.createObjectURL(file));
    setPhotoActionStep('preview');
  }

  async function addCapturedToFavourites() {
    if (!capturedPhoto || photoActionBusy) return;

    try {
      setPhotoActionBusy(true);

      await photoLibraryService.importMany(ownerId, [capturedPhoto]);

      clearCapturedPhoto();
      setPage('explore');
      setExploreView('favorites');
      setSelectedCollection(null);

      alert('Your photo has been added to Favourites!');
    } catch (error) {
      console.error('Could not add photo to Favourites:', error);
      alert(error.message || 'Could not save this photo to Favourites.');
    } finally {
      setPhotoActionBusy(false);
    }
  }

  function createSocialPostFromCapture() {
    if (!capturedPhoto || photoActionBusy) return;

    setSocialPhotoToShare(capturedPhoto);
    setSocialAddTrigger(value => value + 1);

    clearCapturedPhoto();
    setPage('social');
    setSearch('');
    setSelectedCollection(null);
  }

  async function addCapturedToProfile() {
    if (!capturedPhoto || photoActionBusy) return;

    try {
      setPhotoActionBusy(true);

      await profilePostsService.add(ownerId, capturedPhoto);

      clearCapturedPhoto();
      setPage('profile');
      setIsEditingProfile(false);
      setProfilePostsRefreshTrigger(value => value + 1);

      alert('Photo added to your private Profile Posts!');
    } catch (error) {
      console.error('Could not save private profile post:', error);
      alert(error.message || 'Could not save this private profile photo.');
    } finally {
      setPhotoActionBusy(false);
    }
  }

  function openProfilePostComposer() {
    setPage('profile');
    setIsEditingProfile(false);
    setProfilePostFile(null);
    setProfilePostCaption('');
    setIsPostComposerOpen(true);
  }

  async function saveProfilePost() {
    if (!profilePostFile || profilePostSaving) return;

    let profilePostId = null;
    try {
      setProfilePostSaving(true);
      profilePostId = await profilePostsService.add(
        ownerId,
        profilePostFile,
        profilePostCaption
      );

      const photo = await prepareSocialPhoto(profilePostFile);
      const socialData = await loadSocialData(ownerId);
      const socialPost = {
        id: `profile-${profilePostId}`,
        author: profile.displayName || 'Your name',
        username: profile.username || 'your-collection',
        avatar: profile.photo || '',
        title: profilePostCaption.trim(),
        caption: profilePostCaption.trim(),
        photo,
        createdAt: Date.now(),
        likes: [],
        comments: [],
        repostOf: null
      };

      await saveSocialData(ownerId, {
        posts: [socialPost, ...socialData.posts]
      });

      setIsPostComposerOpen(false);
      setProfilePostFile(null);
      setProfilePostCaption('');
      setProfilePostsRefreshTrigger(value => value + 1);
    } catch (error) {
      if (profilePostId !== null) {
        try {
          await profilePostsService.delete(ownerId, profilePostId);
        } catch (rollbackError) {
          console.error('Could not roll back profile post:', rollbackError);
        }
      }
      alert(error.message || 'Could not create this profile post.');
    } finally {
      setProfilePostSaving(false);
    }
  }

  // =========================================
  // SAVE ITEM
  // =========================================

  async function saveItem() {
    if (!ownerId) {
      alert('Your CHERRY account is not authenticated.');
      return;
    }

    if (isSaving) return;

    if (editorType === 'memory' && !form.title?.trim()) {
      alert('Please enter a title for this memory.');
      return;
    }

    if (editorType === 'note' && !form.title?.trim()) {
      alert('Please enter a title for this note.');
      return;
    }

    if (editorType === 'collection' && !form.name?.trim()) {
      alert('Please enter a name for this collection.');
      return;
    }

    const service =
      editorType === 'memory'
        ? dataService.memories
        : editorType === 'note'
          ? dataService.notes
          : dataService.collections;

    setIsSaving(true);

    let newlySavedLocalPhotoId = null;
    let previousLocalPhotoId = null;

    try {
      let dataToSave;

      if (editorType === 'memory') {
        dataToSave = {
          ...form,
          latitude:
            form.latitude === '' ? null : Number(form.latitude),
          longitude:
            form.longitude === '' ? null : Number(form.longitude)
        };

        previousLocalPhotoId = form.localPhotoId || null;

        if (isLocalMode) {
          if (selectedPhotoFile) {
            newlySavedLocalPhotoId = await localPhotoService.save(
              ownerId,
              selectedPhotoFile,
              {
                capturedAt: form.date || null,
                latitude:
                  form.latitude === '' ? null : Number(form.latitude),
                longitude:
                  form.longitude === '' ? null : Number(form.longitude),
                locationName: form.location || null
              }
            );

            dataToSave.localPhotoId = newlySavedLocalPhotoId;
            dataToSave.photo = '';

            delete dataToSave.photoId;
            delete dataToSave.photoStoragePath;
          } else if (form.localPhotoId) {
            delete dataToSave.photo;
            delete dataToSave.photoId;
            delete dataToSave.photoStoragePath;
          } else {
            dataToSave.photo = '';
            delete dataToSave.photoId;
            delete dataToSave.photoStoragePath;
          }
        } else {
          if (form.photoId) {
            delete dataToSave.photo;
          }

          if (selectedPhotoFile) {
            let photoRecordId = selectedPhotoRecordId;

            if (!photoRecordId) {
              const record = await photoService.createPhotoRecord(
                selectedPhotoFile,
                {
                  capturedAt: form.date || null,
                  latitude:
                    form.latitude === '' ? null : Number(form.latitude),
                  longitude:
                    form.longitude === '' ? null : Number(form.longitude),
                  locationName: form.location || null
                }
              );

              photoRecordId = record.id;
              setSelectedPhotoRecordId(record.id);
            }

            let photoToSave = uploadedPhoto;

            const alreadyUploaded =
              photoToSave &&
              photoToSave.id === photoRecordId &&
              photoToSave.upload_status === 'complete';

            if (!alreadyUploaded) {
              photoToSave = await photoService.uploadPhoto(
                photoRecordId,
                selectedPhotoFile,
                progress => setUploadProgress(progress)
              );

              setUploadedPhoto(photoToSave);
            }

            dataToSave.photoId = photoToSave.id;
            dataToSave.photoStoragePath = photoToSave.storage_path;
            dataToSave.photo = '';
          }
        }
      } else {
        dataToSave = { ...form };

        // Preserve the note creation date and update edit date.
        if (editorType === 'note') {
          const now = new Date().toISOString();

          dataToSave.createdAt =
            editingId && form.createdAt
              ? form.createdAt
              : now;

          dataToSave.updatedAt = now;
        }
      }

      if (editingId) {
        await service.update(ownerId, editingId, dataToSave);
      } else {
        await service.add(ownerId, dataToSave);
      }

      if (
        isLocalMode &&
        previousLocalPhotoId &&
        previousLocalPhotoId !== newlySavedLocalPhotoId
      ) {
        await localPhotoService.delete(ownerId, previousLocalPhotoId);
      }

      clearSelectedPhoto();

      setEditorType(null);
      setForm({});
      setEditingId(null);
      setPage(returnPage);

      await loadData();
    } catch (error) {
      console.error('Could not save item:', error);

      if (newlySavedLocalPhotoId) {
        try {
          await localPhotoService.delete(ownerId, newlySavedLocalPhotoId);
        } catch (cleanupError) {
          console.error('Could not clean up local photo:', cleanupError);
        }
      }

      alert(
        error.message ||
        'Could not save this item. Your selected photo is still available to retry.'
      );
    } finally {
      setIsSaving(false);
    }
  }

  // =========================================
  // DELETE ITEM
  // =========================================

  async function deleteItem(type, id) {
    if (!ownerId) {
      alert('Your CHERRY account is not authenticated.');
      return;
    }

    if (!window.confirm('Delete this item?')) return;

    const service =
      type === 'memory'
        ? dataService.memories
        : type === 'note'
          ? dataService.notes
          : dataService.collections;

    try {
      let memoryToDelete = null;

      if (type === 'memory' && isLocalMode) {
        const items = await dataService.memories.getAll(ownerId);
        memoryToDelete = items.find(item => item.id === id) || null;
      }

      await service.delete(ownerId, id);

      if (isLocalMode && memoryToDelete?.localPhotoId) {
        await localPhotoService.delete(
          ownerId,
          memoryToDelete.localPhotoId
        );
      }

      if (selectedCollection?.id === id) {
        setSelectedCollection(null);
      }

      await loadData();
    } catch (error) {
      console.error('Could not delete item:', error);
      alert(error.message || 'Could not delete this item.');
    }
  }

  // =========================================
  // LOCATION
  // =========================================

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

  // =========================================
  // COLLECTION MANAGEMENT
  // =========================================

  async function toggleMemory(collection, memoryId) {
    if (!ownerId) {
      alert('Your CHERRY account is not authenticated.');
      return;
    }

    const ids = collection.memoryIds || [];

    const updated = ids.includes(memoryId)
      ? ids.filter(id => id !== memoryId)
      : [...ids, memoryId];

    try {
      await dataService.collections.update(ownerId, collection.id, {
        memoryIds: updated
      });

      const refreshed = await dataService.collections.getAll(ownerId);

      setCollections(refreshed);

      setSelectedCollection(
        refreshed.find(item => item.id === collection.id) || null
      );
    } catch (error) {
      console.error('Could not update collection:', error);
      alert(error.message || 'Could not update this collection.');
    }
  }

  // =========================================
  // SEARCH FILTERS
  // =========================================

  const filteredMemories = memories.filter(item =>
    `${item.title || ''} ${item.description || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const memoryTimeline = filteredMemories.reduce((groups, memory) => {
    const rawDate = memory.date || memory.createdAt;
    const date = rawDate ? new Date(rawDate) : null;
    const year = date && !Number.isNaN(date.getTime())
      ? String(date.getFullYear())
      : 'Undated';

    (groups[year] ||= []).push(memory);
    return groups;
  }, {});

  const timelineYears = Object.entries(memoryTimeline).sort(([yearA], [yearB]) => {
    if (yearA === 'Undated') return 1;
    if (yearB === 'Undated') return -1;
    return Number(yearB) - Number(yearA);
  });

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
  const selectedCollectionSummary = selectedCollection
    ? getChapterSummary(selectedCollection, memories)
    : null;

  // =========================================
  // PAGE TITLE
  // =========================================

  const pageTitle =
    page === 'settings'
      ? 'Settings'
      : page === 'notes'
        ? 'Notes'
      : page === 'letters'
        ? 'Future Letters'
      : page === 'profile' && isEditingProfile
        ? 'Edit Profile'
        : page === 'explore'
          ? 'Explore'
                : navigation.find(item => item.id === page)?.label || 'Home';

  // =========================================
  // AUTHENTICATION CHECK
  // =========================================

  if (!ownerId) {
    return (
      <main className="cherry-welcome-screen">
        <section className="welcome-card">
          <h1>CHERRY</h1>

          <p className="auth-error">
            Your account session is unavailable. Please sign in again.
          </p>

          <button className="primary-button" onClick={onLogout}>
            Return to login
          </button>
        </section>
      </main>
    );
  }

  // =========================================
  // PROFILE LOADING CHECK
  // =========================================

  if (isProfileLoading) {
    return (
      <main className="cherry-welcome-screen">
        <section className="welcome-card">
          <h1>CHERRY</h1>
          <p>Unlocking your private space...</p>
        </section>
      </main>
    );
  }

  if (profileLoadError) {
    return (
      <main className="cherry-welcome-screen">
        <section className="welcome-card">
          <h1>CHERRY</h1>

          <p className="auth-error">
            {profileLoadError}
          </p>

          <button
            className="primary-button"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </section>
      </main>
    );
  }

  // =========================================
  // MAIN APPLICATION
  // =========================================

  return (
    <div className="app-shell theme-light">

      {editorType ? (
        <main className="main-area">
          <section className="content">
            <ItemEditor
              type={editorType}
              form={{
                ...form,
                photo: photoPreview || form.photo || ''
              }}
              setForm={setForm}
              editing={Boolean(editingId)}
              onSave={saveItem}
              onCancel={closeEditor}
              onPhoto={handlePhoto}
              onCurrentLocation={useCurrentLocation}
              isSaving={isSaving}
              uploadProgress={uploadProgress}
            />
          </section>
        </main>
      ) : (
        <>
          {/* SIDEBAR */}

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
                <Fragment key={id}>
                  <button
                    className={
                      page === id ? 'nav-item active' : 'nav-item'
                    }
                    onClick={() => navigate(id)}
                  >
                    <Icon size={19} strokeWidth={1.8} />
                    {label}
                  </button>
                  {id === 'explore' && (
                    <button
                      type="button"
                      className="nav-create-button"
                      onClick={openProfilePostComposer}
                      aria-label="Create a profile post"
                      title="Create a profile post"
                    >
                      <Plus size={23} strokeWidth={1.8} />
                    </button>
                  )}
                </Fragment>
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

              <div className="sidebar-account-actions">
                <button
                  className="nav-item"
                  onClick={onLock}
                  title="Lock CHERRY"
                >
                  <Lock size={18} />
                  Lock CHERRY
                </button>

                <button
                  className="nav-item"
                  onClick={onLogout}
                  title="Fully log out"
                >
                  <LogOut size={18} />
                  Full Logout
                </button>
              </div>
            </div>
          </aside>

          {/* MAIN CONTENT */}

          <main className="main-area">
            <section className="content">

              {/* PAGE HEADER */}

              <header
                className={`page-header ${
                  page === 'home' ? 'cherry-home-page-header' : ''
                } ${
                  page === 'explore'
                    ? 'cherry-explore-page-header'
                    : ''
                } ${page === 'profile' ? 'cherry-profile-page-header' : ''} ${page === 'social' ? 'cherry-friends-page-header' : ''}`}
              >
                <div className="page-header-left">
                  {['home', 'notes', 'friends', 'social', 'profile'].includes(page) ||
                  page === 'explore' ? (
                    <span className="home-header-spacer" />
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
                  {page === 'home' ? (
                    <CherryMark />
                  ) : (
                    <h1>{pageTitle}</h1>
                  )}
                </div>

                <div className="page-header-right">
                  {page === 'home' ? (
                    <>
                      <button
                        className="page-header-button primary"
                        onClick={() => openNew('memory')}
                        aria-label="Add a memory"
                        title="Add a memory"
                      >
                        <Plus size={20} />
                      </button>
                      <button
                        className="page-header-button"
                        onClick={() => navigate('profile')}
                        aria-label="Open Profile"
                        title="Profile"
                      >
                        <UserRound size={20} />
                      </button>
                    </>
                  ) : page === 'social' ? (
                    <button
                      className="page-header-button"
                      onClick={() => setSocialSearchTrigger(value => value + 1)}
                      aria-label="Search friends"
                      title="Search friends"
                    >
                      <Search size={20} />
                    </button>
                  ) : page === 'explore' && exploreView === 'memories' ? (
                    <div className="explore-header-actions">
                      <button
                        className="page-header-button primary"
                        onClick={() => openNew('memory')}
                        aria-label="Add a memory"
                        title="Add a memory"
                      >
                        <Plus size={20} />
                      </button>
                      <button
                        className={`page-header-button explore-assistant-toggle ${isMemoryAssistantOpen ? 'active' : ''}`}
                        onClick={() => setIsMemoryAssistantOpen(open => !open)}
                        aria-label={isMemoryAssistantOpen ? 'Close Memory Discovery' : 'Open Memory Discovery'}
                        title="Memory Discovery"
                      >
                        <Sparkles size={18} />
                      </button>
                      <button
                        className="page-header-button explore-search-toggle"
                        onClick={() => {
                          if (isExploreSearchOpen) setSearch('');
                          setIsExploreSearchOpen(!isExploreSearchOpen);
                        }}
                        aria-label={isExploreSearchOpen ? 'Close memory search' : 'Search memories'}
                        title="Search memories"
                      >
                        {isExploreSearchOpen ? <X size={20} /> : <Search size={20} />}
                      </button>
                    </div>
                  ) : page === 'notes' || page === 'letters' ? (
                    <button
                      className="page-header-button primary"
                      onClick={handleHeaderAdd}
                      aria-label={page === 'letters' ? 'Write a future letter' : 'Create a note'}
                      title={page === 'letters' ? 'Write a future letter' : 'New note'}
                    >
                      <Plus size={20} />
                    </button>
                  ) : page === 'profile' ? (
                    <button
                      className="page-header-button"
                      onClick={() => navigate('settings')}
                      aria-label="Open settings"
                      title="Settings"
                    >
                      <SettingsIcon size={19} />
                    </button>
                  ) : null}
                </div>
              </header>

              {/* HOME */}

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
                  onAddNote={() => openNew('note')}
                  onAddFutureLetter={openFutureLetter}
                  onViewFutureLetters={() => navigate('letters')}
                  onTakePhoto={handleCameraCapture}
                  onNavigate={navigate}
                  onOpenMemory={item => openEdit('memory', item)}
                  onEditMemory={item => openEdit('memory', item)}
                  onDeleteMemory={id => deleteItem('memory', id)}
                  cameraTrigger={cameraTrigger}
                />
              )}

              {/* EXPLORE */}

              {page === 'explore' && (
                <div className="cherry-explore-page">
                  <nav className="explore-tabs" aria-label="Explore views">
                    {[
                      ['memories', 'Timeline'],
                      ['maps', 'Map'],
                      ['collections', 'Collections'],
                      ['favorites', 'Favourites']
                    ].map(([view, label]) => (
                      <button
                        key={view}
                        type="button"
                        className={exploreView === view ? 'active' : ''}
                        aria-current={exploreView === view ? 'page' : undefined}
                        onClick={() => {
                          setExploreView(view);
                          setSelectedCollection(null);
                          if (view === 'memories') setSearch('');
                          setIsExploreSearchOpen(false);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </nav>

                  {exploreView === 'maps' && (
                    <div className="feature-panel">
                      <h2 className="map-page-title">
                        Memory Map
                      </h2>

                      <MemoryMap
                        memories={memories}
                        ownerId={ownerId}
                      />
                    </div>
                  )}

                  {exploreView === 'favorites' && (
                    <PhotoLibrary
                      ownerId={ownerId}
                      onBack={goBack}
                    />
                  )}

                  {exploreView === 'memories' && (
                    <>
                      {isMemoryAssistantOpen && (
                        <MemoryAssistant
                          memories={memories}
                          collections={collections}
                          onOpenMemory={memory => openEdit('memory', memory)}
                        />
                      )}
                      {isExploreSearchOpen && (
                        <div className="toolbar explore-search-toolbar">
                          <div className="search-box">
                            <Search size={18} />
                            <input
                              ref={exploreSearchRef}
                              value={search}
                              onChange={event => setSearch(event.target.value)}
                              placeholder="Search memories..."
                            />
                            {search && (
                              <button onClick={() => setSearch('')} aria-label="Clear search">
                                <X size={16} />
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {timelineYears.length ? (
                        <div className="explore-timeline">
                          {timelineYears.map(([year, yearMemories]) => (
                            <section className="explore-year-section" key={year}>
                              <div className="explore-year-heading">
                                <h2>{year}</h2>
                                <span>
                                  {yearMemories.length} {yearMemories.length === 1 ? 'Memory' : 'Memories'}
                                  <ChevronRight size={14} />
                                </span>
                              </div>
                              <div className="memory-grid">
                                {yearMemories.map(item => (
                                  <button
                                    type="button"
                                    className="explore-memory-thumb"
                                    key={item.id}
                                    onClick={() => openEdit('memory', item)}
                                    aria-label={`Open ${item.title || 'memory'}`}
                                  >
                                    {item.photo ? (
                                      <img src={item.photo} alt={item.title || 'Memory'} loading="lazy" />
                                    ) : (
                                      <span><ImagePlus size={19} /></span>
                                    )}
                                  </button>
                                ))}
                              </div>
                            </section>
                          ))}
                        </div>
                      ) : (
                        <EmptyState
                          title="Your memories start here"
                          text="Save a special moment from your Home page."
                          action={() => openNew('memory')}
                        />
                      )}
                    </>
                  )}

                  {exploreView === 'collections' && (
                    <>
                      {!selectedCollection && (
                        <div className="section-title-row">
                          <div>
                            <h2>Life Chapters</h2>

                            <p>
                              The people, places and seasons that shaped your story.
                            </p>
                          </div>

                          <button
                            className="primary-button"
                            onClick={() => openNew('collection')}
                          >
                            <Plus size={17} />
                            New chapter
                          </button>
                        </div>
                      )}

                      {selectedCollection && (
                        <section className="collection-detail-hero">
                          <div className="collection-detail-cover">
                            {selectedCollectionSummary.coverPhoto
                              ? <img src={selectedCollectionSummary.coverPhoto} alt="" />
                              : <Heart size={30} />}
                          </div>
                          <div className="collection-detail-copy">
                            <span className="collection-detail-eyebrow">LIFE CHAPTER</span>
                            <h2>{selectedCollection.name}</h2>
                            <p>{selectedCollection.description || 'A chapter of your story.'}</p>
                            <div className="collection-detail-meta">
                              <span>{selectedCollectionSummary.years}</span>
                              <span>{selectedCollectionSummary.count} memories</span>
                            </div>
                          </div>
                          <button
                            className="collection-detail-back"
                            onClick={() => setSelectedCollection(null)}
                          >
                            <ArrowLeft size={15} />
                            All chapters
                          </button>
                        </section>
                      )}

                      {!selectedCollection ? (
                        filteredCollections.length ? (
                          <div className="collection-grid">
                            {filteredCollections.map(item => {
                              const summary = getChapterSummary(item, memories);

                              return (
                                  <article
                                    className="collection-card life-chapter-card"
                                    key={item.id}
                                  >
                                    <div className="collection-art">
                                      {summary.coverPhoto ? (
                                        <img src={summary.coverPhoto} alt="" />
                                      ) : (
                                        <Heart size={28} />
                                      )}
                                    </div>

                                    <div className="collection-info">
                                      <h3>{item.name}</h3>
                                      <p>{item.description || 'A chapter of your story.'}</p>
                                      <span>{summary.years} · {summary.count} Memories</span>
                                    </div>

                                    <button
                                      className="collection-open"
                                      onClick={() => setSelectedCollection(item)}
                                    >
                                      Open chapter
                                      <ChevronRight size={16} />
                                    </button>

                                    <div className="collection-actions">
                                      <button
                                        onClick={() => openEdit('collection', item)}
                                        aria-label="Edit chapter"
                                      >
                                        <Pencil size={16} />
                                      </button>
                                      <button
                                        onClick={() => deleteItem('collection', item.id)}
                                        aria-label="Delete chapter"
                                      >
                                        <Trash2 size={16} />
                                      </button>
                                    </div>
                                  </article>
                              );
                            })}
                          </div>
                        ) : (
                          <EmptyState
                            title="Your chapters start here"
                            text="Create a chapter and gather the memories that belong together."
                            action={() => openNew('collection')}
                          />
                        )
                      ) : (
                        <div className="collection-detail">
                          <div className="collection-detail-section-heading">
                            <div>
                              <span>THE MOMENTS</span>
                              <h3>Memories in this chapter</h3>
                            </div>
                            <span className="collection-detail-count">
                              {(selectedCollection.memoryIds || []).length}
                            </span>
                          </div>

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
                                  onEdit={() => openEdit('memory', item)}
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

                          <div className="collection-detail-section-heading collection-picker-heading">
                            <div>
                              <span>GROW THIS CHAPTER</span>
                              <h3>Add memories</h3>
                            </div>
                          </div>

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
                                    toggleMemory(selectedCollection, item.id)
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
                </div>
              )}

              {/* NOTES */}

              {page === 'notes' && (
                <Notes
                  notes={notes}
                  filteredNotes={filteredNotes}
                  search={search}
                  setSearch={setSearch}
                  onAddNote={() => openNew('note')}
                  onEditNote={item => openEdit('note', item)}
                  onDeleteNote={id => deleteItem('note', id)}
                />
              )}

              {page === 'letters' && (
                <FutureLetters
                  notes={notes}
                  onAdd={openFutureLetter}
                  onEdit={item => openEdit('note', item)}
                />
              )}


              {/* FRIENDS */}

              {page === 'social' && (
                <SocialFeed
                  profile={profile}
                  ownerId={ownerId}
                  addTrigger={socialAddTrigger}
                  searchTrigger={socialSearchTrigger}
                  initialPhoto={socialPhotoToShare}
                />
              )}


              {/* PROFILE */}

              {page === 'profile' && (
                <div className="profile-page">
                  {isEditingProfile ? (
                    <ProfileEdit
                      profile={profile}
                      onCancel={() => setIsEditingProfile(false)}
                      onSave={handleProfileSave}
                    />
                  ) : (
                    <>
                      <section className="profile-preview-card cherry-profile-display">
                        <div className="profile-large-avatar">
                          {profile.photo ? (
                            <img src={profile.photo} alt="Profile" />
                          ) : (
                            <span>
                              {(profile.displayName || 'C')
                                .trim()
                                .charAt(0)
                                .toUpperCase()}
                            </span>
                          )}
                        </div>

                        <div className="cherry-profile-identity-copy">
                          <h2>{profile.displayName || 'Your name'}</h2>
                          <p>
                            {profile.username
                              ? `@${profile.username.replace(/^@/, '')}`
                              : '@yourusername'}
                          </p>
                        </div>

                        <button
                          type="button"
                          className="cherry-profile-settings-button"
                          onClick={() => navigate('settings')}
                          aria-label="Open settings"
                        >
                          <SettingsIcon size={19} />
                        </button>
                      </section>

                      <section className="cherry-profile-summary" aria-label="Profile activity">
                        <div><strong>{memories.length}</strong><span>Memories</span></div>
                        <div><strong>{notes.length}</strong><span>Notes</span></div>
                        <div><strong>{collections.length}</strong><span>Collections</span></div>
                        <div><strong>{profilePostCount}</strong><span>Posts</span></div>
                      </section>

                      <button
                        className="primary-button cherry-profile-edit-button"
                        onClick={() => setIsEditingProfile(true)}
                      >
                        <Pencil size={15} />
                        Edit Profile
                      </button>

                      <ProfilePosts
                        ownerId={ownerId}
                        profile={profile}
                        refreshTrigger={profilePostsRefreshTrigger}
                        onCountChange={setProfilePostCount}
                      />
                    </>
                  )}
                </div>
              )}

              {/* SETTINGS */}

              {page === 'settings' && (
                <Settings
                  ownerId={ownerId}
                  profile={profile}
                  onProfileChange={handleProfileSave}
                  onEditProfile={() => {
                    setPage('profile');
                    setIsEditingProfile(true);
                  }}
                  memories={memories}
                  notes={notes}
                  collections={collections}
                  onAppearanceChange={setTheme}
                  onLogout={onLogout}
                  onLock={onLock}
                />
              )}

            </section>
          </main>
        </>
      )}

      {/* CAMERA PHOTO WORKFLOW */}

      {isPostComposerOpen && (
        <div className="cherry-post-composer-backdrop" onMouseDown={event => {
          if (event.target === event.currentTarget && !profilePostSaving) setIsPostComposerOpen(false);
        }}>
          <section className="cherry-post-composer" role="dialog" aria-modal="true" aria-labelledby="profile-post-title">
            <button type="button" className="cherry-post-composer-close" onClick={() => setIsPostComposerOpen(false)} aria-label="Close post composer"><X size={20} /></button>
            <span className="cherry-post-composer-eyebrow">YOUR PERSONAL SPACE</span>
            <h2 id="profile-post-title">Create a post</h2>
            <p>Share one moment on your profile and in Friends.</p>
            <label className="cherry-post-photo-picker">
              {profilePostFile ? <img src={profilePostPreview} alt="Selected post" /> : <><ImagePlus size={25} /><span>Add a photo</span></>}
              <input type="file" accept="image/*" onChange={event => setProfilePostFile(event.target.files?.[0] || null)} />
            </label>
            <label className="cherry-post-caption-label" htmlFor="profile-post-caption">Caption</label>
            <textarea id="profile-post-caption" value={profilePostCaption} onChange={event => setProfilePostCaption(event.target.value)} placeholder="Write a little about this moment…" rows={3} />
            <button type="button" className="primary-button cherry-post-publish" disabled={!profilePostFile || profilePostSaving} onClick={saveProfilePost}>{profilePostSaving ? 'Saving…' : 'Create post'}</button>
          </section>
        </div>
      )}

      {capturedPhoto && (
        <PhotoActionScreen
          preview={capturedPhotoPreview}
          busy={photoActionBusy}
          step={photoActionStep}
          onContinue={() => setPhotoActionStep('destinations')}
          onBack={() => setPhotoActionStep('preview')}
          onRetake={retakeCapturedPhoto}
          onClose={clearCapturedPhoto}
          onFavourite={addCapturedToFavourites}
          onSocial={createSocialPostFromCapture}
          onProfile={addCapturedToProfile}
        />
      )}
    </div>
  );
}

// =========================================
// PHOTO PREVIEW AND DESTINATION PAGES
// =========================================

function PhotoActionScreen({
  preview,
  busy,
  step,
  onContinue,
  onBack,
  onRetake,
  onClose,
  onFavourite,
  onSocial,
  onProfile
}) {
  const pageStyle = {
    position: 'fixed',
    inset: 0,
    zIndex: 10000,
    background: '#fffaf8',
    overflowY: 'auto',
    padding: '24px 18px 40px',
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'flex-start'
  };

  const panelStyle = {
    width: '100%',
    maxWidth: 650,
    margin: '20px auto',
    color: '#542c3c'
  };

  const buttonStyle = {
    width: '100%',
    minHeight: 82,
    display: 'flex',
    alignItems: 'center',
    gap: 18,
    padding: '18px 20px',
    marginBottom: 14,
    border: '1px solid #ead5dc',
    borderRadius: 18,
    background: '#fff',
    color: '#542c3c',
    textAlign: 'left',
    cursor: 'pointer',
    fontSize: 16
  };

  return (
    <main style={pageStyle}>
      <section style={panelStyle}>
        <button
          type="button"
          onClick={step === 'destinations' ? onBack : onClose}
          disabled={busy}
          style={{
            border: 0,
            background: '#f5e9ed',
            color: '#743c51',
            borderRadius: 12,
            padding: '12px 17px',
            cursor: 'pointer',
            marginBottom: 28,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8
          }}
        >
          <ArrowLeft size={17} />
          Back
        </button>

        {step === 'preview' ? (
          <>
            <span style={{ color: '#a65b70', fontSize: 12, letterSpacing: 2 }}>
              YOUR LITTLE MOMENT · 01
            </span>

            <h1 style={{ fontSize: 30, margin: '9px 0' }}>
              Your photo is ready
            </h1>

            <p style={{ color: '#816b75', marginBottom: 24 }}>
              Take a look at your captured moment.
            </p>

            {preview && (
              <img
                src={preview}
                alt="Captured photo"
                style={{
                  width: '100%',
                  maxHeight: '65vh',
                  objectFit: 'contain',
                  background: '#241d20',
                  borderRadius: 20,
                  display: 'block'
                }}
              />
            )}

            <button
              type="button"
              onClick={onRetake}
              disabled={busy}
              style={{
                ...buttonStyle,
                justifyContent: 'center',
                marginTop: 22,
                background: '#f7edf0'
              }}
            >
              <RotateCcw size={20} />
              Retake Photo
            </button>

            <button
              type="button"
              onClick={onContinue}
              disabled={busy}
              style={{
                ...buttonStyle,
                justifyContent: 'center',
                background: '#87374f',
                color: '#fff',
                border: 0
              }}
            >
              Continue
              <ChevronRight size={20} />
            </button>
          </>
        ) : (
          <>
            <span style={{ color: '#a65b70', fontSize: 12, letterSpacing: 2 }}>
              YOUR LITTLE MOMENT · 02
            </span>

            <h1 style={{ fontSize: 30, margin: '9px 0' }}>
              Where should it go?
            </h1>

            <p style={{ color: '#816b75', marginBottom: 26 }}>
              Choose a place for your photograph.
            </p>

            <button
              type="button"
              style={buttonStyle}
              onClick={onFavourite}
              disabled={busy}
            >
              <Heart size={27} />
              <span style={{ flex: 1 }}>
                <strong>Add to Favourites</strong>
                <br />
                <small>Keep it in your photo library.</small>
              </span>
              <ChevronRight size={20} />
            </button>

            <button
              type="button"
              style={buttonStyle}
              onClick={onSocial}
              disabled={busy}
            >
              <Share2 size={27} />
              <span style={{ flex: 1 }}>
                <strong>Create a Social Post</strong>
                <br />
                <small>Share it in your Friends feed.</small>
              </span>
              <ChevronRight size={20} />
            </button>

            <button
              type="button"
              style={buttonStyle}
              onClick={onProfile}
              disabled={busy}
            >
              <Images size={27} />
              <span style={{ flex: 1 }}>
                <strong>Add to Profile Posts</strong>
                <br />
                <small>Keep it on your private profile.</small>
              </span>
              <ChevronRight size={20} />
            </button>

            {busy && (
              <p style={{ textAlign: 'center', marginTop: 20 }}>
                Saving your photo...
              </p>
            )}
          </>
        )}
      </section>
    </main>
  );
}

// =========================================
// MEMORY CARD
// =========================================

function MemoryCard({ item, onEdit, onDelete, footer }) {
  return (
    <article className={`memory-card ${footer ? 'collection-memory-card' : ''}`}>
      <div
        className="memory-image memory-image-open"
        role="button"
        tabIndex={0}
        aria-label={`Edit ${item.title || 'memory details'}`}
        onClick={onEdit}
        onKeyDown={event => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onEdit();
          }
        }}
      >
        {item.photo ? (
          <img src={item.photo} alt={item.title} />
        ) : (
          <div className="image-placeholder">
            <ImagePlus size={32} />
          </div>
        )}

        <div className="memory-actions">
          <button onClick={event => { event.stopPropagation(); onEdit(); }} aria-label="Edit memory">
            <Pencil size={16} />
          </button>

          <button onClick={event => { event.stopPropagation(); onDelete(); }} aria-label="Delete memory">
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

// =========================================
// EMPTY STATE
// =========================================

function EmptyState({ title, text, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Sparkles size={27} />
      </div>

      <h2>{title}</h2>
      <p>{text}</p>

      <button className="primary-button" onClick={action}>
        <Plus size={17} />
        Get started
      </button>
    </div>
  );
}
