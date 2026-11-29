-- Corrections to how weights were logged. Run once after importing a Hevy export.
-- Incline Bench Press (Dumbbell): until May 25, 2026 Andy logged one dumbbell;
-- from May 30, 2026 he logs both together. Double the older sets so every session is the total.
UPDATE sets SET weight_lbs = weight_lbs * 2
WHERE exercise_title = 'Incline Bench Press (Dumbbell)'
  AND weight_lbs IS NOT NULL
  AND workout_id IN (SELECT id FROM workouts WHERE start_time < '2026-05-28T00:00:00Z');

-- Same switch (one dumbbell -> both dumbbells) on other dumbbell lifts:
--   Bicep Curl (Dumbbell): per hand until May 1, 2026; total from May 30, 2026.
--   Lateral Raise (Dumbbell): per hand until Apr 28, 2026; total from Aug 4, 2026.
--   Shoulder Press (Dumbbell): per hand until Jun 12, 2026; total from Jul 15, 2026.
--   Hammer Curl (Dumbbell): per hand until Sep 21, 2026; total from Oct 1, 2026.
UPDATE sets SET weight_lbs = weight_lbs * 2
WHERE weight_lbs IS NOT NULL AND (
  (exercise_title IN ('Bicep Curl (Dumbbell)', 'Lateral Raise (Dumbbell)')
     AND workout_id IN (SELECT id FROM workouts WHERE start_time < '2026-05-28T00:00:00Z'))
  OR (exercise_title = 'Shoulder Press (Dumbbell)'
     AND workout_id IN (SELECT id FROM workouts WHERE start_time < '2026-07-01T00:00:00Z'))
  OR (exercise_title = 'Hammer Curl (Dumbbell)'
     AND workout_id IN (SELECT id FROM workouts WHERE start_time < '2026-09-28T00:00:00Z'))
);
