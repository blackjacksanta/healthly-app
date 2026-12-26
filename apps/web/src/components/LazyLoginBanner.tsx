'use client';

import type { UserSummary } from '@healthy/shared-types';
import { useCallback, useState } from 'react';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import { webApi } from '@/lib/api';

interface LazyLoginBannerProps {
  user: UserSummary;
  onLinked: (user: UserSummary) => void;
}

export function LazyLoginBanner({ user, onLinked }: LazyLoginBannerProps) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasGoogleClient = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

  const handleCredential = useCallback(
    async (idToken: string) => {
      setError(null);
      try {
        const res = await webApi.signInWithSso({
          provider: 'google',
          id_token: idToken,
        });
        onLinked({
          ...res.user,
          image: res.user.image ?? null,
          created_at: user.created_at,
        });
        setOpen(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'ไม่สามารถผูกบัญชี Google ได้');
      }
    },
    [onLinked, user.created_at],
  );

  if (!user.is_anonymous) return null;

  return (
    <>
      <div className="mb-2 flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-zinc-900">
            คุณกำลังใช้งานในโหมด Guest (บันทึกชั่วคราว)
          </p>
          <p className="text-xs text-zinc-500">
            ผูกบัญชี Google หรือ Apple เพื่อสำรองข้อมูลและใช้งานต่อเนื่องข้ามอุปกรณ์
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn-primary shrink-0 text-xs"
        >
          ผูกบัญชีถาวร
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lazy-login-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="lazy-login-title" className="text-base font-semibold text-zinc-950">
                  ผูกบัญชี Google
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                  แผนและประวัติจากโหมด Guest ปัจจุบันจะถูกย้ายเข้าสู่บัญชีของคุณโดยอัตโนมัติ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
                aria-label="ปิดหน้าต่าง"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {hasGoogleClient ? (
                <GoogleSignInButton
                  onCredential={handleCredential}
                  onError={(msg) => setError(msg)}
                />
              ) : (
                <p className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-600">
                  ยังไม่ได้ตั้งค่า <code className="font-mono">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code>{' '}
                  บนเซิร์ฟเวอร์ เมื่อเพิ่มค่าแล้วปุ่ม Google Popup จะแสดงขึ้นโดยอัตโนมัติ
                </p>
              )}

              {error && <p className="text-xs text-red-600">{error}</p>}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="btn-secondary text-xs"
                >
                  ปิด
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
