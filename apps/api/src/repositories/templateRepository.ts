import type { MealTemplate, WorkoutExercise, WorkoutTemplate } from '@healthy/shared-types';
import { query, withTransaction } from '../lib/db.js';

export async function listMealTemplates(userId: string, modeId: string): Promise<MealTemplate[]> {
  const res = await query<MealTemplate>(
    `SELECT mt.id, mt.mode_id, mt.meal_order, mt.meal_name, mt.target_kcal,
            mt.protein_g, mt.carbs_g, mt.fat_g
     FROM meal_templates mt
     JOIN plan_modes pm ON pm.id = mt.mode_id
     WHERE mt.mode_id = $1 AND pm.user_id = $2
     ORDER BY mt.meal_order ASC`,
    [modeId, userId],
  );
  return res.rows;
}

export async function createMealTemplate(
  userId: string,
  modeId: string,
  input: Omit<MealTemplate, 'id' | 'mode_id'>,
): Promise<MealTemplate | null> {
  const res = await query<MealTemplate>(
    `INSERT INTO meal_templates (mode_id, meal_order, meal_name, target_kcal, protein_g, carbs_g, fat_g)
     SELECT $1, $3, $4, $5, $6, $7, $8
     FROM plan_modes
     WHERE id = $1 AND user_id = $2
     RETURNING id, mode_id, meal_order, meal_name, target_kcal, protein_g, carbs_g, fat_g`,
    [
      modeId,
      userId,
      input.meal_order,
      input.meal_name,
      input.target_kcal,
      input.protein_g,
      input.carbs_g,
      input.fat_g,
    ],
  );
  return res.rows[0] ?? null;
}

export async function updateMealTemplate(
  userId: string,
  mealId: string,
  patch: Partial<Pick<MealTemplate, 'meal_name' | 'target_kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>>,
): Promise<MealTemplate | null> {
  const existing = await query<MealTemplate>(
    `SELECT mt.id, mt.mode_id, mt.meal_order, mt.meal_name, mt.target_kcal,
            mt.protein_g, mt.carbs_g, mt.fat_g
     FROM meal_templates mt
     JOIN plan_modes pm ON pm.id = mt.mode_id
     WHERE mt.id = $1 AND pm.user_id = $2`,
    [mealId, userId],
  );
  const current = existing.rows[0];
  if (!current) return null;

  const res = await query<MealTemplate>(
    `UPDATE meal_templates
     SET meal_name = $2,
         target_kcal = $3,
         protein_g = $4,
         carbs_g = $5,
         fat_g = $6
     WHERE id = $1
     RETURNING id, mode_id, meal_order, meal_name, target_kcal, protein_g, carbs_g, fat_g`,
    [
      mealId,
      patch.meal_name ?? current.meal_name,
      patch.target_kcal ?? current.target_kcal,
      patch.protein_g ?? current.protein_g,
      patch.carbs_g ?? current.carbs_g,
      patch.fat_g ?? current.fat_g,
    ],
  );
  return res.rows[0] ?? null;
}

export async function deleteMealTemplate(userId: string, mealId: string): Promise<boolean> {
  const res = await query(
    `DELETE FROM meal_templates mt
     USING plan_modes pm
     WHERE mt.id = $1 AND mt.mode_id = pm.id AND pm.user_id = $2`,
    [mealId, userId],
  );
  return (res.rowCount ?? 0) > 0;
}

export async function listWorkoutTemplates(userId: string, modeId: string): Promise<WorkoutTemplate[]> {
  const templatesRes = await query<{
    id: string;
    mode_id: string;
    day_of_week: number;
    split_name: string;
  }>(
    `SELECT wt.id, wt.mode_id, wt.day_of_week, wt.split_name
     FROM workout_templates wt
     JOIN plan_modes pm ON pm.id = wt.mode_id
     WHERE wt.mode_id = $1 AND pm.user_id = $2
     ORDER BY wt.day_of_week ASC`,
    [modeId, userId],
  );

  const templates = templatesRes.rows;
  if (templates.length === 0) return [];

  const templateIds = templates.map((t) => t.id);
  const exercisesRes = await query<{
    id: string;
    template_id: string;
    exercise_name: string;
    sets: number;
    reps: string;
    rest_sec: number;
    rpe: string | number | null;
    sort_order: number;
  }>(
    `SELECT id, template_id, exercise_name, sets, reps, rest_sec, rpe, sort_order
     FROM workout_exercises
     WHERE template_id = ANY($1::uuid[])
     ORDER BY sort_order ASC`,
    [templateIds],
  );

  const byTemplate = new Map<string, WorkoutExercise[]>();
  for (const row of exercisesRes.rows) {
    const list = byTemplate.get(row.template_id) ?? [];
    list.push({
      id: row.id,
      template_id: row.template_id,
      exercise_name: row.exercise_name,
      sets: row.sets,
      reps: row.reps,
      rest_sec: row.rest_sec,
      rpe: row.rpe === null ? null : Number(row.rpe),
      sort_order: row.sort_order,
    });
    byTemplate.set(row.template_id, list);
  }

  return templates.map((t) => ({
    ...t,
    exercises: byTemplate.get(t.id) ?? [],
  }));
}

