// GET /api/now-playing
// Returns the song Andy is playing on Spotify right now, or the last one he played.
// Sign-in is shared with the Wrapped card (lib/spotify.js).
import { accessToken } from "../../lib/spotify.js";

export async function onRequestGet({ env }) {
  const a = await accessToken(env);
  if (a.error) return json({ error: a.error }, a.status);
  const auth = { authorization: "Bearer " + a.token };

  const now = await fetch("https://api.spotify.com/v1/me/player/currently-playing", { headers: auth });
  if (now.status === 200) {
    const d = await now.json();
    if (d && d.item && d.item.type === "track") return json(track(d.item, d.is_playing), 200, 30);
  }

  const recent = await fetch("https://api.spotify.com/v1/me/player/recently-played?limit=1", { headers: auth });
  if (!recent.ok) return json({ error: "Spotify returned " + recent.status }, 502);
  const r = await recent.json();
  const item = r.items && r.items[0] && r.items[0].track;
  if (!item) return json({ error: "Nothing played yet" }, 404);
  return json(track(item, false), 200, 60);
}

function track(t, playing) {
  const images = (t.album && t.album.images) || [];
  return {
    playing: !!playing,
    id: t.id,
    track: t.name,
    artist: (t.artists || []).map((a) => a.name).join(", "),
    album_art: (images[1] || images[0] || {}).url || "",
    url: t.external_urls && t.external_urls.spotify,
  };
}

function json(body, status, maxAge = 0) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": maxAge ? `public, max-age=${maxAge}` : "no-store",
    },
  });
}
