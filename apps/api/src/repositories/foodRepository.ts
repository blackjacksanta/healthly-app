import { query } from '../lib/db.js';

export type FoodSource = 'thai_ref' | 'usda' | 'openfoodfacts' | 'custom';

export interface FoodItem {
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
  source: FoodSource;
  external_id: string | null;
  image_url?: string | null;
}

interface FoodRow {
  id: string;
  name: string;
  name_en: string | null;
  category: string;
  kcal_per_100g: string | number;
  protein_per_100g: string | number;
  carbs_per_100g: string | number;
  fat_per_100g: string | number;
  serving_label: string;
  serving_grams: string | number;
  source: FoodSource;
  external_id: string | null;
}

function mapFood(row: FoodRow): FoodItem {
  return {
    id: row.id,
    name: row.name,
    name_en: row.name_en,
    category: row.category,
    kcal_per_100g: Number(row.kcal_per_100g),
    protein_per_100g: Number(row.protein_per_100g),
    carbs_per_100g: Number(row.carbs_per_100g),
    fat_per_100g: Number(row.fat_per_100g),
    serving_label: row.serving_label,
    serving_grams: Number(row.serving_grams),
    source: row.source,
    external_id: row.external_id,
  };
}

/**
 * Normalize common Thai spelling variants so typos like "กระเพรา" still match "กะเพรา".
 */
export function normalizeThaiFoodText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replaceAll('กระเพรา', 'กะเพรา')
    .replaceAll('ผัดกระเพรา', 'กะเพรา')
    .replaceAll('โยเกิต', 'โยเกิร์ต')
    .replaceAll('อโวคาโด', 'อะโวคาโด')
    .replaceAll('อัลม่อน', 'อัลมอนด์')
    .replaceAll('อัลมอน', 'อัลมอนด์')
    .replaceAll('แอปเปิล', 'แอปเปิ้ล')
    .replaceAll('แซลม่อน', 'แซลมอน')
    .replaceAll('ก้วยเตี๋ยว', 'ก๋วยเตี๋ยว')
    .replaceAll('ก๊วยเตี๋ยว', 'ก๋วยเตี๋ยว')
    .replaceAll('ไส้กรอก', 'ไส้กรอก')
    .replace(/\s+/g, ' ');
}

export async function searchLocalFoods(q: string, limit = 30): Promise<FoodItem[]> {
  const normalized = normalizeThaiFoodText(q);
  if (!normalized) {
    const res = await query<FoodRow>(
      `SELECT id, name, name_en, category, kcal_per_100g, protein_per_100g, carbs_per_100g,
              fat_per_100g, serving_label, serving_grams, source, external_id
       FROM foods
       ORDER BY category ASC, name ASC
       LIMIT $1`,
      [limit],
    );
    return res.rows.map(mapFood);
  }

  const tokens = normalized.split(' ').filter((t) => t.length > 0).slice(0, 5);
  const fullPattern = `%${normalized}%`;
  const tokenPatterns = tokens.map((t) => `%${t}%`);

  // Strictly parameterized query: matches full phrase OR any search token, ranked by relevance.
  const res = await query<FoodRow>(
    `SELECT id, name, name_en, category, kcal_per_100g, protein_per_100g, carbs_per_100g,
            fat_per_100g, serving_label, serving_grams, source, external_id
     FROM foods
     WHERE name ILIKE $1
        OR COALESCE(name_en, '') ILIKE $1
        OR name ILIKE ANY($2::text[])
        OR COALESCE(name_en, '') ILIKE ANY($2::text[])
        OR category ILIKE ANY($2::text[])
     ORDER BY
       CASE
         WHEN name ILIKE $1 OR COALESCE(name_en, '') ILIKE $1 THEN 0
         ELSE 1
       END ASC,
       name ASC
     LIMIT $3`,
    [fullPattern, tokenPatterns, limit],
  );
  return res.rows.map(mapFood);
}

export async function saveCustomFood(input: {
  name: string;
  category?: string;
  serving_grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  serving_label?: string;
  source?: FoodSource;
}): Promise<FoodItem> {
  const grams = Math.max(1, input.serving_grams);
  const factor = 100 / grams;
  const kcalPer100 = Math.round(input.kcal * factor * 10) / 10;
  const proteinPer100 = Math.round(input.protein_g * factor * 10) / 10;
  const carbsPer100 = Math.round(input.carbs_g * factor * 10) / 10;
  const fatPer100 = Math.round(input.fat_g * factor * 10) / 10;
  const servingLabel = input.serving_label?.trim() || `1 เสิร์ฟ (${Math.round(grams)}g)`;
  const source: FoodSource = input.source ?? 'custom';

  const res = await query<FoodRow>(
    `INSERT INTO foods (
       name, name_en, category, kcal_per_100g, protein_per_100g, carbs_per_100g,
       fat_per_100g, serving_label, serving_grams, source
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     ON CONFLICT (source, name) DO UPDATE SET
       kcal_per_100g = EXCLUDED.kcal_per_100g,
       protein_per_100g = EXCLUDED.protein_per_100g,
       carbs_per_100g = EXCLUDED.carbs_per_100g,
       fat_per_100g = EXCLUDED.fat_per_100g,
       serving_label = EXCLUDED.serving_label,
       serving_grams = EXCLUDED.serving_grams
     RETURNING id, name, name_en, category, kcal_per_100g, protein_per_100g, carbs_per_100g,
               fat_per_100g, serving_label, serving_grams, source, external_id`,
    [
      input.name.trim(),
      null,
      input.category ?? 'ai_saved',
      kcalPer100,
      proteinPer100,
      carbsPer100,
      fatPer100,
      servingLabel,
      Math.round(grams * 10) / 10,
      source,
    ],
  );
  const row = res.rows[0];
  if (!row) throw new Error('Failed to save custom food');
  return mapFood(row);
}
