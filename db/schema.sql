-- Andy's lifting history. One row per workout, one row per set.
-- id is the workout's start time in UTC to the minute (e.g. w20261127T1740),
-- so the Hevy export and the hourly Hevy check never save the same workout twice.
CREATE TABLE IF NOT EXISTS workouts (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  description TEXT DEFAULT '',
  source TEXT NOT NULL,
  saved_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sets (
  workout_id TEXT NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  exercise_index INTEGER NOT NULL,
  exercise_title TEXT NOT NULL,
  set_index INTEGER NOT NULL,
  set_type TEXT NOT NULL,
  weight_lbs REAL,
  reps INTEGER,
  distance_km REAL,
  duration_seconds INTEGER,
  rpe REAL,
  PRIMARY KEY (workout_id, exercise_index, set_index)
);
CREATE INDEX IF NOT EXISTS sets_by_exercise ON sets (exercise_title);
CREATE INDEX IF NOT EXISTS workouts_by_start ON workouts (start_time);

-- Runs, from Andy's Strava archive (activities.csv). Only runs are kept:
-- lifting sessions that Hevy copied into Strava are left out.
CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,            -- Strava activity id
  name TEXT NOT NULL,
  type TEXT NOT NULL,             -- Run, Trail Run, Virtual Run
  start_time TEXT NOT NULL,       -- UTC
  distance_km REAL,
  moving_seconds INTEGER,
  elapsed_seconds INTEGER,
  elevation_m REAL,
  saved_at TEXT NOT NULL,
  route TEXT                      -- route shape only (SVG path in a 100x100 box), ends trimmed for privacy
);
CREATE INDEX IF NOT EXISTS runs_by_start ON runs (start_time);

-- Small private settings, e.g. the Spotify refresh token saved by /spotify-callback.
CREATE TABLE IF NOT EXISTS app_tokens (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
