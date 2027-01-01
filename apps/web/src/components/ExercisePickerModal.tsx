'use client';

import type { EquipmentLevel } from '@healthy/shared-types';
import { useEffect, useMemo, useState } from 'react';
import { MuscleDiagram } from '@/components/MuscleDiagram';
import { webApi } from '@/lib/api';
import {
  EXERCISE_CATEGORIES,
  EXERCISE_LIBRARY,
  type ExerciseCategory,
  type ExerciseLibraryItem,
  estimateExerciseCalories,
  getExerciseInsight,
} from '@/lib/exerciseMeta';
import { EQUIPMENT_LABEL_MAP } from '@/lib/options';

interface ExercisePickerModalProps {
  title: string;
  submitLabel: string;
  bodyWeightKg: number | null;
  selectedEquipment: EquipmentLevel[];
  initial?: {
    exercise_name: string;
    sets: number;
    reps: string;
    rest_sec: number;
  };
  onCancel: () => void;
  onSubmit: (payload: {
    exercise_name: string;
    sets: number;
    reps: string;
    rest_sec: number;
  }) => Promise<void>;
}

export function ExercisePickerModal({
  title,
  submitLabel,
  bodyWeightKg,
  selectedEquipment,
  initial,
  onCancel,
  onSubmit,
}: ExercisePickerModalProps) {
  const [category, setCategory] = useState<ExerciseCategory | 'all'>('all');
  const [filterByEquip, setFilterByEquip] = useState(selectedEquipment.length > 0);
  const [search, setSearch] = useState('');
  const [sourceTab, setSourceTab] = useState<'local' | 'wger' | 'custom'>('local');
  const [wgerItems, setWgerItems] = useState<
    Array<{ id: number; name: string; category: string; muscles: string[]; equipment: string[] }>
  >([]);
  const [wgerLoading, setWgerLoading] = useState(false);
  const [wgerNote, setWgerNote] = useState<string | null>(null);

  const [name, setName] = useState(initial?.exercise_name ?? '');
  const [sets, setSets] = useState(String(initial?.sets ?? 3));
  const [reps, setReps] = useState(initial?.reps ?? '10–12');
  const [restSec, setRestSec] = useState(String(initial?.rest_sec ?? 60));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (sourceTab !== 'wger') return;
    let cancelled = false;
    setWgerLoading(true);
    setWgerNote(null);
    const timer = setTimeout(() => {
      webApi
        .searchExternalExercises(search, 30)
        .then((res) => {
          if (cancelled) return;
          setWgerItems(res.exercises);
          if (res.source === 'unavailable') {
            setWgerNote(res.message ?? 'ไม่สามารถดึงข้อมูลจาก wger.de ได้ชั่วคราว');
          }
        })
        .catch(() => {
          if (!cancelled) {
            setWgerItems([]);
            setWgerNote('ไม่สามารถเชื่อมต่อคลังท่าภายนอก wger.de ได้');
          }
        })
        .finally(() => {
          if (!cancelled) setWgerLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sourceTab, search]);

  const filteredExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EXERCISE_LIBRARY.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (
        filterByEquip &&
        selectedEquipment.length > 0 &&
        !item.equipment.some((eq) => selectedEquipment.includes(eq))
      ) {
        return false;
      }
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [category, filterByEquip, selectedEquipment, search]);

  function handleSelectItem(item: ExerciseLibraryItem) {
    setName(item.name);
    setSets(String(item.defaultSets));
    setReps(item.defaultReps);
    setRestSec(String(item.defaultRestSec));
  }

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSubmit({
        exercise_name: name.trim(),
        sets: Math.max(1, Number(sets) || 3),
        reps: reps.trim() || '10–12',
        rest_sec: Math.max(0, Number(restSec) || 0),
      });
    } finally {
      setSaving(false);
    }
  }

  const previewInsight = name ? getExerciseInsight(name, bodyWeightKg) : null;
  const previewKcal = name
    ? estimateExerciseCalories(name, Number(sets) || 3, reps || '10–12', Number(restSec) || 60, bodyWeightKg)
    : 0;

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <form
        onSubmit={handleConfirm}
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <h3 className="text-base font-semibold text-zinc-950">{title}</h3>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100"
            aria-label="ปิด"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Selected Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSourceTab('local')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  sourceTab === 'local'
                    ? 'bg-zinc-900 text-white'
                    : 'border border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                คลังแนะนำ ({EXERCISE_LIBRARY.length})
              </button>
              <button
                type="button"
                onClick={() => setSourceTab('wger')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  sourceTab === 'wger'
                    ? 'bg-zinc-900 text-white'
                    : 'border border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                คลังภายนอก (wger.de)
              </button>
              <button
                type="button"
                onClick={() => setSourceTab('custom')}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  sourceTab === 'custom'
                    ? 'bg-zinc-900 text-white'
                    : 'border border-zinc-200 text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                พิมพ์ชื่อท่าเอง
              </button>
            </div>

            {sourceTab === 'local' && selectedEquipment.length > 0 && (
              <label className="flex items-center gap-1.5 text-xs text-zinc-600">
                <input
                  type="checkbox"
                  checked={filterByEquip}
                  onChange={(e) => setFilterByEquip(e.target.checked)}
                  className="h-3.5 w-3.5 accent-teal-700"
                />
                แสดงเฉพาะอุปกรณ์ที่เลือก
              </label>
            )}
          </div>

          {sourceTab === 'local' ? (
            <>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อท่า เช่น Squat, Press, Row, Walk..."
                className="input-field text-xs"
              />

              {/* Category Chips */}
              <div className="flex flex-wrap gap-1.5">
                {EXERCISE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setCategory(cat.value)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                      category === cat.value
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Exercise List */}
              <div className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {filteredExercises.length === 0 ? (
                  <p className="col-span-full rounded-lg border border-dashed border-zinc-300 p-4 text-center text-xs text-zinc-500">
                    ไม่พบท่าที่ตรงเงื่อนไข ลองปิดตัวกรองอุปกรณ์หรือสลับเป็นพิมพ์ชื่อท่าเอง
                  </p>
                ) : (
                  filteredExercises.map((item) => {
                    const selected = name === item.name;
                    const itemKcal = estimateExerciseCalories(
                      item.name,
                      item.defaultSets,
                      item.defaultReps,
                      item.defaultRestSec,
                      bodyWeightKg,
                    );
                    return (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => handleSelectItem(item)}
                        className={`rounded-lg border p-3 text-left transition ${
                          selected
                            ? 'border-teal-700 bg-teal-50 ring-1 ring-teal-700'
                            : 'border-zinc-200 bg-white hover:border-zinc-400'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-zinc-900">{item.name}</span>
                          <span className="shrink-0 tabular-nums text-[11px] font-medium text-teal-800">
                            ~{itemKcal} kcal
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-zinc-500">
                          {item.defaultSets} × {item.defaultReps} ·{' '}
                          {item.equipment
                            .slice(0, 2)
                            .map((eq) => EQUIPMENT_LABEL_MAP[eq])
                            .join(', ')}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          ) : sourceTab === 'wger' ? (
            <>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาในฐานข้อมูลเปิด wger.de เช่น Bench, Curl, Squat..."
                className="input-field text-xs"
              />
              {wgerLoading ? (
                <p className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-center text-xs text-zinc-500">
                  กำลังค้นหาจาก wger.de...
                </p>
              ) : wgerNote ? (
                <p className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-center text-xs text-zinc-600">
                  {wgerNote}
                </p>
              ) : (
                <div className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                  {wgerItems.length === 0 ? (
                    <p className="col-span-full rounded-lg border border-dashed border-zinc-300 p-4 text-center text-xs text-zinc-500">
                      ไม่พบท่าที่ค้นหาใน wger.de
                    </p>
                  ) : (
                    wgerItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setName(item.name);
                          setSets('3');
                          setReps('10–12');
                          setRestSec('60');
                        }}
                        className={`rounded-lg border p-3 text-left transition ${
                          name === item.name
                            ? 'border-teal-700 bg-teal-50 ring-1 ring-teal-700'
                            : 'border-zinc-200 bg-white hover:border-zinc-400'
                        }`}
                      >
                        <p className="text-xs font-semibold text-zinc-900">{item.name}</p>
                        <p className="mt-1 text-[11px] text-zinc-500">
                          {item.category}
                          {item.muscles.length > 0 ? ` · ${item.muscles.slice(0, 2).join(', ')}` : ''}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              )}
              <p className="text-[10px] text-zinc-400">
                แหล่งข้อมูล: wger Open Exercise Database (wger.de) · แคช 12 ชั่วโมง
              </p>
            </>
          ) : (
            <label className="block text-xs font-medium text-zinc-700">
              ชื่อท่าออกกำลังกาย
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="เช่น Bulgarian Split Squat"
                className="input-field mt-1"
              />
            </label>
          )}

          {/* Selected Exercise Configuration & Preview */}
          {name && previewInsight && (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="shrink-0 rounded-lg border border-zinc-200 bg-white p-2">
                  <MuscleDiagram muscles={previewInsight.muscles} compact />
                </div>
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-zinc-950">{name}</p>
                    <span className="rounded-md bg-teal-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-teal-900">
                      เผาผลาญ ~{previewKcal} kcal
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600">
                    น้ำหนักแนะนำ: <strong className="text-teal-800">{previewInsight.weight_range}</strong>
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <label className="text-[11px] text-zinc-500">
                      เซต
                      <input
                        type="number"
                        min={1}
                        value={sets}
                        onChange={(e) => setSets(e.target.value)}
                        className="input-field mt-0.5 py-1.5 text-xs"
                      />
                    </label>
                    <label className="text-[11px] text-zinc-500">
                      ครั้ง/เวลา
                      <input
                        value={reps}
                        onChange={(e) => setReps(e.target.value)}
                        className="input-field mt-0.5 py-1.5 text-xs"
                      />
                    </label>
                    <label className="text-[11px] text-zinc-500">
                      พัก (วิ)
                      <input
                        type="number"
                        min={0}
                        value={restSec}
                        onChange={(e) => setRestSec(e.target.value)}
                        className="input-field mt-0.5 py-1.5 text-xs"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-zinc-200 px-5 py-3.5">
          <button type="button" onClick={onCancel} className="btn-secondary text-xs">
            ยกเลิก
          </button>
          <button type="submit" disabled={!name.trim() || saving} className="btn-primary text-xs">
            {saving ? 'กำลังบันทึก...' : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
