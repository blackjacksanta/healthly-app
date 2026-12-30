import crypto from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { SignJWT, createRemoteJWKSet, jwtVerify } from 'jose';
import { config } from '../config.js';

export const ACCESS_COOKIE_NAME = 'healthy_access_token';
export const REFRESH_COOKIE_NAME = 'healthy_refresh_token';

const ACCESS_TTL = '7d';
const ACCESS_MAX_AGE_SEC = 7 * 24 * 60 * 60;
const REFRESH_TTL_DAYS = 365;

const accessSecretKey = new TextEncoder().encode(config.jwtAccessSecret);
const refreshSecretKey = new TextEncoder().encode(config.jwtRefreshSecret);

const googleJwks = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const appleJwks = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));

export interface AccessTokenPayload {
  sub: string;
  is_anonymous: boolean;
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: {
      id: string;
      isAnonymous: boolean;
    };
  }
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function signAccessToken(userId: string, isAnonymous: boolean): Promise<string> {
  return new SignJWT({ is_anonymous: isAnonymous })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(ACCESS_TTL)
    .sign(accessSecretKey);
}

export async function signRefreshToken(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
  const jti = crypto.randomUUID();
  const token = await new SignJWT({ jti })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(refreshSecretKey);
  return { token, expiresAt };
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload> {
  const { payload } = await jwtVerify(token, accessSecretKey);
  if (!payload.sub) {
    throw new Error('Token missing subject');
  }
  return {
    sub: payload.sub,
    is_anonymous: Boolean(payload.is_anonymous),
  };
}

export async function verifyRefreshToken(token: string): Promise<{ sub: string }> {
  const { payload } = await jwtVerify(token, refreshSecretKey);
  if (!payload.sub) {
    throw new Error('Refresh token missing subject');
  }
  return { sub: payload.sub };
}

export function setAuthCookies(reply: FastifyReply, accessToken: string, refreshToken: string): void {
  reply.setCookie(ACCESS_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure: config.secureCookies,
    sameSite: 'lax',
    path: '/',
    maxAge: ACCESS_MAX_AGE_SEC,
  });
  reply.setCookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: config.secureCookies,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: REFRESH_TTL_DAYS * 24 * 60 * 60,
  });
}

export function clearAuthCookies(reply: FastifyReply): void {
  reply.clearCookie(ACCESS_COOKIE_NAME, {
    httpOnly: true,
    secure: config.secureCookies,
    sameSite: 'lax',
    path: '/',
  });
  reply.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: config.secureCookies,
    sameSite: 'lax',
    path: '/api/auth',
  });
}

export function extractBearerToken(request: FastifyRequest): string | null {
  const header = request.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    return token.length > 0 ? token : null;
  }
  const cookieToken = request.cookies?.[ACCESS_COOKIE_NAME];
  return cookieToken && cookieToken.length > 0 ? cookieToken : null;
}

export async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const token = extractBearerToken(request);
  if (!token) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message: 'Missing access token.',
      statusCode: 401,
    });
  }

  try {
    const payload = await verifyAccessToken(token);
    request.authUser = {
      id: payload.sub,
      isAnonymous: payload.is_anonymous,
    };
  } catch {
    return reply.status(401).send({
      error: 'Unauthorized',
      message: 'Invalid or expired access token.',
      statusCode: 401,
    });
  }
}

export interface VerifiedSsoIdentity {
  providerAccountId: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  image: string | null;
}

export async function verifyGoogleIdToken(idToken: string): Promise<VerifiedSsoIdentity> {
  if (config.isProduction && config.googleClientIds.length === 0) {
    throw new Error('Google OAuth audience is not configured on the server.');
  }
  const { payload } = await jwtVerify(idToken, googleJwks, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: config.googleClientIds.length > 0 ? config.googleClientIds : undefined,
  });
  if (!payload.sub) {
    throw new Error('Google ID token missing sub');
  }
  return {
    providerAccountId: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : null,
    emailVerified: payload.email_verified === true || payload.email_verified === 'true',
    name: typeof payload.name === 'string' ? payload.name : null,
    image: typeof payload.picture === 'string' ? payload.picture : null,
  };
}

export async function verifyAppleIdentityToken(identityToken: string): Promise<VerifiedSsoIdentity> {
  if (config.isProduction && !config.appleBundleId) {
    throw new Error('Apple Bundle ID audience is not configured on the server.');
  }
  const { payload } = await jwtVerify(identityToken, appleJwks, {
    issuer: 'https://appleid.apple.com',
    audience: config.appleBundleId || undefined,
  });
  if (!payload.sub) {
    throw new Error('Apple identity token missing sub');
  }
  return {
    providerAccountId: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : null,
    emailVerified: payload.email_verified === true || payload.email_verified === 'true',
    name: null,
    image: null,
  };
}
