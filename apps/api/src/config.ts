import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 chars'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 chars'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  GOOGLE_CLIENT_ID_WEB: z.string().optional(),
  GOOGLE_CLIENT_ID_IOS: z.string().optional(),
  APPLE_BUNDLE_ID: z.string().optional(),
  USDA_API_KEY: z.string().optional(),
  ALLOW_INSECURE_DEV_COOKIES: z.enum(['true', 'false']).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const data = parsed.data;

export const config = {
  nodeEnv: data.NODE_ENV,
  isProduction: data.NODE_ENV === 'production',
  port: data.API_PORT,
  databaseUrl: data.DATABASE_URL,
  jwtAccessSecret: data.JWT_ACCESS_SECRET,
  jwtRefreshSecret: data.JWT_REFRESH_SECRET,
  corsOrigins: data.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
  googleClientIds: [data.GOOGLE_CLIENT_ID_WEB, data.GOOGLE_CLIENT_ID_IOS].filter(
    (id): id is string => Boolean(id && id.length > 0),
  ),
  appleBundleId: data.APPLE_BUNDLE_ID,
  usdaApiKey: data.USDA_API_KEY || undefined,
  secureCookies: data.ALLOW_INSECURE_DEV_COOKIES === 'true' ? false : data.NODE_ENV === 'production',
};
