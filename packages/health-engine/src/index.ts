import type {
  ActivityLevel,
  BiologicalSex,
  BmiCategoryAsian,
  DailyLog,
  GoalType,
  HealthMetrics,
  MacroTargets,
  MealRebalanceInput,
  MealRebalanceResult,
  WeeklyReviewResult,
} from '@healthy/shared-types';

export {
  CALCULATION_ACCURACY,
  generateMealPlan,
  generateWorkoutPlan,
  type CalculationAccuracyInfo,
  type GenerateMealInput,
  type GenerateWorkoutInput,
  type GeneratedExercise,
  type GeneratedMealTemplate,
  type GeneratedWorkoutTemplate,
} from './planner.js';

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  desk_walk: 1.28,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const GOAL_CALORIE_MULTIPLIERS: Record<GoalType, number> = {
  cut: 0.82,
  bulk: 1.12,
  maintain: 1.0,
  recomp: 0.95,
};

const MIN_SAFE_CALORIES: Record<BiologicalSex, number> = {
  male: 1500,
  female: 1200,
};

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Calculate completed age in years from YYYY-MM-DD birth date.
 */
export function calculateAge(birthDate: string, referenceDate: Date = new Date()): number {
  const parts = birthDate.split('-').map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];

  if (!year || !month || !day) {
    throw new Error(`Invalid birthDate format: ${birthDate}. Expected YYYY-MM-DD.`);
  }

  let age = referenceDate.getUTCFullYear() - year;
  const monthDiff = referenceDate.getUTCMonth() + 1 - month;
  const dayDiff = referenceDate.getUTCDate() - day;

  if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
    age -= 1;
  }

  if (age < 0 || age > 130) {
    throw new Error(`Calculated age out of supported range: ${age}`);
  }

  return age;
}

/**
 * Body Mass Index (kg / m^2).
 */
export function calculateBMI(weightKg: number, heightCm: number): number {
  if (weightKg <= 0 || heightCm <= 0) {
    throw new Error('Weight and height must be positive numbers.');
  }
  const heightM = heightCm / 100;
  return roundTo(weightKg / (heightM * heightM), 1);
}

/**
 * WHO Asian-Pacific BMI classification.
 * - < 18.5: underweight
 * - 18.5 - 22.9: normal
 * - 23.0 - 24.9: overweight
 * - 25.0 - 29.9: obese_1
 * - >= 30.0: obese_2
 */
export function classifyBmiAsian(bmi: number): BmiCategoryAsian {
  if (bmi < 18.5) return 'underweight';
  if (bmi < 23.0) return 'normal';
  if (bmi < 25.0) return 'overweight';
  if (bmi < 30.0) return 'obese_1';
  return 'obese_2';
}

/**
 * Basal Metabolic Rate using the Mifflin-St Jeor equation.
 */
export function calculateBMR(
  weightKg: number,
  heightCm: number,
  age: number,
  biologicalSex: BiologicalSex,
): number {
  if (weightKg <= 0 || heightCm <= 0 || age <= 0) {
    throw new Error('Weight, height, and age must be positive numbers.');
  }
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  const sexOffset = biologicalSex === 'male' ? 5 : -161;
  return Math.round(base + sexOffset);
}

/**
 * Total Daily Energy Expenditure.
 */
export function calculateTDEE(bmr: number, activityLevel: ActivityLevel): number {
  return Math.round(bmr * ACTIVITY_MULTIPLIERS[activityLevel]);
}

/**
 * Target daily calories derived from TDEE and goal type with safety floor.
 */
export function calculateTargetCalories(
  tdee: number,
  goalType: GoalType,
  biologicalSex: BiologicalSex = 'male',
): number {
  const raw = Math.round((tdee * GOAL_CALORIE_MULTIPLIERS[goalType]) / 10) * 10;
  return Math.max(raw, MIN_SAFE_CALORIES[biologicalSex]);
}

/**
 * Daily macro distribution (grams) based on body weight and goal type.
 */
export function calculateMacros(
  targetCalories: number,
  weightKg: number,
  goalType: GoalType,
): Omit<MacroTargets, 'calories'> {
  const proteinPerKg: Record<GoalType, number> = {
    cut: 2.0,
    bulk: 1.8,
    maintain: 1.6,
    recomp: 2.0,
  };

  const fatShare: Record<GoalType, number> = {
    cut: 0.25,
    bulk: 0.25,
    maintain: 0.28,
    recomp: 0.25,
  };

  const proteinG = Math.round(weightKg * proteinPerKg[goalType]);
  const fatG = Math.max(Math.round((targetCalories * fatShare[goalType]) / 9), 35);
  const remainingCalories = Math.max(targetCalories - proteinG * 4 - fatG * 9, 0);
  const carbsG = Math.round(remainingCalories / 4);

  return {
    protein_g: proteinG,
    carbs_g: carbsG,
    fat_g: fatG,
  };
}

