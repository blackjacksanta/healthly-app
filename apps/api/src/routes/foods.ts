import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { config } from '../config.js';
import { type FoodItem, searchLocalFoods } from '../repositories/foodRepository.js';

const searchQuerySchema = z.object({
  q: z.string().max(100).optional(),
  source: z.enum(['all', 'local', 'usda', 'openfoodfacts']).default('all'),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

async function searchUsdaFoods(q: string, limit: number): Promise<FoodItem[]> {
  if (!config.usdaApiKey || !q) return [];

  const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search');
  url.searchParams.set('api_key', config.usdaApiKey);
  url.searchParams.set('query', q);
  url.searchParams.set('pageSize', String(Math.min(limit, 20)));
  url.searchParams.set('dataType', 'Foundation,SR Legacy,Survey (FNDDS)');

  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(7_000) });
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

  return (json.foods ?? []).map((food) => {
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
}

async function searchOpenFoodFacts(q: string, limit: number): Promise<FoodItem[]> {
  if (!q) return [];

  const url = new URL('https://world.openfoodfacts.org/cgi/search.pl');
  url.searchParams.set('search_terms', q);
  url.searchParams.set('search_simple', '1');
  url.searchParams.set('action', 'process');
  url.searchParams.set('json', '1');
  url.searchParams.set('page_size', String(Math.min(limit, 15)));
  url.searchParams.set('fields', 'code,product_name,brands,nutriments,serving_quantity');

  const res = await fetch(url.toString(), {
    signal: AbortSignal.timeout(7_000),
    headers: { 'User-Agent': 'HealthyAPP/1.0 (https://github.com/blackjacksanta/healthly-app)' },
  });
  if (!res.ok) throw new Error(`Open Food Facts HTTP ${res.status}`);

  const json = (await res.json()) as {
    products?: Array<{
      code?: string;
      product_name?: string;
      brands?: string;
      serving_quantity?: number | string;
      nutriments?: {
        'energy-kcal_100g'?: number;
        proteins_100g?: number;
        carbohydrates_100g?: number;
        fat_100g?: number;
      };
    }>;
  };

  return (json.products ?? [])
    .filter((p) => p.product_name && p.nutriments?.['energy-kcal_100g'] !== undefined)
    .map((p) => {
      const servingNum = Number(p.serving_quantity);
      const servingGrams = Number.isFinite(servingNum) && servingNum > 0 ? servingNum : 100;
      const displayName = p.brands ? `${p.product_name} (${p.brands})` : p.product_name!;
      return {
        id: `off-${p.code ?? displayName}`,
        name: displayName,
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
        external_id: p.code ?? null,
      };
    });
}

export async function foodRoutes(app: FastifyInstance): Promise<void> {
  /**
   * Hybrid food search: Local PostgreSQL (Thai FCD + staples) + USDA FoodData Central + Open Food Facts.
   */
  app.get('/api/foods/search', async (request, reply) => {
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

    const tasks: Array<Promise<FoodItem[]>> = [];
    const warnings: string[] = [];

    if (source === 'all' || source === 'local') {
      tasks.push(searchLocalFoods(q, limit));
    }
    if ((source === 'all' || source === 'usda') && q) {
      if (config.usdaApiKey) {
        tasks.push(
          searchUsdaFoods(q, limit).catch((err) => {
            app.log.warn({ err }, 'USDA lookup failed');
            warnings.push('ไม่สามารถดึงข้อมูลจาก USDA ได้ชั่วคราว');
            return [];
          }),
        );
      } else if (source === 'usda') {
        warnings.push('ยังไม่ได้ตั้งค่า USDA_API_KEY บนเซิร์ฟเวอร์');
      }
    }
    if ((source === 'all' || source === 'openfoodfacts') && q) {
      tasks.push(
        searchOpenFoodFacts(q, limit).catch((err) => {
          app.log.warn({ err }, 'Open Food Facts lookup failed');
          warnings.push('ไม่สามารถดึงข้อมูลจาก Open Food Facts ได้ชั่วคราว');
          return [];
        }),
      );
    }

    const batches = await Promise.all(tasks);
    const foods = batches.flat();

    return reply.send({
      query: q,
      source,
      usda_enabled: Boolean(config.usdaApiKey),
      total: foods.length,
      foods,
      warnings,
    });
  });

  /**
   * Barcode lookup via Open Food Facts (for future iOS camera food scanner).
   */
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
        signal: AbortSignal.timeout(7_000),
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
}
