'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  type OverloadSuggestion,
  type WorkoutSetLog,
  webApi,
} from '@/lib/api';

interface WorkoutSetLoggerPanelProps {
  todayDate: string;
  suggestedExercises: string[];
}

export function WorkoutSetLoggerPanel({
  todayDate,
  suggestedExercises,
}: WorkoutSetLoggerPanelProps) {
  const [sets, setSets] = useState<WorkoutSetLog[]>([]);
  const [exerciseName, setExerciseName] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [reps, setReps] = useState('10');
  const [rpe, setRpe] = useState('');
  const [suggestion, setSuggestion] = useState<OverloadSuggestion | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!exerciseName && suggestedExercises.length > 0) {
      setExerciseName(suggestedExercises[0]!);
    }
  }, [exerciseName, suggestedExercises]);

  const loadSets = useCallback(async () => {
    if (!todayDate) return;
    try {
      const res = await webApi.listWorkoutSets(todayDate);
      setSets(res.sets);
    } catch {
      // ignore initial unauthenticated load
    }
  }, [todayDate]);

  useEffect(() => {
    void loadSets();
  }, [loadSets]);

  useEffect(() => {
    const name = exerciseName.trim();
    if (!name || !todayDate) {
      setSuggestion(null);
      return;
    }
    const timer = setTimeout(() => {
      webApi
        .getOverloadSuggestion(name, todayDate)
        .then((res) => setSuggestion(res.suggestion))
        .catch(() => setSuggestion(null));
    }, 250);
    return () => clearTimeout(timer);
  }, [exerciseName, todayDate]);

  async function handleAddSet(e: React.FormEvent) {
    e.preventDefault();
    if (!todayDate || !exerciseName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await webApi.addWorkoutSet(todayDate, {
        exercise_name: exerciseName.trim(),
        weight_kg: Number(weightKg || 0),
        reps: Math.max(1, Number(reps || 1)),
        rpe: rpe ? Number(rpe) : null,
      });
      setSets((prev) => [...prev, res.set]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกเซตไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSet(id: string) {
    try {
      await webApi.deleteWorkoutSet(id);
      setSets((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบเซตไม่สำเร็จ');
    }
  }

  const grouped = useMemo(() => {
    const map = new Map<string, WorkoutSetLog[]>();
    for (const s of sets) {
      const list = map.get(s.exercise_name) ?? [];
      list.push(s);
      map.set(s.exercise_name, list);
    }
    return Array.from(map.entries());
  }, [sets]);

  return (
    <section className="card-surface space-y-4 p-6">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wider text-[#5C6B64]">
          บันทึกการฝึกรายเซต &amp; Progressive Overload
        </p>
        <h2 className="mt-0.5 text-base font-semibold text-[#18221E]">
          จดน้ำหนักและจำนวนครั้งที่ยกได้จริงวันนี้
        </h2>
      </div>

      {/* Overload Suggestion Banner */}
      {suggestion && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#B5CCC0] bg-[#EEF2EF] px-4 py-3 text-xs text-[#2D5A47]">
          <span>{suggestion.reason}</span>
          {suggestion.suggested_weight_kg !== null && suggestion.suggested_reps !== null && (
            <button
              type="button"
              onClick={() => {
                setWeightKg(String(suggestion.suggested_weight_kg));
                setReps(String(suggestion.suggested_reps));
              }}
              className="rounded-full bg-[#2D5A47] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#234738]"
            >
              ใส่ค่าแนะนำ
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleAddSet} className="grid gap-2.5 sm:grid-cols-6 sm:items-end">
        <label className="text-xs font-medium text-[#5C6B64] sm:col-span-2">
          ท่าฝึก
          <input
            type="text"
            list="today-exercises-list"
            value={exerciseName}
            onChange={(e) => setExerciseName(e.target.value)}
            placeholder="เช่น Barbell Bench Press"
            className="input-field mt-1 py-2 text-xs"
            required
          />
          <datalist id="today-exercises-list">
            {suggestedExercises.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>
        <label className="text-xs font-medium text-[#5C6B64]">
          น้ำหนัก (กก.)
          <input
            type="number"
            step="0.5"
            min={0}
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            placeholder="0"
            className="input-field mt-1 py-2 text-xs"
          />
        </label>
        <label className="text-xs font-medium text-[#5C6B64]">
          ครั้ง (Reps)
          <input
            type="number"
            min={1}
            value={reps}
            onChange={(e) => setReps(e.target.value)}
            className="input-field mt-1 py-2 text-xs"
            required
          />
        </label>
        <label className="text-xs font-medium text-[#5C6B64]">
          RPE (1–10)
          <input
            type="number"
            step="0.5"
            min={1}
            max={10}
            value={rpe}
            onChange={(e) => setRpe(e.target.value)}
            placeholder="ไม่บังคับ"
            className="input-field mt-1 py-2 text-xs"
          />
        </label>
        <button type="submit" disabled={saving} className="btn-primary py-2 text-xs">
          {saving ? 'บันทึก...' : '+ เพิ่มเซต'}
        </button>
      </form>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      {grouped.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[#DFE6E1] bg-[#F6F8F6]/60 py-5 text-center text-xs text-[#5C6B64]">
          ยังไม่มีการบันทึกเซตวันนี้ — บันทึกไว้วันนี้ เพื่อให้ระบบแนะนำน้ำหนักที่ควรเพิ่มในรอบหน้าได้อัตโนมัติ
        </p>
      ) : (
        <div className="space-y-3">
          {grouped.map(([name, exSets]) => (
            <div key={name} className="rounded-2xl border border-[#DFE6E1] bg-[#F6F8F6]/60 p-3.5">
              <p className="text-xs font-semibold text-[#18221E]">{name}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {exSets.map((s) => (
                  <span
                    key={s.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#DFE6E1] bg-white px-3 py-1 text-[11px] tabular-nums text-[#18221E]"
                  >
                    <strong className="text-[#2D5A47]">#{s.set_number}</strong>
                    {s.weight_kg} kg × {s.reps}
                    {s.rpe !== null ? <span className="text-[#5C6B64]">(RPE {s.rpe})</span> : null}
                    <button
                      type="button"
                      onClick={() => handleDeleteSet(s.id)}
                      className="ml-0.5 text-[#7A8A82] hover:text-red-600"
                      aria-label={`ลบเซต ${s.set_number}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
