
import { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap
} from 'react-leaflet';
import {
  MapPin,
  CalendarDays,
  ArrowLeft,
  Image as ImageIcon,
  X,
  Clock3,
  Camera
} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { photoLibraryService } from '../services/photoLibraryService';
import { reverseGeocodeCityCountry } from '../services/reverseGeocodingService';

function FitMarkers({ points }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 1) {
      map.setView(points[0].position, 11);
    } else if (points.length > 1) {
      map.fitBounds(
        points.map(point => point.position),
        { padding: [40, 40] }
      );
    }
  }, [map, points]);

  return null;
}

function validCoordinates(latitude, longitude) {
  if (
    latitude === null ||
    latitude === undefined ||
    latitude === '' ||
    longitude === null ||
    longitude === undefined ||
    longitude === ''
  ) {
    return false;
  }

  const lat = Number(latitude);
  const lng = Number(longitude);

  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function createLocationKey(location) {
  return (location || 'Unknown location').trim().toLowerCase();
}

function formatPhotoDate(value) {
  if (!value) return 'Date unavailable';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Date unavailable';
  }

  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

function formatPhotoTime(value) {
  if (!value) return 'Time unavailable';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Time unavailable';
  }

  return date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit'
  });
}

export default function MemoryMap({
  memories = [],
  ownerId
}) {
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [photoLoadError, setPhotoLoadError] = useState('');
  const [cityCountryByCoordinate, setCityCountryByCoordinate] = useState({});
  const [geocodingError, setGeocodingError] = useState('');

  // Load imported photos without changing memory records.
  useEffect(() => {
    let cancelled = false;
    let objectUrls = [];

    async function loadPhotos() {
      if (!ownerId) {
        setPhotos([]);
        return;
      }

      try {
        const records = await photoLibraryService.getAll(ownerId);

        const mappedPhotos = records
          .filter(photo =>
            validCoordinates(photo.latitude, photo.longitude)
          )
          .filter(photo => photo.blob instanceof Blob)
          .map(photo => {
            const objectUrl = URL.createObjectURL(photo.blob);
            objectUrls.push(objectUrl);

            return {
              ...photo,
              objectUrl,
              position: [
                Number(photo.latitude),
                Number(photo.longitude)
              ]
            };
          });

        if (cancelled) {
          objectUrls.forEach(url => URL.revokeObjectURL(url));
          return;
        }

        setPhotos(mappedPhotos);
        setPhotoLoadError('');
      } catch (error) {
        if (!cancelled) {
          setPhotos([]);
          setPhotoLoadError(
            error.message || 'Could not load Photo Library locations.'
          );
        }
      }
    }

    void loadPhotos();

    return () => {
      cancelled = true;
      objectUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }, [ownerId]);

  const memoryPoints = useMemo(() => {
    return memories
      .filter(memory =>
        validCoordinates(memory.latitude, memory.longitude)
      )
      .map(memory => ({
        ...memory,
        type: 'memory',
        position: [
          Number(memory.latitude),
          Number(memory.longitude)
        ]
      }));
  }, [memories]);

  const photoPoints = useMemo(() => {
    return photos.map(photo => ({
      ...photo,
      type: 'photo'
    }));
  }, [photos]);

  const allPoints = useMemo(
    () => [...memoryPoints, ...photoPoints],
    [memoryPoints, photoPoints]
  );

  useEffect(() => {
    let cancelled = false;
    const coordinates = [...new Map(allPoints.map(item => {
      const key = `${Number(item.latitude).toFixed(5)},${Number(item.longitude).toFixed(5)}`;
      return [key, { key, latitude: item.latitude, longitude: item.longitude }];
    })).values()];

    async function resolveLocations() {
      let foundLabel = false;
      let gotEmptyResult = false;

      for (const point of coordinates) {
        if (cancelled) return;
        const result = await reverseGeocodeCityCountry(point.latitude, point.longitude);
        if (result.error && result.error !== 'no-result') {
          if (!cancelled) setGeocodingError(result.error);
          return;
        }
        if (result.error === 'no-result') gotEmptyResult = true;
        if (result.label && !cancelled) {
          foundLabel = true;
          setCityCountryByCoordinate(previous => ({
            ...previous,
            [point.key]: result.label
          }));
        }
      }

      if (!cancelled && gotEmptyResult && !foundLabel) {
        setGeocodingError('no-result');
      }
    }

    void resolveLocations();
    return () => { cancelled = true; };
  }, [allPoints]);

  function getLocationName(item) {
    const coordinateKey = `${Number(item.latitude).toFixed(5)},${Number(item.longitude).toFixed(5)}`;
    return cityCountryByCoordinate[coordinateKey] ||
      item.locationName?.trim() || item.location?.trim() ||
      `${Number(item.latitude).toFixed(4)}, ${Number(item.longitude).toFixed(4)}`;
  }

  const locations = useMemo(() => {
    const groups = new Map();

    allPoints.forEach(item => {
      const name = getLocationName(item);

      const key = createLocationKey(name);

      if (!groups.has(key)) {
        groups.set(key, {
          key,
          name,
          memories: [],
          photos: []
        });
      }

      if (item.type === 'photo') {
        groups.get(key).photos.push(item);
      } else {
        groups.get(key).memories.push(item);
      }
    });

    return Array.from(groups.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [allPoints, cityCountryByCoordinate]);

  const activeLocation = locations.find(
    location => location.key === selectedLocation
  );

  const center = allPoints.length
    ? allPoints[0].position
    : [20, 0];

  const cherryIcon = useMemo(() => {
    return L.divIcon({
      className: 'cherry-map-marker',
      html: '<span></span>',
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });
  }, []);

  const photoIcon = useMemo(() => {
    return L.divIcon({
      className: 'cherry-photo-map-marker',
      html: '<span>♥</span>',
      iconSize: [30, 30],
      iconAnchor: [15, 15]
    });
  }, []);

  // Close the photo viewer with Escape.
  useEffect(() => {
    if (!selectedPhoto) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setSelectedPhoto(null);
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedPhoto]);

  function openPhoto(photo) {
    setSelectedPhoto(photo);
  }

  return (
    <div className="memory-map-experience">
      <div className="memory-map-wrap">
        <MapContainer
          center={center}
          zoom={allPoints.length ? 5 : 2}
          scrollWheelZoom
          className="memory-map"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Powered by <a href="https://www.geoapify.com/">Geoapify</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {memoryPoints.map(memory => (
            <Marker
              key={`memory-${memory.id}`}
              position={memory.position}
              icon={cherryIcon}
              eventHandlers={{
                click: () => {
                  setSelectedLocation(
                    createLocationKey(getLocationName(memory))
                  );
                }
              }}
            >
              <Popup>
                <strong>{getLocationName(memory)}</strong>
                <br />
                {memory.title || 'Untitled memory'}
                {memory.date && (
                  <>
                    <br />
                    {memory.date}
                  </>
                )}
              </Popup>
            </Marker>
          ))}

          {photoPoints.map(photo => (
            <Marker
              key={`photo-${photo.id}`}
              position={photo.position}
              icon={photoIcon}
              eventHandlers={{
                click: () => {
                  setSelectedLocation(createLocationKey(getLocationName(photo)));
                }
              }}
            >
              <Popup>
                <div style={{ minWidth: '150px' }}>
                  <img
                    src={photo.objectUrl}
                    alt={photo.name || 'Imported photo'}
                    style={{
                      width: '150px',
                      height: '105px',
                      objectFit: 'cover',
                      borderRadius: '8px',
                      display: 'block',
                      marginBottom: '8px'
                    }}
                  />

                  <strong>
                    {getLocationName(photo)}
                  </strong>

                  <p style={{ margin: '5px 0' }}>
                    {formatPhotoDate(photo.capturedAt)}
                  </p>

                  <button
                    type="button"
                    onClick={() => openPhoto(photo)}
                    style={{
                      border: 0,
                      borderRadius: '18px',
                      padding: '7px 12px',
                      background: '#a64d60',
                      color: '#fff',
                      cursor: 'pointer'
                    }}
                  >
                    Open photo
                  </button>
                </div>
              </Popup>
            </Marker>
          ))}

          <FitMarkers points={allPoints} />
        </MapContainer>
      </div>

      {!import.meta.env.VITE_GEOAPIFY_API_KEY && allPoints.length > 0 && (
        <p className="map-geocoding-hint" role="status">
          Add VITE_GEOAPIFY_API_KEY to .env.local to show city and country names.
        </p>
      )}
      {geocodingError && (
        <p className="map-geocoding-hint" role="status">
          {geocodingError === 'key-rejected'
            ? 'Geoapify rejected the API key. Check that it is correct and allowed for this app origin.'
            : geocodingError === 'network-error'
              ? 'Could not reach Geoapify. Check your internet connection and reload the map.'
              : geocodingError === 'missing-key'
                ? 'Restart CHERRY after adding the Geoapify key to .env.local.'
                : geocodingError === 'no-result'
                  ? 'Geoapify returned no city or country for these coordinates.'
                : 'Geoapify is temporarily unavailable. Try reloading the map.'}
        </p>
      )}

      {photoLoadError && (
        <p className="map-photo-error" role="status">
          {photoLoadError}
        </p>
      )}

      {locations.length > 0 && (
        <section className="map-locations">
          {activeLocation ? (
            <>
              <button
                className="map-back-button"
                onClick={() => setSelectedLocation(null)}
              >
                <ArrowLeft size={16} />
                All places
              </button>

              <div className="map-location-heading">
                <MapPin size={19} />
                <h3>{activeLocation.name}</h3>
                <span>
                  {activeLocation.memories.length +
                    activeLocation.photos.length}
                </span>
              </div>

              {activeLocation.memories.length > 0 && (
                <>
                  <h4 className="map-content-subheading">
                    Memories
                  </h4>

                  <div className="map-memory-list">
                    {activeLocation.memories.map(memory => (
                      <article
                        className="map-memory-item"
                        key={`memory-${memory.id}`}
                      >
                        {memory.photo ? (
                          <img
                            className="map-memory-photo"
                            src={memory.photo}
                            alt={memory.title || 'Memory'}
                          />
                        ) : (
                          <div className="map-memory-photo map-photo-empty">
                            <ImageIcon size={23} />
                          </div>
                        )}

                        <div className="map-memory-copy">
                          <h4>{memory.title || 'Untitled memory'}</h4>

                          {memory.description && (
                            <p>{memory.description}</p>
                          )}

                          {memory.date && (
                            <span>
                              <CalendarDays size={13} />
                              {memory.date}
                            </span>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </>
              )}

              {activeLocation.photos.length > 0 && (
                <>
                  <h4 className="map-content-subheading">
                    Photo Library
                  </h4>

                  <div className="map-memory-list">
                    {activeLocation.photos.map(photo => (
                      <button
                        type="button"
                        className="map-memory-item map-photo-result"
                        key={`photo-${photo.id}`}
                        onClick={() => openPhoto(photo)}
                      >
                        <img
                          className="map-memory-photo"
                          src={photo.objectUrl}
                          alt={photo.name || 'Imported photo'}
                        />

                        <span className="map-memory-copy">
                          <strong>
                            {photo.caption || photo.name || 'Imported photo'}
                          </strong>

                          <span>
                            <CalendarDays size={13} />
                            {formatPhotoDate(photo.capturedAt)}
                          </span>

                          <span>
                            <Clock3 size={13} />
                            {formatPhotoTime(photo.capturedAt)}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <div className="map-location-heading">
                <h3>Memories and Photos on Map</h3>
                <span>{locations.length} places</span>
              </div>

              <div className="map-location-list">
                {locations.map(location => {
                  const dates = [
                    ...location.memories.map(item => item.date),
                    ...location.photos.map(item => item.capturedAt)
                  ]
                    .filter(Boolean)
                    .sort();

                  const latestDate = dates[dates.length - 1];

                  return (
                    <button
                      className="map-location-row"
                      key={location.key}
                      onClick={() => setSelectedLocation(location.key)}
                    >
                      <span className="map-location-icon">
                        <MapPin size={19} />
                      </span>

                      <span className="map-location-copy">
                        <strong>{location.name}</strong>
                        <small>
                          {latestDate
                            ? formatPhotoDate(latestDate)
                            : 'No date saved'}
                        </small>
                        <small>
                          {location.memories.length} memories ·{' '}
                          {location.photos.length} photos
                        </small>
                      </span>

                      <span className="map-location-count">
                        {location.memories.length +
                          location.photos.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      {allPoints.length === 0 && (
        <div className="map-empty-hint">
          <MapPin size={23} />
          <span>No mapped memories or photos yet</span>
        </div>
      )}

      {photos.length > 0 && (
        <p className="map-photo-summary">
          <Camera size={15} />
          {photos.length} Photo Library photos mapped
        </p>
      )}

      {selectedPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo viewer"
          onClick={() => setSelectedPhoto(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2000,
            background: 'rgba(20, 18, 17, 0.94)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px'
          }}
        >
          <button
            type="button"
            aria-label="Close photo"
            onClick={() => setSelectedPhoto(null)}
            style={{
              position: 'absolute',
              top: '20px',
              right: '20px',
              border: 0,
              background: '#fff',
              color: '#333',
              borderRadius: '50%',
              width: '42px',
              height: '42px',
              cursor: 'pointer'
            }}
          >
            <X size={20} />
          </button>

          <div
            onClick={event => event.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '850px',
              maxHeight: '90vh',
              overflowY: 'auto',
              textAlign: 'center',
              color: '#fff'
            }}
          >
            <img
              src={selectedPhoto.objectUrl}
              alt={selectedPhoto.name || 'Photo'}
              style={{
                maxWidth: '100%',
                maxHeight: '65vh',
                objectFit: 'contain',
                borderRadius: '10px'
              }}
            />

            <h3 style={{ margin: '16px 0 8px' }}>
              {selectedPhoto.caption || selectedPhoto.name || 'Photo'}
            </h3>

            <p>
              <CalendarDays size={14} />{' '}
              {formatPhotoDate(selectedPhoto.capturedAt)}
            </p>

            <p>
              <Clock3 size={14} />{' '}
              {formatPhotoTime(selectedPhoto.capturedAt)}
            </p>

            <p>
              <MapPin size={14} />{' '}
              {getLocationName(selectedPhoto)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
