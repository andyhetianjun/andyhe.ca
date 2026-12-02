// The site is public. Two jobs are left for this file:
// - Old /testing links (from when the site was built behind a password) move to the same
//   page at the root, so any shared or bookmarked link still works.
// - /api/spotify-connect, which re-approves Spotify for the site, stays behind Andy's
//   password (the encrypted variable TEST_PASSWORD in Cloudflare Pages). Nobody else should
//   be able to connect a different Spotify account to the site.
// /api/spotify-log checks its own key (it's called by the 30-minute worker).
const COOKIE = "andyhe_test";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const PRIVATE = ["/api/spotify-connect"];

export async function onRequest(ctx) {
  const { request, env, next } = ctx;
  const url = new URL(request.url);
  const path = url.pathname;

  if (path === "/testing" || path.startsWith("/testing/")) {
    return Response.redirect(url.origin + (path.slice("/testing".length) || "/") + url.search, 301);
  }

  const password = env.TEST_PASSWORD || "";

  if (path === "/login" && request.method === "POST") {
    const form = await request.formData();
    const tried = String(form.get("password") || "");
    const back = PRIVATE.includes(String(form.get("next"))) ? String(form.get("next")) : "/";
    if (password && (await same(await token(tried), await token(password)))) {
      return new Response(null, {
        status: 303,
        headers: {
          location: back,
          "set-cookie": `${COOKIE}=${await token(password)}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`,
        },
      });
    }
    await new Promise((r) => setTimeout(r, 800));
    return loginPage(true, back);
  }

  if (!PRIVATE.includes(path)) return next();

  const have = readCookie(request.headers.get("cookie") || "", COOKIE);
  if (password && have && (await same(have, await token(password)))) {
    const res = await next();
    const out = new Response(res.body, res);
    out.headers.set("cache-control", "private, no-store");
    return out;
  }
  return loginPage(false, path);
}

async function token(pw) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("andyhe-testing-v1"));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function same(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function readCookie(header, name) {
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return "";
}

function loginPage(wrong, next) {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Sign in, Andy He</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@800&family=Instrument+Sans:wght@400;600&display=swap">
<style>
:root{color-scheme:dark;--paper:#0b0f17;--ink:#e2c27a;--muted:#a8925f;--line:#3a3628;--plate:#d4af37;--plate-ink:#0b0f17}
*{box-sizing:border-box}body{margin:0;min-height:100vh;background:radial-gradient(ellipse 80% 70% at 50% 42%,#1a2231 0%,#0b0f17 62%,#06080d 100%) fixed #0b0f17;color:var(--ink);font:1.0625rem/1.55 "Instrument Sans",system-ui,sans-serif}
main{max-width:26rem;margin:0 auto;padding:72px 16px}
h1{font:800 3.4rem/.9 "Big Shoulders Display",Impact,sans-serif;margin:0 0 12px}
p{color:var(--muted);margin:0 0 24px}
label{display:block;font-weight:600;margin-bottom:6px}
input{width:100%;font:inherit;padding:10px 12px;border:1px solid var(--line);border-radius:6px;background:transparent;color:inherit}
input:focus-visible,button:focus-visible{outline:2px solid var(--plate);outline-offset:2px}
button{margin-top:12px;font:600 1rem/1 inherit;font-family:inherit;padding:12px 18px;border:0;border-radius:6px;background:var(--plate);color:var(--plate-ink);cursor:pointer}
.err{color:#ff9a8a;margin:10px 0 0}
a{color:inherit}
</style></head>
<body><main>
<h1>Sign in</h1>
<p>This page is only for Andy.</p>
<form method="post" action="/login">
<input type="hidden" name="next" value="${next}">
<label for="pw">Password</label>
<input id="pw" name="password" type="password" autocomplete="current-password" required autofocus>
${wrong ? '<p class="err" role="alert">That password didn\'t work. Try again.</p>' : ""}
<button type="submit">Continue</button>
</form>
<p style="margin-top:32px"><a href="/">Back to andyhe.ca</a></p>
</main></body></html>`;
  return new Response(html, {
    status: wrong ? 401 : 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" },
  });
}
