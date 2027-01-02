import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../lib/auth.js';
import {
  addWorkoutSetLog,
  deleteWorkoutSetLog,
  getOverloadSuggestion,
  listWorkoutSetLogsByDate,
} from '../repositories/workoutSetRepository.js';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const addSetSchema = z.object({
  exercise_name: z.string().trim().min(1).max(160),
  set_number: z.number().int().min(1).max(30).optional(),
  weight_kg: z.number().min(0).max(1000),
  reps: z.number().int().min(1).max(500),
  rpe: z.number().min(1).max(10).nullable().optional(),
});

const overloadQuerySchema = z.object({
  exercise_name: z.string().trim().min(1).max(160),
  exclude_date: z.string().regex(dateRegex).optional(),
});

export async function workoutSetRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireAuth);

  // Must be registered before /:date
  app.get('/api/workout-sets/overload', async (request, reply) => {
    const parsed = overloadQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'exercise_name query parameter is required.',
        statusCode: 400,
      });
    }
    const suggestion = await getOverloadSuggestion(
      request.authUser!.id,
      parsed.data.exercise_name,
      parsed.data.exclude_date,
    );
    return reply.send({ suggestion });
  });

  app.get<{ Params: { date: string } }>('/api/workout-sets/:date', async (request, reply) => {
    if (!dateRegex.test(request.params.date)) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'date parameter must be YYYY-MM-DD.',
        statusCode: 400,
      });
    }
    const sets = await listWorkoutSetLogsByDate(request.authUser!.id, request.params.date);
    return reply.send({ sets });
  });

  app.post<{ Params: { date: string } }>('/api/workout-sets/:date', async (request, reply) => {
    if (!dateRegex.test(request.params.date)) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'date parameter must be YYYY-MM-DD.',
        statusCode: 400,
      });
    }
    const parsed = addSetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid workout set payload.',
        statusCode: 400,
      });
    }
    const set = await addWorkoutSetLog(request.authUser!.id, request.params.date, parsed.data);
    return reply.status(201).send({ set });
  });

  app.delete<{ Params: { id: string } }>('/api/workout-sets/:id', async (request, reply) => {
    if (!z.string().uuid().safeParse(request.params.id).success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid set log ID format.',
        statusCode: 400,
      });
    }
    const deleted = await deleteWorkoutSetLog(request.authUser!.id, request.params.id);
    if (!deleted) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Workout set log not found.',
        statusCode: 404,
      });
    }
    return reply.status(204).send();
  });
}
