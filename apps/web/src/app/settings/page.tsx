'use client';

import type { ActivityLevel, BiologicalSex, UserSummary } from '@healthy/shared-types';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Mascot } from '@/components/Mascot';
import { exportPayloadToCsv, webApi } from '@/lib/api';
import { ACTIVITY_OPTIONS } from '@/lib/options';

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function parseList(value: string): string[] {
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function SettingsPage() {
  const router = useRouter();
  const [account, setAccount] = useState<UserSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [birthDate, setBirthDate] = useState('1996-05-15');
  const [biologicalSex, setBiologicalSex] = useState<BiologicalSex>('male');
  const [heightCm, setHeightCm] = useState('173');
  const [weightKg, setWeightKg] = useState('72');
  const [activityBaseline, setActivityBaseline] = useState<ActivityLevel>('moderate');
  const [allergiesText, setAllergiesText] = useState('');
  const [dietaryText, setDietaryText] = useState('');
  const [injuriesText, setInjuriesText] = useState('');

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    webApi
      .getMe()
      .then((res) => setAccount(res.user))
      .catch(() => setAccount(null));

    webApi
      .getBaseProfile()
      .then(({ profile }) => {
        setBirthDate(profile.birth_date);
        setBiologicalSex(profile.biological_sex);
        setHeightCm(String(profile.height_cm));
        setWeightKg(String(profile.current_weight_kg));
        setActivityBaseline(profile.activity_baseline);
        setAllergiesText(profile.allergies.join(', '));
        setDietaryText(profile.dietary_restrictions.join(', '));
        setInjuriesText(profile.injuries.join(', '));
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : 'ยังไม่มีข้อมูลโปรไฟล์ กรุณาตั้งค่าผ่าน Onboarding ก่อน',
        );
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await webApi.updateBaseProfile({
        birth_date: birthDate,
        biological_sex: biologicalSex,
        height_cm: Number(heightCm),
        current_weight_kg: Number(weightKg),
        activity_baseline: activityBaseline,
        allergies: parseList(allergiesText),
        dietary_restrictions: parseList(dietaryText),
        injuries: parseList(injuriesText),
      });
      setNotice('บันทึกข้อมูลร่างกายพื้นฐาน (Base Profile) เรียบร้อยแล้ว');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  }

  async function handleExport(format: 'json' | 'csv') {
    setError(null);
    try {
      const payload = await webApi.exportUserData();
      if (format === 'json') {
        downloadFile(
          JSON.stringify(payload, null, 2),
          'healthy-app-export.json',
          'application/json',
        );
      } else {
        downloadFile(exportPayloadToCsv(payload), 'healthy-app-logs.csv', 'text/csv;charset=utf-8');
      }
      setNotice(`ดาวน์โหลดไฟล์ข้อมูล (${format.toUpperCase()}) เรียบร้อยแล้ว`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export ข้อมูลไม่สำเร็จ');
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      await webApi.deleteAccount();
      setConfirmDeleteOpen(false);
      router.replace('/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ลบบัญชีไม่สำเร็จ');
      setDeleting(false);
    }
  }

  async function handleSignOut() {
    await webApi.logout().catch(() => undefined);
    router.replace('/login');
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
            ตั้งค่าและบัญชีผู้ใช้
          </h1>
          <p className="text-sm text-zinc-500">
            จัดการบัญชีที่เข้าสู่ระบบ ข้อมูลร่างกายพื้นฐาน และสิทธิส่วนบุคคลตาม PDPA
          </p>
        </div>
        <Mascot
          pose="meditate"
          framed
          className="hidden h-16 w-16 rounded-2xl sm:flex"
        />
      </div>

      {/* Logged-in Account Profile */}
      {account && (
        <section className="card-surface flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {account.image ? (
              <img
                src={account.image}
                alt={account.name ?? 'Account avatar'}
                className="h-14 w-14 rounded-full border border-zinc-200 object-cover"
              />
            ) : (
              <span className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#5B6E52] text-lg font-semibold text-white">
                {(account.is_anonymous ? 'G' : (account.name ?? account.email ?? 'U'))
                  .trim()
                  .slice(0, 1)
                  .toUpperCase()}
              </span>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-zinc-950">
                  {account.is_anonymous
                    ? 'Guest Session'
                    : (account.name ?? account.email ?? 'ผู้ใช้งาน')}
                </h2>
                <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                  {account.is_anonymous ? 'ชั่วคราว (Guest)' : 'บัญชีถาวร'}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-zinc-500">
                {account.email ?? 'ยังไม่ได้ผูกอีเมล'}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                เริ่มใช้งานเมื่อ {new Date(account.created_at).toLocaleDateString('th-TH')}
              </p>
            </div>
          </div>

          <button type="button" onClick={handleSignOut} className="btn-secondary shrink-0 text-xs">
            ออกจากระบบ
          </button>
        </section>
      )}

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Base Profile Form */}
      <section className="card-surface p-6">
        <h2 className="text-lg font-bold text-slate-900">ข้อมูลร่างกายพื้นฐาน (Base Profile)</h2>
        {loading ? (
          <div className="mt-4 h-40 animate-pulse rounded-xl bg-slate-100" />
        ) : (
          <form onSubmit={handleSaveProfile} className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              วันเดือนปีเกิด
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              เพศกำเนิด
              <select
                value={biologicalSex}
                onChange={(e) => setBiologicalSex(e.target.value as BiologicalSex)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="male">ชาย</option>
                <option value="female">หญิง</option>
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              ส่วนสูง (ซม.)
              <input
                type="number"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              น้ำหนักปัจจุบัน (กก.)
              <input
                type="number"
                step="0.1"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
              ระดับกิจกรรมพื้นฐาน
              <select
                value={activityBaseline}
                onChange={(e) => setActivityBaseline(e.target.value as ActivityLevel)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {ACTIVITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
              อาหารที่แพ้ (คั่นด้วย ,)
              <input
                type="text"
                value={allergiesText}
                onChange={(e) => setAllergiesText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
              ข้อจำกัดการกิน (คั่นด้วย ,)
              <input
                type="text"
                value={dietaryText}
                onChange={(e) => setDietaryText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
              อาการบาดเจ็บ (คั่นด้วย ,)
              <input
                type="text"
                value={injuriesText}
                onChange={(e) => setInjuriesText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </label>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="btn-primary"
              >
                {saving ? 'กำลังบันทึก...' : 'บันทึก Base Profile'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* PDPA Export */}
      <section className="card-surface p-6">
        <h2 className="text-lg font-bold text-slate-900">ส่งออกข้อมูลส่วนตัว (Data Export)</h2>
        <p className="mt-1 text-sm text-slate-600">
          ดาวน์โหลดข้อมูลบัญชี, Base Profile, ความยินยอม PDPA, โหมดแผนการ และประวัติทั้งหมดของคุณ
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => handleExport('json')}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Export CSV (Daily Logs)
          </button>
        </div>
      </section>

      {/* Danger Zone */}
      <section className="card-surface p-6">
        <h2 className="text-base font-semibold text-zinc-950">ลบบัญชีถาวร (PDPA &amp; App Store)</h2>
        <p className="mt-1 text-xs leading-relaxed text-zinc-500">
          จำเป็นตามกฎหมาย PDPA (สิทธิในการขอลบข้อมูล) และข้อกำหนด Apple App Store Guideline 5.1.1(v)
          สำหรับแอปที่มีการสร้างบัญชี หากต้องการลบเฉพาะแผนการฝึกหรืออาหาร สามารถไปลบได้ที่หน้าโหมดแผนการ
        </p>
        <button
          type="button"
          onClick={() => setConfirmDeleteOpen(true)}
          className="mt-4 rounded-lg border border-red-300 bg-white px-4 py-2 text-xs font-medium text-red-700 transition hover:bg-red-50"
        >
          ลบบัญชีและข้อมูลทั้งหมด
        </button>
      </section>

      {confirmDeleteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">ยืนยันการลบบัญชีถาวร</h3>
            <p className="mt-2 text-sm text-slate-600">
              ข้อมูลโปรไฟล์ โหมดแผนการ และประวัติการฝึก/อาหารทั้งหมดจะถูกลบอย่างถาวรทันที
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteAccount}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? 'กำลังลบ...' : 'ยืนยันลบถาวร'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
