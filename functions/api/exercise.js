// GET /api/exercise
// Numbers for the Exercise page, from the past year of lifts and runs (today back to the same
// date last year, plus one day): totals, a calendar of training days, strength over time,
// and the latest run with its route shape.
// Why only the past year: it keeps the page about where I am now, and every number on the
// page (totals, calendar, chart) covers the same window so they agree with each other.
import { safeTitle } from "../../lib/titles.js";

const TTL = 600;
const TZ = "America/Toronto";

export async function onRequestGet({ env, request, waitUntil }) {
  if (!env.DB) return json({ error: "No lifting database" }, 503);
  const cache = caches.default;
  const key = new Request(new URL("/__cache/exercise-v5", request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;

  const [{ results: allWorkouts }, { results: sets }, { results: allRuns }] = await env.DB.batch([
    env.DB.prepare("SELECT id, title, start_time, end_time FROM workouts ORDER BY start_time"),
    env.DB.prepare("SELECT workout_id, exercise_title, set_type, weight_lbs, reps FROM sets"),
    env.DB.prepare("SELECT id, name, start_time, distance_km, moving_seconds, elevation_m, route FROM runs ORDER BY start_time"),
  ]);

  const day = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
  // Only the past year counts: from the day after this date last year, up to today.
  const today = day.format(new Date());
  const from = new Date(today + "T12:00:00Z");
  from.setUTCFullYear(from.getUTCFullYear() - 1);
  from.setUTCDate(from.getUTCDate() + 1);
  const since = from.toISOString().slice(0, 10);
  const workouts = allWorkouts.filter((w) => day.format(new Date(w.start_time)) >= since);
  const runs = allRuns.filter((r) => day.format(new Date(r.start_time)) >= since);
  const byId = {};
  let minutes = 0;
  const days = {};
  for (const w of workouts) {
    const d = day.format(new Date(w.start_time));
    byId[w.id] = { date: d, title: w.title };
    const dd = (days[d] ||= { lift: 0, run: 0, titles: [] });
    dd.lift++;
    dd.titles.push({ kind: "lift", title: safeTitle(w.title, "Workout") });
    const m = (new Date(w.end_time) - new Date(w.start_time)) / 60000;
    if (m > 0 && m < 600) minutes += m;
  }

  let pounds = 0, workSets = 0;
  const lifts = {}; // exercise -> { sessions:Set, best:{...}, top:{...}, perWorkout:{id: e1rm set} }
  for (const s of sets) {
    if (s.set_type === "warmup" || !byId[s.workout_id]) continue;
    workSets++;
    if (s.weight_lbs > 0 && s.reps > 0) pounds += s.weight_lbs * s.reps;
    const L = (lifts[s.exercise_title] ||= { sessions: new Set(), heaviest: null, perWorkout: {} });
    L.sessions.add(s.workout_id);
    if (!(s.weight_lbs > 0 && s.reps > 0)) continue;
    const w = byId[s.workout_id];
    if (!w) continue;
    if (!L.heaviest || s.weight_lbs > L.heaviest.weight || (s.weight_lbs === L.heaviest.weight && s.reps > L.heaviest.reps)) {
      L.heaviest = { weight: s.weight_lbs, reps: s.reps, date: w.date };
    }
    // Estimated one-rep max (Epley), only from sets of 12 reps or fewer.
    if (s.reps <= 12) {
      const e = s.weight_lbs * (1 + s.reps / 30);
      const cur = L.perWorkout[s.workout_id];
      if (!cur || e > cur.e1rm) L.perWorkout[s.workout_id] = { date: w.date, e1rm: e, weight: s.weight_lbs, reps: s.reps };
    }
  }

  const ranked = Object.entries(lifts)
    .filter(([, L]) => L.heaviest)
    .sort((a, b) => b[1].sessions.size - a[1].sessions.size);

  const progress = ranked
    .filter(([, L]) => Object.keys(L.perWorkout).length >= 5)
    .slice(0, 6)
    .map(([name, L]) => ({
      name,
      points: Object.values(L.perWorkout)
        .sort((a, b) => (a.date < b.date ? -1 : 1))
        .map((p) => ({ date: p.date, e1rm: Math.round(p.e1rm), weight: p.weight, reps: p.reps })),
    }));

  let km = 0, runMinutes = 0;
  for (const r of runs) {
    const d = day.format(new Date(r.start_time));
    const dd = (days[d] ||= { lift: 0, run: 0, titles: [] });
    dd.run++;
    dd.titles.push({ kind: "run", title: safeTitle(r.name, "Run") });
    km += r.distance_km || 0;
    runMinutes += (r.moving_seconds || 0) / 60;
  }
  const last = allRuns[allRuns.length - 1];
  const latest_run = last
    ? { id: last.id, name: safeTitle(last.name, "Run"), start_time: last.start_time, date: day.format(new Date(last.start_time)),
        distance_km: last.distance_km, moving_seconds: last.moving_seconds, elevation_m: last.elevation_m, route: last.route || null }
    : null;

  // Weeks in a row (Monday to Sunday) with at least one workout, counting back from this week.
  const weekOf = (d) => { const t = new Date(d + "T12:00:00Z"); const dow = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - dow); return t.toISOString().slice(0, 10); };
  const weeks = new Set(Object.keys(days).map(weekOf));
  let streak = 0;
  const cursor = new Date(weekOf(day.format(new Date())) + "T12:00:00Z");
  if (!weeks.has(cursor.toISOString().slice(0, 10))) cursor.setUTCDate(cursor.getUTCDate() - 7); // this week may not have started yet
  while (weeks.has(cursor.toISOString().slice(0, 10))) { streak++; cursor.setUTCDate(cursor.getUTCDate() - 7); }

  const body = {
    totals: {
      workouts: workouts.length,
      hours: Math.round(minutes / 60),
      pounds: Math.round(pounds),
      sets: workSets,
      since,
      week_streak: streak,
      runs: runs.length,
      km: Math.round(km * 10) / 10,
      run_hours: Math.round(runMinutes / 60),
    },
    latest_run,
    days,
    progress,
  };
  const res = json(body, 200, TTL);
  waitUntil(cache.put(key, res.clone()));
  return res;
}

function json(body, status, maxAge = 0) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": maxAge ? `public, max-age=${maxAge}` : "no-store" },
  });
}
