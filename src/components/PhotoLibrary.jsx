
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ImagePlus,
  Plus,
  Trash2,
  MapPin,
  CalendarDays,
  Clock3,
  LoaderCircle,
  ArrowLeft,
  ChevronRight,
  Check,
  Image,
  X,
  ChevronLeft,
  Maximize2
} from 'lucide-react';

import { db } from '../database/db';
import { photoLibraryService } from '../services/photoLibraryService';
import { Capacitor } from '@capacitor/core';
import { Camera } from '@capacitor/camera';

export default function PhotoLibrary({ ownerId, onRegisterAddHandler }) {
  const [photos, setPhotos] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  const [selectedYear, setSelectedYear] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [selectedPhotoId, setSelectedPhotoId] = useState(null);

  const [monthCovers, setMonthCovers] = useState({});
  const [coverPickerMonth, setCoverPickerMonth] = useState(null);
  const [isSavingCover, setIsSavingCover] = useState(false);

  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [isSavingDetails, setIsSavingDetails] = useState(false);
  const [editCaption, setEditCaption] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editCapturedAt, setEditCapturedAt] = useState('');

  const inputRef = useRef(null);
  const objectUrlsRef = useRef(new Set());
  const openImportPickerRef = useRef(null);

  const clearObjectUrls = useCallback(() => {
    objectUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
    objectUrlsRef.current.clear();
  }, []);

  const loadPhotos = useCallback(async () => {
    if (!ownerId) {
      setPhotos([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError('');
    clearObjectUrls();

    try {
      const records = await photoLibraryService.getAll(ownerId);

      const displayPhotos = records.map(photo => {
        const previewUrl = URL.createObjectURL(photo.blob);
        objectUrlsRef.current.add(previewUrl);

        return { ...photo, previewUrl };
      });

      displayPhotos.sort(
        (a, b) => new Date(b.capturedAt) - new Date(a.capturedAt)
      );

      setPhotos(displayPhotos);
    } catch (loadError) {
      console.error('Could not load photo library:', loadError);
      setError('Could not load your photo library.');
    } finally {
      setIsLoading(false);
    }
  }, [ownerId, clearObjectUrls]);

  const loadMonthCovers = useCallback(async () => {
    if (!ownerId) return;

    try {
      const records = await db.appMeta
        .where('key')
        .startsWith(`photoLibraryMonthCover:${ownerId}:`)
        .toArray();

      const covers = {};

      records.forEach(record => {
        if (record.value) {
          covers[
            record.key.replace(
              `photoLibraryMonthCover:${ownerId}:`,
              ''
            )
          ] = record.value;
        }
      });

      setMonthCovers(covers);
    } catch (coverError) {
      console.error('Could not load month covers:', coverError);
    }
  }, [ownerId]);

  useEffect(() => {
    loadPhotos();
    loadMonthCovers();

    return () => {
      clearObjectUrls();
    };
  }, [loadPhotos, loadMonthCovers, clearObjectUrls]);

  const groupedPhotos = useMemo(() => {
    return photos.reduce((groups, photo) => {
      const date = new Date(photo.capturedAt);
      const year = Number(photo.year || date.getFullYear());
      const month = Number(photo.month || date.getMonth() + 1);
      const key = `${year}-${String(month).padStart(2, '0')}`;

      if (!groups[key]) {
        groups[key] = {
          key,
          year,
          month,
          name: new Date(year, month - 1, 1).toLocaleDateString(
            undefined,
            { month: 'long' }
          ),
          photos: []
        };
      }

      groups[key].photos.push(photo);
      return groups;
    }, {});
  }, [photos]);

  const months = useMemo(() => {
    return Object.values(groupedPhotos).sort(
      (a, b) => b.year - a.year || b.month - a.month
    );
  }, [groupedPhotos]);

  const years = useMemo(() => {
    return [...new Set(months.map(month => month.year))].sort(
      (a, b) => b - a
    );
  }, [months]);

  const selectedYearMonths = useMemo(
    () => months.filter(month => month.year === selectedYear),
    [months, selectedYear]
  );

  const selectedAlbum = months.find(
    month => month.key === selectedMonth
  );

  const selectedPhotoIndex = selectedAlbum
    ? selectedAlbum.photos.findIndex(
        photo => photo.id === selectedPhotoId
      )
    : -1;

  const selectedPhoto =
    selectedPhotoIndex >= 0
      ? selectedAlbum.photos[selectedPhotoIndex]
      : null;

  useEffect(() => {
    if (!selectedPhoto || !selectedAlbum) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        if (isEditingDetails) {
          setIsEditingDetails(false);
        } else {
          setSelectedPhotoId(null);
        }
      }

      if (isEditingDetails) return;

      if (event.key === 'ArrowRight') {
        setSelectedPhotoId(current => {
          const index = selectedAlbum.photos.findIndex(
            photo => photo.id === current
          );

          if (index < 0) return current;

          return selectedAlbum.photos[
            (index + 1) % selectedAlbum.photos.length
          ].id;
        });
      }

      if (event.key === 'ArrowLeft') {
        setSelectedPhotoId(current => {
          const index = selectedAlbum.photos.findIndex(
            photo => photo.id === current
          );

          if (index < 0) return current;

          return selectedAlbum.photos[
            (index - 1 + selectedAlbum.photos.length) %
              selectedAlbum.photos.length
          ].id;
        });
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPhoto, selectedAlbum, isEditingDetails]);

  async function importSelectedFiles(files) {
    if (!files.length || isImporting) return;

    setIsImporting(true);
    setSummary(null);
    setError('');

    try {
      const result = await photoLibraryService.importMany(ownerId, files);

      setSummary(result);
      setSelectedYear(null);
      setSelectedMonth(null);
      setSelectedPhotoId(null);

      await loadPhotos();
    } catch (importError) {
      console.error('Photo import failed:', importError);
      setError(importError.message || 'Could not import photos.');
    } finally {
      setIsImporting(false);
    }
  }

  async function handleImport(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';

    await importSelectedFiles(files);
  }

  async function openImportPicker() {
    if (isImporting) return;

    if (!Capacitor.isNativePlatform()) {
      inputRef.current?.click();
      return;
    }

    setError('');
    setSummary(null);

    try {
      const result = await Camera.pickImages({
        quality: 100,
        limit: 0
      });

      const selectedPhotos = result.photos || [];

      if (!selectedPhotos.length) return;

      const files = await Promise.all(
        selectedPhotos.map(async (photo, index) => {
          if (!photo.webPath) {
            throw new Error('Could not access a selected photo.');
          }

          const response = await fetch(photo.webPath);

          if (!response.ok) {
            throw new Error('Could not read a selected photo.');
          }

          const blob = await response.blob();
          const extension = photo.format || 'jpeg';

          const filename =
            photo.path?.split('/').pop() ||
            `cherry-photo-${Date.now()}-${index}.${extension}`;

          return new File([blob], filename, {
            type: blob.type || `image/${extension}`,
            lastModified: Date.now()
          });
        })
      );

      await importSelectedFiles(files);
    } catch (pickerError) {
      const message = pickerError.message || '';

      if (
        message.toLowerCase().includes('cancel') ||
        message.toLowerCase().includes('cancelled')
      ) {
        return;
      }

      console.error('Native photo selection failed:', pickerError);
      setError(message || 'Could not open the photo library.');
    }
  }

  // Keep a current reference so the App header can trigger the photo picker.
  openImportPickerRef.current = openImportPicker;

  useEffect(() => {
    if (!onRegisterAddHandler) return undefined;

    onRegisterAddHandler(
      () => () => openImportPickerRef.current?.()
    );

    return () => {
      onRegisterAddHandler(null);
    };
  }, [onRegisterAddHandler]);

  async function handleDelete(photo) {
    const confirmed = window.confirm(
      'Remove this photo from CHERRY? The original photo on your device will not be deleted.'
    );

    if (!confirmed) return;

    try {
      const deleted = await photoLibraryService.delete(ownerId, photo.id);

      if (deleted) {
        setSelectedPhotoId(null);
        setIsEditingDetails(false);
        await loadPhotos();
      }
    } catch (deleteError) {
      console.error('Could not delete photo:', deleteError);
      setError('Could not remove this photo.');
    }
  }

  async function handleChooseCover(monthKey, photo) {
    if (!ownerId || !photo?.id) return;

    setIsSavingCover(true);
    setError('');

    try {
      const key = `photoLibraryMonthCover:${ownerId}:${monthKey}`;

      await db.appMeta.put({ key, value: photo.id });

      setMonthCovers(previous => ({
        ...previous,
        [monthKey]: photo.id
      }));

      setCoverPickerMonth(null);
    } catch (coverError) {
      console.error('Could not save month cover:', coverError);
      setError('Could not save this month cover. Please try again.');
    } finally {
      setIsSavingCover(false);
    }
  }

  function getMonthCover(album) {
    const chosenPhotoId = monthCovers[album.key];

    return (
      album.photos.find(photo => photo.id === chosenPhotoId) ||
      album.photos[0]
    );
  }

  function formatPhotoDate(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return 'Date unavailable';

    return date.toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  function formatPhotoTime(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return 'Time unavailable';

    return date.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit'
    });
  }

  function getPhotoLocation(photo) {
    if (photo.locationName) return photo.locationName;

    if (
      photo.latitude !== null &&
      photo.latitude !== undefined &&
      photo.longitude !== null &&
      photo.longitude !== undefined &&
      Number.isFinite(Number(photo.latitude)) &&
      Number.isFinite(Number(photo.longitude))
    ) {
      return `${Number(photo.latitude).toFixed(5)}, ${Number(
        photo.longitude
      ).toFixed(5)}`;
    }

    return 'Location unavailable';
  }

  function toLocalDateTimeInput(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '';

    const localDate = new Date(
      date.getTime() - date.getTimezoneOffset() * 60000
    );

    return localDate.toISOString().slice(0, 16);
  }

  function openPhoto(photo) {
    setSelectedPhotoId(photo.id);
    setIsEditingDetails(false);
    setEditCaption(photo.caption || '');
    setEditLocation(photo.locationName || '');
    setEditCapturedAt(toLocalDateTimeInput(photo.capturedAt));
    setError('');
  }

  function startEditingDetails() {
    if (!selectedPhoto) return;

    setEditCaption(selectedPhoto.caption || '');
    setEditLocation(selectedPhoto.locationName || '');
    setEditCapturedAt(toLocalDateTimeInput(selectedPhoto.capturedAt));
    setIsEditingDetails(true);
    setError('');
  }

  async function handleSaveDetails(event) {
    event.preventDefault();

    if (!selectedPhoto || isSavingDetails) return;

    if (
      !editCapturedAt ||
      Number.isNaN(new Date(editCapturedAt).getTime())
    ) {
      setError('Please enter a valid date and time.');
      return;
    }

    setIsSavingDetails(true);
    setError('');

    try {
      const correctedDate = new Date(editCapturedAt);

      await photoLibraryService.updateDetails(
        ownerId,
        selectedPhoto.id,
        {
          caption: editCaption,
          locationName: editLocation,
          capturedAt: correctedDate.toISOString()
        }
      );

      const newYear = correctedDate.getFullYear();
      const newMonth = correctedDate.getMonth() + 1;
      const newMonthKey =
        `${newYear}-${String(newMonth).padStart(2, '0')}`;

      setSelectedYear(newYear);
      setSelectedMonth(newMonthKey);
      setIsEditingDetails(false);

      await loadPhotos();
    } catch (saveError) {
      console.error('Could not update photo details:', saveError);
      setError(saveError.message || 'Could not save photo details.');
    } finally {
      setIsSavingDetails(false);
    }
  }

  function showNextPhoto() {
    if (!selectedAlbum || selectedAlbum.photos.length < 2) return;

    const nextIndex =
      (selectedPhotoIndex + 1) % selectedAlbum.photos.length;

    setSelectedPhotoId(selectedAlbum.photos[nextIndex].id);
    setIsEditingDetails(false);
  }

  function showPreviousPhoto() {
    if (!selectedAlbum || selectedAlbum.photos.length < 2) return;

    const previousIndex =
      (selectedPhotoIndex - 1 + selectedAlbum.photos.length) %
      selectedAlbum.photos.length;

    setSelectedPhotoId(selectedAlbum.photos[previousIndex].id);
    setIsEditingDetails(false);
  }

  function goBackToYears() {
    setSelectedYear(null);
    setSelectedMonth(null);
    setCoverPickerMonth(null);
  }

  function goBackToMonths() {
    setSelectedMonth(null);
    setCoverPickerMonth(null);
  }

  function renderPhotoCard(photo) {
    return (
      <article className="photo-library-card" key={photo.id}>
        <div className="photo-library-image">
          <button
            type="button"
            className="photo-library-view-button"
            onClick={() => openPhoto(photo)}
            aria-label={`View ${photo.name || 'photo'}`}
          >
            <img
              src={photo.previewUrl}
              alt={photo.name || 'Imported photo'}
              loading="lazy"
            />
            <span className="photo-view-indicator">
              <Maximize2 size={17} />
            </span>
          </button>

          <button
            type="button"
            className="photo-library-delete"
            onClick={() => handleDelete(photo)}
            aria-label="Remove photo from CHERRY"
            title="Remove from CHERRY"
          >
            <Trash2 size={16} />
          </button>
        </div>

        <div className="photo-library-caption">
          {photo.caption && (
            <span className="photo-detail-caption">
              {photo.caption}
            </span>
          )}

          <span className="photo-detail-date">
            <CalendarDays size={13} />
            {formatPhotoDate(photo.capturedAt)}
          </span>

          <span className="photo-detail-time">
            <Clock3 size={13} />
            {formatPhotoTime(photo.capturedAt)}
          </span>

          <span className="photo-detail-location">
            <MapPin size={13} />
            {getPhotoLocation(photo)}
          </span>
        </div>
      </article>
    );
  }

  return (
    <section className="photo-library">

      {/* FAVORITES PHOTO IMPORT BUTTON */}
      <div
        className="photo-library-toolbar"
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          marginBottom: '20px'
        }}
      >
        <button
          type="button"
          className="photo-library-import-button"
          onClick={openImportPicker}
          disabled={isImporting}
          aria-label="Import photos"
          title="Import photos"
        >
          {isImporting ? (
            <LoaderCircle size={20} className="photo-spinner" />
          ) : (
            <Plus size={23} strokeWidth={2.2} />
          )}
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={handleImport}
      />

      {summary && (
        <div className="photo-import-summary" role="status">
          <strong>Import complete</strong>
          <p>
            {summary.imported} imported · {summary.duplicates} duplicates
            skipped · {summary.failed} failed
          </p>
        </div>
      )}

      {error && (
        <p className="photo-library-error" role="alert">
          {error}
        </p>
      )}

      {isLoading ? (
        <div className="photo-library-empty">
          <LoaderCircle size={28} className="photo-spinner" />
          <p>Loading your photos...</p>
        </div>
      ) : photos.length === 0 ? (
        <div className="photo-library-empty">
          <div className="photo-library-empty-icon">
            <ImagePlus size={30} />
          </div>

          <h3>Your journey starts here</h3>

          <p>
            Use the + button above to add photographs and create your
            personal collection of memories.
          </p>
        </div>
      ) : (
        <div className="photo-album-navigation">
          {!selectedYear && (
            <div className="photo-years-page">
              <div className="photo-library-hero">
                <div>
                  <span className="photo-library-hero-eyebrow">YOUR PHOTO ARCHIVE</span>
                  <h2>Your favorite moments</h2>
                  <p>Browse the places and seasons you have captured.</p>
                </div>
                <div className="photo-library-hero-count">
                  <strong>{photos.length}</strong>
                  <span>{photos.length === 1 ? 'photograph' : 'photographs'}</span>
                </div>
              </div>

              <div className="photo-year-card-grid">
                {years.map(year => {
                  const yearMonths = months.filter(
                    month => month.year === year
                  );

                  const yearPhotoCount = yearMonths.reduce(
                    (total, month) => total + month.photos.length,
                    0
                  );

                  const yearCover = getMonthCover(yearMonths[0]);

                  return (
                    <button
                      type="button"
                      className="photo-year-card"
                      key={year}
                      onClick={() => setSelectedYear(year)}
                    >
                      <div className="photo-year-cover">
                        {yearCover && (
                          <img
                            src={yearCover.previewUrl}
                            alt={`${year} collection`}
                            loading="lazy"
                          />
                        )}
                        <span>{year}</span>
                      </div>

                      <div className="photo-year-card-info">
                        <div>
                          <h3>{year}</h3>
                          <p>
                            {yearMonths.length} months · {yearPhotoCount}{' '}
                            photos
                          </p>
                        </div>
                        <ChevronRight size={20} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {selectedYear && !selectedMonth && (
            <div className="photo-months-page">
              <button
                type="button"
                className="photo-album-back"
                onClick={goBackToYears}
              >
                <ArrowLeft size={18} />
                All years
              </button>

              <div className="photo-navigation-intro">
                <h2>{selectedYear}</h2>
                <p>{selectedYearMonths.length} months to explore.</p>
              </div>

              <div className="photo-month-album-grid">
                {selectedYearMonths.map(album => {
                  const cover = getMonthCover(album);
                  const isChoosingCover = coverPickerMonth === album.key;

                  return (
                    <article
                      className="photo-month-album"
                      key={album.key}
                    >
                      <button
                        type="button"
                        className="photo-month-open"
                        onClick={() => {
                          setSelectedMonth(album.key);
                          setCoverPickerMonth(null);
                        }}
                      >
                        <div className="photo-month-cover">
                          {cover && (
                            <img
                              src={cover.previewUrl}
                              alt={`${album.name} ${album.year}`}
                              loading="lazy"
                            />
                          )}
                          <span className="photo-month-photo-count">
                            {album.photos.length}
                          </span>
                        </div>

                        <div className="photo-month-album-info">
                          <div>
                            <h3>{album.name}</h3>
                            <span>{album.photos.length} photos</span>
                          </div>
                          <ChevronRight size={18} />
                        </div>
                      </button>

                      <button
                        type="button"
                        className="photo-choose-cover-button"
                        onClick={() =>
                          setCoverPickerMonth(
                            isChoosingCover ? null : album.key
                          )
                        }
                      >
                        <Image size={14} />
                        {isChoosingCover
                          ? 'Close cover picker'
                          : 'Choose cover'}
                      </button>

                      {isChoosingCover && (
                        <div className="photo-cover-picker">
                          <p>Choose a cover for {album.name}</p>

                          <div className="photo-cover-picker-grid">
                            {album.photos.map(photo => {
                              const isCurrentCover =
                                monthCovers[album.key] === photo.id ||
                                (!monthCovers[album.key] &&
                                  photo.id === album.photos[0]?.id);

                              return (
                                <button
                                  type="button"
                                  key={photo.id}
                                  className={
                                    isCurrentCover
                                      ? 'photo-cover-choice is-selected'
                                      : 'photo-cover-choice'
                                  }
                                  onClick={() =>
                                    handleChooseCover(album.key, photo)
                                  }
                                  disabled={isSavingCover}
                                  aria-label={`Choose ${photo.name || 'photo'} as ${album.name} cover`}
                                >
                                  <img
                                    src={photo.previewUrl}
                                    alt=""
                                    loading="lazy"
                                  />
                                  {isCurrentCover && (
                                    <span>
                                      <Check size={17} />
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {selectedYear && selectedMonth && (
            <div className="photo-month-detail-page">
              <button
                type="button"
                className="photo-album-back"
                onClick={goBackToMonths}
              >
                <ArrowLeft size={18} />
                {selectedYear} months
              </button>

              {selectedAlbum ? (
                <>
                  <div className="photo-month-detail-heading">
                    <div>
                      <span>{selectedAlbum.year}</span>
                      <h2>{selectedAlbum.name}</h2>
                      <p>{selectedAlbum.photos.length} photographs</p>
                    </div>
                  </div>

                  <div className="photo-library-grid">
                    {selectedAlbum.photos.map(renderPhotoCard)}
                  </div>
                </>
              ) : (
                <div className="photo-library-empty">
                  <p>No photos remain in this month.</p>
                  <button
                    type="button"
                    className="photo-album-back"
                    onClick={goBackToMonths}
                  >
                    Back to months
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {selectedPhoto && selectedAlbum && (
        <div
          className="photo-viewer-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Photo viewer"
          onClick={event => {
            if (event.target === event.currentTarget) {
              setSelectedPhotoId(null);
              setIsEditingDetails(false);
            }
          }}
        >
          <button
            type="button"
            className="photo-viewer-close"
            onClick={() => {
              setSelectedPhotoId(null);
              setIsEditingDetails(false);
            }}
            aria-label="Close photo viewer"
          >
            <X size={24} />
          </button>

          <div className="photo-viewer-content">
            <div className="photo-viewer-image-area">
              {selectedAlbum.photos.length > 1 && (
                <button
                  type="button"
                  className="photo-viewer-arrow photo-viewer-previous"
                  onClick={showPreviousPhoto}
                  aria-label="Previous photo"
                >
                  <ChevronLeft size={27} />
                </button>
              )}

              <img
                className="photo-viewer-image"
                src={selectedPhoto.previewUrl}
                alt={selectedPhoto.name || 'Photo'}
              />

              {selectedAlbum.photos.length > 1 && (
                <button
                  type="button"
                  className="photo-viewer-arrow photo-viewer-next"
                  onClick={showNextPhoto}
                  aria-label="Next photo"
                >
                  <ChevronRight size={27} />
                </button>
              )}
            </div>

            <div className="photo-viewer-information">
              <div className="photo-viewer-title-row">
                <div>
                  <span className="photo-viewer-counter">
                    PHOTO {selectedPhotoIndex + 1} OF{' '}
                    {selectedAlbum.photos.length}
                  </span>

                  <h3>{selectedPhoto.name || 'Untitled photograph'}</h3>
                </div>

                {!isEditingDetails && (
                  <button
                    type="button"
                    className="photo-edit-details-button"
                    onClick={startEditingDetails}
                  >
                    Edit details
                  </button>
                )}
              </div>

              {!isEditingDetails ? (
                <>
                  <div className="photo-viewer-details">
                    <span>
                      <CalendarDays size={15} />
                      {formatPhotoDate(selectedPhoto.capturedAt)}
                    </span>

                    <span>
                      <Clock3 size={15} />
                      {formatPhotoTime(selectedPhoto.capturedAt)}
                    </span>

                    <span>
                      <MapPin size={15} />
                      {getPhotoLocation(selectedPhoto)}
                    </span>
                  </div>

                  {selectedPhoto.caption && (
                    <p className="photo-viewer-caption">
                      {selectedPhoto.caption}
                    </p>
                  )}
                </>
              ) : (
                <form
                  className="photo-edit-details-form"
                  onSubmit={handleSaveDetails}
                >
                  <div className="photo-edit-form-intro">
                    <span>EDIT PHOTO DETAILS</span>
                    <h4>Keep the story with this image</h4>
                    <p>Update the caption, place, or date for this memory.</p>
                  </div>
                  <label>
                    Caption
                    <textarea
                      value={editCaption}
                      onChange={event => setEditCaption(event.target.value)}
                      placeholder="Write something about this moment..."
                      rows={3}
                      maxLength={1000}
                    />
                  </label>

                  <label>
                    Location
                    <input
                      type="text"
                      value={editLocation}
                      onChange={event => setEditLocation(event.target.value)}
                      placeholder="Enter a place or location"
                      maxLength={200}
                    />
                  </label>

                  <label>
                    Date and time
                    <input
                      type="datetime-local"
                      value={editCapturedAt}
                      onChange={event => setEditCapturedAt(event.target.value)}
                      required
                    />
                  </label>

                  <div className="photo-edit-actions">
                    <button
                      type="button"
                      className="photo-edit-cancel"
                      onClick={() => setIsEditingDetails(false)}
                      disabled={isSavingDetails}
                    >
                      Cancel
                    </button>

                    <button
                      type="submit"
                      className="photo-edit-save"
                      disabled={isSavingDetails}
                    >
                      {isSavingDetails ? (
                        <LoaderCircle size={16} className="photo-spinner" />
                      ) : (
                        <Check size={16} />
                      )}
                      {isSavingDetails ? 'Saving...' : 'Save changes'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
