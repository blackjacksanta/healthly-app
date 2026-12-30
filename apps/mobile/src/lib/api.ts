import type {
  AuthTokenResponse,
  ConsentType,
  DailyLog,
  HealthMetrics,
  MealRebalanceResult,
  MealTemplate,
  PlanMode,
  UpsertBaseProfileRequest,
  UserBaseProfile,
  UserConsent,
  UserExportPayload,
  UserSummary,
  WeeklyReviewResult,
  WorkoutTemplate,
} from '@healthy/shared-types';
import { clearTokens, getAccessToken, getRefreshToken, saveTokens } from './tokenStore';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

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

export interface MobileDashboardResponse {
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

// Single-flight refresh mutex prevents parallel 401 calls from revoking rotated refresh tokens.
let refreshPromise: Promise<boolean> | null = null;

async function silentRefresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) return false;
      try {
        const res = await fetch(`${API_BASE}/api/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (!res.ok) {
          await clearTokens();
          return false;
        }
        const data = (await res.json()) as AuthTokenResponse;
        await saveTokens(data.access_token, data.refresh_token);
        return true;
      } catch {
        return false;
      }
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function mobileFetch<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const token = await getAccessToken();
  const hasBody = init.body !== undefined;
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  if (res.status === 401 && retry) {
    const refreshed = await silentRefresh();
    if (refreshed) {
      return mobileFetch<T>(path, init, false);
    }
  }

  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(errBody?.message ?? `Request failed (${res.status})`, res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json() as Promise<T>;
}

export const mobileApi = {
  health: () => mobileFetch<{ status: string; database: string }>('/api/health', {}, false),

  async startGuestSession(): Promise<AuthTokenResponse> {
    const data = await mobileFetch<AuthTokenResponse>(
      '/api/auth/guest',
      { method: 'POST' },
      false,
    );
    await saveTokens(data.access_token, data.refresh_token);
    return data;
  },

  async signInWithSso(payload: {
    provider: 'google' | 'apple';
    id_token: string;
    name?: string;
  }): Promise<AuthTokenResponse> {
    const data = await mobileFetch<AuthTokenResponse>(
      '/api/auth/sso',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      false,
    );
    await saveTokens(data.access_token, data.refresh_token);
    return data;
  },

  getMe: () => mobileFetch<{ user: UserSummary }>('/api/auth/me'),

  async logout(): Promise<void> {
    const refreshToken = await getRefreshToken();
    await mobileFetch<void>(
      '/api/auth/logout',
      {
        method: 'POST',
        body: JSON.stringify({ refresh_token: refreshToken ?? undefined }),
      },
      false,
    ).catch(() => undefined);
    await clearTokens();
  },

  // Profile & Consent
  getBaseProfile: () => mobileFetch<{ profile: UserBaseProfile }>('/api/profile/base'),
  updateBaseProfile: (payload: UpsertBaseProfileRequest) =>
    mobileFetch<{ profile: UserBaseProfile }>('/api/profile/base', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  recordConsent: (payload: {
    policy_version: string;
    consent_type: ConsentType;
    is_accepted: boolean;
  }) =>
    mobileFetch<{ consent: UserConsent }>('/api/consent', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Dashboard & Modes
  getDashboard: () => mobileFetch<MobileDashboardResponse>('/api/dashboard'),
  listModes: () => mobileFetch<{ modes: PlanMode[] }>('/api/modes'),
  activateMode: (id: string) =>
    mobileFetch<{ active_mode_id: string }>(`/api/modes/${id}/activate`, { method: 'POST' }),

  // Foods & Nutrition
  searchFoods: (q: string, source: 'all' | 'local' | 'usda' | 'openfoodfacts' = 'all', limit = 20) =>
    mobileFetch<{
      query: string;
      total: number;
      foods: FoodSearchItem[];
      warnings: string[];
    }>(`/api/foods/search?q=${encodeURIComponent(q)}&source=${source}&limit=${limit}`),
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
    mobileFetch<{ meal: MealTemplate }>(`/api/modes/${modeId}/meals`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteMealItem: (mealId: string) =>
    mobileFetch<void>(`/api/meals/${mealId}`, { method: 'DELETE' }),
  swapMeal: (
    mealId: string,
    patch: Partial<Pick<MealTemplate, 'meal_name' | 'target_kcal' | 'protein_g' | 'carbs_g' | 'fat_g'>>,
  ) =>
    mobileFetch<{ meal: MealTemplate }>(`/api/meals/${mealId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  rebalanceMeals: (payload: {
    mode_id?: string;
    consumed: { calories: number; protein_g: number; carbs_g: number; fat_g: number };
    completed_meal_orders: number[];
  }) =>
    mobileFetch<MealRebalanceResult & { mode_id: string }>('/api/logs/meal/rebalance', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Daily Logs & Weekly Review
  listLogs: (from?: string, to?: string) => {
    const qs = from && to ? `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}` : '';
    return mobileFetch<{ logs: DailyLog[] }>(`/api/logs${qs}`);
  },
  upsertDailyLog: (
    date: string,
    payload: Partial<
      Pick<
        DailyLog,
        | 'mode_id'
        | 'morning_weight_kg'
        | 'sleep_hours'
        | 'energy_level'
        | 'actual_calories'
        | 'actual_protein_g'
        | 'actual_carbs_g'
        | 'actual_fat_g'
        | 'workout_completed'
      >
    >,
  ) =>
    mobileFetch<{ log: DailyLog }>(`/api/logs/${date}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  getWeeklyReview: () => mobileFetch<{ review: WeeklyReviewResult }>('/api/logs/weekly-review'),

  // PDPA & Account Deletion
  exportUserData: () => mobileFetch<UserExportPayload>('/api/user/export'),
  async deleteAccount(): Promise<void> {
    await mobileFetch<{ deleted: boolean }>('/api/user/account', { method: 'DELETE' });
    await clearTokens();
  },
};
