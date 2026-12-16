
import * as tus from 'tus-js-client';
import { supabase } from './supabase';

const BUCKET = 'cherry-photos';
const CHUNK_SIZE = 6 * 1024 * 1024;

const RETRY_DELAYS = [
  0,
  3000,
  5000,
  10000,
  20000
];

function getExtension(filename) {
  const parts = filename.split('.');
  return parts.length > 1
    ? parts.pop().toLowerCase()
    : 'bin';
}

function getMediaType(file) {
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('image/')) return 'image';

  throw new Error('Unsupported photo or video format.');
}

function getStorageEndpoint() {
  const url = import.meta.env.VITE_SUPABASE_URL;

  if (!url) {
    throw new Error('Supabase URL is missing.');
  }

  const parsed = new URL(url);
  const projectRef = parsed.hostname.split('.')[0];

  return `https://${projectRef}.storage.supabase.co/storage/v1/upload/resumable`;
}

async function requireAuthenticatedUser() {
  const { data, error } = await supabase.auth.getUser();

  if (error) throw error;

  if (!data.user?.id || !data.user.email_confirmed_at) {
    throw new Error('Please verify your CHERRY account first.');
  }

  return data.user;
}

async function getAccessToken() {
  const { data, error } = await supabase.auth.getSession();

  if (error) throw error;

  if (!data.session?.access_token) {
    throw new Error('Your session has expired. Please log in again.');
  }

  return data.session.access_token;
}

function buildStoragePath(ownerId, photoId, filename, capturedAt) {
  const date = capturedAt ? new Date(capturedAt) : new Date();

  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid capture date.');
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const extension = getExtension(filename);

  return `${ownerId}/photos/${year}/${month}/${photoId}.${extension}`;
}

// Create a metadata record before uploading.
// Keep the returned ID to retry an interrupted upload.
async function createPhotoRecord(file, metadata = {}) {
  if (!(file instanceof File)) {
    throw new Error('Please select a valid photo or video.');
  }

  const owner = await requireAuthenticatedUser();
  const mediaType = getMediaType(file);
  const photoId = crypto.randomUUID();

  const capturedAt = metadata.capturedAt || null;

  const storagePath = buildStoragePath(
    owner.id,
    photoId,
    file.name,
    capturedAt
  );

  const { data, error } = await supabase
    .from('photos')
    .insert({
      id: photoId,
      owner_id: owner.id,
      storage_path: storagePath,
      original_filename: file.name,
      mime_type: file.type || 'application/octet-stream',
      media_type: mediaType,
      file_size_bytes: file.size,
      captured_at: capturedAt,
      latitude: metadata.latitude ?? null,
      longitude: metadata.longitude ?? null,
      location_name: metadata.locationName ?? null,
      width: metadata.width ?? null,
      height: metadata.height ?? null,
      checksum: metadata.checksum ?? null,
      upload_status: 'pending',
      visibility: 'private'
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

// Upload the original file using resumable TUS uploads.
// Pass an existing photo record to resume an interrupted upload.
async function uploadPhoto(photoId, file, onProgress) {
  const owner = await requireAuthenticatedUser();
  const token = await getAccessToken();

  const { data: photo, error: lookupError } = await supabase
    .from('photos')
    .select('*')
    .eq('id', photoId)
    .eq('owner_id', owner.id)
    .single();

  if (lookupError) throw lookupError;

  if (photo.upload_status === 'complete') {
    throw new Error('This photo has already been uploaded.');
  }

  if (file.size !== Number(photo.file_size_bytes)) {
    throw new Error('The selected file does not match the saved photo.');
  }

  await supabase
    .from('photos')
    .update({ upload_status: 'uploading' })
    .eq('id', photoId)
    .eq('owner_id', owner.id);

  return new Promise((resolve, reject) => {
    const upload = new tus.Upload(file, {
      endpoint: getStorageEndpoint(),

      retryDelays: RETRY_DELAYS,

      chunkSize: CHUNK_SIZE,

      headers: {
        authorization: `Bearer ${token}`,
        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY
      },

      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,

      metadata: {
        bucketName: BUCKET,
        objectName: photo.storage_path,
        contentType: photo.mime_type,
        cacheControl: '3600'
      },

      onProgress(bytesUploaded, bytesTotal) {
        const percentage = bytesTotal
          ? Math.round((bytesUploaded / bytesTotal) * 100)
          : 0;

        onProgress?.({
          photoId,
          bytesUploaded,
          bytesTotal,
          percentage
        });
      },

      async onError(error) {
        await supabase
          .from('photos')
          .update({ upload_status: 'failed' })
          .eq('id', photoId)
          .eq('owner_id', owner.id);

        reject(error);
      },

      async onSuccess() {
        const { data, error } = await supabase
          .from('photos')
          .update({ upload_status: 'complete' })
          .eq('id', photoId)
          .eq('owner_id', owner.id)
          .select()
          .single();

        if (error) {
          reject(error);
          return;
        }

        resolve(data);
      }
    });

    upload.findPreviousUploads()
      .then(previousUploads => {
        if (previousUploads.length > 0) {
          upload.resumeFromPreviousUpload(previousUploads[0]);
        }

        upload.start();
      })
      .catch(reject);
  });
}

// Get all photo metadata belonging to the signed-in user.
async function getPhotos() {
  const owner = await requireAuthenticatedUser();

  const { data, error } = await supabase
    .from('photos')
    .select('*')
    .eq('owner_id', owner.id)
    .order('captured_at', { ascending: false });

  if (error) throw error;

  return data || [];
}

// Get a temporary private URL for displaying a photo.
async function getPhotoUrl(storagePath, expiresIn = 3600) {
  const owner = await requireAuthenticatedUser();

  if (!storagePath.startsWith(`${owner.id}/`)) {
    throw new Error('You cannot access this photo.');
  }

  const { data, error } = await supabase
    .storage
    .from(BUCKET)
    .createSignedUrl(storagePath, expiresIn);

  if (error) throw error;

  return data.signedUrl;
}

// Delete a photo and its original file.
async function deletePhoto(photoId) {
  const owner = await requireAuthenticatedUser();

  const { data: photo, error: lookupError } = await supabase
    .from('photos')
    .select('*')
    .eq('id', photoId)
    .eq('owner_id', owner.id)
    .single();

  if (lookupError) throw lookupError;

  const { error: storageError } = await supabase
    .storage
    .from(BUCKET)
    .remove([photo.storage_path]);

  if (storageError) throw storageError;

  const { error: deleteError } = await supabase
    .from('photos')
    .delete()
    .eq('id', photoId)
    .eq('owner_id', owner.id);

  if (deleteError) throw deleteError;

  return true;
}

export const photoService = {
  createPhotoRecord,
  uploadPhoto,
  getPhotos,
  getPhotoUrl,
  deletePhoto
};
