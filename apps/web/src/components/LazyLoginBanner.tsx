'use client';

import type { UserSummary } from '@healthy/shared-types';
import { useState } from 'react';
import { webApi } from '@/lib/api';

interface LazyLoginBannerProps {
  user: UserSummary;
  onLinked: (user: UserSummary) => void;
}

export function LazyLoginBanner({ user, onLinked }: LazyLoginBannerProps) {
  const [open, setOpen] = useState(false);
  const [idToken, setIdToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user.is_anonymous) return null;

  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  async function handleSubmitToken(e: React.FormEvent) {
    e.preventDefault();
    if (!idToken.trim()) {
      setError('กรุณากรอก Google ID Token เพื่อทดสอบการผูกบัญชี');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await webApi.signInWithSso({
        provider: 'google',
        id_token: idToken.trim(),
      });
      onLinked({
        ...res.user,
        image: res.user.image ?? null,
        created_at: user.created_at,
      });
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถผูกบัญชี Google ได้');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-amber-900">
            คุณกำลังใช้งานในโหมด Guest (บันทึกชั่วคราว)
          </p>
          <p className="text-xs text-amber-800">
            ผูกบัญชี Google เพื่อเก็บแผนการออกกำลังกาย ตารางอาหาร และประวัติของคุณถาวรข้ามอุปกรณ์
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
        >
          <span>ผูกบัญชี Google</span>
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lazy-login-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="lazy-login-title" className="text-lg font-bold text-slate-900">
                  ผูกบัญชี Google Sign-In
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  ข้อมูลและแผนทั้งหมดจาก Guest Session ปัจจุบันจะถูกย้ายเข้าสู่บัญชีของคุณอัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="ปิดหน้าต่าง"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                {googleClientId ? (
                  <p>
                    เชื่อม Google Client ID: <code className="font-mono">{googleClientId}</code>
                  </p>
                ) : (
                  <p>
                    ยังไม่ได้ตั้งค่า <code className="font-mono">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> ใน{' '}
                    <code className="font-mono">.env</code> สามารถนำ Google ID Token มาทดสอบผูกบัญชีผ่าน{' '}
                    <code className="font-mono">POST /api/auth/sso</code> ได้ด้านล่าง
                  </p>
                )}
              </div>

              <form onSubmit={handleSubmitToken} className="space-y-3">
                <label className="block text-sm font-medium text-slate-700">
                  Google ID Token
                  <textarea
                    rows={3}
                    value={idToken}
                    onChange={(e) => setIdToken(e.target.value)}
                    placeholder="eyJhbGciOiJSUzI1NiIs..."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-mono focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                  />
                </label>

                {error && <p className="text-xs text-rose-600">{error}</p>}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    ภายหลัง
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {loading ? 'กำลังผูกบัญชี...' : 'ยืนยันผูกบัญชี Google'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
