// Image upload validator: checks file size (<= 5 MB), declared MIME type, AND actual file magic bytes.
// Why: Declared extensions/MIME types can be spoofed; magic-byte inspection blocks fake executable uploads.
// Keywords: image validation, magic bytes, mime type, file upload security, jpeg, png, webp, uuid
const crypto = require('crypto');
const { env } = require('../config/env');
const AppError = require('./appError');

const MIME_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

// Inspects binary header bytes to verify the real image format (JPEG, PNG, or WebP).
// Keywords: detectImageMime, magic bytes, file signature
function detectImageMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: RIFF....WEBP
  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') {
    return 'image/webp';
  }

  return null;
}

function validateImageFile(file, { required = false, fieldName = 'photo' } = {}) {
  if (!file) {
    if (required) {
      throw AppError.unprocessableEntity('Validation failed.', {
        [fieldName]: ['Photo upload is required.'],
      });
    }
    return null;
  }

  if (file.size > env.upload.maxSizeBytes) {
    throw AppError.unprocessableEntity('Validation failed.', {
      [fieldName]: [`Photo size must not exceed ${Math.floor(env.upload.maxSizeBytes / (1024 * 1024))} MB.`],
    });
  }

  if (!env.upload.allowedMimeTypes.includes(file.mimetype)) {
    throw AppError.unprocessableEntity('Validation failed.', {
      [fieldName]: ['Photo must be a JPEG, PNG, or WebP image.'],
    });
  }

  const detectedMime = detectImageMime(file.buffer);
  if (!detectedMime || !env.upload.allowedMimeTypes.includes(detectedMime)) {
    throw AppError.unprocessableEntity('Validation failed.', {
      [fieldName]: ['Uploaded file content is not a valid JPEG, PNG, or WebP image.'],
    });
  }

  return {
    mimeType: detectedMime,
    extension: MIME_EXTENSIONS[detectedMime],
    buffer: file.buffer,
  };
}

// Generates a randomized UUID storage key to prevent path traversal and filename collisions.
// Keywords: uuid filename, path traversal prevention, storage key
function buildStorageKey(folder, extension) {
  const safeFolder = folder === 'completions' ? 'completions' : 'complaints';
  return `${safeFolder}/${crypto.randomUUID()}.${extension}`;
}

function guessMimeFromKey(key) {
  const lower = String(key || '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

module.exports = { detectImageMime, validateImageFile, buildStorageKey, guessMimeFromKey };
