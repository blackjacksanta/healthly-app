'use client';

import type { UserSummary } from '@healthy/shared-types';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  AppLogo,
  IconChart,
  IconDumbbell,
  IconHome,
  IconSettings,
  IconUtensils,
} from '@/components/Icons';
import { RealtimeClock } from '@/components/RealtimeClock';
import { webApi } from '@/lib/api';

const NAV_ITEMS = [
  { href: '/', label: 'ภาพรวม', short: 'ภาพรวม', Icon: IconHome },
  { href: '/nutrition', label: 'แผนอาหาร', short: 'อาหาร', Icon: IconUtensils },
  { href: '/workouts', label: 'โปรแกรมฝึก', short: 'ฝึกซ้อม', Icon: IconDumbbell },
  { href: '/progress', label: 'สถิติ', short: 'สถิติ', Icon: IconChart },
  { href: '/settings', label: 'ตั้งค่า', short: 'ตั้งค่า', Icon: IconSettings },
];

function getMascotForPath(pathname: string): string {
  if (pathname.startsWith('/nutrition')) return '/mascot/dumpling-eat.png';
  if (pathname.startsWith('/workouts')) return '/mascot/dumpling-stretch.png';
  if (pathname.startsWith('/progress')) return '/mascot/dumpling-meditate.png';
  if (pathname.startsWith('/settings') || pathname.startsWith('/modes')) {
    return '/mascot/dumpling-run.png';
  }
  return '/mascot/dumpling-hero.png';
}

function getInitials(user: UserSummary): string {
  if (user.is_anonymous) return 'G';
  const source = user.name || user.email || 'U';
  return source.trim().slice(0, 1).toUpperCase();
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLoginPage = pathname === '/login';
  const [account, setAccount] = useState<UserSummary | null>(null);

  useEffect(() => {
    if (isLoginPage) {
      setAccount(null);
      return;
    }
    webApi
      .getMe()
      .then((res) => setAccount(res.user))
      .catch(() => setAccount(null));
  }, [pathname, isLoginPage]);

  if (isLoginPage) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#FAF6EF]">
        <img
          src="/mascot/dumpling-hero.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none fixed -bottom-4 -right-4 z-0 w-72 select-none opacity-[0.13] mix-blend-multiply sm:w-96"
        />
        <div className="relative z-10">{children}</div>
      </main>
    );
  }

  const watermarkSrc = getMascotForPath(pathname);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#FAF6EF] pb-28 text-[#2F362B] md:pb-12">
      {/* Subtle Dumpling Mascot Watermark Background (switches pose per page) */}
      <img
        src={watermarkSrc}
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-4 -right-4 z-0 w-60 select-none opacity-[0.13] mix-blend-multiply transition-opacity duration-300 sm:w-80 md:bottom-4 md:right-4"
      />
      <img
        src="/mascot/dumpling-run.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed -left-10 top-24 z-0 hidden w-48 select-none opacity-[0.06] mix-blend-multiply lg:block"
      />

      {/* Clean App-Style Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E3D9C9]/80 bg-[#FAF6EF]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <img
              src="/mascot/dumpling-icon.png"
              alt="PuenKhumKal mascot"
              className="h-9 w-9 shrink-0 rounded-xl border border-black/5 object-cover shadow-sm shadow-[#5B6E52]/20"
            />
            <div className="leading-none">
              <span className="block text-[15px] font-bold tracking-tight text-[#2F362B]">
                PuenKhumKal
              </span>
              <span className="mt-0.5 hidden text-[11px] font-medium text-[#646E5D] sm:block">
                Move • Eat • Live Well
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            {/* Desktop Pill Nav */}
            <nav className="hidden items-center gap-1 rounded-full border border-[#E3D9C9] bg-white p-1 shadow-[0_1px_6px_rgba(47,54,43,0.04)] md:flex">
              {NAV_ITEMS.map(({ href, label, Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[#5B6E52] text-white'
                        : 'text-[#646E5D] hover:bg-[#F1EADD] hover:text-[#5B6E52]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Compact Realtime Clock (Asia/Bangkok) */}
            <RealtimeClock />

            {/* Account Profile Pill */}
            {account && (
              <Link
                href="/settings"
                className="flex items-center gap-2 rounded-full border border-[#E3D9C9] bg-white py-1 pl-1 pr-3 text-xs font-semibold text-[#2F362B] shadow-[0_1px_6px_rgba(47,54,43,0.04)] transition hover:border-[#8EA37E]"
                title={account.email ?? 'Guest Session'}
              >
                {account.image ? (
                  <img
                    src={account.image}
                    alt={account.name ?? 'Account avatar'}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#F1EADD] text-[11px] font-bold text-[#5B6E52]">
                    {getInitials(account)}
                  </span>
                )}
                <span className="hidden max-w-[110px] truncate sm:inline">
                  {account.is_anonymous ? 'Guest' : (account.name ?? account.email ?? 'Account')}
                </span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>

      {/* Mobile Floating Pill Bottom Navigation (with iOS Home Indicator safe area) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center rounded-full border border-[#E3D9C9] bg-white/95 p-1.5 shadow-[0_10px_30px_rgba(47,54,43,0.12)] backdrop-blur-md">
          {NAV_ITEMS.map(({ href, short, Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-0.5 rounded-full py-2 text-[10px] font-semibold transition ${
                  active
                    ? 'bg-[#5B6E52] text-white'
                    : 'text-[#646E5D] hover:text-[#5B6E52]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{short}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
