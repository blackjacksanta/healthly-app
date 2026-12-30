'use client';

import type { UserSummary } from '@healthy/shared-types';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  IconDumbbell,
  IconHome,
  IconLayers,
  IconSettings,
  IconUtensils,
} from '@/components/Icons';
import { webApi } from '@/lib/api';

const NAV_ITEMS = [
  { href: '/', label: 'ภาพรวม', short: 'ภาพรวม', Icon: IconHome },
  { href: '/nutrition', label: 'แผนอาหาร', short: 'อาหาร', Icon: IconUtensils },
  { href: '/workouts', label: 'โปรแกรมฝึก', short: 'ฝึกซ้อม', Icon: IconDumbbell },
  { href: '/modes', label: 'โหมดแผนการ', short: 'โหมด', Icon: IconLayers },
  { href: '/settings', label: 'ตั้งค่า', short: 'ตั้งค่า', Icon: IconSettings },
];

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
    return <main className="min-h-screen bg-[#f5f5d5]">{children}</main>;
  }

  return (
    <div className="min-h-screen bg-[#f5f5d5] pb-28 text-[#243320] md:pb-12">
      {/* Clean App-Style Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#c7b793]/45 bg-[#f5f5d5]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#354a2f] text-xs font-bold tracking-wider text-[#f5f5d5] shadow-sm shadow-[#354a2f]/25">
              HA
            </span>
            <div className="leading-none">
              <span className="block text-[15px] font-bold tracking-tight text-[#243320]">
                Healthy APP
              </span>
              <span className="mt-0.5 hidden text-[11px] font-medium text-[#5c724a] sm:block">
                Fresh Meal &amp; Training Planner
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            {/* Desktop Pill Nav */}
            <nav className="hidden items-center gap-1 rounded-full border border-[#c7b793]/50 bg-[#fdfdf7] p-1 shadow-[0_1px_6px_rgba(53,74,47,0.06)] md:flex">
              {NAV_ITEMS.map(({ href, label, Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[#354a2f] text-[#f5f5d5]'
                        : 'text-[#5c724a] hover:bg-[#a3b68a]/25 hover:text-[#354a2f]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Account Profile Pill */}
            {account && (
              <Link
                href="/settings"
                className="flex items-center gap-2 rounded-full border border-[#c7b793]/55 bg-[#fdfdf7] py-1 pl-1 pr-3 text-xs font-semibold text-[#243320] shadow-[0_1px_6px_rgba(53,74,47,0.06)] transition hover:border-[#5c724a]"
                title={account.email ?? 'Guest Session'}
              >
                {account.image ? (
                  <img
                    src={account.image}
                    alt={account.name ?? 'Account avatar'}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#a3b68a]/35 text-[11px] font-bold text-[#354a2f]">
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

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>

      {/* Mobile Floating Pill Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-4 z-40 px-4 md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 items-center rounded-full border border-[#c7b793]/55 bg-[#fdfdf7]/95 p-1.5 shadow-[0_10px_30px_rgba(53,74,47,0.16)] backdrop-blur-md">
          {NAV_ITEMS.map(({ href, short, Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-0.5 rounded-full py-2 text-[10px] font-semibold transition ${
                  active
                    ? 'bg-[#354a2f] text-[#f5f5d5]'
                    : 'text-[#5c724a] hover:text-[#354a2f]'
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
