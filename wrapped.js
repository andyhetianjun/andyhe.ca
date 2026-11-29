// Andy's Spotify Wrapped, opened from "What I'm listening to now!".
// Grown from his Monthly Spotify Wrapped project: top songs and artists, top decade,
// genres and artist count, now with three time ranges, cover art, artist photos,
// a decade breakdown, the #1 song playable, and colours taken from the #1 cover.
//
// Why it works this way:
// - It opens as a card over the home page instead of a new page, so the home page stays
//   one screen and the music section stays small until someone wants more.
// - The button only appears once real numbers have loaded. A visitor never sees an empty
//   or broken card if Spotify is down or not connected.
// - The card takes its colour from the #1 album cover, the way Spotify's own Wrapped
//   changes colour, but keeps it light enough to read on the midnight background.
// - The other two time ranges load in the background as soon as the card opens, so
//   switching tabs is instant.
(function () {
  var RANGES = [
    { key: "short_term", tab: "4 weeks", title: "My last 4 weeks" },
    { key: "medium_term", tab: "6 months", title: "My last 6 months" },
    { key: "long_term", tab: "1 year", title: "My past year" }
  ];
  var REPO = "https://github.com/andyhetianjun/monthly-wrapped";
  var cache = {};

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function get(range) {
    if (cache[range]) return cache[range];
    var p = window.WRAPPED_SAMPLE ? Promise.resolve(window.WRAPPED_SAMPLE[range] || window.WRAPPED_SAMPLE.short_term)
      : fetch("/api/wrapped?range=" + range, { headers: { accept: "application/json" } })
          .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    cache[range] = p;
    p.catch(function () { delete cache[range]; });
    return p;
  }

  // ---- Colours from the #1 cover (falls back to gold) ----
  function accentFrom(url) {
    return new Promise(function (resolve) {
      if (!url) return resolve(null);
      var img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = function () {
        try {
          var c = document.createElement("canvas"); c.width = c.height = 24;
          var x = c.getContext("2d"); x.drawImage(img, 0, 0, 24, 24);
          var d = x.getImageData(0, 0, 24, 24).data, best = null, bestScore = -1;
          for (var i = 0; i < d.length; i += 4) {
            var hsl = toHsl(d[i], d[i + 1], d[i + 2]), score = hsl[1] * (1 - Math.abs(hsl[2] - 0.5));
            if (hsl[1] > 0.3 && hsl[2] > 0.2 && hsl[2] < 0.85 && score > bestScore) { bestScore = score; best = hsl; }
          }
          if (!best) return resolve(null);
          // Bright enough to read on the midnight card.
          resolve("hsl(" + Math.round(best[0] * 360) + " " + Math.round(Math.min(best[1], 0.75) * 100) + "% " + Math.round(Math.max(best[2], 0.66) * 100) + "%)");
        } catch (e) { resolve(null); }
      };
      img.onerror = function () { resolve(null); };
      img.src = url;
    });
  }
  function toHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min, h = 0, s = 0;
    if (d) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }

  // ---- The dialog ----
  var dlg, inner, current = "short_term";
  function build() {
    dlg = el("dialog", "wrapped");
    dlg.setAttribute("aria-labelledby", "wr-title");
    dlg.appendChild(el("div", "wr-bg"));
    inner = el("div", "wr-inner");
    dlg.appendChild(inner);
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", function () { var f = dlg.querySelector("iframe"); if (f) f.remove(); });
    document.body.appendChild(dlg);
  }

  function render(range, d) {
    var R = RANGES.filter(function (r) { return r.key === range; })[0];
    inner.textContent = "";
    var head = el("header", "wr-head");
    var t = el("div");
    t.appendChild(el("p", "wr-kicker", "Andy's Wrapped"));
    var h = el("h2", "wr-title", R.title); h.id = "wr-title"; t.appendChild(h);
    head.appendChild(t);
    var x = el("button", "wr-close", "×"); x.type = "button"; x.setAttribute("aria-label", "Close"); x.onclick = function () { dlg.close(); };
    head.appendChild(x);
    inner.appendChild(head);

    var tabs = el("div", "wr-tabs"); tabs.setAttribute("role", "tablist");
    RANGES.forEach(function (r) {
      var b = el("button", "wr-tab", r.tab); b.type = "button"; b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(r.key === range));
      b.onclick = function () { show(r.key); };
      tabs.appendChild(b);
    });
    inner.appendChild(tabs);

    function cap(x) { return String(x).replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
    var grid = el("div", "wr-grid");
    function list(title, items, round) {
      var s = el("section", "wr-list");
      s.appendChild(el("h3", null, title));
      var ol = el("ol");
      items.forEach(function (it, i) {
        var li = el("li", i === 0 ? "first" : null);
        li.appendChild(el("span", "wr-rank", String(i + 1)));
        var im = el("img", round ? "round" : null); if (it.image) im.src = it.image; im.alt = ""; im.loading = "lazy"; im.width = im.height = 44;
        li.appendChild(im);
        var txt = el("div", "wr-txt");
        var a = el("a", "wr-name", it.name); a.href = it.url || "#"; a.target = "_blank"; a.rel = "noopener";
        txt.appendChild(a);
        txt.appendChild(el("span", "wr-sub", it.sub || ""));
        li.appendChild(txt);
        ol.appendChild(li);
      });
      s.appendChild(ol);
      return s;
    }
    grid.appendChild(list("Top songs", d.tracks.map(function (t) { return { name: t.name, sub: t.artists, image: t.image, url: t.url }; })));
    grid.appendChild(list("Top artists", d.artists.map(function (a) {
      var sub = a.genre ? cap(a.genre) : a.songs ? a.songs + (a.songs === 1 ? " song" : " songs") + " in my top " + d.songs_counted : "";
      return { name: a.name, sub: sub, image: a.image, url: a.url };
    }), true));
    inner.appendChild(grid);

    var stats = el("dl", "wr-stats");
    var facts = [["Top decade", d.top_decade || "–"], ["Different artists in my top " + d.songs_counted + " songs", String(d.unique_artists)]];
    if (d.genres && d.genres[0]) facts.push(["Top genre", cap(d.genres[0])]);
    if (d.most_songs) facts.push(["Most songs in my top " + d.songs_counted + " (" + d.most_songs.songs + ")", d.most_songs.name]);
    facts.forEach(function (p) { var w = el("div"); w.appendChild(el("dt", null, p[0])); w.appendChild(el("dd", null, p[1])); stats.appendChild(w); });
    inner.appendChild(stats);

    if (d.decades && d.decades.length) {
      var dec = el("div", "wr-decades");
      dec.appendChild(el("p", "wr-label", "When my top songs came out"));
      var bar = el("div", "wr-bar");
      var max = Math.max.apply(null, d.decades.map(function (x) { return x.share; }));
      d.decades.forEach(function (x) {
        if (!x.share) return;
        var seg = el("span"); seg.style.flexGrow = x.share; seg.style.opacity = (0.35 + 0.65 * x.share / max).toFixed(2);
        seg.title = x.decade + ": " + x.share + "%";
        bar.appendChild(seg);
      });
      dec.appendChild(bar);
      var lab = el("div", "wr-bar-labels");
      // Small slices get no label (it wouldn't fit); hovering the bar still shows them.
      d.decades.forEach(function (x) { if (!x.share) return; var s = el("span", null, x.share >= 12 ? x.decade + " " + x.share + "%" : ""); s.style.flexGrow = x.share; lab.appendChild(s); });
      dec.appendChild(lab);
      inner.appendChild(dec);
    }

    if (d.genres && d.genres.length > 1) {
      var g = el("ul", "wr-genres");
      d.genres.forEach(function (x) { g.appendChild(el("li", null, x)); });
      inner.appendChild(g);
    }

    if (d.tracks[0] && d.tracks[0].id) {
      var f = el("iframe", "wr-player");
      f.src = "https://open.spotify.com/embed/track/" + encodeURIComponent(d.tracks[0].id) + "?utm_source=generator&theme=0";
      f.title = "My #1 song: " + d.tracks[0].name;
      f.loading = "lazy";
      f.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
      inner.appendChild(f);
    }

    var foot = el("p", "wr-foot");
    foot.appendChild(document.createTextNode("Built from my project "));
    var a = el("a", null, "Monthly Spotify Wrapped"); a.href = REPO; a.target = "_blank"; a.rel = "noopener";
    foot.appendChild(a);
    foot.appendChild(document.createTextNode(". Numbers come straight from Spotify and update every few hours."));
    inner.appendChild(foot);

    var top = d.tracks[0] || {};
    dlg.querySelector(".wr-bg").style.backgroundImage = top.big_image ? "url(\"" + top.big_image.replace(/"/g, "") + "\")" : "";
    dlg.style.removeProperty("--wr-accent");
    accentFrom(top.image).then(function (c) { if (c && current === range) dlg.style.setProperty("--wr-accent", c); });
  }

  function show(range) {
    current = range;
    inner.classList.add("loading");
    get(range).then(function (d) { if (current === range) { render(range, d); inner.classList.remove("loading"); } })
      .catch(function () {
        if (current !== range) return;
        inner.classList.remove("loading");
        var note = inner.querySelector(".wr-error") || el("p", "wr-error");
        note.textContent = "Couldn't load this one right now. Try again in a bit.";
        var tabs = inner.querySelector(".wr-tabs");
        if (tabs) tabs.after(note); else inner.appendChild(note);
      });
  }

  function open() {
    if (!dlg) build();
    if (!inner.firstChild) inner.appendChild(el("p", "wr-kicker", "Loading…"));
    dlg.showModal();
    show(current);
    RANGES.forEach(function (r) { get(r.key).catch(function () {}); });
  }

  // Only offer the button once the data is really there.
  function attach(where) {
    get("short_term").then(function (d) {
      if (!d || !d.tracks || !d.tracks.length) return;
      var b = el("button", "wrapped-open", "See my Spotify Wrapped");
      b.type = "button";
      b.onclick = open;
      where.appendChild(b);
    }).catch(function () {});
  }

  window.Wrapped = { attach: attach, open: open };
})();
