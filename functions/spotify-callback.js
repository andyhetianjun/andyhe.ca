// GET /spotify-callback
// Spotify sends Andy here after he approves the site.
// If he started from /api/spotify-connect (signed state), the code is swapped for a
// refresh token right here and saved, so there is nothing to copy.
// Otherwise it shows the one-time code, as before. The code expires in about 10 minutes
// and only works together with the app's secret, which never leaves Cloudflare.
import { checkState, exchangeCode, saveRefreshToken } from "../lib/spotify.js";

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  const code = u.searchParams.get("code");
  const err = u.searchParams.get("error");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let saved = null;
  if (code && env.DB && (await checkState(env, u.searchParams.get("state")))) {
    const refresh = await exchangeCode(env, code, u.origin + "/spotify-callback");
    if (refresh) { await saveRefreshToken(env, refresh); saved = true; } else saved = false;
  }
  const body = saved === true
    ? `<h1>Spotify connected</h1><p>Your top songs and artists will show on your site within a few minutes. You can close this page.</p>`
    : saved === false
    ? `<h1>That didn't work</h1><p>Spotify approved, but the site couldn't finish connecting. Try the link again.</p>`
    : code
    ? `<h1>Spotify approved</h1><p>Copy this code and paste it where you were asked for it. It stops working in about 10 minutes.</p>
       <textarea id="c" readonly rows="5">${esc(code)}</textarea><button id="b" type="button">Copy code</button>
       <script>document.getElementById("b").onclick=function(){var t=document.getElementById("c");t.select();navigator.clipboard&&navigator.clipboard.writeText(t.value);this.textContent="Copied";};</script>`
    : `<h1>Not approved</h1><p>Spotify said: ${esc(err || "no code was sent")}. You can close this page and try the link again.</p>`;
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Spotify</title>
<style>body{margin:0;background:#0b0f17;color:#e2c27a;font:17px/1.5 system-ui,sans-serif}main{max-width:32rem;margin:0 auto;padding:48px 16px}h1{margin:0 0 8px}textarea{width:100%;font:14px ui-monospace,monospace;padding:10px;border:1px solid #3a3628;border-radius:6px;word-break:break-all;background:#121824;color:#e2c27a}button{margin-top:10px;font:inherit;padding:10px 16px;border:0;border-radius:6px;background:#d4af37;color:#0b0f17;cursor:pointer}</style></head><body><main>${body}</main></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex", "referrer-policy": "no-referrer" } }
  );
}
