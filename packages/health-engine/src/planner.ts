import type { EquipmentLevel, GoalType } from '@healthy/shared-types';

export interface CalculationAccuracyInfo {
  bmr_accuracy_pct: string;
  tdee_accuracy_pct: string;
  adaptive_accuracy_pct: string;
  note_th: string;
}

/**
 * Evidence-based estimated accuracy ranges for the formulas used in health-engine.
 * Mifflin-St Jeor is validated to predict resting metabolic rate within ±10%
 * for roughly 80-85% of adults; TDEE starts as an estimate and tightens as real
 * weigh-in logs accumulate via Weekly Adaptive Review.
 */
export const CALCULATION_ACCURACY: CalculationAccuracyInfo = {
  bmr_accuracy_pct: '80–85%',
  tdee_accuracy_pct: '75–85%',
  adaptive_accuracy_pct: '90%+',
  note_th:
    'สูตร Mifflin-St Jeor ให้ค่า BMR ใกล้เคียงค่าจริง ±10% ในคนส่วนใหญ่ (80–85%) ส่วน TDEE เริ่มต้นเป็นค่าประมาณการตามไลฟ์สไตล์ (75–85%) และจะแม่นยำขึ้นเป็น 90%+ เมื่อบันทึกน้ำหนักต่อเนื่อง 2–3 สัปดาห์ผ่านระบบ Weekly Adaptive Review',
};

export interface GeneratedExercise {
  exercise_name: string;
  sets: number;
  reps: string;
  rest_sec: number;
  rpe: number;
  sort_order: number;
}

export interface GeneratedWorkoutTemplate {
  day_of_week: number; // 1=Mon .. 7=Sun
  split_name: string;
  exercises: GeneratedExercise[];
}

