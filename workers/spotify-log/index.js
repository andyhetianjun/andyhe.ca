// Runs every 30 minutes on Cloudflare: asks the site to save Andy's newest Spotify plays.
// Why a separate worker: Cloudflare Pages has no timer of its own, and the Spotify keys live
// with the site, so this only knocks on the door (with LOG_KEY) and the site does the work.
export default {
  async scheduled(event, env, ctx) {
    const r = await fetch("https://andyhe.ca/api/spotify-log", { method: "POST", headers: { "x-log-key": env.LOG_KEY } });
    if (!r.ok) throw new Error("spotify-log returned " + r.status);
  },
};
