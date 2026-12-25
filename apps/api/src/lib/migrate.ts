import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withTransaction } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SQL_DIR = path.resolve(__dirname, '../../sql');

/**
 * Automatically run ordered .sql migrations from apps/api/sql/ on startup.
 * Tracks applied filenames in `schema_migrations` so migrations run only once.
 */
export async function runMigrations(): Promise<void> {
  let files: string[];
  try {
    const entries = await fs.readdir(SQL_DIR);
    files = entries.filter((name) => name.endsWith('.sql')).sort();
  } catch (err) {
    console.error(`[migrate] Unable to read SQL directory ${SQL_DIR}:`, err);
    throw err;
  }

  if (files.length === 0) {
    console.log('[migrate] No .sql migration files found.');
    return;
  }

  await withTransaction(async (client) => {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        filename TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    const appliedRes = await client.query<{ filename: string }>(
      `SELECT filename FROM schema_migrations`,
    );
    const appliedSet = new Set(appliedRes.rows.map((r) => r.filename));

    for (const file of files) {
      if (appliedSet.has(file)) {
        continue;
      }
      const sql = await fs.readFile(path.join(SQL_DIR, file), 'utf8');
      console.log(`[migrate] Applying ${file}...`);
      await client.query(sql);
      await client.query(`INSERT INTO schema_migrations (filename) VALUES ($1)`, [file]);
      console.log(`[migrate] Applied ${file} successfully.`);
    }
  });

  console.log('[migrate] Database schema is up to date.');
}
