// Andy's Spotify Wrapped, opened from "What I'm listening to now!".
// Grown from his Monthly Spotify Wrapped project (top songs and artists, the #1 song playable),
// now with three time ranges, minutes listened, plays of the #1 song, his longest daily
// listening streak and a listening clock.
//
// Why it works this way:
// - It opens as a card over the home page instead of a new page, so the home page stays
//   one screen and the music section stays small until someone wants more.
// - The button only appears once real numbers have loaded. A visitor never sees an empty
//   or broken card if Spotify is down or not connected.
// - It stays in the site's midnight and gold instead of taking colours from album covers,
//   so it looks like part of the site rather than a different app.
// - The numbers are things that really happened (minutes, plays, days in a row, hours of
//   the day), not rankings dressed up as stats.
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

  // ---- The dialog ----
  var dlg, inner, current = "short_term";
  function build() {
    dlg = el("dialog", "wrapped");
    dlg.setAttribute("aria-labelledby", "wr-title");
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

    if (d.listening) inner.appendChild(listening(d.listening, d.tracks[0]));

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
    foot.appendChild(document.createTextNode(". Songs and artists come straight from Spotify; minutes, plays and times come from my own log of every song played. Updates every hour."));
    inner.appendChild(foot);

  }

  // Minutes listened, plays of the #1 song, longest streak, and the listening clock.
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function hourName(h) { return (h % 12 || 12) + (h < 12 ? " am" : " pm"); }
  function listening(L, top) {
    var box = el("section", "wr-listen");
    var stats = el("dl", "wr-stats");
    var facts = [[L.minutes.toLocaleString("en-CA"), "Minutes listened"]];
    if (L.top_plays && top) facts.push([L.top_plays + (L.top_plays === 1 ? " play" : " plays"), "Of my #1 song, " + top.name]);
    if (L.streak) facts.push([L.streak + (L.streak === 1 ? " day" : " days"), "Longest listening streak"]);
    facts.forEach(function (f) { var w = el("div"); w.appendChild(el("dt", null, f[1])); w.appendChild(el("dd", null, f[0])); stats.appendChild(w); });
    box.appendChild(stats);

    // A single-colour bar per hour: one series, so no legend; the label names it.
    var max = Math.max.apply(null, L.clock), peak = L.clock.indexOf(max);
    if (max > 0) {
      var clock = el("div", "wr-clock");
      var head = el("p", "wr-label");
      var title = el("span", null, "When I listen"), read = el("span", "wr-read");
      var resting = "Most around " + hourName(peak);
      read.textContent = resting;
      head.appendChild(title); head.appendChild(read);
      clock.appendChild(head);
      var bars = el("div", "wr-bars");
      bars.setAttribute("role", "img");
      bars.setAttribute("aria-label", "Minutes listened by hour of the day. Most around " + hourName(peak) + ".");
      L.clock.forEach(function (m, h) {
        var b = el("span", h === peak ? "peak" : null);
        var fill = el("i"); fill.style.height = Math.max(m > 0 ? 4 : 0, Math.round((m / max) * 100)) + "%";
        b.appendChild(fill);
        var say = hourName(h) + ": " + m.toLocaleString("en-CA") + (m === 1 ? " minute" : " minutes");
        b.title = say;
        b.onmouseenter = function () { read.textContent = say; };
        b.onmouseleave = function () { read.textContent = resting; };
        bars.appendChild(b);
      });
      clock.appendChild(bars);
      var axis = el("div", "wr-axis");
      ["12 am", "6 am", "12 pm", "6 pm", ""].forEach(function (t) { axis.appendChild(el("span", null, t)); });
      clock.appendChild(axis);
      box.appendChild(clock);
    }
    if (L.counting_since) {
      var p = L.counting_since.split("-");
      box.appendChild(el("p", "wr-label wr-since", "Counting since " + MONTHS[+p[1] - 1] + " " + (+p[2]) + ", " + p[0] + "."));
    }
    return box;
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
