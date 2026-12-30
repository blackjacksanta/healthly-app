import { rebalanceRemainingMeals } from '@healthy/health-engine';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../lib/auth.js';
import { findPlanModeById } from '../repositories/planModeRepository.js';
import { findUserById } from '../repositories/userRepository.js';
import {
  addExerciseToWorkout,
  createMealTemplate,
  createWorkoutTemplate,
  deleteMealTemplate,
  deleteWorkoutExercise,
  deleteWorkoutTemplate,
  listMealTemplates,
  listWorkoutTemplates,
  rescheduleWorkoutTemplate,
  updateMealTemplate,
  updateWorkoutExercise,
} from '../repositories/templateRepository.js';

const createMealSchema = z.object({
  meal_order: z.number().int().min(1).max(10),
  meal_name: z.string().min(1).max(120),
  target_kcal: z.number().int().min(0).max(5000),
  protein_g: z.number().int().min(0).max(400),
  carbs_g: z.number().int().min(0).max(600),
  fat_g: z.number().int().min(0).max(300),
});

const patchMealSchema = createMealSchema.omit({ meal_order: true }).partial();

const rebalanceSchema = z.object({
  mode_id: z.string().uuid().optional(),
  consumed: z.object({
    calories: z.number().min(0),
    protein_g: z.number().min(0),
    carbs_g: z.number().min(0),
    fat_g: z.number().min(0),
  }),
  completed_meal_orders: z.array(z.number().int().min(1)).default([]),
});

const createWorkoutSchema = z.object({
  day_of_week: z.number().int().min(1).max(7),
  split_name: z.string().min(1).max(120),
  exercises: z
    .array(
      z.object({
        exercise_name: z.string().min(1).max(120),
        sets: z.number().int().min(1).max(20),
        reps: z.string().min(1).max(40),
        rest_sec: z.number().int().min(0).max(600).optional(),
        rpe: z.number().min(1).max(10).nullable().optional(),
        sort_order: z.number().int().min(0).optional(),
      }),
    )
    .optional(),
});

const rescheduleSchema = z.object({
  day_of_week: z.number().int().min(1).max(7),
});

const patchExerciseSchema = z.object({
  exercise_name: z.string().min(1).max(120).optional(),
  sets: z.number().int().min(1).max(20).optional(),
  reps: z.string().min(1).max(40).optional(),
  rest_sec: z.number().int().min(0).max(600).optional(),
  rpe: z.number().min(1).max(10).nullable().optional(),
});

