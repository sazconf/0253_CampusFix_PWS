// Supabase Private Storage wrapper: uploads, downloads, and cleans up image objects server-side.
// Why: Serverless filesystems (Vercel) are ephemeral; private bucket ensures only authorized users view photos.
// Keywords: supabase storage, private bucket, file upload, binary download, cleanup, service role key
const { createClient } = require('@supabase/supabase-js');
const { env } = require('./env');
const AppError = require('../utils/appError');
const logger = require('../utils/logger');

let clientInstance = null;

function getClient() {
  if (clientInstance) return clientInstance;
  if (!env.supabase.url || !env.supabase.serviceRoleKey) {
    throw AppError.serviceUnavailable(
      'Private file storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }
  clientInstance = createClient(env.supabase.url, env.supabase.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return clientInstance;
}

// Async because uploading a binary buffer to Supabase Storage is a remote HTTPS request.
// Keywords: async, await, storage upload
async function uploadFile(objectKey, buffer, contentType) {
  const client = getClient();
  const { error } = await client.storage.from(env.supabase.bucket).upload(objectKey, buffer, {
    contentType,
    upsert: false,
  });

  if (error) {
    logger.error('Supabase storage upload failed', { objectKey, error: error.message });
    throw AppError.internal('Failed to store uploaded image.');
  }
  return objectKey;
}

// Async because downloading image bytes from Supabase returns a Blob/ArrayBuffer over HTTPS.
// Keywords: async, await, storage download, buffer
async function downloadFile(objectKey) {
  const client = getClient();
  const { data, error } = await client.storage.from(env.supabase.bucket).download(objectKey);

  if (error || !data) {
    logger.warn('Supabase storage download failed', { objectKey, error: error?.message });
    throw AppError.notFound('Image file not found.');
  }

  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

// Best-effort cleanup called after DB transaction failure or permanent complaint hard delete.
// Keywords: orphan cleanup, storage delete
async function deleteFiles(objectKeys) {
  const validKeys = (objectKeys || []).filter(Boolean);
  if (validKeys.length === 0) return;

  try {
    const client = getClient();
    const { error } = await client.storage.from(env.supabase.bucket).remove(validKeys);
    if (error) {
      logger.warn('Supabase storage cleanup failed', { keys: validKeys, error: error.message });
    }
  } catch (err) {
    logger.warn('Supabase storage cleanup exception', { keys: validKeys, error: err.message });
  }
}

module.exports = { uploadFile, downloadFile, deleteFiles };
