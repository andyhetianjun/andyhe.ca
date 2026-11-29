// GET /api/spotify-connect
// Sends Andy to Spotify to approve the site (now including his top songs and artists).
// This lives under /api, which needs the site password, so only Andy can start it.
// Keep it behind a sign-in if the password gate is ever removed.
import { SCOPES, makeState } from "../../lib/spotify.js";

export async function onRequestGet({ env, request }) {
  if (!env.SPOTIFY_CLIENT_ID || !env.SPOTIFY_CLIENT_SECRET) return new Response("Spotify app is not set up", { status: 503 });
  const redirect = new URL("/spotify-callback", request.url).toString();
  const u = new URL("https://accounts.spotify.com/authorize");
  u.search = new URLSearchParams({
    response_type: "code",
    client_id: env.SPOTIFY_CLIENT_ID,
    scope: SCOPES,
    redirect_uri: redirect,
    state: await makeState(env),
    show_dialog: "true",
  }).toString();
  return Response.redirect(u.toString(), 302);
}
