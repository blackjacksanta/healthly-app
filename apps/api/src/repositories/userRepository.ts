import type { AuthProvider, ConsentType, UserConsent, UserSummary } from '@healthy/shared-types';
import { query, withTransaction } from '../lib/db.js';

interface UserRow {
  id: string;
  email: string | null;
  name: string | null;
  image: string | null;
  is_anonymous: boolean;
  active_mode_id: string | null;
  created_at: Date;
}

function mapUser(row: UserRow): UserSummary {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    image: row.image,
    is_anonymous: row.is_anonymous,
    active_mode_id: row.active_mode_id,
    created_at: row.created_at.toISOString(),
  };
}

export async function createAnonymousUser(): Promise<UserSummary> {
  const res = await query<UserRow>(
    `INSERT INTO users (is_anonymous)
     VALUES (true)
     RETURNING id, email, name, image, is_anonymous, active_mode_id, created_at`,
  );
  const row = res.rows[0];
  if (!row) throw new Error('Failed to create anonymous user');
  return mapUser(row);
}

export async function findUserById(userId: string): Promise<UserSummary | null> {
  const res = await query<UserRow>(
    `SELECT id, email, name, image, is_anonymous, active_mode_id, created_at
     FROM users
     WHERE id = $1 AND deleted_at IS NULL`,
    [userId],
  );
  return res.rows[0] ? mapUser(res.rows[0]) : null;
}

/**
 * Find an existing SSO user, or link/upgrade the current anonymous user (Lazy Login),
 * or create a new user + linked SSO account.
 */
export async function findOrCreateSsoUser(params: {
  provider: AuthProvider;
  providerAccountId: string;
  email: string | null;
  emailVerified?: boolean;
  name: string | null;
  image: string | null;
  upgradeAnonymousUserId?: string;
}): Promise<UserSummary> {
  return withTransaction(async (client) => {
    const existingAccount = await client.query<UserRow>(
      `SELECT u.id, u.email, u.name, u.image, u.is_anonymous, u.active_mode_id, u.created_at
       FROM accounts a
       JOIN users u ON u.id = a.user_id
       WHERE a.provider = $1 AND a.provider_account_id = $2 AND u.deleted_at IS NULL`,
      [params.provider, params.providerAccountId],
    );
    if (existingAccount.rows[0]) {
      return mapUser(existingAccount.rows[0]);
    }

    // Check if an existing user with the same verified email already exists
    if (params.email && params.emailVerified) {
      const existingByEmail = await client.query<UserRow>(
        `SELECT id, email, name, image, is_anonymous, active_mode_id, created_at
         FROM users
         WHERE email = $1 AND deleted_at IS NULL`,
        [params.email],
      );
      if (existingByEmail.rows[0]) {
        const user = existingByEmail.rows[0];
        await client.query(
          `INSERT INTO accounts (user_id, provider, provider_account_id)
           VALUES ($1, $2, $3)
           ON CONFLICT (provider, provider_account_id) DO NOTHING`,
          [user.id, params.provider, params.providerAccountId],
        );
        return mapUser(user);
      }
    }

    // Lazy login upgrade: bind SSO account to the anonymous guest user
    if (params.upgradeAnonymousUserId) {
      const upgraded = await client.query<UserRow>(
        `UPDATE users
         SET email = COALESCE($2, email),
             name = COALESCE($3, name),
             image = COALESCE($4, image),
             is_anonymous = false,
             updated_at = now()
         WHERE id = $1 AND is_anonymous = true AND deleted_at IS NULL
         RETURNING id, email, name, image, is_anonymous, active_mode_id, created_at`,
        [params.upgradeAnonymousUserId, params.email, params.name, params.image],
      );
      if (upgraded.rows[0]) {
        await client.query(
          `INSERT INTO accounts (user_id, provider, provider_account_id)
           VALUES ($1, $2, $3)`,
          [upgraded.rows[0].id, params.provider, params.providerAccountId],
        );
        return mapUser(upgraded.rows[0]);
      }
    }

    // Otherwise create a brand new user
    const created = await client.query<UserRow>(
      `INSERT INTO users (email, name, image, is_anonymous)
       VALUES ($1, $2, $3, false)
       RETURNING id, email, name, image, is_anonymous, active_mode_id, created_at`,
      [params.email, params.name, params.image],
    );
    const user = created.rows[0];
    if (!user) throw new Error('Failed to create SSO user');

    await client.query(
      `INSERT INTO accounts (user_id, provider, provider_account_id)
       VALUES ($1, $2, $3)`,
      [user.id, params.provider, params.providerAccountId],
    );
    return mapUser(user);
  });
}

