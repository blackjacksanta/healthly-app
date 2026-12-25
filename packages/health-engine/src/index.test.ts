import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CALCULATION_ACCURACY,
  calculateAge,
  calculateBMI,
  calculateBMR,
  calculateHealthMetrics,
  calculateMacros,
  calculateTDEE,
  calculateTargetCalories,
  calculateWeeklyAdaptiveReview,
  classifyBmiAsian,
  generateMealPlan,
  generateWorkoutPlan,
  rebalanceRemainingMeals,
} from './index.js';

describe('health-engine core calculations', () => {
  it('calculates age accurately relative to reference date', () => {
    const ref = new Date('2026-12-25T00:00:00Z');
    assert.equal(calculateAge('1996-12-25', ref), 30);
    assert.equal(calculateAge('1996-12-26', ref), 29);
    assert.throws(() => calculateAge('invalid-date', ref));
  });

  it('calculates BMI and WHO Asian-Pacific classification', () => {
    const bmi = calculateBMI(70, 175);
    assert.equal(bmi, 22.9);
    assert.equal(classifyBmiAsian(18.0), 'underweight');
    assert.equal(classifyBmiAsian(18.5), 'normal');
    assert.equal(classifyBmiAsian(22.9), 'normal');
    assert.equal(classifyBmiAsian(23.0), 'overweight');
    assert.equal(classifyBmiAsian(24.9), 'overweight');
    assert.equal(classifyBmiAsian(25.0), 'obese_1');
    assert.equal(classifyBmiAsian(29.9), 'obese_1');
    assert.equal(classifyBmiAsian(30.0), 'obese_2');
    assert.throws(() => calculateBMI(0, 175));
    assert.throws(() => calculateBMI(70, -10));
  });

  it('calculates BMR (Mifflin-St Jeor) for male and female', () => {
    assert.equal(calculateBMR(70, 175, 30, 'male'), 1649);
    assert.equal(calculateBMR(58, 162, 28, 'female'), 1292);
    assert.throws(() => calculateBMR(0, 160, 25, 'female'));
  });

  it('calculates TDEE across all activity levels', () => {
    const bmr = 1649;
    assert.equal(calculateTDEE(bmr, 'sedentary'), 1979);
    assert.equal(calculateTDEE(bmr, 'desk_walk'), 2111);
    assert.equal(calculateTDEE(bmr, 'light'), 2267);
    assert.equal(calculateTDEE(bmr, 'moderate'), 2556);
    assert.equal(calculateTDEE(bmr, 'active'), 2845);
    assert.equal(calculateTDEE(bmr, 'very_active'), 3133);
  });

  it('calculates target calories with goal multipliers and safety floors', () => {
    assert.equal(calculateTargetCalories(2500, 'cut', 'male'), 2050);
    assert.equal(calculateTargetCalories(2500, 'bulk', 'male'), 2800);
    assert.equal(calculateTargetCalories(2500, 'maintain', 'male'), 2500);
    assert.equal(calculateTargetCalories(2500, 'recomp', 'male'), 2380);
    // Safety floors
    assert.equal(calculateTargetCalories(1400, 'cut', 'male'), 1500);
    assert.equal(calculateTargetCalories(1100, 'cut', 'female'), 1200);
  });

  it('calculates daily macros (protein/carbs/fat) for each goal type', () => {
    const cut = calculateMacros(2000, 70, 'cut');
    assert.equal(cut.protein_g, 140);
    assert.equal(cut.fat_g, 56);
    assert.equal(cut.carbs_g, 234);

    const bulk = calculateMacros(2800, 70, 'bulk');
    assert.equal(bulk.protein_g, 126);
    assert.equal(bulk.fat_g, 78);
    assert.equal(bulk.carbs_g, 399);

    const maintain = calculateMacros(2200, 65, 'maintain');
    assert.equal(maintain.protein_g, 104);
    assert.equal(maintain.fat_g, 68);
    assert.ok(maintain.carbs_g > 0);

    // Fat minimum safety floor of 35g
    const lowCal = calculateMacros(1200, 50, 'cut');
    assert.equal(lowCal.fat_g, 35);
    assert.ok(lowCal.carbs_g >= 0);
  });

  it('computes full health metrics end-to-end for a cut goal', () => {
    const metrics = calculateHealthMetrics({
      birth_date: '1996-01-10',
      biological_sex: 'male',
      height_cm: 175,
      current_weight_kg: 76,
      activity_baseline: 'moderate',
      goal_type: 'cut',
      reference_date: new Date('2026-12-25T00:00:00Z'),
    });

    assert.equal(metrics.age, 30);
    assert.equal(metrics.bmi_category_asian, 'overweight');
    assert.ok(metrics.target_calories < metrics.tdee);
    assert.equal(metrics.protein_g, 152);
  });
});

