'use client';

import type { MealTemplate } from '@healthy/shared-types';
import { useEffect, useState } from 'react';
import { type FoodSearchItem, webApi } from '@/lib/api';

const SOURCE_BADGE: Record<FoodSearchItem['source'], { label: string; cls: string }> = {
  thai_ref: { label: 'อ้างอิงไทย', cls: 'bg-emerald-50 text-emerald-800' },
  usda: { label: 'USDA', cls: 'bg-sky-50 text-sky-800' },
  openfoodfacts: { label: 'Open Food Facts', cls: 'bg-amber-50 text-amber-800' },
  custom: { label: 'กำหนดเอง', cls: 'bg-zinc-100 text-zinc-700' },
};

const SOURCE_TABS: Array<{ value: 'all' | 'local' | 'usda' | 'openfoodfacts'; label: string }> = [
  { value: 'all', label: 'ทั้งหมด (Hybrid)' },
  { value: 'local', label: 'อาหารไทย & พื้นฐาน' },
  { value: 'usda', label: 'USDA' },
  { value: 'openfoodfacts', label: 'Open Food Facts' },
];

interface FoodPickerModalProps {
  meal: MealTemplate;
  onCancel: () => void;
  onSave: (patch: {
    meal_name: string;
    target_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }) => Promise<void>;
}