export interface GeneratedMealTemplate {
  meal_order: number;
  meal_name: string;
  target_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface GenerateWorkoutInput {
  goal_type: GoalType;
  workout_days_per_week: number;
  session_duration_min: number;
  equipment_level: EquipmentLevel;
  /** Optional multi-equipment list (e.g. ['full_gym', 'dumbbell_home', 'cardio_only']) */
  equipment_levels?: EquipmentLevel[];
  schedule_days?: number[];
  injuries?: string[];
}

export interface GenerateMealInput {
  target_calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  meal_count_per_day: number;
  allergies?: string[];
  dietary_restrictions?: string[];
}

function hasInjuryKeyword(injuries: string[], keywords: string[]): boolean {
  const joined = injuries.join(' ').toLowerCase();
  return keywords.some((kw) => joined.includes(kw));
}

function pickDefaultDays(count: number): number[] {
  const safe = Math.max(0, Math.min(7, count));
  const map: Record<number, number[]> = {
    0: [],
    1: [3],
    2: [2, 5],
    3: [1, 3, 5],
    4: [1, 2, 4, 5],
    5: [1, 2, 3, 5, 6],
    6: [1, 2, 3, 4, 5, 6],
    7: [1, 2, 3, 4, 5, 6, 7],
  };
  return map[safe] ?? [1, 3, 5];
}

function pickExercisePool(
  equipment: EquipmentLevel,
  slot: 'push' | 'pull' | 'legs' | 'core' | 'cardio',
  injuries: string[],
): string[] {
  const kneeIssue = hasInjuryKeyword(injuries, ['เข่า', 'knee']);
  const backIssue = hasInjuryKeyword(injuries, ['หลัง', 'back', 'เอว']);
  const shoulderIssue = hasInjuryKeyword(injuries, ['ไหล่', 'shoulder']);

  if (slot === 'cardio') {
    if (kneeIssue) return ['Incline Walk (เดินชันแรงกระแทกต่ำ)', 'Stationary Bike (ปั่นจักรยาน)'];
    return ['Brisk Incline Walk', 'Rowing / Jump Rope Intervals', 'Steady-State Cycling'];
  }

  if (slot === 'core') {
    return backIssue
      ? ['Dead Bug', 'Bird Dog', 'Wall Plank Hold']
      : ['Plank Hold', 'Hanging / Lying Leg Raise', 'Russian Twist'];
  }

  if (equipment === 'cardio_only') {
    return kneeIssue
      ? ['Stationary Bike Zone 2', 'Elliptical Moderate Pace', 'Incline Walk (Low Impact)']
      : ['Treadmill Incline Walk', 'Easy Jogging Intervals', 'Jump Rope / Cycling'];
  }

  if (equipment === 'bodyweight') {
    if (slot === 'push') {
      return shoulderIssue
        ? ['Incline Push-Up', 'Close-Grip Push-Up', 'Tricep Bench Dip (Shallow)']
        : ['Push-Up', 'Diamond Push-Up', 'Pike Push-Up'];
    }
    if (slot === 'pull') {
      return backIssue
        ? ['Doorframe / Towel Row', 'Reverse Snow Angel', 'Scapular Pull Hold']
        : ['Inverted Row', 'Superman Pull', 'Doorframe Row'];
    }
    return kneeIssue
      ? ['Glute Bridge', 'Hamstring Walkout', 'Wall Sit (Shallow Angle)']
      : ['Bodyweight Squat', 'Reverse Lunge', 'Glute Bridge'];
  }

  if (equipment === 'resistance_bands') {
    if (slot === 'push') {
      return shoulderIssue
        ? ['Band Chest Press', 'Band Tricep Pushdown', 'Band Squeeze Press']
        : ['Band Chest Press', 'Band Overhead Press', 'Band Tricep Pushdown'];
    }
    if (slot === 'pull') {
      return ['Band Seated Row', 'Band Lat Pulldown', 'Band Face Pull'];
    }
    return kneeIssue
      ? ['Band Glute Bridge', 'Band Clamshell', 'Band Good Morning (Light)']
      : ['Band Squat', 'Band Romanian Deadlift', 'Band Split Squat'];
  }

  if (equipment === 'kettlebell') {
    if (slot === 'push') {
      return shoulderIssue
        ? ['Kettlebell Floor Press', 'Close-Grip Push-Up', 'Band/KB Tricep Extension']
        : ['Kettlebell Floor Press', 'Kettlebell Overhead Press', 'Push-Up'];
    }
    if (slot === 'pull') {
      return backIssue
        ? ['Chest-Supported KB Row', 'Single-Arm Supported Row', 'Face Pull / Rear Delt Raise']
        : ['Kettlebell Bent-Over Row', 'Kettlebell Gorilla Row', 'Dead Hang / Band Pull-Apart'];
    }
    return kneeIssue
      ? ['Kettlebell Glute Bridge', 'Kettlebell Deadlift (Controlled)', 'Hip Hinge Drill']
      : ['Kettlebell Goblet Squat', 'Kettlebell Swing', 'Kettlebell Reverse Lunge'];
  }

  if (equipment === 'dumbbell_home') {
    if (slot === 'push') {
      return shoulderIssue
        ? ['Neutral-Grip Dumbbell Floor Press', 'Incline DB Press (Low Angle)', 'DB Tricep Kickback']
        : ['Dumbbell Bench / Floor Press', 'Dumbbell Shoulder Press', 'Dumbbell Lateral Raise'];
    }
    if (slot === 'pull') {
      return backIssue
        ? ['Chest-Supported Dumbbell Row', 'DB Rear Delt Fly', 'Dumbbell Bicep Curl']
        : ['One-Arm Dumbbell Row', 'DB Pullover', 'Dumbbell Hammer Curl'];
    }
    return kneeIssue
      ? ['Dumbbell Glute Bridge', 'Dumbbell RDL (Light)', 'Standing Calf Raise']
      : ['Dumbbell Goblet Squat', 'Dumbbell Romanian Deadlift', 'Dumbbell Split Squat'];
  }

  if (equipment === 'barbell_home') {
    if (slot === 'push') {
      return shoulderIssue
        ? ['Close-Grip Barbell Bench Press', 'Incline DB/BB Press', 'Dumbbell Lateral Raise']
        : ['Barbell Bench Press', 'Overhead Barbell Press', 'Push-Up / Dips'];
    }
    if (slot === 'pull') {
      return backIssue
        ? ['Chest-Supported Row', 'Barbell Curl', 'Face Pull']
        : ['Barbell Bent-Over Row', 'Pull-Up / Chin-Up', 'Barbell Curl'];
    }
    return kneeIssue
      ? ['Barbell Hip Thrust', 'Romanian Deadlift (Controlled)', 'Calf Raise']
      : ['Barbell Back Squat', 'Romanian Deadlift', 'Walking Lunge'];
  }

  // full_gym & commercial_basic
  if (slot === 'push') {
    return shoulderIssue
      ? ['Machine Chest Press (Neutral)', 'Cable Fly', 'Cable Tricep Pushdown']
      : ['Dumbbell / Machine Chest Press', 'Overhead Press', 'Cable Tricep Pushdown', 'Lateral Raise'];
  }
  if (slot === 'pull') {
    return backIssue
      ? ['Seated Cable Row (Chest Supported)', 'Lat Pulldown', 'Cable Face Pull', 'Dumbbell Curl']
      : ['Lat Pulldown', 'Seated Cable Row', 'Face Pull', 'Dumbbell Hammer Curl'];
  }
  return kneeIssue
    ? ['Hip Thrust / Glute Bridge Machine', 'Seated Leg Curl', 'Standing Calf Raise']
    : ['Leg Press / Squat', 'Romanian Deadlift', 'Leg Curl', 'Walking Lunge'];
}

function workoutScheme(goal: GoalType): { sets: number; reps: string; rest_sec: number; rpe: number } {
  if (goal === 'bulk') return { sets: 4, reps: '8–10', rest_sec: 90, rpe: 8.5 };
  if (goal === 'cut') return { sets: 3, reps: '10–12', rest_sec: 60, rpe: 8 };
  if (goal === 'recomp') return { sets: 3, reps: '8–12', rest_sec: 75, rpe: 8.5 };
  return { sets: 3, reps: '10–12', rest_sec: 60, rpe: 7.5 };
}

/**
 * Pure trainer function: design a weekly workout plan tailored to equipment,
 * goal, session duration, workout frequency, and injuries.
 */
export function generateWorkoutPlan(input: GenerateWorkoutInput): GeneratedWorkoutTemplate[] {
  const days =
    input.schedule_days && input.schedule_days.length > 0
      ? [...input.schedule_days].sort((a, b) => a - b)
      : pickDefaultDays(input.workout_days_per_week);

  if (days.length === 0) return [];

  const equipmentList: EquipmentLevel[] =
    input.equipment_levels && input.equipment_levels.length > 0
      ? input.equipment_levels
      : [input.equipment_level];
  const hasCardioEquipment = equipmentList.includes('cardio_only');
  const strengthEquipmentList = equipmentList.filter((e) => e !== 'cardio_only');

  const scheme = workoutScheme(input.goal_type);
  const injuries = input.injuries ?? [];
  const shortSession = input.session_duration_min <= 35;
  const setsPerMove = shortSession ? Math.max(2, scheme.sets - 1) : scheme.sets;

  const buildExercises = (
    slots: Array<'push' | 'pull' | 'legs' | 'core' | 'cardio'>,
    dayIdx = 0,
  ): GeneratedExercise[] => {
    const out: GeneratedExercise[] = [];
    const seen = new Set<string>();
    slots.forEach((slot, slotIdx) => {
      const equipForSlot =
        slot === 'cardio' || strengthEquipmentList.length === 0
          ? 'cardio_only'
          : strengthEquipmentList[(dayIdx + slotIdx) % strengthEquipmentList.length]!;
      const pool = pickExercisePool(equipForSlot, slot, injuries);
      const take = shortSession ? 1 : slot === 'core' || slot === 'cardio' ? 1 : 2;
      for (const name of pool.slice(0, take)) {
        if (seen.has(name)) continue;
        seen.add(name);
        out.push({
          exercise_name: name,
          sets: slot === 'cardio' ? 1 : setsPerMove,
          reps: slot === 'cardio' ? `${shortSession ? 15 : 20} นาที` : slot === 'core' ? '30–45 วิ' : scheme.reps,
          rest_sec: slot === 'cardio' ? 0 : scheme.rest_sec,
          rpe: slot === 'cardio' ? 6.5 : scheme.rpe,
          sort_order: out.length,
        });
      }
    });
    return out;
  };

  if (strengthEquipmentList.length === 0 && hasCardioEquipment) {
    return days.map((day, idx) => ({
      day_of_week: day,
      split_name: idx % 2 === 0 ? 'Cardio Conditioning + Core' : 'Zone 2 Cardio + Mobility',
      exercises: buildExercises(['cardio', 'core'], idx),
    }));
  }

  type Slot = 'push' | 'pull' | 'legs' | 'core' | 'cardio';
  const withCardio = (slots: Slot[]): Slot[] =>
    hasCardioEquipment && !slots.includes('cardio') ? [...slots, 'cardio'] : slots;

  if (days.length <= 3) {
    return days.map((day, idx) => ({
      day_of_week: day,
      split_name: `Full Body ${String.fromCharCode(65 + idx)}`,
      exercises: buildExercises(withCardio(['push', 'pull', 'legs', 'core']), idx),
    }));
  }

  if (days.length === 4) {
    const pattern: Array<{ name: string; slots: Array<'push' | 'pull' | 'legs' | 'core'> }> = [
      { name: 'Upper Body A (Push Focus)', slots: ['push', 'pull', 'core'] },
      { name: 'Lower Body A', slots: ['legs', 'core'] },
      { name: 'Upper Body B (Pull Focus)', slots: ['pull', 'push', 'core'] },
      { name: 'Lower Body B + Conditioning', slots: ['legs', 'core'] },
    ];
    return days.map((day, idx) => {
      const p = pattern[idx % pattern.length]!;
      return {
        day_of_week: day,
        split_name: p.name,
        exercises: buildExercises(withCardio(p.slots), idx),
      };
    });
  }

  const pplPattern: Array<{ name: string; slots: Array<'push' | 'pull' | 'legs' | 'core' | 'cardio'> }> = [
    { name: 'Push (อก / ไหล่ / หลังแขน)', slots: ['push', 'core'] },
    { name: 'Pull (หลัง / หน้าแขน)', slots: ['pull', 'core'] },
    { name: 'Legs (ขา / สะโพก)', slots: ['legs', 'core'] },
    { name: 'Upper Body Conditioning', slots: ['push', 'pull'] },
    { name: 'Lower Body & Cardio', slots: ['legs', 'cardio'] },
    { name: 'Active Cardio & Core', slots: ['cardio', 'core'] },
  ];

  return days.map((day, idx) => {
    const p = pplPattern[idx % pplPattern.length]!;
    return {
      day_of_week: day,
      split_name: p.name,
      exercises: buildExercises(withCardio(p.slots), idx),
    };
  });
}

/**
 * Pure trainer function: split daily target calories & macros into balanced Thai-friendly meals.
 */
export function generateMealPlan(input: GenerateMealInput): GeneratedMealTemplate[] {
  const count = Math.max(1, Math.min(8, input.meal_count_per_day));
  const allergyText = (input.allergies ?? []).join(' ').toLowerCase();
  const dietText = (input.dietary_restrictions ?? []).join(' ').toLowerCase();
  const vegetarian = dietText.includes('มังสวิรัติ') || dietText.includes('เจ') || dietText.includes('veg');
  const dairyFree = allergyText.includes('นม') || allergyText.includes('milk') || allergyText.includes('dairy');

  const templates = vegetarian
    ? [
        'ข้าวโอ๊ต + เต้าหู้นึ่ง/นมถั่วเหลือง',
        'ข้าวกล้อง + ผัดเต้าหู้เห็ดรวม',
        'สลัดควินัว + ถั่วลูกไก่และไข่ต้ม',
        dairyFree ? 'โปรตีนพืชปั่น + กล้วยหอม' : 'กรีกโยเกิร์ต + ผลไม้และถั่ว',
      ]
    : [
        'ข้าวต้ม/โจ๊กไข่ขาว + อกไก่สับ',
        'ข้าวกล้อง + อกไก่ย่างหรือผัดกะเพราคลีน',
        'ข้าวไรซ์เบอร์รี่ + ปลา/เนื้อไม่ติดมัน + ผักลวก',
        dairyFree ? 'ไข่ต้ม 2 ฟอง + กล้วย/ถั่วอัลมอนด์' : 'เวย์/กรีกโยเกิร์ต + ผลไม้',
      ];

  const meals: GeneratedMealTemplate[] = [];
  let usedKcal = 0;
  let usedP = 0;
  let usedC = 0;
  let usedF = 0;

  for (let i = 0; i < count; i++) {
    const isLast = i === count - 1;
    const weight = count === 4 && i === 3 ? 0.16 : count === 4 ? 0.28 : 1 / count;
    const kcal = isLast ? Math.max(0, input.target_calories - usedKcal) : Math.round(input.target_calories * weight);
    const p = isLast ? Math.max(0, input.protein_g - usedP) : Math.round(input.protein_g * weight);
    const c = isLast ? Math.max(0, input.carbs_g - usedC) : Math.round(input.carbs_g * weight);
    const f = isLast ? Math.max(0, input.fat_g - usedF) : Math.round(input.fat_g * weight);

    usedKcal += kcal;
    usedP += p;
    usedC += c;
    usedF += f;

    meals.push({
      meal_order: i + 1,
      meal_name: templates[i % templates.length] ?? `มื้อที่ ${i + 1}`,
      target_kcal: kcal,
      protein_g: p,
      carbs_g: c,
      fat_g: f,
    });
  }

  return meals;
}
