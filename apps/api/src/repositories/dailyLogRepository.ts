import type {
  CreateDailyExtraActivityRequest,
  DailyExtraActivity,
  DailyLog,
  UpsertDailyLogRequest,
} from '@healthy/shared-types';
import { query } from '../lib/db.js';

interface DailyLogRow {
  id: string;
  user_id: string;
  mode_id: string | null;
  log_date: string | Date;
  morning_weight_kg: string | number | null;
  sleep_hours: string | number | null;
  energy_level: number | null;
  actual_calories: number | null;
  actual_protein_g: number | null;
  actual_carbs_g: number | null;
  actual_fat_g: number | null;
  workout_completed: boolean;
}

function mapLog(row: DailyLogRow): DailyLog {
  return {
    id: row.id,
    user_id: row.user_id,
    mode_id: row.mode_id,
    log_date:
      row.log_date instanceof Date
        ? row.log_date.toISOString().slice(0, 10)
        : String(row.log_date).slice(0, 10),
    morning_weight_kg: row.morning_weight_kg === null ? null : Number(row.morning_weight_kg),
    sleep_hours: row.sleep_hours === null ? null : Number(row.sleep_hours),
    energy_level: row.energy_level,
    actual_calories: row.actual_calories,
    actual_protein_g: row.actual_protein_g,
    actual_carbs_g: row.actual_carbs_g,
    actual_fat_g: row.actual_fat_g,
    workout_completed: row.workout_completed,
  };
}

export async function listDailyLogs(
  userId: string,
  from?: string,
  to?: string,
): Promise<DailyLog[]> {
  if (from && to) {
    const res = await query<DailyLogRow>(
      `SELECT id, user_id, mode_id, log_date, morning_weight_kg, sleep_hours, energy_level,
              actual_calories, actual_protein_g, actual_carbs_g, actual_fat_g, workout_completed
       FROM daily_logs
       WHERE user_id = $1 AND log_date BETWEEN $2::date AND $3::date
       ORDER BY log_date DESC`,
      [userId, from, to],
    );
    return res.rows.map(mapLog);
  }

  const res = await query<DailyLogRow>(
    `SELECT id, user_id, mode_id, log_date, morning_weight_kg, sleep_hours, energy_level,
            actual_calories, actual_protein_g, actual_carbs_g, actual_fat_g, workout_completed
     FROM daily_logs
     WHERE user_id = $1
     ORDER BY log_date DESC
     LIMIT 90`,
    [userId],
  );
  return res.rows.map(mapLog);
}

export async function upsertDailyLog(
  userId: string,
  logDate: string,
  input: UpsertDailyLogRequest,
): Promise<DailyLog> {
  const res = await query<DailyLogRow>(
    `INSERT INTO daily_logs (
       user_id, mode_id, log_date, morning_weight_kg, sleep_hours, energy_level,
       actual_calories, actual_protein_g, actual_carbs_g, actual_fat_g, workout_completed
     ) VALUES ($1,$2,$3::date,$4,$5,$6,$7,$8,$9,$10,$11)
     ON CONFLICT (user_id, log_date) DO UPDATE SET
       mode_id = COALESCE(EXCLUDED.mode_id, daily_logs.mode_id),
       morning_weight_kg = COALESCE(EXCLUDED.morning_weight_kg, daily_logs.morning_weight_kg),
       sleep_hours = COALESCE(EXCLUDED.sleep_hours, daily_logs.sleep_hours),
       energy_level = COALESCE(EXCLUDED.energy_level, daily_logs.energy_level),
       actual_calories = COALESCE(EXCLUDED.actual_calories, daily_logs.actual_calories),
       actual_protein_g = COALESCE(EXCLUDED.actual_protein_g, daily_logs.actual_protein_g),
       actual_carbs_g = COALESCE(EXCLUDED.actual_carbs_g, daily_logs.actual_carbs_g),
       actual_fat_g = COALESCE(EXCLUDED.actual_fat_g, daily_logs.actual_fat_g),
       workout_completed = COALESCE(EXCLUDED.workout_completed, daily_logs.workout_completed)
     RETURNING id, user_id, mode_id, log_date, morning_weight_kg, sleep_hours, energy_level,
               actual_calories, actual_protein_g, actual_carbs_g, actual_fat_g, workout_completed`,
    [
      userId,
      input.mode_id ?? null,
      logDate,
      input.morning_weight_kg ?? null,
      input.sleep_hours ?? null,
      input.energy_level ?? null,
      input.actual_calories ?? null,
      input.actual_protein_g ?? null,
      input.actual_carbs_g ?? null,
      input.actual_fat_g ?? null,
      input.workout_completed ?? false,
    ],
  );
  const row = res.rows[0];
  if (!row) throw new Error('Failed to upsert daily log');
  return mapLog(row);
}

interface DailyExtraActivityRow {
  id: string;
  user_id: string;
  activity_date: string | Date;
  activity_name: string;
  duration_min: number | null;
  calories_burned: number;
  source: 'manual' | 'smartwatch';
  created_at: string | Date;
}

function mapExtraActivity(row: DailyExtraActivityRow): DailyExtraActivity {
  return {
    id: row.id,
    user_id: row.user_id,
    activity_date:
      row.activity_date instanceof Date
        ? row.activity_date.toISOString().slice(0, 10)
        : String(row.activity_date).slice(0, 10),
    activity_name: row.activity_name,
    duration_min: row.duration_min,
    calories_burned: row.calories_burned,
    source: row.source,
    created_at:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export async function listExtraActivitiesByDate(
  userId: string,
  activityDate: string,
): Promise<DailyExtraActivity[]> {
  const res = await query<DailyExtraActivityRow>(
    `SELECT id, user_id, activity_date, activity_name, duration_min, calories_burned, source, created_at
     FROM daily_extra_activities
     WHERE user_id = $1 AND activity_date = $2::date
     ORDER BY created_at DESC`,
    [userId, activityDate],
  );
  return res.rows.map(mapExtraActivity);
}

export async function createExtraActivity(
  userId: string,
  activityDate: string,
  input: CreateDailyExtraActivityRequest,
): Promise<DailyExtraActivity> {
  const res = await query<DailyExtraActivityRow>(
    `INSERT INTO daily_extra_activities (
       user_id, activity_date, activity_name, duration_min, calories_burned, source
     ) VALUES ($1, $2::date, $3, $4, $5, $6)
     RETURNING id, user_id, activity_date, activity_name, duration_min, calories_burned, source, created_at`,
    [
      userId,
      activityDate,
      input.activity_name.trim(),
      input.duration_min ?? null,
      input.calories_burned,
      input.source ?? 'manual',
    ],
  );
  const row = res.rows[0];
  if (!row) throw new Error('Failed to create extra activity');
  return mapExtraActivity(row);
}

export async function deleteExtraActivity(
  userId: string,
  activityId: string,
): Promise<boolean> {
  const res = await query(
    `DELETE FROM daily_extra_activities
     WHERE id = $1 AND user_id = $2`,
    [activityId, userId],
  );
  return (res.rowCount ?? 0) > 0;
}