export function FoodPickerModal({ meal, onCancel, onSave }: FoodPickerModalProps) {
  const [mode, setMode] = useState<'search' | 'manual'>('search');
  const [source, setSource] = useState<'all' | 'local' | 'usda' | 'openfoodfacts'>('all');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FoodSearchItem[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const [selected, setSelected] = useState<FoodSearchItem | null>(null);
  const [portionUnit, setPortionUnit] = useState<'serving' | 'gram'>('serving');
  const [portionQty, setPortionQty] = useState('1');

  // Manual fallback state
  const [manualName, setManualName] = useState(meal.meal_name);
  const [manualKcal, setManualKcal] = useState(String(meal.target_kcal));
  const [manualP, setManualP] = useState(String(meal.protein_g));
  const [manualC, setManualC] = useState(String(meal.carbs_g));
  const [manualF, setManualF] = useState(String(meal.fat_g));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (mode !== 'search') return;
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      webApi
        .searchFoods(query, source, 24)
        .then((res) => {
          if (cancelled) return;
          setResults(res.foods);
          setWarnings(res.warnings ?? []);
        })
        .catch(() => {
          if (!cancelled) {
            setResults([]);
            setWarnings(['ไม่สามารถค้นหาข้อมูลอาหารได้ชั่วคราว']);
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mode, query, source]);

  function handleSelectFood(item: FoodSearchItem) {
    setSelected(item);
    setPortionUnit('serving');
    setPortionQty('1');
  }

  const grams = selected
    ? Math.max(
        1,
        portionUnit === 'gram'
          ? Number(portionQty || 0)
          : Number(portionQty || 1) * selected.serving_grams,
      )
    : 0;

  const computed = selected
    ? {
        kcal: Math.round((selected.kcal_per_100g * grams) / 100),
        p: Math.round((selected.protein_per_100g * grams) / 100),
        c: Math.round((selected.carbs_per_100g * grams) / 100),
        f: Math.round((selected.fat_per_100g * grams) / 100),
      }
    : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (mode === 'search' && selected && computed) {
        const portionText =
          portionUnit === 'gram'
            ? `${Math.round(grams)}g`
            : `${portionQty} × ${selected.serving_label}`;
        await onSave({
          meal_name: `${selected.name} (${portionText})`,
          target_kcal: computed.kcal,
          protein_g: computed.p,
          carbs_g: computed.c,
          fat_g: computed.f,
        });
      } else {
        await onSave({
          meal_name: manualName.trim() || meal.meal_name,
          target_kcal: Math.max(0, Number(manualKcal) || 0),
          protein_g: Math.max(0, Number(manualP) || 0),
          carbs_g: Math.max(0, Number(manualC) || 0),
          fat_g: Math.max(0, Number(manualF) || 0),
        });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="animate-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <div>
            <h3 className="text-base font-semibold text-zinc-950">
              สลับเมนูมื้อที่ {meal.meal_order} (Hybrid Food Search)
            </h3>
            <p className="text-[11px] text-zinc-500">
              ค้นหาจากฐานข้อมูลอาหารไทย · USDA FoodData Central · Open Food Facts
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100"
            aria-label="ปิด"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Mode Toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('search')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                mode === 'search'
                  ? 'bg-zinc-900 text-white'
                  : 'border border-zinc-200 text-zinc-600 hover:bg-zinc-50'
              }`}
            >
              ค้นหาจากฐานข้อมูลอาหาร
            </button>
            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                mode === 'manual'
                  ? 'bg-zinc-900 text-white'
                  : 'border border-zinc-200 text-zinc-600 hover:bg-zinc-50'
              }`}
            >
              กรอกเอง
            </button>
          </div>

          {mode === 'search' ? (
            <>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาชื่ออาหาร เช่น อกไก่, กะเพรา, chicken breast, salmon, oats..."
                className="input-field text-xs"
              />

              <div className="flex flex-wrap gap-1.5">
                {SOURCE_TABS.map((tab) => (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => setSource(tab.value)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                      source === tab.value
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {warnings.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                  {warnings.join(' · ')}
                </div>
              )}

              <div className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {loading ? (
                  <p className="col-span-full rounded-lg border border-zinc-200 bg-zinc-50 p-4 text-center text-xs text-zinc-500">
                    กำลังค้นหา...
                  </p>
                ) : results.length === 0 ? (
                  <p className="col-span-full rounded-lg border border-dashed border-zinc-300 p-4 text-center text-xs text-zinc-500">
                    ไม่พบอาหารที่ค้นหา ลองพิมพ์คำค้นเป็นภาษาไทย/อังกฤษ หรือสลับเป็น &ldquo;กรอกเอง&rdquo;
                  </p>
                ) : (
                  results.map((item) => {
                    const badge = SOURCE_BADGE[item.source];
                    const active = selected?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectFood(item)}
                        className={`rounded-lg border p-3 text-left transition ${
                          active
                            ? 'border-teal-700 bg-teal-50 ring-1 ring-teal-700'
                            : 'border-zinc-200 bg-white hover:border-zinc-400'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="line-clamp-2 text-xs font-semibold text-zinc-900">
                            {item.name}
                          </p>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] tabular-nums text-zinc-500">
                          {item.kcal_per_100g} kcal/100g · P{item.protein_per_100g} C
                          {item.carbs_per_100g} F{item.fat_per_100g}
                        </p>
                        <p className="mt-0.5 text-[10px] text-zinc-400">
                          หน่วยแนะนำ: {item.serving_label} ({item.serving_grams}g)
                        </p>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Portion Adjuster */}
              {selected && computed && (
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-zinc-950">{selected.name}</p>
                    <span className="rounded-md bg-teal-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-teal-900">
                      {computed.kcal} kcal
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <label className="text-[11px] text-zinc-600">
                      ปริมาณ
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        value={portionQty}
                        onChange={(e) => setPortionQty(e.target.value)}
                        className="input-field mt-0.5 py-1.5 text-xs"
                      />
                    </label>
                    <label className="text-[11px] text-zinc-600 sm:col-span-2">
                      หน่วย
                      <select
                        value={portionUnit}
                        onChange={(e) => {
                          const next = e.target.value as 'serving' | 'gram';
                          setPortionUnit(next);
                          setPortionQty(next === 'gram' ? String(selected.serving_grams) : '1');
                        }}
                        className="input-field mt-0.5 py-1.5 text-xs"
                      >
                        <option value="serving">
                          {selected.serving_label} ({selected.serving_grams}g)
                        </option>
                        <option value="gram">กรัม (g)</option>
                      </select>
                    </label>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-3 text-xs tabular-nums text-zinc-700">
                    <span>
                      น้ำหนักรวม: <strong>{Math.round(grams)}g</strong>
                    </span>
                    <span>
                      P: <strong>{computed.p}g</strong>
                    </span>
                    <span>
                      C: <strong>{computed.c}g</strong>
                    </span>
                    <span>
                      F: <strong>{computed.f}g</strong>
                    </span>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <input
                required
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                placeholder="ชื่อเมนูอาหาร"
                className="input-field"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={manualKcal}
                  onChange={(e) => setManualKcal(e.target.value)}
                  placeholder="kcal"
                  className="input-field"
                />
                <input
                  type="number"
                  value={manualP}
                  onChange={(e) => setManualP(e.target.value)}
                  placeholder="Protein (g)"
                  className="input-field"
                />
                <input
                  type="number"
                  value={manualC}
                  onChange={(e) => setManualC(e.target.value)}
                  placeholder="Carbs (g)"
                  className="input-field"
                />
                <input
                  type="number"
                  value={manualF}
                  onChange={(e) => setManualF(e.target.value)}
                  placeholder="Fat (g)"
                  className="input-field"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-zinc-200 px-5 py-3.5">
          <button type="button" onClick={onCancel} className="btn-secondary text-xs">
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={saving || (mode === 'search' && !selected)}
            className="btn-primary text-xs"
          >
            {saving ? 'กำลังบันทึก...' : 'บันทึกเมนูนี้'}
          </button>
        </div>
      </form>
    </div>
  );
}
