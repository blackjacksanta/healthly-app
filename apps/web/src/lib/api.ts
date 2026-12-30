import type {
  AuthTokenResponse,
  ConsentType,
  CreatePlanModeRequest,
  DailyLog,
  EquipmentLevel,
  GoalType,
  HealthMetrics,
  MealRebalanceResult,
  MealTemplate,
  PlanMode,
  UpdatePlanModeRequest,
  UpsertBaseProfileRequest,
  UpsertDailyLogRequest,
  UserBaseProfile,
  UserConsent,
  UserExportPayload,
  UserSummary,
  WeeklyReviewResult,
  WorkoutExercise,
  WorkoutTemplate,
} from '@healthy/shared-types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export interface FoodSearchItem {
  id: string;
  name: string;
  name_en: string | null;
  category: string;
  kcal_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  serving_label: string;
  serving_grams: number;
  source: 'thai_ref' | 'usda' | 'openfoodfacts' | 'custom';
  external_id: string | null;
  image_url?: string | null;
}

export interface AiMealAnalysisResult {
  meal_name: string;
  estimated_grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  confidence: 'high' | 'medium' | 'low';
  items: Array<{ name: string; grams: number; kcal: number }>;
  note: string;
}

export interface DashboardResponse {
  user: UserSummary;
  profile: UserBaseProfile | null;
  metrics: HealthMetrics | null;
  active_mode: PlanMode | null;
  pinned_modes: PlanMode[];
  today: {
    date: string;
    day_of_week: number;
    log: DailyLog | null;
    meals: MealTemplate[];
    workout: WorkoutTemplate | null;
  };
  recent_logs: DailyLog[];
  weekly_review: WeeklyReviewResult | null;
}

let refreshPromise: Promise<boolean> | null = null;

async function silentRefresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

const NO_REFRESH_PATHS = new Set([
  '/api/auth/refresh',
  '/api/auth/logout',
  '/api/auth/guest',
  '/api/auth/sso',
]);

