// POST /api/spotify-log
// Saves Andy's newest Spotify plays to the plays table (see lib/plays.js).
// Called every 30 minutes by the spotify-log worker, which sends the shared LOG_KEY.
// The password gate lets this one path through, so it checks the key itself.
import { accessToken } from "../../lib/spotify.js";
import { logRecentPlays } from "../../lib/plays.js";

export async function onRequestPost({ env, request }) {
  const key = request.headers.get("x-log-key") || "";
  if (!env.LOG_KEY || !(await same(key, env.LOG_KEY))) return new Response("Not allowed", { status: 403 });
  if (!env.DB) return json({ error: "No database" }, 503);
  const a = await accessToken(env);
  if (a.error) return json({ error: a.error }, a.status);
  const r = await logRecentPlays(env, a.token);
  return json(r, r.error ? r.status : 200);
}

async function same(a, b) {
  const enc = (s) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  const [x, y] = await Promise.all([enc(a), enc(b)]);
  const u = new Uint8Array(x), v = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < u.length; i++) diff |= u[i] ^ v[i];
  return diff === 0;
}

function json(body, status) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}
