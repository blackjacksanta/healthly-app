'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  type DailyMealTotals,
  type FavoriteFood,
  type MealLogItem,
  webApi,
} from '@/lib/api';
import { addDaysIso } from '@/lib/date';

interface TodayMealLogPanelProps {
  todayDate: string;
  activeModeId: string | null;
  refreshToken: number;
  onTotalsChanged: (totals: DailyMealTotals) => void;
}

export function TodayMealLogPanel({
  todayDate,
  activeModeId,
  refreshToken,
  onTotalsChanged,
}: TodayMealLogPanelProps) {
  const [items, setItems] = useState<MealLogItem[]>([]);
  const [favorites, setFavorites] = useState<FavoriteFood[]>([]);
  const [recentFoods, setRecentFoods] = useState<
    Array<
      Pick<MealLogItem, 'food_name' | 'serving_label' | 'calories' | 'protein_g' | 'carbs_g' | 'fat_g'>
    >
  >([]);
  const [quickTab, setQuickTab] = useState<'favorites' | 'recent'>('favorites');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!todayDate) return;
    try {
      const [logRes, favRes, recRes] = await Promise.all([
        webApi.listMealLogs(todayDate),
        webApi.listFavorites(),
        webApi.listRecentFoods(),
      ]);
      setItems(logRes.items);
      setFavorites(favRes.favorites);
      setRecentFoods(recRes.items);
    } catch {
      // keep existing UI quiet if unauthenticated
    }
  }, [todayDate]);

  useEffect(() => {
    void loadAll();
  }, [loadAll, refreshToken]);

  async function handleQuickAdd(food: {
    food_name: string;
    serving_label: string | null;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }) {
    if (!todayDate || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await webApi.addMealLog(todayDate, {
        mode_id: activeModeId,
        meal_order: 1,
        food_name: food.food_name,
        serving_label: food.serving_label,
        calories: food.calories,
        protein_g: food.protein_g,
        carbs_g: food.carbs_g,
        fat_g: food.fat_g,
      });
      setItems((prev) => [...prev, res.item]);
      onTotalsChanged(res.totals);
      setNotice(`บันทึก "${food.food_name}" (+${food.calories} kcal) แล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกเมนูไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteItem(itemId: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await webApi.deleteMealLog(itemId);
      setItems((prev) => prev.filter((i) => i.id !== itemId));
      if (res.totals) onTotalsChanged(res.totals);
      setNotice('ลบรายการและคำนวณยอดรวมใหม่แล้ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบรายการไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleFavorite(item: MealLogItem) {
    setError(null);
    try {
      const existing = favorites.find(
        (f) => f.food_name.toLowerCase() === item.food_name.toLowerCase(),
      );
      if (existing) {
        await webApi.deleteFavorite(existing.id);
        setFavorites((prev) => prev.filter((f) => f.id !== existing.id));
        setNotice(`นำ "${item.food_name}" ออกจากเมนูโปรดแล้ว`);
      } else {
        const res = await webApi.saveFavorite({
          food_name: item.food_name,
          serving_label: item.serving_label,
          calories: item.calories,
          protein_g: item.protein_g,
          carbs_g: item.carbs_g,
          fat_g: item.fat_g,
        });
        setFavorites((prev) => [res.favorite, ...prev]);
        setNotice(`เพิ่ม "${item.food_name}" เป็นเมนูโปรดแล้ว`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อัปเดตเมนูโปรดไม่สำเร็จ');
    }
  }

  async function handleCopyYesterday() {
    if (!todayDate || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const yesterday = addDaysIso(todayDate, -1);
      const res = await webApi.copyMealLogsFrom(todayDate, yesterday, activeModeId);
      if (res.copied_count === 0) {
        setNotice('ไม่พบรายการอาหารของเมื่อวานให้คัดลอก');
      } else {
        setItems((prev) => [...prev, ...res.items]);
        onTotalsChanged(res.totals);
        setNotice(`คัดลอกรายการอาหารจากเมื่อวาน (${res.copied_count} รายการ) แล้ว`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'คัดลอกมื้อเมื่อวานไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  const totalKcal = items.reduce((s, i) => s + i.calories, 0);

  return (
    <section className="card-surface space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#5C6B64]">
            บันทึกอาหารรายรายการ
          </p>
          <h2 className="mt-0.5 text-base font-semibold text-[#18221E]">
            รายการที่กินวันนี้ ({items.length} รายการ · {totalKcal.toLocaleString()} kcal)
          </h2>
        </div>

        <button
          type="button"
          disabled={busy || !todayDate}
          onClick={handleCopyYesterday}
          className="btn-secondary px-3.5 py-1.5 text-xs"
        >
          คัดลอกมื้อเมื่อวาน
        </button>
      </div>

      {notice && (
        <p className="rounded-xl border border-[#B5CCC0] bg-[#EEF2EF] px-3 py-2 text-xs text-[#2D5A47]">
          {notice}
        </p>
      )}
      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      {/* Favorites & Recent Quick-Add Tabs */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setQuickTab('favorites')}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
              quickTab === 'favorites'
                ? 'bg-[#2D5A47] text-white'
                : 'bg-[#EEF2EF] text-[#5C6B64] hover:text-[#2D5A47]'
            }`}
          >
            เมนูโปรด ({favorites.length})
          </button>
          <button
            type="button"
            onClick={() => setQuickTab('recent')}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
              quickTab === 'recent'
                ? 'bg-[#2D5A47] text-white'
                : 'bg-[#EEF2EF] text-[#5C6B64] hover:text-[#2D5A47]'
            }`}
          >
            ล่าสุด ({recentFoods.length})
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {quickTab === 'favorites' ? (
            favorites.length === 0 ? (
              <span className="text-[11px] text-[#7A8A82]">
                ยังไม่มีเมนูโปรด — กดปุ่ม &ldquo;เก็บโปรด&rdquo; ข้างรายการที่กินด้านล่าง
              </span>
            ) : (
              favorites.map((fav) => (
                <button
                  key={fav.id}
                  type="button"
                  disabled={busy}
                  onClick={() => handleQuickAdd(fav)}
                  className="rounded-full border border-[#DFE6E1] bg-[#F6F8F6] px-3 py-1 text-[11px] text-[#18221E] transition hover:border-[#6B9B84] hover:bg-[#EEF2EF] disabled:opacity-50"
                >
                  + {fav.food_name} <span className="tabular-nums text-[#5C6B64]">({fav.calories})</span>
                </button>
              ))
            )
          ) : recentFoods.length === 0 ? (
            <span className="text-[11px] text-[#7A8A82]">ยังไม่มีประวัติเมนูล่าสุด</span>
          ) : (
            recentFoods.map((rec, idx) => (
              <button
                key={`${rec.food_name}-${idx}`}
                type="button"
                disabled={busy}
                onClick={() => handleQuickAdd(rec)}
                className="rounded-full border border-[#DFE6E1] bg-[#F6F8F6] px-3 py-1 text-[11px] text-[#18221E] transition hover:border-[#6B9B84] hover:bg-[#EEF2EF] disabled:opacity-50"
              >
                + {rec.food_name} <span className="tabular-nums text-[#5C6B64]">({rec.calories})</span>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Itemized Log List */}
      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[#DFE6E1] bg-[#F6F8F6]/60 py-5 text-center text-xs text-[#5C6B64]">
          ยังไม่มีรายการอาหารที่บันทึกแยกวันนี้ — เมื่อกดบันทึกด่วนหรือเพิ่มจาก AI ระบบจะเก็บเป็นรายการให้ลบ/แก้ไขได้ที่นี่
        </p>
      ) : (
        <ul className="divide-y divide-[#EEF2EF]">
          {items.map((item) => {
            const isFav = favorites.some(
              (f) => f.food_name.toLowerCase() === item.food_name.toLowerCase(),
            );
            return (
              <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-[#18221E]">
                    {item.food_name}
                    {item.serving_label ? (
                      <span className="ml-1.5 font-normal text-[#5C6B64]">
                        · {item.serving_label}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-[11px] tabular-nums text-[#5C6B64]">
                    {item.calories.toLocaleString()} kcal · P{item.protein_g} · C{item.carbs_g} · F{item.fat_g}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleFavorite(item)}
                    className={`rounded-full border px-2.5 py-1 text-[10px] font-medium transition ${
                      isFav
                        ? 'border-[#2D5A47] bg-[#EEF2EF] text-[#2D5A47]'
                        : 'border-[#DFE6E1] text-[#5C6B64] hover:border-[#6B9B84]'
                    }`}
                  >
                    {isFav ? 'โปรดแล้ว' : 'เก็บโปรด'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDeleteItem(item.id)}
                    className="rounded-full px-2.5 py-1 text-[10px] font-medium text-red-600 hover:bg-red-50"
                  >
                    ลบ
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
