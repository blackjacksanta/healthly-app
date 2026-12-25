import { calculateHealthMetrics } from '@healthy/health-engine';
import type { UserExportPayload } from '@healthy/shared-types';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { clearAuthCookies, requireAuth } from '../lib/auth.js';
import { listDailyLogs } from '../repositories/dailyLogRepository.js';
import { listPlanModesByUser } from '../repositories/planModeRepository.js';
import { getBaseProfile, upsertBaseProfile } from '../repositories/profileRepository.js';
import { listMealTemplates, listWorkoutTemplates } from '../repositories/templateRepository.js';
import {
  deleteUserAccountHard,
  findUserById,
  listUserConsents,
  recordUserConsent,
} from '../repositories/userRepository.js';

const profileSchema = z.object({
  birth_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  biological_sex: z.enum(['male', 'female']),
  height_cm: z.number().min(80).max(260),
  current_weight_kg: z.number().min(20).max(400),
  activity_baseline: z.enum([
    'sedentary',
    'desk_walk',
    'light',
    'moderate',
    'active',
    'very_active',
  ]),
  allergies: z.array(z.string().max(80)).optional(),
  dietary_restrictions: z.array(z.string().max(80)).optional(),
  injuries: z.array(z.string().max(120)).optional(),
});

const metricsQuerySchema = z.object({
  goal_type: z.enum(['cut', 'bulk', 'maintain', 'recomp']).default('maintain'),
});

const consentSchema = z.object({
  policy_version: z.string().min(1).max(40),
  consent_type: z.enum(['terms', 'privacy_health_data', 'analytics']),
  is_accepted: z.boolean(),
});

export async function userRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireAuth);

  const handleGetProfile = async (request: import('fastify').FastifyRequest, reply: import('fastify').FastifyReply) => {
    const profile = await getBaseProfile(request.authUser!.id);
    if (!profile) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Base profile has not been set up yet.',
        statusCode: 404,
      });
    }
    return reply.send({ profile });
  };

  const handlePutProfile = async (request: import('fastify').FastifyRequest, reply: import('fastify').FastifyReply) => {
    const parsed = profileSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid base profile payload.',
        statusCode: 400,
      });
    }
    const profile = await upsertBaseProfile(request.authUser!.id, parsed.data);
    return reply.send({ profile });
  };

  app.get('/api/profile/base', handleGetProfile);
  app.put('/api/profile/base', handlePutProfile);
  app.get('/api/user/profile', handleGetProfile);
  app.put('/api/user/profile', handlePutProfile);

  app.get('/api/user/metrics', async (request, reply) => {
    const profile = await getBaseProfile(request.authUser!.id);
    if (!profile) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Set up your base profile before calculating metrics.',
        statusCode: 404,
      });
    }
    const queryParsed = metricsQuerySchema.safeParse(request.query);
    const goalType = queryParsed.success ? queryParsed.data.goal_type : 'maintain';

    const metrics = calculateHealthMetrics({
      birth_date: profile.birth_date,
      biological_sex: profile.biological_sex,
      height_cm: profile.height_cm,
      current_weight_kg: profile.current_weight_kg,
      activity_baseline: profile.activity_baseline,
      goal_type: goalType,
    });
    return reply.send({ metrics });
  });

  const handlePostConsent = async (request: import('fastify').FastifyRequest, reply: import('fastify').FastifyReply) => {
    const parsed = consentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid consent payload.',
        statusCode: 400,
      });
    }
    const consent = await recordUserConsent({
      userId: request.authUser!.id,
      policyVersion: parsed.data.policy_version,
      consentType: parsed.data.consent_type,
      isAccepted: parsed.data.is_accepted,
      ipAddress: request.ip ?? null,
    });
    return reply.status(201).send({ consent });
  };

  const handleGetConsents = async (request: import('fastify').FastifyRequest, reply: import('fastify').FastifyReply) => {
    const consents = await listUserConsents(request.authUser!.id);
    return reply.send({ consents });
  };

  app.post('/api/consent', handlePostConsent);
  app.get('/api/consent', handleGetConsents);
  app.post('/api/user/consents', handlePostConsent);
  app.get('/api/user/consents', handleGetConsents);

  /**
   * PDPA: Export all personal data for the authenticated user.
   */
  app.get('/api/user/export', async (request, reply) => {
    const userId = request.authUser!.id;
    const user = await findUserById(userId);
    if (!user) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'User not found.',
        statusCode: 404,
      });
    }

    const [profile, consents, modes, dailyLogs] = await Promise.all([
      getBaseProfile(userId),
      listUserConsents(userId),
      listPlanModesByUser(userId),
      listDailyLogs(userId),
    ]);

    const modesWithTemplates = await Promise.all(
      modes.map(async (mode) => {
        const [workoutTemplates, mealTemplates] = await Promise.all([
          listWorkoutTemplates(userId, mode.id),
          listMealTemplates(userId, mode.id),
        ]);
        return {
          ...mode,
          workout_templates: workoutTemplates,
          meal_templates: mealTemplates,
        };
      }),
    );

    const payload: UserExportPayload = {
      exported_at: new Date().toISOString(),
      user,
      profile,
      consents,
      plan_modes: modesWithTemplates,
      daily_logs: dailyLogs,
    };

    reply.header('Content-Disposition', 'attachment; filename="healthy-app-export.json"');
    return reply.send(payload);
  });

  /**
   * PDPA & App Store Guideline 5.1.1(v): Immediately delete account and cascade all data.
   */
  app.delete('/api/user/account', async (request, reply) => {
    const deleted = await deleteUserAccountHard(request.authUser!.id);
    clearAuthCookies(reply);
    if (!deleted) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'User not found.',
        statusCode: 404,
      });
    }
    return reply.status(200).send({
      deleted: true,
      deleted_at: new Date().toISOString(),
    });
  });
}
