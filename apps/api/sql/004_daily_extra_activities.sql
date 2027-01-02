-- Extra daily workout / smartwatch activities logged per date
CREATE TABLE IF NOT EXISTS daily_extra_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_date DATE NOT NULL,
  activity_name TEXT NOT NULL,
  duration_min INT CHECK (duration_min IS NULL OR duration_min BETWEEN 1 AND 1440),
  calories_burned INT NOT NULL CHECK (calories_burned >= 0 AND calories_burned <= 10000),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'smartwatch')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_daily_extra_activities_user_date
  ON daily_extra_activities (user_id, activity_date DESC);
