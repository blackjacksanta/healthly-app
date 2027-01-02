import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { createRateLimiter } from '../lib/rateLimit.js';
import { config } from '../config.js';
import { requireAuth } from '../lib/auth.js';
import {
  type FoodItem,
  normalizeThaiFoodText,
  saveCustomFood,
  searchLocalFoods,
} from '../repositories/foodRepository.js';

const searchQuerySchema = z.object({
  q: z.string().max(100).optional(),
  source: z.enum(['all', 'local', 'usda', 'openfoodfacts']).default('all'),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});

const EXTERNAL_TIMEOUT_MS = 8_000;
const MIN_EXTERNAL_QUERY_LEN = 2;
const SEARCH_CACHE_TTL_MS = 30 * 60 * 1000;
const PROVIDER_COOLDOWN_MS = 20 * 1000;
const searchCache = new Map<string, { fetchedAt: number; items: FoodItem[] }>();
const providerCooldownUntil = new Map<string, number>();

function isCoolingDown(provider: string): boolean {
  const until = providerCooldownUntil.get(provider) ?? 0;
  return Date.now() < until;
}

function tripCooldown(provider: string): void {
  providerCooldownUntil.set(provider, Date.now() + PROVIDER_COOLDOWN_MS);
}

/**
 * Maps common Thai food keywords to English search terms so USDA & Open Food Facts
 * return relevant results even when users type in Thai.
 */
const THAI_TO_EN_FOOD_TERMS: Array<[string, string]> = [
  ['อกไก่', 'chicken breast'],
  ['สะโพกไก่', 'chicken thigh'],
  ['ไก่', 'chicken'],
  ['ไข่ขาว', 'egg white'],
  ['ไข่ต้ม', 'boiled egg'],
  ['ไข่ดาว', 'fried egg'],
  ['ไข่', 'egg'],
  ['แซลมอน', 'salmon'],
  ['ทูน่า', 'tuna'],
  ['ปลา', 'fish'],
  ['กุ้ง', 'shrimp'],
  ['หมูสันใน', 'pork tenderloin'],
  ['หมู', 'pork'],
  ['เนื้อวัว', 'beef'],
  ['เนื้อ', 'beef'],
  ['เต้าหู้', 'tofu'],
  ['เวย์', 'whey protein'],
  ['โปรตีน', 'protein'],
  ['ข้าวกล้อง', 'brown rice'],
  ['ข้าวไรซ์เบอร์รี่', 'black rice'],
  ['ข้าวโอ๊ต', 'rolled oats'],
  ['โอ๊ต', 'oats'],
  ['ข้าว', 'rice'],
  ['ขนมปัง', 'whole wheat bread'],
  ['มันเทศ', 'sweet potato'],
  ['มันฝรั่ง', 'potato'],
  ['ก๋วยเตี๋ยว', 'rice noodle'],
  ['เส้น', 'noodle'],
  ['กรีกโยเกิร์ต', 'greek yogurt'],
  ['โยเกิร์ต', 'yogurt'],
  ['นมถั่วเหลือง', 'soy milk'],
  ['นม', 'milk'],
  ['กล้วย', 'banana'],
  ['แอปเปิ้ล', 'apple'],
  ['อะโวคาโด', 'avocado'],
  ['อัลมอนด์', 'almonds'],
  ['เนยถั่ว', 'peanut butter'],
  ['ถั่ว', 'nuts'],
  ['น้ำมันมะกอก', 'olive oil'],
  ['กาแฟ', 'coffee'],
  ['อเมริกาโน่', 'americano coffee'],
  ['สลัด', 'salad'],
  ['กะเพรา', 'thai basil chicken'],
  ['ข้าวมันไก่', 'chicken rice'],
  ['ผัดไทย', 'pad thai'],
  ['ส้มตำ', 'papaya salad'],
  ['ต้มยำ', 'tom yum'],
  ['โจ๊ก', 'rice porridge'],
  ['บรอกโคลี', 'broccoli'],
  ['ผัก', 'vegetables'],
  ['ชีส', 'cheese'],
  ['สตรอว์เบอร์รี', 'strawberry'],
  ['บลูเบอร์รี', 'blueberry'],
];