export async function createWorkoutTemplate(
  userId: string,
  modeId: string,
  input: {
    day_of_week: number;
    split_name: string;
    exercises?: Array<{
      exercise_name: string;
      sets: number;
      reps: string;
      rest_sec?: number;
      rpe?: number | null;
      sort_order?: number;
    }>;
  },
): Promise<WorkoutTemplate | null> {
  return withTransaction(async (client) => {
    const modeCheck = await client.query<{ id: string }>(
      `SELECT id FROM plan_modes WHERE id = $1 AND user_id = $2`,
      [modeId, userId],
    );
    if (!modeCheck.rows[0]) return null;

    const wtRes = await client.query<{
      id: string;
      mode_id: string;
      day_of_week: number;
      split_name: string;
    }>(
      `INSERT INTO workout_templates (mode_id, day_of_week, split_name)
       VALUES ($1, $2, $3)
       RETURNING id, mode_id, day_of_week, split_name`,
      [modeId, input.day_of_week, input.split_name],
    );
    const wt = wtRes.rows[0];
    if (!wt) throw new Error('Failed to create workout template');

    const exercises: WorkoutExercise[] = [];
    for (const [index, ex] of (input.exercises ?? []).entries()) {
      const exRes = await client.query<{
        id: string;
        template_id: string;
        exercise_name: string;
        sets: number;
        reps: string;
        rest_sec: number;
        rpe: string | number | null;
        sort_order: number;
      }>(
        `INSERT INTO workout_exercises (template_id, exercise_name, sets, reps, rest_sec, rpe, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, template_id, exercise_name, sets, reps, rest_sec, rpe, sort_order`,
        [wt.id, ex.exercise_name, ex.sets, ex.reps, ex.rest_sec ?? 60, ex.rpe ?? null, ex.sort_order ?? index],
      );
      const inserted = exRes.rows[0];
      if (inserted) {
        exercises.push({
          ...inserted,
          rpe: inserted.rpe === null ? null : Number(inserted.rpe),
        });
      }
    }

    return { ...wt, exercises };
  });
}

export async function rescheduleWorkoutTemplate(
  userId: string,
  templateId: string,
  dayOfWeek: number,
): Promise<WorkoutTemplate | null> {
  const res = await query<{ id: string; mode_id: string; day_of_week: number; split_name: string }>(
    `UPDATE workout_templates wt
     SET day_of_week = $3
     FROM plan_modes pm
     WHERE wt.id = $1 AND wt.mode_id = pm.id AND pm.user_id = $2
     RETURNING wt.id, wt.mode_id, wt.day_of_week, wt.split_name`,
    [templateId, userId, dayOfWeek],
  );
  return res.rows[0] ?? null;
}

export async function updateWorkoutExercise(
  userId: string,
  exerciseId: string,
  patch: Partial<Pick<WorkoutExercise, 'exercise_name' | 'sets' | 'reps' | 'rest_sec' | 'rpe'>>,
): Promise<WorkoutExercise | null> {
  const existingRes = await query<{
    id: string;
    template_id: string;
    exercise_name: string;
    sets: number;
    reps: string;
    rest_sec: number;
    rpe: string | number | null;
    sort_order: number;
  }>(
    `SELECT we.id, we.template_id, we.exercise_name, we.sets, we.reps, we.rest_sec, we.rpe, we.sort_order
     FROM workout_exercises we
     JOIN workout_templates wt ON wt.id = we.template_id
     JOIN plan_modes pm ON pm.id = wt.mode_id
     WHERE we.id = $1 AND pm.user_id = $2`,
    [exerciseId, userId],
  );
  const current = existingRes.rows[0];
  if (!current) return null;

  const res = await query<{
    id: string;
    template_id: string;
    exercise_name: string;
    sets: number;
    reps: string;
    rest_sec: number;
    rpe: string | number | null;
    sort_order: number;
  }>(
    `UPDATE workout_exercises
     SET exercise_name = $2,
         sets = $3,
         reps = $4,
         rest_sec = $5,
         rpe = $6
     WHERE id = $1
     RETURNING id, template_id, exercise_name, sets, reps, rest_sec, rpe, sort_order`,
    [
      exerciseId,
      patch.exercise_name ?? current.exercise_name,
      patch.sets ?? current.sets,
      patch.reps ?? current.reps,
      patch.rest_sec ?? current.rest_sec,
      patch.rpe !== undefined ? patch.rpe : current.rpe,
    ],
  );
  const updated = res.rows[0];
  if (!updated) return null;
  return {
    ...updated,
    rpe: updated.rpe === null ? null : Number(updated.rpe),
  };
}

