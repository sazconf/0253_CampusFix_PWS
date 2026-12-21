const { hashPassword, comparePassword } = require('../../src/utils/password');
const { signAccessToken, verifyAccessToken, generateOpaqueToken, hashToken } = require('../../src/utils/jwt');

describe('Password & JWT utilities (unit)', () => {
  test('hashes passwords with bcrypt and verifies match/mismatch', async () => {
    const hash = await hashPassword('StrongPassword123');
    expect(hash).toMatch(/^\$2[aby]\$/);
    expect(await comparePassword('StrongPassword123', hash)).toBe(true);
    expect(await comparePassword('WrongPassword', hash)).toBe(false);
  });

  test('signs and verifies JWT access tokens with expected claims', () => {
    const token = signAccessToken({ id: 7, role: 'ADMIN', email: 'admin@umy.ac.id' });
    const payload = verifyAccessToken(token);
    expect(payload.sub).toBe('7');
    expect(payload.role).toBe('ADMIN');
    expect(payload.email).toBe('admin@umy.ac.id');
  });

  test('rejects tampered JWT tokens with HTTP 401 AppError', () => {
    const token = signAccessToken({ id: 1, role: 'REPORTER', email: 'rep@umy.ac.id' });
    expect(() => verifyAccessToken(`${token}tampered`)).toThrow(/Invalid access token/);
  });

  test('generates opaque refresh tokens and deterministic SHA-256 hashes', () => {
    const raw1 = generateOpaqueToken();
    const raw2 = generateOpaqueToken();
    expect(raw1).toHaveLength(64);
    expect(raw1).not.toBe(raw2);
    expect(hashToken(raw1)).toHaveLength(64);
    expect(hashToken(raw1)).toBe(hashToken(raw1));
  });
});
