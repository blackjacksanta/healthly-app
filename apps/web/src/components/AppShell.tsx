'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/', label: 'แดชบอร์ด', short: 'หน้าหลัก', icon: '🏠' },
  { href: '/workouts', label: 'ตารางซ้อม & อาหาร', short: 'ตารางซ้อม', icon: '💪' },
  { href: '/modes', label: 'โหมดแผนการ', short: 'โหมด', icon: '⚡' },
  { href: '/onboarding', label: 'Onboarding', short: 'เริ่มใหม่', icon: '✨' },
  { href: '/settings', label: 'ตั้งค่า & PDPA', short: 'ตั้งค่า', icon: '⚙️' },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen pb-20 text-slate-900 md:pb-8">
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="group flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-sm font-extrabold text-white shadow-sm shadow-emerald-600/30 transition group-hover:scale-105">
              H
            </span>
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight text-slate-900">
                Healthy APP
              </span>
              <span className="hidden text-[10px] font-medium text-emerald-700 sm:block">
                Online Trainer &amp; Nutrition
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 rounded-xl bg-slate-100/80 p-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-medium transition ${
                    active
                      ? 'bg-white text-emerald-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span className="text-xs">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 px-2 pb-safe backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium transition ${
                  active ? 'text-emerald-700' : 'text-slate-500'
                }`}
              >
                <span
                  className={`flex h-7 w-10 items-center justify-center rounded-full text-sm transition ${
                    active ? 'bg-emerald-100' : ''
                  }`}
                >
                  {item.icon}
                </span>
                <span>{item.short}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
