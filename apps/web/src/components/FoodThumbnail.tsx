'use client';

import { useState } from 'react';
import { IconUtensils } from '@/components/Icons';
import { getFoodPhotoUrl } from '@/lib/foodImages';

interface FoodThumbnailProps {
  name: string;
  category?: string;
  className?: string;
}

export function FoodThumbnail({ name, category, className = 'h-16 w-16' }: FoodThumbnailProps) {
  const [failed, setFailed] = useState(false);
  const src = getFoodPhotoUrl(name, category);

  if (failed) {
    return (
      <div
        className={`${className} flex shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-100 text-zinc-400`}
      >
        <IconUtensils className="h-5 w-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${className} shrink-0 rounded-lg border border-zinc-200 bg-zinc-100 object-cover`}
    />
  );
}
