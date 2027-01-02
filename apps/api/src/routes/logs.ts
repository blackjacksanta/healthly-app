import { calculateHealthMetrics, calculateWeeklyAdaptiveReview } from '@healthy/health-engine';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../lib/auth.js';
import {
  createExtraActivity,
  deleteExtraActivity,
  listDailyLogs,
  listExtraActivitiesByDate,
  upsertDailyLog,
} from '../repositories/dailyLogRepository.js';
import { findPlanModeById, listPlanModesByUser } from '../repositories/planModeRepository.js';
import { getBaseProfile } from '../repositories/profileRepository.js';
import { listMealTemplates, listWorkoutTemplates } from '../repositories/templateRepository.js';
import { findUserById } from '../repositories/userRepository.js';

const rangeQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const upsertLogSchema = z.object({
  mode_id: z.string().uuid().nullable().optional(),
  morning_weight_kg: z.number().min(20).max(400).nullable().optional(),
  sleep_hours: z.number().min(0).max(24).nullable().optional(),
  energy_level: z.number().int().min(1).max(5).nullable().optional(),
  actual_calories: z.number().int().min(0).max(15000).nullable().optional(),
  actual_protein_g: z.number().int().min(0).max(1000).nullable().optional(),
  actual_carbs_g: z.number().int().min(0).max(2000).nullable().optional(),
  actual_fat_g: z.number().int().min(0).max(1000).nullable().optional(),
  workout_completed: z.boolean().optional(),
});

const createExtraActivitySchema = z.object({
  activity_name: z.string().trim().min(1).max(120),
  duration_min: z.number().int().min(1).max(1440).nullable().optional(),
  calories_burned: z.number().int().min(0).max(10000),
  source: z.enum(['manual', 'smartwatch']).optional(),
});

function formatDateUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function logRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireAuth);

  /**
   * Aggregated Dashboard endpoint combining user, profile, metrics, active/pinned modes,
   * today's workout & meals, recent 7-day logs, and weekly adaptive review.
   */
  app.get('/api/dashboard', async (request, reply) => {
    const userId = request.authUser!.id;
    const [user, profile, modes] = await Promise.all([
      findUserById(userId),
      getBaseProfile(userId),
      listPlanModesByUser(userId),
    ]);

    if (!user) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'User not found.',
        statusCode: 404,
      });
    }

    const activeMode =
      modes.find((m) => m.id === user.active_mode_id) ?? modes[0] ?? null;
    const pinnedModes = modes.filter((m) => m.is_pinned);

    const today = new Date();
    const currentWeekStart = new Date(today);
    currentWeekStart.setUTCDate(today.getUTCDate() - 6);
    const prevWeekEnd = new Date(currentWeekStart);
    prevWeekEnd.setUTCDate(currentWeekStart.getUTCDate() - 1);
    const prevWeekStart = new Date(prevWeekEnd);
    prevWeekStart.setUTCDate(prevWeekEnd.getUTCDate() - 6);

    const todayIso = formatDateUtc(today);
    const [currentWeekLogs, previousWeekLogs, meals, workouts, extraActivities] = await Promise.all([
      listDailyLogs(userId, formatDateUtc(currentWeekStart), todayIso),
      listDailyLogs(userId, formatDateUtc(prevWeekStart), formatDateUtc(prevWeekEnd)),
      activeMode ? listMealTemplates(userId, activeMode.id) : Promise.resolve([]),
      activeMode ? listWorkoutTemplates(userId, activeMode.id) : Promise.resolve([]),
      listExtraActivitiesByDate(userId, todayIso),
    ]);

    const metrics =
      profile && activeMode
        ? calculateHealthMetrics({
            birth_date: profile.birth_date,
            biological_sex: profile.biological_sex,
            height_cm: profile.height_cm,
            current_weight_kg: profile.current_weight_kg,
            activity_baseline: profile.activity_baseline,
            goal_type: activeMode.goal_type,
          })
        : null;

    const weeklyReview = activeMode
      ? calculateWeeklyAdaptiveReview({
          goal_type: activeMode.goal_type,
          biological_sex: profile?.biological_sex,
          current_target_calories: activeMode.target_calories,
          planned_workouts_per_week: activeMode.workout_days_per_week,
          current_week_logs: currentWeekLogs,
          previous_week_logs: previousWeekLogs,
        })
      : null;

    const jsDay = today.getUTCDay();
    const isoDay = jsDay === 0 ? 7 : jsDay; // 1=Mon .. 7=Sun
    const todayWorkout = workouts.find((w) => w.day_of_week === isoDay) ?? null;
    const todayLog =
      currentWeekLogs.find((l) => l.log_date === formatDateUtc(today)) ?? null;

    return reply.send({
      user,
      profile,
      metrics,
      active_mode: activeMode,
      pinned_modes: pinnedModes,
      today: {
        date: todayIso,
        day_of_week: isoDay,
        log: todayLog,
        meals,
        workout: todayWorkout,
        extra_activities: extraActivities,
      },
      recent_logs: currentWeekLogs,
      weekly_review: weeklyReview,
    });
  });

  app.get('/api/logs', async (request, reply) => {
    const parsed = rangeQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'from and to must be YYYY-MM-DD.',
        statusCode: 400,
      });
    }
    const logs = await listDailyLogs(request.authUser!.id, parsed.data.from, parsed.data.to);
    return reply.send({ logs });
  });

  app.put<{ Params: { date: string } }>('/api/logs/:date', async (request, reply) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(request.params.date)) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'date parameter must be YYYY-MM-DD.',
        statusCode: 400,
      });
    }
    const parsed = upsertLogSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid daily log payload.',
        statusCode: 400,
      });
    }
    const log = await upsertDailyLog(request.authUser!.id, request.params.date, parsed.data);
    return reply.send({ log });
  });

  app.get<{ Params: { date: string } }>('/api/logs/:date/activities', async (request, reply) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(request.params.date)) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'date parameter must be YYYY-MM-DD.',
        statusCode: 400,
      });
    }
    const activities = await listExtraActivitiesByDate(request.authUser!.id, request.params.date);
    return reply.send({ activities });
  });

  app.post<{ Params: { date: string } }>('/api/logs/:date/activities', async (request, reply) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(request.params.date)) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'date parameter must be YYYY-MM-DD.',
        statusCode: 400,
      });
    }
    const parsed = createExtraActivitySchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid extra activity payload.',
        statusCode: 400,
      });
    }
    const activity = await createExtraActivity(
      request.authUser!.id,
      request.params.date,
      parsed.data,
    );
    return reply.status(201).send({ activity });
  });

  app.delete<{ Params: { activityId: string } }>(
    '/api/activities/:activityId',
    async (request, reply) => {
      if (!z.string().uuid().safeParse(request.params.activityId).success) {
        return reply.status(400).send({
          error: 'Bad Request',
          message: 'Invalid activityId format.',
          statusCode: 400,
        });
      }
      const deleted = await deleteExtraActivity(request.authUser!.id, request.params.activityId);
      if (!deleted) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Activity not found.',
          statusCode: 404,
        });
      }
      return reply.status(204).send();
    },
  );

  app.get('/api/logs/weekly-review', async (request, reply) => {
    const userId = request.authUser!.id;
    const user = await findUserById(userId);
    if (!user?.active_mode_id) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Activate a plan mode before requesting a weekly review.',
        statusCode: 400,
      });
    }

    const [activeMode, profile] = await Promise.all([
      findPlanModeById(userId, user.active_mode_id),
      getBaseProfile(userId),
    ]);
    if (!activeMode) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Active plan mode not found.',
        statusCode: 404,
      });
    }

    const today = new Date();
    const currentWeekStart = new Date(today);
    currentWeekStart.setUTCDate(today.getUTCDate() - 6);
    const prevWeekEnd = new Date(currentWeekStart);
    prevWeekEnd.setUTCDate(currentWeekStart.getUTCDate() - 1);
    const prevWeekStart = new Date(prevWeekEnd);
    prevWeekStart.setUTCDate(prevWeekEnd.getUTCDate() - 6);

    const [currentWeekLogs, previousWeekLogs] = await Promise.all([
      listDailyLogs(userId, formatDateUtc(currentWeekStart), formatDateUtc(today)),
      listDailyLogs(userId, formatDateUtc(prevWeekStart), formatDateUtc(prevWeekEnd)),
    ]);

    const review = calculateWeeklyAdaptiveReview({
      goal_type: activeMode.goal_type,
      biological_sex: profile?.biological_sex,
      current_target_calories: activeMode.target_calories,
      planned_workouts_per_week: activeMode.workout_days_per_week,
      current_week_logs: currentWeekLogs,
      previous_week_logs: previousWeekLogs,
    });

    return reply.send({ review });
  });
}
