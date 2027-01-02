import { query } from '../lib/db.js';

export interface WorkoutSetLog {
  id: string;
  user_id: string;
  log_date: string;
  exercise_name: string;
  set_number: number;
  weight_kg: number;
  reps: number;
  rpe: number | null;
  created_at: string;
}

export interface OverloadSuggestion {
  exercise_name: string;
  last_date: string | null;
  last_best_weight_kg: number | null;
  last_best_reps: number | null;
  suggested_weight_kg: number | null;
  suggested_reps: number | null;
  reason: string;
}

interface WorkoutSetLogRow {
  id: string;
  user_id: string;
  log_date: string | Date;
  exercise_name: string;
  set_number: number;
  weight_kg: string | number;
  reps: number;
  rpe: string | number | null;
  created_at: string | Date;
}

function mapSetLog(row: WorkoutSetLogRow): WorkoutSetLog {
  return {
    id: row.id,
    user_id: row.user_id,
    log_date:
      row.log_date instanceof Date
        ? row.log_date.toISOString().slice(0, 10)
        : String(row.log_date).slice(0, 10),
    exercise_name: row.exercise_name,
    set_number: row.set_number,
    weight_kg: Number(row.weight_kg),
    reps: row.reps,
    rpe: row.rpe === null ? null : Number(row.rpe),
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

export async function listWorkoutSetLogsByDate(
  userId: string,
  logDate: string,
): Promise<WorkoutSetLog[]> {
  const res = await query<WorkoutSetLogRow>(
    `SELECT id, user_id, log_date, exercise_name, set_number, weight_kg, reps, rpe, created_at
     FROM workout_set_logs
     WHERE user_id = $1 AND log_date = $2::date
     ORDER BY exercise_name ASC, set_number ASC, created_at ASC`,
    [userId, logDate],
  );
  return res.rows.map(mapSetLog);
}

export async function addWorkoutSetLog(
  userId: string,
  logDate: string,
  input: {
    exercise_name: string;
    set_number?: number;
    weight_kg: number;
    reps: number;
    rpe?: number | null;
  },
): Promise<WorkoutSetLog> {
  let setNumber = input.set_number;
  if (!setNumber) {
    const countRes = await query<{ next_set: string }>(
      `SELECT (COALESCE(MAX(set_number), 0) + 1)::text AS next_set
       FROM workout_set_logs
       WHERE user_id = $1 AND log_date = $2::date AND LOWER(exercise_name) = LOWER($3)`,
      [userId, logDate, input.exercise_name.trim()],
    );
    setNumber = Number(countRes.rows[0]?.next_set ?? 1);
  }

  const res = await query<WorkoutSetLogRow>(
    `INSERT INTO workout_set_logs (user_id, log_date, exercise_name, set_number, weight_kg, reps, rpe)
     VALUES ($1, $2::date, $3, $4, $5, $6, $7)
     RETURNING id, user_id, log_date, exercise_name, set_number, weight_kg, reps, rpe, created_at`,
    [
      userId,
      logDate,
      input.exercise_name.trim(),
      setNumber,
      input.weight_kg,
      input.reps,
      input.rpe ?? null,
    ],
  );
  const row = res.rows[0];
  if (!row) throw new Error('Failed to create workout set log');
  return mapSetLog(row);
}

export async function deleteWorkoutSetLog(userId: string, id: string): Promise<boolean> {
  const res = await query(
    `DELETE FROM workout_set_logs WHERE id = $1 AND user_id = $2`,
    [id, userId],
  );
  return (res.rowCount ?? 0) > 0;
}

/**
 * Compute a Progressive Overload suggestion from the user's most recent logged session
 * for a given exercise.
 */
export async function getOverloadSuggestion(
  userId: string,
  exerciseName: string,
  excludeDate?: string,
): Promise<OverloadSuggestion> {
  const params: unknown[] = [userId, exerciseName.trim()];
  const dateFilter = excludeDate ? `AND log_date < $3::date` : '';
  if (excludeDate) params.push(excludeDate);

  const res = await query<WorkoutSetLogRow>(
    `SELECT id, user_id, log_date, exercise_name, set_number, weight_kg, reps, rpe, created_at
     FROM workout_set_logs
     WHERE user_id = $1
       AND LOWER(exercise_name) = LOWER($2)
       ${dateFilter}
     ORDER BY log_date DESC, weight_kg DESC, reps DESC
     LIMIT 10`,
    params,
  );

  if (res.rows.length === 0) {
    return {
      exercise_name: exerciseName.trim(),
      last_date: null,
      last_best_weight_kg: null,
      last_best_reps: null,
      suggested_weight_kg: null,
      suggested_reps: null,
      reason: 'ยังไม่มีประวัติท่านี้อย่างเป็นทางการ — เริ่มจากน้ำหนักที่คุมฟอร์มได้ดี 10–12 ครั้ง',
    };
  }

  const latestDate = mapSetLog(res.rows[0]!).log_date;
  const sessionSets = res.rows
    .map(mapSetLog)
    .filter((s) => s.log_date === latestDate);
  const best = sessionSets.reduce((a, b) =>
    b.weight_kg > a.weight_kg || (b.weight_kg === a.weight_kg && b.reps > a.reps) ? b : a,
  );

  // Simple double-progression rule:
  // - If achieved >= 10 reps (or RPE <= 8), suggest +2.5kg (or +1kg for light weights <15kg).
  // - Otherwise keep weight and aim for +1 rep.
  const increment = best.weight_kg === 0 ? 0 : best.weight_kg < 15 ? 1 : 2.5;
  const readyToAddWeight = best.weight_kg > 0 && best.reps >= 10 && (best.rpe === null || best.rpe <= 8.5);

  const suggestedWeight = readyToAddWeight ? best.weight_kg + increment : best.weight_kg;
  const suggestedReps = readyToAddWeight ? Math.max(8, best.reps - 2) : best.reps + 1;
  const reason = readyToAddWeight
    ? `รอบก่อน (${latestDate}) ทำได้ ${best.weight_kg} กก. × ${best.reps} ครั้ง — ลองขยับเป็น ${suggestedWeight} กก. × ${suggestedReps} ครั้ง`
    : best.weight_kg === 0
      ? `รอบก่อน (${latestDate}) ทำได้ ${best.reps} ครั้ง — รอบนี้ลองเพิ่มเป็น ${suggestedReps} ครั้ง`
      : `รอบก่อน (${latestDate}) ทำได้ ${best.weight_kg} กก. × ${best.reps} ครั้ง — คงน้ำหนักและลองเพิ่มเป็น ${suggestedReps} ครั้ง`;

  return {
    exercise_name: exerciseName.trim(),
    last_date: latestDate,
    last_best_weight_kg: best.weight_kg,
    last_best_reps: best.reps,
    suggested_weight_kg: suggestedWeight,
    suggested_reps: suggestedReps,
    reason,
  };
}
