import type { EquipmentLevel, WorkoutExercise } from '@healthy/shared-types';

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

export type ExerciseCategory = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core' | 'cardio';

export const EXERCISE_CATEGORIES: Array<{ value: ExerciseCategory | 'all'; label: string }> = [
  { value: 'all', label: 'ทั้งหมด' },
  { value: 'chest', label: 'อก' },
  { value: 'back', label: 'หลัง' },
  { value: 'shoulders', label: 'ไหล่' },
  { value: 'arms', label: 'แขน' },
  { value: 'legs', label: 'ขา/สะโพก' },
  { value: 'core', label: 'แกนกลาง' },
  { value: 'cardio', label: 'คาร์ดิโอ' },
];

export interface ExerciseLibraryItem {
  name: string;
  category: ExerciseCategory;
  equipment: EquipmentLevel[];
  defaultSets: number;
  defaultReps: string;
  defaultRestSec: number;
  met: number;
}

export const EXERCISE_LIBRARY: ExerciseLibraryItem[] = [
  // Chest
  { name: 'Barbell Bench Press', category: 'chest', equipment: ['full_gym', 'barbell_home'], defaultSets: 4, defaultReps: '8–10', defaultRestSec: 90, met: 5.5 },
  { name: 'Dumbbell Bench Press', category: 'chest', equipment: ['full_gym', 'commercial_basic', 'dumbbell_home'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 75, met: 5.2 },
  { name: 'Incline Dumbbell Press', category: 'chest', equipment: ['full_gym', 'commercial_basic', 'dumbbell_home'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 75, met: 5.2 },
  { name: 'Machine Chest Press', category: 'chest', equipment: ['full_gym', 'commercial_basic'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 60, met: 4.5 },
  { name: 'Cable Fly', category: 'chest', equipment: ['full_gym', 'commercial_basic'], defaultSets: 3, defaultReps: '12–15', defaultRestSec: 60, met: 4.0 },
  { name: 'Push-Up', category: 'chest', equipment: ['bodyweight', 'dumbbell_home'], defaultSets: 3, defaultReps: '10–15', defaultRestSec: 60, met: 5.0 },
  { name: 'Incline Push-Up', category: 'chest', equipment: ['bodyweight'], defaultSets: 3, defaultReps: '12–15', defaultRestSec: 60, met: 4.2 },
  { name: 'Band Chest Press', category: 'chest', equipment: ['resistance_bands'], defaultSets: 3, defaultReps: '12–15', defaultRestSec: 60, met: 4.2 },
  { name: 'Kettlebell Floor Press', category: 'chest', equipment: ['kettlebell'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 75, met: 5.0 },

  // Back
  { name: 'Lat Pulldown', category: 'back', equipment: ['full_gym', 'commercial_basic'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 75, met: 4.8 },
  { name: 'Seated Cable Row', category: 'back', equipment: ['full_gym', 'commercial_basic'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 75, met: 4.8 },
  { name: 'Barbell Bent-Over Row', category: 'back', equipment: ['full_gym', 'barbell_home'], defaultSets: 4, defaultReps: '8–10', defaultRestSec: 90, met: 5.8 },
  { name: 'One-Arm Dumbbell Row', category: 'back', equipment: ['full_gym', 'commercial_basic', 'dumbbell_home'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 60, met: 5.0 },
  { name: 'Chest-Supported Dumbbell Row', category: 'back', equipment: ['full_gym', 'dumbbell_home'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 60, met: 4.8 },
  { name: 'Pull-Up / Chin-Up', category: 'back', equipment: ['full_gym', 'bodyweight', 'barbell_home'], defaultSets: 3, defaultReps: '6–10', defaultRestSec: 90, met: 6.0 },
  { name: 'Inverted Row', category: 'back', equipment: ['bodyweight'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 60, met: 4.8 },
  { name: 'Band Seated Row', category: 'back', equipment: ['resistance_bands'], defaultSets: 3, defaultReps: '12–15', defaultRestSec: 60, met: 4.0 },
  { name: 'Kettlebell Gorilla Row', category: 'back', equipment: ['kettlebell'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 75, met: 5.5 },

  // Shoulders
  { name: 'Dumbbell Shoulder Press', category: 'shoulders', equipment: ['full_gym', 'commercial_basic', 'dumbbell_home'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 75, met: 5.0 },
  { name: 'Overhead Barbell Press', category: 'shoulders', equipment: ['full_gym', 'barbell_home'], defaultSets: 4, defaultReps: '8–10', defaultRestSec: 90, met: 5.5 },
  { name: 'Dumbbell Lateral Raise', category: 'shoulders', equipment: ['full_gym', 'commercial_basic', 'dumbbell_home'], defaultSets: 3, defaultReps: '12–15', defaultRestSec: 45, met: 3.8 },
  { name: 'Face Pull', category: 'shoulders', equipment: ['full_gym', 'commercial_basic', 'resistance_bands'], defaultSets: 3, defaultReps: '12–15', defaultRestSec: 45, met: 3.8 },
  { name: 'Kettlebell Overhead Press', category: 'shoulders', equipment: ['kettlebell'], defaultSets: 3, defaultReps: '8–12', defaultRestSec: 75, met: 5.2 },

  // Arms
  { name: 'Dumbbell Bicep Curl', category: 'arms', equipment: ['full_gym', 'commercial_basic', 'dumbbell_home'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 45, met: 3.8 },
  { name: 'Dumbbell Hammer Curl', category: 'arms', equipment: ['full_gym', 'commercial_basic', 'dumbbell_home'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 45, met: 3.8 },
  { name: 'Cable Tricep Pushdown', category: 'arms', equipment: ['full_gym', 'commercial_basic'], defaultSets: 3, defaultReps: '12–15', defaultRestSec: 45, met: 3.8 },
  { name: 'Tricep Bench Dip', category: 'arms', equipment: ['bodyweight', 'dumbbell_home'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 60, met: 4.5 },

  // Legs & Glutes
  { name: 'Barbell Back Squat', category: 'legs', equipment: ['full_gym', 'barbell_home'], defaultSets: 4, defaultReps: '8–10', defaultRestSec: 90, met: 6.2 },
  { name: 'Leg Press', category: 'legs', equipment: ['full_gym', 'commercial_basic'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 90, met: 5.5 },
  { name: 'Dumbbell Goblet Squat', category: 'legs', equipment: ['full_gym', 'commercial_basic', 'dumbbell_home', 'kettlebell'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 75, met: 5.8 },
  { name: 'Bodyweight Squat', category: 'legs', equipment: ['bodyweight'], defaultSets: 3, defaultReps: '15–20', defaultRestSec: 45, met: 5.0 },
  { name: 'Romanian Deadlift', category: 'legs', equipment: ['full_gym', 'barbell_home', 'dumbbell_home'], defaultSets: 3, defaultReps: '10–12', defaultRestSec: 75, met: 5.8 },
  { name: 'Walking Lunge', category: 'legs', equipment: ['full_gym', 'dumbbell_home', 'bodyweight'], defaultSets: 3, defaultReps: '10 / ข้าง', defaultRestSec: 60, met: 5.8 },
  { name: 'Hip Thrust / Glute Bridge', category: 'legs', equipment: ['full_gym', 'barbell_home', 'dumbbell_home', 'bodyweight'], defaultSets: 3, defaultReps: '12–15', defaultRestSec: 60, met: 4.8 },
  { name: 'Seated Leg Curl', category: 'legs', equipment: ['full_gym', 'commercial_basic'], defaultSets: 3, defaultReps: '12–15', defaultRestSec: 60, met: 4.2 },
  { name: 'Kettlebell Swing', category: 'legs', equipment: ['kettlebell'], defaultSets: 3, defaultReps: '15', defaultRestSec: 60, met: 7.5 },
  { name: 'Standing Calf Raise', category: 'legs', equipment: ['full_gym', 'commercial_basic', 'dumbbell_home', 'bodyweight'], defaultSets: 3, defaultReps: '15–20', defaultRestSec: 45, met: 3.5 },

  // Core
  { name: 'Plank Hold', category: 'core', equipment: ['bodyweight', 'full_gym', 'dumbbell_home'], defaultSets: 3, defaultReps: '45 วิ', defaultRestSec: 45, met: 3.8 },
  { name: 'Dead Bug', category: 'core', equipment: ['bodyweight'], defaultSets: 3, defaultReps: '10 / ข้าง', defaultRestSec: 45, met: 3.5 },
  { name: 'Hanging / Lying Leg Raise', category: 'core', equipment: ['full_gym', 'bodyweight'], defaultSets: 3, defaultReps: '12–15', defaultRestSec: 45, met: 4.2 },
  { name: 'Russian Twist', category: 'core', equipment: ['bodyweight', 'dumbbell_home', 'kettlebell'], defaultSets: 3, defaultReps: '20', defaultRestSec: 45, met: 4.0 },

  // Cardio
  { name: 'Treadmill Incline Walk', category: 'cardio', equipment: ['cardio_only', 'full_gym', 'commercial_basic'], defaultSets: 1, defaultReps: '25 นาที', defaultRestSec: 0, met: 6.0 },
  { name: 'Easy Jogging (ลู่วิ่ง)', category: 'cardio', equipment: ['cardio_only', 'full_gym', 'commercial_basic'], defaultSets: 1, defaultReps: '20 นาที', defaultRestSec: 0, met: 7.5 },
  { name: 'Stationary Bike Zone 2', category: 'cardio', equipment: ['cardio_only', 'full_gym', 'commercial_basic'], defaultSets: 1, defaultReps: '25 นาที', defaultRestSec: 0, met: 6.5 },
  { name: 'Elliptical Moderate Pace', category: 'cardio', equipment: ['cardio_only', 'full_gym', 'commercial_basic'], defaultSets: 1, defaultReps: '20 นาที', defaultRestSec: 0, met: 5.5 },
  { name: 'Jump Rope Intervals', category: 'cardio', equipment: ['cardio_only', 'bodyweight'], defaultSets: 1, defaultReps: '15 นาที', defaultRestSec: 0, met: 9.0 },
];

/**
 * Estimates calories burned using MET × bodyWeightKg × durationHours.
 */
export function estimateExerciseCalories(
  exerciseName: string,
  sets: number,
  reps: string,
  restSec: number,
  bodyWeightKg: number | null,
): number {
  const bw = bodyWeightKg && bodyWeightKg > 30 ? bodyWeightKg : 65;
  const n = exerciseName.toLowerCase();

  // Try exact/partial library match for MET
  const libMatch = EXERCISE_LIBRARY.find(
    (item) => n.includes(item.name.toLowerCase()) || item.name.toLowerCase().includes(n),
  );

  let met = libMatch?.met ?? 4.8;
  if (!libMatch) {
    if (n.includes('jog') || n.includes('run') || n.includes('jump rope')) met = 8.0;
    else if (n.includes('bike') || n.includes('walk') || n.includes('cardio') || n.includes('elliptical') || n.includes('rowing')) met = 6.0;
    else if (n.includes('squat') || n.includes('deadlift') || n.includes('lunge') || n.includes('swing')) met = 5.8;
    else if (n.includes('plank') || n.includes('bug') || n.includes('bird dog')) met = 3.6;
  }

  let totalMinutes: number;
  const minMatch = reps.match(/(\d+)\s*นาที/);
  if (minMatch) {
    totalMinutes = Number(minMatch[1]) * Math.max(1, sets);
  } else {
    const secMatch = reps.match(/(\d+)(?:\s*[–-]\s*(\d+))?\s*วิ/);
    const activeSecPerSet = secMatch ? Number(secMatch[2] ?? secMatch[1]) : 45;
    const totalSec = Math.max(1, sets) * (activeSecPerSet + Math.max(0, restSec));
    totalMinutes = Math.max(2, totalSec / 60);
  }

  // Weight-training active + rest effective factor (MET already averages rest periods lightly)
  const kcal = met * bw * (totalMinutes / 60) * (minMatch ? 1 : 0.78);
  return Math.max(5, Math.round(kcal));
}

export function estimateWorkoutCalories(
  exercises: Pick<WorkoutExercise, 'exercise_name' | 'sets' | 'reps' | 'rest_sec'>[],
  bodyWeightKg: number | null,
): number {
  return exercises.reduce(
    (sum, ex) =>
      sum + estimateExerciseCalories(ex.exercise_name, ex.sets, ex.reps, ex.rest_sec, bodyWeightKg),
    0,
  );
}

export interface SmartwatchActivityPreset {
  id: string;
  label: string;
  defaultDurationMin: number;
  met: number;
}

export const SMARTWATCH_ACTIVITIES: SmartwatchActivityPreset[] = [
  { id: 'outdoor_walk', label: 'เดินกลางแจ้ง (Outdoor Walk)', defaultDurationMin: 30, met: 3.5 },
  { id: 'indoor_walk', label: 'เดินในร่ม / ลู่วิ่ง (Indoor Walk)', defaultDurationMin: 30, met: 3.3 },
  { id: 'outdoor_run', label: 'วิ่งกลางแจ้ง (Outdoor Run)', defaultDurationMin: 30, met: 8.5 },
  { id: 'indoor_run', label: 'วิ่งลู่วิ่ง (Indoor Run)', defaultDurationMin: 30, met: 8.0 },
  { id: 'outdoor_cycling', label: 'ปั่นจักรยานกลางแจ้ง (Outdoor Cycling)', defaultDurationMin: 40, met: 7.5 },
  { id: 'indoor_cycling', label: 'ปั่นจักรยานในร่ม (Indoor Cycling)', defaultDurationMin: 30, met: 7.0 },
  { id: 'swimming', label: 'ว่ายน้ำ (Swimming)', defaultDurationMin: 30, met: 7.0 },
  { id: 'strength', label: 'เวทเทรนนิ่ง (Strength Training)', defaultDurationMin: 45, met: 5.0 },
  { id: 'hiit', label: 'HIIT', defaultDurationMin: 20, met: 9.0 },
  { id: 'yoga', label: 'โยคะ / พิลาทิส (Yoga / Pilates)', defaultDurationMin: 30, met: 3.0 },
  { id: 'elliptical', label: 'เดินเครื่อง Elliptical', defaultDurationMin: 30, met: 5.5 },
  { id: 'rowing', label: 'พายเรือ (Rowing)', defaultDurationMin: 25, met: 7.0 },
  { id: 'stair_stepper', label: 'ขึ้นบันได / Stair Stepper', defaultDurationMin: 20, met: 8.0 },
  { id: 'hiking', label: 'เดินป่า (Hiking)', defaultDurationMin: 60, met: 6.0 },
  { id: 'badminton', label: 'แบดมินตัน (Badminton)', defaultDurationMin: 45, met: 5.5 },
  { id: 'football', label: 'ฟุตบอล (Football / Soccer)', defaultDurationMin: 60, met: 7.5 },
  { id: 'basketball', label: 'บาสเกตบอล (Basketball)', defaultDurationMin: 45, met: 6.5 },
  { id: 'dance', label: 'เต้น / แอโรบิก (Dance / Aerobics)', defaultDurationMin: 30, met: 5.5 },
  { id: 'boxing', label: 'ชกมวย / มวยไทย (Boxing / Muay Thai)', defaultDurationMin: 30, met: 8.5 },
  { id: 'jump_rope', label: 'กระโดดเชือก (Jump Rope)', defaultDurationMin: 15, met: 9.5 },
  { id: 'stretching', label: 'ยืดเหยียด / คูลดาวน์ (Cooldown / Stretching)', defaultDurationMin: 15, met: 2.3 },
  { id: 'housework', label: 'งานบ้าน / เดินทั่วไป (Housework / Errands)', defaultDurationMin: 30, met: 3.0 },
];

export function estimateSmartwatchCalories(
  met: number,
  durationMin: number,
  bodyWeightKg: number | null,
): number {
  const bw = bodyWeightKg && bodyWeightKg > 30 ? bodyWeightKg : 65;
  const mins = Math.max(1, durationMin);
  return Math.max(5, Math.round(met * bw * (mins / 60)));
}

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