export async function planRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireAuth);

  // Reject malformed UUID path params with 400 instead of PG 22P02 -> 500
  app.addHook('preHandler', async (request, reply) => {
    const params = request.params as Record<string, string | undefined> | undefined;
    if (!params) return;
    for (const key of ['id', 'mealId', 'templateId', 'exerciseId']) {
      const value = params[key];
      if (value && !z.string().uuid().safeParse(value).success) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: `Invalid ${key} format.`,
          statusCode: 400,
        });
      }
    }
  });

  // --- Meals ---
  app.get<{ Params: { id: string } }>('/api/modes/:id/meals', async (request, reply) => {
    const meals = await listMealTemplates(request.authUser!.id, request.params.id);
    return reply.send({ meals });
  });

  app.post<{ Params: { id: string } }>('/api/modes/:id/meals', async (request, reply) => {
    const parsed = createMealSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid meal template payload.',
        statusCode: 400,
      });
    }
    const meal = await createMealTemplate(request.authUser!.id, request.params.id, parsed.data);
    if (!meal) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Plan mode not found.',
        statusCode: 404,
      });
    }
    return reply.status(201).send({ meal });
  });

  app.patch<{ Params: { mealId: string } }>('/api/meals/:mealId', async (request, reply) => {
    const parsed = patchMealSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid meal swap/update payload.',
        statusCode: 400,
      });
    }
    const meal = await updateMealTemplate(request.authUser!.id, request.params.mealId, parsed.data);
    if (!meal) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Meal template not found.',
        statusCode: 404,
      });
    }
    return reply.send({ meal });
  });

  app.delete<{ Params: { mealId: string } }>('/api/meals/:mealId', async (request, reply) => {
    const deleted = await deleteMealTemplate(request.authUser!.id, request.params.mealId);
    if (!deleted) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Meal template not found.',
        statusCode: 404,
      });
    }
    return reply.status(204).send();
  });

  app.post<{ Params: { id: string } }>('/api/modes/:id/meals/rebalance', async (request, reply) => {
    const parsed = rebalanceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid rebalance payload.',
        statusCode: 400,
      });
    }

    const userId = request.authUser!.id;
    const mode = await findPlanModeById(userId, request.params.id);
    if (!mode) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Plan mode not found.',
        statusCode: 404,
      });
    }

    const meals = await listMealTemplates(userId, mode.id);
    const completedSet = new Set(parsed.data.completed_meal_orders);
    const remainingMeals = meals.filter((m) => !completedSet.has(m.meal_order));

    const result = rebalanceRemainingMeals({
      daily_target: {
        calories: mode.target_calories,
        protein_g: mode.protein_g,
        carbs_g: mode.carbs_g,
        fat_g: mode.fat_g,
      },
      consumed: parsed.data.consumed,
      remaining_meals: remainingMeals,
    });

    return reply.send(result);
  });

  /**
   * Convenience endpoint to rebalance remaining meals for the user's active mode (or specified mode_id).
   */
  app.post('/api/logs/meal/rebalance', async (request, reply) => {
    const parsed = rebalanceSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid rebalance payload.',
        statusCode: 400,
      });
    }

    const userId = request.authUser!.id;
    let modeId = parsed.data.mode_id;
    if (!modeId) {
      const user = await findUserById(userId);
      modeId = user?.active_mode_id ?? undefined;
    }

    if (!modeId) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Provide mode_id or activate a plan mode first.',
        statusCode: 400,
      });
    }

    const mode = await findPlanModeById(userId, modeId);
    if (!mode) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Plan mode not found.',
        statusCode: 404,
      });
    }

    const meals = await listMealTemplates(userId, mode.id);
    const completedSet = new Set(parsed.data.completed_meal_orders);
    const remainingMeals = meals.filter((m) => !completedSet.has(m.meal_order));

    const result = rebalanceRemainingMeals({
      daily_target: {
        calories: mode.target_calories,
        protein_g: mode.protein_g,
        carbs_g: mode.carbs_g,
        fat_g: mode.fat_g,
      },
      consumed: parsed.data.consumed,
      remaining_meals: remainingMeals,
    });

    return reply.send({ mode_id: mode.id, ...result });
  });

  // --- Workouts ---
  app.get<{ Params: { id: string } }>('/api/modes/:id/workouts', async (request, reply) => {
    const workouts = await listWorkoutTemplates(request.authUser!.id, request.params.id);
    return reply.send({ workouts });
  });

  app.post<{ Params: { id: string } }>('/api/modes/:id/workouts', async (request, reply) => {
    const parsed = createWorkoutSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid workout template payload.',
        statusCode: 400,
      });
    }
    const workout = await createWorkoutTemplate(request.authUser!.id, request.params.id, parsed.data);
    if (!workout) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Plan mode not found.',
        statusCode: 404,
      });
    }
    return reply.status(201).send({ workout });
  });

  app.patch<{ Params: { templateId: string } }>(
    '/api/workouts/:templateId/reschedule',
    async (request, reply) => {
      const parsed = rescheduleSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'day_of_week (1..7) is required.',
          statusCode: 400,
        });
      }
      const workout = await rescheduleWorkoutTemplate(
        request.authUser!.id,
        request.params.templateId,
        parsed.data.day_of_week,
      );
      if (!workout) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Workout template not found.',
          statusCode: 404,
        });
      }
      return reply.send({ workout });
    },
  );

  app.patch<{ Params: { exerciseId: string } }>(
    '/api/exercises/:exerciseId',
    async (request, reply) => {
      const parsed = patchExerciseSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'Invalid exercise update payload.',
          statusCode: 400,
        });
      }
      const exercise = await updateWorkoutExercise(
        request.authUser!.id,
        request.params.exerciseId,
        parsed.data,
      );
      if (!exercise) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Workout exercise not found.',
          statusCode: 404,
        });
      }
      return reply.send({ exercise });
    },
  );

  app.post<{ Params: { templateId: string } }>(
    '/api/workouts/:templateId/exercises',
    async (request, reply) => {
      const schema = z.object({
        exercise_name: z.string().min(1).max(120),
        sets: z.number().int().min(1).max(20),
        reps: z.string().min(1).max(40),
        rest_sec: z.number().int().min(0).max(600).optional(),
        rpe: z.number().min(1).max(10).nullable().optional(),
      });
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'Invalid exercise payload.',
          statusCode: 400,
        });
      }
      const exercise = await addExerciseToWorkout(
        request.authUser!.id,
        request.params.templateId,
        parsed.data,
      );
      if (!exercise) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Workout template not found.',
          statusCode: 404,
        });
      }
      return reply.status(201).send({ exercise });
    },
  );

  app.delete<{ Params: { exerciseId: string } }>(
    '/api/exercises/:exerciseId',
    async (request, reply) => {
      const deleted = await deleteWorkoutExercise(request.authUser!.id, request.params.exerciseId);
      if (!deleted) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Workout exercise not found.',
          statusCode: 404,
        });
      }
      return reply.status(204).send();
    },
  );

  app.delete<{ Params: { templateId: string } }>(
    '/api/workouts/:templateId',
    async (request, reply) => {
      const deleted = await deleteWorkoutTemplate(request.authUser!.id, request.params.templateId);
      if (!deleted) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Workout template not found.',
          statusCode: 404,
        });
      }
      return reply.status(204).send();
    },
  );
}

