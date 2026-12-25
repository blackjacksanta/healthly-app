'use client';

import type { MealTemplate, PlanMode, WorkoutExercise, WorkoutTemplate } from '@healthy/shared-types';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { webApi } from '@/lib/api';
import { EQUIPMENT_LABEL_MAP } from '@/lib/options';

const DAY_NAMES: Record<number, string> = {
  1: 'จันทร์',
  2: 'อังคาร',
  3: 'พุธ',
  4: 'พฤหัสบดี',
  5: 'ศุกร์',
  6: 'เสาร์',
  7: 'อาทิตย์',
};

export default function WorkoutsPage() {
  const [activeMode, setActiveMode] = useState<PlanMode | null>(null);
  const [workouts, setWorkouts] = useState<WorkoutTemplate[]>([]);
  const [meals, setMeals] = useState<MealTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add exercise state
  const [addingForTemplate, setAddingForTemplate] = useState<string | null>(null);
  const [newExName, setNewExName] = useState('');
  const [newExSets, setNewExSets] = useState('3');
  const [newExReps, setNewExReps] = useState('10–12');
  const [newExRest, setNewExRest] = useState('60');

  // Edit exercise state
  const [editingEx, setEditingEx] = useState<WorkoutExercise | null>(null);

  // Edit meal state
  const [editingMeal, setEditingMeal] = useState<MealTemplate | null>(null);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const dash = await webApi.getDashboard();
      setActiveMode(dash.active_mode);
      if (dash.active_mode) {
        const [wtRes, mealRes] = await Promise.all([
          webApi.listWorkouts(dash.active_mode.id),
          webApi.listMeals(dash.active_mode.id),
        ]);
        setWorkouts(wtRes.workouts);
        setMeals(mealRes.meals);
      } else {
        setWorkouts([]);
        setMeals([]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'กรุณาเริ่มต้นใช้งานผ่านหน้า Onboarding ก่อน',
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleGeneratePlan() {
    if (!activeMode) return;
    setGenerating(true);
    setNotice(null);
    setError(null);
    try {
      const res = await webApi.generateModePlan(activeMode.id);
      setNotice(
        `ออกแบบแผนใหม่ให้เรียบร้อยแล้ว: ตารางซ้อม ${res.workouts_created} วัน และแผนอาหาร ${res.meals_created} มื้อ`,
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ออกแบบแผนไม่สำเร็จ');
    } finally {
      setGenerating(false);
    }
  }

  async function handleReschedule(templateId: string, dayOfWeek: number) {
    await webApi.rescheduleWorkout(templateId, dayOfWeek);
    setNotice(`เลื่อนวันซ้อมไปเป็นวัน${DAY_NAMES[dayOfWeek]}แล้ว`);
    await loadAll();
  }

  async function handleAddExercise(e: React.FormEvent) {
    e.preventDefault();
    if (!addingForTemplate || !newExName.trim()) return;
    await webApi.addExercise(addingForTemplate, {
      exercise_name: newExName.trim(),
      sets: Number(newExSets || 3),
      reps: newExReps.trim() || '10–12',
      rest_sec: Number(newExRest || 60),
    });
    setAddingForTemplate(null);
    setNewExName('');
    setNotice('เพิ่มท่าออกกำลังกายแล้ว');
    await loadAll();
  }

  async function handleSaveExercise(e: React.FormEvent) {
    e.preventDefault();
    if (!editingEx) return;
    await webApi.updateExercise(editingEx.id, {
      exercise_name: editingEx.exercise_name,
      sets: editingEx.sets,
      reps: editingEx.reps,
      rest_sec: editingEx.rest_sec,
    });
    setEditingEx(null);
    setNotice('บันทึกการแก้ไขท่าฝึกแล้ว');
    await loadAll();
  }

  async function handleDeleteExercise(exerciseId: string) {
    await webApi.deleteExercise(exerciseId);
    setNotice('ลบท่าฝึกแล้ว');
    await loadAll();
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
    setNotice('อัปเดตเมนูอาหารแล้ว');
    await loadAll();
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
        <div className="h-56 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (!activeMode) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">ยังไม่มีโหมดแผนการที่เปิดใช้งาน</h1>
        <p className="mt-2 text-sm text-slate-600">
          กรุณาตั้งค่าข้อมูลร่างกายและเป้าหมายผ่าน Onboarding เพื่อให้เทรนเนอร์ออกแบบตารางซ้อมและอาหารให้ครับ
        </p>
        <Link
          href="/onboarding"
          className="mt-5 inline-block rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          ไปหน้า Onboarding
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Trainer Header */}
      <section className="flex flex-col gap-4 rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 p-6 text-white shadow-lg shadow-emerald-900/10 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold backdrop-blur">
            ✨ Online Trainer Designer
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight">
            ตารางซ้อม &amp; อาหาร ({activeMode.name})
          </h1>
          <p className="mt-1 text-xs text-emerald-50">
            {activeMode.goal_type.toUpperCase()} · {activeMode.workout_days_per_week} วัน/สัปดาห์ ·{' '}
            {activeMode.session_duration_min} นาที ·{' '}
            {EQUIPMENT_LABEL_MAP[activeMode.equipment_level] ?? activeMode.equipment_level} ·{' '}
            {activeMode.target_calories} kcal
          </p>
        </div>

        <button
          type="button"
          disabled={generating}
          onClick={handleGeneratePlan}
          className="shrink-0 rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-emerald-700 shadow-sm transition hover:scale-[1.02] hover:bg-emerald-50 disabled:opacity-60"
        >
          {generating ? 'กำลังออกแบบแผน...' : '✨ ออกแบบตารางซ้อม & อาหารใหม่'}
        </button>
      </section>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Weekly Workout Plan */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            ตารางออกกำลังกายรายสัปดาห์ ({workouts.length} วัน)
          </h2>
        </div>

        {workouts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
            ยังไม่มีตารางฝึกในโหมดนี้ กดปุ่ม{' '}
            <strong>&ldquo;✨ ออกแบบตารางซ้อม &amp; อาหารใหม่&rdquo;</strong> ด้านบนเพื่อให้ระบบสร้างให้ตามอุปกรณ์และอาการบาดเจ็บของคุณทันทีครับ
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {workouts.map((wt) => (
              <article
                key={wt.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-emerald-700">
                      วัน{DAY_NAMES[wt.day_of_week] ?? wt.day_of_week}
                    </p>
                    <h3 className="text-base font-bold text-slate-900">{wt.split_name}</h3>
                  </div>
                  <select
                    aria-label="เลื่อนวันซ้อม"
                    value={wt.day_of_week}
                    onChange={(e) => handleReschedule(wt.id, Number(e.target.value))}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs text-slate-700"
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                      <option key={d} value={d}>
                        ย้ายไปวัน{DAY_NAMES[d]}
                      </option>
                    ))}
                  </select>
                </div>

                <ul className="mt-4 divide-y divide-slate-100">
                  {(wt.exercises ?? []).map((ex) => (
                    <li key={ex.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div>
                        <p className="text-sm font-medium text-slate-800">{ex.exercise_name}</p>
                        <p className="text-xs text-slate-500">
                          {ex.sets} เซต × {ex.reps} · พัก {ex.rest_sec}วิ
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingEx(ex)}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                        >
                          แก้/สลับ
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExercise(ex.id)}
                          className="rounded-lg px-2 py-1 text-xs text-rose-600 hover:bg-rose-50"
                        >
                          ลบ
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => setAddingForTemplate(wt.id)}
                  className="mt-3 w-full rounded-xl border border-dashed border-slate-300 py-2 text-xs font-semibold text-slate-600 hover:border-emerald-400 hover:text-emerald-700"
                >
                  + เพิ่มท่าฝึกในวันนี้
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Meal Plan */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          แผนอาหารประจำวัน ({meals.length} มื้อ)
        </h2>

        {meals.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
            ยังไม่มีแผนอาหาร กดปุ่มออกแบบด้านบนเพื่อสร้างมื้ออาหารตามเป้าแคลอรีและข้อจำกัดการกินของคุณ
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {meals.map((meal) => (
              <div
                key={meal.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-500">มื้อที่ {meal.meal_order}</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">{meal.meal_name}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    {meal.target_kcal} kcal · P {meal.protein_g}g · C {meal.carbs_g}g · F{' '}
                    {meal.fat_g}g
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingMeal(meal)}
                  className="shrink-0 rounded-lg border border-emerald-600 px-3 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
                >
                  สลับเมนู
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add Exercise Modal */}
      {addingForTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddExercise}
            className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-slate-900">เพิ่มท่าออกกำลังกาย</h3>
            <input
              required
              value={newExName}
              onChange={(e) => setNewExName(e.target.value)}
              placeholder="ชื่อท่า เช่น Dumbbell Incline Press"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                value={newExSets}
                onChange={(e) => setNewExSets(e.target.value)}
                placeholder="เซต"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={newExReps}
                onChange={(e) => setNewExReps(e.target.value)}
                placeholder="ครั้ง"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={newExRest}
                onChange={(e) => setNewExRest(e.target.value)}
                placeholder="พัก(วิ)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddingForTemplate(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
              >
                เพิ่มท่า
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Exercise Modal */}
      {editingEx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSaveExercise}
            className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-slate-900">แก้ไข / สลับท่าฝึก</h3>
            <input
              required
              value={editingEx.exercise_name}
              onChange={(e) => setEditingEx({ ...editingEx, exercise_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                value={editingEx.sets}
                onChange={(e) => setEditingEx({ ...editingEx, sets: Number(e.target.value) })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={editingEx.reps}
                onChange={(e) => setEditingEx({ ...editingEx, reps: e.target.value })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={editingEx.rest_sec}
                onChange={(e) => setEditingEx({ ...editingEx, rest_sec: Number(e.target.value) })}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingEx(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                บันทึก
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit / Swap Meal Modal */}
      {editingMeal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSaveMeal}
            className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-slate-900">สลับเมนูมื้อที่ {editingMeal.meal_order}</h3>
            <input
              required
              value={editingMeal.meal_name}
              onChange={(e) => setEditingMeal({ ...editingMeal, meal_name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={editingMeal.target_kcal}
                onChange={(e) =>
                  setEditingMeal({ ...editingMeal, target_kcal: Number(e.target.value) })
                }
                placeholder="kcal"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={editingMeal.protein_g}
                onChange={(e) =>
                  setEditingMeal({ ...editingMeal, protein_g: Number(e.target.value) })
                }
                placeholder="Protein (g)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={editingMeal.carbs_g}
                onChange={(e) =>
                  setEditingMeal({ ...editingMeal, carbs_g: Number(e.target.value) })
                }
                placeholder="Carbs (g)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                value={editingMeal.fat_g}
                onChange={(e) =>
                  setEditingMeal({ ...editingMeal, fat_g: Number(e.target.value) })
                }
                placeholder="Fat (g)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMeal(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
              >
                บันทึกเมนู
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
