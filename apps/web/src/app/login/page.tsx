'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import { AppLogo, IconApple, IconGoogle } from '@/components/Icons';
import { Mascot } from '@/components/Mascot';
import { webApi } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState<'guest' | 'sso' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hasGoogleClient = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

  const navigateAfterLogin = useCallback(async () => {
    try {
      await webApi.getBaseProfile();
      router.replace('/');
    } catch {
      router.replace('/onboarding');
    }
  }, [router]);

  const handleGoogleCredential = useCallback(
    async (idToken: string) => {
      setLoading('sso');
      setError(null);
      try {
        await webApi.signInWithSso({
          provider: 'google',
          id_token: idToken,
        });
        await navigateAfterLogin();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ');
      } finally {
        setLoading(null);
      }
    },
    [navigateAfterLogin],
  );

  async function handleGuestStart() {
    setLoading('guest');
    setError(null);
    try {
      await webApi.startGuestSession();
      await navigateAfterLogin();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถเริ่มใช้งานโหมด Guest ได้');
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <img
            src="/mascot/dumpling-hero.png"
            alt="PuenKhumKal mascot"
            className="mx-auto mb-3 h-32 w-auto select-none object-contain mix-blend-multiply"
          />
          <div className="inline-flex items-center gap-2">
            <img
              src="/mascot/dumpling-icon.png"
              alt="PuenKhumKal"
              className="h-7 w-7 rounded-lg border border-black/5 object-cover shadow-sm shadow-[#5B6E52]/20"
            />
            <h1 className="text-2xl font-bold tracking-tight text-[#2F362B]">
              PuenKhumKal
            </h1>
          </div>
          <p className="mt-1.5 text-xs font-medium tracking-wide text-[#5B6E52]">
            Move • Eat • Live Well
          </p>
          <p className="mt-2 text-sm text-[#646E5D]">
            เพื่อนคุมแคลและวางแผนการกินกับการออกกำลังกายของคุณ
          </p>
        </div>

        <div className="rounded-3xl border border-[#E3D9C9] bg-white p-6 shadow-[0_4px_24px_rgba(47,54,43,0.05)] sm:p-8">
          <div className="space-y-3">
            {hasGoogleClient ? (
              <GoogleSignInButton
                onCredential={handleGoogleCredential}
                onError={(msg) => setError(msg)}
              />
            ) : (
              <button
                type="button"
                onClick={() =>
                  setError(
                    'ยังไม่ได้ตั้งค่า Google Sign-In บนเซิร์ฟเวอร์ กรุณากดใช้งานแบบ Guest ชั่วคราว หรือเพิ่ม NEXT_PUBLIC_GOOGLE_CLIENT_ID ใน Dokploy',
                  )
                }
                className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 transition hover:bg-zinc-50"
              >
                <IconGoogle className="h-4 w-4" />
                <span>เข้าสู่ระบบด้วย Google</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                setError(
                  'การเข้าสู่ระบบด้วย Apple เปิดใช้งานบนแอป iOS เป็นหลัก สำหรับบนเว็บกรุณาใช้ Google หรือโหมด Guest',
                )
              }
              className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800"
            >
              <IconApple className="h-4 w-4" />
              <span>เข้าสู่ระบบด้วย Apple</span>
            </button>
          </div>

          {error && (
            <p className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs leading-relaxed text-zinc-700">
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
