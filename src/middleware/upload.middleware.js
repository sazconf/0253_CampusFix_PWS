// Multer multipart/form-data upload middleware using memoryStorage (never writes to serverless disk).
// Enforces 5 MB limit and 1 file per request; image magic bytes are verified in imageValidator.js.
// Keywords: multer, file upload, multipart, memoryStorage, 5mb limit, 422
const multer = require('multer');
const { env } = require('../config/env');
const AppError = require('../utils/appError');

const storage = multer.memoryStorage();

const uploader = multer({
  storage,
  limits: {
    fileSize: env.upload.maxSizeBytes,
    files: 1,
  },
});

function singlePhoto(fieldName = 'photo') {
  return (req, res, next) => {
    uploader.single(fieldName)(req, res, (err) => {
      if (!err) return next();
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(
            AppError.unprocessableEntity('Validation failed.', {
              [fieldName]: [`Photo size must not exceed ${Math.floor(env.upload.maxSizeBytes / (1024 * 1024))} MB.`],
            })
          );
        }
        return next(
          AppError.unprocessableEntity('Validation failed.', {
            [fieldName]: [err.message],
          })
        );
      }
      return next(err);
    });
  };
}

module.exports = { singlePhoto };
