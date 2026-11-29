// Shared by the website and the hourly Hevy check.
// Reads Andy's public Hevy profile (what anyone sees at hevy.com/user/andyhe)
// and saves workouts into the andyhe-lifting database.
// Why save them: the public profile only shows the latest workout, so an hourly job copies
// each one into a database. Older history came from a one-time Hevy export.
export const USERNAME = "andyhe";
const KG_TO_LB = 2.20462262;

export async function fetchLatestWorkout() {
  const r = await fetch("https://api.hevyapp.com/public_user_profile/" + USERNAME, {
    headers: { accept: "application/json", "x-api-key": "shelobs_hevy_web", "Hevy-Platform": "web" },
  });
  if (!r.ok) throw new Error("Hevy returned " + r.status);
  const p = await r.json();
  const w = p && p.last_workout;
  if (!w || w.is_private) return null;
  const iso = (t) => new Date(typeof t === "number" ? t * 1000 : t).toISOString().replace(".000Z", "Z");
  const start = iso(w.start_time);
  return {
    id: workoutId(start),
    title: w.name,
    description: w.description || "",
    start_time: start,
    end_time: iso(w.end_time),
    number: w.nth_workout || p.workout_count || null,
    exercises: (w.exercises || []).map((ex) => ({
      title: ex.title,
      // Which muscles the exercise works, as Hevy labels them (for the muscle map).
      muscle: ex.muscle_group || null,
      other_muscles: Array.isArray(ex.other_muscles) ? ex.other_muscles.filter((m) => typeof m === "string") : [],
      sets: (ex.sets || []).map((s) => ({
        type: s.indicator || "normal",
        weight_lbs: s.weight_kg == null ? null : Math.round(s.weight_kg * KG_TO_LB * 100) / 100,
        reps: s.reps,
        distance_km: s.distance_meters == null ? null : s.distance_meters / 1000,
        duration_seconds: s.duration_seconds,
        rpe: s.rpe,
      })),
    })),
  };
}

// Same id the export import uses: start time in UTC, to the minute.
export function workoutId(isoStart) {
  return "w" + isoStart.slice(0, 16).replace(/[-:]/g, "");
}

// Saves (or refreshes) one workout and its sets. Safe to call again and again.
export async function saveWorkout(db, w, source) {
  const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const stmts = [
    db.prepare(
      "INSERT INTO workouts (id,title,start_time,end_time,description,source,saved_at) VALUES (?,?,?,?,?,?,?) " +
        "ON CONFLICT(id) DO UPDATE SET title=excluded.title, end_time=excluded.end_time, description=excluded.description, saved_at=excluded.saved_at"
    ).bind(w.id, w.title, w.start_time, w.end_time, w.description || "", source, now),
    db.prepare("DELETE FROM sets WHERE workout_id=?").bind(w.id),
  ];
  w.exercises.forEach((ex, ei) =>
    ex.sets.forEach((s, si) =>
      stmts.push(
        db.prepare(
          "INSERT INTO sets (workout_id,exercise_index,exercise_title,set_index,set_type,weight_lbs,reps,distance_km,duration_seconds,rpe) VALUES (?,?,?,?,?,?,?,?,?,?)"
        ).bind(w.id, ei, ex.title, si, s.type, s.weight_lbs ?? null, s.reps ?? null, s.distance_km ?? null, s.duration_seconds ?? null, s.rpe ?? null)
      )
    )
  );
  await db.batch(stmts);
}
