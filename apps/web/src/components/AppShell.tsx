'use client';

import type { UserSummary } from '@healthy/shared-types';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  IconChart,
  IconDumbbell,
  IconHome,
  IconSettings,
  IconUtensils,
} from '@/components/Icons';
import { webApi } from '@/lib/api';

const NAV_ITEMS = [
  { href: '/', label: 'ภาพรวม', short: 'ภาพรวม', Icon: IconHome },
  { href: '/nutrition', label: 'แผนอาหาร', short: 'อาหาร', Icon: IconUtensils },
  { href: '/workouts', label: 'โปรแกรมฝึก', short: 'ฝึกซ้อม', Icon: IconDumbbell },
  { href: '/progress', label: 'ความก้าวหน้า', short: 'สถิติ', Icon: IconChart },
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
    return <main className="min-h-screen bg-[#F6F8F6]">{children}</main>;
  }

  return (
    <div className="min-h-screen bg-[#F6F8F6] pb-28 text-[#18221E] md:pb-12">
      {/* Clean App-Style Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#DFE6E1]/80 bg-[#F6F8F6]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#2D5A47] text-xs font-bold tracking-wider text-white shadow-sm shadow-[#2D5A47]/20">
              HA
            </span>
            <div className="leading-none">
              <span className="block text-[15px] font-bold tracking-tight text-[#18221E]">
                Healthy APP
              </span>
              <span className="mt-0.5 hidden text-[11px] font-medium text-[#5C6B64] sm:block">
                Fresh Meal &amp; Training Planner
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            {/* Desktop Pill Nav */}
            <nav className="hidden items-center gap-1 rounded-full border border-[#DFE6E1] bg-white p-1 shadow-[0_1px_6px_rgba(24,34,30,0.04)] md:flex">
              {NAV_ITEMS.map(({ href, label, Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[#2D5A47] text-white'
                        : 'text-[#5C6B64] hover:bg-[#EEF2EF] hover:text-[#2D5A47]'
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
                className="flex items-center gap-2 rounded-full border border-[#DFE6E1] bg-white py-1 pl-1 pr-3 text-xs font-semibold text-[#18221E] shadow-[0_1px_6px_rgba(24,34,30,0.04)] transition hover:border-[#6B9B84]"
                title={account.email ?? 'Guest Session'}
              >
                {account.image ? (
                  <img
                    src={account.image}
                    alt={account.name ?? 'Account avatar'}
                    className="h-7 w-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#EEF2EF] text-[11px] font-bold text-[#2D5A47]">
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
        <div className="mx-auto grid max-w-md grid-cols-5 items-center rounded-full border border-[#DFE6E1] bg-white/95 p-1.5 shadow-[0_10px_30px_rgba(24,34,30,0.12)] backdrop-blur-md">
          {NAV_ITEMS.map(({ href, short, Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-0.5 rounded-full py-2 text-[10px] font-semibold transition ${
                  active
                    ? 'bg-[#2D5A47] text-white'
                    : 'text-[#5C6B64] hover:text-[#2D5A47]'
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
