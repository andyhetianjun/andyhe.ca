// GET /api/wrapped?range=short_term|medium_term|long_term
// Andy's Spotify "Wrapped": top songs and artists for the last 4 weeks, 6 months or year,
// plus his top decade, top genres, the artist with the most songs in his top 50, and how
// many different artists are in his top 50 songs.
// Grown from his Monthly Spotify Wrapped project. Needs the user-top-read permission
// (approve once at /api/spotify-connect).
//
// Why it works this way:
// - Everything is worked out from two calls (/me/top/tracks and /me/top/artists). Since
//   Spotify's February 2026 changes, small apps can't batch-fetch tracks or artists or see
//   popularity, so every number here only uses fields those two calls still return.
// - Spotify leaves the genre list empty for many artists now, so the card never depends on
//   genres: when there are none it shows the artist with the most songs in the top 50 instead.
// - Results are kept for 6 hours. Top lists change slowly, and this keeps the site well
//   inside Spotify's request limits no matter how many people open the card.
// - Only songs and artists are linked. Nothing here links to or names the Spotify account.
import { accessToken } from "../../lib/spotify.js";

const RANGES = ["short_term", "medium_term", "long_term"];
const TTL = 6 * 3600;

export async function onRequestGet({ env, request, waitUntil }) {
  const url = new URL(request.url);
  const range = RANGES.includes(url.searchParams.get("range")) ? url.searchParams.get("range") : "short_term";
  const cache = caches.default;
  const key = new Request(new URL("/__cache/wrapped-v2-" + range, request.url).toString());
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
  // Decades, from each top song's release year.
  const decadeCount = {};
  let years = 0;
  for (const t of tracks) {
    const y = parseInt(((t.album && t.album.release_date) || "").slice(0, 4), 10);
    if (!y) continue;
    const d = Math.floor(y / 10) * 10;
    decadeCount[d] = (decadeCount[d] || 0) + 1;
    years++;
  }
  const decades = Object.keys(decadeCount).map(Number).sort((x, y) => x - y)
    .map((d) => ({ decade: d + "s", share: Math.round((decadeCount[d] / years) * 100) }));
  const topDecade = decades.slice().sort((x, y) => y.share - x.share)[0];
  // Genres, weighted so higher-ranked artists count more.
  const genreScore = {};
  artists.forEach((x, i) => (x.genres || []).forEach((g) => { genreScore[g] = (genreScore[g] || 0) + (artists.length - i); }));
  const genres = Object.entries(genreScore).sort((x, y) => y[1] - x[1]).slice(0, 5).map(([g]) => g);
  // How many of the top songs each artist is on.
  const songsBy = {};
  const nameOf = {};
  tracks.forEach((t) => (t.artists || []).forEach((x) => {
    if (!x.id) return;
    songsBy[x.id] = (songsBy[x.id] || 0) + 1;
    nameOf[x.id] = x.name;
  }));
  const most = Object.entries(songsBy).sort((x, y) => y[1] - x[1])[0];

  const body = {
    range,
    updated: new Date().toISOString(),
    tracks: tracks.slice(0, 5).map((t) => ({
      id: t.id,
      name: t.name,
      artists: (t.artists || []).map((x) => x.name).join(", "),
      image: img(t.album && t.album.images, 1),
      big_image: img(t.album && t.album.images, 0),
      url: t.external_urls && t.external_urls.spotify,
    })),
    artists: artists.slice(0, 5).map((x) => ({
      name: x.name,
      image: img(x.images, 1),
      genre: (x.genres || [])[0] || "",
      songs: songsBy[x.id] || 0,
      url: x.external_urls && x.external_urls.spotify,
    })),
    top_decade: topDecade ? topDecade.decade : null,
    decades,
    genres,
    most_songs: most && most[1] > 1 ? { name: nameOf[most[0]], songs: most[1] } : null,
    unique_artists: Object.keys(songsBy).length,
    songs_counted: tracks.length,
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
