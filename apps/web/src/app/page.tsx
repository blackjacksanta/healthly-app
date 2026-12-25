'use client';

import type { MealRebalanceResult, PlanMode, UserSummary } from '@healthy/shared-types';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LazyLoginBanner } from '@/components/LazyLoginBanner';
import { type DashboardResponse, webApi } from '@/lib/api';

function getNextMondayIso(): string {
  const d = new Date();
  const day = d.getDay();
  const daysUntilMonday = day === 0 ? 1 : 8 - day;
  d.setDate(d.getDate() + daysUntilMonday);
  return d.toISOString().slice(0, 10);
}

function CalorieRing({ consumed, target }: { consumed: number; target: number }) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const ratio = target > 0 ? Math.min(1, consumed / target) : 0;
  const offset = circumference * (1 - ratio);
  const remaining = Math.max(0, target - consumed);
  const isOver = consumed > target && target > 0;

  return (
    <div className="relative inline-flex h-36 w-36 shrink-0 items-center justify-center">
      <svg className="h-36 w-36 -rotate-90" viewBox="0 0 140 140">
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="12"
          className="text-slate-100"
        />
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={`transition-all duration-700 ${isOver ? 'text-rose-500' : 'text-emerald-500'}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[10px] font-medium text-slate-500">
          {isOver ? 'เกินเป้า' : 'คงเหลือ'}
        </span>
        <span className="text-2xl font-extrabold tracking-tight text-slate-900">
          {isOver ? (consumed - target).toLocaleString() : remaining.toLocaleString()}
        </span>
        <span className="text-[10px] font-medium text-slate-400">kcal</span>
      </div>
    </div>
  );
}

function MacroBar({
  label,
  actual,
  target,
  colorClass,
  badgeClass,
}: {
  label: string;
  actual: number;
  target: number;
  colorClass: string;
  badgeClass: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((actual / target) * 100)) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-700">{label}</span>
        <div className="flex items-center gap-2">
          <span className="text-slate-500">
            <strong className="text-slate-800">{actual}g</strong> / {target}g
          </span>
          <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${badgeClass}`}>
            {pct}%
          </span>
        </div>
      </div>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${colorClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [allModes, setAllModes] = useState<PlanMode[]>([]);
  const [loading, setLoading] = useState(true);
  const [authNeeded, setAuthNeeded] = useState(false);

  const [pendingMode, setPendingMode] = useState<PlanMode | null>(null);
  const [switchNotice, setSwitchNotice] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);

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
      if (status === 401) setAuthNeeded(true);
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
          JSON.stringify({
            modeId: pendingMode.id,
            name: pendingMode.name,
            effectiveDate: nextMonday,
          }),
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
      const res = await webApi.rebalanceMeals({
        mode_id: dashboard?.active_mode?.id,
        consumed: {
          calories: Number(consumedKcal || 0),
          protein_g: Number(consumedProtein || 0),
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
        <div className="h-28 animate-pulse rounded-3xl bg-slate-200/80" />
        <div className="grid gap-5 md:grid-cols-2">
          <div className="h-64 animate-pulse rounded-3xl bg-slate-200/80" />
          <div className="h-64 animate-pulse rounded-3xl bg-slate-200/80" />
        </div>
      </div>
    );
  }

  if (authNeeded || !dashboard) {
    return (
      <section className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-emerald-200/80 bg-white shadow-lg shadow-emerald-900/5">
        <div className="bg-gradient-to-br from-emerald-600 via-emerald-600 to-teal-700 px-6 py-12 text-center text-white sm:px-12">
          <span className="inline-flex rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold backdrop-blur">
            ✨ Online Personal Trainer &amp; Nutritionist
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
            วางแผนการซ้อมและอาหาร
            <br className="hidden sm:block" /> ที่ยืดหยุ่นตามชีวิตจริง
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-emerald-50">
            ออกแบบตารางเวทและมื้ออาหารเฉพาะคุณ คำนวณ BMI เกณฑ์เอเชีย / BMR / TDEE
            และสลับโหมดได้ทุกสถานการณ์ ทั้งวันทำงานหนักหรือวันเดินทาง
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href="/onboarding"
              className="rounded-xl bg-white px-7 py-3.5 text-sm font-bold text-emerald-700 shadow-md transition hover:scale-[1.02] hover:bg-emerald-50"
            >
              เริ่มออกแบบแผนฟรี 5 ขั้นตอน →
            </Link>
          </div>
        </div>

        <div className="grid gap-4 p-6 sm:grid-cols-3">
          {[
            {
              icon: '💪',
              title: 'จัดตารางซ้อมอัตโนมัติ',
              desc: 'เลือกท่าตามอุปกรณ์ 8 แบบ และหลบอาการบาดเจ็บให้',
            },
            {
              icon: '🍱',
              title: 'คำนวณอาหาร & Rebalance',
              desc: 'กินนอกแผนก็คำนวณมื้อที่เหลือใหม่ได้ทันที',
            },
            {
              icon: '⚡',
              title: 'สลับโหมดได้หลายชีวิต',
              desc: 'Standard / Busy Week / Travel โดยกราฟน้ำหนักต่อเนื่อง',
            },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl bg-slate-50 p-4">
              <span className="text-xl">{item.icon}</span>
              <h2 className="mt-2 text-sm font-bold text-slate-900">{item.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  const activeMode = dashboard.active_mode;
  const targetKcal = activeMode?.target_calories ?? dashboard.metrics?.target_calories ?? 0;
  const consumed = dashboard.today.log?.actual_calories ?? 0;
  const actualP = dashboard.today.log?.actual_protein_g ?? 0;
  const actualC = dashboard.today.log?.actual_carbs_g ?? 0;
  const actualF = dashboard.today.log?.actual_fat_g ?? 0;
  const switcherModes = allModes.slice(0, 6);

  return (
    <div className="space-y-6">
      <LazyLoginBanner
        user={dashboard.user}
        onLinked={(updated: UserSummary) =>
          setDashboard((prev) => (prev ? { ...prev, user: updated } : prev))
        }
      />

      {/* Quick Mode Switcher */}
      <section className="card-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              ⚡ Quick Mode Switcher
            </p>
            <h1 className="mt-0.5 text-xl font-bold text-slate-900">
              {activeMode ? activeMode.name : 'ยังไม่ได้เลือกโหมด'}
            </h1>
          </div>
          <Link
            href="/modes"
            className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-emerald-50 hover:text-emerald-700"
          >
            จัดการโหมดทั้งหมด →
          </Link>
        </div>

        <div className="mt-3.5 flex flex-wrap gap-2">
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
                  className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                    isActive
                      ? 'border-emerald-600 bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm shadow-emerald-600/25'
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
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800">
            ✓ {switchNotice}
          </div>
        )}
      </section>

      {/* Main Stats Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Calories Ring & Macros */}
        <section className="card-surface p-6">
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <CalorieRing consumed={consumed} target={targetKcal} />

            <div className="w-full flex-1 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">พลังงาน &amp; Macros วันนี้</h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  เป้า {targetKcal.toLocaleString()} kcal
                </span>
              </div>

              <MacroBar
                label="โปรตีน (Protein)"
                actual={actualP}
                target={activeMode?.protein_g ?? 0}
                colorClass="bg-emerald-500"
                badgeClass="bg-emerald-100 text-emerald-800"
              />
              <MacroBar
                label="คาร์บ (Carbs)"
                actual={actualC}
                target={activeMode?.carbs_g ?? 0}
                colorClass="bg-sky-500"
                badgeClass="bg-sky-100 text-sky-800"
              />
              <MacroBar
                label="ไขมัน (Fat)"
                actual={actualF}
                target={activeMode?.fat_g ?? 0}
                colorClass="bg-amber-500"
                badgeClass="bg-amber-100 text-amber-800"
              />
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-sky-50/70 px-3 py-2 text-[11px] text-sky-900">
            ℹ️ ความแม่นยำโดยประมาณ: BMR <strong>~80–85%</strong> · TDEE เริ่มต้น{' '}
            <strong>~75–85%</strong> (ปรับแม่นขึ้นเป็น <strong>90%+</strong> เมื่อบันทึกน้ำหนัก 2–3
            สัปดาห์)
          </div>

          {/* Quick Rebalance */}
          <form onSubmit={handleRebalance} className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold text-slate-700">
              🍽️ กินนอกแผน? คำนวณแคลอรีมื้อที่เหลือใหม่ (Rebalance)
            </p>
            <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
              <input
                type="number"
                min={0}
                value={consumedKcal}
                onChange={(e) => setConsumedKcal(e.target.value)}
                placeholder="กินไปแล้ว (kcal)"
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100"
              />
              <input
                type="number"
                min={0}
                value={consumedProtein}
                onChange={(e) => setConsumedProtein(e.target.value)}
                placeholder="โปรตีน (g)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100 sm:w-28"
              />
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                คำนวณ
              </button>
            </div>
            {rebalanceError && <p className="mt-1.5 text-xs text-rose-600">{rebalanceError}</p>}
            {rebalanceResult && (
              <div className="mt-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                {rebalanceResult.is_over_budget
                  ? `เกินงบวันนี้ ${Math.abs(rebalanceResult.calorie_delta)} kcal`
                  : `เหลือ ${rebalanceResult.remaining_totals.calories} kcal (${rebalanceResult.meals.length} มื้อที่เหลือ)`}
              </div>
            )}
          </form>
        </section>

        {/* Today's Workout Queue */}
        <section className="card-surface flex flex-col p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                💪 คิวออกกำลังกายวันนี้
              </p>
              <h2 className="mt-0.5 text-xl font-bold text-slate-900">
                {dashboard.today.workout ? dashboard.today.workout.split_name : 'วันพัก / Recovery'}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleToggleWorkoutDone}
              className={`shrink-0 rounded-xl px-4 py-2 text-xs font-bold transition ${
                dashboard.today.log?.workout_completed
                  ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30'
                  : 'border border-slate-300 bg-white text-slate-700 hover:border-emerald-400 hover:text-emerald-700'
              }`}
            >
              {dashboard.today.log?.workout_completed ? '✓ ซ้อมเสร็จแล้ว' : 'เช็คอินซ้อมเสร็จ'}
            </button>
          </div>

          {dashboard.today.workout?.exercises && dashboard.today.workout.exercises.length > 0 ? (
            <ul className="mt-4 flex-1 divide-y divide-slate-100">
              {dashboard.today.workout.exercises.map((ex, idx) => (
                <li key={ex.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-xs font-bold text-emerald-700">
                      {idx + 1}
                    </span>
                    <span className="text-sm font-medium text-slate-800">{ex.exercise_name}</span>
                  </div>
                  <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    {ex.sets} × {ex.reps}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4 flex-1 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-5 text-center text-xs leading-relaxed text-slate-600">
              วันนี้ไม่มีตารางฝึกในเทมเพลต สามารถไปที่หน้า{' '}
              <Link href="/workouts" className="font-bold text-emerald-700 underline">
                ตารางซ้อม &amp; อาหาร
              </Link>{' '}
              เพื่อให้เทรนเนอร์ออกแบบตารางให้อัตโนมัติได้ครับ
            </div>
          )}

          {dashboard.weekly_review && (
            <div className="mt-5 rounded-2xl border border-slate-200/80 bg-gradient-to-r from-slate-50 to-emerald-50/40 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">📊 Weekly Review (7 วันล่าสุด)</span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-800">
                  Adherence {dashboard.weekly_review.adherence_score}%
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {dashboard.weekly_review.summary}
              </p>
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
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-slate-900">
              เริ่มใช้โหมด &ldquo;{pendingMode.name}&rdquo; เมื่อไหร่?
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              เป้าหมายใหม่: <strong>{pendingMode.target_calories} kcal</strong> · P
              {pendingMode.protein_g}/C{pendingMode.carbs_g}/F{pendingMode.fat_g}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                disabled={switching}
                onClick={() => handleConfirmSwitch('today')}
                className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
              >
                เริ่มใช้วันนี้ทันที
              </button>
              <button
                type="button"
                disabled={switching}
                onClick={() => handleConfirmSwitch('next_monday')}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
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