export interface HealthMetricsInput {
  birth_date: string;
  biological_sex: BiologicalSex;
  height_cm: number;
  current_weight_kg: number;
  activity_baseline: ActivityLevel;
  goal_type: GoalType;
  reference_date?: Date;
}

/**
 * Calculate complete health metrics in one pure call.
 */
export function calculateHealthMetrics(input: HealthMetricsInput): HealthMetrics {
  const age = calculateAge(input.birth_date, input.reference_date);
  const bmi = calculateBMI(input.current_weight_kg, input.height_cm);
  const bmi_category_asian = classifyBmiAsian(bmi);
  const bmr = calculateBMR(
    input.current_weight_kg,
    input.height_cm,
    age,
    input.biological_sex,
  );
  const tdee = calculateTDEE(bmr, input.activity_baseline);
  const target_calories = calculateTargetCalories(tdee, input.goal_type, input.biological_sex);
  const macros = calculateMacros(target_calories, input.current_weight_kg, input.goal_type);

  return {
    age,
    bmi,
    bmi_category_asian,
    bmr,
    tdee,
    target_calories,
    ...macros,
  };
}

/**
 * Proportionally rebalance calories & macros across remaining meals of the day
 * after a user logs off-plan intake.
 */
export function rebalanceRemainingMeals(input: MealRebalanceInput): MealRebalanceResult {
  const { daily_target, consumed, remaining_meals } = input;

  const rawRemainingCalories = daily_target.calories - consumed.calories;
  const isOverBudget = rawRemainingCalories < 0;

  const remainingTotals: MacroTargets = {
    calories: Math.max(0, Math.round(rawRemainingCalories)),
    protein_g: Math.max(0, Math.round(daily_target.protein_g - consumed.protein_g)),
    carbs_g: Math.max(0, Math.round(daily_target.carbs_g - consumed.carbs_g)),
    fat_g: Math.max(0, Math.round(daily_target.fat_g - consumed.fat_g)),
  };

  if (remaining_meals.length === 0) {
    return {
      remaining_totals: remainingTotals,
      meals: [],
      is_over_budget: isOverBudget,
      calorie_delta: Math.round(rawRemainingCalories),
    };
  }

  const totalPlannedKcal = remaining_meals.reduce((sum, meal) => sum + Math.max(meal.target_kcal, 0), 0);
  const equalWeight = 1 / remaining_meals.length;

  const rebalanced = remaining_meals.map((meal, index) => {
    const weight = totalPlannedKcal > 0 ? Math.max(meal.target_kcal, 0) / totalPlannedKcal : equalWeight;
    const isLast = index === remaining_meals.length - 1;

    if (isLast) {
      // Absorb rounding remainder into the final meal so totals match exactly
      return {
        ...meal,
        _weight: weight,
        target_kcal: 0,
        protein_g: 0,
        carbs_g: 0,
        fat_g: 0,
      };
    }

    return {
      ...meal,
      _weight: weight,
      target_kcal: Math.round(remainingTotals.calories * weight),
      protein_g: Math.round(remainingTotals.protein_g * weight),
      carbs_g: Math.round(remainingTotals.carbs_g * weight),
      fat_g: Math.round(remainingTotals.fat_g * weight),
    };
  });

  const usedKcal = rebalanced.slice(0, -1).reduce((s, m) => s + m.target_kcal, 0);
  const usedP = rebalanced.slice(0, -1).reduce((s, m) => s + m.protein_g, 0);
  const usedC = rebalanced.slice(0, -1).reduce((s, m) => s + m.carbs_g, 0);
  const usedF = rebalanced.slice(0, -1).reduce((s, m) => s + m.fat_g, 0);

  const last = rebalanced[rebalanced.length - 1];
  if (last) {
    last.target_kcal = Math.max(0, remainingTotals.calories - usedKcal);
    last.protein_g = Math.max(0, remainingTotals.protein_g - usedP);
    last.carbs_g = Math.max(0, remainingTotals.carbs_g - usedC);
    last.fat_g = Math.max(0, remainingTotals.fat_g - usedF);
  }

  return {
    remaining_totals: remainingTotals,
    meals: rebalanced.map(({ _weight: _, ...meal }) => meal),
    is_over_budget: isOverBudget,
    calorie_delta: Math.round(rawRemainingCalories),
  };
}

export interface WeeklyReviewInput {
  goal_type: GoalType;
  biological_sex?: BiologicalSex;
  current_target_calories: number;
  planned_workouts_per_week: number;
  /** Most recent 7 days of daily logs */
  current_week_logs: Pick<
    DailyLog,
    'morning_weight_kg' | 'actual_calories' | 'workout_completed'
  >[];
  /** Preceding 7 days of daily logs (for trend comparison) */
  previous_week_logs: Pick<DailyLog, 'morning_weight_kg'>[];
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  const total = values.reduce((sum, v) => sum + v, 0);
  return roundTo(total / values.length, 2);
}

