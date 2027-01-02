import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  extractBearerToken,
  hashToken,
  requireAuth,
  setAuthCookies,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyAppleIdentityToken,
  verifyGoogleIdToken,
  verifyRefreshToken,
} from '../lib/auth.js';
import { createRateLimiter } from '../lib/rateLimit.js';
import {
  consumeRefreshToken,
  createAnonymousUser,
  findOrCreateSsoUser,
  findUserById,
  revokeRefreshToken,
  storeRefreshToken,
} from '../repositories/userRepository.js';

const ssoBodySchema = z.object({
  id_token: z.string().min(10),
  name: z.string().max(120).optional(),
});

const unifiedSsoBodySchema = z.object({
  provider: z.enum(['google', 'apple']),
  id_token: z.string().min(10),
  name: z.string().max(120).optional(),
});

const refreshBodySchema = z.object({
  refresh_token: z.string().min(10).optional(),
});

async function issueSession(params: {
  user: {
    id: string;
    email: string | null;
    name: string | null;
    image: string | null;
    is_anonymous: boolean;
    active_mode_id: string | null;
  };
  deviceInfo: string | null;
}) {
  const accessToken = await signAccessToken(params.user.id, params.user.is_anonymous);
  const { token: refreshToken, expiresAt } = await signRefreshToken(params.user.id);
  await storeRefreshToken({
    userId: params.user.id,
    tokenHash: hashToken(refreshToken),
    deviceInfo: params.deviceInfo,
    expiresAt,
  });
  return { accessToken, refreshToken };
}

async function getOptionalAnonymousUserId(request: Parameters<typeof extractBearerToken>[0]): Promise<string | undefined> {
  const token = extractBearerToken(request);
  if (!token) return undefined;
  try {
    const payload = await verifyAccessToken(token);
    return payload.is_anonymous ? payload.sub : undefined;
  } catch {
    return undefined;
  }
}

