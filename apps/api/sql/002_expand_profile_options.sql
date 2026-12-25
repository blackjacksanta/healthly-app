-- Expand allowed values for activity_baseline and equipment_level.
-- Safe to run automatically via apps/api/src/lib/migrate.ts.

ALTER TABLE user_base_profiles
  DROP CONSTRAINT IF EXISTS user_base_profiles_activity_baseline_check;

ALTER TABLE user_base_profiles
  ADD CONSTRAINT user_base_profiles_activity_baseline_check
  CHECK (activity_baseline IN (
    'sedentary',
    'desk_walk',
    'light',
    'moderate',
    'active',
    'very_active'
  ));

ALTER TABLE plan_modes
  DROP CONSTRAINT IF EXISTS plan_modes_equipment_level_check;

ALTER TABLE plan_modes
  ADD CONSTRAINT plan_modes_equipment_level_check
  CHECK (equipment_level IN (
    'full_gym',
    'commercial_basic',
    'dumbbell_home',
    'barbell_home',
    'kettlebell',
    'resistance_bands',
    'cardio_only',
    'bodyweight'
  ));