describe('rebalanceRemainingMeals', () => {
  it('redistributes remaining calories and macros proportionally with exact totals', () => {
    const result = rebalanceRemainingMeals({
      daily_target: { calories: 2000, protein_g: 150, carbs_g: 200, fat_g: 60 },
      consumed: { calories: 800, protein_g: 50, carbs_g: 80, fat_g: 30 },
      remaining_meals: [
        { meal_order: 2, meal_name: 'Lunch', target_kcal: 400, protein_g: 30, carbs_g: 40, fat_g: 12 },
        { meal_order: 3, meal_name: 'Dinner', target_kcal: 800, protein_g: 60, carbs_g: 80, fat_g: 24 },
      ],
    });

    assert.equal(result.is_over_budget, false);
    assert.equal(result.remaining_totals.calories, 1200);
    assert.equal(result.meals[0]?.target_kcal, 400);
    assert.equal(result.meals[1]?.target_kcal, 800);
    assert.equal(
      result.meals.reduce((s, m) => s + m.protein_g, 0),
      100,
    );
    assert.equal(
      result.meals.reduce((s, m) => s + m.carbs_g, 0),
      120,
    );
    assert.equal(
      result.meals.reduce((s, m) => s + m.fat_g, 0),
      30,
    );
  });

  it('handles over-budget days without negative meal values', () => {
    const result = rebalanceRemainingMeals({
      daily_target: { calories: 1800, protein_g: 140, carbs_g: 170, fat_g: 55 },
      consumed: { calories: 2100, protein_g: 150, carbs_g: 220, fat_g: 70 },
      remaining_meals: [
        { meal_order: 3, meal_name: 'Dinner', target_kcal: 500, protein_g: 40, carbs_g: 40, fat_g: 15 },
      ],
    });

    assert.equal(result.is_over_budget, true);
    assert.equal(result.calorie_delta, -300);
    assert.equal(result.meals[0]?.target_kcal, 0);
  });

  it('returns empty meals cleanly when no remaining meals are left', () => {
    const result = rebalanceRemainingMeals({
      daily_target: { calories: 2000, protein_g: 150, carbs_g: 200, fat_g: 60 },
      consumed: { calories: 1900, protein_g: 140, carbs_g: 190, fat_g: 58 },
      remaining_meals: [],
    });

    assert.equal(result.meals.length, 0);
    assert.equal(result.remaining_totals.calories, 100);
    assert.equal(result.is_over_budget, false);
  });
});

