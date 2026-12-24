import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { AuthProvider, User, UserRole } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { AppError } from '../../common/errors/app-error.js';
import { ensureDefaultScoringRules } from '../admin/seed.service.js';
import { verifyGoogleToken } from './google-oauth.service.js';

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function parseDurationMs(ttl: string): number {
  const match = ttl.match(/^(\d+)([smhd])$/);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const amount = Number(match[1]);
  const unitMs: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * unitMs[match[2]];
}

function sanitizeUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    authProvider: user.authProvider,
    avatarUrl: user.avatarUrl,
    virtualPoints: user.virtualPoints,
    createdAt: user.createdAt,
  };
}

async function issueTokensForUser(user: User) {
  const payload = { userId: user.id, role: user.role, email: user.email };
  const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL as SignOptions['expiresIn'],
  });
  const refreshToken = jwt.sign(
    { ...payload, jti: crypto.randomUUID() },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.REFRESH_TOKEN_TTL as SignOptions['expiresIn'] }
  );

  const expiresAt = new Date(Date.now() + parseDurationMs(env.REFRESH_TOKEN_TTL));
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt,
    },
  });

  return { accessToken, refreshToken };
}

export async function registerUser(input: { name: string; email: string; password: string }) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new AppError(
      409,
      'EMAIL_EXISTS',
      existing.passwordHash
        ? 'An account with this email already exists.'
        : 'An account with this email already exists via Google Sign-In. Continue with Google instead.'
    );
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      authProvider: AuthProvider.LOCAL,
    },
  });

  const tokens = await issueTokensForUser(user);
  return { user: sanitizeUser(user), ...tokens };
}

export async function loginUser(input: { email: string; password: string }) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }
  if (!user.passwordHash) {
    throw new AppError(401, 'GOOGLE_AUTH_ONLY', 'This account uses Google Sign-In. Please continue with Google.');
  }

  const isValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!isValid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const tokens = await issueTokensForUser(user);
  return { user: sanitizeUser(user), ...tokens };
}

export async function authenticateWithGoogle(input: { idToken?: string; accessToken?: string }) {
  const googleProfile = await verifyGoogleToken(input);

  let user = await prisma.user.findUnique({ where: { googleSub: googleProfile.sub } });
  if (!user) {
    user = await prisma.user.findUnique({ where: { email: googleProfile.email } });
  }

  if (user) {
    if (user.googleSub && user.googleSub !== googleProfile.sub) {
      throw new AppError(409, 'GOOGLE_ACCOUNT_MISMATCH', 'This email is already linked to a different Google account.');
    }
    const nextProvider = user.passwordHash ? AuthProvider.LINKED : AuthProvider.GOOGLE;
    if (!user.googleSub || user.authProvider !== nextProvider || (!user.avatarUrl && googleProfile.picture)) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleSub: googleProfile.sub,
          authProvider: nextProvider,
          avatarUrl: user.avatarUrl ?? googleProfile.picture,
        },
      });
    }
  } else {
    user = await prisma.user.create({
      data: {
        name: googleProfile.name,
        email: googleProfile.email,
        googleSub: googleProfile.sub,
        avatarUrl: googleProfile.picture,
        authProvider: AuthProvider.GOOGLE,
        passwordHash: null,
      },
    });
  }

  const tokens = await issueTokensForUser(user);
  return { user: sanitizeUser(user), ...tokens };
}

export async function getAuthProvidersConfig() {
  const adminCount = await prisma.user.count({
    where: { role: { in: [UserRole.ADMIN, UserRole.SUPER_ADMIN] } },
  });
  return {
    emailPasswordEnabled: true,
    googleEnabled: env.googleClientIds.length > 0,
    googleServerClientId: env.GOOGLE_WEB_CLIENT_ID || null,
    hasAdmin: adminCount > 0,
  };
}

export async function setupInitialAdmin(input: { name: string; email: string; password: string }) {
  const passwordHash = await bcrypt.hash(input.password, 10);

  const user = await prisma.$transaction(async (tx) => {
    // Only allow bootstrapping the first administrator when the database has zero admins.
    const adminCount = await tx.user.count({
      where: { role: { in: [UserRole.ADMIN, UserRole.SUPER_ADMIN] } },
    });
    if (adminCount > 0) {
      throw new AppError(409, 'ADMIN_ALREADY_EXISTS', 'An administrator account already exists. Please sign in.');
    }

    const existingEmail = await tx.user.findUnique({ where: { email: input.email } });
    if (existingEmail) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }

    const created = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        authProvider: AuthProvider.LOCAL,
        role: UserRole.ADMIN,
        virtualPoints: 5000,
      },
    });

    await ensureDefaultScoringRules(tx);
    await tx.adminAuditLog.create({
      data: {
        adminUserId: created.id,
        action: 'SETUP_ADMIN',
        target: created.email,
      },
    });
    return created;
  });

  const tokens = await issueTokensForUser(user);
  return { user: sanitizeUser(user), ...tokens };
}

export async function rotateRefreshToken(refreshToken: string) {
  let decoded: { userId: string };
  try {
    decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as { userId: string };
  } catch {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token is invalid or expired.');
  }

  const tokenHash = hashToken(refreshToken);
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!stored || stored.revokedAt || stored.expiresAt < new Date() || stored.userId !== decoded.userId) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh token has been revoked or expired.');
  }

  // Rotate token in a transaction so an old refresh token cannot be replayed
  await prisma.refreshToken.update({
    where: { id: stored.id },
    data: { revokedAt: new Date() },
  });

  const tokens = await issueTokensForUser(stored.user);
  return { user: sanitizeUser(stored.user), ...tokens };
}

export async function revokeRefreshTokens(userId: string, refreshToken?: string) {
  if (refreshToken) {
    await prisma.refreshToken.updateMany({
      where: { userId, tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return;
  }

  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
