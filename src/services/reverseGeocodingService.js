const locationCache = new Map();

function coordinateKey(latitude, longitude) {
  return `${Number(latitude).toFixed(5)},${Number(longitude).toFixed(5)}`;
}

function formatCityCountry(properties = {}) {
  const city = properties.city || properties.town || properties.village ||
    properties.municipality || properties.county || properties.state_district;
  const country = properties.country;

  if (city && country) return `${city}, ${country}`;
  return city || country || '';
}

export async function reverseGeocodeCityCountry(latitude, longitude) {
  const apiKey = import.meta.env.VITE_GEOAPIFY_API_KEY;
  if (!apiKey) return { label: '', error: 'missing-key' };

  const key = coordinateKey(latitude, longitude);
  if (locationCache.has(key)) {
    return { label: locationCache.get(key), error: '' };
  }

  const params = new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
    format: 'json',
    apiKey
  });

  try {
    const response = await fetch(
      `https://api.geoapify.com/v1/geocode/reverse?${params}`
    );
    if (!response.ok) {
      return {
        label: '',
        error: response.status === 401 || response.status === 403
          ? 'key-rejected'
          : 'service-unavailable'
      };
    }

    const payload = await response.json();
    const address = payload.results?.[0] || payload.features?.[0]?.properties;
    const label = formatCityCountry(address);
    if (label) locationCache.set(key, label);
    return { label, error: label ? '' : 'no-result' };
  } catch {
    return { label: '', error: 'network-error' };
  }
}
