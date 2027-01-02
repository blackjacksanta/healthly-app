'use client';

import type { DailyLog, WorkoutTemplate } from '@healthy/shared-types';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Mascot } from '@/components/Mascot';
import { type DashboardResponse, webApi } from '@/lib/api';
import { addDaysIso, getBangkokDateIso } from '@/lib/date';
import { estimateWorkoutCalories } from '@/lib/exerciseMeta';

function getIsoDayOfWeekUtc(iso: string): number {
  const day = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

type RangeDays = 7 | 14 | 30;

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
      <div className="flex h-48 items-center justify-center rounded-2xl border border-dashed border-[#E3D9C9] bg-[#FAF6EF]/60 px-4 text-center text-xs text-[#646E5D]">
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
            <stop offset="0%" stopColor="#8EA37E" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#8EA37E" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {yTicks.map((val, idx) => {
          const y = getY(val);
          return (
            <g key={idx}>
              <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#F1EADD" strokeWidth="1.5" />
              <text x={padX - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#858E7E">
                {val.toFixed(1)}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#weightAreaGrad)" />}
        {points.length > 1 && (
          <path d={linePath} fill="none" stroke="#5B6E52" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        )}

        {points.map((p, i) => {
          const cx = getX(i);
          const cy = getY(p.morning_weight_kg);
          const showLabel =
            points.length <= 7 || i === 0 || i === points.length - 1 || i % Math.ceil(points.length / 5) === 0;
          return (
            <g key={p.log_date}>
              <circle cx={cx} cy={cy} r="4" fill="#FFFFFF" stroke="#5B6E52" strokeWidth="2.2" />
              <title>{`${formatThaiShortDate(p.log_date)}: ${p.morning_weight_kg} กก.`}</title>
              {showLabel && (
                <text x={cx} y={height - 6} textAnchor="middle" fontSize="10" fill="#646E5D">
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
      <div className="flex h-48 items-center justify-center rounded-2xl border border-dashed border-[#E3D9C9] bg-[#FAF6EF]/60 px-4 text-center text-xs text-[#646E5D]">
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
              <line x1={padX} y1={y} x2={width - padX} y2={y} stroke="#F1EADD" strokeWidth="1.5" />
              <text x={padX - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#858E7E">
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
                fill={isOver ? '#D48A6A' : '#5B6E52'}
                opacity="0.92"
              >
                <title>{tooltipText}</title>
              </rect>
              {showLabel && (
                <text x={x + barW / 2} y={height - 6} textAnchor="middle" fontSize="10" fill="#646E5D">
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
              stroke="#8EA37E"
              strokeWidth="1.8"
              strokeDasharray="5 4"
            />
            <text x={width - padX} y={Math.max(12, targetY - 5)} textAnchor="end" fontSize="10" fill="#5B6E52" fontWeight="600">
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
  const [applyingReview, setApplyingReview] = useState(false);

  async function loadData(days: RangeDays, showSkeleton = true) {
    if (showSkeleton) setLoading(true);
    setError(null);
    try {
      const to = getBangkokDateIso();
      const from = addDaysIso(to, -(days - 1));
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

  async function handleApplyWeeklyReview() {
    const mode = dashboard?.active_mode;
    const review = dashboard?.weekly_review;
    if (!mode || !review || applyingReview) return;
    setApplyingReview(true);
    setNotice(null);
    setError(null);
    try {
      const nextCalories = review.recommended_calories;
      const ratio = mode.target_calories > 0 ? nextCalories / mode.target_calories : 1;
      await webApi.updateMode(mode.id, {
        target_calories: nextCalories,
        protein_g: Math.max(40, Math.round(mode.protein_g * ratio)),
        carbs_g: Math.max(50, Math.round(mode.carbs_g * ratio)),
        fat_g: Math.max(20, Math.round(mode.fat_g * ratio)),
      });
      setNotice(
        `อัปเดตเป้าหมายโหมด "${mode.name}" เป็น ${nextCalories.toLocaleString()} kcal/วัน พร้อมปรับ Macros ตามคำแนะนำประจำสัปดาห์เรียบร้อยแล้ว`,
      );
      await loadData(range, false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถอัปเดตเป้าหมายใหม่ได้');
    } finally {
      setApplyingReview(false);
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
        <div className="flex items-center gap-3.5">
          <Mascot
            pose="run"
            framed
            className="hidden h-14 w-14 rounded-2xl sm:flex"
          />
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#2F362B]">
              ความก้าวหน้าและสถิติ
            </h1>
            <p className="mt-0.5 text-sm text-[#646E5D]">
              ติดตามแนวโน้มน้ำหนัก แคลอรีเฉลี่ย การฝึกซ้อม และการพักผ่อนย้อนหลัง
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 rounded-full border border-[#E3D9C9] bg-white p-1">
          {([7, 14, 30] as RangeDays[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setRange(d)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                range === d
                  ? 'bg-[#5B6E52] text-white'
                  : 'text-[#646E5D] hover:bg-[#F1EADD] hover:text-[#5B6E52]'
              }`}
            >
              {d} วัน
            </button>
          ))}
        </div>
      </div>

      {notice && (
        <div className="rounded-2xl border border-[#C7D2B9] bg-[#F1EADD] px-4 py-2.5 text-xs font-medium text-[#5B6E52]">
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
          <p className="text-[11px] font-medium text-[#646E5D]">น้ำหนักล่าสุด</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#2F362B]">
            {stats.latestWeight !== null ? `${stats.latestWeight} กก.` : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#646E5D]">
            {stats.weightDelta !== null
              ? `${stats.weightDelta > 0 ? '+' : ''}${stats.weightDelta} กก. ใน ${range} วัน`
              : 'บันทึกเพิ่มเพื่อดูแนวโน้ม'}
          </p>
        </div>

        <div className="card-surface p-4">
          <p className="text-[11px] font-medium text-[#646E5D]">แคลอรีสุทธิเฉลี่ย/วัน (Net)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#2F362B]">
            {stats.avgNetCalories !== null ? `${stats.avgNetCalories.toLocaleString()}` : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#646E5D]">
            {stats.avgCalories !== null
              ? stats.avgBurn > 0
                ? `กิน ${stats.avgCalories.toLocaleString()} - ซ้อม ${stats.avgBurn.toLocaleString()} kcal`
                : `กินเฉลี่ย ${stats.avgCalories.toLocaleString()} kcal (${stats.calDaysCount} วัน)`
              : `จาก ${stats.calDaysCount} วันที่บันทึก`}
          </p>
        </div>

        <div className="card-surface p-4">
          <p className="text-[11px] font-medium text-[#646E5D]">ฝึกซ้อมสำเร็จ</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#2F362B]">
            {stats.workoutsDone}
            {stats.plannedWorkouts ? (
              <span className="text-sm font-medium text-[#646E5D]"> / {stats.plannedWorkouts} ครั้ง</span>
            ) : (
              <span className="text-sm font-medium text-[#646E5D]"> ครั้ง</span>
            )}
          </p>
          <p className="mt-0.5 text-[11px] text-[#646E5D]">ในรอบ {range} วันล่าสุด</p>
        </div>

        <div className="card-surface p-4">
          <p className="text-[11px] font-medium text-[#646E5D]">การนอนหลับเฉลี่ย</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#2F362B]">
            {stats.avgSleep !== null ? `${stats.avgSleep} ชม.` : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-[#646E5D]">เป้าหมายแนะนำ 7–8 ชม./คืน</p>
        </div>
      </section>

      {/* Quick Daily Check-in */}
      <section className="card-surface p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#2F362B]">เช็กอินวันนี้</h2>
            <p className="text-xs text-[#646E5D]">
              บันทึกน้ำหนักตอนเช้า ชม.การนอน และระดับพลังงานเพื่อเพิ่มความแม่นยำในการปรับแคลอรี
            </p>
          </div>
          {dashboard?.today.date && (
            <span className="rounded-full bg-[#F1EADD] px-3 py-1 text-[11px] font-medium text-[#5B6E52]">
              {formatThaiShortDate(dashboard.today.date)}
            </span>
          )}
        </div>

        <form onSubmit={handleSaveCheckIn} className="grid gap-3 sm:grid-cols-4 sm:items-end">
          <label className="block text-xs font-medium text-[#646E5D]">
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
          <label className="block text-xs font-medium text-[#646E5D]">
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
          <label className="block text-xs font-medium text-[#646E5D]">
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
          <div className="h-64 animate-pulse rounded-3xl bg-[#F1EADD]" />
          <div className="h-64 animate-pulse rounded-3xl bg-[#F1EADD]" />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#2F362B]">แนวโน้มน้ำหนักตัว</h2>
              <span className="text-[11px] text-[#646E5D]">หน่วย: กก.</span>
            </div>
            <WeightTrendChart logs={logs} />
          </section>

          <section className="card-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#2F362B]">แคลอรีสุทธิ (Net) เทียบเป้าหมาย</h2>
              <div className="flex items-center gap-3 text-[11px] text-[#646E5D]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#5B6E52]" /> ในเป้า
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#D48A6A]" /> เกินเป้า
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
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#646E5D]">
                Weekly Adaptive Review
              </p>
              <h2 className="mt-0.5 text-base font-semibold text-[#2F362B]">
                สรุปคำแนะนำปรับแผนประจำสัปดาห์
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {dashboard?.active_mode &&
                weeklyReview.recommended_calories !== dashboard.active_mode.target_calories && (
                  <button
                    type="button"
                    disabled={applyingReview}
                    onClick={handleApplyWeeklyReview}
                    className="btn-primary px-4 py-1.5 text-xs"
                  >
                    {applyingReview
                      ? 'กำลังอัปเดต...'
                      : `ใช้เป้าหมายใหม่ (${weeklyReview.recommended_calories.toLocaleString()} kcal)`}
                  </button>
                )}
              <Link href="/modes" className="btn-secondary px-3.5 py-1.5 text-xs">
                จัดการโหมดแผนการ
              </Link>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-[#F1EADD] px-4 py-3">
              <p className="text-[11px] text-[#646E5D]">น้ำหนักเฉลี่ยสัปดาห์นี้</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-[#2F362B]">
                {weeklyReview.current_avg_weight_kg !== null
                  ? `${weeklyReview.current_avg_weight_kg} กก.`
                  : 'รอข้อมูล'}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F1EADD] px-4 py-3">
              <p className="text-[11px] text-[#646E5D]">เป้าหมายแคลอรีแนะนำ</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-[#5B6E52]">
                {weeklyReview.recommended_calories.toLocaleString()} kcal
              </p>
            </div>
            <div className="rounded-2xl bg-[#F1EADD] px-4 py-3">
              <p className="text-[11px] text-[#646E5D]">คะแนนความสม่ำเสมอ</p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-[#2F362B]">
                {Math.round(weeklyReview.adherence_score)}%
              </p>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#646E5D]">
            {weeklyReview.summary}
          </p>
        </section>
      )}

      {/* Recent Logs Table */}
      <section className="card-surface overflow-hidden">
        <div className="border-b border-[#F1EADD] px-5 py-4">
          <h2 className="text-sm font-semibold text-[#2F362B]">
            ประวัติบันทึกรายวัน ({logs.length} รายการ)
          </h2>
        </div>

        {logs.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-[#646E5D]">
            ยังไม่มีประวัติในช่วง {range} วันล่าสุด
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead className="bg-[#FAF6EF] text-[#646E5D]">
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
              <tbody className="divide-y divide-[#F1EADD]">
                {[...logs]
                  .sort((a, b) => b.log_date.localeCompare(a.log_date))
                  .map((log) => {
                    const intake = log.actual_calories;
                    const burn = getBurnForLog(log);
                    const net = intake !== null ? Math.max(0, intake - burn) : null;
                    const diff = net !== null && targetKcal > 0 ? net - targetKcal : null;
                    return (
                      <tr key={log.log_date} className="hover:bg-[#FAF6EF]/70">
                        <td className="px-5 py-3 font-medium text-[#2F362B]">
                          {formatThaiShortDate(log.log_date)}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[#2F362B]">
                          {log.morning_weight_kg !== null ? `${log.morning_weight_kg} กก.` : '—'}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[#646E5D]">
                          {intake !== null ? intake.toLocaleString() : '—'}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[#5B6E52]">
                          {burn > 0 ? `-${burn.toLocaleString()}` : '—'}
                        </td>
                        <td className="px-4 py-3 tabular-nums">
                          {net !== null ? (
                            <span className="font-semibold text-[#2F362B]">
                              {net.toLocaleString()}
                            </span>
                          ) : (
                            '—'
                          )}
                          {diff !== null && (
                            <span
                              className={`ml-1.5 text-[11px] ${
                                diff > 0 ? 'text-[#BC7354]' : 'text-[#5B6E52]'
                              }`}
                            >
                              ({diff > 0 ? '+' : ''}
                              {diff})
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[#646E5D]">
                          {log.actual_protein_g ?? 0}g / {log.actual_carbs_g ?? 0}g /{' '}
                          {log.actual_fat_g ?? 0}g
                        </td>
                        <td className="px-4 py-3 tabular-nums text-[#646E5D]">
                          {log.sleep_hours !== null ? `${log.sleep_hours} ชม.` : '—'}
                        </td>
                        <td className="px-5 py-3">
                          {log.workout_completed ? (
                            <span className="inline-flex rounded-full bg-[#F1EADD] px-2.5 py-0.5 text-[11px] font-medium text-[#5B6E52]">
                              สำเร็จ
                            </span>
                          ) : (
                            <span className="text-[11px] text-[#858E7E]">—</span>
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
