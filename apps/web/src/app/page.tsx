'use client';

import type { MealRebalanceResult, PlanMode, UserSummary } from '@healthy/shared-types';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LazyLoginBanner } from '@/components/LazyLoginBanner';
import { type DashboardResponse, webApi } from '@/lib/api';

function getNextMondayIso(): string {
  const d = new Date();
  const day = d.getDay(); // 0=Sun..6=Sat
  const daysUntilMonday = day === 0 ? 1 : 8 - day;
  d.setDate(d.getDate() + daysUntilMonday);
  return d.toISOString().slice(0, 10);
}

function MacroBar({
  label,
  actual,
  target,
  colorClass,
}: {
  label: string;
  actual: number;
  target: number;
  colorClass: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((actual / target) * 100)) : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="text-slate-500">
          {actual}g / {target}g
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full transition-all ${colorClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [allModes, setAllModes] = useState<PlanMode[]>([]);
  const [loading, setLoading] = useState(true);
  const [authNeeded, setAuthNeeded] = useState(false);

  // Quick mode switcher confirmation modal
  const [pendingMode, setPendingMode] = useState<PlanMode | null>(null);
  const [switchNotice, setSwitchNotice] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);

  // Quick rebalance state
  const [consumedKcal, setConsumedKcal] = useState('');
  const [consumedProtein, setConsumedProtein] = useState('');
  const [rebalanceResult, setRebalanceResult] = useState<MealRebalanceResult | null>(null);
  const [rebalanceError, setRebalanceError] = useState<string | null>(null);

  async function loadData() {
    setLoading(true);
    try {
      const [dash, modesRes] = await Promise.all([webApi.getDashboard(), webApi.listModes()]);
      setDashboard(dash);
      setAllModes(modesRes.modes);
      setAuthNeeded(false);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401) {
        setAuthNeeded(true);
      }
      setDashboard(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  async function handleConfirmSwitch(when: 'today' | 'next_monday') {
    if (!pendingMode) return;
    setSwitching(true);
    try {
      if (when === 'today') {
        await webApi.activateMode(pendingMode.id);
        setSwitchNotice(`สลับไปใช้โหมด "${pendingMode.name}" มีผลตั้งแต่วันนี้เรียบร้อยแล้ว`);
        await loadData();
      } else {
        const nextMonday = getNextMondayIso();
        localStorage.setItem(
          'healthy_scheduled_mode_switch',
          JSON.stringify({ modeId: pendingMode.id, name: pendingMode.name, effectiveDate: nextMonday }),
        );
        setSwitchNotice(
          `ตั้งเวลาสลับไปใช้โหมด "${pendingMode.name}" เริ่มวันจันทร์หน้า (${nextMonday}) แล้ว`,
        );
      }
      setPendingMode(null);
    } finally {
      setSwitching(false);
    }
  }

  async function handleRebalance(e: React.FormEvent) {
    e.preventDefault();
    setRebalanceError(null);
    try {
      const kcal = Number(consumedKcal || 0);
      const protein = Number(consumedProtein || 0);
      const res = await webApi.rebalanceMeals({
        mode_id: dashboard?.active_mode?.id,
        consumed: {
          calories: kcal,
          protein_g: protein,
          carbs_g: 0,
          fat_g: 0,
        },
        completed_meal_orders: [],
      });
      setRebalanceResult(res);
    } catch (err) {
      setRebalanceError(err instanceof Error ? err.message : 'คำนวณ Rebalance ไม่สำเร็จ');
    }
  }

  async function handleToggleWorkoutDone() {
    if (!dashboard) return;
    const current = dashboard.today.log?.workout_completed ?? false;
    await webApi.upsertDailyLog(dashboard.today.date, {
      mode_id: dashboard.active_mode?.id ?? null,
      workout_completed: !current,
    });
    await loadData();
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-52 animate-pulse rounded-2xl bg-slate-200" />
          <div className="h-52 animate-pulse rounded-2xl bg-slate-200" />
        </div>
      </div>
    );
  }

  if (authNeeded || !dashboard) {
    return (
      <section className="mx-auto max-w-xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">ยินดีต้อนรับสู่ Healthy APP</h1>
        <p className="mt-2 text-sm text-slate-600">
          วางแผนการออกกำลังกายและตารางอาหารแบบยืดหยุ่น สลับโหมดได้ระหว่างวันทำงานหนักหรือเดินทาง
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/onboarding"
            className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            เริ่มตั้งค่าแผน 5 ขั้นตอน
          </Link>
        </div>
      </section>
    );
  }

  const activeMode = dashboard.active_mode;
  const targetKcal = activeMode?.target_calories ?? dashboard.metrics?.target_calories ?? 0;
  const consumed = dashboard.today.log?.actual_calories ?? 0;
  const remainingKcal = Math.max(0, targetKcal - consumed);
  const actualP = dashboard.today.log?.actual_protein_g ?? 0;
  const actualC = dashboard.today.log?.actual_carbs_g ?? 0;
  const actualF = dashboard.today.log?.actual_fat_g ?? 0;
  const switcherModes = allModes.slice(0, 6);

  return (
    <div>
      <LazyLoginBanner
        user={dashboard.user}
        onLinked={(updated: UserSummary) =>
          setDashboard((prev) => (prev ? { ...prev, user: updated } : prev))
        }
      />

      {/* Quick Mode Switcher */}
      <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Quick Mode Switcher
            </p>
            <h1 className="text-lg font-bold text-slate-900">
              โหมดที่ใช้อยู่: {activeMode ? activeMode.name : 'ยังไม่ได้เลือกโหมด'}
            </h1>
          </div>
          <Link
            href="/modes"
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            จัดการโหมดทั้งหมด →
          </Link>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {switcherModes.length === 0 ? (
            <Link
              href="/onboarding"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
            >
              + สร้างโหมดแรก
            </Link>
          ) : (
            switcherModes.map((mode) => {
              const isActive = mode.id === activeMode?.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => {
                    if (!isActive) setPendingMode(mode);
                  }}
                  className={`rounded-xl border px-3.5 py-2 text-left text-xs font-medium transition ${
                    isActive
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-400 hover:bg-emerald-50'
                  }`}
                >
                  <span className="font-semibold">
                    {mode.is_pinned ? '📌 ' : ''}
                    {mode.name}
                  </span>
                  <span className={`ml-2 ${isActive ? 'text-emerald-100' : 'text-slate-500'}`}>
                    {mode.target_calories} kcal
                  </span>
                </button>
              );
            })
          )}
        </div>

        {switchNotice && (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {switchNotice}
          </div>
        )}
      </section>

      {/* Main Stats Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Calories & Macros */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">แคลอรีคงเหลือวันนี้</p>
              <p className="mt-1 text-4xl font-bold tracking-tight text-slate-900">
                {remainingKcal.toLocaleString()}
                <span className="ml-1 text-base font-normal text-slate-500">kcal</span>
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
              เป้า {targetKcal.toLocaleString()} kcal
            </span>
          </div>

          <div className="mt-5 space-y-3">
            <MacroBar
              label="โปรตีน (Protein)"
              actual={actualP}
              target={activeMode?.protein_g ?? 0}
              colorClass="bg-emerald-500"
            />
            <MacroBar
              label="คาร์บ (Carbs)"
              actual={actualC}
              target={activeMode?.carbs_g ?? 0}
              colorClass="bg-sky-500"
            />
            <MacroBar
              label="ไขมัน (Fat)"
              actual={actualF}
              target={activeMode?.fat_g ?? 0}
              colorClass="bg-amber-500"
            />
          </div>

          <div className="mt-3 text-[11px] text-slate-500">
            ความแม่นยำโดยประมาณ: BMR ~80–85% · TDEE เริ่มต้น ~75–85% (ปรับแม่นขึ้นเป็น 90%+
            เมื่อบันทึกน้ำหนัก 2–3 สัปดาห์)
          </div>

          {/* Quick Rebalance */}
          <form onSubmit={handleRebalance} className="mt-6 border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold text-slate-700">
              กินนอกแผน? คำนวณแคลอรีมื้อที่เหลือใหม่ (Rebalance)
            </p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                type="number"
                min={0}
                value={consumedKcal}
                onChange={(e) => setConsumedKcal(e.target.value)}
                placeholder="กินไปแล้ว (kcal)"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
              />
              <input
                type="number"
                min={0}
                value={consumedProtein}
                onChange={(e) => setConsumedProtein(e.target.value)}
                placeholder="โปรตีน (g)"
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs sm:w-28"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                คำนวณ
              </button>
            </div>
            {rebalanceError && <p className="mt-1 text-xs text-rose-600">{rebalanceError}</p>}
            {rebalanceResult && (
              <p className="mt-2 text-xs text-emerald-700">
                {rebalanceResult.is_over_budget
                  ? `เกินงบวันนี้ ${Math.abs(rebalanceResult.calorie_delta)} kcal`
                  : `เหลือ ${rebalanceResult.remaining_totals.calories} kcal (${rebalanceResult.meals.length} มื้อที่เหลือ)`}
              </p>
            )}
          </form>
        </section>

        {/* Today's Workout Queue */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">คิวออกกำลังกายวันนี้</p>
              <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                {dashboard.today.workout ? dashboard.today.workout.split_name : 'วันพัก / Recovery'}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleToggleWorkoutDone}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                dashboard.today.log?.workout_completed
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {dashboard.today.log?.workout_completed ? '✓ ซ้อมเสร็จแล้ว' : 'เช็คอินซ้อมเสร็จ'}
            </button>
          </div>

          {dashboard.today.workout?.exercises && dashboard.today.workout.exercises.length > 0 ? (
            <ul className="mt-4 divide-y divide-slate-100">
              {dashboard.today.workout.exercises.map((ex) => (
                <li key={ex.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-medium text-slate-800">{ex.exercise_name}</span>
                  <span className="text-xs text-slate-500">
                    {ex.sets} × {ex.reps} · พัก {ex.rest_sec}วิ
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs text-slate-600">
              วันนี้ไม่มีตารางฝึกในเทมเพลต สามารถไปที่หน้า{' '}
              <Link href="/workouts" className="font-semibold text-emerald-700 underline">
                ตารางซ้อม &amp; อาหาร
              </Link>{' '}
              เพื่อให้เทรนเนอร์ออกแบบตารางให้อัตโนมัติได้ครับ
            </div>
          )}

          {dashboard.weekly_review && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">Weekly Review (7 วันล่าสุด)</span>
                <span className="font-bold text-emerald-700">
                  Adherence {dashboard.weekly_review.adherence_score}%
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">{dashboard.weekly_review.summary}</p>
            </div>
          )}
        </section>
      </div>

      {/* Mode Switch Confirmation Modal */}
      {pendingMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">
              เริ่มใช้โหมด &ldquo;{pendingMode.name}&rdquo; เมื่อไหร่?
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              เป้าหมายใหม่: {pendingMode.target_calories} kcal · P{pendingMode.protein_g}/C
              {pendingMode.carbs_g}/F{pendingMode.fat_g}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                disabled={switching}
                onClick={() => handleConfirmSwitch('today')}
                className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                เริ่มใช้วันนี้ทันที
              </button>
              <button
                type="button"
                disabled={switching}
                onClick={() => handleConfirmSwitch('next_monday')}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                เริ่มใช้วันจันทร์หน้า ({getNextMondayIso()})
              </button>
              <button
                type="button"
                onClick={() => setPendingMode(null)}
                className="mt-1 w-full rounded-xl px-4 py-2 text-xs text-slate-500 hover:bg-slate-100"
              >
                ยกเลิก
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
