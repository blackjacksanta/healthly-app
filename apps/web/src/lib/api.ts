import type {
  AuthTokenResponse,
  ConsentType,
  CreateDailyExtraActivityRequest,
  CreatePlanModeRequest,
  DailyExtraActivity,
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

export interface MealLogItem {
  id: string;
  user_id: string;
  log_date: string;
  meal_order: number;
  food_name: string;
  serving_label: string | null;
  grams: number | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  created_at: string;
}

export interface FavoriteFood {
  id: string;
  user_id: string;
  food_name: string;
  serving_label: string | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  created_at: string;
}

export interface WorkoutSetLog {
  id: string;
  user_id: string;
  log_date: string;
  exercise_name: string;
  set_number: number;
  weight_kg: number;
  reps: number;
  rpe: number | null;
  created_at: string;
}

export interface OverloadSuggestion {
  exercise_name: string;
  last_date: string | null;
  last_best_weight_kg: number | null;
  last_best_reps: number | null;
  suggested_weight_kg: number | null;
  suggested_reps: number | null;
  reason: string;
}

export interface DailyMealTotals {
  actual_calories: number;
  actual_protein_g: number;
  actual_carbs_g: number;
  actual_fat_g: number;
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
    extra_activities?: DailyExtraActivity[];
  };
  recent_logs: DailyLog[];
  weekly_review: WeeklyReviewResult | null;
}

const AI_FALLBACK_PROMPT = `คุณเป็นนักโภชนาการผู้ช่วยวิเคราะห์อาหารสำหรับแอป PuenKhumKal (เพื่อนคุมแคล)
วิเคราะห์อาหารจากรูปภาพและ/หรือข้อความที่ได้รับ แล้วตอบกลับเป็น JSON เท่านั้น ตามโครงสร้างนี้:
{"meal_name":"ชื่อเมนูภาษาไทย","estimated_grams":300,"kcal":480,"protein_g":28,"carbs_g":55,"fat_g":16,"confidence":"medium","items":[{"name":"วัตถุดิบ","grams":150,"kcal":200}],"note":"หมายเหตุสั้นๆ"}`;

