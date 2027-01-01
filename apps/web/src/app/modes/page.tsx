'use client';

import type { EquipmentLevel, GoalType, PlanMode } from '@healthy/shared-types';
import { useEffect, useState } from 'react';
import { AnimatedCard, useAnimatedRemoval } from '@/components/AnimatedPresence';
import { webApi } from '@/lib/api';
import { EQUIPMENT_LABEL_MAP, EQUIPMENT_OPTIONS } from '@/lib/options';

const EMPTY_FORM = {
  name: '',
  goal_type: 'cut' as GoalType,
  target_calories: '',
  workout_days_per_week: '4',
  session_duration_min: '45',
  equipment_level: 'full_gym' as EquipmentLevel,
  meal_count_per_day: '3',
  is_pinned: false,
};

export default function ModesPage() {
  const [modes, setModes] = useState<PlanMode[]>([]);
  const [activeModeId, setActiveModeId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedEquipment, setSelectedEquipment] = useState<EquipmentLevel[]>(['full_gym']);
  const { isRemoving: isModeRemoving, triggerRemove: triggerModeRemove, cancelRemove: cancelModeRemove } =
    useAnimatedRemoval(260);

  async function loadModes(showSkeleton = true) {
    if (showSkeleton) setLoading(true);
    setError(null);
    try {
      const [meRes, modesRes] = await Promise.all([webApi.getMe(), webApi.listModes()]);
      setActiveModeId(meRes.user.active_mode_id);
      setModes(modesRes.modes);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'กรุณาเริ่มต้นใช้งานผ่านหน้า Onboarding ก่อนจัดการโหมด',
      );
    } finally {
      if (showSkeleton) setLoading(false);
    }
  }

  useEffect(() => {
    void loadModes();
  }, []);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setSelectedEquipment(['full_gym']);
    setShowForm(true);
  }

  function openEdit(mode: PlanMode) {
    setEditingId(mode.id);
    setForm({
      name: mode.name,
      goal_type: mode.goal_type,
      target_calories: String(mode.target_calories),
      workout_days_per_week: String(mode.workout_days_per_week),
      session_duration_min: String(mode.session_duration_min),
      equipment_level: mode.equipment_level,
      meal_count_per_day: String(mode.meal_count_per_day),
      is_pinned: mode.is_pinned,
    });
    setSelectedEquipment([mode.equipment_level]);
    setShowForm(true);
  }

  function toggleEquipment(value: EquipmentLevel) {
    setSelectedEquipment((prev) => {
      if (prev.includes(value)) {
        if (prev.length === 1) return prev;
        return prev.filter((eq) => eq !== value);
      }
      return [...prev, value];
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const targetCalories = form.target_calories ? Number(form.target_calories) : undefined;
      const primaryEquipment = selectedEquipment[0] ?? form.equipment_level;
      if (editingId) {
        const updated = await webApi.updateMode(editingId, {
          name: form.name.trim(),
          goal_type: form.goal_type,
          target_calories: targetCalories,
          workout_days_per_week: Number(form.workout_days_per_week),
          session_duration_min: Number(form.session_duration_min),
          equipment_level: primaryEquipment,
          meal_count_per_day: Number(form.meal_count_per_day),
          is_pinned: form.is_pinned,
        });
        if (selectedEquipment.length > 1) {
          await webApi.generateModePlan(editingId, selectedEquipment);
        }
        setModes((prev) => prev.map((m) => (m.id === editingId ? updated.mode : m)));
        setNotice(
          selectedEquipment.length > 1
            ? `อัปเดตโหมด "${form.name}" และคำนวณตารางซ้อมจากอุปกรณ์ ${selectedEquipment.length} ประเภทแล้ว`
            : `อัปเดตโหมด "${form.name}" เรียบร้อยแล้ว`,
        );
      } else {
        const created = await webApi.createMode({
          name: form.name.trim() || 'New Mode',
          goal_type: form.goal_type,
          target_calories: targetCalories,
          workout_days_per_week: Number(form.workout_days_per_week),
          session_duration_min: Number(form.session_duration_min),
          equipment_level: primaryEquipment,
          meal_count_per_day: Number(form.meal_count_per_day),
          is_pinned: form.is_pinned,
        });
        if (selectedEquipment.length > 1) {
          await webApi.generateModePlan(created.mode.id, selectedEquipment);
        }
        setModes((prev) => [created.mode, ...prev]);
        setNotice(
          selectedEquipment.length > 1
            ? `สร้างโหมด "${form.name}" และคำนวณตารางซ้อมจากอุปกรณ์ ${selectedEquipment.length} ประเภทแล้ว`
            : `สร้างโหมด "${form.name}" เรียบร้อยแล้ว`,
        );
      }
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกโหมดไม่สำเร็จ');
    }
  }

  async function handleDuplicate(mode: PlanMode) {
    setError(null);
    try {
      const res = await webApi.duplicateMode(mode.id, `${mode.name} (Copy)`);
      setModes((prev) => [...prev, res.mode]);
      setNotice(`คัดลอกโหมด "${mode.name}" แล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'คัดลอกโหมดไม่สำเร็จ');
    }
  }

  async function handlePin(mode: PlanMode) {
    const prevModes = modes;
    setError(null);
    setModes((prev) =>
      prev.map((m) => (m.id === mode.id ? { ...m, is_pinned: !mode.is_pinned } : m)),
    );
    try {
      const res = await webApi.pinMode(mode.id, !mode.is_pinned);
      setModes((prev) => prev.map((m) => (m.id === mode.id ? res.mode : m)));
    } catch (err) {
      setModes(prevModes);
      setError(err instanceof Error ? err.message : 'ปักหมุดโหมดไม่สำเร็จ');
    }
  }

  async function handleActivate(mode: PlanMode) {
    await webApi.activateMode(mode.id);
    setActiveModeId(mode.id);
    setNotice(`เปิดใช้งานโหมด "${mode.name}" แล้ว`);
  }

  async function handleDelete(mode: PlanMode) {
    setError(null);
    const deletePromise = webApi.deleteMode(mode.id);

    triggerModeRemove(mode.id, () => {
      setModes((prev) => prev.filter((m) => m.id !== mode.id));
    });

    try {
      await deletePromise;
      setNotice(`ลบโหมด "${mode.name}" แล้ว`);
    } catch (err) {
      cancelModeRemove(mode.id);
      setModes((prev) => (prev.some((m) => m.id === mode.id) ? prev : [...prev, mode]));
      setError(err instanceof Error ? err.message : 'ลบโหมดไม่สำเร็จ');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">จัดการโหมดแผนการ</h1>
          <p className="text-sm text-slate-600">
            สร้าง ปรับแต่ง คัดลอก (Duplicate) และปักหมุดโหมด เช่น Standard Gym, Busy Week, Travel
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="btn-primary"
        >
          + สร้างโหมดใหม่
        </button>
      </div>

      {notice && (
        <div
          key={notice}
          className="animate-notice-in rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800"
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          key={error}
          className="animate-notice-in rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700"
        >
          {error}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSave}
          className="card-surface animate-panel-in p-6"
        >
          <h2 className="text-lg font-bold text-slate-900">
            {editingId ? 'แก้ไขโหมดแผนการ' : 'สร้างโหมดแผนการใหม่'}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              ชื่อโหมด
              <input
                required
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="เช่น Busy Week"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              เป้าหมาย
              <select
                value={form.goal_type}
                onChange={(e) => setForm({ ...form, goal_type: e.target.value as GoalType })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="cut">Cut (ลดไขมัน)</option>
                <option value="maintain">Maintain (รักษาน้ำหนัก)</option>
                <option value="recomp">Recomp (สร้างกล้าม+ลดไขมัน)</option>
                <option value="bulk">Bulk (เพิ่มกล้ามเนื้อ)</option>
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              แคลอรีเป้าหมาย (เว้นว่างให้คำนวณอัตโนมัติ)
              <input
                type="number"
                min={1000}
                max={8000}
                value={form.target_calories}
                onChange={(e) => setForm({ ...form, target_calories: e.target.value })}
                placeholder="คำนวณจาก Base Profile"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <div className="sm:col-span-2">
              <p className="text-sm font-medium text-slate-700">
                อุปกรณ์ที่มี (เลือกได้หลายข้อเพื่อผสมท่าฝึกในตาราง)
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {EQUIPMENT_OPTIONS.map((opt) => {
                  const active = selectedEquipment.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleEquipment(opt.value)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'border-[#2D5A47] bg-[#2D5A47] text-white'
                          : 'border-[#DFE6E1] bg-[#EEF2EF] text-[#18221E] hover:border-[#6B9B84] hover:text-[#2D5A47]'
                      }`}
                    >
                      {opt.short}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-[#5C6B64]">
                เลือกไว้ {selectedEquipment.length} ประเภท · ระบบจะสลับและผสมท่าฝึกจากอุปกรณ์ที่เลือกทั้งหมดอัตโนมัติ (ไม่มีผลต่อเป้าหมาย BMR/TDEE)
              </p>
            </div>
            <label className="block text-sm font-medium text-slate-700">
              วันซ้อม / สัปดาห์
              <input
                type="number"
                min={0}
                max={7}
                value={form.workout_days_per_week}
                onChange={(e) => setForm({ ...form, workout_days_per_week: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              เวลาต่อครั้ง (นาที)
              <input
                type="number"
                min={10}
                max={240}
                value={form.session_duration_min}
                onChange={(e) => setForm({ ...form, session_duration_min: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              จำนวนมื้อต่อวัน
              <input
                type="number"
                min={1}
                max={8}
                value={form.meal_count_per_day}
                onChange={(e) => setForm({ ...form, meal_count_per_day: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="flex items-center gap-2 pt-6 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.is_pinned}
                onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })}
                className="h-4 w-4 accent-emerald-600"
              />
              ปักหมุดไว้บน Dashboard
            </label>
          </div>

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="btn-secondary"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="btn-primary"
            >
              บันทึก
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-40 animate-pulse rounded-2xl bg-slate-200" />
          <div className="h-40 animate-pulse rounded-2xl bg-slate-200" />
        </div>
      ) : modes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          ยังไม่มีโหมดแผนการ กด &ldquo;+ สร้างโหมดใหม่&rdquo; เพื่อเริ่มต้น
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {modes.map((mode) => {
            const isActive = mode.id === activeModeId;
            return (
              <AnimatedCard
                key={mode.id}
                isRemoving={isModeRemoving(mode.id)}
                className={`card-surface p-5 ${
                  isActive ? 'border-[#2D5A47] ring-2 ring-[#6B9B84]/35' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold text-slate-900">{mode.name}</h3>
                      {isActive && (
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          กำลังใช้งาน
                        </span>
                      )}
                      {mode.is_pinned && (
                        <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                          ปักหมุด
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {mode.goal_type.toUpperCase()} · {mode.workout_days_per_week} วัน/สัปดาห์ ·{' '}
                      {mode.session_duration_min} นาที · {EQUIPMENT_LABEL_MAP[mode.equipment_level] ?? mode.equipment_level}
                    </p>
                  </div>
                  <p className="text-right text-lg font-bold text-slate-900">
                    {mode.target_calories}
                    <span className="block text-[11px] font-normal text-slate-500">kcal/วัน</span>
                  </p>
                </div>

                <p className="mt-3 text-xs text-slate-600">
                  P: <strong>{mode.protein_g}g</strong> · C: <strong>{mode.carbs_g}g</strong> · F:{' '}
                  <strong>{mode.fat_g}g</strong> · {mode.meal_count_per_day} มื้อ/วัน
                </p>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  {!isActive && (
                    <button
                      type="button"
                      onClick={() => handleActivate(mode)}
                      className="btn-primary px-3.5 py-1.5 text-xs"
                    >
                      ใช้โหมดนี้
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(mode)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    แก้ไข
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicate(mode)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePin(mode)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {mode.is_pinned ? 'เลิกปักหมุด' : 'ปักหมุด'}
                  </button>
                  <button
                    type="button"
                    disabled={isModeRemoving(mode.id)}
                    onClick={() => handleDelete(mode)}
                    className="ml-auto rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50 active:scale-95 disabled:opacity-50"
                  >
                    ลบ
                  </button>
                </div>
              </AnimatedCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
