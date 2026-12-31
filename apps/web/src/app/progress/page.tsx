'use client';

import type { DailyLog, WorkoutTemplate } from '@healthy/shared-types';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { type DashboardResponse, webApi } from '@/lib/api';
import { estimateWorkoutCalories } from '@/lib/exerciseMeta';

function getIsoDayOfWeekUtc(iso: string): number {
  const day = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

type RangeDays = 7 | 14 | 30;

function formatIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function getDateDaysAgo(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return formatIsoDate(d);
}

function formatThaiShortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
}

function WeightTrendChart({ logs }: { logs: DailyLog[] }) {
  const points = useMemo(
    () =>
      logs
        .filter((l): l is DailyLog & { morning_weight_kg: number } => l.morning_weight_kg !== null)
        .sort((a, b) => a.log_date.localeCompare(b.log_date)),
    [logs],
  );

  if (points.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-2xl border border-dashed border-[#DFE6E1] bg-[#F6F8F6]/60 px-4 text-center text-xs text-[#5C6B64]">
        ยังไม่มีบันทึกน้ำหนักในช่วงเวลานี้ — กรอกน้ำหนักเช้าด้านบนเพื่อเริ่มสร้างกราฟแนวโน้ม
      </div>
    );
  }

  const width = 560;
  const height = 190;
  const padX = 40;
  const padY = 24;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const weights = points.map((p) => p.morning_weight_kg);
  const rawMin = Math.min(...weights);
  const rawMax = Math.max(...weights);
  const minW = Math.floor((rawMin - 0.8) * 10) / 10;
  const maxW = Math.ceil((rawMax + 0.8) * 10) / 10;
  const span = Math.max(0.5, maxW - minW);

  const getX = (i: number) =>
    points.length === 1 ? padX + plotW / 2 : padX + (i / (points.length - 1)) * plotW;
  const getY = (w: number) => padY + plotH - ((w - minW) / span) * plotH;

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(p.morning_weight_kg).toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 1
      ? `${linePath} L ${getX(points.length - 1).toFixed(1)} ${(padY + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padY + plotH).toFixed(1)} Z`
      : '';

  const yTicks = [minW, minW + span / 2, maxW];

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-52 w-full min-w-[320px]">
        <defs>
          <linearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6B9B84" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#6B9B84" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {yTicks.map((val, idx) => {
          const y = getY(val);
          return (
            <g key={idx}>
              <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#EEF2EF" strokeWidth="1.5" />
              <text x={padX - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#7A8A82">
                {val.toFixed(1)}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#weightAreaGrad)" />}
        {points.length > 1 && (
          <path d={linePath} fill="none" stroke="#2D5A47" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        )}

        {points.map((p, i) => {
          const cx = getX(i);
          const cy = getY(p.morning_weight_kg);
          const showLabel =
            points.length <= 7 || i === 0 || i === points.length - 1 || i % Math.ceil(points.length / 5) === 0;
          return (
            <g key={p.log_date}>
              <circle cx={cx} cy={cy} r="4" fill="#FFFFFF" stroke="#2D5A47" strokeWidth="2.2" />
              <title>{`${formatThaiShortDate(p.log_date)}: ${p.morning_weight_kg} กก.`}</title>
              {showLabel && (
                <text x={cx} y={height - 6} textAnchor="middle" fontSize="10" fill="#5C6B64">
                  {formatThaiShortDate(p.log_date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function CalorieBarChart({
  logs,
  targetKcal,
  getBurnForLog,
}: {
  logs: DailyLog[];
  targetKcal: number;
  getBurnForLog: (log: DailyLog) => number;
}) {
  const items = useMemo(
    () =>
      logs
        .filter((l) => l.actual_calories !== null && l.actual_calories > 0)
        .sort((a, b) => a.log_date.localeCompare(b.log_date))
        .map((l) => {
          const intake = l.actual_calories ?? 0;
          const burn = getBurnForLog(l);
          const net = Math.max(0, intake - burn);
          return { log: l, intake, burn, net };
        }),
    [logs, getBurnForLog],
  );

  if (items.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-2xl border border-dashed border-[#DFE6E1] bg-[#F6F8F6]/60 px-4 text-center text-xs text-[#5C6B64]">
        ยังไม่มีบันทึกแคลอรีในช่วงเวลานี้ — บันทึกมื้ออาหารที่หน้าแผนอาหารเพื่อดูกราฟเปรียบเทียบเป้าหมาย
      </div>
    );
  }

  const width = 560;
  const height = 190;
  const padX = 44;
  const padY = 24;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const maxCal = Math.max(targetKcal * 1.15, ...items.map((i) => i.net), 500);
  const step = plotW / items.length;
  const barW = Math.max(10, Math.min(34, step * 0.6));
  const targetY = targetKcal > 0 ? padY + plotH - (targetKcal / maxCal) * plotH : null;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-52 w-full min-w-[320px]">
        {[0, 0.5, 1].map((frac, idx) => {
          const val = Math.round(maxCal * frac);
          const y = padY + plotH - frac * plotH;
          return (
            <g key={idx}>
              <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#EEF2EF" strokeWidth="1.5" />
              <text x={padX - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#7A8A82">
                {val}
              </text>
            </g>
          );
        })}

        {items.map(({ log: item, intake, burn, net }, i) => {
          const h = Math.max(3, (net / maxCal) * plotH);
          const x = padX + i * step + (step - barW) / 2;
          const y = padY + plotH - h;
          const isOver = targetKcal > 0 && net > targetKcal;
          const showLabel =
            items.length <= 10 || i === 0 || i === items.length - 1 || i % Math.ceil(items.length / 6) === 0;
          const tooltipText =
            burn > 0
              ? `${formatThaiShortDate(item.log_date)}: กิน ${intake.toLocaleString()} - ซ้อม ${burn.toLocaleString()} = สุทธิ ${net.toLocaleString()} kcal`
              : `${formatThaiShortDate(item.log_date)}: สุทธิ ${net.toLocaleString()} kcal`;
          return (
            <g key={item.log_date}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx="6"
                fill={isOver ? '#D9825B' : '#2D5A47'}
                opacity="0.92"
              >
                <title>{tooltipText}</title>
              </rect>
              {showLabel && (
                <text x={x + barW / 2} y={height - 6} textAnchor="middle" fontSize="10" fill="#5C6B64">
                  {formatThaiShortDate(item.log_date)}
                </text>
              )}
            </g>
          );
        })}

        {targetY !== null && (
          <g>
            <line
              x1={padX}
              y1={targetY}
              x2={width - padX}
              y2={targetY}
              stroke="#6B9B84"
              strokeWidth="1.8"
              strokeDasharray="5 4"
            />
            <text x={width - padX} y={Math.max(12, targetY - 5)} textAnchor="end" fontSize="10" fill="#2D5A47" fontWeight="600">
              เป้า {targetKcal.toLocaleString()}
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

export default function ProgressPage() {
  const router = useRouter();
  const [range, setRange] = useState<RangeDays>(14);
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [workouts, setWorkouts] = useState<WorkoutTemplate[]>([]);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Quick Check-in State (today)
  const [weightInput, setWeightInput] = useState('');
  const [sleepInput, setSleepInput] = useState('');
  const [energyInput, setEnergyInput] = useState('4');
  const [saving, setSaving] = useState(false);

  async function loadData(days: RangeDays, showSkeleton = true) {
    if (showSkeleton) setLoading(true);
    setError(null);
    try {
      const from = getDateDaysAgo(days - 1);
      const to = formatIsoDate(new Date());
      const [dash, logsRes] = await Promise.all([
        webApi.getDashboard(),
        webApi.listLogs(from, to),
      ]);
      setDashboard(dash);
      setLogs(logsRes.logs);
      if (dash.active_mode) {
        const wtRes = await webApi.listWorkouts(dash.active_mode.id).catch(() => ({ workouts: [] }));
        setWorkouts(wtRes.workouts);
      } else {
        setWorkouts([]);
      }

      const todayLog = dash.today.log;
      setWeightInput(
        todayLog?.morning_weight_kg != null
          ? String(todayLog.morning_weight_kg)
          : dash.profile?.current_weight_kg != null
            ? String(dash.profile.current_weight_kg)
            : '',
      );
      setSleepInput(todayLog?.sleep_hours != null ? String(todayLog.sleep_hours) : '');
      setEnergyInput(todayLog?.energy_level != null ? String(todayLog.energy_level) : '4');
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401) {
        router.replace('/login');
        return;
      }
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลสถิติได้');
    } finally {
      if (showSkeleton) setLoading(false);
    }
  }

  useEffect(() => {
    void loadData(range, !dashboard);
  }, [range]);

  async function handleSaveCheckIn(e: React.FormEvent) {
    e.preventDefault();
    if (!dashboard) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await webApi.upsertDailyLog(dashboard.today.date, {
        mode_id: dashboard.active_mode?.id ?? null,
        morning_weight_kg: weightInput ? Number(weightInput) : null,
        sleep_hours: sleepInput ? Number(sleepInput) : null,
        energy_level: energyInput ? Number(energyInput) : null,
      });
      setDashboard((prev) =>
        prev ? { ...prev, today: { ...prev.today, log: res.log } } : prev,
      );
      setLogs((prev) => {
        const exists = prev.some((l) => l.log_date === res.log.log_date);
        return exists
          ? prev.map((l) => (l.log_date === res.log.log_date ? res.log : l))
          : [...prev, res.log];
      });
      setNotice('บันทึกข้อมูลเช็กอินประจำวันเรียบร้อยแล้ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกข้อมูลไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  }

  const targetKcal = dashboard?.active_mode?.target_calories ?? dashboard?.metrics?.target_calories ?? 0;
  const bodyWeightKg = dashboard?.profile?.current_weight_kg ?? null;

  const burnByDayOfWeek = useMemo(() => {
    const map = new Map<number, number>();
    for (const wt of workouts) {
      map.set(wt.day_of_week, estimateWorkoutCalories(wt.exercises ?? [], bodyWeightKg));
    }
    return map;
  }, [workouts, bodyWeightKg]);

  const getBurnForLog = useMemo(
    () => (log: DailyLog) => {
      if (!log.workout_completed) return 0;
      const dow = getIsoDayOfWeekUtc(log.log_date);
      return burnByDayOfWeek.get(dow) ?? 0;
    },
    [burnByDayOfWeek],
  );

  const stats = useMemo(() => {
    const sorted = [...logs].sort((a, b) => a.log_date.localeCompare(b.log_date));
    const weightLogs = sorted.filter(
      (l): l is DailyLog & { morning_weight_kg: number } => l.morning_weight_kg !== null,
    );
    const calLogs = sorted.filter((l) => l.actual_calories !== null && l.actual_calories > 0);
    const sleepLogs = sorted.filter((l) => l.sleep_hours !== null && l.sleep_hours > 0);
    const workoutsDone = sorted.filter((l) => l.workout_completed).length;

    const latestWeight =
      weightLogs.length > 0
        ? weightLogs[weightLogs.length - 1].morning_weight_kg
        : (dashboard?.profile?.current_weight_kg ?? null);
    const firstWeight = weightLogs.length > 1 ? weightLogs[0].morning_weight_kg : null;
    const weightDelta =
      latestWeight !== null && firstWeight !== null
        ? Math.round((latestWeight - firstWeight) * 10) / 10
        : null;

    const totalIntake = calLogs.reduce((s, l) => s + (l.actual_calories ?? 0), 0);
    const totalBurnOnCalDays = calLogs.reduce((s, l) => s + getBurnForLog(l), 0);
    const avgCalories =
      calLogs.length > 0
        ? Math.round(totalIntake / calLogs.length)
        : null;
    const avgNetCalories =
      calLogs.length > 0
        ? Math.round(
            calLogs.reduce((s, l) => s + Math.max(0, (l.actual_calories ?? 0) - getBurnForLog(l)), 0) /
              calLogs.length,
          )
        : null;
    const avgBurn =
      calLogs.length > 0 ? Math.round(totalBurnOnCalDays / calLogs.length) : 0;

    const avgSleep =
      sleepLogs.length > 0
        ? Math.round(
            (sleepLogs.reduce((s, l) => s + (l.sleep_hours ?? 0), 0) / sleepLogs.length) * 10,
          ) / 10
        : null;

    const plannedWorkouts =
      dashboard?.active_mode?.workout_days_per_week != null
        ? Math.round((dashboard.active_mode.workout_days_per_week / 7) * range)
        : null;

    return {
      latestWeight,
      weightDelta,
      avgCalories,
      avgNetCalories,
      avgBurn,
      avgSleep,
      workoutsDone,
      plannedWorkouts,
      calDaysCount: calLogs.length,
    };
  }, [logs, dashboard, range, getBurnForLog]);

  const weeklyReview = dashboard?.weekly_review ?? null;

  return (
    <div className="space-y-6">
      {/* Header + Range Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#18221E]">
            ความก้าวหน้าและสถิติ
          </h1>
          <p className="mt-0.5 text-sm text-[#5C6B64]">
            ติดตามแนวโน้มน้ำหนัก แคลอรีเฉลี่ย การฝึกซ้อม และการพักผ่อนย้อนหลัง
          </p>
        </div>

        <div className="inline-flex items-center gap-1 rounded-full border border-[#DFE6E1] bg-white p-1">
          {([7, 14, 30] as RangeDays[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setRange(d)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                range === d
                  ? 'bg-[#2D5A47] text-white'
                  : 'text-[#5C6B64] hover:bg-[#EEF2EF] hover:text-[#2D5A47]'
              }`}
            >
              {d} วัน
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="rounded-2xl border border-[#B5CCC0] bg-[#EEF2EF] px-4 py-2.5 text-xs font-medium text-[#2D5A47]">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* KPI Summary Cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card-surface p-4">
          <p className="text-[11px] font-medium text-[#5C6B64]">น้ำหนักล่าสุด</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#18221E]">
            {stats.latestWeight !== null ? `${stats.latestWeight} กก.` : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#5C6B64]">
            {stats.weightDelta !== null
              ? `${stats.weightDelta > 0 ? '+' : ''}${stats.weightDelta} กก. ใน ${range} วัน`
              : 'บันทึกเพิ่มเพื่อดูแนวโน้ม'}
          </p>
        </div>

        <div className="card-surface p-4">
          <p className="text-[11px] font-medium text-[#5C6B64]">แคลอรีสุทธิเฉลี่ย/วัน (Net)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#18221E]">
            {stats.avgNetCalories !== null ? `${stats.avgNetCalories.toLocaleString()}` : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#5C6B64]">
            {stats.avgCalories !== null
              ? stats.avgBurn > 0
                ? `กิน ${stats.avgCalories.toLocaleString()} - ซ้อม ${stats.avgBurn.toLocaleString()} kcal`
                : `กินเฉลี่ย ${stats.avgCalories.toLocaleString()} kcal (${stats.calDaysCount} วัน)`
              : `จาก ${stats.calDaysCount} วันที่บันทึก`}
          </p>
        </div>

        <div className="card-surface p-4">
          <p className="text-[11px] font-medium text-[#5C6B64]">ฝึกซ้อมสำเร็จ</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#18221E]">
            {stats.workoutsDone}
            {stats.plannedWorkouts ? (
              <span className="text-sm font-medium text-[#5C6B64]"> / {stats.plannedWorkouts} ครั้ง</span>
            ) : (
              <span className="text-sm font-medium text-[#5C6B64]"> ครั้ง</span>
            )}
          </p>
          <p className="mt-0.5 text-[11px] text-[#5C6B64]">ในรอบ {range} วันล่าสุด</p>
        </div>

        <div className="card-surface p-4">
          <p className="text-[11px] font-medium text-[#5C6B64]">การนอนหลับเฉลี่ย</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#18221E]">
            {stats.avgSleep !== null ? `${stats.avgSleep} ชม.` : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#5C6B64]">เป้าหมายแนะนำ 7–8 ชม./คืน</p>
        </div>
      </section>

      {/* Quick Daily Check-in */}
      <section className="card-surface p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#18221E]">เช็กอินวันนี้</h2>
            <p className="text-xs text-[#5C6B64]">
              บันทึกน้ำหนักตอนเช้า ชม.การนอน และระดับพลังงานเพื่อเพิ่มความแม่นยำในการปรับแคลอรี
            </p>
          </div>
          {dashboard?.today.date && (
            <span className="rounded-full bg-[#EEF2EF] px-3 py-1 text-[11px] font-medium text-[#2D5A47]">
              {formatThaiShortDate(dashboard.today.date)}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveCheckIn} className="grid gap-3 sm:grid-cols-4 sm:items-end">
          <label className="block text-xs font-medium text-[#5C6B64]">
            น้ำหนักเช้า (กก.)
            <input
              type="number"
              step="0.1"
              min={20}
              max={400}
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              placeholder="เช่น 70.5"
              className="input-field mt-1 py-2 text-xs"
            />
          </label>
          <label className="block text-xs font-medium text-[#5C6B64]">
            นอนหลับ (ชั่วโมง)
            <input
              type="number"
              step="0.5"
              min={0}
              max={24}
              value={sleepInput}
              onChange={(e) => setSleepInput(e.target.value)}
              placeholder="เช่น 7.5"
              className="input-field mt-1 py-2 text-xs"
            />
          </label>
          <label className="block text-xs font-medium text-[#5C6B64]">
            ระดับพลังงาน (1–5)
            <select
              value={energyInput}
              onChange={(e) => setEnergyInput(e.target.value)}
              className="input-field mt-1 py-2 text-xs"
            >
              <option value="1">1 - อ่อนเพลียมาก</option>
              <option value="2">2 - ค่อนข้างเหนื่อย</option>
              <option value="3">3 - ปานกลาง</option>
              <option value="4">4 - สดชื่นดี</option>
              <option value="5">5 - พลังเต็มเปี่ยม</option>
            </select>
          </label>
          <button type="submit" disabled={saving || loading} className="btn-primary py-2 text-xs">
            {saving ? 'กำลังบันทึก...' : 'บันทึกเช็กอิน'}
          </button>
        </form>
      </section>

      {/* Charts Grid */}
      {loading ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="h-64 animate-pulse rounded-3xl bg-[#EEF2EF]" />
          <div className="h-64 animate-pulse rounded-3xl bg-[#EEF2EF]" />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#18221E]">แนวโน้มน้ำหนักตัว</h2>
              <span className="text-[11px] text-[#5C6B64]">หน่วย: กก.</span>
            </div>
            <WeightTrendChart logs={logs} />
          </section>

          <section className="card-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#18221E]">แคลอรีสุทธิ (Net) เทียบเป้าหมาย</h2>
              <div className="flex items-center gap-3 text-[11px] text-[#5C6B64]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#2D5A47]" /> ในเป้า
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D9825B]" /> เกินเป้า
                </span>
              </div>
            </div>
            <CalorieBarChart logs={logs} targetKcal={targetKcal} getBurnForLog={getBurnForLog} />
          </section>
        </div>
      )}

      {/* Weekly Adaptive Review */}
      {weeklyReview && (
        <section className="card-surface p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#5C6B64]">
                Weekly Adaptive Review
              </p>
              <h2 className="mt-0.5 text-base font-semibold text-[#18221E]">
                สรุปคำแนะนำปรับแผนประจำสัปดาห์
              </h2>
            </div>
            <Link href="/modes" className="btn-secondary px-3.5 py-1.5 text-xs">
              จัดการโหมดแผนการ
            </Link>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-[#EEF2EF] px-4 py-3">
              <p className="text-[11px] text-[#5C6B64]">น้ำหนักเฉลี่ยสัปดาห์นี้</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-[#18221E]">
                {weeklyReview.current_avg_weight_kg !== null
                  ? `${weeklyReview.current_avg_weight_kg} กก.`
                  : 'รอข้อมูล'}
              </p>
            </div>
            <div className="rounded-2xl bg-[#EEF2EF] px-4 py-3">
              <p className="text-[11px] text-[#5C6B64]">เป้าหมายแคลอรีแนะนำ</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-[#2D5A47]">
                {weeklyReview.recommended_calories.toLocaleString()} kcal
              </p>
            </div>
            <div className="rounded-2xl bg-[#EEF2EF] px-4 py-3">
              <p className="text-[11px] text-[#5C6B64]">คะแนนความสม่ำเสมอ</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-[#18221E]">
                {Math.round(weeklyReview.adherence_score)}%
              </p>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#5C6B64]">
            {weeklyReview.summary}
          </p>
        </section>
      )}

      {/* Recent Logs Table */}
      <section className="card-surface overflow-hidden">
        <div className="border-b border-[#EEF2EF] px-5 py-4">
          <h2 className="text-sm font-semibold text-[#18221E]">
            ประวัติบันทึกรายวัน ({logs.length} รายการ)
          </h2>
        </div>

        {logs.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-[#5C6B64]">
            ยังไม่มีประวัติในช่วง {range} วันล่าสุด
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="bg-[#F6F8F6] text-[#5C6B64]">
                <tr>
                  <th className="px-5 py-3 font-medium">วันที่</th>
                  <th className="px-4 py-3 font-medium">น้ำหนัก</th>
                  <th className="px-4 py-3 font-medium">กิน</th>
                  <th className="px-4 py-3 font-medium">ซ้อม (เผา)</th>
                  <th className="px-4 py-3 font-medium">สุทธิ (Net)</th>
                  <th className="px-4 py-3 font-medium">P / C / F</th>
                  <th className="px-4 py-3 font-medium">การนอน</th>
                  <th className="px-5 py-3 font-medium">การฝึก</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2EF]">
                {[...logs]
                  .sort((a, b) => b.log_date.localeCompare(a.log_date))
                  .map((log) => {
                    const intake = log.actual_calories;
                    const burn = getBurnForLog(log);
                    const net = intake !== null ? Math.max(0, intake - burn) : null;
                    const diff = net !== null && targetKcal > 0 ? net - targetKcal : null;
                    return (
                      <tr key={log.log_date} className="hover:bg-[#F6F8F6]/70">
                        <td className="px-5 py-3 font-medium text-[#18221E]">
                          {formatThaiShortDate(log.log_date)}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[#18221E]">
                          {log.morning_weight_kg !== null ? `${log.morning_weight_kg} กก.` : '—'}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[#5C6B64]">
                          {intake !== null ? intake.toLocaleString() : '—'}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[#2D5A47]">
                          {burn > 0 ? `-${burn.toLocaleString()}` : '—'}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {net !== null ? (
                            <span className="font-semibold text-[#18221E]">
                              {net.toLocaleString()}
                            </span>
                          ) : (
                            '—'
                          )}
                          {diff !== null && (
                            <span
                              className={`ml-1.5 text-[11px] ${
                                diff > 0 ? 'text-[#C26E48]' : 'text-[#2D5A47]'
                              }`}
                            >
                              ({diff > 0 ? '+' : ''}
                              {diff})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[#5C6B64]">
                          {log.actual_protein_g ?? 0}g / {log.actual_carbs_g ?? 0}g /{' '}
                          {log.actual_fat_g ?? 0}g
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[#5C6B64]">
                          {log.sleep_hours !== null ? `${log.sleep_hours} ชม.` : '—'}
                        </td>
                        <td className="px-5 py-3">
                          {log.workout_completed ? (
                            <span className="inline-flex rounded-full bg-[#EEF2EF] px-2.5 py-0.5 text-[11px] font-medium text-[#2D5A47]">
                              สำเร็จ
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#7A8A82]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
