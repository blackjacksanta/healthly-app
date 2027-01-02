'use client';

import type {
  ActivityLevel,
  BiologicalSex,
  EquipmentLevel,
  GoalType,
  HealthMetrics,
  UserSummary,
} from '@healthy/shared-types';
import Link from 'next/link';
import { useState } from 'react';
import { LazyLoginBanner } from '@/components/LazyLoginBanner';
import { Mascot } from '@/components/Mascot';
import { webApi } from '@/lib/api';
import { ACTIVITY_OPTIONS, EQUIPMENT_OPTIONS } from '@/lib/options';

const BMI_LABEL: Record<HealthMetrics['bmi_category_asian'], string> = {
  underweight: 'น้ำหนักน้อยกว่าเกณฑ์',
  normal: 'สมส่วน (เกณฑ์เอเชีย)',
  overweight: 'น้ำหนักเกิน (ท้วม)',
  obese_1: 'อ้วนระดับ 1',
  obese_2: 'อ้วนระดับ 2',
};

const GOAL_OPTIONS: Array<{ value: GoalType; title: string; desc: string }> = [
  { value: 'cut', title: 'ลดไขมัน (Cut)', desc: 'ลดแคลอรีอย่างปลอดภัย พร้อมรักษากล้ามเนื้อ' },
  { value: 'maintain', title: 'รักษาน้ำหนัก (Maintain)', desc: 'กินและซ้อมสมดุลเพื่อคงสภาพร่างกาย' },
  { value: 'recomp', title: 'สร้างกล้ามเนื้อ+ลดไขมัน (Recomp)', desc: 'โปรตีนสูง แคลอรีใกล้ระดับรักษา' },
  { value: 'bulk', title: 'เพิ่มกล้ามเนื้อ (Bulk)', desc: 'เพิ่มแคลอรีเล็กน้อยเพื่อรองรับการฝึก' },
];

const STEP_TITLES = [
  'ข้อมูลร่างกายพื้นฐาน',
  'เป้าหมายและตารางฝึก',
  'ไลฟ์สไตล์และกิจกรรม',
  'ข้อจำกัดการกินและบาดเจ็บ',
  'ความยินยอม PDPA',
];

