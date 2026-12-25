import pg, { type PoolClient, type QueryResult, type QueryResultRow } from 'pg';
import { config } from '../config.js';

const { Pool } = pg;

export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 20,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err);
});

/**
 * Execute a parameterized SQL query ($1, $2, ...).
 * Never interpolate user input into the SQL text string.
 */
export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: readonly unknown[],
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params ? [...params] : undefined);
}

/**
 * Run multiple parameterized queries inside a single transaction.
 */
export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function pingDatabase(): Promise<boolean> {
  try {
    const res = await query<{ ok: number }>('SELECT 1 AS ok');
    return res.rows[0]?.ok === 1;
  } catch (err) {
    const pgErr = err as { code?: string; message?: string };
    console.error('[db] Healthcheck ping failed:', pgErr.code ?? 'UNKNOWN', pgErr.message ?? err);
    return false;
  }
}

export async function closePool(): Promise<void> {
  await pool.end();
}
