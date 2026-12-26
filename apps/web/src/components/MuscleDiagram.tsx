import type { MuscleGroup } from '@/lib/exerciseMeta';

interface MuscleDiagramProps {
  muscles: MuscleGroup[];
  compact?: boolean;
}

const ACTIVE_COLOR = '#0F766E';
const BASE_COLOR = '#E4E4E7';
const OUTLINE_COLOR = '#A1A1AA';

/**
 * Minimalist anatomical Front & Back body diagram highlighting targeted muscle groups.
 */
export function MuscleDiagram({ muscles, compact = false }: MuscleDiagramProps) {
  const has = (m: MuscleGroup) => (muscles.includes(m) ? ACTIVE_COLOR : BASE_COLOR);
  const sizeClass = compact ? 'h-14 w-auto' : 'h-40 w-auto';

  return (
    <div className={`inline-flex items-center justify-center ${compact ? 'gap-1.5' : 'gap-6'}`}>
      {/* FRONT VIEW */}
      <div className="flex flex-col items-center">
        <svg viewBox="0 0 100 190" className={sizeClass} aria-label="กล้ามเนื้อด้านหน้า">
          {/* Head & Neck */}
          <circle cx="50" cy="18" r="10" fill={BASE_COLOR} stroke={OUTLINE_COLOR} strokeWidth="1" />
          <rect x="45" y="28" width="10" height="8" rx="3" fill={BASE_COLOR} />

          {/* Shoulders */}
          <ellipse cx="29" cy="44" rx="8" ry="6" fill={has('shoulders')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
          <ellipse cx="71" cy="44" rx="8" ry="6" fill={has('shoulders')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />

          {/* Chest */}
          <path d="M35 38 L50 38 L50 57 L35 55 Z" fill={has('chest')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
          <path d="M50 38 L65 38 L65 55 L50 57 Z" fill={has('chest')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />

          {/* Core / Abs */}
          <rect x="38" y="57" width="24" height="33" rx="4" fill={has('core')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />

          {/* Biceps / Arms */}
          <rect x="19" y="50" width="9" height="26" rx="4" fill={has('biceps')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
          <rect x="72" y="50" width="9" height="26" rx="4" fill={has('biceps')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
          <rect x="16" y="77" width="8" height="24" rx="4" fill={BASE_COLOR} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
          <rect x="76" y="77" width="8" height="24" rx="4" fill={BASE_COLOR} stroke={OUTLINE_COLOR} strokeWidth="0.75" />

          {/* Quads */}
          <path d="M35 91 L49 91 L47 136 L34 136 Z" fill={has('quads')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
          <path d="M51 91 L65 91 L66 136 L53 136 Z" fill={has('quads')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />

          {/* Calves (front lower leg) */}
          <rect x="35" y="139" width="11" height="36" rx="4" fill={has('calves')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
          <rect x="54" y="139" width="11" height="36" rx="4" fill={has('calves')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
        </svg>
        {!compact && <span className="mt-1 text-[11px] font-medium text-zinc-500">ด้านหน้า</span>}
      </div>

      {/* BACK VIEW */}
      <div className="flex flex-col items-center">
        <svg viewBox="0 0 100 190" className={sizeClass} aria-label="กล้ามเนื้อด้านหลัง">
          {/* Head & Neck */}
          <circle cx="50" cy="18" r="10" fill={BASE_COLOR} stroke={OUTLINE_COLOR} strokeWidth="1" />
          <rect x="45" y="28" width="10" height="8" rx="3" fill={BASE_COLOR} />

          {/* Rear Shoulders */}
          <ellipse cx="29" cy="44" rx="8" ry="6" fill={has('shoulders')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
          <ellipse cx="71" cy="44" rx="8" ry="6" fill={has('shoulders')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />

          {/* Back / Lats */}
          <path d="M33 38 L67 38 L62 82 L38 82 Z" fill={has('back')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />

          {/* Triceps */}
          <rect x="19" y="50" width="9" height="26" rx="4" fill={has('triceps')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
          <rect x="72" y="50" width="9" height="26" rx="4" fill={has('triceps')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
          <rect x="16" y="77" width="8" height="24" rx="4" fill={BASE_COLOR} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
          <rect x="76" y="77" width="8" height="24" rx="4" fill={BASE_COLOR} stroke={OUTLINE_COLOR} strokeWidth="0.75" />

          {/* Glutes */}
          <path d="M35 83 L50 83 L50 102 L34 100 Z" fill={has('glutes')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
          <path d="M50 83 L65 83 L66 100 L50 102 Z" fill={has('glutes')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />

          {/* Hamstrings */}
          <path d="M35 103 L49 103 L47 136 L34 136 Z" fill={has('hamstrings')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
          <path d="M51 103 L65 103 L66 136 L53 136 Z" fill={has('hamstrings')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />

          {/* Calves */}
          <rect x="35" y="139" width="11" height="36" rx="4" fill={has('calves')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
          <rect x="54" y="139" width="11" height="36" rx="4" fill={has('calves')} stroke={OUTLINE_COLOR} strokeWidth="0.75" />
        </svg>
        {!compact && <span className="mt-1 text-[11px] font-medium text-zinc-500">ด้านหลัง</span>}
      </div>
    </div>
  );
}
