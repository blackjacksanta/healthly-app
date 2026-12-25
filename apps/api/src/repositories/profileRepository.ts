import type { ActivityLevel, BiologicalSex, UpsertBaseProfileRequest, UserBaseProfile } from '@healthy/shared-types';
import { query } from '../lib/db.js';

interface ProfileRow {
  user_id: string;
  birth_date: string | Date;
  biological_sex: BiologicalSex;
  height_cm: string | number;
  current_weight_kg: string | number;
  activity_baseline: ActivityLevel;
  allergies: string[];
  dietary_restrictions: string[];
  injuries: string[];
  updated_at: Date;
}

function mapProfile(row: ProfileRow): UserBaseProfile {
  const birthDateStr =
    row.birth_date instanceof Date
      ? row.birth_date.toISOString().slice(0, 10)
      : String(row.birth_date).slice(0, 10);

  return {
    user_id: row.user_id,
    birth_date: birthDateStr,
    biological_sex: row.biological_sex,
    height_cm: Number(row.height_cm),
    current_weight_kg: Number(row.current_weight_kg),
    activity_baseline: row.activity_baseline,
    allergies: row.allergies ?? [],
    dietary_restrictions: row.dietary_restrictions ?? [],
    injuries: row.injuries ?? [],
    updated_at: row.updated_at.toISOString(),
  };
}

export async function getBaseProfile(userId: string): Promise<UserBaseProfile | null> {
  const res = await query<ProfileRow>(
    `SELECT user_id, birth_date, biological_sex, height_cm, current_weight_kg,
            activity_baseline, allergies, dietary_restrictions, injuries, updated_at
     FROM user_base_profiles
     WHERE user_id = $1`,
    [userId],
  );
  return res.rows[0] ? mapProfile(res.rows[0]) : null;
}

export async function upsertBaseProfile(
  userId: string,
  input: UpsertBaseProfileRequest,
): Promise<UserBaseProfile> {
  const res = await query<ProfileRow>(
    `INSERT INTO user_base_profiles (
       user_id, birth_date, biological_sex, height_cm, current_weight_kg,
       activity_baseline, allergies, dietary_restrictions, injuries, updated_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now())
     ON CONFLICT (user_id) DO UPDATE SET
       birth_date = EXCLUDED.birth_date,
       biological_sex = EXCLUDED.biological_sex,
       height_cm = EXCLUDED.height_cm,
       current_weight_kg = EXCLUDED.current_weight_kg,
       activity_baseline = EXCLUDED.activity_baseline,
       allergies = EXCLUDED.allergies,
       dietary_restrictions = EXCLUDED.dietary_restrictions,
       injuries = EXCLUDED.injuries,
       updated_at = now()
     RETURNING user_id, birth_date, biological_sex, height_cm, current_weight_kg,
               activity_baseline, allergies, dietary_restrictions, injuries, updated_at`,
    [
      userId,
      input.birth_date,
      input.biological_sex,
      input.height_cm,
      input.current_weight_kg,
      input.activity_baseline,
      input.allergies ?? [],
      input.dietary_restrictions ?? [],
      input.injuries ?? [],
    ],
  );
  const row = res.rows[0];
  if (!row) throw new Error('Failed to upsert base profile');
  return mapProfile(row);
}
