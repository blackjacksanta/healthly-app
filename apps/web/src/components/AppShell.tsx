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
  IconUser,
} from '@/components/Icons';
import { webApi } from '@/lib/api';

const NAV_ITEMS = [
  { href: '/', label: 'ภาพรวม', short: 'ภาพรวม', Icon: IconHome },
  { href: '/workouts', label: 'แผนฝึกและอาหาร', short: 'แผนฝึก', Icon: IconDumbbell },
  { href: '/modes', label: 'โหมดแผนการ', short: 'โหมด', Icon: IconLayers },
  { href: '/onboarding', label: 'ประเมินร่างกาย', short: 'ประเมิน', Icon: IconUser },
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
    return <main className="min-h-screen bg-[#F6F7F8]">{children}</main>;
  }

  return (
    <div className="min-h-screen bg-[#F6F7F8] pb-20 text-zinc-950 md:pb-10">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-zinc-900 text-xs font-bold tracking-wider text-white">
              HA
            </span>
            <div className="leading-none">
              <span className="block text-sm font-semibold tracking-tight text-zinc-950">
                Healthy APP
              </span>
              <span className="mt-0.5 hidden text-[11px] text-zinc-500 sm:block">
                Training &amp; Nutrition Log
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            {/* Desktop Navigation */}
            <nav className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map(({ href, label, Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                      active
                        ? 'bg-zinc-100 text-zinc-950'
                        : 'text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Logged-in Account Profile Chip */}
            {account && (
              <Link
                href="/settings"
                className="flex items-center gap-2 rounded-full border border-zinc-200 bg-zinc-50 py-1 pl-1 pr-3 text-xs font-medium text-zinc-800 transition hover:border-zinc-300 hover:bg-zinc-100"
                title={account.email ?? 'Guest Session'}
              >
                {account.image ? (
                  <img
                    src={account.image}
                    alt={account.name ?? 'Account avatar'}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-zinc-900 text-[11px] font-semibold text-white">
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

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-zinc-200 bg-white md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {NAV_ITEMS.map(({ href, short, Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition ${
                  active ? 'text-teal-800' : 'text-zinc-500'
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