async function apiFetch<T>(path: string, init: RequestInit = {}, canRetry = true): Promise<T> {
  const hasBody = init.body !== undefined;
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });

  if (res.status === 401 && canRetry && !NO_REFRESH_PATHS.has(path)) {
    const refreshed = await silentRefresh();
    if (refreshed) {
      return apiFetch<T>(path, init, false);
    }
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ message: res.statusText }));
    const error = new Error(errBody.message ?? `API request failed (${res.status})`) as Error & {
      status?: number;
    };
    error.status = res.status;
    throw error;
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export const webApi = {
  // Health
  health: () => apiFetch<{ status: string; database: string }>('/api/health'),

  // Auth
  startGuestSession: () => apiFetch<AuthTokenResponse>('/api/auth/guest', { method: 'POST' }),
  signInWithSso: (payload: { provider: 'google' | 'apple'; id_token: string; name?: string }) =>
    apiFetch<AuthTokenResponse>('/api/auth/sso', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getMe: () => apiFetch<{ user: UserSummary }>('/api/auth/me'),
  logout: () => apiFetch<void>('/api/auth/logout', { method: 'POST' }),

  // Base Profile & Metrics
  getBaseProfile: () => apiFetch<{ profile: UserBaseProfile }>('/api/profile/base'),
  updateBaseProfile: (payload: UpsertBaseProfileRequest) =>
    apiFetch<{ profile: UserBaseProfile }>('/api/profile/base', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getMetrics: (goalType: GoalType = 'maintain') =>
    apiFetch<{ metrics: HealthMetrics }>(`/api/user/metrics?goal_type=${encodeURIComponent(goalType)}`),

  // Plan Modes
  listModes: () => apiFetch<{ modes: PlanMode[] }>('/api/modes'),
  createMode: (payload: CreatePlanModeRequest) =>
    apiFetch<{ mode: PlanMode }>('/api/modes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateMode: (id: string, payload: UpdatePlanModeRequest) =>
    apiFetch<{ mode: PlanMode }>(`/api/modes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteMode: (id: string) =>
    apiFetch<void>(`/api/modes/${id}`, { method: 'DELETE' }),
  duplicateMode: (id: string, name?: string) =>
    apiFetch<{ mode: PlanMode }>(`/api/modes/${id}/duplicate`, {
      method: 'POST',
      body: JSON.stringify(name ? { name } : {}),
    }),
  pinMode: (id: string, is_pinned: boolean) =>
    apiFetch<{ mode: PlanMode }>(`/api/modes/${id}/pin`, {
      method: 'POST',
      body: JSON.stringify({ is_pinned }),
    }),
  activateMode: (id: string) =>
    apiFetch<{ active_mode_id: string }>(`/api/modes/${id}/activate`, { method: 'POST' }),
  generateModePlan: (id: string, equipment_levels?: EquipmentLevel[]) =>
    apiFetch<{ mode_id: string; workouts_created: number; meals_created: number }>(
      `/api/modes/${id}/generate-plan`,
      equipment_levels && equipment_levels.length > 0
        ? { method: 'POST', body: JSON.stringify({ equipment_levels }) }
        : { method: 'POST' },
    ),

  // Workouts & Meals CRUD
  listWorkouts: (modeId: string) =>
    apiFetch<{ workouts: WorkoutTemplate[] }>(`/api/modes/${modeId}/workouts`),
  searchExternalExercises: (q: string, limit = 40) =>
    apiFetch<{
      source: string;
      total: number;
      exercises: Array<{
        id: number;
        name: string;
        category: string;
        muscles: string[];
        equipment: string[];
        source: 'wger';
      }>;
      message?: string;
    }>(`/api/exercises/catalog?q=${encodeURIComponent(q)}&limit=${limit}`),
  rescheduleWorkout: (templateId: string, day_of_week: number) =>
    apiFetch<{ workout: WorkoutTemplate }>(`/api/workouts/${templateId}/reschedule`, {
      method: 'PATCH',
      body: JSON.stringify({ day_of_week }),
    }),
  deleteWorkout: (templateId: string) =>
    apiFetch<void>(`/api/workouts/${templateId}`, { method: 'DELETE' }),
  addExercise: (
    templateId: string,
    payload: { exercise_name: string; sets: number; reps: string; rest_sec?: number; rpe?: number | null },
  ) =>
    apiFetch<{ exercise: WorkoutExercise }>(`/api/workouts/${templateId}/exercises`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateExercise: (
    exerciseId: string,
    payload: Partial<Pick<WorkoutExercise, 'exercise_name' | 'sets' | 'reps' | 'rest_sec' | 'rpe'>>,
  ) =>
    apiFetch<{ exercise: WorkoutExercise }>(`/api/exercises/${exerciseId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteExercise: (exerciseId: string) =>
    apiFetch<void>(`/api/exercises/${exerciseId}`, { method: 'DELETE' }),
  listMeals: (modeId: string) => apiFetch<{ meals: MealTemplate[] }>(`/api/modes/${modeId}/meals`),
  searchFoods: (
    q: string,
    source: 'all' | 'local' | 'usda' | 'openfoodfacts' = 'all',
    limit = 30,
    signal?: AbortSignal,
  ) =>
    apiFetch<{
      query: string;
      translated_query?: string | null;
      source: string;
      usda_enabled: boolean;
      total: number;
      foods: FoodSearchItem[];
      warnings: string[];
    }>(`/api/foods/search?q=${encodeURIComponent(q)}&source=${source}&limit=${limit}`, { signal }),
  addMealItem: (
    modeId: string,
    payload: {
      meal_order: number;
      meal_name: string;
      target_kcal: number;
      protein_g: number;
      carbs_g: number;
      fat_g: number;
    },
  ) =>
    apiFetch<{ meal: MealTemplate }>(`/api/modes/${modeId}/meals`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  saveCustomFood: (payload: {
    name: string;
    serving_grams: number;
    serving_label?: string;
    kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    category?: string;
  }) =>
    apiFetch<{ food: FoodSearchItem }>('/api/foods/custom', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  analyzeMealWithAi: (params: {
    provider: 'gemini' | 'openai';
    apiKey: string;
    text?: string;
    imageBase64?: string;
    mimeType?: string;
  }) =>
    apiFetch<{ provider: 'gemini' | 'openai'; result: AiMealAnalysisResult }>(
      '/api/ai/analyze-meal',
      {
        method: 'POST',
        headers: {
          'x-ai-provider': params.provider,
          'x-ai-api-key': params.apiKey,
        },
        body: JSON.stringify({
          text: params.text,
          image_base64: params.imageBase64,
          mime_type: params.mimeType,
        }),
      },
    ),
  deleteMealItem: (mealId: string) =>
    apiFetch<void>(`/api/meals/${mealId}`, { method: 'DELETE' }),
  swapMeal: (
    mealId: string,
    payload: Partial<Pick<MealTemplate, 'meal_name' | 'target_kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>>,
  ) =>
    apiFetch<{ meal: MealTemplate }>(`/api/meals/${mealId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Dashboard & Daily Logs
  getDashboard: () => apiFetch<DashboardResponse>('/api/dashboard'),
  upsertDailyLog: (date: string, payload: UpsertDailyLogRequest) =>
    apiFetch<{ log: DailyLog }>(`/api/logs/${date}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  rebalanceMeals: (payload: {
    mode_id?: string;
    consumed: { calories: number; protein_g: number; carbs_g: number; fat_g: number };
    completed_meal_orders: number[];
  }) =>
    apiFetch<MealRebalanceResult & { mode_id: string }>('/api/logs/meal/rebalance', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // PDPA & Account
  listConsents: () => apiFetch<{ consents: UserConsent[] }>('/api/consent'),
  recordConsent: (payload: {
    policy_version: string;
    consent_type: ConsentType;
    is_accepted: boolean;
  }) =>
    apiFetch<{ consent: UserConsent }>('/api/consent', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  exportUserData: () => apiFetch<UserExportPayload>('/api/user/export'),
  deleteAccount: () =>
    apiFetch<{ deleted: boolean; deleted_at: string }>('/api/user/account', { method: 'DELETE' }),
};

export function exportPayloadToCsv(payload: UserExportPayload): string {
  const rows: string[][] = [
    [
      'log_date',
      'mode_id',
      'morning_weight_kg',
      'sleep_hours',
      'energy_level',
      'actual_calories',
      'actual_protein_g',
      'actual_carbs_g',
      'actual_fat_g',
      'workout_completed',
    ],
  ];

  for (const log of payload.daily_logs) {
    rows.push([
      log.log_date,
      log.mode_id ?? '',
      log.morning_weight_kg?.toString() ?? '',
      log.sleep_hours?.toString() ?? '',
      log.energy_level?.toString() ?? '',
      log.actual_calories?.toString() ?? '',
      log.actual_protein_g?.toString() ?? '',
      log.actual_carbs_g?.toString() ?? '',
      log.actual_fat_g?.toString() ?? '',
      log.workout_completed ? 'true' : 'false',
    ]);
  }

  return rows
    .map((row) =>
      row
        .map((cell) => `"${cell.replaceAll('"', '""')}"`)
        .join(','),
    )
    .join('\n');
}
