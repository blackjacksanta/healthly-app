'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { IconApple, IconGoogle } from '@/components/Icons';
import { webApi } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [provider, setProvider] = useState<'google' | 'apple' | null>(null);
  const [idToken, setIdToken] = useState('');
  const [loading, setLoading] = useState<'guest' | 'sso' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGuestStart() {
    setLoading('guest');
    setError(null);
    try {
      await webApi.startGuestSession();
      try {
        await webApi.getBaseProfile();
        router.replace('/');
      } catch {
        router.replace('/onboarding');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถเริ่มใช้งานโหมด Guest ได้');
    } finally {
      setLoading(null);
    }
  }

  async function handleSsoSubmit(selected: 'google' | 'apple') {
    if (!idToken.trim()) {
      setProvider(selected);
      setError(null);
      return;
    }

    setLoading('sso');
    setError(null);
    try {
      await webApi.signInWithSso({
        provider: selected,
        id_token: idToken.trim(),
      });
      try {
        await webApi.getBaseProfile();
        router.replace('/');
      } catch {
        router.replace('/onboarding');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถยืนยันตัวตนได้ กรุณาตรวจสอบ Token');
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-zinc-900 text-sm font-bold tracking-wider text-white">
            HA
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
            เข้าสู่ระบบ Healthy APP
          </h1>
          <p className="mt-2 text-sm text-zinc-500">
            ระบบบันทึกและวางแผนโภชนาการและการฝึกซ้อมส่วนบุคคล
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6 sm:p-8">
          <div className="space-y-3">
            <button
              type="button"
              disabled={loading !== null}
              onClick={() => handleSsoSubmit('google')}
              className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 transition hover:bg-zinc-50 disabled:opacity-50"
            >
              <IconGoogle className="h-4 w-4" />
              <span>เข้าสู่ระบบด้วย Google</span>
            </button>

            <button
              type="button"
              disabled={loading !== null}
              onClick={() => handleSsoSubmit('apple')}
              className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50"
            >
              <IconApple className="h-4 w-4" />
              <span>เข้าสู่ระบบด้วย Apple</span>
            </button>
          </div>

          {provider && (
            <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-4">
              <p className="text-xs font-medium text-zinc-700">
                ยืนยันด้วย {provider === 'google' ? 'Google ID Token' : 'Apple Identity Token'}
              </p>
              <p className="mt-1 text-[11px] text-zinc-500">
                สำหรับสภาพแวดล้อมที่ยังไม่เปิดใช้ OAuth Popup โดยตรง
              </p>
              <textarea
                rows={3}
                value={idToken}
                onChange={(e) => setIdToken(e.target.value)}
                placeholder="วาง ID Token ที่นี่"
                className="input-field mt-2 font-mono text-xs"
              />
              <button
                type="button"
                disabled={loading !== null}
                onClick={() => handleSsoSubmit(provider)}
                className="btn-primary mt-2.5 w-full"
              >
                {loading === 'sso' ? 'กำลังตรวจสอบ...' : 'ยืนยันเข้าสู่ระบบ'}
              </button>
            </div>
          )}

          {error && (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-zinc-200" />
            <span className="text-xs text-zinc-400">หรือ</span>
            <div className="h-px flex-1 bg-zinc-200" />
          </div>

          <button
            type="button"
            disabled={loading !== null}
            onClick={handleGuestStart}
            className="btn-secondary w-full"
          >
            {loading === 'guest'
              ? 'กำลังสร้างเซสชันชั่วคราว...'
              : 'ทดลองใช้งานแบบ Guest (ไม่ต้องสมัครสมาชิก)'}
          </button>
          <p className="mt-2.5 text-center text-[11px] leading-relaxed text-zinc-500">
            ข้อมูลในโหมด Guest สามารถผูกเข้าบัญชี Google หรือ Apple ภายหลังได้
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-zinc-400">
          การเข้าสู่ระบบถือว่าคุณยอมรับ{' '}
          <Link href="/settings" className="underline hover:text-zinc-600">
            ข้อตกลงและนโยบายคุ้มครองข้อมูลส่วนบุคคล (PDPA)
          </Link>
        </p>
      </div>
    </div>
  );
}