interface WgerCatalogItem {
  id: number;
  name: string;
  category: string;
  muscles: string[];
  equipment: string[];
  source: 'wger';
}

let wgerCache: { fetchedAt: number; items: WgerCatalogItem[] } | null = null;
const WGER_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

export async function publicCatalogRoutes(app: FastifyInstance): Promise<void> {
  /**
   * Proxy to wger Open Exercise Database (https://wger.de/api/v2/exerciseinfo/)
   * with 12-hour in-memory caching. Free, open-source, no API key required.
   */
  app.get('/api/exercises/catalog', async (request, reply) => {
    const querySchema = z.object({
      q: z.string().max(80).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(40),
    });
    const parsed = querySchema.safeParse(request.query);
    const q = parsed.success ? (parsed.data.q?.trim().toLowerCase() ?? '') : '';
    const limit = parsed.success ? parsed.data.limit : 40;

    try {
      const now = Date.now();
      if (!wgerCache || now - wgerCache.fetchedAt > WGER_CACHE_TTL_MS) {
        const res = await fetch(
          'https://wger.de/api/v2/exerciseinfo/?language=2&limit=100',
          { signal: AbortSignal.timeout(8_000) },
        );
        if (!res.ok) {
          throw new Error(`wger returned HTTP ${res.status}`);
        }
        const json = (await res.json()) as {
          results?: Array<{
            id: number;
            translations?: Array<{ language: number; name?: string }>;
            category?: { name?: string };
            muscles?: Array<{ name_en?: string; name?: string }>;
            equipment?: Array<{ name?: string }>;
          }>;
        };

        const items: WgerCatalogItem[] = [];
        for (const row of json.results ?? []) {
          const en = row.translations?.find((t) => t.language === 2 && t.name?.trim());
          const name = en?.name?.trim();
          if (!name) continue;
          items.push({
            id: row.id,
            name,
            category: row.category?.name ?? 'General',
            muscles: (row.muscles ?? [])
              .map((m) => m.name_en || m.name || '')
              .filter(Boolean),
            equipment: (row.equipment ?? [])
              .map((e) => e.name || '')
              .filter(Boolean),
            source: 'wger',
          });
        }

        wgerCache = { fetchedAt: now, items };
      }

      const filtered = q
        ? wgerCache.items.filter(
            (item) =>
              item.name.toLowerCase().includes(q) ||
              item.category.toLowerCase().includes(q) ||
              item.muscles.some((m) => m.toLowerCase().includes(q)),
          )
        : wgerCache.items;

      return reply.send({
        source: 'wger.de',
        total: filtered.length,
        exercises: filtered.slice(0, limit),
      });
    } catch (err) {
      app.log.warn({ err }, 'Failed to fetch wger external exercise catalog');
      return reply.status(200).send({
        source: 'unavailable',
        total: 0,
        exercises: [],
        message: 'ไม่สามารถเชื่อมต่อฐานข้อมูลภายนอก wger.de ได้ในขณะนี้',
      });
    }
  });
}
