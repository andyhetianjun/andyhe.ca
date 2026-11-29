// Andy's listening log, used for minutes listened, play counts, streaks and the listening clock.
//
// Why a log: Spotify's API has no play counts or minutes listened, and "recently played" only
// remembers the last 50 songs. So every 30 minutes the site saves whatever is new into the
// plays table. 50 songs is about 2.5 hours of music, so nothing is missed between saves.
//
// How long a song played: Spotify only lists songs played for at least 30 seconds, and gives
// the time each one finished, not how long it played. A song can't have played longer than
// the gap since the song before it finished, so each play counts as the shorter of
// (song length) and (that gap). Skipped songs then count only for the time they were on.

export async function logRecentPlays(env, token) {
  const last = await env.DB.prepare("SELECT played_at FROM plays ORDER BY played_at DESC LIMIT 1").first();
  const lastMs = last ? Date.parse(last.played_at) : 0;
  const url = "https://api.spotify.com/v1/me/player/recently-played?limit=50" + (lastMs ? "&after=" + lastMs : "");
  const res = await fetch(url, { headers: { authorization: "Bearer " + token } });
  if (!res.ok) return { error: "Spotify returned " + res.status, status: res.status === 401 || res.status === 403 ? 403 : 502 };
  const items = ((await res.json()).items || [])
    .filter((it) => it && it.track && it.track.type !== "episode" && it.played_at)
    .map((it) => ({ t: Date.parse(it.played_at), track: it.track }))
    .filter((it) => it.t > lastMs)
    .sort((a, b) => a.t - b.t);
  let prev = lastMs;
  const rows = items.map(({ t, track }) => {
    const gap = prev ? t - prev : Infinity;
    prev = t;
    const len = track.duration_ms || 0;
    return env.DB.prepare(
      "INSERT OR IGNORE INTO plays (played_at, track_id, track, artist, ms, source) VALUES (?1, ?2, ?3, ?4, ?5, 'log')"
    ).bind(new Date(t).toISOString(), track.id || null, track.name || "", ((track.artists || [])[0] || {}).name || "", Math.max(0, Math.min(len, gap)));
  });
  if (rows.length) await env.DB.batch(rows);
  return { saved: rows.length };
}

const TZ = "America/Toronto";
const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });

// Numbers for one time window: minutes, plays of the #1 song, longest streak and the clock.
// Times are grouped by UTC hour in the database, then turned into Toronto days and hours here
// (Toronto is always a whole number of hours from UTC, so this is exact, daylight saving included).
export async function listeningStats(env, sinceIso, top) {
  if (!env.DB) return null;
  let hours, first, topCount;
  try {
    [hours, first, topCount] = await env.DB.batch([
      env.DB.prepare("SELECT substr(played_at, 1, 13) AS h, COUNT(*) AS n, SUM(ms) AS ms FROM plays WHERE played_at >= ?1 GROUP BY h").bind(sinceIso),
      env.DB.prepare("SELECT MIN(played_at) AS m FROM plays"),
      env.DB.prepare(
        "SELECT COUNT(*) AS n FROM plays WHERE played_at >= ?1 AND (track_id = ?2 OR (lower(track) = lower(?3) AND lower(artist) = lower(?4)))"
      ).bind(sinceIso, (top && top.id) || "", (top && top.name) || "", (top && top.artist) || ""),
    ]);
  } catch (e) {
    return null; // table not created yet
  }
  const rows = hours.results || [];
  if (!rows.length) return null;
  let ms = 0;
  const clock = new Array(24).fill(0);
  const days = new Set();
  for (const r of rows) {
    const p = {};
    for (const x of parts.formatToParts(new Date(r.h + ":00:00Z"))) p[x.type] = x.value;
    clock[Number(p.hour) % 24] += r.ms / 60000;
    days.add(`${p.year}-${p.month}-${p.day}`);
    ms += r.ms;
  }
  // Longest run of days in a row with at least one song.
  let streak = 0, run = 0, prev = null;
  for (const d of [...days].sort()) {
    const t = Date.parse(d + "T00:00:00Z");
    run = prev !== null && t - prev === 86400000 ? run + 1 : 1;
    streak = Math.max(streak, run);
    prev = t;
  }
  const firstPlay = (first.results && first.results[0] && first.results[0].m) || sinceIso;
  return {
    minutes: Math.round(ms / 60000),
    top_plays: (topCount.results && topCount.results[0] && topCount.results[0].n) || 0,
    streak,
    clock: clock.map((m) => Math.round(m)),
    counting_since: firstPlay > sinceIso ? firstPlay.slice(0, 10) : null, // set when the log doesn't cover the whole window yet
  };
}
