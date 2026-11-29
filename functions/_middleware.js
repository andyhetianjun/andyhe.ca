// Password gate for the test copy of the site.
// Why: I wanted to build and try the real site on the real domain before showing it to
// anyone. andyhe.ca shows a "working on it" page; the work in progress lives at /testing.
// Everything under /testing and /api needs the test password (set as the
// encrypted variable TEST_PASSWORD in Cloudflare Pages). Everything else is public.
const COOKIE = "andyhe_test";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export async function onRequest(ctx) {
  const { request, env, next } = ctx;
  const url = new URL(request.url);
  const path = url.pathname;
  // /api/spotify-log is called by the 30-minute worker, which can't sign in; it checks its own key.
  const gated = path !== "/api/spotify-log" && (path === "/testing" || path.startsWith("/testing/") || path.startsWith("/api/"));
  if (!gated) return next();

  if (path === "/testing") return Response.redirect(url.origin + "/testing/", 301);

  const password = env.TEST_PASSWORD || "";

  if (path === "/testing/login" && request.method === "POST") {
    const form = await request.formData();
    const tried = String(form.get("password") || "");
    if (password && (await same(await token(tried), await token(password)))) {
      return new Response(null, {
        status: 303,
        headers: {
          location: "/testing/",
          "set-cookie": `${COOKIE}=${await token(password)}; Path=/; Max-Age=${MAX_AGE}; HttpOnly; Secure; SameSite=Lax`,
        },
      });
    }
    await new Promise((r) => setTimeout(r, 800));
    return loginPage(true);
  }

  const have = readCookie(request.headers.get("cookie") || "", COOKIE);
  if (password && have && (await same(have, await token(password)))) {
    const res = await next();
    const out = new Response(res.body, res);
    out.headers.set("x-robots-tag", "noindex, nofollow");
    out.headers.set("cache-control", "private, no-store");
    return out;
  }

  if (path.startsWith("/api/")) return new Response("Sign in at /testing first", { status: 401 });
  return loginPage(false);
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

function loginPage(wrong) {
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>Test site, Andy He</title>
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
<h1>Test site</h1>
<p>This is Andy's work-in-progress copy. Enter the test password to see it.</p>
<form method="post" action="/testing/login">
<label for="pw">Test password</label>
<input id="pw" name="password" type="password" autocomplete="current-password" required autofocus>
${wrong ? '<p class="err" role="alert">That password didn\'t work. Try again.</p>' : ""}
<button type="submit">Open test site</button>
</form>
<p style="margin-top:32px"><a href="/">Back to andyhe.ca</a></p>
</main></body></html>`;
  return new Response(html, {
    status: wrong ? 401 : 200,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" },
  });
}