describe('calculateWeeklyAdaptiveReview', () => {
  it('recommends reducing calories when cut stalls with high adherence', () => {
    const review = calculateWeeklyAdaptiveReview({
      goal_type: 'cut',
      biological_sex: 'male',
      current_target_calories: 2100,
      planned_workouts_per_week: 4,
      previous_week_logs: [
        { morning_weight_kg: 76.0 },
        { morning_weight_kg: 76.1 },
        { morning_weight_kg: 75.9 },
      ],
      current_week_logs: [
        { morning_weight_kg: 76.0, actual_calories: 2080, workout_completed: true },
        { morning_weight_kg: 75.9, actual_calories: 2120, workout_completed: true },
        { morning_weight_kg: 76.0, actual_calories: 2050, workout_completed: true },
        { morning_weight_kg: 76.0, actual_calories: 2110, workout_completed: true },
        { morning_weight_kg: 75.9, actual_calories: 2090, workout_completed: false },
        { morning_weight_kg: 76.0, actual_calories: 2100, workout_completed: false },
        { morning_weight_kg: 76.0, actual_calories: 2095, workout_completed: false },
      ],
    });

    assert.equal(review.status, 'too_slow');
    assert.equal(review.calorie_adjustment, -150);
    assert.equal(review.recommended_calories, 1950);
  });

  it('recommends raising calories when cut drops too fast', () => {
    const review = calculateWeeklyAdaptiveReview({
      goal_type: 'cut',
      biological_sex: 'female',
      current_target_calories: 1600,
      planned_workouts_per_week: 3,
      previous_week_logs: [
        { morning_weight_kg: 62.0 },
        { morning_weight_kg: 62.1 },
        { morning_weight_kg: 61.9 },
      ],
      current_week_logs: [
        { morning_weight_kg: 60.8, actual_calories: 1580, workout_completed: true },
        { morning_weight_kg: 60.7, actual_calories: 1610, workout_completed: true },
        { morning_weight_kg: 60.9, actual_calories: 1600, workout_completed: true },
        { morning_weight_kg: 60.8, actual_calories: 1590, workout_completed: false },
        { morning_weight_kg: 60.7, actual_calories: 1620, workout_completed: false },
        { morning_weight_kg: 60.8, actual_calories: 1600, workout_completed: false },
        { morning_weight_kg: 60.8, actual_calories: 1605, workout_completed: false },
      ],
    });

    assert.equal(review.status, 'too_fast');
    assert.equal(review.calorie_adjustment, 100);
    assert.equal(review.recommended_calories, 1700);
  });

  it('recommends adding calories when bulk stalls', () => {
    const review = calculateWeeklyAdaptiveReview({
      goal_type: 'bulk',
      biological_sex: 'male',
      current_target_calories: 2700,
      planned_workouts_per_week: 4,
      previous_week_logs: [
        { morning_weight_kg: 68.0 },
        { morning_weight_kg: 68.0 },
        { morning_weight_kg: 68.0 },
      ],
      current_week_logs: [
        { morning_weight_kg: 68.0, actual_calories: 2700, workout_completed: true },
        { morning_weight_kg: 68.0, actual_calories: 2710, workout_completed: true },
        { morning_weight_kg: 68.1, actual_calories: 2680, workout_completed: true },
        { morning_weight_kg: 68.0, actual_calories: 2720, workout_completed: true },
        { morning_weight_kg: 68.0, actual_calories: 2690, workout_completed: false },
        { morning_weight_kg: 68.0, actual_calories: 2700, workout_completed: false },
        { morning_weight_kg: 68.0, actual_calories: 2705, workout_completed: false },
      ],
    });

    assert.equal(review.status, 'too_slow');
    assert.equal(review.calorie_adjustment, 150);
    assert.equal(review.recommended_calories, 2850);
  });

  it('keeps calories steady when adherence is below 60%', () => {
    const review = calculateWeeklyAdaptiveReview({
      goal_type: 'cut',
      biological_sex: 'male',
      current_target_calories: 2100,
      planned_workouts_per_week: 4,
      previous_week_logs: [
        { morning_weight_kg: 76.0 },
        { morning_weight_kg: 76.0 },
        { morning_weight_kg: 76.0 },
      ],
      current_week_logs: [
        { morning_weight_kg: 76.0, actual_calories: 2900, workout_completed: false },
        { morning_weight_kg: 76.0, actual_calories: 2800, workout_completed: false },
        { morning_weight_kg: 76.0, actual_calories: 2700, workout_completed: true },
      ],
    });

    assert.equal(review.calorie_adjustment, 0);
    assert.ok(review.adherence_score < 60);
  });

  it('returns insufficient_data when weigh-ins are sparse', () => {
    const review = calculateWeeklyAdaptiveReview({
      goal_type: 'maintain',
      current_target_calories: 2200,
      planned_workouts_per_week: 3,
      previous_week_logs: [{ morning_weight_kg: 70 }],
      current_week_logs: [{ morning_weight_kg: 70, actual_calories: 2200, workout_completed: true }],
    });

    assert.equal(review.status, 'insufficient_data');
    assert.equal(review.calorie_adjustment, 0);
  });
});

describe('trainer plan generators', () => {
  it('exposes calculation accuracy metadata', () => {
    assert.equal(CALCULATION_ACCURACY.bmr_accuracy_pct, '80–85%');
    assert.equal(CALCULATION_ACCURACY.tdee_accuracy_pct, '75–85%');
    assert.equal(CALCULATION_ACCURACY.adaptive_accuracy_pct, '90%+');
  });

  it('generates injury-safe workout split matching requested days and equipment', () => {
    const plan = generateWorkoutPlan({
      goal_type: 'cut',
      workout_days_per_week: 4,
      session_duration_min: 50,
      equipment_level: 'dumbbell_home',
      injuries: ['ปวดเข่าขวา'],
    });
    assert.equal(plan.length, 4);
    assert.ok(plan.every((day) => day.exercises.length > 0));
    // Knee injury should avoid squat/lunge in leg pool
    const lowerExercises = plan
      .filter((d) => d.split_name.includes('Lower'))
      .flatMap((d) => d.exercises.map((e) => e.exercise_name));
    assert.ok(lowerExercises.every((name) => !name.toLowerCase().includes('squat')));
  });

  it('generates balanced meal plan matching exact daily totals', () => {
    const meals = generateMealPlan({
      target_calories: 2000,
      protein_g: 150,
      carbs_g: 200,
      fat_g: 60,
      meal_count_per_day: 4,
    });
    assert.equal(meals.length, 4);
    assert.equal(
      meals.reduce((s, m) => s + m.target_kcal, 0),
      2000,
    );
    assert.equal(
      meals.reduce((s, m) => s + m.protein_g, 0),
      150,
    );
  });
});
