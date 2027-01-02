export type BiologicalSex = 'male' | 'female';
export type ActivityLevel =
  | 'sedentary'
  | 'desk_walk'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';
export type GoalType = 'cut' | 'bulk' | 'maintain' | 'recomp';
export type EquipmentLevel =
  | 'full_gym'
  | 'commercial_basic'
  | 'dumbbell_home'
  | 'barbell_home'
  | 'kettlebell'
  | 'resistance_bands'
  | 'cardio_only'
  | 'bodyweight';
export type AuthProvider = 'google' | 'apple';
export type ConsentType = 'terms' | 'privacy_health_data' | 'analytics';
export type BmiCategoryAsian =
  | 'underweight'
  | 'normal'
  | 'overweight'
  | 'obese_1'
  | 'obese_2';

export interface UserSummary {
  id: string;
  email: string | null;
  name: string | null;
  image: string | null;
  is_anonymous: boolean;
  active_mode_id: string | null;
  created_at: string;
}

export interface UserBaseProfile {
  user_id: string;
  birth_date: string; // YYYY-MM-DD
  biological_sex: BiologicalSex;
  height_cm: number;
  current_weight_kg: number;
  activity_baseline: ActivityLevel;
  allergies: string[];
  dietary_restrictions: string[];
  injuries: string[];
  updated_at?: string;
}

export interface UpsertBaseProfileRequest {
  birth_date: string;
  biological_sex: BiologicalSex;
  height_cm: number;
  current_weight_kg: number;
  activity_baseline: ActivityLevel;
  allergies?: string[];
  dietary_restrictions?: string[];
  injuries?: string[];
}

export interface PlanMode {
  id: string;
  user_id: string;
  name: string;
  goal_type: GoalType;
  target_calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  workout_days_per_week: number;
  session_duration_min: number;
  equipment_level: EquipmentLevel;
  meal_count_per_day: number;
  is_pinned: boolean;
  schedule_days: number[]; // 1=Mon .. 7=Sun
  created_at?: string;
}

export interface CreatePlanModeRequest {
  name: string;
  goal_type: GoalType;
  target_calories?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
  workout_days_per_week: number;
  session_duration_min: number;
  equipment_level: EquipmentLevel;
  meal_count_per_day: number;
  is_pinned?: boolean;
  schedule_days?: number[];
}

export interface UpdatePlanModeRequest {
  name?: string;
  goal_type?: GoalType;
  target_calories?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
  workout_days_per_week?: number;
  session_duration_min?: number;
  equipment_level?: EquipmentLevel;
  meal_count_per_day?: number;
  is_pinned?: boolean;
  schedule_days?: number[];
}

export interface WorkoutExercise {
  id: string;
  template_id: string;
  exercise_name: string;
  sets: number;
  reps: string;
  rest_sec: number;
  rpe: number | null;
  sort_order: number;
}

export interface WorkoutTemplate {
  id: string;
  mode_id: string;
  day_of_week: number; // 1..7
  split_name: string;
  exercises?: WorkoutExercise[];
}

export interface MealTemplate {
  id: string;
  mode_id: string;
  meal_order: number;
  meal_name: string;
  target_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface MacroTargets {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface HealthMetrics {
  age: number;
  bmi: number;
  bmi_category_asian: BmiCategoryAsian;
  bmr: number;
  tdee: number;
  target_calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface MealRebalanceInput {
  daily_target: MacroTargets;
  consumed: MacroTargets;
  remaining_meals: Array<{
    id?: string;
    meal_order: number;
    meal_name: string;
    target_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }>;
}

export interface MealRebalanceResult {
  remaining_totals: MacroTargets;
  meals: Array<{
    id?: string;
    meal_order: number;
    meal_name: string;
    target_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }>;
  is_over_budget: boolean;
  calorie_delta: number;
}

export interface DailyLog {
  id: string;
  user_id: string;
  mode_id: string | null;
  log_date: string; // YYYY-MM-DD
  morning_weight_kg: number | null;
  sleep_hours: number | null;
  energy_level: number | null;
  actual_calories: number | null;
  actual_protein_g: number | null;
  actual_carbs_g: number | null;
  actual_fat_g: number | null;
  workout_completed: boolean;
}

export interface UpsertDailyLogRequest {
  mode_id?: string | null;
  morning_weight_kg?: number | null;
  sleep_hours?: number | null;
  energy_level?: number | null;
  actual_calories?: number | null;
  actual_protein_g?: number | null;
  actual_carbs_g?: number | null;
  actual_fat_g?: number | null;
  workout_completed?: boolean;
}

export interface DailyExtraActivity {
  id: string;
  user_id: string;
  activity_date: string; // YYYY-MM-DD
  activity_name: string;
  duration_min: number | null;
  calories_burned: number;
  source: 'manual' | 'smartwatch';
  created_at?: string;
}

export interface CreateDailyExtraActivityRequest {
  activity_name: string;
  duration_min?: number | null;
  calories_burned: number;
  source?: 'manual' | 'smartwatch';
}

export interface WeeklyReviewResult {
  goal_type: GoalType;
  previous_avg_weight_kg: number | null;
  current_avg_weight_kg: number | null;
  weight_change_kg: number | null;
  adherence_score: number; // 0..100
  logged_days: number;
  workouts_completed: number;
  current_target_calories: number;
  recommended_calories: number;
  calorie_adjustment: number;
  status: 'on_track' | 'too_fast' | 'too_slow' | 'insufficient_data';
  summary: string;
}

export interface UserConsent {
  id: string;
  user_id: string;
  policy_version: string;
  consent_type: ConsentType;
  is_accepted: boolean;
  accepted_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  refresh_token: string;
  user: {
    id: string;
    email: string | null;
    name: string | null;
    image?: string | null;
    is_anonymous: boolean;
    active_mode_id: string | null;
  };
}

export interface UserExportPayload {
  exported_at: string;
  user: UserSummary;
  profile: UserBaseProfile | null;
  consents: UserConsent[];
  plan_modes: Array<
    PlanMode & {
      workout_templates: WorkoutTemplate[];
      meal_templates: MealTemplate[];
    }
  >;
  daily_logs: DailyLog[];
}

export interface ApiErrorResponse {
  error: string;
  message: string;
  statusCode: number;
}
