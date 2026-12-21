const { validateImageFile, buildStorageKey, guessMimeFromKey } = require('../../src/utils/imageValidator');

const PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);
const JPEG_BUFFER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
const WEBP_BUFFER = Buffer.from('RIFF\x24\x00\x00\x00WEBP', 'binary');
const FAKE_SCRIPT = Buffer.from('<?php echo "hack"; ?>', 'utf8');

describe('Image validator utility (unit)', () => {
  test('accepts valid PNG, JPEG, and WebP buffers', () => {
    expect(validateImageFile({ buffer: PNG_BUFFER, mimetype: 'image/png', size: PNG_BUFFER.length }).extension).toBe('png');
    expect(validateImageFile({ buffer: JPEG_BUFFER, mimetype: 'image/jpeg', size: JPEG_BUFFER.length }).extension).toBe('jpg');
    expect(validateImageFile({ buffer: WEBP_BUFFER, mimetype: 'image/webp', size: WEBP_BUFFER.length }).extension).toBe('webp');
  });

  test('returns null when optional photo is omitted and throws 422 when required', () => {
    expect(validateImageFile(null, { required: false })).toBeNull();
    expect(() => validateImageFile(null, { required: true })).toThrow(/Validation failed/);
  });

  test('rejects spoofed extension with non-image magic bytes', () => {
    expect(() =>
      validateImageFile({ buffer: FAKE_SCRIPT, mimetype: 'image/jpeg', size: FAKE_SCRIPT.length })
    ).toThrow(/Validation failed/);
  });

  test('rejects oversized uploads exceeding 5 MB', () => {
    expect(() =>
      validateImageFile({ buffer: PNG_BUFFER, mimetype: 'image/png', size: 6 * 1024 * 1024 })
    ).toThrow(/Validation failed/);
  });

  test('builds UUID storage keys and guesses MIME from extension', () => {
    const key = buildStorageKey('completions', 'png');
    expect(key).toMatch(/^completions\/[0-9a-f-]{36}\.png$/);
    expect(guessMimeFromKey(key)).toBe('image/png');
    expect(guessMimeFromKey('complaints/x.webp')).toBe('image/webp');
    expect(guessMimeFromKey('complaints/x.jpg')).toBe('image/jpeg');
  });
});
