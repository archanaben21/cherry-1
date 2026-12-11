
import { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap
} from 'react-leaflet';
import { MapPin, CalendarDays, ArrowLeft, Image as ImageIcon } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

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

function createLocationKey(location) {
  return (location || 'Unknown location').trim().toLowerCase();
}

export default function MemoryMap({ memories = [] }) {
  const [selectedLocation, setSelectedLocation] = useState(null);

  const points = useMemo(() => {
    return memories
      .filter(memory => {
        const lat = Number(memory.latitude);
        const lng = Number(memory.longitude);

        return (
          memory.latitude !== null &&
          memory.longitude !== null &&
          memory.latitude !== '' &&
          memory.longitude !== '' &&
          Number.isFinite(lat) &&
          Number.isFinite(lng) &&
          lat >= -90 &&
          lat <= 90 &&
          lng >= -180 &&
          lng <= 180
        );
      })
      .map(memory => ({
        ...memory,
        position: [
          Number(memory.latitude),
          Number(memory.longitude)
        ]
      }));
  }, [memories]);

  const locations = useMemo(() => {
    const groups = new Map();

    points.forEach(memory => {
      const name = memory.location?.trim() || 'Unknown location';
      const key = createLocationKey(name);

      if (!groups.has(key)) {
        groups.set(key, {
          key,
          name,
          memories: []
        });
      }

      groups.get(key).memories.push(memory);
    });

    return Array.from(groups.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [points]);

  const activeLocation = locations.find(
    location => location.key === selectedLocation
  );

  const visibleMemories = activeLocation?.memories || [];

  const center = points.length
    ? points[0].position
    : [20, 0];

  const cherryIcon = useMemo(() => {
    return L.divIcon({
      className: 'cherry-map-marker',
      html: '<span></span>',
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    });
  }, []);

  return (
    <div className="memory-map-experience">
      <div className="memory-map-wrap">
        <MapContainer
          center={center}
          zoom={points.length ? 5 : 2}
          scrollWheelZoom
          className="memory-map"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {points.map(point => (
            <Marker
              key={point.id}
              position={point.position}
              icon={cherryIcon}
              eventHandlers={{
                click: () => {
                  const key = createLocationKey(point.location);
                  setSelectedLocation(key);
                }
              }}
            >
              <Popup>
                <strong>{point.location || 'Saved memory'}</strong>
                <br />
                {point.title}
                {point.date && (
                  <>
                    <br />
                    {point.date}
                  </>
                )}
              </Popup>
            </Marker>
          ))}

          <FitMarkers points={points} />
        </MapContainer>
      </div>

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
                <span>{visibleMemories.length}</span>
              </div>

              <div className="map-memory-list">
                {visibleMemories.map(memory => (
                  <article className="map-memory-item" key={memory.id}>
                    {memory.photo ? (
                      <img
                        className="map-memory-photo"
                        src={memory.photo}
                        alt={memory.title}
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
          ) : (
            <>
              <div className="map-location-heading">
                <h3>Memories on Map</h3>
                <span>{locations.length} places</span>
              </div>

              <div className="map-location-list">
                {locations.map(location => {
                  const dates = location.memories
                    .map(memory => memory.date)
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
                          {latestDate || 'No date saved'}
                        </small>
                      </span>

                      <span className="map-location-count">
                        {location.memories.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      {points.length === 0 && (
        <div className="map-empty-hint">
          <MapPin size={23} />
          <span>No mapped memories yet</span>
        </div>
      )}
    </div>
  );
}
