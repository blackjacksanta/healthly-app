CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. บัญชีผู้ใช้หลัก
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE,
  name TEXT,
  image TEXT,
  is_anonymous BOOLEAN NOT NULL DEFAULT false,
  active_mode_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

-- 2. บัญชี SSO (รองรับทั้ง Google และ Sign in with Apple)
CREATE TABLE IF NOT EXISTS accounts (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('google', 'apple')),
  provider_account_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (provider, provider_account_id)
);

-- 3. Refresh Tokens (สำหรับ Mobile iOS & Web Session)
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  device_info TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. บันทึกความยินยอม PDPA (Audit Log)
CREATE TABLE IF NOT EXISTS user_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  policy_version TEXT NOT NULL,
  consent_type TEXT NOT NULL CHECK (consent_type IN ('terms', 'privacy_health_data', 'analytics')),
  is_accepted BOOLEAN NOT NULL,
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_address TEXT
);

-- 5. ข้อมูลร่างกายพื้นฐาน (ใช้ร่วมกันทุก Mode)
CREATE TABLE IF NOT EXISTS user_base_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  birth_date DATE NOT NULL,
  biological_sex TEXT NOT NULL CHECK (biological_sex IN ('male', 'female')),
  height_cm NUMERIC(5,2) NOT NULL,
  current_weight_kg NUMERIC(5,2) NOT NULL,
  activity_baseline TEXT NOT NULL CHECK (activity_baseline IN ('sedentary', 'light', 'moderate', 'active')),
  allergies TEXT[] NOT NULL DEFAULT '{}',
  dietary_restrictions TEXT[] NOT NULL DEFAULT '{}',
  injuries TEXT[] NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. โหมดแผนการ (Multiple Modes)
CREATE TABLE IF NOT EXISTS plan_modes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  goal_type TEXT NOT NULL CHECK (goal_type IN ('cut', 'bulk', 'maintain', 'recomp')),
  target_calories INT NOT NULL,
  protein_g INT NOT NULL,
  carbs_g INT NOT NULL,
  fat_g INT NOT NULL,
  workout_days_per_week INT NOT NULL,
  session_duration_min INT NOT NULL,
  equipment_level TEXT NOT NULL CHECK (equipment_level IN ('full_gym', 'dumbbell_home', 'bodyweight')),
  meal_count_per_day INT NOT NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  schedule_days INT[] NOT NULL DEFAULT '{}', -- 1=จันทร์ .. 7=อาทิตย์
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_users_active_mode'
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT fk_users_active_mode
      FOREIGN KEY (active_mode_id) REFERENCES plan_modes(id) ON DELETE SET NULL;
  END IF;
END $$;

-- 7. เทมเพลตตารางออกกำลังกายและมื้ออาหารของแต่ละ Mode
CREATE TABLE IF NOT EXISTS workout_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mode_id UUID NOT NULL REFERENCES plan_modes(id) ON DELETE CASCADE,
  day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  split_name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS workout_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES workout_templates(id) ON DELETE CASCADE,
  exercise_name TEXT NOT NULL,
  sets INT NOT NULL,
  reps TEXT NOT NULL,
  rest_sec INT NOT NULL DEFAULT 60,
  rpe NUMERIC(3,1),
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS meal_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mode_id UUID NOT NULL REFERENCES plan_modes(id) ON DELETE CASCADE,
  meal_order INT NOT NULL,
  meal_name TEXT NOT NULL,
  target_kcal INT NOT NULL,
  protein_g INT NOT NULL,
  carbs_g INT NOT NULL,
  fat_g INT NOT NULL
);

-- 8. ประวัติการทำจริง (เชื่อมต่อเนื่องทุก Mode)
CREATE TABLE IF NOT EXISTS daily_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode_id UUID REFERENCES plan_modes(id) ON DELETE SET NULL,
  log_date DATE NOT NULL,
  morning_weight_kg NUMERIC(5,2),
  sleep_hours NUMERIC(4,2),
  energy_level INT CHECK (energy_level BETWEEN 1 AND 5),
  actual_calories INT,
  actual_protein_g INT,
  actual_carbs_g INT,
  actual_fat_g INT,
  workout_completed BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (user_id, log_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_logs_user_date ON daily_logs (user_id, log_date DESC);
CREATE INDEX IF NOT EXISTS idx_plan_modes_user ON plan_modes (user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens (user_id);