/**
 * Weekly adaptive review comparing 7-day rolling weight averages and adherence score.
 */
export function calculateWeeklyAdaptiveReview(input: WeeklyReviewInput): WeeklyReviewResult {
  const sex = input.biological_sex ?? 'male';
  const currentWeights = input.current_week_logs
    .map((l) => l.morning_weight_kg)
    .filter((w): w is number => typeof w === 'number' && w > 0);
  const previousWeights = input.previous_week_logs
    .map((l) => l.morning_weight_kg)
    .filter((w): w is number => typeof w === 'number' && w > 0);

  const currentAvg = average(currentWeights);
  const previousAvg = average(previousWeights);
  const weightChange =
    currentAvg !== null && previousAvg !== null ? roundTo(currentAvg - previousAvg, 2) : null;

  const loggedDays = input.current_week_logs.length;
  const workoutsCompleted = input.current_week_logs.filter((l) => l.workout_completed).length;

  const calorieLogs = input.current_week_logs.filter(
    (l): l is typeof l & { actual_calories: number } =>
      typeof l.actual_calories === 'number' && l.actual_calories > 0,
  );

  // Adherence score: 60% nutrition tracking consistency (within 10% of target) + 40% workout completion
  const withinTargetDays = calorieLogs.filter((l) => {
    const diffRatio = Math.abs(l.actual_calories - input.current_target_calories) / input.current_target_calories;
    return diffRatio <= 0.1;
  }).length;

  const nutritionScore = Math.min(1, withinTargetDays / 7) * 60;
  const plannedWorkouts = Math.max(1, input.planned_workouts_per_week);
  const workoutScore = Math.min(1, workoutsCompleted / plannedWorkouts) * 40;
  const adherenceScore = Math.round(nutritionScore + workoutScore);

  if (currentAvg === null || previousAvg === null || weightChange === null || currentWeights.length < 3 || previousWeights.length < 3) {
    return {
      goal_type: input.goal_type,
      previous_avg_weight_kg: previousAvg,
      current_avg_weight_kg: currentAvg,
      weight_change_kg: weightChange,
      adherence_score: adherenceScore,
      logged_days: loggedDays,
      workouts_completed: workoutsCompleted,
      current_target_calories: input.current_target_calories,
      recommended_calories: input.current_target_calories,
      calorie_adjustment: 0,
      status: 'insufficient_data',
      summary: 'Need at least 3 weigh-ins in both the current and previous 7-day windows before adjusting calories.',
    };
  }

  let adjustment = 0;
  let status: WeeklyReviewResult['status'] = 'on_track';
  let summary = 'Progress is right on target. Keep your current calories steady.';

  if (adherenceScore < 60) {
    status = 'on_track';
    summary = 'Adherence is below 60%. Focus on hitting current targets consistently before changing calories.';
  } else if (input.goal_type === 'cut') {
    if (weightChange > -0.2) {
      adjustment = -150;
      status = 'too_slow';
      summary = 'Weight loss stalled. Lower daily target by ~150 kcal.';
    } else if (weightChange < -0.9) {
      adjustment = 100;
      status = 'too_fast';
      summary = 'Weight is dropping quickly. Raise daily target by ~100 kcal to protect muscle mass.';
    }
  } else if (input.goal_type === 'bulk') {
    if (weightChange < 0.1) {
      adjustment = 150;
      status = 'too_slow';
      summary = 'Weight gain is slow. Add ~150 kcal per day.';
    } else if (weightChange > 0.6) {
      adjustment = -100;
      status = 'too_fast';
      summary = 'Gaining faster than planned. Trim ~100 kcal per day to limit excess fat gain.';
    }
  } else {
    // maintain / recomp
    if (weightChange > 0.4) {
      adjustment = -100;
      status = 'too_fast';
      summary = 'Average weight crept up. Trim ~100 kcal per day to stay near maintenance.';
    } else if (weightChange < -0.4) {
      adjustment = 100;
      status = 'too_slow';
      summary = 'Average weight drifted down. Add ~100 kcal per day to stay near maintenance.';
    }
  }

  const recommendedCalories = Math.max(
    MIN_SAFE_CALORIES[sex],
    Math.round((input.current_target_calories + adjustment) / 10) * 10,
  );

  return {
    goal_type: input.goal_type,
    previous_avg_weight_kg: previousAvg,
    current_avg_weight_kg: currentAvg,
    weight_change_kg: weightChange,
    adherence_score: adherenceScore,
    logged_days: loggedDays,
    workouts_completed: workoutsCompleted,
    current_target_calories: input.current_target_calories,
    recommended_calories: recommendedCalories,
    calorie_adjustment: recommendedCalories - input.current_target_calories,
    status,
    summary,
  };
}
