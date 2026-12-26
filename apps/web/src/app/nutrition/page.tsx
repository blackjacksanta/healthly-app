'use client';

import type { MealRebalanceResult, MealTemplate, PlanMode } from '@healthy/shared-types';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { InfoReferenceButton } from '@/components/InfoReferenceButton';
import { webApi } from '@/lib/api';

export default function NutritionPage() {
  const [activeMode, setActiveMode] = useState<PlanMode | null>(null);
  const [meals, setMeals] = useState<MealTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Swap / Edit meal modal
  const [editingMeal, setEditingMeal] = useState<MealTemplate | null>(null);

  // Rebalance calculator
  const [consumedKcal, setConsumedKcal] = useState('');
  const [consumedProtein, setConsumedProtein] = useState('');
  const [consumedCarbs, setConsumedCarbs] = useState('');
  const [consumedFat, setConsumedFat] = useState('');
  const [completedOrders, setCompletedOrders] = useState<number[]>([]);
  const [rebalance, setRebalance] = useState<MealRebalanceResult | null>(null);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const dash = await webApi.getDashboard();
      setActiveMode(dash.active_mode);
      if (dash.active_mode) {
        const res = await webApi.listMeals(dash.active_mode.id);
        setMeals(res.meals);
      } else {
        setMeals([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดแผนอาหารได้');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleRegenerate() {
    if (!activeMode) return;
    setGenerating(true);
    setNotice(null);
    setError(null);
    try {
      const res = await webApi.generateModePlan(activeMode.id);
      setNotice(`สร้างแผนอาหารใหม่เรียบร้อย (${res.meals_created} มื้อ)`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถสร้างแผนอาหารได้');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSaveMeal(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMeal) return;
    await webApi.swapMeal(editingMeal.id, {
      meal_name: editingMeal.meal_name,
      target_kcal: editingMeal.target_kcal,
      protein_g: editingMeal.protein_g,
      carbs_g: editingMeal.carbs_g,
      fat_g: editingMeal.fat_g,
    });
    setEditingMeal(null);
    setNotice('อัปเดตเมนูอาหารเรียบร้อยแล้ว');
    await loadAll();
  }

  async function handleRebalance(e: React.FormEvent) {
    e.preventDefault();
    if (!activeMode) return;
    setError(null);
    try {
      const res = await webApi.rebalanceMeals({
        mode_id: activeMode.id,
        consumed: {
          calories: Number(consumedKcal || 0),
          protein_g: Number(consumedProtein || 0),
          carbs_g: Number(consumedCarbs || 0),
          fat_g: Number(consumedFat || 0),
        },
        completed_meal_orders: completedOrders,
      });
      setRebalance(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'คำนวณ Rebalance ไม่สำเร็จ');
    }
  }

  function toggleCompleted(order: number) {
    setCompletedOrders((prev) =>
      prev.includes(order) ? prev.filter((o) => o !== order) : [...prev, order],
    );
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-xl bg-zinc-200/70" />
        <div className="h-56 animate-pulse rounded-xl bg-zinc-200/70" />
      </div>
    );
  }

  if (!activeMode) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-zinc-200 bg-white p-8 text-center">
        <h1 className="text-xl font-semibold text-zinc-950">ยังไม่มีโหมดแผนการที่ใช้งาน</h1>
        <p className="mt-2 text-sm text-zinc-500">
          กรุณาตั้งค่าข้อมูลร่างกายและเป้าหมายผ่านหน้า Onboarding ก่อนเริ่มวางแผนอาหาร
        </p>
        <Link href="/onboarding" className="btn-primary mt-5">
          ไปหน้าประเมินเริ่มต้น
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="card-surface flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-1.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              แผนอาหารประจำวัน
            </p>
            <InfoReferenceButton topic="nutrition" label="ดูแหล่งอ้างอิงการคำนวณ Macros" />
          </div>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-zinc-950">
            {activeMode.name}
          </h1>
          <p className="mt-1 text-xs tabular-nums text-zinc-500">
            เป้าหมาย {activeMode.target_calories.toLocaleString()} kcal · P {activeMode.protein_g}g · C{' '}
            {activeMode.carbs_g}g · F {activeMode.fat_g}g · {activeMode.meal_count_per_day} มื้อ/วัน
          </p>
        </div>

        <button
          type="button"
          disabled={generating}
          onClick={handleRegenerate}
          className="btn-secondary shrink-0 text-xs"
        >
          {generating ? 'กำลังสร้างแผน...' : 'รีเซ็ตแผนอาหารตามเป้าใหม่'}
        </button>
      </section>

      {notice && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Meals List */}
      <section className="space-y-3">
        {(() => {
          const totalPlannedKcal = meals.reduce((sum, m) => sum + m.target_kcal, 0);
          const mealDiff = totalPlannedKcal - activeMode.target_calories;
          return (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-zinc-950">
                รายการมื้ออาหาร ({meals.length} มื้อ)
              </h2>
              {meals.length > 0 && (
                <div className="flex items-center gap-2 text-xs tabular-nums">
                  <span className="text-zinc-500">
                    รวมตามแผน <strong className="text-zinc-900">{totalPlannedKcal.toLocaleString()} kcal</strong>
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-semibold ${
                      mealDiff > 0
                        ? 'bg-red-50 text-red-700'
                        : mealDiff < 0
                          ? 'bg-amber-50 text-amber-800'
                          : 'bg-teal-50 text-teal-800'
                    }`}
                  >
                    Cal Diff: {mealDiff > 0 ? '+' : ''}
                    {mealDiff.toLocaleString()} kcal
                  </span>
                </div>
              )}
            </div>
          );
        })()}

        {meals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
            ยังไม่มีมื้ออาหารในโหมดนี้ กดปุ่ม &ldquo;รีเซ็ตแผนอาหารตามเป้าใหม่&rdquo; เพื่อสร้างตารางเริ่มต้น
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {meals.map((meal) => {
              const checked = completedOrders.includes(meal.meal_order);
              return (
                <article
                  key={meal.id}
                  className={`card-surface flex items-start justify-between gap-3 p-4 ${
                    checked ? 'bg-zinc-50 opacity-75' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCompleted(meal.meal_order)}
                      className="mt-1 h-4 w-4 accent-teal-700"
                      aria-label={`ทานมื้อที่ ${meal.meal_order} แล้ว`}
                    />
                    <div>
                      <p className="text-[11px] font-medium text-zinc-500">
                        มื้อที่ {meal.meal_order}
                      </p>
                      <h3 className="mt-0.5 text-sm font-semibold text-zinc-950">
                        {meal.meal_name}
                      </h3>
                      <p className="mt-1 text-xs tabular-nums text-zinc-600">
                        {meal.target_kcal} kcal · P {meal.protein_g}g · C {meal.carbs_g}g · F{' '}
                        {meal.fat_g}g
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingMeal(meal)}
                    className="btn-secondary shrink-0 px-3 py-1.5 text-xs"
                  >
                    สลับเมนู
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Meal Rebalance Section */}
      <section className="card-surface p-6">
        <h2 className="text-base font-semibold text-zinc-950">
          คำนวณปรับสมดุลแคลอรีมื้อที่เหลือ (Rebalance)
        </h2>
        <p className="mt-1 text-xs text-zinc-500">
          ติ๊กมื้อที่รับประทานแล้วด้านบน และกรอกพลังงานจริงที่กินไปเพื่อเกลี่ยมื้อที่เหลือให้ตรงเป้าหมาย
        </p>

        <form onSubmit={handleRebalance} className="mt-4 grid gap-3 sm:grid-cols-5">
          <input
            type="number"
            min={0}
            value={consumedKcal}
            onChange={(e) => setConsumedKcal(e.target.value)}
            placeholder="kcal ที่กินไป"
            className="input-field text-xs"
          />
          <input
            type="number"
            min={0}
            value={consumedProtein}
            onChange={(e) => setConsumedProtein(e.target.value)}
            placeholder="โปรตีน (g)"
            className="input-field text-xs"
          />
          <input
            type="number"
            min={0}
            value={consumedCarbs}
            onChange={(e) => setConsumedCarbs(e.target.value)}
            placeholder="คาร์บ (g)"
            className="input-field text-xs"
          />
          <input
            type="number"
            min={0}
            value={consumedFat}
            onChange={(e) => setConsumedFat(e.target.value)}
            placeholder="ไขมัน (g)"
            className="input-field text-xs"
          />
          <button type="submit" className="btn-primary text-xs">
            คำนวณใหม่
          </button>
        </form>

        {rebalance && (
          <div className="mt-4 space-y-2 rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-xs">
            <p className="font-semibold text-zinc-900">
              {rebalance.is_over_budget
                ? `เกินงบวันนี้ ${Math.abs(rebalance.calorie_delta)} kcal`
                : `คงเหลือ ${rebalance.remaining_totals.calories} kcal · P ${rebalance.remaining_totals.protein_g}g · C ${rebalance.remaining_totals.carbs_g}g · F ${rebalance.remaining_totals.fat_g}g`}
            </p>
            {rebalance.meals.length > 0 && (
              <ul className="divide-y divide-zinc-200 pt-1">
                {rebalance.meals.map((m) => (
                  <li key={m.meal_order} className="flex justify-between py-1.5 tabular-nums">
                    <span className="text-zinc-700">
                      มื้อ {m.meal_order}: {m.meal_name}
                    </span>
                    <span className="font-medium text-zinc-900">
                      {m.target_kcal} kcal (P{m.protein_g}/C{m.carbs_g}/F{m.fat_g})
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {/* Swap Meal Modal */}
      {editingMeal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveMeal}
            className="w-full max-w-sm space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl"
          >
            <h3 className="text-base font-semibold text-zinc-950">
              สลับเมนูมื้อที่ {editingMeal.meal_order}
            </h3>
            <input
              required
              value={editingMeal.meal_name}
              onChange={(e) => setEditingMeal({ ...editingMeal, meal_name: e.target.value })}
              className="input-field"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={editingMeal.target_kcal}
                onChange={(e) =>
                  setEditingMeal({ ...editingMeal, target_kcal: Number(e.target.value) })
                }
                placeholder="kcal"
                className="input-field"
              />
              <input
                type="number"
                value={editingMeal.protein_g}
                onChange={(e) =>
                  setEditingMeal({ ...editingMeal, protein_g: Number(e.target.value) })
                }
                placeholder="Protein (g)"
                className="input-field"
              />
              <input
                type="number"
                value={editingMeal.carbs_g}
                onChange={(e) =>
                  setEditingMeal({ ...editingMeal, carbs_g: Number(e.target.value) })
                }
                placeholder="Carbs (g)"
                className="input-field"
              />
              <input
                type="number"
                value={editingMeal.fat_g}
                onChange={(e) =>
                  setEditingMeal({ ...editingMeal, fat_g: Number(e.target.value) })
                }
                placeholder="Fat (g)"
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMeal(null)}
                className="btn-secondary text-xs"
              >
                ยกเลิก
              </button>
              <button type="submit" className="btn-primary text-xs">
                บันทึกเมนู
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
