import { query, withTransaction } from '../lib/db.js';
import type { PoolClient } from 'pg';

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

export interface DailyMealTotals {
  actual_calories: number;
  actual_protein_g: number;
  actual_carbs_g: number;
  actual_fat_g: number;
}

interface MealLogItemRow {
  id: string;
  user_id: string;
  log_date: string | Date;
  meal_order: number;
  food_name: string;
  serving_label: string | null;
  grams: string | number | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  created_at: string | Date;
}

interface FavoriteFoodRow {
  id: string;
  user_id: string;
  food_name: string;
  serving_label: string | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  created_at: string | Date;
}

function mapDateOnly(v: string | Date): string {
  return v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10);
}

function mapMealLogItem(row: MealLogItemRow): MealLogItem {
  return {
    id: row.id,
    user_id: row.user_id,
    log_date: mapDateOnly(row.log_date),
    meal_order: row.meal_order,
    food_name: row.food_name,
    serving_label: row.serving_label,
    grams: row.grams === null ? null : Number(row.grams),
    calories: row.calories,
    protein_g: row.protein_g,
    carbs_g: row.carbs_g,
    fat_g: row.fat_g,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

function mapFavorite(row: FavoriteFoodRow): FavoriteFood {
  return {
    id: row.id,
    user_id: row.user_id,
    food_name: row.food_name,
    serving_label: row.serving_label,
    calories: row.calories,
    protein_g: row.protein_g,
    carbs_g: row.carbs_g,
    fat_g: row.fat_g,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  };
}

/**
 * Recompute daily_logs nutrition totals strictly from meal_log_items inside a transaction.
 */
async function syncDailyLogTotals(
  client: PoolClient,
  userId: string,
  logDate: string,
  modeId?: string | null,
): Promise<DailyMealTotals> {
  const sumRes = await client.query<{
    total_cal: string;
    total_p: string;
    total_c: string;
    total_f: string;
  }>(
    `SELECT COALESCE(SUM(calories), 0)::text AS total_cal,
            COALESCE(SUM(protein_g), 0)::text AS total_p,
            COALESCE(SUM(carbs_g), 0)::text AS total_c,
            COALESCE(SUM(fat_g), 0)::text AS total_f
     FROM meal_log_items
     WHERE user_id = $1 AND log_date = $2::date`,
    [userId, logDate],
  );

  const totals: DailyMealTotals = {
    actual_calories: Number(sumRes.rows[0]?.total_cal ?? 0),
    actual_protein_g: Number(sumRes.rows[0]?.total_p ?? 0),
    actual_carbs_g: Number(sumRes.rows[0]?.total_c ?? 0),
    actual_fat_g: Number(sumRes.rows[0]?.total_f ?? 0),
  };

  await client.query(
    `INSERT INTO daily_logs (
       user_id, mode_id, log_date,
       actual_calories, actual_protein_g, actual_carbs_g, actual_fat_g
     ) VALUES ($1, $2, $3::date, $4, $5, $6, $7)
     ON CONFLICT (user_id, log_date) DO UPDATE SET
       mode_id = COALESCE(EXCLUDED.mode_id, daily_logs.mode_id),
       actual_calories = EXCLUDED.actual_calories,
       actual_protein_g = EXCLUDED.actual_protein_g,
       actual_carbs_g = EXCLUDED.actual_carbs_g,
       actual_fat_g = EXCLUDED.actual_fat_g`,
    [
      userId,
      modeId ?? null,
      logDate,
      totals.actual_calories,
      totals.actual_protein_g,
      totals.actual_carbs_g,
      totals.actual_fat_g,
    ],
  );

  return totals;
}

export async function listMealLogItems(userId: string, logDate: string): Promise<MealLogItem[]> {
  const res = await query<MealLogItemRow>(
    `SELECT id, user_id, log_date, meal_order, food_name, serving_label, grams,
            calories, protein_g, carbs_g, fat_g, created_at
     FROM meal_log_items
     WHERE user_id = $1 AND log_date = $2::date
     ORDER BY meal_order ASC, created_at ASC`,
    [userId, logDate],
  );
  return res.rows.map(mapMealLogItem);
}

export async function addMealLogItem(
  userId: string,
  logDate: string,
  input: {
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
): Promise<{ item: MealLogItem; totals: DailyMealTotals }> {
  return withTransaction(async (client) => {
    const res = await client.query<MealLogItemRow>(
      `INSERT INTO meal_log_items (
         user_id, log_date, meal_order, food_name, serving_label, grams,
         calories, protein_g, carbs_g, fat_g
       ) VALUES ($1, $2::date, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING id, user_id, log_date, meal_order, food_name, serving_label, grams,
                 calories, protein_g, carbs_g, fat_g, created_at`,
      [
        userId,
        logDate,
        input.meal_order ?? 1,
        input.food_name.trim(),
        input.serving_label ?? null,
        input.grams ?? null,
        Math.round(input.calories),
        Math.round(input.protein_g),
        Math.round(input.carbs_g),
        Math.round(input.fat_g),
      ],
    );
    const row = res.rows[0];
    if (!row) throw new Error('Failed to insert meal log item');
    const totals = await syncDailyLogTotals(client, userId, logDate, input.mode_id);
    return { item: mapMealLogItem(row), totals };
  });
}

export async function deleteMealLogItem(
  userId: string,
  itemId: string,
): Promise<{ deleted: boolean; log_date?: string; totals?: DailyMealTotals }> {
  return withTransaction(async (client) => {
    const del = await client.query<{ log_date: string | Date }>(
      `DELETE FROM meal_log_items
       WHERE id = $1 AND user_id = $2
       RETURNING log_date`,
      [itemId, userId],
    );
    const row = del.rows[0];
    if (!row) return { deleted: false };
    const logDate = mapDateOnly(row.log_date);
    const totals = await syncDailyLogTotals(client, userId, logDate);
    return { deleted: true, log_date: logDate, totals };
  });
}

export async function copyMealLogsFromDate(
  userId: string,
  targetDate: string,
  sourceDate: string,
  modeId?: string | null,
): Promise<{ copied_count: number; items: MealLogItem[]; totals: DailyMealTotals }> {
  return withTransaction(async (client) => {
    const inserted = await client.query<MealLogItemRow>(
      `INSERT INTO meal_log_items (
         user_id, log_date, meal_order, food_name, serving_label, grams,
         calories, protein_g, carbs_g, fat_g
       )
       SELECT user_id, $2::date, meal_order, food_name, serving_label, grams,
              calories, protein_g, carbs_g, fat_g
       FROM meal_log_items
       WHERE user_id = $1 AND log_date = $3::date
       ORDER BY meal_order ASC, created_at ASC
       RETURNING id, user_id, log_date, meal_order, food_name, serving_label, grams,
                 calories, protein_g, carbs_g, fat_g, created_at`,
      [userId, targetDate, sourceDate],
    );
    const totals = await syncDailyLogTotals(client, userId, targetDate, modeId);
    return {
      copied_count: inserted.rowCount ?? 0,
      items: inserted.rows.map(mapMealLogItem),
      totals,
    };
  });
}

export async function listRecentDistinctFoods(
  userId: string,
  limit = 12,
): Promise<Array<Pick<MealLogItem, 'food_name' | 'serving_label' | 'calories' | 'protein_g' | 'carbs_g' | 'fat_g'>>> {
  const res = await query<{
    food_name: string;
    serving_label: string | null;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }>(
    `SELECT DISTINCT ON (LOWER(food_name))
            food_name, serving_label, calories, protein_g, carbs_g, fat_g
     FROM meal_log_items
     WHERE user_id = $1
     ORDER BY LOWER(food_name), created_at DESC
     LIMIT $2`,
    [userId, limit],
  );
  return res.rows;
}

export async function listFavoriteFoods(userId: string): Promise<FavoriteFood[]> {
  const res = await query<FavoriteFoodRow>(
    `SELECT id, user_id, food_name, serving_label, calories, protein_g, carbs_g, fat_g, created_at
     FROM favorite_foods
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId],
  );
  return res.rows.map(mapFavorite);
}

export async function upsertFavoriteFood(
  userId: string,
  input: {
    food_name: string;
    serving_label?: string | null;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  },
): Promise<FavoriteFood> {
  const res = await query<FavoriteFoodRow>(
    `INSERT INTO favorite_foods (user_id, food_name, serving_label, calories, protein_g, carbs_g, fat_g)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (user_id, food_name) DO UPDATE SET
       serving_label = EXCLUDED.serving_label,
       calories = EXCLUDED.calories,
       protein_g = EXCLUDED.protein_g,
       carbs_g = EXCLUDED.carbs_g,
       fat_g = EXCLUDED.fat_g
     RETURNING id, user_id, food_name, serving_label, calories, protein_g, carbs_g, fat_g, created_at`,
    [
      userId,
      input.food_name.trim(),
      input.serving_label ?? null,
      Math.round(input.calories),
      Math.round(input.protein_g),
      Math.round(input.carbs_g),
      Math.round(input.fat_g),
    ],
  );
  const row = res.rows[0];
  if (!row) throw new Error('Failed to save favorite food');
  return mapFavorite(row);
}

export async function deleteFavoriteFood(userId: string, favoriteId: string): Promise<boolean> {
  const res = await query(
    `DELETE FROM favorite_foods WHERE id = $1 AND user_id = $2`,
    [favoriteId, userId],
  );
  return (res.rowCount ?? 0) > 0;
}