async function directBrowserAiFallback(params: {
  provider: 'gemini' | 'openai';
  apiKey: string;
  text?: string;
  imageBase64?: string;
}): Promise<{ provider: 'gemini' | 'openai'; result: AiMealAnalysisResult }> {
  const cleanKey = params.apiKey.replace(/[^\x21-\x7E]/g, '').trim();
  const strip = (s: string) => {
    const m = s.match(/^data:([^;]+);base64,(.+)$/);
    return m && m[1] && m[2] ? { mime: m[1], data: m[2] } : { mime: 'image/jpeg', data: s };
  };

  let rawText = '';
  if (params.provider === 'gemini') {
    const parts: Array<Record<string, unknown>> = [
      { text: `${AI_FALLBACK_PROMPT}\n\nข้อมูลจากผู้ใช้: ${params.text?.trim() || 'วิเคราะห์จากรูปภาพอาหาร'}` },
    ];
    if (params.imageBase64) {
      const img = strip(params.imageBase64);
      parts.push({ inline_data: { mime_type: img.mime, data: img.data } });
    }
    let res: Response | null = null;
    const isRetryable = (s: number) => s === 404 || s === 408 || s === 429 || s >= 500;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const sendGemini = (model: string) =>
      fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cleanKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
          }),
        },
      );
    try {
      const tried = new Set<string>();
      // In browser fallback, try flash-lite first since flagship flash may already be returning 503
      for (const model of ['gemini-flash-lite-latest', 'gemini-flash-latest']) {
        tried.add(model);
        res = await sendGemini(model);
        if (res.ok || !isRetryable(res.status)) break;
        await wait(600);
      }
      if (!res || (!res.ok && isRetryable(res.status))) {
        const listRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(cleanKey)}`,
        );
        if (listRes.ok) {
          const listJson = (await listRes.json()) as {
            models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
          };
          const candidates = (listJson.models ?? [])
            .filter(
              (m) =>
                m.name &&
                m.supportedGenerationMethods?.includes('generateContent') &&
                !/tts|embedding|aqa|imagen|veo|audio|robotics|computer-use/i.test(m.name),
            )
            .map((m) => m.name!.replace(/^models\//, ''));
          const ordered = [
            ...candidates.filter((n) => /flash/i.test(n) && /lite/i.test(n)),
            ...candidates.filter((n) => /flash/i.test(n) && !/lite/i.test(n)),
            ...candidates.filter((n) => !/flash/i.test(n)),
          ];
          for (const model of ordered) {
            if (tried.has(model)) continue;
            tried.add(model);
            res = await sendGemini(model);
            if (res.ok || !isRetryable(res.status)) break;
            if (tried.size >= 5) break;
            await wait(600);
          }
        }
      }
    } catch (err) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      throw new Error(`ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ AI ได้${detail} กรุณาตรวจสอบอินเทอร์เน็ตหรือปิดตัวบล็อกโฆษณาชั่วคราว`);
    }
    if (!res || !res.ok) {
      throw new Error(
        res?.status === 400 || res?.status === 401 || res?.status === 403
          ? 'Gemini API Key ไม่ถูกต้องหรือไม่มีสิทธิ์ใช้งาน'
          : res?.status === 429
            ? 'Gemini API เกินโควตาชั่วคราว กรุณารอสักครู่แล้วลองใหม่'
            : res?.status === 503
              ? 'เซิร์ฟเวอร์ Google Gemini มีผู้ใช้งานหนาแน่นชั่วคราว (HTTP 503) กรุณารอ 10-20 วินาทีแล้วกดวิเคราะห์อีกครั้ง'
              : `เชื่อมต่อ Gemini API ไม่สำเร็จ (HTTP ${res?.status ?? 'network'})`,
      );
    }
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
    };
    const partsList = json.candidates?.[0]?.content?.parts ?? [];
    const nonThought = [...partsList].reverse().find((p) => typeof p.text === 'string' && !p.thought);
    rawText = nonThought?.text ?? partsList[partsList.length - 1]?.text ?? '';
  } else {
    const content: Array<Record<string, unknown>> = [
      { type: 'text', text: params.text?.trim() || 'วิเคราะห์อาหารจากรูปภาพและตอบเป็น JSON' },
    ];
    if (params.imageBase64) {
      const img = strip(params.imageBase64);
      content.push({ type: 'image_url', image_url: { url: `data:${img.mime};base64,${img.data}` } });
    }
    let res: Response;
    try {
      res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cleanKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: AI_FALLBACK_PROMPT },
            { role: 'user', content },
          ],
        }),
      });
    } catch {
      throw new Error('ไม่สามารถเชื่อมต่อ OpenAI API ได้ กรุณาตรวจสอบอินเทอร์เน็ตหรือ Deploy ฝั่ง API ใหม่');
    }
    if (!res.ok) {
      throw new Error(
        res.status === 401 || res.status === 403
          ? 'OpenAI API Key ไม่ถูกต้องหรือไม่มีสิทธิ์ใช้งาน'
          : res.status === 429
            ? 'OpenAI API เกินโควตาชั่วคราว กรุณาลองใหม่อีกสักครู่'
            : `เชื่อมต่อ OpenAI API ไม่สำเร็จ (HTTP ${res.status})`,
      );
    }
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    rawText = json.choices?.[0]?.message?.content ?? '';
  }

  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const startBrace = cleaned.indexOf('{');
  const endBrace = cleaned.lastIndexOf('}');
  const jsonSlice =
    startBrace !== -1 && endBrace > startBrace ? cleaned.slice(startBrace, endBrace + 1) : cleaned;
  const parsed = JSON.parse(jsonSlice) as Partial<AiMealAnalysisResult>;

  return {
    provider: params.provider,
    result: {
      meal_name: String(parsed.meal_name || 'เมนูอาหาร'),
      estimated_grams: Number(parsed.estimated_grams) || 250,
      kcal: Number(parsed.kcal) || 0,
      protein_g: Number(parsed.protein_g) || 0,
      carbs_g: Number(parsed.carbs_g) || 0,
      fat_g: Number(parsed.fat_g) || 0,
      confidence:
        parsed.confidence === 'high' || parsed.confidence === 'low' ? parsed.confidence : 'medium',
      items: Array.isArray(parsed.items) ? parsed.items : [],
      note: String(parsed.note || 'ค่าประมาณการจาก AI ควรตรวจสอบตัวเลขก่อนบันทึก'),
    },
  };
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
  analyzeMealWithAi: async (params: {
    provider: 'gemini' | 'openai';
    apiKey: string;
    text?: string;
    imageBase64?: string;
    mimeType?: string;
  }) => {
    const cleanKey = params.apiKey.replace(/[^\x21-\x7E]/g, '').trim();
    const bodyPayload = JSON.stringify({
      provider: params.provider,
      api_key: cleanKey,
      text: params.text,
      image_base64: params.imageBase64,
      mime_type: params.mimeType,
    });

    // 1. Prefer same-origin Next.js server proxy first (fixes iOS Safari CORS/ITP/AdBlock issues).
    try {
      const sameOriginRes = await fetch('/api/ai/analyze-meal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: bodyPayload,
      });
      if (sameOriginRes.ok) {
        return (await sameOriginRes.json()) as {
          provider: 'gemini' | 'openai';
          result: AiMealAnalysisResult;
        };
      }
      const errJson = (await sameOriginRes.json().catch(() => null)) as { message?: string } | null;
      if (sameOriginRes.status === 400 || errJson?.message) {
        throw new Error(errJson?.message ?? `AI request failed (${sameOriginRes.status})`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (
        msg.includes('ไม่ถูกต้อง') ||
        msg.includes('เกินโควตา') ||
        msg.includes('ผู้ใช้งานหนาแน่น') ||
        msg.includes('กรุณากรอก API Key') ||
        msg.includes('กรุณาแนบรูปภาพ')
      ) {
        throw err;
      }
      // Fall through to healthy-api proxy below if same-origin route unavailable
    }

    // 2. Fallback to healthy-api proxy
    try {
      return await apiFetch<{ provider: 'gemini' | 'openai'; result: AiMealAnalysisResult }>(
        '/api/ai/analyze-meal',
        {
          method: 'POST',
          body: bodyPayload,
        },
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (
        msg.includes('ไม่ถูกต้อง') ||
        msg.includes('เกินโควตา') ||
        msg.includes('ผู้ใช้งานหนาแน่น')
      ) {
        throw err;
      }
      // 3. Final fallback: direct browser request
      const status = (err as { status?: number }).status;
      if (!status || status === 404 || status === 413 || status >= 500) {
        return directBrowserAiFallback({ ...params, apiKey: cleanKey });
      }
      throw err;
    }
  },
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
  listLogs: (from?: string, to?: string) => {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    const qs = params.toString();
    return apiFetch<{ logs: DailyLog[] }>(`/api/logs${qs ? `?${qs}` : ''}`);
  },
  upsertDailyLog: (date: string, payload: UpsertDailyLogRequest) =>
    apiFetch<{ log: DailyLog }>(`/api/logs/${date}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  listExtraActivities: (date: string) =>
    apiFetch<{ activities: DailyExtraActivity[] }>(`/api/logs/${date}/activities`),
  addExtraActivity: (date: string, payload: CreateDailyExtraActivityRequest) =>
    apiFetch<{ activity: DailyExtraActivity }>(`/api/logs/${date}/activities`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteExtraActivity: (activityId: string) =>
    apiFetch<void>(`/api/activities/${activityId}`, { method: 'DELETE' }),

  // Itemized Meal Logs, Recent & Favorites
  listMealLogs: (date: string) =>
    apiFetch<{ items: MealLogItem[] }>(`/api/meal-logs/${date}`),
  addMealLog: (
    date: string,
    payload: {
      mode_id?: string | null;
      meal_order?: number;
      food_name: string;
      serving_label?: string | null;
      grams?: number | null;
      calories: number;
      protein_g: number;
      carbs_g: number;
      fat_g: number;
    },
  ) =>
    apiFetch<{ item: MealLogItem; totals: DailyMealTotals }>(`/api/meal-logs/${date}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteMealLog: (itemId: string) =>
    apiFetch<{ deleted: boolean; log_date?: string; totals?: DailyMealTotals }>(
      `/api/meal-logs/${itemId}`,
      { method: 'DELETE' },
    ),
  copyMealLogsFrom: (targetDate: string, sourceDate: string, modeId?: string | null) =>
    apiFetch<{ copied_count: number; items: MealLogItem[]; totals: DailyMealTotals }>(
      `/api/meal-logs/${targetDate}/copy-from`,
      {
        method: 'POST',
        body: JSON.stringify({ source_date: sourceDate, mode_id: modeId ?? null }),
      },
    ),
  listRecentFoods: () =>
    apiFetch<{
      items: Array<
        Pick<MealLogItem, 'food_name' | 'serving_label' | 'calories' | 'protein_g' | 'carbs_g' | 'fat_g'>
      >;
    }>('/api/meal-logs/recent'),
  listFavorites: () => apiFetch<{ favorites: FavoriteFood[] }>('/api/favorites'),
  saveFavorite: (payload: {
    food_name: string;
    serving_label?: string | null;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }) =>
    apiFetch<{ favorite: FavoriteFood }>('/api/favorites', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteFavorite: (id: string) =>
    apiFetch<void>(`/api/favorites/${id}`, { method: 'DELETE' }),

  // Per-set Workout Logs & Progressive Overload
  listWorkoutSets: (date: string) =>
    apiFetch<{ sets: WorkoutSetLog[] }>(`/api/workout-sets/${date}`),
  addWorkoutSet: (
    date: string,
    payload: {
      exercise_name: string;
      set_number?: number;
      weight_kg: number;
      reps: number;
      rpe?: number | null;
    },
  ) =>
    apiFetch<{ set: WorkoutSetLog }>(`/api/workout-sets/${date}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteWorkoutSet: (id: string) =>
    apiFetch<void>(`/api/workout-sets/${id}`, { method: 'DELETE' }),
  getOverloadSuggestion: (exerciseName: string, excludeDate?: string) => {
    const qs = new URLSearchParams({ exercise_name: exerciseName });
    if (excludeDate) qs.set('exclude_date', excludeDate);
    return apiFetch<{ suggestion: OverloadSuggestion }>(
      `/api/workout-sets/overload?${qs.toString()}`,
    );
  },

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