function parseList(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function OnboardingPage() {
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Base body info
  const [birthDate, setBirthDate] = useState('1996-05-15');
  const [biologicalSex, setBiologicalSex] = useState<BiologicalSex>('male');
  const [heightCm, setHeightCm] = useState('173');
  const [weightKg, setWeightKg] = useState('72');

  // Step 2: Goal & mode preferences
  const [goalType, setGoalType] = useState<GoalType>('cut');
  const [modeName, setModeName] = useState('Standard Plan');
  const [workoutDays, setWorkoutDays] = useState('4');
  const [durationMin, setDurationMin] = useState('60');
  const [equipment, setEquipment] = useState<EquipmentLevel>('full_gym');
  const [mealCount, setMealCount] = useState('3');

  // Step 3: Lifestyle
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');

  // Step 4: Restrictions & injuries
  const [allergiesText, setAllergiesText] = useState('');
  const [dietaryText, setDietaryText] = useState('');
  const [injuriesText, setInjuriesText] = useState('');

  // Step 5: PDPA Consent
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptHealth, setAcceptHealth] = useState(false);
  const [acceptAnalytics, setAcceptAnalytics] = useState(false);

  // Result state
  const [user, setUser] = useState<UserSummary | null>(null);
  const [metrics, setMetrics] = useState<HealthMetrics | null>(null);

  async function ensureSession(): Promise<UserSummary> {
    try {
      const me = await webApi.getMe();
      return me.user;
    } catch {
      const guest = await webApi.startGuestSession();
      return {
        ...guest.user,
        image: guest.user.image ?? null,
        created_at: new Date().toISOString(),
      };
    }
  }

  async function handleFinish() {
    if (!acceptTerms || !acceptHealth) {
      setError('กรุณายอมรับเงื่อนไขการใช้งานและความยินยอมข้อมูลสุขภาพ (PDPA) ก่อนดำเนินการต่อ');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const currentUser = await ensureSession();
      setUser(currentUser);

      await webApi.updateBaseProfile({
        birth_date: birthDate,
        biological_sex: biologicalSex,
        height_cm: Number(heightCm),
        current_weight_kg: Number(weightKg),
        activity_baseline: activityLevel,
        allergies: parseList(allergiesText),
        dietary_restrictions: parseList(dietaryText),
        injuries: parseList(injuriesText),
      });

      await Promise.all([
        webApi.recordConsent({
          policy_version: '2026-01',
          consent_type: 'terms',
          is_accepted: acceptTerms,
        }),
        webApi.recordConsent({
          policy_version: '2026-01',
          consent_type: 'privacy_health_data',
          is_accepted: acceptHealth,
        }),
        webApi.recordConsent({
          policy_version: '2026-01',
          consent_type: 'analytics',
          is_accepted: acceptAnalytics,
        }),
      ]);

      const metricsRes = await webApi.getMetrics(goalType);
      setMetrics(metricsRes.metrics);

      const created = await webApi.createMode({
        name: modeName.trim() || 'Standard Plan',
        goal_type: goalType,
        target_calories: metricsRes.metrics.target_calories,
        protein_g: metricsRes.metrics.protein_g,
        carbs_g: metricsRes.metrics.carbs_g,
        fat_g: metricsRes.metrics.fat_g,
        workout_days_per_week: Number(workoutDays),
        session_duration_min: Number(durationMin),
        equipment_level: equipment,
        meal_count_per_day: Number(mealCount),
        is_pinned: true,
        schedule_days: [1, 2, 4, 5].slice(0, Number(workoutDays)),
      });

      await webApi.activateMode(created.mode.id);
      setUser({ ...currentUser, active_mode_id: created.mode.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างบันทึกข้อมูล');
    } finally {
      setSubmitting(false);
    }
  }

  if (metrics && user) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <LazyLoginBanner user={user} onLinked={setUser} />

        <div className="rounded-3xl border border-[#E3D9C9] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="inline-flex rounded-full bg-[#F1EADD] px-3 py-1 text-xs font-semibold text-[#5B6E52]">
                สร้างแผนเริ่มต้นสำเร็จ
              </div>
              <h1 className="mt-3 text-2xl font-bold text-[#2F362B]">
                ผลวิเคราะห์ร่างกายและเป้าหมายของคุณ
              </h1>
              <p className="mt-1 text-sm text-[#646E5D]">
                คำนวณด้วยสูตร Mifflin-St Jeor และเกณฑ์ BMI สำหรับชาวเอเชีย
              </p>
            </div>
            <Mascot pose="run" framed className="h-24 w-24 rounded-3xl" />
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">BMI (เกณฑ์เอเชีย)</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{metrics.bmi}</p>
              <p className="text-xs font-medium text-emerald-700">
                {BMI_LABEL[metrics.bmi_category_asian]}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">BMR</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{metrics.bmr}</p>
              <p className="text-xs text-slate-500">kcal / วัน</p>
            </div>
            <div className="col-span-2 rounded-2xl bg-slate-50 p-4 sm:col-span-1">
              <p className="text-xs text-slate-500">TDEE</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{metrics.tdee}</p>
              <p className="text-xs text-slate-500">kcal / วัน</p>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
              เป้าหมายพลังงานต่อวัน ({modeName})
            </p>
            <p className="mt-1 text-3xl font-bold text-emerald-950">
              {metrics.target_calories} kcal
            </p>
            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-white p-3">
                <p className="text-xs text-slate-500">โปรตีน (P)</p>
                <p className="text-lg font-bold text-slate-900">{metrics.protein_g}g</p>
              </div>
              <div className="rounded-xl bg-white p-3">
                <p className="text-xs text-slate-500">คาร์บ (C)</p>
                <p className="text-lg font-bold text-slate-900">{metrics.carbs_g}g</p>
              </div>
              <div className="rounded-xl bg-white p-3">
                <p className="text-xs text-slate-500">ไขมัน (F)</p>
                <p className="text-lg font-bold text-slate-900">{metrics.fat_g}g</p>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-xs text-sky-900">
            <p className="font-semibold">ความแม่นยำของการคำนวณโดยประมาณ</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg bg-white/80 p-2.5">
                <p className="text-[11px] text-slate-500">BMR (Mifflin-St Jeor)</p>
                <p className="text-sm font-bold text-slate-900">~80–85%</p>
              </div>
              <div className="rounded-lg bg-white/80 p-2.5">
                <p className="text-[11px] text-slate-500">TDEE เริ่มต้น</p>
                <p className="text-sm font-bold text-slate-900">~75–85%</p>
              </div>
              <div className="rounded-lg bg-white/80 p-2.5">
                <p className="text-[11px] text-slate-500">หลังปรับ 2–3 สัปดาห์</p>
                <p className="text-sm font-bold text-emerald-700">90%+</p>
              </div>
            </div>
            <p className="mt-2 leading-relaxed text-sky-800">
              ค่า BMR คลาดเคลื่อนไม่เกิน ±10% ในคนส่วนใหญ่ ส่วน TDEE จะแม่นยำขึ้นเรื่อย ๆ
              เมื่อบันทึกน้ำหนักเช้าต่อเนื่องผ่านระบบ Weekly Adaptive Review
            </p>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/workouts"
              className="flex-1 rounded-xl bg-emerald-600 px-5 py-3 text-center text-sm font-semibold text-white hover:bg-emerald-700"
            >
              ดูตารางซ้อม &amp; อาหารที่ออกแบบให้
            </Link>
            <Link
              href="/"
              className="flex-1 rounded-xl border border-slate-300 px-5 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              ไปที่แดชบอร์ด
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6">
        {/* Visual Step Indicator */}
        <div className="flex items-center justify-between">
          {STEP_TITLES.map((title, idx) => {
            const num = idx + 1;
            const done = step > num;
            const current = step === num;
            return (
              <div key={title} className="flex flex-1 items-center">
                <div className="flex flex-col items-center gap-1">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${
                      done
                        ? 'bg-emerald-600 text-white'
                        : current
                          ? 'bg-emerald-600 text-white ring-4 ring-emerald-100'
                          : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {done ? '✓' : num}
                  </span>
                </div>
                {idx < STEP_TITLES.length - 1 && (
                  <div
                    className={`mx-1 h-1 flex-1 rounded-full transition ${
                      done ? 'bg-emerald-500' : 'bg-slate-200'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>

        <p className="mt-4 text-xs font-bold uppercase tracking-wide text-emerald-700">
          ขั้นตอน {step} จาก 5
        </p>
        <h1 className="mt-0.5 text-2xl font-bold text-slate-900">{STEP_TITLES[step - 1]}</h1>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {step === 1 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              วันเดือนปีเกิด
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              เพศกำเนิด
              <select
                value={biologicalSex}
                onChange={(e) => setBiologicalSex(e.target.value as BiologicalSex)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
              >
                <option value="male">ชาย</option>
                <option value="female">หญิง</option>
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              ส่วนสูง (ซม.)
              <input
                type="number"
                min={80}
                max={260}
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              น้ำหนักปัจจุบัน (กก.)
              <input
                type="number"
                step="0.1"
                min={20}
                max={400}
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
              />
            </label>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {GOAL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setGoalType(opt.value)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    goalType === opt.value
                      ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-100'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900">{opt.title}</p>
                  <p className="mt-1 text-xs text-slate-600">{opt.desc}</p>
                </button>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
                ชื่อโหมดแผนเริ่มต้น
                <input
                  type="text"
                  value={modeName}
                  onChange={(e) => setModeName(e.target.value)}
                  placeholder="เช่น Standard Gym"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                จำนวนวันซ้อม / สัปดาห์
                <input
                  type="number"
                  min={0}
                  max={7}
                  value={workoutDays}
                  onChange={(e) => setWorkoutDays(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                เวลาต่อครั้ง (นาที)
                <input
                  type="number"
                  min={10}
                  max={240}
                  value={durationMin}
                  onChange={(e) => setDurationMin(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                อุปกรณ์ที่มี
                <select
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value as EquipmentLevel)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                >
                  {EQUIPMENT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-slate-700">
                จำนวนมื้อต่อวัน
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={mealCount}
                  onChange={(e) => setMealCount(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                />
              </label>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            {ACTIVITY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setActivityLevel(opt.value)}
                className={`block w-full rounded-2xl border p-4 text-left transition ${
                  activityLevel === opt.value
                    ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-100'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <p className="text-sm font-semibold text-slate-900">{opt.title}</p>
                <p className="mt-1 text-xs text-slate-600">{opt.desc}</p>
              </button>
            ))}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">คั่นหลายรายการด้วยเครื่องหมายจุลภาค (,)</p>
            <label className="block text-sm font-medium text-slate-700">
              อาหารที่แพ้
              <input
                type="text"
                value={allergiesText}
                onChange={(e) => setAllergiesText(e.target.value)}
                placeholder="เช่น กุ้ง, ถั่วลิสง, นมวัว"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              ข้อจำกัดการกิน
              <input
                type="text"
                value={dietaryText}
                onChange={(e) => setDietaryText(e.target.value)}
                placeholder="เช่น ไม่ทานเนื้อวัว, ฮาลาล, มังสวิรัติ"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              อาการบาดเจ็บ / ข้อควรระวัง
              <input
                type="text"
                value={injuriesText}
                onChange={(e) => setInjuriesText(e.target.value)}
                placeholder="เช่น ปวดเข่าขวา, หลังล่าง"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </label>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              ระบบจะสร้าง <strong>Guest Session</strong> ให้อัตโนมัติเพื่อให้คุณเริ่มใช้งานและเห็นค่า BMI /
              TDEE ทันที โดยสามารถผูกบัญชี Google เพื่อเก็บข้อมูลถาวรภายหลังได้
            </p>
            <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="mt-1 h-4 w-4 accent-emerald-600"
              />
              <span className="text-sm text-slate-700">
                <strong>ยอมรับข้อตกลงการใช้งาน</strong> (จำเป็น)
              </span>
            </label>
            <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
              <input
                type="checkbox"
                checked={acceptHealth}
                onChange={(e) => setAcceptHealth(e.target.checked)}
                className="mt-1 h-4 w-4 accent-emerald-600"
              />
              <span className="text-sm text-slate-700">
                <strong>ยินยอมให้ประมวลผลข้อมูลสุขภาพส่วนบุคคลตาม PDPA</strong> (จำเป็น)
                เพื่อคำนวณ BMI, BMR, TDEE และวางแผนเฉพาะคุณ
              </span>
            </label>
            <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
              <input
                type="checkbox"
                checked={acceptAnalytics}
                onChange={(e) => setAcceptAnalytics(e.target.checked)}
                className="mt-1 h-4 w-4 accent-emerald-600"
              />
              <span className="text-sm text-slate-700">
                ยินยอมให้เก็บข้อมูลการใช้งานแบบไม่ระบุตัวตนเพื่อปรับปรุงแอป (ไม่บังคับ)
              </span>
            </label>
          </div>
        )}

        {error && <p className="mt-4 text-sm text-rose-600">{error}</p>}

        <div className="mt-8 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 1 || submitting}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            ย้อนกลับ
          </button>

          {step < 5 ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setStep((s) => Math.min(5, s + 1));
              }}
              className="rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              ถัดไป
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleFinish}
              className="rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting ? 'กำลังคำนวณและสร้างแผน...' : 'คำนวณ BMI/TDEE และเริ่มใช้งาน'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