function translateThaiToEnglishQuery(rawQuery: string): string {
  const normalized = normalizeThaiFoodText(rawQuery);
  const hasThai = /[\u0E00-\u0E7F]/.test(normalized);
  if (!hasThai) return normalized;

  for (const [thai, en] of THAI_TO_EN_FOOD_TERMS) {
    if (normalized.includes(thai)) {
      return en;
    }
  }
  return normalized;
}

function getCached(key: string): FoodItem[] | null {
  const hit = searchCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.fetchedAt > SEARCH_CACHE_TTL_MS) {
    searchCache.delete(key);
    return null;
  }
  return hit.items;
}

function setCached(key: string, items: FoodItem[]): void {
  if (searchCache.size > 200) {
    const firstKey = searchCache.keys().next().value;
    if (firstKey) searchCache.delete(firstKey);
  }
  searchCache.set(key, { fetchedAt: Date.now(), items });
}

async function searchUsdaFoods(rawQuery: string, limit: number): Promise<FoodItem[]> {
  if (!config.usdaApiKey || !rawQuery) return [];
  const q = translateThaiToEnglishQuery(rawQuery);
  const cacheKey = `usda:${q}:${limit}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search');
  url.searchParams.set('api_key', config.usdaApiKey);
  url.searchParams.set('query', q);
  url.searchParams.set('pageSize', String(Math.min(limit, 20)));
  url.searchParams.set('dataType', 'Foundation,SR Legacy,Survey (FNDDS)');

  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`USDA HTTP ${res.status}`);

  const json = (await res.json()) as {
    foods?: Array<{
      fdcId: number;
      description: string;
      foodCategory?: string;
      servingSize?: number;
      servingSizeUnit?: string;
      foodNutrients?: Array<{
        nutrientId?: number;
        nutrientNumber?: string;
        value?: number;
      }>;
    }>;
  };

  const items: FoodItem[] = (json.foods ?? []).map((food) => {
    const nutrients = food.foodNutrients ?? [];
    const getVal = (num: string, id: number) =>
      nutrients.find((n) => n.nutrientNumber === num || n.nutrientId === id)?.value ?? 0;

    const kcal = Math.round(getVal('208', 1008) * 10) / 10;
    const protein = Math.round(getVal('203', 1003) * 10) / 10;
    const fat = Math.round(getVal('204', 1004) * 10) / 10;
    const carbs = Math.round(getVal('205', 1005) * 10) / 10;
    const servingGrams =
      food.servingSize && food.servingSize > 0 && food.servingSizeUnit?.toLowerCase() === 'g'
        ? food.servingSize
        : 100;

    return {
      id: `usda-${food.fdcId}`,
      name: food.description,
      name_en: food.description,
      category: food.foodCategory ?? 'usda',
      kcal_per_100g: kcal,
      protein_per_100g: protein,
      carbs_per_100g: carbs,
      fat_per_100g: fat,
      serving_label: servingGrams === 100 ? '100 กรัม' : `1 เสิร์ฟ (${Math.round(servingGrams)}g)`,
      serving_grams: servingGrams,
      source: 'usda',
      external_id: String(food.fdcId),
    };
  });

  setCached(cacheKey, items);
  return items;
}

async function searchOpenFoodFacts(rawQuery: string, limit: number): Promise<FoodItem[]> {
  if (!rawQuery) return [];
  const q = translateThaiToEnglishQuery(rawQuery);
  const cacheKey = `off:${q}:${limit}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  // Use Open Food Facts' modern Search-a-licious endpoint (far faster and more reliable than cgi/search.pl).
  const url = new URL('https://search.openfoodfacts.org/search');
  url.searchParams.set('q', q);
  url.searchParams.set('page_size', String(Math.min(limit, 20)));
  url.searchParams.set(
    'fields',
    'code,product_name,brands,nutriments,serving_quantity,image_front_small_url,image_small_url,image_url',
  );

  const res = await fetch(url.toString(), {
    signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
    headers: {
      Accept: 'application/json',
      'User-Agent': 'PuenKhumKal/1.0 (https://github.com/blackjacksanta/healthly-app)',
    },
  });
  if (!res.ok) throw new Error(`Open Food Facts HTTP ${res.status}`);

  const json = (await res.json()) as {
    hits?: Array<{
      code?: string;
      product_name?: string;
      brands?: string;
      serving_quantity?: number | string;
      image_front_small_url?: string;
      image_small_url?: string;
      image_url?: string;
      nutriments?: {
        'energy-kcal_100g'?: number;
        'energy-kcal'?: number;
        proteins_100g?: number;
        carbohydrates_100g?: number;
        fat_100g?: number;
      };
    }>;
  };

  const items: FoodItem[] = (json.hits ?? [])
    .filter(
      (p) =>
        p.product_name &&
        (p.nutriments?.['energy-kcal_100g'] !== undefined ||
          p.nutriments?.['energy-kcal'] !== undefined),
    )
    .map((p) => {
      const servingNum = Number(p.serving_quantity);
      const servingGrams = Number.isFinite(servingNum) && servingNum > 0 ? servingNum : 100;
      const kcalPer100 =
        p.nutriments?.['energy-kcal_100g'] ?? p.nutriments?.['energy-kcal'] ?? 0;
      const displayName = p.brands ? `${p.product_name} (${p.brands})` : p.product_name!;
      return {
        id: `off-${p.code ?? displayName}`,
        name: displayName,
        name_en: p.product_name ?? null,
        category: 'packaged',
        kcal_per_100g: Math.round(kcalPer100 * 10) / 10,
        protein_per_100g: Math.round((p.nutriments?.proteins_100g ?? 0) * 10) / 10,
        carbs_per_100g: Math.round((p.nutriments?.carbohydrates_100g ?? 0) * 10) / 10,
        fat_per_100g: Math.round((p.nutriments?.fat_100g ?? 0) * 10) / 10,
        serving_label:
          servingGrams === 100 ? '100 กรัม' : `1 เสิร์ฟ (${Math.round(servingGrams)}g)`,
        serving_grams: servingGrams,
        source: 'openfoodfacts',
        external_id: p.code ?? null,
        image_url: p.image_front_small_url || p.image_small_url || p.image_url || null,
      };
    });

  setCached(cacheKey, items);
  return items;
}

