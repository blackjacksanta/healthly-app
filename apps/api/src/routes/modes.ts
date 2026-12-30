import {
  calculateHealthMetrics,
  generateMealPlan,
  generateWorkoutPlan,
} from '@healthy/health-engine';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../lib/auth.js';
import {
  createPlanMode,
  deletePlanMode,
  duplicatePlanMode,
  findPlanModeById,
  listPlanModesByUser,
  setActivePlanMode,
  updatePlanMode,
} from '../repositories/planModeRepository.js';
import { getBaseProfile } from '../repositories/profileRepository.js';
import { replaceModeTemplates } from '../repositories/templateRepository.js';

const createModeSchema = z.object({
  name: z.string().min(1).max(80),
  goal_type: z.enum(['cut', 'bulk', 'maintain', 'recomp']),
  target_calories: z.number().int().min(1000).max(8000).optional(),
  protein_g: z.number().int().min(20).max(500).optional(),
  carbs_g: z.number().int().min(0).max(1000).optional(),
  fat_g: z.number().int().min(20).max(400).optional(),
  workout_days_per_week: z.number().int().min(0).max(7),
  session_duration_min: z.number().int().min(10).max(240),
  equipment_level: z.enum([
    'full_gym',
    'commercial_basic',
    'dumbbell_home',
    'barbell_home',
    'kettlebell',
    'resistance_bands',
    'cardio_only',
    'bodyweight',
  ]),
  meal_count_per_day: z.number().int().min(1).max(8),
  is_pinned: z.boolean().optional(),
  schedule_days: z.array(z.number().int().min(1).max(7)).optional(),
});

const updateModeSchema = createModeSchema.partial();

const duplicateSchema = z.object({
  name: z.string().min(1).max(80).optional(),
});

const pinSchema = z.object({
  is_pinned: z.boolean(),
});

