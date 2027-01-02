import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../lib/auth.js';
import {
  addMealLogItem,
  copyMealLogsFromDate,
  deleteFavoriteFood,
  deleteMealLogItem,
  listFavoriteFoods,
  listMealLogItems,
  listRecentDistinctFoods,
  upsertFavoriteFood,
} from '../repositories/mealLogRepository.js';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const addMealLogSchema = z.object({
  mode_id: z.string().uuid().nullable().optional(),
  meal_order: z.number().int().min(1).max(10).optional(),
  food_name: z.string().trim().min(1).max(160),
  serving_label: z.string().max(100).nullable().optional(),
  grams: z.number().positive().max(10000).nullable().optional(),
  calories: z.number().min(0).max(15000),
  protein_g: z.number().min(0).max(1000).default(0),
  carbs_g: z.number().min(0).max(2000).default(0),
  fat_g: z.number().min(0).max(1000).default(0),
});

const copyFromSchema = z.object({
  source_date: z.string().regex(dateRegex),
  mode_id: z.string().uuid().nullable().optional(),
});

const favoriteSchema = z.object({
  food_name: z.string().trim().min(1).max(160),
  serving_label: z.string().max(100).nullable().optional(),
  calories: z.number().min(0).max(15000),
  protein_g: z.number().min(0).max(1000).default(0),
  carbs_g: z.number().min(0).max(2000).default(0),
  fat_g: z.number().min(0).max(1000).default(0),
});

export async function mealLogRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireAuth);

  // Recent distinct logged foods (must be registered before /:date)
  app.get('/api/meal-logs/recent', async (request, reply) => {
    const items = await listRecentDistinctFoods(request.authUser!.id, 12);
    return reply.send({ items });
  });

  app.get<{ Params: { date: string } }>('/api/meal-logs/:date', async (request, reply) => {
    if (!dateRegex.test(request.params.date)) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'date parameter must be YYYY-MM-DD.',
        statusCode: 400,
      });
    }
    const items = await listMealLogItems(request.authUser!.id, request.params.date);
    return reply.send({ items });
  });

  app.post<{ Params: { date: string } }>('/api/meal-logs/:date', async (request, reply) => {
    if (!dateRegex.test(request.params.date)) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'date parameter must be YYYY-MM-DD.',
        statusCode: 400,
      });
    }
    const parsed = addMealLogSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid meal log item payload.',
        statusCode: 400,
      });
    }
    const result = await addMealLogItem(request.authUser!.id, request.params.date, parsed.data);
    return reply.status(201).send(result);
  });

  app.post<{ Params: { date: string } }>('/api/meal-logs/:date/copy-from', async (request, reply) => {
    if (!dateRegex.test(request.params.date)) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'date parameter must be YYYY-MM-DD.',
        statusCode: 400,
      });
    }
    const parsed = copyFromSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'source_date (YYYY-MM-DD) is required.',
        statusCode: 400,
      });
    }
    const result = await copyMealLogsFromDate(
      request.authUser!.id,
      request.params.date,
      parsed.data.source_date,
      parsed.data.mode_id,
    );
    return reply.send(result);
  });

  app.delete<{ Params: { itemId: string } }>('/api/meal-logs/:itemId', async (request, reply) => {
    if (!z.string().uuid().safeParse(request.params.itemId).success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid itemId format.',
        statusCode: 400,
      });
    }
    const result = await deleteMealLogItem(request.authUser!.id, request.params.itemId);
    if (!result.deleted) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Meal log item not found.',
        statusCode: 404,
      });
    }
    return reply.send(result);
  });

  // Favorite foods
  app.get('/api/favorites', async (request, reply) => {
    const favorites = await listFavoriteFoods(request.authUser!.id);
    return reply.send({ favorites });
  });

  app.post('/api/favorites', async (request, reply) => {
    const parsed = favoriteSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid favorite food payload.',
        statusCode: 400,
      });
    }
    const favorite = await upsertFavoriteFood(request.authUser!.id, parsed.data);
    return reply.status(201).send({ favorite });
  });

  app.delete<{ Params: { id: string } }>('/api/favorites/:id', async (request, reply) => {
    if (!z.string().uuid().safeParse(request.params.id).success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid favorite ID format.',
        statusCode: 400,
      });
    }
    const deleted = await deleteFavoriteFood(request.authUser!.id, request.params.id);
    if (!deleted) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Favorite food not found.',
        statusCode: 404,
      });
    }
    return reply.status(204).send();
  });
}
