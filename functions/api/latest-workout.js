// GET /api/latest-workout
// Andy's most recent workout from his public Hevy profile. Each time Hevy is asked,
// the workout is also saved to the lifting database (the hourly check does the same).
import { safeTitle } from "../../lib/titles.js";
import { fetchLatestWorkout, saveWorkout } from "../../lib/hevy.js";

const TTL = 300; // seconds to reuse a result before asking Hevy again

export async function onRequestGet({ env, request, waitUntil }) {
  const cache = caches.default;
  const key = new Request(new URL("/__cache/latest-workout-v3", request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;

  let workout = null;
  try { workout = await fetchLatestWorkout(); } catch (e) {}
  if (workout && env.DB) waitUntil(saveWorkout(env.DB, workout, "site").catch(() => {}));

  // If Hevy can't be reached, show the newest saved workout instead.
  if (!workout && env.DB) {
    try { workout = await newestSaved(env.DB); } catch (e) {}
  }
  if (!workout) return json({ error: "Couldn't reach Hevy" }, 502);
  workout = { ...workout, title: safeTitle(workout.title, "Workout") };

  const res = json({ workout }, 200, TTL);
  waitUntil(cache.put(key, res.clone()));
  return res;
}

async function newestSaved(db) {
  const w = await db.prepare("SELECT * FROM workouts ORDER BY start_time DESC LIMIT 1").first();
  if (!w) return null;
  const { results } = await db.prepare("SELECT * FROM sets WHERE workout_id=? ORDER BY exercise_index, set_index").bind(w.id).all();
  const exercises = [];
  for (const s of results) {
    if (!exercises[s.exercise_index]) exercises[s.exercise_index] = { title: s.exercise_title, sets: [] };
    exercises[s.exercise_index].sets.push({ type: s.set_type, weight_lbs: s.weight_lbs, reps: s.reps });
  }
  const count = await db.prepare("SELECT count(*) AS n FROM workouts").first("n");
  return { id: w.id, title: w.title, description: w.description, start_time: w.start_time, end_time: w.end_time, number: count, exercises: exercises.filter(Boolean) };
}

function json(body, status, maxAge = 0) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": maxAge ? `public, max-age=${maxAge}` : "no-store" },
  });
}