export async function addExerciseToWorkout(
  userId: string,
  templateId: string,
  input: {
    exercise_name: string;
    sets: number;
    reps: string;
    rest_sec?: number;
    rpe?: number | null;
  },
): Promise<WorkoutExercise | null> {
  const check = await query<{ id: string }>(
    `SELECT wt.id
     FROM workout_templates wt
     JOIN plan_modes pm ON pm.id = wt.mode_id
     WHERE wt.id = $1 AND pm.user_id = $2`,
    [templateId, userId],
  );
  if (!check.rows[0]) return null;

  const orderRes = await query<{ max_order: number | null }>(
    `SELECT MAX(sort_order) AS max_order FROM workout_exercises WHERE template_id = $1`,
    [templateId],
  );
  const nextOrder = (orderRes.rows[0]?.max_order ?? -1) + 1;

  const res = await query<{
    id: string;
    template_id: string;
    exercise_name: string;
    sets: number;
    reps: string;
    rest_sec: number;
    rpe: string | number | null;
    sort_order: number;
  }>(
    `INSERT INTO workout_exercises (template_id, exercise_name, sets, reps, rest_sec, rpe, sort_order)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, template_id, exercise_name, sets, reps, rest_sec, rpe, sort_order`,
    [templateId, input.exercise_name, input.sets, input.reps, input.rest_sec ?? 60, input.rpe ?? null, nextOrder],
  );
  const inserted = res.rows[0];
  if (!inserted) return null;
  return {
    ...inserted,
    rpe: inserted.rpe === null ? null : Number(inserted.rpe),
  };
}

export async function deleteWorkoutExercise(userId: string, exerciseId: string): Promise<boolean> {
  const res = await query(
    `DELETE FROM workout_exercises we
     USING workout_templates wt, plan_modes pm
     WHERE we.id = $1
       AND we.template_id = wt.id
       AND wt.mode_id = pm.id
       AND pm.user_id = $2`,
    [exerciseId, userId],
  );
  return (res.rowCount ?? 0) > 0;
}

export async function deleteWorkoutTemplate(userId: string, templateId: string): Promise<boolean> {
  const res = await query(
    `DELETE FROM workout_templates wt
     USING plan_modes pm
     WHERE wt.id = $1 AND wt.mode_id = pm.id AND pm.user_id = $2`,
    [templateId, userId],
  );
  return (res.rowCount ?? 0) > 0;
}

export async function replaceModeTemplates(params: {
  userId: string;
  modeId: string;
  workouts: Array<{
    day_of_week: number;
    split_name: string;
    exercises: Array<{
      exercise_name: string;
      sets: number;
      reps: string;
      rest_sec: number;
      rpe: number;
      sort_order: number;
    }>;
  }>;
  meals: Array<{
    meal_order: number;
    meal_name: string;
    target_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }>;
}): Promise<{ workouts_created: number; meals_created: number } | null> {
  return withTransaction(async (client) => {
    const modeCheck = await client.query<{ id: string }>(
      `SELECT id FROM plan_modes WHERE id = $1 AND user_id = $2`,
      [params.modeId, params.userId],
    );
    if (!modeCheck.rows[0]) return null;

    await client.query(`DELETE FROM workout_templates WHERE mode_id = $1`, [params.modeId]);
    await client.query(`DELETE FROM meal_templates WHERE mode_id = $1`, [params.modeId]);

    for (const wt of params.workouts) {
      const wtRes = await client.query<{ id: string }>(
        `INSERT INTO workout_templates (mode_id, day_of_week, split_name)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [params.modeId, wt.day_of_week, wt.split_name],
      );
      const wtId = wtRes.rows[0]?.id;
      if (!wtId) continue;

      for (const ex of wt.exercises) {
        await client.query(
          `INSERT INTO workout_exercises (template_id, exercise_name, sets, reps, rest_sec, rpe, sort_order)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [wtId, ex.exercise_name, ex.sets, ex.reps, ex.rest_sec, ex.rpe, ex.sort_order],
        );
      }
    }

    for (const meal of params.meals) {
      await client.query(
        `INSERT INTO meal_templates (mode_id, meal_order, meal_name, target_kcal, protein_g, carbs_g, fat_g)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          params.modeId,
          meal.meal_order,
          meal.meal_name,
          meal.target_kcal,
          meal.protein_g,
          meal.carbs_g,
          meal.fat_g,
        ],
      );
    }

    return {
      workouts_created: params.workouts.length,
      meals_created: params.meals.length,
    };
  });
}