export async function storeRefreshToken(params: {
  userId: string;
  tokenHash: string;
  deviceInfo: string | null;
  expiresAt: Date;
}): Promise<void> {
  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, device_info, expires_at)
     VALUES ($1, $2, $3, $4)`,
    [params.userId, params.tokenHash, params.deviceInfo, params.expiresAt.toISOString()],
  );
}

export async function findValidRefreshToken(tokenHash: string): Promise<{
  id: string;
  user_id: string;
} | null> {
  const res = await query<{ id: string; user_id: string }>(
    `SELECT id, user_id
     FROM refresh_tokens
     WHERE token_hash = $1
       AND revoked_at IS NULL
       AND expires_at > now()`,
    [tokenHash],
  );
  return res.rows[0] ?? null;
}

export async function consumeRefreshToken(tokenHash: string): Promise<{
  id: string;
  user_id: string;
} | null> {
  const res = await query<{ id: string; user_id: string }>(
    `UPDATE refresh_tokens
     SET revoked_at = now()
     WHERE token_hash = $1
       AND revoked_at IS NULL
       AND expires_at > now()
     RETURNING id, user_id`,
    [tokenHash],
  );
  return res.rows[0] ?? null;
}

export async function revokeRefreshToken(tokenHash: string): Promise<void> {
  await query(
    `UPDATE refresh_tokens
     SET revoked_at = now()
     WHERE token_hash = $1 AND revoked_at IS NULL`,
    [tokenHash],
  );
}

export async function recordUserConsent(params: {
  userId: string;
  policyVersion: string;
  consentType: ConsentType;
  isAccepted: boolean;
  ipAddress: string | null;
}): Promise<UserConsent> {
  const res = await query<{
    id: string;
    user_id: string;
    policy_version: string;
    consent_type: ConsentType;
    is_accepted: boolean;
    accepted_at: Date;
  }>(
    `INSERT INTO user_consents (user_id, policy_version, consent_type, is_accepted, ip_address)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, user_id, policy_version, consent_type, is_accepted, accepted_at`,
    [params.userId, params.policyVersion, params.consentType, params.isAccepted, params.ipAddress],
  );
  const row = res.rows[0];
  if (!row) throw new Error('Failed to insert consent');
  return {
    ...row,
    accepted_at: row.accepted_at.toISOString(),
  };
}

export async function listUserConsents(userId: string): Promise<UserConsent[]> {
  const res = await query<{
    id: string;
    user_id: string;
    policy_version: string;
    consent_type: ConsentType;
    is_accepted: boolean;
    accepted_at: Date;
  }>(
    `SELECT id, user_id, policy_version, consent_type, is_accepted, accepted_at
     FROM user_consents
     WHERE user_id = $1
     ORDER BY accepted_at DESC`,
    [userId],
  );
  return res.rows.map((r) => ({ ...r, accepted_at: r.accepted_at.toISOString() }));
}

export async function deleteUserAccountHard(userId: string): Promise<boolean> {
  const res = await query(`DELETE FROM users WHERE id = $1`, [userId]);
  return (res.rowCount ?? 0) > 0;
}
