'use client';

import { useEffect, useState } from 'react';
import { formatBangkokDateTime } from '@/lib/date';

/**
 * Compact realtime date & clock badge (Asia/Bangkok, UTC+7) for the top-right header.
 * Renders blank until mounted to avoid SSR/client hydration mismatches.
 */
export function RealtimeClock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!now) return null;

  const { dateText, timeText } = formatBangkokDateTime(now);

  return (
    <div
      className="flex flex-col items-end justify-center leading-tight text-right select-none"
      aria-label={`เวลาปัจจุบัน ${dateText} ${timeText}`}
    >
      <span className="text-[10px] font-medium text-[#5C6B64] whitespace-nowrap">
        {dateText}
      </span>
      <span className="text-[11px] font-semibold tabular-nums text-[#2D5A47] whitespace-nowrap">
        {timeText}
      </span>
    </div>
  );
}
