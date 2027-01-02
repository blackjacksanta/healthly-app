'use client';

import type {
  DailyExtraActivity,
  EquipmentLevel,
  PlanMode,
  WorkoutExercise,
  WorkoutTemplate,
} from '@healthy/shared-types';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AnimatedListItem, useAnimatedRemoval } from '@/components/AnimatedPresence';
import { ExercisePickerModal } from '@/components/ExercisePickerModal';
import { InfoReferenceButton } from '@/components/InfoReferenceButton';
import { Mascot } from '@/components/Mascot';
import { MuscleDiagram } from '@/components/MuscleDiagram';
import { WorkoutSetLoggerPanel } from '@/components/WorkoutSetLoggerPanel';
import { webApi } from '@/lib/api';
import {
  MUSCLE_LABELS_TH,
  SMARTWATCH_ACTIVITIES,
  estimateExerciseCalories,
  estimateSmartwatchCalories,
  estimateWorkoutCalories,
  getExerciseInsight,
} from '@/lib/exerciseMeta';
import { EQUIPMENT_OPTIONS } from '@/lib/options';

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
  const [bodyWeightKg, setBodyWeightKg] = useState<number | null>(null);
  const [todayDate, setTodayDate] = useState<string>('');
  const [todayDayOfWeek, setTodayDayOfWeek] = useState<number>(0);
  const [todayCalories, setTodayCalories] = useState<number>(0);
  const [tdee, setTdee] = useState<number | null>(null);
  const [workoutCompleted, setWorkoutCompleted] = useState<boolean>(false);
  const [confirmingWorkout, setConfirmingWorkout] = useState<boolean>(false);
  const [workouts, setWorkouts] = useState<WorkoutTemplate[]>([]);
  const [selectedEquipment, setSelectedEquipment] = useState<EquipmentLevel[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [addingForTemplate, setAddingForTemplate] = useState<string | null>(null);
  const [editingEx, setEditingEx] = useState<WorkoutExercise | null>(null);
  const [detailEx, setDetailEx] = useState<WorkoutExercise | null>(null);

  // Extra daily activities (Smartwatch / manual kcal)
  const [todayExtraActivities, setTodayExtraActivities] = useState<DailyExtraActivity[]>([]);
  const [selectedActivityDate, setSelectedActivityDate] = useState<string>('');
  const [displayedExtraActivities, setDisplayedExtraActivities] = useState<DailyExtraActivity[]>([]);
  const [activityPresetId, setActivityPresetId] = useState<string>('outdoor_walk');
  const [customActivityName, setCustomActivityName] = useState<string>('');
  const [activityDurationMin, setActivityDurationMin] = useState<string>('30');
  const [activityKcal, setActivityKcal] = useState<string>('');
  const [activityKcalManual, setActivityKcalManual] = useState<boolean>(false);
  const [savingActivity, setSavingActivity] = useState<boolean>(false);
  const [loadingActivities, setLoadingActivities] = useState<boolean>(false);

  const { isRemoving: isExRemoving, triggerRemove: triggerExRemove, cancelRemove: cancelExRemove } =
    useAnimatedRemoval(260);

  async function loadAll(showSkeleton = true) {
    if (showSkeleton) setLoading(true);
    setError(null);
    try {
      const dash = await webApi.getDashboard();
      setActiveMode(dash.active_mode);
      setBodyWeightKg(dash.profile?.current_weight_kg ?? null);
      setTodayDate(dash.today.date);
      setTodayDayOfWeek(dash.today.day_of_week);
      setTodayCalories(dash.today.log?.actual_calories ?? 0);
      setTdee(dash.metrics?.tdee ?? null);
      setWorkoutCompleted(Boolean(dash.today.log?.workout_completed));
      const initialActivities = dash.today.extra_activities ?? [];
      setTodayExtraActivities(initialActivities);
      setSelectedActivityDate((prev) => {
        if (!prev || prev === dash.today.date) {
          setDisplayedExtraActivities(initialActivities);
          return dash.today.date;
        }
        return prev;
      });
      const defaultPreset = SMARTWATCH_ACTIVITIES[0];
      if (defaultPreset) {
        setActivityKcal((prev) =>
          prev === ''
            ? String(
                estimateSmartwatchCalories(
                  defaultPreset.met,
                  defaultPreset.defaultDurationMin,
                  dash.profile?.current_weight_kg ?? null,
                ),
              )
            : prev,
        );
      }
      if (dash.active_mode) {
        setSelectedEquipment((prev) =>
          prev.length > 0 ? prev : [dash.active_mode!.equipment_level],
        );
        const wtRes = await webApi.listWorkouts(dash.active_mode.id);
        setWorkouts(wtRes.workouts);
      } else {
        setWorkouts([]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'กรุณาเริ่มต้นใช้งานผ่านหน้า Onboarding ก่อน',
      );
    } finally {
      if (showSkeleton) setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  function toggleEquipment(value: EquipmentLevel) {
    setSelectedEquipment((prev) => {
      if (prev.includes(value)) {
        if (prev.length === 1) return prev; // Keep at least 1 selected
        return prev.filter((eq) => eq !== value);
      }
      return [...prev, value];
    });
  }

  async function handleGeneratePlan() {
    if (!activeMode) return;
    setGenerating(true);
    setNotice(null);
    setError(null);
    try {
      const res = await webApi.generateModePlan(activeMode.id, selectedEquipment);
      setNotice(
        `สร้างโปรแกรมฝึกใหม่เรียบร้อยแล้ว (${res.workouts_created} วัน/สัปดาห์ จากอุปกรณ์ ${selectedEquipment.length} ประเภท)`,
      );
      await loadAll(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'สร้างโปรแกรมฝึกไม่สำเร็จ');
    } finally {
      setGenerating(false);
    }
  }

  async function handleActivityDateChange(nextDate: string) {
    setSelectedActivityDate(nextDate);
    if (!nextDate) return;
    if (nextDate === todayDate) {
      setDisplayedExtraActivities(todayExtraActivities);
      return;
    }
    setLoadingActivities(true);
    try {
      const res = await webApi.listExtraActivities(nextDate);
      setDisplayedExtraActivities(res.activities);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดกิจกรรมของวันที่เลือกได้');
    } finally {
      setLoadingActivities(false);
    }
  }

  function handlePresetChange(nextId: string) {
    setActivityPresetId(nextId);
    setActivityKcalManual(false);
    if (nextId === 'custom') {
      setCustomActivityName('');
      setActivityKcal('');
      return;
    }
    const preset = SMARTWATCH_ACTIVITIES.find((item) => item.id === nextId);
    if (preset) {
      setActivityDurationMin(String(preset.defaultDurationMin));
      setActivityKcal(
        String(estimateSmartwatchCalories(preset.met, preset.defaultDurationMin, bodyWeightKg)),
      );
    }
  }

  function handleDurationChange(val: string) {
    setActivityDurationMin(val);
    if (activityPresetId !== 'custom' && !activityKcalManual) {
      const preset = SMARTWATCH_ACTIVITIES.find((item) => item.id === activityPresetId);
      const mins = Number(val);
      if (preset && Number.isFinite(mins) && mins > 0) {
        setActivityKcal(String(estimateSmartwatchCalories(preset.met, mins, bodyWeightKg)));
      }
    }
  }

  async function handleAddExtraActivity(e: React.FormEvent) {
    e.preventDefault();
    const targetDate = selectedActivityDate || todayDate;
    if (!targetDate) return;

    const preset =
      activityPresetId !== 'custom'
        ? SMARTWATCH_ACTIVITIES.find((item) => item.id === activityPresetId)
        : undefined;
    const activityName = preset ? preset.label : customActivityName.trim();
    const kcalVal = Math.round(Number(activityKcal));
    const durationVal = activityDurationMin.trim() === '' ? null : Math.round(Number(activityDurationMin));

    if (!activityName) {
      setError('กรุณากรอกชื่อกิจกรรมการออกกำลังกาย');
      return;
    }
    if (activityKcal.trim() === '' || Number.isNaN(kcalVal) || kcalVal < 0) {
      setError('กรุณากรอกจำนวน kcal ที่เผาผลาญให้ถูกต้อง');
      return;
    }

    setSavingActivity(true);
    setError(null);
    setNotice(null);
    try {
      const res = await webApi.addExtraActivity(targetDate, {
        activity_name: activityName,
        duration_min: durationVal && durationVal > 0 ? durationVal : null,
        calories_burned: kcalVal,
        source: preset ? 'smartwatch' : 'manual',
      });
      setDisplayedExtraActivities((prev) => [res.activity, ...prev]);
      if (targetDate === todayDate) {
        setTodayExtraActivities((prev) => [res.activity, ...prev]);
      }
      if (activityPresetId === 'custom') {
        setCustomActivityName('');
        setActivityKcal('');
      }
      setActivityKcalManual(false);
      setNotice(`บันทึกกิจกรรม "${res.activity.activity_name}" (-${res.activity.calories_burned} kcal) เรียบร้อยแล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกกิจกรรมเพิ่มเติมไม่สำเร็จ');
    } finally {
      setSavingActivity(false);
    }
  }

  async function handleDeleteExtraActivity(activityId: string) {
    setError(null);
    try {
      await webApi.deleteExtraActivity(activityId);
      setDisplayedExtraActivities((prev) => prev.filter((a) => a.id !== activityId));
      setTodayExtraActivities((prev) => prev.filter((a) => a.id !== activityId));
      setNotice('ลบกิจกรรมเพิ่มเติมแล้ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบกิจกรรมเพิ่มเติมไม่สำเร็จ');
    }
  }

  async function handleToggleWorkoutDone() {
    if (!activeMode || !todayDate || confirmingWorkout) return;
    setConfirmingWorkout(true);
    setError(null);
    setNotice(null);
    try {
      const next = !workoutCompleted;
      await webApi.upsertDailyLog(todayDate, {
        mode_id: activeMode.id,
        workout_completed: next,
      });
      setWorkoutCompleted(next);
      setNotice(
        next
          ? 'ยืนยันการฝึกซ้อมวันนี้เรียบร้อยแล้ว — นำแคลอรีที่เผาผลาญไปรวมคำนวณพลังงานสุทธิ (Net) และหน้าภาพรวมแล้ว'
          : 'ยกเลิกการยืนยันฝึกซ้อมวันนี้แล้ว',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถยืนยันการฝึกซ้อมได้');
    } finally {
      setConfirmingWorkout(false);
    }
  }

  async function handleReschedule(templateId: string, dayOfWeek: number) {
    const prevWorkouts = workouts;
    setError(null);
    setWorkouts((prev) =>
      prev.map((wt) => (wt.id === templateId ? { ...wt, day_of_week: dayOfWeek } : wt)),
    );
    try {
      await webApi.rescheduleWorkout(templateId, dayOfWeek);
      setNotice(`เลื่อนวันฝึกไปเป็นวัน${DAY_NAMES[dayOfWeek]}แล้ว`);
    } catch (err) {
      setWorkouts(prevWorkouts);
      setError(err instanceof Error ? err.message : 'เลื่อนวันฝึกไม่สำเร็จ');
    }
  }

  async function handleDeleteExercise(exerciseId: string) {
    setError(null);
    const parentWorkout = workouts.find((wt) => (wt.exercises ?? []).some((ex) => ex.id === exerciseId));
    const snapshot = parentWorkout?.exercises?.find((ex) => ex.id === exerciseId);
    const deletePromise = webApi.deleteExercise(exerciseId);

    triggerExRemove(exerciseId, () => {
      setWorkouts((prev) =>
        prev.map((wt) => ({
          ...wt,
          exercises: (wt.exercises ?? []).filter((ex) => ex.id !== exerciseId),
        })),
      );
    });

    try {
      await deletePromise;
      setNotice('ลบท่าฝึกแล้ว');
    } catch (err) {
      cancelExRemove(exerciseId);
      if (parentWorkout && snapshot) {
        setWorkouts((prev) =>
          prev.map((wt) => {
            if (wt.id !== parentWorkout.id) return wt;
            const list = wt.exercises ?? [];
            return list.some((ex) => ex.id === exerciseId)
              ? wt
              : { ...wt, exercises: [...list, snapshot] };
          }),
        );
      }
      setError(err instanceof Error ? err.message : 'ลบท่าฝึกไม่สำเร็จ');
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-xl bg-zinc-200/70" />
        <div className="h-56 animate-pulse rounded-xl bg-zinc-200/70" />
      </div>
    );
  }

  if (!activeMode) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-zinc-200 bg-white p-8 text-center">
        <h1 className="text-xl font-semibold text-zinc-950">ยังไม่มีโหมดแผนการที่เปิดใช้งาน</h1>
        <p className="mt-2 text-sm text-zinc-500">
          กรุณาตั้งค่าข้อมูลร่างกายและเป้าหมายผ่านหน้า Onboarding ก่อนสร้างโปรแกรมฝึก
        </p>
        <Link href="/onboarding" className="btn-primary mt-5">
          ไปหน้าประเมินเริ่มต้น
        </Link>
      </div>
    );
  }

  const weeklyBurn = workouts.reduce(
    (sum, wt) => sum + estimateWorkoutCalories(wt.exercises ?? [], bodyWeightKg),
    0,
  );
  const totalExercises = workouts.reduce((sum, wt) => sum + (wt.exercises?.length ?? 0), 0);
  const todayWorkout = workouts.find((wt) => wt.day_of_week === todayDayOfWeek) ?? null;
  const todayPlannedBurn = todayWorkout
    ? estimateWorkoutCalories(todayWorkout.exercises ?? [], bodyWeightKg)
    : 0;
  const todayActiveBurn = workoutCompleted ? todayPlannedBurn : 0;
  const todayExtraBurn = todayExtraActivities.reduce((sum, a) => sum + a.calories_burned, 0);
  const todayTotalBurn = todayActiveBurn + todayExtraBurn;
  const displayedExtraBurn = displayedExtraActivities.reduce((sum, a) => sum + a.calories_burned, 0);
  const netKcal = Math.max(0, todayCalories - todayTotalBurn);
  const diffVsTdee = tdee !== null ? netKcal - tdee : null;
  const selectedPreset =
    activityPresetId !== 'custom'
      ? SMARTWATCH_ACTIVITIES.find((item) => item.id === activityPresetId)
      : undefined;

  return (
    <div className="space-y-6">
      {/* Total Energy & Workout Summary Card */}
      <section className="card-surface p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#646E5D]">
              สรุปผลรวมการฝึกซ้อมและแคลอรีวันนี้
            </p>
            <h2 className="mt-0.5 text-lg font-semibold text-[#2F362B]">
              {todayWorkout
                ? `วันนี้ (วัน${DAY_NAMES[todayDayOfWeek]}): ${todayWorkout.split_name}`
                : `วันนี้ (วัน${DAY_NAMES[todayDayOfWeek] ?? '-'}): วันพัก / Recovery`}
            </h2>
          </div>

          <button
            type="button"
            disabled={confirmingWorkout}
            onClick={handleToggleWorkoutDone}
            className={`shrink-0 rounded-full px-5 py-2.5 text-xs font-semibold transition ${
              workoutCompleted
                ? 'bg-[#F1EADD] text-[#5B6E52] ring-1 ring-[#8EA37E] hover:bg-[#E3D9C9]'
                : 'bg-[#5B6E52] text-white hover:bg-[#4A5A42]'
            } disabled:opacity-50`}
          >
            {confirmingWorkout
              ? 'กำลังบันทึก...'
              : workoutCompleted
                ? 'ยืนยันฝึกซ้อมวันนี้แล้ว (กดเพื่อยกเลิก)'
                : 'ยืนยันฝึกซ้อมวันนี้เสร็จแล้ว'}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E3D9C9] bg-[#F1EADD]/80 px-4 py-3">
            <p className="text-[11px] font-medium text-[#646E5D]">กินไปแล้ววันนี้</p>
            <p className="mt-0.5 text-xl font-bold tabular-nums text-[#2F362B]">
              {todayCalories.toLocaleString()} <span className="text-xs font-medium text-[#646E5D]">kcal</span>
            </p>
          </div>
          <div className="rounded-2xl border border-[#E3D9C9] bg-[#F1EADD]/80 px-4 py-3">
            <p className="text-[11px] font-medium text-[#646E5D]">
              {workoutCompleted || todayExtraBurn > 0 ? 'เผาผลาญวันนี้ (รวมเพิ่มเติม)' : 'เผาผลาญวันนี้ (ตามแผน)'}
            </p>
            <p
              className={`mt-0.5 text-xl font-bold tabular-nums ${
                todayTotalBurn > 0 ? 'text-[#5B6E52]' : 'text-[#2F362B]'
              }`}
            >
              {todayTotalBurn > 0 ? `-${todayTotalBurn.toLocaleString()}` : `~${todayPlannedBurn.toLocaleString()}`}{' '}
              <span className="text-xs font-medium text-[#646E5D]">kcal</span>
            </p>
            {todayExtraBurn > 0 && (
              <p className="mt-0.5 text-[11px] text-[#646E5D] tabular-nums">
                กิจกรรมเพิ่มเติม -{todayExtraBurn.toLocaleString()} kcal
              </p>
            )}
          </div>
          <div className="rounded-2xl border border-[#E3D9C9] bg-[#F1EADD]/80 px-4 py-3">
            <p className="text-[11px] font-medium text-[#646E5D]">พลังงานสุทธิ (Net)</p>
            <p className="mt-0.5 text-xl font-bold tabular-nums text-[#2F362B]">
              {netKcal.toLocaleString()} <span className="text-xs font-medium text-[#646E5D]">kcal</span>
            </p>
            {diffVsTdee !== null && (
              <p
                className={`mt-0.5 text-[11px] font-medium tabular-nums ${
                  diffVsTdee > 0 ? 'text-[#BC7354]' : 'text-[#5B6E52]'
                }`}
              >
                {diffVsTdee > 0 ? `เกินดุล +${diffVsTdee}` : `ขาดดุล ${diffVsTdee}`} vs TDEE
              </p>
            )}
          </div>
          <div className="rounded-2xl border border-[#E3D9C9] bg-[#F1EADD]/80 px-4 py-3">
            <p className="text-[11px] font-medium text-[#646E5D]">เผาผลาญรวมทั้งสัปดาห์</p>
            <p className="mt-0.5 text-xl font-bold tabular-nums text-[#5B6E52]">
              ~{(weeklyBurn + todayExtraBurn).toLocaleString()} <span className="text-xs font-medium text-[#646E5D]">kcal</span>
            </p>
            <p className="mt-0.5 text-[11px] text-[#646E5D]">
              {workouts.length} วัน · {totalExercises} ท่าฝึกทั้งหมด
            </p>
          </div>
        </div>
      </section>

      {/* Extra Daily Workout / Smartwatch Activity Logger */}
      <section className="card-surface space-y-4 p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-zinc-950">
              บันทึกกิจกรรมออกกำลังกายเพิ่มเติม (Smartwatch / กรอกเอง)
            </h2>
            <p className="text-xs text-zinc-500">
              เลือกกิจกรรมทั่วไปจากนาฬิกาสมาร์ทวอทช์ หรือเลือก &ldquo;กิจกรรมอื่นๆ (กรอกเอง)&rdquo; พร้อมระบุ kcal ได้เอง
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-zinc-600">
            <span>วันที่:</span>
            <input
              type="date"
              value={selectedActivityDate}
              onChange={(e) => void handleActivityDateChange(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-800"
            />
          </label>
        </div>

        <form onSubmit={handleAddExtraActivity} className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <label className="text-[11px] font-medium text-zinc-700 lg:col-span-2">
            ประเภทกิจกรรม (Smartwatch)
            <select
              value={activityPresetId}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="input-field mt-1 py-2 text-xs"
            >
              {SMARTWATCH_ACTIVITIES.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
              <option value="custom">กิจกรรมอื่นๆ (กรอกชื่อเอง)</option>
            </select>
          </label>

          {activityPresetId === 'custom' && (
            <label className="text-[11px] font-medium text-zinc-700 lg:col-span-2">
              ชื่อกิจกรรม *
              <input
                type="text"
                required
                value={customActivityName}
                onChange={(e) => setCustomActivityName(e.target.value)}
                placeholder="เช่น ตีเทนนิส, เดินขึ้นเขา, ฟิตเนสคลาส"
                className="input-field mt-1 py-2 text-xs"
              />
            </label>
          )}

          <label className="text-[11px] font-medium text-zinc-700">
            เวลา (นาที)
            <input
              type="number"
              min={1}
              max={1440}
              value={activityDurationMin}
              onChange={(e) => handleDurationChange(e.target.value)}
              placeholder="30"
              className="input-field mt-1 py-2 text-xs"
            />
          </label>

          <label className="text-[11px] font-medium text-zinc-700">
            เผาผลาญ (kcal) *
            <input
              type="number"
              required
              min={0}
              max={10000}
              value={activityKcal}
              onChange={(e) => {
                setActivityKcal(e.target.value);
                setActivityKcalManual(true);
              }}
              placeholder="เช่น 220"
              className="input-field mt-1 py-2 text-xs"
            />
          </label>

          <div className="flex items-end lg:col-span-2">
            <button
              type="submit"
              disabled={savingActivity}
              className="btn-primary w-full py-2 text-xs sm:w-auto"
            >
              {savingActivity ? 'กำลังบันทึก...' : '+ บันทึกกิจกรรมวันนี้'}
            </button>
          </div>
        </form>

        {selectedPreset && (
          <p className="text-[11px] text-zinc-500">
            * ระบบคำนวณค่าเริ่มต้นจาก MET {selectedPreset.met} × น้ำหนักตัว{' '}
            {bodyWeightKg ? `${bodyWeightKg} kg` : '65 kg'} — สามารถแก้ตัวเลข kcal ตามหน้าจอนาฬิกาได้เลย
          </p>
        )}

        {/* Logged extra activities list */}
        <div className="border-t border-zinc-100 pt-3">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-700">
              กิจกรรมที่บันทึกไว้ ({selectedActivityDate === todayDate ? 'วันนี้' : selectedActivityDate})
            </span>
            <span className="tabular-nums font-semibold text-[#5B6E52]">
              รวมเผาผลาญเพิ่มเติม {displayedExtraBurn.toLocaleString()} kcal
            </span>
          </div>

          {loadingActivities ? (
            <p className="py-3 text-center text-xs text-zinc-400">กำลังโหลดรายการ...</p>
          ) : displayedExtraActivities.length === 0 ? (
            <p className="rounded-lg border border-dashed border-zinc-200 py-4 text-center text-xs text-zinc-400">
              ยังไม่มีกิจกรรมเพิ่มเติมที่บันทึกไว้ในวันนี้
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {displayedExtraActivities.map((act) => (
                <li key={act.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-zinc-900">
                        {act.activity_name}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          act.source === 'smartwatch'
                            ? 'bg-teal-50 text-teal-800'
                            : 'bg-zinc-100 text-zinc-600'
                        }`}
                      >
                        {act.source === 'smartwatch' ? 'Smartwatch' : 'กรอกเอง'}
                      </span>
                    </div>
                    {act.duration_min && (
                      <p className="mt-0.5 text-[11px] text-zinc-500">
                        ระยะเวลา {act.duration_min} นาที
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-xs font-semibold tabular-nums text-[#5B6E52]">
                      -{act.calories_burned.toLocaleString()} kcal
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteExtraActivity(act.id)}
                      className="rounded px-2 py-0.5 text-[11px] text-red-600 transition hover:bg-red-50"
                    >
                      ลบ
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Header + Flexible Multi-Equipment Selector */}
      <section className="card-surface space-y-5 p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <Mascot
              pose="workout"
              framed
              className="hidden h-16 w-16 rounded-2xl sm:flex"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#646E5D]">
                  โปรแกรมออกกำลังกาย
                </p>
                <InfoReferenceButton topic="workout" label="ดูแหล่งอ้างอิงท่าฝึกและแคลอรี MET" />
              </div>
              <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-[#2F362B]">
                {activeMode.name}
              </h1>
              <p className="mt-1 text-xs tabular-nums text-[#646E5D]">
                {activeMode.goal_type.toUpperCase()} · {activeMode.workout_days_per_week} วัน/สัปดาห์ ·{' '}
                {activeMode.session_duration_min} นาที · เผาผลาญรวมประมาณ{' '}
                <strong className="text-[#5B6E52]">~{weeklyBurn.toLocaleString()} kcal/สัปดาห์</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={generating}
            onClick={handleGeneratePlan}
            className="btn-primary shrink-0 text-xs"
          >
            {generating ? 'กำลังสร้างโปรแกรม...' : 'สร้างโปรแกรมจากอุปกรณ์ที่เลือก'}
          </button>
        </div>

        {/* Multi-Equipment Toggle Chips */}
        <div className="border-t border-zinc-100 pt-4">
          <p className="text-xs font-medium text-zinc-700">
            อุปกรณ์ที่มี / สถานที่ที่ฝึก (เลือกได้หลายข้อ เช่น ฟิตเนส + บ้าน + ลู่วิ่ง)
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {EQUIPMENT_OPTIONS.map((opt) => {
              const active = selectedEquipment.includes(opt.value);
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleEquipment(opt.value)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-[#5B6E52] bg-[#5B6E52] text-white'
                      : 'border-[#E3D9C9] bg-[#F1EADD] text-[#2F362B] hover:border-[#8EA37E] hover:text-[#5B6E52]'
                  }`}
                >
                  {opt.short}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {notice && (
        <div
          key={notice}
          className="animate-notice-in rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          key={error}
          className="animate-notice-in rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      {/* Per-Set Workout Logger & Progressive Overload Hints */}
      <WorkoutSetLoggerPanel
        todayDate={todayDate}
        suggestedExercises={
          (todayWorkout?.exercises ?? workouts.flatMap((w) => w.exercises ?? [])).map(
            (e) => e.exercise_name,
          )
        }
      />

      {workouts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
          ยังไม่มีตารางฝึกในโหมดนี้ เลือกอุปกรณ์ด้านบนแล้วกดปุ่ม &ldquo;สร้างโปรแกรมจากอุปกรณ์ที่เลือก&rdquo;
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {workouts.map((wt) => {
            const dayKcal = estimateWorkoutCalories(wt.exercises ?? [], bodyWeightKg);
            return (
              <article key={wt.id} className="card-surface animate-card-in p-5 transition-all duration-300">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-[11px] font-medium text-teal-800">
                        วัน{DAY_NAMES[wt.day_of_week] ?? wt.day_of_week}
                      </p>
                      {wt.day_of_week === todayDayOfWeek && (
                        <span className="rounded-full bg-[#5B6E52] px-2 py-0.5 text-[10px] font-semibold text-white">
                          วันนี้
                        </span>
                      )}
                      <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-zinc-700">
                        เผาผลาญ ~{dayKcal} kcal
                      </span>
                    </div>
                    <h2 className="mt-0.5 text-base font-semibold text-zinc-950">{wt.split_name}</h2>
                  </div>
                  <select
                    aria-label="เลื่อนวันซ้อม"
                    value={wt.day_of_week}
                    onChange={(e) => handleReschedule(wt.id, Number(e.target.value))}
                    className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-700"
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                      <option key={d} value={d}>
                        ย้ายไปวัน{DAY_NAMES[d]}
                      </option>
                    ))}
                  </select>
                </div>

                <ul className="mt-3 divide-y divide-zinc-100">
                  {(wt.exercises ?? []).map((ex) => {
                    const insight = getExerciseInsight(ex.exercise_name, bodyWeightKg);
                    const exKcal = estimateExerciseCalories(
                      ex.exercise_name,
                      ex.sets,
                      ex.reps,
                      ex.rest_sec,
                      bodyWeightKg,
                    );
                    return (
                      <AnimatedListItem key={ex.id} isRemoving={isExRemoving(ex.id)}>
                        <div className="flex items-start justify-between gap-3 py-3">
                          <button
                            type="button"
                            onClick={() => setDetailEx(ex)}
                            className="flex flex-1 items-start gap-3 text-left transition hover:opacity-85"
                          >
                            <div className="shrink-0 rounded-lg border border-zinc-200 bg-zinc-50 p-1">
                              <MuscleDiagram muscles={insight.muscles} compact />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-zinc-900">{ex.exercise_name}</p>
                              <p className="mt-0.5 text-xs tabular-nums text-zinc-500">
                                {ex.sets} เซต × {ex.reps} · พัก {ex.rest_sec}วิ ·{' '}
                                <span className="font-medium text-zinc-700">~{exKcal} kcal</span>
                              </p>
                              <p className="mt-1 text-xs font-medium text-teal-800">
                                น้ำหนักแนะนำ: {insight.weight_range}
                              </p>
                              <p className="mt-0.5 text-[11px] text-zinc-400">
                                กล้ามเนื้อ: {insight.muscles.map((m) => MUSCLE_LABELS_TH[m]).join(', ')}
                              </p>
                            </div>
                          </button>

                          <div className="flex shrink-0 flex-col gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingEx(ex)}
                              className="rounded-md border border-zinc-200 px-2 py-1 text-[11px] text-zinc-600 transition hover:bg-zinc-50 active:scale-95"
                            >
                              สลับ/แก้
                            </button>
                            <button
                              type="button"
                              disabled={isExRemoving(ex.id)}
                              onClick={() => handleDeleteExercise(ex.id)}
                              className="rounded-md px-2 py-1 text-[11px] text-red-600 transition hover:bg-red-50 active:scale-95 disabled:opacity-50"
                            >
                              ลบ
                            </button>
                          </div>
                        </div>
                      </AnimatedListItem>
                    );
                  })}
                </ul>

                <button
                  type="button"
                  onClick={() => setAddingForTemplate(wt.id)}
                  className="mt-3 w-full rounded-lg border border-dashed border-zinc-300 py-2 text-xs font-medium text-zinc-600 transition hover:border-zinc-500 hover:text-zinc-900"
                >
                  + เลือกเพิ่มท่าฝึกจากคลังท่า
                </button>
              </article>
            );
          })}
        </div>
      )}

      {/* Muscle Anatomy Detail Modal */}
      {detailEx && (() => {
        const insight = getExerciseInsight(detailEx.exercise_name, bodyWeightKg);
        const exKcal = estimateExerciseCalories(
          detailEx.exercise_name,
          detailEx.sets,
          detailEx.reps,
          detailEx.rest_sec,
          bodyWeightKg,
        );
        return (
          <div
            className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]"
            onClick={() => setDetailEx(null)}
          >
            <div
              className="animate-modal-in w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-zinc-950">{detailEx.exercise_name}</h3>
                  <p className="mt-0.5 text-xs tabular-nums text-zinc-500">
                    {detailEx.sets} เซต × {detailEx.reps} · พัก {detailEx.rest_sec} วินาที
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailEx(null)}
                  className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100"
                  aria-label="ปิด"
                >
                  ✕
                </button>
              </div>

              <div className="my-5 flex justify-center rounded-lg border border-zinc-200 bg-zinc-50 py-5">
                <MuscleDiagram muscles={insight.muscles} />
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-between rounded-lg border border-zinc-200 px-3.5 py-2.5">
                  <span className="text-zinc-600">พลังงานที่เผาผลาญ (ประมาณ)</span>
                  <span className="font-semibold tabular-nums text-zinc-950">~{exKcal} kcal</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-zinc-200 px-3.5 py-2.5">
                  <span className="text-zinc-600">ช่วงน้ำหนักแนะนำ</span>
                  <span className="font-semibold text-teal-800">{insight.weight_range}</span>
                </div>
                <div className="rounded-lg border border-zinc-200 px-3.5 py-2.5">
                  <p className="text-xs text-zinc-500">กล้ามเนื้อหลักที่ใช้งาน</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {insight.muscles.map((m) => (
                      <span
                        key={m}
                        className="rounded-md bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-900"
                      >
                        {MUSCLE_LABELS_TH[m]}
                      </span>
                    ))}
                  </div>
                </div>
                <p className="pt-1 text-[11px] leading-relaxed text-zinc-400">
                  * ค่าการเผาผลาญคำนวณจากสูตร MET × น้ำหนักตัว × ระยะเวลาฝึกโดยประมาณ
                </p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Searchable Exercise Picker Modal — Add */}
      {addingForTemplate && (
        <ExercisePickerModal
          title="เลือกเพิ่มท่าออกกำลังกาย"
          submitLabel="เพิ่มท่านี้"
          bodyWeightKg={bodyWeightKg}
          selectedEquipment={selectedEquipment}
          onCancel={() => setAddingForTemplate(null)}
          onSubmit={async (payload) => {
            const res = await webApi.addExercise(addingForTemplate, payload);
            setWorkouts((prev) =>
              prev.map((wt) =>
                wt.id === addingForTemplate
                  ? { ...wt, exercises: [...(wt.exercises ?? []), res.exercise] }
                  : wt,
              ),
            );
            setAddingForTemplate(null);
            setNotice(`เพิ่มท่า "${payload.exercise_name}" แล้ว`);
          }}
        />
      )}

      {/* Searchable Exercise Picker Modal — Swap/Edit */}
      {editingEx && (
        <ExercisePickerModal
          title="สลับ / แก้ไขท่าออกกำลังกาย"
          submitLabel="บันทึกการเปลี่ยนแปลง"
          bodyWeightKg={bodyWeightKg}
          selectedEquipment={selectedEquipment}
          initial={editingEx}
          onCancel={() => setEditingEx(null)}
          onSubmit={async (payload) => {
            const res = await webApi.updateExercise(editingEx.id, payload);
            setWorkouts((prev) =>
              prev.map((wt) => ({
                ...wt,
                exercises: (wt.exercises ?? []).map((ex) =>
                  ex.id === editingEx.id ? res.exercise : ex,
                ),
              })),
            );
            setEditingEx(null);
            setNotice(`อัปเดตท่า "${payload.exercise_name}" แล้ว`);
          }}
        />
      )}
    </div>
  );
}
