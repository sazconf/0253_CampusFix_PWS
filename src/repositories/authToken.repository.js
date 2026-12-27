// AuthToken repository: manages SHA-256 hashed refresh tokens in auth_tokens table.
// Keywords: repository, prisma, auth_tokens, refresh token, revoke, rotateToken, $transaction
const { prisma } = require('../config/database');

const authTokenRepository = {
  create({ userId, tokenHash, expiresAt }, client = prisma) {
    return client.authToken.create({
      data: { userId, tokenHash, expiresAt },
    });
  },

  findByHash(tokenHash, client = prisma) {
    return client.authToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  },

  revokeByHash(tokenHash, client = prisma) {
    return client.authToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  revokeAllForUser(userId, client = prisma) {
    return client.authToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  // Atomic rotation: revokes old token ONLY if unrevoked & unexpired, then creates the replacement token.
  // Prevents race conditions where two concurrent requests try to reuse the same refresh token.
  // Keywords: $transaction, race condition prevention, token rotation
  rotateToken({ oldTokenHash, userId, newTokenHash, newExpiresAt }) {
    return prisma.$transaction(async (tx) => {
      const revoked = await tx.authToken.updateMany({
        where: {
          tokenHash: oldTokenHash,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { revokedAt: new Date() },
      });

      if (revoked.count === 0) {
        return null;
      }

      return tx.authToken.create({
        data: {
          userId,
          tokenHash: newTokenHash,
          expiresAt: newExpiresAt,
        },
      });
    });
  },
};

module.exports = authTokenRepository;