export async function authRoutes(app: FastifyInstance): Promise<void> {
  /**
   * Create a Guest / Anonymous session for lazy-login onboarding.
   */
  const guestRateLimit = createRateLimiter({ name: 'auth-guest', max: 10, windowMs: 60_000 });
  app.post('/api/auth/guest', { preHandler: guestRateLimit }, async (request, reply) => {
    const user = await createAnonymousUser();
    const deviceInfo = request.headers['user-agent'] ?? null;
    const { accessToken, refreshToken } = await issueSession({ user, deviceInfo });

    setAuthCookies(reply, accessToken, refreshToken);
    return reply.status(201).send({
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
        is_anonymous: user.is_anonymous,
        active_mode_id: user.active_mode_id,
      },
    });
  });

  /**
   * Unified SSO endpoint (Google & Sign in with Apple).
   * Automatically upgrades an anonymous guest session when Bearer/Cookie is present.
   */
  app.post('/api/auth/sso', async (request, reply) => {
    const parsed = unifiedSsoBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'provider (google | apple) and id_token are required.',
        statusCode: 400,
      });
    }

    let identity;
    try {
      identity =
        parsed.data.provider === 'google'
          ? await verifyGoogleIdToken(parsed.data.id_token)
          : await verifyAppleIdentityToken(parsed.data.id_token);
    } catch {
      return reply.status(401).send({
        error: 'Unauthorized',
        message: `Invalid ${parsed.data.provider} ID token.`,
        statusCode: 401,
      });
    }

    const upgradeAnonymousUserId = await getOptionalAnonymousUserId(request);
    const user = await findOrCreateSsoUser({
      provider: parsed.data.provider,
      providerAccountId: identity.providerAccountId,
      email: identity.email,
      emailVerified: identity.emailVerified,
      name: parsed.data.name ?? identity.name,
      image: identity.image,
      upgradeAnonymousUserId,
    });

    const deviceInfo = request.headers['user-agent'] ?? null;
    const { accessToken, refreshToken } = await issueSession({ user, deviceInfo });
    setAuthCookies(reply, accessToken, refreshToken);

    return reply.send({
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
        is_anonymous: user.is_anonymous,
        active_mode_id: user.active_mode_id,
      },
    });
  });

  /**
   * Google Sign-In (Web & iOS). Automatically upgrades anonymous session if Bearer/Cookie present.
   */
  app.post('/api/auth/google', async (request, reply) => {
    const parsed = ssoBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'id_token is required.',
        statusCode: 400,
      });
    }

    let identity;
    try {
      identity = await verifyGoogleIdToken(parsed.data.id_token);
    } catch {
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'Invalid Google ID token.',
        statusCode: 401,
      });
    }

    const upgradeAnonymousUserId = await getOptionalAnonymousUserId(request);
    const user = await findOrCreateSsoUser({
      provider: 'google',
      providerAccountId: identity.providerAccountId,
      email: identity.email,
      emailVerified: identity.emailVerified,
      name: parsed.data.name ?? identity.name,
      image: identity.image,
      upgradeAnonymousUserId,
    });

    const deviceInfo = request.headers['user-agent'] ?? null;
    const { accessToken, refreshToken } = await issueSession({ user, deviceInfo });
    setAuthCookies(reply, accessToken, refreshToken);

    return reply.send({
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
        is_anonymous: user.is_anonymous,
        active_mode_id: user.active_mode_id,
      },
    });
  });

  /**
   * Sign in with Apple (iOS App Store Guideline 4.8).
   */
  app.post('/api/auth/apple', async (request, reply) => {
    const parsed = ssoBodySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'id_token is required.',
        statusCode: 400,
      });
    }

    let identity;
    try {
      identity = await verifyAppleIdentityToken(parsed.data.id_token);
    } catch {
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'Invalid Apple identity token.',
        statusCode: 401,
      });
    }

    const upgradeAnonymousUserId = await getOptionalAnonymousUserId(request);
    const user = await findOrCreateSsoUser({
      provider: 'apple',
      providerAccountId: identity.providerAccountId,
      email: identity.email,
      emailVerified: identity.emailVerified,
      name: parsed.data.name ?? identity.name,
      image: identity.image,
      upgradeAnonymousUserId,
    });

    const deviceInfo = request.headers['user-agent'] ?? null;
    const { accessToken, refreshToken } = await issueSession({ user, deviceInfo });
    setAuthCookies(reply, accessToken, refreshToken);

    return reply.send({
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
        is_anonymous: user.is_anonymous,
        active_mode_id: user.active_mode_id,
      },
    });
  });

  /**
   * Rotate Refresh Token and issue new Access Token.
   */
  app.post('/api/auth/refresh', async (request, reply) => {
    const parsed = refreshBodySchema.safeParse(request.body ?? {});
    const incomingToken =
      (parsed.success ? parsed.data.refresh_token : undefined) ??
      request.cookies?.[REFRESH_COOKIE_NAME];

    if (!incomingToken) {
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'Missing refresh token.',
        statusCode: 401,
      });
    }

    try {
      await verifyRefreshToken(incomingToken);
    } catch {
      clearAuthCookies(reply);
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'Invalid or expired refresh token.',
        statusCode: 401,
      });
    }

    const tokenHash = hashToken(incomingToken);
    const stored = await consumeRefreshToken(tokenHash);
    if (!stored) {
      clearAuthCookies(reply);
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'Refresh token revoked or expired.',
        statusCode: 401,
      });
    }

    const user = await findUserById(stored.user_id);
    if (!user) {
      clearAuthCookies(reply);
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'User not found.',
        statusCode: 401,
      });
    }

    const deviceInfo = request.headers['user-agent'] ?? null;
    const { accessToken, refreshToken } = await issueSession({ user, deviceInfo });
    setAuthCookies(reply, accessToken, refreshToken);

    return reply.send({
      access_token: accessToken,
      refresh_token: refreshToken,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
        is_anonymous: user.is_anonymous,
        active_mode_id: user.active_mode_id,
      },
    });
  });

  app.post('/api/auth/logout', async (request, reply) => {
    const parsed = refreshBodySchema.safeParse(request.body ?? {});
    const incomingToken =
      (parsed.success ? parsed.data.refresh_token : undefined) ??
      request.cookies?.[REFRESH_COOKIE_NAME];

    if (incomingToken) {
      await revokeRefreshToken(hashToken(incomingToken));
    }
    clearAuthCookies(reply);
    return reply.status(204).send();
  });

  app.get('/api/auth/me', { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.authUser!.id;
    const user = await findUserById(userId);
    if (!user) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'User not found.',
        statusCode: 404,
      });
    }
    return reply.send({ user });
  });
}
