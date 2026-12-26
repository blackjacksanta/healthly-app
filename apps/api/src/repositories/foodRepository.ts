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

export async function searchLocalFoods(q: string, limit = 30): Promise<FoodItem[]> {
  if (!q) {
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

  const pattern = `%${q}%`;
  const res = await query<FoodRow>(
    `SELECT id, name, name_en, category, kcal_per_100g, protein_per_100g, carbs_per_100g,
            fat_per_100g, serving_label, serving_grams, source, external_id
     FROM foods
     WHERE name ILIKE $1 OR COALESCE(name_en, '') ILIKE $1 OR category ILIKE $1
     ORDER BY name ASC
     LIMIT $2`,
    [pattern, limit],
  );
  return res.rows.map(mapFood);
}
