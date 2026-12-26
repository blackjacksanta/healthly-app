export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'core';

export const MUSCLE_LABELS_TH: Record<MuscleGroup, string> = {
  chest: 'หน้าอก',
  back: 'หลัง',
  shoulders: 'หัวไหล่',
  biceps: 'แขนหน้า',
  triceps: 'หลังแขน',
  quads: 'ต้นขาด้านหน้า',
  hamstrings: 'ต้นขาด้านหลัง',
  glutes: 'สะโพก/ก้น',
  calves: 'น่อง',
  core: 'แกนกลางลำตัว',
};

export interface ExerciseInsight {
  muscles: MuscleGroup[];
  weight_range: string;
}

/**
 * Infers target muscle groups and a safe starter working weight range
 * scaled from the user's current body weight (when available).
 */
export function getExerciseInsight(exerciseName: string, bodyWeightKg: number | null): ExerciseInsight {
  const n = exerciseName.toLowerCase();
  const bw = bodyWeightKg && bodyWeightKg > 30 ? bodyWeightKg : 65;

  const r = (minRatio: number, maxRatio: number, unit = 'kg') => {
    const low = Math.max(2, Math.round((bw * minRatio) / 2) * 2);
    const high = Math.max(low + 2, Math.round((bw * maxRatio) / 2) * 2);
    return `${low}–${high} ${unit}`;
  };

  if (n.includes('bike') || n.includes('walk') || n.includes('jog') || n.includes('elliptical') || n.includes('cardio') || n.includes('rope') || n.includes('rowing')) {
    return {
      muscles: ['quads', 'hamstrings', 'calves', 'core'],
      weight_range: 'ความหนัก Zone 2–3 (RPE 6–7)',
    };
  }

  if (n.includes('plank') || n.includes('dead bug') || n.includes('bird dog') || n.includes('leg raise') || n.includes('twist')) {
    return {
      muscles: ['core'],
      weight_range: 'น้ำหนักตัว (Bodyweight)',
    };
  }

  if (n.includes('push-up') || n.includes('push up') || n.includes('dip')) {
    return {
      muscles: ['chest', 'triceps', 'shoulders'],
      weight_range: 'น้ำหนักตัว (Bodyweight)',
    };
  }

  if (n.includes('band ')) {
    const muscles: MuscleGroup[] = n.includes('row') || n.includes('pull')
      ? ['back', 'biceps']
      : n.includes('press')
        ? ['chest', 'shoulders', 'triceps']
        : n.includes('squat') || n.includes('rdl') || n.includes('glute') || n.includes('deadlift')
          ? ['quads', 'glutes', 'hamstrings']
          : ['shoulders', 'core'];
    return {
      muscles,
      weight_range: 'ยางยืดแรงต้านระดับกลาง–สูง',
    };
  }

  if (n.includes('bench press') || n.includes('chest press') || n.includes('floor press') || n.includes('fly')) {
    if (n.includes('dumbbell') || n.includes('db') || n.includes('kettlebell')) {
      return { muscles: ['chest', 'shoulders', 'triceps'], weight_range: r(0.12, 0.22, 'kg / ข้าง') };
    }
    return { muscles: ['chest', 'shoulders', 'triceps'], weight_range: r(0.35, 0.55, 'kg (รวมบาร์/เครื่อง)') };
  }

  if (n.includes('overhead press') || n.includes('shoulder press')) {
    if (n.includes('dumbbell') || n.includes('db') || n.includes('kettlebell')) {
      return { muscles: ['shoulders', 'triceps', 'core'], weight_range: r(0.08, 0.16, 'kg / ข้าง') };
    }
    return { muscles: ['shoulders', 'triceps', 'core'], weight_range: r(0.25, 0.4, 'kg') };
  }

  if (n.includes('lateral raise')) {
    return { muscles: ['shoulders'], weight_range: '3–8 kg / ข้าง' };
  }

  if (n.includes('tricep')) {
    return { muscles: ['triceps'], weight_range: r(0.12, 0.25, 'kg') };
  }

  if (n.includes('curl') && !n.includes('leg curl')) {
    return { muscles: ['biceps'], weight_range: r(0.08, 0.15, 'kg / ข้าง') };
  }

  if (n.includes('face pull') || n.includes('rear delt')) {
    return { muscles: ['shoulders', 'back'], weight_range: r(0.12, 0.25, 'kg') };
  }

  if (n.includes('lat pulldown') || n.includes('pull-up') || n.includes('chin-up') || n.includes('inverted row')) {
    return {
      muscles: ['back', 'biceps'],
      weight_range: n.includes('pull-up') || n.includes('chin-up') || n.includes('inverted')
        ? 'น้ำหนักตัว (Bodyweight)'
        : r(0.4, 0.65, 'kg'),
    };
  }

  if (n.includes('row') || n.includes('pullover')) {
    if (n.includes('dumbbell') || n.includes('one-arm') || n.includes('kb') || n.includes('kettlebell')) {
      return { muscles: ['back', 'biceps', 'core'], weight_range: r(0.15, 0.28, 'kg / ข้าง') };
    }
    return { muscles: ['back', 'biceps'], weight_range: r(0.35, 0.6, 'kg') };
  }

  if (n.includes('hip thrust') || n.includes('glute bridge')) {
    return {
      muscles: ['glutes', 'hamstrings'],
      weight_range: n.includes('barbell') || n.includes('machine') ? r(0.5, 0.85, 'kg') : r(0.15, 0.3, 'kg'),
    };
  }

  if (n.includes('leg curl')) {
    return { muscles: ['hamstrings'], weight_range: r(0.25, 0.45, 'kg') };
  }

  if (n.includes('calf')) {
    return { muscles: ['calves'], weight_range: r(0.25, 0.5, 'kg') };
  }

  if (n.includes('romanian') || n.includes('rdl') || n.includes('deadlift') || n.includes('swing')) {
    return {
      muscles: ['hamstrings', 'glutes', 'back', 'core'],
      weight_range: n.includes('dumbbell') || n.includes('kettlebell') ? r(0.15, 0.28, 'kg / ข้าง') : r(0.45, 0.8, 'kg'),
    };
  }

  if (n.includes('leg press')) {
    return { muscles: ['quads', 'glutes', 'hamstrings'], weight_range: r(0.8, 1.3, 'kg') };
  }

  if (n.includes('squat') || n.includes('lunge')) {
    if (n.includes('bodyweight') || n.includes('wall sit')) {
      return { muscles: ['quads', 'glutes'], weight_range: 'น้ำหนักตัว (Bodyweight)' };
    }
    if (n.includes('goblet') || n.includes('dumbbell') || n.includes('kettlebell')) {
      return { muscles: ['quads', 'glutes', 'core'], weight_range: r(0.15, 0.28, 'kg') };
    }
    return { muscles: ['quads', 'glutes', 'hamstrings', 'core'], weight_range: r(0.5, 0.85, 'kg') };
  }

  return {
    muscles: ['core'],
    weight_range: r(0.1, 0.25, 'kg (เริ่มต้นเบาๆ)'),
  };
}
