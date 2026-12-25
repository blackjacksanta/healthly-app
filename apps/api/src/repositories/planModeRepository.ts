import type {
  EquipmentLevel,
  GoalType,
  PlanMode,
  UpdatePlanModeRequest,
} from '@healthy/shared-types';
import { query, withTransaction } from '../lib/db.js';

interface PlanModeRow {
  id: string;
  user_id: string;
  name: string;
  goal_type: GoalType;
  target_calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  workout_days_per_week: number;
  session_duration_min: number;
  equipment_level: EquipmentLevel;
  meal_count_per_day: number;
  is_pinned: boolean;
  schedule_days: number[];
  created_at: Date;
}

function mapMode(row: PlanModeRow): PlanMode {
  return {
    ...row,
    created_at: row.created_at.toISOString(),
  };
}

export async function listPlanModesByUser(userId: string): Promise<PlanMode[]> {
  const res = await query<PlanModeRow>(
    `SELECT id, user_id, name, goal_type, target_calories, protein_g, carbs_g, fat_g,
            workout_days_per_week, session_duration_min, equipment_level, meal_count_per_day,
            is_pinned, schedule_days, created_at
     FROM plan_modes
     WHERE user_id = $1
     ORDER BY is_pinned DESC, created_at DESC`,
    [userId],
  );
  return res.rows.map(mapMode);
}

export async function findPlanModeById(userId: string, modeId: string): Promise<PlanMode | null> {
  const res = await query<PlanModeRow>(
    `SELECT id, user_id, name, goal_type, target_calories, protein_g, carbs_g, fat_g,
            workout_days_per_week, session_duration_min, equipment_level, meal_count_per_day,
            is_pinned, schedule_days, created_at
     FROM plan_modes
     WHERE id = $1 AND user_id = $2`,
    [modeId, userId],
  );
  return res.rows[0] ? mapMode(res.rows[0]) : null;
}

export async function createPlanMode(params: {
  userId: string;
  name: string;
  goalType: GoalType;
  targetCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  workoutDaysPerWeek: number;
  sessionDurationMin: number;
  equipmentLevel: EquipmentLevel;
  mealCountPerDay: number;
  isPinned: boolean;
  scheduleDays: number[];
}): Promise<PlanMode> {
  return withTransaction(async (client) => {
    const res = await client.query<PlanModeRow>(
      `INSERT INTO plan_modes (
         user_id, name, goal_type, target_calories, protein_g, carbs_g, fat_g,
         workout_days_per_week, session_duration_min, equipment_level, meal_count_per_day,
         is_pinned, schedule_days
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING id, user_id, name, goal_type, target_calories, protein_g, carbs_g, fat_g,
                 workout_days_per_week, session_duration_min, equipment_level, meal_count_per_day,
                 is_pinned, schedule_days, created_at`,
      [
        params.userId,
        params.name,
        params.goalType,
        params.targetCalories,
        params.proteinG,
        params.carbsG,
        params.fatG,
        params.workoutDaysPerWeek,
        params.sessionDurationMin,
        params.equipmentLevel,
        params.mealCountPerDay,
        params.isPinned,
        params.scheduleDays,
      ],
    );
    const created = res.rows[0];
    if (!created) throw new Error('Failed to create plan mode');

    // Automatically set as active mode if user doesn't have one yet
    await client.query(
      `UPDATE users
       SET active_mode_id = COALESCE(active_mode_id, $2), updated_at = now()
       WHERE id = $1`,
      [params.userId, created.id],
    );

    return mapMode(created);
  });
}

export async function updatePlanMode(
  userId: string,
  modeId: string,
  patch: UpdatePlanModeRequest,
): Promise<PlanMode | null> {
  const existing = await findPlanModeById(userId, modeId);
  if (!existing) return null;

  const res = await query<PlanModeRow>(
    `UPDATE plan_modes
     SET name = $3,
         goal_type = $4,
         target_calories = $5,
         protein_g = $6,
         carbs_g = $7,
         fat_g = $8,
         workout_days_per_week = $9,
         session_duration_min = $10,
         equipment_level = $11,
         meal_count_per_day = $12,
         is_pinned = $13,
         schedule_days = $14
     WHERE id = $1 AND user_id = $2
     RETURNING id, user_id, name, goal_type, target_calories, protein_g, carbs_g, fat_g,
               workout_days_per_week, session_duration_min, equipment_level, meal_count_per_day,
               is_pinned, schedule_days, created_at`,
    [
      modeId,
      userId,
      patch.name ?? existing.name,
      patch.goal_type ?? existing.goal_type,
      patch.target_calories ?? existing.target_calories,
      patch.protein_g ?? existing.protein_g,
      patch.carbs_g ?? existing.carbs_g,
      patch.fat_g ?? existing.fat_g,
      patch.workout_days_per_week ?? existing.workout_days_per_week,
      patch.session_duration_min ?? existing.session_duration_min,
      patch.equipment_level ?? existing.equipment_level,
      patch.meal_count_per_day ?? existing.meal_count_per_day,
      patch.is_pinned ?? existing.is_pinned,
      patch.schedule_days ?? existing.schedule_days,
    ],
  );
  return res.rows[0] ? mapMode(res.rows[0]) : null;
}

