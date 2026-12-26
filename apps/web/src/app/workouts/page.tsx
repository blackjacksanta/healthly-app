'use client';

import type { PlanMode, WorkoutExercise, WorkoutTemplate } from '@healthy/shared-types';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { MuscleDiagram } from '@/components/MuscleDiagram';
import { webApi } from '@/lib/api';
import { MUSCLE_LABELS_TH, getExerciseInsight } from '@/lib/exerciseMeta';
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
  const [bodyWeightKg, setBodyWeightKg] = useState<number | null>(null);
  const [workouts, setWorkouts] = useState<WorkoutTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [addingForTemplate, setAddingForTemplate] = useState<string | null>(null);
  const [newExName, setNewExName] = useState('');
  const [newExSets, setNewExSets] = useState('3');
  const [newExReps, setNewExReps] = useState('10–12');
  const [newExRest, setNewExRest] = useState('60');

  const [editingEx, setEditingEx] = useState<WorkoutExercise | null>(null);
  const [detailEx, setDetailEx] = useState<WorkoutExercise | null>(null);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const dash = await webApi.getDashboard();
      setActiveMode(dash.active_mode);
      setBodyWeightKg(dash.profile?.current_weight_kg ?? null);
      if (dash.active_mode) {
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
      setNotice(`สร้างโปรแกรมฝึกใหม่เรียบร้อยแล้ว (${res.workouts_created} วัน/สัปดาห์)`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'สร้างโปรแกรมฝึกไม่สำเร็จ');
    } finally {
      setGenerating(false);
    }
  }

  async function handleReschedule(templateId: string, dayOfWeek: number) {
    await webApi.rescheduleWorkout(templateId, dayOfWeek);
    setNotice(`เลื่อนวันฝึกไปเป็นวัน${DAY_NAMES[dayOfWeek]}แล้ว`);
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

  return (
    <div className="space-y-6">
      <section className="card-surface flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            โปรแกรมออกกำลังกาย
          </p>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-zinc-950">
            {activeMode.name}
          </h1>
          <p className="mt-1 text-xs tabular-nums text-zinc-500">
            {activeMode.goal_type.toUpperCase()} · {activeMode.workout_days_per_week} วัน/สัปดาห์ ·{' '}
            {activeMode.session_duration_min} นาที ·{' '}
            {EQUIPMENT_LABEL_MAP[activeMode.equipment_level] ?? activeMode.equipment_level}
            {bodyWeightKg ? ` · คำนวณน้ำหนักจาก ${bodyWeightKg} kg` : ''}
          </p>
        </div>

        <button
          type="button"
          disabled={generating}
          onClick={handleGeneratePlan}
          className="btn-primary shrink-0 text-xs"
        >
          {generating ? 'กำลังสร้างโปรแกรม...' : 'สร้างโปรแกรมฝึกใหม่'}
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

      {workouts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
          ยังไม่มีตารางฝึกในโหมดนี้ กดปุ่ม &ldquo;สร้างโปรแกรมฝึกใหม่&rdquo; ด้านบนเพื่อจัดแผนตามอุปกรณ์และอาการบาดเจ็บของคุณ
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {workouts.map((wt) => (
            <article key={wt.id} className="card-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                <div>
                  <p className="text-[11px] font-medium text-teal-800">
                    วัน{DAY_NAMES[wt.day_of_week] ?? wt.day_of_week}
                  </p>
                  <h2 className="text-base font-semibold text-zinc-950">{wt.split_name}</h2>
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
                  return (
                    <li key={ex.id} className="flex items-start justify-between gap-3 py-3">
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
                            {ex.sets} เซต × {ex.reps} · พัก {ex.rest_sec}วิ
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
                          className="rounded-md border border-zinc-200 px-2 py-1 text-[11px] text-zinc-600 hover:bg-zinc-50"
                        >
                          แก้/สลับ
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteExercise(ex.id)}
                          className="rounded-md px-2 py-1 text-[11px] text-red-600 hover:bg-red-50"
                        >
                          ลบ
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <button
                type="button"
                onClick={() => setAddingForTemplate(wt.id)}
                className="mt-3 w-full rounded-lg border border-dashed border-zinc-300 py-2 text-xs font-medium text-zinc-600 transition hover:border-zinc-500 hover:text-zinc-900"
              >
                + เพิ่มท่าฝึกในวันนี้
              </button>
            </article>
          ))}
        </div>
      )}

      {/* Muscle Anatomy Detail Modal */}
      {detailEx && (() => {
        const insight = getExerciseInsight(detailEx.exercise_name, bodyWeightKg);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]"
            onClick={() => setDetailEx(null)}
          >
            <div
              className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl"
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
                  * ช่วงน้ำหนักเป็นค่าเริ่มต้นโดยประมาณจากน้ำหนักตัวของคุณ ปรับเพิ่ม/ลดให้จบเซตที่ความหนัก RPE 7–8.5 โดยยังรักษาฟอร์มที่ถูกต้อง
                </p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Add Exercise Modal */}
      {addingForTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleAddExercise}
            className="w-full max-w-sm space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl"
          >
            <h3 className="text-base font-semibold text-zinc-950">เพิ่มท่าออกกำลังกาย</h3>
            <input
              required
              value={newExName}
              onChange={(e) => setNewExName(e.target.value)}
              placeholder="ชื่อท่า เช่น Dumbbell Incline Press"
              className="input-field"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                value={newExSets}
                onChange={(e) => setNewExSets(e.target.value)}
                placeholder="เซต"
                className="input-field"
              />
              <input
                value={newExReps}
                onChange={(e) => setNewExReps(e.target.value)}
                placeholder="ครั้ง"
                className="input-field"
              />
              <input
                type="number"
                value={newExRest}
                onChange={(e) => setNewExRest(e.target.value)}
                placeholder="พัก(วิ)"
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddingForTemplate(null)}
                className="btn-secondary text-xs"
              >
                ยกเลิก
              </button>
              <button type="submit" className="btn-primary text-xs">
                เพิ่มท่า
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Exercise Modal */}
      {editingEx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveExercise}
            className="w-full max-w-sm space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl"
          >
            <h3 className="text-base font-semibold text-zinc-950">แก้ไข / สลับท่าฝึก</h3>
            <input
              required
              value={editingEx.exercise_name}
              onChange={(e) => setEditingEx({ ...editingEx, exercise_name: e.target.value })}
              className="input-field"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                value={editingEx.sets}
                onChange={(e) => setEditingEx({ ...editingEx, sets: Number(e.target.value) })}
                className="input-field"
              />
              <input
                value={editingEx.reps}
                onChange={(e) => setEditingEx({ ...editingEx, reps: e.target.value })}
                className="input-field"
              />
              <input
                type="number"
                value={editingEx.rest_sec}
                onChange={(e) => setEditingEx({ ...editingEx, rest_sec: Number(e.target.value) })}
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingEx(null)}
                className="btn-secondary text-xs"
              >
                ยกเลิก
              </button>
              <button type="submit" className="btn-primary text-xs">
                บันทึก
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