export async function modeRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireAuth);

  // Reject malformed UUID path params with 400 instead of PG 22P02 -> 500
  app.addHook('preHandler', async (request, reply) => {
    const params = request.params as { id?: string } | undefined;
    if (params?.id && !z.string().uuid().safeParse(params.id).success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid mode ID format.',
        statusCode: 400,
      });
    }
  });

  app.get('/api/modes', async (request, reply) => {
    const modes = await listPlanModesByUser(request.authUser!.id);
    return reply.send({ modes });
  });

  app.post('/api/modes', async (request, reply) => {
    const parsed = createModeSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid plan mode payload.',
        statusCode: 400,
      });
    }

    const userId = request.authUser!.id;
    let { target_calories, protein_g, carbs_g, fat_g } = parsed.data;

    // Auto-calculate from base profile when omitted
    if (
      target_calories === undefined ||
      protein_g === undefined ||
      carbs_g === undefined ||
      fat_g === undefined
    ) {
      const profile = await getBaseProfile(userId);
      if (!profile) {
        return reply.status(400).send({
          error: 'Bad Request',
          message:
            'Provide target_calories and macros explicitly, or complete your base profile first.',
          statusCode: 400,
        });
      }
      const metrics = calculateHealthMetrics({
        birth_date: profile.birth_date,
        biological_sex: profile.biological_sex,
        height_cm: profile.height_cm,
        current_weight_kg: profile.current_weight_kg,
        activity_baseline: profile.activity_baseline,
        goal_type: parsed.data.goal_type,
      });
      target_calories ??= metrics.target_calories;
      protein_g ??= metrics.protein_g;
      carbs_g ??= metrics.carbs_g;
      fat_g ??= metrics.fat_g;
    }

    const mode = await createPlanMode({
      userId,
      name: parsed.data.name,
      goalType: parsed.data.goal_type,
      targetCalories: target_calories,
      proteinG: protein_g,
      carbsG: carbs_g,
      fatG: fat_g,
      workoutDaysPerWeek: parsed.data.workout_days_per_week,
      sessionDurationMin: parsed.data.session_duration_min,
      equipmentLevel: parsed.data.equipment_level,
      mealCountPerDay: parsed.data.meal_count_per_day,
      isPinned: parsed.data.is_pinned ?? false,
      scheduleDays: parsed.data.schedule_days ?? [],
    });

    // Auto-design starter workout & meal templates like an online trainer
    const profile = await getBaseProfile(userId);
    const workouts = generateWorkoutPlan({
      goal_type: mode.goal_type,
      workout_days_per_week: mode.workout_days_per_week,
      session_duration_min: mode.session_duration_min,
      equipment_level: mode.equipment_level,
      schedule_days: mode.schedule_days,
      injuries: profile?.injuries ?? [],
    });
    const meals = generateMealPlan({
      target_calories: mode.target_calories,
      protein_g: mode.protein_g,
      carbs_g: mode.carbs_g,
      fat_g: mode.fat_g,
      meal_count_per_day: mode.meal_count_per_day,
      allergies: profile?.allergies ?? [],
      dietary_restrictions: profile?.dietary_restrictions ?? [],
    });
    await replaceModeTemplates({ userId, modeId: mode.id, workouts, meals });

    return reply.status(201).send({ mode });
  });

  /**
   * Re-generate tailored workout & meal templates for an existing plan mode.
   * Accepts optional `equipment_levels` array for flexible multi-location plans.
   */
  app.post<{ Params: { id: string } }>('/api/modes/:id/generate-plan', async (request, reply) => {
    const userId = request.authUser!.id;
    const mode = await findPlanModeById(userId, request.params.id);
    if (!mode) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Plan mode not found.',
        statusCode: 404,
      });
    }

    const bodySchema = z
      .object({
        equipment_levels: z
          .array(
            z.enum([
              'full_gym',
              'commercial_basic',
              'dumbbell_home',
              'barbell_home',
              'kettlebell',
              'resistance_bands',
              'cardio_only',
              'bodyweight',
            ]),
          )
          .min(1)
          .optional(),
      })
      .optional();
    const bodyParsed = bodySchema.safeParse(request.body);
    if (!bodyParsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid equipment_levels payload.',
        statusCode: 400,
      });
    }
    const equipmentLevels = bodyParsed.data?.equipment_levels;

    const profile = await getBaseProfile(userId);
    const workouts = generateWorkoutPlan({
      goal_type: mode.goal_type,
      workout_days_per_week: mode.workout_days_per_week,
      session_duration_min: mode.session_duration_min,
      equipment_level: mode.equipment_level,
      equipment_levels: equipmentLevels,
      schedule_days: mode.schedule_days,
      injuries: profile?.injuries ?? [],
    });
    const meals = generateMealPlan({
      target_calories: mode.target_calories,
      protein_g: mode.protein_g,
      carbs_g: mode.carbs_g,
      fat_g: mode.fat_g,
      meal_count_per_day: mode.meal_count_per_day,
      allergies: profile?.allergies ?? [],
      dietary_restrictions: profile?.dietary_restrictions ?? [],
    });

    const summary = await replaceModeTemplates({ userId, modeId: mode.id, workouts, meals });
    return reply.send({ mode_id: mode.id, ...summary });
  });

  app.get<{ Params: { id: string } }>('/api/modes/:id', async (request, reply) => {
    const mode = await findPlanModeById(request.authUser!.id, request.params.id);
    if (!mode) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Plan mode not found.',
        statusCode: 404,
      });
    }
    return reply.send({ mode });
  });

  app.patch<{ Params: { id: string } }>('/api/modes/:id', async (request, reply) => {
    const parsed = updateModeSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid plan mode update payload.',
        statusCode: 400,
      });
    }
    const mode = await updatePlanMode(request.authUser!.id, request.params.id, parsed.data);
    if (!mode) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Plan mode not found.',
        statusCode: 404,
      });
    }
    return reply.send({ mode });
  });

  app.delete<{ Params: { id: string } }>('/api/modes/:id', async (request, reply) => {
    const deleted = await deletePlanMode(request.authUser!.id, request.params.id);
    if (!deleted) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Plan mode not found.',
        statusCode: 404,
      });
    }
    return reply.status(204).send();
  });

  app.post<{ Params: { id: string } }>('/api/modes/:id/duplicate', async (request, reply) => {
    const parsed = duplicateSchema.safeParse(request.body ?? {});
    const newName = parsed.success ? parsed.data.name : undefined;
    const mode = await duplicatePlanMode(request.authUser!.id, request.params.id, newName);
    if (!mode) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Source plan mode not found.',
        statusCode: 404,
      });
    }
    return reply.status(201).send({ mode });
  });

  app.post<{ Params: { id: string } }>('/api/modes/:id/pin', async (request, reply) => {
    const parsed = pinSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'is_pinned boolean is required.',
        statusCode: 400,
      });
    }
    const mode = await updatePlanMode(request.authUser!.id, request.params.id, {
      is_pinned: parsed.data.is_pinned,
    });
    if (!mode) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Plan mode not found.',
        statusCode: 404,
      });
    }
    return reply.send({ mode });
  });

  app.post<{ Params: { id: string } }>('/api/modes/:id/activate', async (request, reply) => {
    const ok = await setActivePlanMode(request.authUser!.id, request.params.id);
    if (!ok) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Plan mode not found.',
        statusCode: 404,
      });
    }
    return reply.send({ active_mode_id: request.params.id });
  });
}
