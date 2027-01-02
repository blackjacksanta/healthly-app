-- 005: Itemized meal logs, favorite foods, and per-set workout logs (progressive overload)

CREATE TABLE IF NOT EXISTS meal_log_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  meal_order INT NOT NULL DEFAULT 1 CHECK (meal_order BETWEEN 1 AND 10),
  food_name TEXT NOT NULL,
  serving_label TEXT,
  grams NUMERIC(7,1) CHECK (grams IS NULL OR (grams > 0 AND grams <= 10000)),
  calories INT NOT NULL CHECK (calories >= 0 AND calories <= 15000),
  protein_g INT NOT NULL DEFAULT 0 CHECK (protein_g >= 0 AND protein_g <= 1000),
  carbs_g INT NOT NULL DEFAULT 0 CHECK (carbs_g >= 0 AND carbs_g <= 2000),
  fat_g INT NOT NULL DEFAULT 0 CHECK (fat_g >= 0 AND fat_g <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_meal_log_items_user_date
  ON meal_log_items (user_id, log_date DESC, meal_order ASC);

CREATE TABLE IF NOT EXISTS favorite_foods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  food_name TEXT NOT NULL,
  serving_label TEXT,
  calories INT NOT NULL CHECK (calories >= 0 AND calories <= 15000),
  protein_g INT NOT NULL DEFAULT 0 CHECK (protein_g >= 0 AND protein_g <= 1000),
  carbs_g INT NOT NULL DEFAULT 0 CHECK (carbs_g >= 0 AND carbs_g <= 2000),
  fat_g INT NOT NULL DEFAULT 0 CHECK (fat_g >= 0 AND fat_g <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, food_name)
);

CREATE INDEX IF NOT EXISTS idx_favorite_foods_user
  ON favorite_foods (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS workout_set_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  exercise_name TEXT NOT NULL,
  set_number INT NOT NULL CHECK (set_number BETWEEN 1 AND 30),
  weight_kg NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (weight_kg >= 0 AND weight_kg <= 1000),
  reps INT NOT NULL CHECK (reps BETWEEN 1 AND 500),
  rpe NUMERIC(3,1) CHECK (rpe IS NULL OR rpe BETWEEN 1 AND 10),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_workout_set_logs_user_date
  ON workout_set_logs (user_id, log_date DESC);

CREATE INDEX IF NOT EXISTS idx_workout_set_logs_user_exercise
  ON workout_set_logs (user_id, LOWER(exercise_name), log_date DESC);
