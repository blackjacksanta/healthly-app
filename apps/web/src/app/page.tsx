'use client';

import type { MealRebalanceResult, PlanMode, UserSummary } from '@healthy/shared-types';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { IconCheck, IconPin } from '@/components/Icons';
import { InfoReferenceButton } from '@/components/InfoReferenceButton';
import { LazyLoginBanner } from '@/components/LazyLoginBanner';
import { Mascot } from '@/components/Mascot';
import { type DashboardResponse, webApi } from '@/lib/api';
import { estimateExerciseCalories, estimateWorkoutCalories } from '@/lib/exerciseMeta';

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
          className="text-[#F1EADD]"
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
          className={`transition-all duration-500 ${isOver ? 'text-[#D48A6A]' : 'text-[#5B6E52]'}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[11px] font-medium text-[#646E5D]">
          {isOver ? 'เกินเป้า' : 'คงเหลือ'}
        </span>
        <span className="text-2xl font-bold tabular-nums tracking-tight text-[#2F362B]">
          {isOver ? (consumed - target).toLocaleString() : remaining.toLocaleString()}
        </span>
        <span className="text-[11px] text-[#858E7E]">kcal</span>
      </div>
    </div>
  );
}

function MacroBar({
  label,
  actual,
  target,
  barClass,
}: {
  label: string;
  actual: number;
  target: number;
  barClass: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((actual / target) * 100)) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-medium text-zinc-700">{label}</span>
        <span className="tabular-nums text-zinc-500">
          <strong className="font-semibold text-zinc-900">{actual}g</strong> / {target}g ({pct}%)
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
        <div className={`h-full rounded-full transition-all duration-500 ${barClass}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [allModes, setAllModes] = useState<PlanMode[]>([]);
  const [loading, setLoading] = useState(true);

  const [pendingMode, setPendingMode] = useState<PlanMode | null>(null);
  const [switchNotice, setSwitchNotice] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);

  const [consumedKcal, setConsumedKcal] = useState('');
  const [consumedProtein, setConsumedProtein] = useState('');
  const [rebalanceResult, setRebalanceResult] = useState<MealRebalanceResult | null>(null);
  const [rebalanceError, setRebalanceError] = useState<string | null>(null);

  async function loadData(showSkeleton = true) {
    if (showSkeleton) setLoading(true);
    try {
      const [dash, modesRes] = await Promise.all([webApi.getDashboard(), webApi.listModes()]);
      setDashboard(dash);
      setAllModes(modesRes.modes);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401) {
        router.replace('/login');
        return;
      }
      if (showSkeleton) setDashboard(null);
    } finally {
      if (showSkeleton) setLoading(false);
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
        setSwitchNotice(`สลับไปใช้โหมด "${pendingMode.name}" มีผลตั้งแต่วันนี้แล้ว`);
        await loadData(false);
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
    const next = !current;
    const prevLog = dashboard.today.log;
    setDashboard((prev) =>
      prev
        ? {
            ...prev,
            today: {
              ...prev.today,
              log: prev.today.log
                ? { ...prev.today.log, workout_completed: next }
                : null,
            },
          }
        : prev,
    );
    try {
      const res = await webApi.upsertDailyLog(dashboard.today.date, {
        mode_id: dashboard.active_mode?.id ?? null,
        workout_completed: next,
      });
      setDashboard((prev) =>
        prev
          ? { ...prev, today: { ...prev.today, log: res.log } }
          : prev,
      );
    } catch {
      setDashboard((prev) =>
        prev ? { ...prev, today: { ...prev.today, log: prevLog } } : prev,
      );
    }
  }

  if (loading || !dashboard) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-xl bg-zinc-200/70" />
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="h-64 animate-pulse rounded-xl bg-zinc-200/70" />
          <div className="h-64 animate-pulse rounded-xl bg-zinc-200/70" />
        </div>
      </div>
    );
  }

  const activeMode = dashboard.active_mode;
  const targetKcal = activeMode?.target_calories ?? dashboard.metrics?.target_calories ?? 0;
  const tdee = dashboard.metrics?.tdee ?? null;
  const consumed = dashboard.today.log?.actual_calories ?? 0;
  const plannedBurn =
    dashboard.today.workout?.exercises && dashboard.today.workout.exercises.length > 0
      ? estimateWorkoutCalories(
          dashboard.today.workout.exercises,
          dashboard.profile?.current_weight_kg ?? null,
        )
      : 0;
  const extraBurn = (dashboard.today.extra_activities ?? []).reduce(
    (sum, a) => sum + a.calories_burned,
    0,
  );
  const activeBurn = (dashboard.today.log?.workout_completed ? plannedBurn : 0) + extraBurn;
  const netKcal = Math.max(0, consumed - activeBurn);
  const diffVsTarget = consumed - targetKcal; // negative = under target, positive = over target
  const diffVsTdee = tdee !== null ? netKcal - tdee : null; // negative = deficit, positive = surplus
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

      {/* Mode Switcher */}
      <section className="card-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <Mascot
              pose="hero"
              framed
              className="hidden h-16 w-16 rounded-2xl sm:flex"
            />
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#646E5D]">
                โหมดแผนการปัจจุบัน
              </p>
              <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-[#2F362B]">
                {activeMode ? activeMode.name : 'ยังไม่ได้เลือกโหมด'}
              </h1>
              <p className="mt-0.5 text-[11px] font-medium text-[#5B6E52]">
                Move • Eat • Live Well
              </p>
            </div>
          </div>
          <Link
            href="/modes"
            className="rounded-full border border-[#E3D9C9] bg-[#FAF6EF] px-3.5 py-1.5 text-xs font-medium text-[#2F362B] transition hover:border-[#8EA37E] hover:bg-[#F1EADD]"
          >
            จัดการโหมดทั้งหมด
          </Link>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {switcherModes.length === 0 ? (
            <Link href="/onboarding" className="btn-primary text-xs">
              ตั้งค่าแผนเริ่มต้น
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
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? 'border-[#5B6E52] bg-[#5B6E52] text-white'
                      : 'border-[#E3D9C9] bg-[#F1EADD] text-[#2F362B] hover:border-[#8EA37E] hover:text-[#5B6E52]'
                  }`}
                >
                  {mode.is_pinned && <IconPin className="h-3 w-3 opacity-80" />}
                  <span>{mode.name}</span>
                  <span className={`tabular-nums ${isActive ? 'text-white/80' : 'text-[#646E5D]'}`}>
                    {mode.target_calories} kcal
                  </span>
                </button>
              );
            })
          )}
        </div>

        {switchNotice && (
          <div
            key={switchNotice}
            className="animate-notice-in mt-3 flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs text-teal-900"
          >
            <IconCheck className="h-3.5 w-3.5 shrink-0" />
            <span>{switchNotice}</span>
          </div>
        )}
      </section>

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Nutrition & Macros */}
        <section className="card-surface p-6">
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <CalorieRing consumed={consumed} target={targetKcal} />

            <div className="w-full flex-1 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-semibold text-zinc-950">พลังงานและสารอาหารวันนี้</h2>
                  <InfoReferenceButton topic="energy" label="ดูแหล่งอ้างอิงสูตร BMR / TDEE / BMI" />
                </div>
                <span className="tabular-nums text-xs text-zinc-500">
                  เป้า {targetKcal.toLocaleString()} kcal
                </span>
              </div>

              <MacroBar
                label="โปรตีน (Protein)"
                actual={actualP}
                target={activeMode?.protein_g ?? 0}
                barClass="bg-[#5B6E52]"
              />
              <MacroBar
                label="คาร์โบไฮเดรต (Carbs)"
                actual={actualC}
                target={activeMode?.carbs_g ?? 0}
                barClass="bg-[#8EA37E]"
              />
              <MacroBar
                label="ไขมัน (Fat)"
                actual={actualF}
                target={activeMode?.fat_g ?? 0}
                barClass="bg-[#D48A6A]"
              />
            </div>
          </div>

          {/* Calorie Diff Summary */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl border border-[#E3D9C9] bg-[#F1EADD]/80 px-3.5 py-2.5">
              <p className="text-[10px] font-medium text-[#646E5D]">กินไปแล้ว</p>
              <p className="mt-0.5 text-sm font-bold tabular-nums text-[#2F362B]">
                {consumed.toLocaleString()} kcal
              </p>
            </div>
            <div className="rounded-2xl border border-[#E3D9C9] bg-[#F1EADD]/80 px-3.5 py-2.5">
              <p className="text-[10px] font-medium text-[#646E5D]">
                {dashboard.today.log?.workout_completed || extraBurn > 0
                  ? 'เผาผลาญ (รวมเพิ่มเติม)'
                  : 'เผาผลาญ (ตามแผน)'}
              </p>
              <p className="mt-0.5 text-sm font-bold tabular-nums text-[#2F362B]">
                {activeBurn > 0 ? `-${activeBurn}` : `~${plannedBurn}`} kcal
              </p>
            </div>
            <div className="rounded-2xl border border-[#E3D9C9] bg-[#F1EADD]/80 px-3.5 py-2.5">
              <p className="text-[10px] font-medium text-[#646E5D]">Diff vs เป้าหมาย</p>
              <p
                className={`mt-0.5 text-sm font-bold tabular-nums ${
                  diffVsTarget > 0
                    ? 'text-[#BC7354]'
                    : diffVsTarget < 0
                      ? 'text-[#5B6E52]'
                      : 'text-[#2F362B]'
                }`}
              >
                {diffVsTarget > 0 ? '+' : ''}
                {diffVsTarget.toLocaleString()} kcal
              </p>
            </div>
            <div className="rounded-2xl border border-[#E3D9C9] bg-[#F1EADD]/80 px-3.5 py-2.5">
              <p className="text-[10px] font-medium text-[#646E5D]">
                {diffVsTdee !== null ? (diffVsTdee <= 0 ? 'ขาดดุล (vs TDEE)' : 'เกินดุล (vs TDEE)') : 'สุทธิ (Net)'}
              </p>
              <p
                className={`mt-0.5 text-sm font-bold tabular-nums ${
                  diffVsTdee !== null
                    ? diffVsTdee > 0
                      ? 'text-[#BC7354]'
                      : 'text-[#5B6E52]'
                    : 'text-[#2F362B]'
                }`}
              >
                {diffVsTdee !== null
                  ? `${diffVsTdee > 0 ? '+' : ''}${diffVsTdee.toLocaleString()} kcal`
                  : `${netKcal.toLocaleString()} kcal`}
              </p>
            </div>
          </div>

          <p className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-[11px] leading-relaxed text-zinc-600">
            ค่าประมาณการ: BMR (Mifflin-St Jeor) ~80–85% · TDEE เริ่มต้น ~75–85% และจะปรับแม่นยำขึ้นเป็น
            90%+ หลังบันทึกน้ำหนักต่อเนื่อง 2–3 สัปดาห์
          </p>

          <form onSubmit={handleRebalance} className="mt-5 border-t border-zinc-200 pt-4">
            <p className="text-xs font-medium text-zinc-800">
              ปรับสมดุลแคลอรีมื้อที่เหลือ (Meal Rebalance)
            </p>
            <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
              <input
                type="number"
                min={0}
                value={consumedKcal}
                onChange={(e) => setConsumedKcal(e.target.value)}
                placeholder="รับประทานไปแล้ว (kcal)"
                className="input-field flex-1 text-xs"
              />
              <input
                type="number"
                min={0}
                value={consumedProtein}
                onChange={(e) => setConsumedProtein(e.target.value)}
                placeholder="โปรตีน (g)"
                className="input-field text-xs sm:w-28"
              />
              <button type="submit" className="btn-primary text-xs">
                คำนวณ
              </button>
            </div>
            {rebalanceError && <p className="mt-1.5 text-xs text-red-600">{rebalanceError}</p>}
            {rebalanceResult && (
              <div className="animate-panel-in mt-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-800">
                {rebalanceResult.is_over_budget
                  ? `เกินงบวันนี้ ${Math.abs(rebalanceResult.calorie_delta)} kcal`
                  : `คงเหลือ ${rebalanceResult.remaining_totals.calories} kcal (${rebalanceResult.meals.length} มื้อที่เหลือ)`}
              </div>
            )}
          </form>
        </section>

        {/* Workout Queue */}
        <section className="card-surface flex flex-col p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                ตารางฝึกวันนี้
              </p>
              <h2 className="mt-0.5 text-lg font-semibold text-zinc-950">
                {dashboard.today.workout ? dashboard.today.workout.split_name : 'วันพัก / ฟื้นตัว'}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleToggleWorkoutDone}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                dashboard.today.log?.workout_completed
                  ? 'border-teal-700 bg-teal-700 text-white'
                  : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              {dashboard.today.log?.workout_completed && <IconCheck className="h-3.5 w-3.5" />}
              <span>
                {dashboard.today.log?.workout_completed ? 'บันทึกแล้ว' : 'บันทึกว่าซ้อมเสร็จ'}
              </span>
            </button>
          </div>

          {dashboard.today.workout?.exercises && dashboard.today.workout.exercises.length > 0 ? (
            <>
              <p className="mt-2 text-xs tabular-nums text-teal-800">
                เผาผลาญประมาณ{' '}
                <strong>
                  ~
                  {estimateWorkoutCalories(
                    dashboard.today.workout.exercises,
                    dashboard.profile?.current_weight_kg ?? null,
                  )}{' '}
                  kcal
                </strong>
              </p>
              <ul className="mt-3 flex-1 divide-y divide-zinc-100">
                {dashboard.today.workout.exercises.map((ex, idx) => (
                  <li key={ex.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3">
                      <span className="w-5 tabular-nums text-xs font-medium text-zinc-400">
                        {idx + 1}.
                      </span>
                      <span className="text-sm text-zinc-900">{ex.exercise_name}</span>
                    </div>
                    <span className="shrink-0 tabular-nums text-xs font-medium text-zinc-500">
                      {ex.sets} × {ex.reps} · ~
                      {estimateExerciseCalories(
                        ex.exercise_name,
                        ex.sets,
                        ex.reps,
                        ex.rest_sec,
                        dashboard.profile?.current_weight_kg ?? null,
                      )}{' '}
                      kcal
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <div className="mt-4 flex-1 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-5 text-center text-xs leading-relaxed text-zinc-600">
              ยังไม่มีตารางฝึกสำหรับวันนี้ สามารถสร้างแผนอัตโนมัติได้ที่หน้า{' '}
              <Link href="/workouts" className="font-medium text-teal-800 underline">
                แผนฝึกและอาหาร
              </Link>
            </div>
          )}

          {dashboard.weekly_review && (
            <div className="mt-5 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-800">สรุปผลรอบ 7 วัน</span>
                <span className="tabular-nums font-medium text-teal-800">
                  Adherence {dashboard.weekly_review.adherence_score}%
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                {dashboard.weekly_review.summary}
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Mode Switch Modal */}
      {pendingMode && (
        <div
          className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="animate-modal-in w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-zinc-950">
              เริ่มใช้โหมด &ldquo;{pendingMode.name}&rdquo; เมื่อไหร่
            </h2>
            <p className="mt-1 text-sm tabular-nums text-zinc-600">
              เป้าหมาย: {pendingMode.target_calories} kcal · P{pendingMode.protein_g}/C
              {pendingMode.carbs_g}/F{pendingMode.fat_g}
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                disabled={switching}
                onClick={() => handleConfirmSwitch('today')}
                className="btn-primary w-full"
              >
                เริ่มใช้วันนี้
              </button>
              <button
                type="button"
                disabled={switching}
                onClick={() => handleConfirmSwitch('next_monday')}
                className="btn-secondary w-full"
              >
                เริ่มใช้วันจันทร์หน้า ({getNextMondayIso()})
              </button>
              <button
                type="button"
                onClick={() => setPendingMode(null)}
                className="mt-1 w-full rounded-lg px-4 py-2 text-xs text-zinc-500 hover:bg-zinc-100"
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
