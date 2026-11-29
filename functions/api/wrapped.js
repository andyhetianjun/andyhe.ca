// GET /api/wrapped?range=short_term|medium_term|long_term
// Andy's Spotify "Wrapped" for the last 4 weeks, 6 months or year: top songs and artists
// from Spotify, plus minutes listened, plays of the #1 song, his longest daily listening
// streak and a listening clock from the site's own play log (lib/plays.js).
// Grown from his Monthly Spotify Wrapped project. Needs the user-top-read permission
// (approve once at /api/spotify-connect).
//
// Why it works this way:
// - Top songs and artists come from /me/top. Since Spotify's February 2026 changes, small
//   apps can't batch-fetch tracks or artists or see popularity, and /me/top gives a ranking
//   with no counts. Anything with a number in it (minutes, plays, streaks, hours) comes from
//   the play log instead, so every number is something that really happened.
// - Spotify leaves the genre list empty for many artists now, so the card never depends on
//   genres: an artist without one shows how many of the top songs they're on.
// - Results are kept for an hour. The log only grows every 30 minutes, and this keeps the
//   site well inside Spotify's request limits no matter how many people open the card.
// - Only songs and artists are linked. Nothing here links to or names the Spotify account.
import { accessToken } from "../../lib/spotify.js";
import { listeningStats } from "../../lib/plays.js";

const DAYS = { short_term: 28, medium_term: 182, long_term: 365 }; // Spotify's windows, roughly
const TTL = 3600;

export async function onRequestGet({ env, request, waitUntil }) {
  const url = new URL(request.url);
  const range = DAYS[url.searchParams.get("range")] ? url.searchParams.get("range") : "short_term";
  const cache = caches.default;
  const key = new Request(new URL("/__cache/wrapped-v3-" + range, request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;

  const a = await accessToken(env);
  if (a.error) return json({ error: a.error }, a.status);
  const auth = { authorization: "Bearer " + a.token };
  const [tr, ar] = await Promise.all([
    fetch(`https://api.spotify.com/v1/me/top/tracks?time_range=${range}&limit=50`, { headers: auth }),
    fetch(`https://api.spotify.com/v1/me/top/artists?time_range=${range}&limit=50`, { headers: auth }),
  ]);
  if (tr.status === 401 || tr.status === 403 || ar.status === 401 || ar.status === 403) return json({ error: "needs_permission" }, 403);
  if (!tr.ok || !ar.ok) return json({ error: "Spotify returned " + (tr.ok ? ar.status : tr.status) }, 502);
  const tracks = (await tr.json()).items || [];
  const artists = (await ar.json()).items || [];
  if (!tracks.length) return json({ error: "Not enough listening yet" }, 404);

  const img = (list, i) => ((list || [])[i] || (list || [])[0] || {}).url || "";
  // How many of the top songs each artist is on.
  const songsBy = {};
  tracks.forEach((t) => (t.artists || []).forEach((x) => { if (x.id) songsBy[x.id] = (songsBy[x.id] || 0) + 1; }));
  // Genres, weighted so higher-ranked artists count more.
  const genreScore = {};
  artists.forEach((x, i) => (x.genres || []).forEach((g) => { genreScore[g] = (genreScore[g] || 0) + (artists.length - i); }));

  const t0 = tracks[0];
  const since = new Date(Date.now() - DAYS[range] * 86400000).toISOString();
  const listening = await listeningStats(env, since, { id: t0.id, name: t0.name, artist: ((t0.artists || [])[0] || {}).name });

  const body = {
    range,
    updated: new Date().toISOString(),
    tracks: tracks.slice(0, 5).map((t) => ({
      id: t.id,
      name: t.name,
      artists: (t.artists || []).map((x) => x.name).join(", "),
      image: img(t.album && t.album.images, 1),
      url: t.external_urls && t.external_urls.spotify,
    })),
    artists: artists.slice(0, 5).map((x) => ({
      name: x.name,
      image: img(x.images, 1),
      genre: (x.genres || [])[0] || "",
      songs: songsBy[x.id] || 0,
      url: x.external_urls && x.external_urls.spotify,
    })),
    genres: Object.entries(genreScore).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([g]) => g),
    songs_counted: tracks.length,
    listening, // null until the play log has something in this window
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
