import type {
  AuthTokenResponse,
  DailyLog,
  HealthMetrics,
  MealRebalanceResult,
  MealTemplate,
  PlanMode,
  UserBaseProfile,
  UserExportPayload,
  UserSummary,
  WeeklyReviewResult,
  WorkoutTemplate,
} from '@healthy/shared-types';
import { clearTokens, getAccessToken, getRefreshToken, saveTokens } from './tokenStore';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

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
    const refreshToken = await getRefreshToken();
    if (refreshToken) {
      const refreshRes = await fetch(`${API_BASE}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (refreshRes.ok) {
        const data = (await refreshRes.json()) as AuthTokenResponse;
        await saveTokens(data.access_token, data.refresh_token);
        return mobileFetch<T>(path, init, false);
      }
      await clearTokens();
    }
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ message: res.statusText }));
    const error = new Error(errBody.message ?? `Request failed (${res.status})`) as Error & {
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

  // Dashboard & Modes
  getDashboard: () => mobileFetch<MobileDashboardResponse>('/api/dashboard'),
  listModes: () => mobileFetch<{ modes: PlanMode[] }>('/api/modes'),
  activateMode: (id: string) =>
    mobileFetch<{ active_mode_id: string }>(`/api/modes/${id}/activate`, { method: 'POST' }),

  // Nutrition & Rebalance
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
