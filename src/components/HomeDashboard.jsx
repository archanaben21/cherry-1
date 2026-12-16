
import { useMemo, useRef, useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Camera,
  NotebookPen,
  CalendarDays,
  Images,
  MapPin,
  X,
  Clock
} from 'lucide-react';

function getMemoryDate(memory) {
  return memory?.date || memory?.createdAt || '';
}

function parseMemoryDate(memory) {
  const value = getMemoryDate(memory);
  if (!value) return null;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(date) {
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

function isOnThisDay(memory) {
  const date = parseMemoryDate(memory);
  if (!date) return false;

  const today = new Date();

  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() < today.getFullYear()
  );
}

export default function HomeDashboard({
  memories = [],
  filteredMemories,
  search = '',
  setSearch = () => {},
  onNavigate = () => {},
  onAddMemory = () => {},
  onTakePhoto,
  onAddNote,
  cameraTrigger = 0
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const lastCameraTrigger = useRef(cameraTrigger);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const visibleMemories = Array.isArray(filteredMemories)
    ? filteredMemories
    : memories;

  const recentMemories = [...visibleMemories]
    .sort((a, b) => {
      const dateA = parseMemoryDate(a)?.getTime() || 0;
      const dateB = parseMemoryDate(b)?.getTime() || 0;
      return dateB - dateA;
    })
    .slice(0, 4);

  const onThisDayMemories = useMemo(() => {
    return [...memories]
      .filter(isOnThisDay)
      .sort((a, b) => {
        const dateA = parseMemoryDate(a)?.getTime() || 0;
        const dateB = parseMemoryDate(b)?.getTime() || 0;
        return dateB - dateA;
      });
  }, [memories]);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    setCameraOpen(false);
    setCameraLoading(false);
  }

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  async function openCamera() {
    setCameraError('');

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Camera access is unavailable. Please open CHERRY using HTTPS or localhost.'
      );
      setCameraOpen(true);
      return;
    }

    setCameraLoading(true);

    try {
      let stream;

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 }
          },
          audio: false
        });
      } catch (firstError) {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          audio: false
        });
      }

      streamRef.current = stream;
      setCameraOpen(true);
      setCameraLoading(false);
    } catch (error) {
      console.error('Camera error:', error);

      let message = 'Could not open your camera.';

      if (
        error.name === 'NotAllowedError' ||
        error.name === 'PermissionDeniedError'
      ) {
        message = 'Please allow camera access in your browser settings.';
      } else if (
        error.name === 'NotFoundError' ||
        error.name === 'DevicesNotFoundError'
      ) {
        message = 'No camera was found on this device.';
      } else if (
        error.name === 'NotReadableError' ||
        error.name === 'TrackStartError'
      ) {
        message =
          'Your camera may already be in use by another application.';
      }

      setCameraError(message);
      setCameraOpen(true);
      setCameraLoading(false);
    }
  }

  useEffect(() => {
    if (cameraTrigger !== lastCameraTrigger.current) {
      lastCameraTrigger.current = cameraTrigger;
      openCamera();
    }
  }, [cameraTrigger]);

  useEffect(() => {
    if (!cameraOpen || !streamRef.current || !videoRef.current) {
      return;
    }

    const video = videoRef.current;
    video.srcObject = streamRef.current;

    video.play().catch(error => {
      console.error('Could not start camera preview:', error);
      setCameraError('Could not display the camera preview.');
    });
  }, [cameraOpen]);

  function capturePhoto() {
    const video = videoRef.current;

    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('Camera is not ready yet. Please wait a moment.');
      return;
    }

    const canvas = document.createElement('canvas');

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext('2d');

    if (!context) {
      setCameraError('Could not capture your photo.');
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(blob => {
      if (!blob) {
        setCameraError('Could not create your photo. Please try again.');
        return;
      }

      const file = new File(
        [blob],
        `cherry-photo-${Date.now()}.jpg`,
        { type: 'image/jpeg' }
      );

      stopCamera();

      if (typeof onTakePhoto === 'function') {
        onTakePhoto(file);
      }
    }, 'image/jpeg', 0.92);
  }

  function openMemory(item) {
    // Open the Explore page where saved memories can be viewed.
    onNavigate('explore');
  }

  return (
    <main className="cherry-home">

      {/* SEARCH */}

      <section className="cherry-home-search">
        <Search size={18} />

        <input
          value={search}
          onChange={event => setSearch(event.target.value)}
          placeholder="Search your memories..."
          aria-label="Search your memories"
        />

        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Clear search"
          >
            ×
          </button>
        )}
      </section>

      {/* QUICK ACTIONS */}

      <section className="cherry-home-section">
        <div className="cherry-home-quick-actions">

          <button
            type="button"
            className="cherry-home-action-card"
            onClick={onAddMemory}
          >
            <span className="cherry-home-action-icon action-cherry">
              <Plus size={22} />
            </span>
            <strong>Add Memory</strong>
          </button>

          <button
            type="button"
            className="cherry-home-action-card"
            onClick={openCamera}
            disabled={cameraLoading}
          >
            <span className="cherry-home-action-icon action-teal">
              <Camera size={22} />
            </span>
            <strong>
              {cameraLoading ? 'Opening Camera...' : 'Take Photo'}
            </strong>
          </button>

          <button
            type="button"
            className="cherry-home-action-card"
            onClick={() =>
              onAddNote ? onAddNote() : onNavigate('notes')
            }
          >
            <span className="cherry-home-action-icon action-blush">
              <NotebookPen size={22} />
            </span>
            <strong>Write Note</strong>
          </button>

        </div>
      </section>

      {/* RECENT MEMORIES */}

      <section className="cherry-home-section">
        <div className="cherry-home-section-heading">
          <h2>Recent Memories</h2>

          <button
            type="button"
            className="cherry-home-text-link"
            onClick={() => onNavigate('explore')}
          >
            See All
          </button>
        </div>

        {recentMemories.length > 0 ? (
          <div className="cherry-home-memory-gallery">
            {recentMemories.map((item, index) => (
              <article
                className="cherry-home-memory-card"
                key={item.id || index}
                onClick={() => openMemory(item)}
                style={{ cursor: 'pointer' }}
              >
                <div className="cherry-home-memory-photo">
                  {item.photo ? (
                    <img
                      src={item.photo}
                      alt={item.title || 'Memory'}
                      loading={index > 1 ? 'lazy' : 'eager'}
                    />
                  ) : (
                    <div className="cherry-home-photo-placeholder">
                      <Images size={27} />
                    </div>
                  )}

                  <div className="cherry-home-memory-overlay">
                    <span>{item.title || 'Untitled memory'}</span>

                    {item.location && (
                      <small>
                        <MapPin size={11} />
                        {item.location}
                      </small>
                    )}
                  </div>
                </div>

                <div className="cherry-home-memory-meta">
                  <CalendarDays size={12} />
                  <span>
                    {parseMemoryDate(item)
                      ? formatDate(parseMemoryDate(item))
                      : 'Date not available'}
                  </span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="cherry-home-empty">
            <div className="cherry-home-empty-icon">
              <Images size={27} />
            </div>

            <h3>
              {search ? 'No matching memories' : 'Your memories start here'}
            </h3>

            <p>
              {search
                ? 'Try another search to find a special moment.'
                : 'Save your favourite photographs and little moments here.'}
            </p>

            {!search && (
              <button
                type="button"
                className="cherry-home-primary"
                onClick={onAddMemory}
              >
                <Plus size={16} />
                Add your first memory
              </button>
            )}
          </div>
        )}
      </section>

      {/* ON THIS DAY */}

      <section className="cherry-home-section cherry-home-on-this-day">
        <div className="cherry-home-section-heading">
          <div>
            <h2>
              <Clock
                size={20}
                style={{ display: 'inline', marginRight: 8 }}
              />
              On This Day
            </h2>

          </div>
        </div>

        {onThisDayMemories.length > 0 ? (
          <div className="cherry-home-memory-gallery">
            {onThisDayMemories.map((item, index) => (
              <article
                className="cherry-home-memory-card"
                key={item.id || index}
                onClick={() => openMemory(item)}
                style={{ cursor: 'pointer' }}
              >
                <div className="cherry-home-memory-photo">
                  {item.photo ? (
                    <img
                      src={item.photo}
                      alt={item.title || 'Memory from this day'}
                      loading="lazy"
                    />
                  ) : (
                    <div className="cherry-home-photo-placeholder">
                      <Images size={27} />
                    </div>
                  )}

                  <div className="cherry-home-memory-overlay">
                    <span>{item.title || 'A memory to remember'}</span>
                  </div>
                </div>

                <div className="cherry-home-memory-meta">
                  <CalendarDays size={12} />
                  <span>
                    {parseMemoryDate(item)
                      ? formatDate(parseMemoryDate(item))
                      : 'Date not available'}
                  </span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="cherry-home-empty">
            <div className="cherry-home-empty-icon">
              <CalendarDays size={27} />
            </div>

            <h3>No memories from this day yet</h3>

            <p>
              When you save a memory on this date in another year,
              it will appear here automatically.
            </p>
          </div>
        )}
      </section>

      {/* LIVE CAMERA */}

      {cameraOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(25, 20, 25, 0.96)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 'max(12px, env(safe-area-inset-top)) 14px max(12px, env(safe-area-inset-bottom))',
            overflowY: 'auto'
          }}
        >
          <section
            style={{
              width: '100%',
              maxWidth: 650,
              background: '#fffaf8',
              borderRadius: 22,
              padding: 20,
              boxShadow: '0 20px 70px rgba(0,0,0,0.3)',
              margin: 'auto'
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16
              }}
            >
              <div>
                <span
                  style={{
                    color: '#a65b70',
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: 2
                  }}
                >
                  CHERRY CAMERA
                </span>

                <h2 style={{ margin: '5px 0', color: '#542c3c' }}>
                  Capture your moment
                </h2>
              </div>

              <button
                type="button"
                onClick={stopCamera}
                aria-label="Close camera"
                style={{
                  border: 0,
                  background: '#f1e4e8',
                  borderRadius: '50%',
                  width: 42,
                  height: 42,
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <X size={20} />
              </button>
            </div>

            {cameraError ? (
              <div
                style={{
                  padding: 24,
                  textAlign: 'center',
                  color: '#8b3349',
                  background: '#f8e9ed',
                  borderRadius: 14
                }}
              >
                <Camera size={35} />
                <p>{cameraError}</p>

                <button
                  type="button"
                  onClick={stopCamera}
                  style={{
                    padding: '11px 20px',
                    border: 0,
                    borderRadius: 10,
                    background: '#87374f',
                    color: 'white',
                    cursor: 'pointer'
                  }}
                >
                  Close
                </button>
              </div>
            ) : (
              <>
                <div
                  style={{
                    width: '100%',
                    overflow: 'hidden',
                    borderRadius: 16,
                    background: '#191919',
                    aspectRatio: '4 / 3'
                  }}
                >
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                      background: '#191919'
                    }}
                  />
                </div>

                <p
                  style={{
                    textAlign: 'center',
                    color: '#816b75',
                    fontSize: 13,
                    margin: '14px 0'
                  }}
                >
                  Your camera is ready. Capture a little moment!
                </p>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    gap: 12,
                    flexWrap: 'wrap'
                  }}
                >
                  <button
                    type="button"
                    onClick={stopCamera}
                    style={{
                      padding: '13px 22px',
                      borderRadius: 12,
                      border: '1px solid #e6ccd5',
                      background: 'white',
                      color: '#743c51',
                      cursor: 'pointer'
                    }}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={capturePhoto}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      padding: '13px 25px',
                      borderRadius: 12,
                      border: 0,
                      background: '#87374f',
                      color: 'white',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <Camera size={19} />
                    Capture Photo
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}

    </main>
  );
}