export async function deletePlanMode(userId: string, modeId: string): Promise<boolean> {
  const res = await query(`DELETE FROM plan_modes WHERE id = $1 AND user_id = $2`, [modeId, userId]);
  return (res.rowCount ?? 0) > 0;
}

export async function setActivePlanMode(userId: string, modeId: string): Promise<boolean> {
  const res = await query(
    `UPDATE users
     SET active_mode_id = $2, updated_at = now()
     WHERE id = $1
       AND EXISTS (SELECT 1 FROM plan_modes WHERE id = $2 AND user_id = $1)`,
    [userId, modeId],
  );
  return (res.rowCount ?? 0) > 0;
}

export async function duplicatePlanMode(
  userId: string,
  sourceModeId: string,
  newName?: string,
): Promise<PlanMode | null> {
  return withTransaction(async (client) => {
    const sourceRes = await client.query<PlanModeRow>(
      `SELECT id, user_id, name, goal_type, target_calories, protein_g, carbs_g, fat_g,
              workout_days_per_week, session_duration_min, equipment_level, meal_count_per_day,
              is_pinned, schedule_days, created_at
       FROM plan_modes
       WHERE id = $1 AND user_id = $2`,
      [sourceModeId, userId],
    );
    const source = sourceRes.rows[0];
    if (!source) return null;

    const clonedRes = await client.query<PlanModeRow>(
      `INSERT INTO plan_modes (
         user_id, name, goal_type, target_calories, protein_g, carbs_g, fat_g,
         workout_days_per_week, session_duration_min, equipment_level, meal_count_per_day,
         is_pinned, schedule_days
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING id, user_id, name, goal_type, target_calories, protein_g, carbs_g, fat_g,
                 workout_days_per_week, session_duration_min, equipment_level, meal_count_per_day,
                 is_pinned, schedule_days, created_at`,
      [
        userId,
        newName ?? `${source.name} (Copy)`,
        source.goal_type,
        source.target_calories,
        source.protein_g,
        source.carbs_g,
        source.fat_g,
        source.workout_days_per_week,
        source.session_duration_min,
        source.equipment_level,
        source.meal_count_per_day,
        false,
        source.schedule_days,
      ],
    );
    const cloned = clonedRes.rows[0];
    if (!cloned) throw new Error('Failed to duplicate plan mode');

    // Clone meal templates
    await client.query(
      `INSERT INTO meal_templates (mode_id, meal_order, meal_name, target_kcal, protein_g, carbs_g, fat_g)
       SELECT $2, meal_order, meal_name, target_kcal, protein_g, carbs_g, fat_g
       FROM meal_templates
       WHERE mode_id = $1`,
      [sourceModeId, cloned.id],
    );

    // Clone workout templates & their exercises
    const workoutRes = await client.query<{ id: string; day_of_week: number; split_name: string }>(
      `SELECT id, day_of_week, split_name
       FROM workout_templates
       WHERE mode_id = $1`,
      [sourceModeId],
    );

    for (const wt of workoutRes.rows) {
      const newWtRes = await client.query<{ id: string }>(
        `INSERT INTO workout_templates (mode_id, day_of_week, split_name)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [cloned.id, wt.day_of_week, wt.split_name],
      );
      const newWtId = newWtRes.rows[0]?.id;
      if (newWtId) {
        await client.query(
          `INSERT INTO workout_exercises (template_id, exercise_name, sets, reps, rest_sec, rpe, sort_order)
           SELECT $2, exercise_name, sets, reps, rest_sec, rpe, sort_order
           FROM workout_exercises
           WHERE template_id = $1`,
          [wt.id, newWtId],
        );
      }
    }

    return mapMode(cloned);
  });
}
