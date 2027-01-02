'use client';

export type MascotPose = 'hero' | 'eat' | 'workout' | 'meditate' | 'run';

interface MascotProps {
  pose: MascotPose;
  alt?: string;
  className?: string;
  imgClassName?: string;
  framed?: boolean;
}

const MASCOT_SRC: Record<MascotPose, string> = {
  hero: '/brand/mascot-hero.jpg',
  eat: '/brand/mascot-eat.jpg',
  workout: '/brand/mascot-workout.jpg',
  meditate: '/brand/mascot-meditate.jpg',
  run: '/brand/mascot-run.jpg',
};

const MASCOT_ALT: Record<MascotPose, string> = {
  hero: 'มาสคอต PuenKhumKal ถือดัมเบลและชามสลัด',
  eat: 'มาสคอต PuenKhumKal กำลังกินสลัดอย่างมีความสุข',
  workout: 'มาสคอต PuenKhumKal กำลังยืดเหยียดออกกำลังกาย',
  meditate: 'มาสคอต PuenKhumKal กำลังนั่งสมาธิอย่างผ่อนคลาย',
  run: 'มาสคอต PuenKhumKal กำลังวิ่งออกกำลังกายอย่างสดใส',
};

export function Mascot({
  pose,
  alt,
  className = '',
  imgClassName = '',
  framed = false,
}: MascotProps) {
  const src = MASCOT_SRC[pose];
  const label = alt ?? MASCOT_ALT[pose];

  if (framed) {
    return (
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-3xl border border-[#E3D9C9] bg-[#FAF6EF] ${className}`}
      >
        <img
          src={src}
          alt={label}
          className={`h-full w-full object-contain ${imgClassName}`}
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={label}
      className={`select-none object-contain ${className} ${imgClassName}`}
      loading="lazy"
    />
  );
}
