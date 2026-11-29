// Spotify sign-in shared by the music endpoints.
// The refresh token lives in D1 (table app_tokens, saved when Andy approves the site
// through /api/spotify-connect). The SPOTIFY_REFRESH_TOKEN variable is the older fallback.
// SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET are encrypted variables in Cloudflare Pages.

export const SCOPES = "user-read-currently-playing user-read-recently-played user-top-read";

async function storedRefreshToken(env) {
  if (!env.DB) return null;
  try {
    const row = await env.DB.prepare("SELECT value FROM app_tokens WHERE name = 'spotify_refresh'").first();
    return row ? row.value : null;
  } catch (e) {
    return null; // table not created yet
  }
}

export async function saveRefreshToken(env, value) {
  await env.DB.prepare(
    "INSERT INTO app_tokens (name, value, updated_at) VALUES ('spotify_refresh', ?1, ?2) " +
    "ON CONFLICT(name) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
  ).bind(value, new Date().toISOString()).run();
}

function basic(env) {
  return "Basic " + btoa(env.SPOTIFY_CLIENT_ID + ":" + env.SPOTIFY_CLIENT_SECRET);
}

// Returns { token } or { error, status }.
export async function accessToken(env) {
  if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET) return { error: "Spotify is not connected yet", status: 503 };
  const refresh = (await storedRefreshToken(env)) || env.SPOTIFY_REFRESH_TOKEN;
  if (!refresh) return { error: "Spotify is not connected yet", status: 503 };
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { authorization: basic(env), "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh }),
  });
  if (!res.ok) return { error: "Spotify sign-in failed", status: 502 };
  const d = await res.json();
  // Spotify sometimes hands out a new refresh token; keep it so sign-in keeps working.
  if (d.refresh_token && d.refresh_token !== refresh && env.DB) await saveRefreshToken(env, d.refresh_token).catch(() => {});
  return { token: d.access_token };
}

// Swaps the one-time code from Spotify's approval page for a refresh token.
export async function exchangeCode(env, code, redirectUri) {
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { authorization: basic(env), "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri }),
  });
  if (!res.ok) return null;
  const d = await res.json();
  return d.refresh_token || null;
}

// A short-lived signed value so only links made by /api/spotify-connect are accepted.
async function hmac(env, text) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.SPOTIFY_CLIENT_SECRET),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/[+/=]/g, (c) => ({ "+": "-", "/": "_", "=": "" }[c]));
}
export async function makeState(env) {
  const t = String(Date.now());
  return t + "." + (await hmac(env, "spotify-connect:" + t));
}
export async function checkState(env, state) {
  const [t, sig] = String(state || "").split(".");
  if (!t || !sig || Date.now() - Number(t) > 15 * 60 * 1000) return false;
  return sig === (await hmac(env, "spotify-connect:" + t));
}
