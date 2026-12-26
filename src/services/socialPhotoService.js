const MAX_FEED_IMAGE_BYTES = 2.75 * 1024 * 1024;
const STARTING_MAX_DIMENSION = 2560;
const MIN_MAX_DIMENSION = 1280;

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read this photo.'));
    reader.readAsDataURL(file);
  });
}

function canvasToBlob(canvas, quality) {
  return new Promise(resolve => {
    canvas.toBlob(resolve, 'image/jpeg', quality);
  });
}

/** Prepare a shareable image without rejecting large camera originals. */
export async function prepareSocialPhoto(file) {
  if (!(file instanceof Blob) || file.size === 0) {
    throw new Error('Please select a valid photo.');
  }

  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Please select an image file.');
  }

  if (file.size <= MAX_FEED_IMAGE_BYTES) {
    return fileToDataUrl(file);
  }

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    // Keep browser-supported formats usable even when the platform cannot
    // decode them through canvas (for example, some HEIC configurations).
    return fileToDataUrl(file);
  }

  try {
    let maxDimension = Math.min(
      STARTING_MAX_DIMENSION,
      Math.max(bitmap.width, bitmap.height)
    );
    let quality = 0.88;
    let output = null;

    while (true) {
      const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));

      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('Could not prepare this photo for the feed.');

      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      output = await canvasToBlob(canvas, quality);
      canvas.width = 0;
      canvas.height = 0;

      if (!output) throw new Error('Could not prepare this photo for the feed.');
      if (output.size <= MAX_FEED_IMAGE_BYTES) break;

      if (quality > 0.7) {
        quality = Math.max(0.7, quality - 0.08);
      } else if (maxDimension > MIN_MAX_DIMENSION) {
        maxDimension = Math.max(MIN_MAX_DIMENSION, Math.round(maxDimension * 0.82));
        quality = 0.86;
      } else {
        break;
      }
    }

    return fileToDataUrl(output);
  } finally {
    bitmap.close?.();
  }
}