export async function foodRoutes(app: FastifyInstance): Promise<void> {
  /**
   * Hybrid food search with Thai normalization, Thai->English translation,
   * fast 3.5s external timeouts, and 10-minute result caching.
   */
  const foodSearchLimit = createRateLimiter({ name: 'food-search', max: 60, windowMs: 60_000 });
  app.get('/api/foods/search', { preHandler: foodSearchLimit }, async (request, reply) => {
    const parsed = searchQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid search query.',
        statusCode: 400,
      });
    }

    const q = parsed.data.q?.trim() ?? '';
    const { source, limit } = parsed.data;
    const translatedQuery = translateThaiToEnglishQuery(q);

    const tasks: Array<Promise<FoodItem[]>> = [];
    const warnings: string[] = [];

    const formatExternalErr = (provider: string, err: unknown): string => {
      const e = err as { name?: string; message?: string };
      if (e?.name === 'TimeoutError' || e?.name === 'AbortError') {
        return `${provider} ใช้เวลาตอบนานเกิน ${EXTERNAL_TIMEOUT_MS / 1000} วินาที`;
      }
      if (e?.message?.includes('403')) return `${provider} ปฏิเสธสิทธิ์ (ตรวจสอบ API Key)`;
      if (e?.message?.includes('429')) return `${provider} เกินโควตาชั่วคราว (ลองใหม่อีกสักครู่)`;
      if (e?.message?.includes('HTTP ')) return `${provider} ตอบกลับผิดพลาด (${e.message})`;
      return `${provider} เชื่อมต่อไม่ได้ชั่วคราว`;
    };

    if (source === 'all' || source === 'local') {
      tasks.push(searchLocalFoods(q, limit));
    }
    const canSearchExternal = q.length >= MIN_EXTERNAL_QUERY_LEN;
    if ((source === 'all' || source === 'usda') && canSearchExternal) {
      if (config.usdaApiKey) {
        if (isCoolingDown('usda')) {
          warnings.push('USDA พักการเชื่อมต่อชั่วคราว (ลองใหม่อีก 1 นาที)');
        } else {
          tasks.push(
            searchUsdaFoods(q, limit).catch((err) => {
              app.log.warn({ err }, 'USDA lookup failed');
              const msg = formatExternalErr('USDA', err);
              if (msg.includes('429') || msg.includes('503')) tripCooldown('usda');
              warnings.push(msg);
              return [];
            }),
          );
        }
      } else if (source === 'usda') {
        warnings.push('ยังไม่ได้ตั้งค่า USDA_API_KEY บนเซิร์ฟเวอร์');
      }
    }
    if ((source === 'all' || source === 'openfoodfacts') && canSearchExternal) {
      if (isCoolingDown('openfoodfacts')) {
        if (source === 'openfoodfacts') {
          warnings.push('Open Food Facts พักการเชื่อมต่อชั่วคราว (ลองใหม่อีกสักครู่)');
        }
      } else {
        tasks.push(
          searchOpenFoodFacts(q, limit).catch((err) => {
            app.log.warn({ err }, 'Open Food Facts lookup failed');
            const msg = formatExternalErr('Open Food Facts', err);
            if (msg.includes('429') || msg.includes('503')) tripCooldown('openfoodfacts');
            if (source === 'openfoodfacts') warnings.push(msg);
            return [];
          }),
        );
      }
    }

    const batches = await Promise.all(tasks);
    const foods = batches.flat();

    return reply.send({
      query: q,
      translated_query: translatedQuery !== normalizeThaiFoodText(q) ? translatedQuery : null,
      source,
      usda_enabled: Boolean(config.usdaApiKey),
      total: foods.length,
      foods,
      warnings,
    });
  });

  app.get<{ Params: { code: string } }>('/api/foods/barcode/:code', async (request, reply) => {
    const code = request.params.code.replace(/[^0-9]/g, '');
    if (!code) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid barcode.',
        statusCode: 400,
      });
    }

    try {
      const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json`, {
        signal: AbortSignal.timeout(EXTERNAL_TIMEOUT_MS),
      });
      if (!res.ok) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Product not found for this barcode.',
          statusCode: 404,
        });
      }
      const json = (await res.json()) as {
        status?: number;
        product?: {
          product_name?: string;
          brands?: string;
          serving_quantity?: number | string;
          image_front_small_url?: string;
          image_small_url?: string;
          image_url?: string;
          nutriments?: {
            'energy-kcal_100g'?: number;
            proteins_100g?: number;
            carbohydrates_100g?: number;
            fat_100g?: number;
          };
        };
      };
      if (!json.product || json.status === 0) {
        return reply.status(404).send({
          error: 'Not Found',
          message: 'Product not found.',
          statusCode: 404,
        });
      }

      const p = json.product;
      const servingNum = Number(p.serving_quantity);
      const servingGrams = Number.isFinite(servingNum) && servingNum > 0 ? servingNum : 100;
      return reply.send({
        food: {
          id: `off-${code}`,
          name: p.brands ? `${p.product_name} (${p.brands})` : (p.product_name ?? code),
          name_en: p.product_name ?? null,
          category: 'packaged',
          kcal_per_100g: Math.round((p.nutriments?.['energy-kcal_100g'] ?? 0) * 10) / 10,
          protein_per_100g: Math.round((p.nutriments?.proteins_100g ?? 0) * 10) / 10,
          carbs_per_100g: Math.round((p.nutriments?.carbohydrates_100g ?? 0) * 10) / 10,
          fat_per_100g: Math.round((p.nutriments?.fat_100g ?? 0) * 10) / 10,
          serving_label:
            servingGrams === 100 ? '100 กรัม' : `1 เสิร์ฟ (${Math.round(servingGrams)}g)`,
          serving_grams: servingGrams,
          source: 'openfoodfacts',
          external_id: code,
          image_url: p.image_front_small_url || p.image_small_url || p.image_url || null,
        } satisfies FoodItem,
      });
    } catch {
      return reply.status(502).send({
        error: 'Bad Gateway',
        message: 'Unable to reach Open Food Facts.',
        statusCode: 502,
      });
    }
  });

  /**
   * Save a user-confirmed food (e.g. from AI meal analysis) into PostgreSQL `foods`
   * so it can be reused in future hybrid food searches.
   */
  app.post('/api/foods/custom', { preHandler: requireAuth }, async (request, reply) => {
    const schema = z.object({
      name: z.string().min(1).max(160),
      serving_grams: z.number().min(1).max(5000),
      serving_label: z.string().max(80).optional(),
      kcal: z.number().min(0).max(10000),
      protein_g: z.number().min(0).max(1000),
      carbs_g: z.number().min(0).max(2000),
      fat_g: z.number().min(0).max(1000),
      category: z.string().max(40).optional(),
    });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid custom food payload.',
        statusCode: 400,
      });
    }
    const food = await saveCustomFood({ ...parsed.data, source: 'custom' });
    return reply.status(201).send({ food });
  });
}
