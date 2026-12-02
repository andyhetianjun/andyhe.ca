// Exercise page: totals, latest lift and run, calendar of lifts and runs, strength chart.
(function () {
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function fmt(n) { return Math.round(n).toLocaleString("en-CA"); }
  function lb(n) { return (Math.round(n * 10) / 10).toLocaleString("en-CA") + " lb"; }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function niceDate(d, withYear) { var p = d.split("-"); return MONTHS[+p[1] - 1] + " " + (+p[2]) + (withYear ? ", " + p[0] : ""); }
  var tip = document.getElementById("tip");
  function showTip(x, y, lines) {
    tip.textContent = "";
    lines.forEach(function (l, i) { tip.appendChild(el(i === 0 ? "strong" : "span", null, l)); });
    tip.hidden = false;
    var w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x - w / 2)) + "px";
    tip.style.top = (y - h - 12 < 8 ? y + 16 : y - h - 12) + "px";
    clearTimeout(tipTimer);
    tipTimer = setTimeout(hideTip, 4000); // never leave it hanging
  }
  var tipTimer = null;
  function hideTip() { tip.hidden = true; clearTimeout(tipTimer); }
  // The pop-up only stays while the pointer is on the calendar or chart.
  document.addEventListener("scroll", hideTip, { passive: true, capture: true });
  window.addEventListener("wheel", hideTip, { passive: true });
  document.documentElement.addEventListener("mouseleave", hideTip);
  document.addEventListener("visibilitychange", hideTip);
  window.addEventListener("blur", hideTip);
  document.addEventListener("pointerdown", function (e) { if (!e.target.closest(".cal-grid, .chart svg")) hideTip(); });
  document.addEventListener("pointermove", function (e) { if (!tip.hidden && !e.target.closest(".cal-grid, .chart svg")) hideTip(); }, { passive: true });

  // ---- Latest workout (Instagram-style post) ----
  var box = document.getElementById("post");
  Workout.load().then(function (res) {
    box.textContent = "";
    if (!res || !res.workout) { box.appendChild(el("p", "empty", "No workout to show right now. Check back after the next session.")); return; }
    var w = res.workout, s = Workout.summary(w);
    var post = el("article", "post");
    var head = el("div", "post-head");
    head.appendChild(el("span", "avatar", "AH"));
    var who = el("div");
    who.appendChild(el("p", "handle", "andyhe"));
    who.appendChild(el("p", "where", w.number ? "Workout #" + w.number + " on Hevy" : "Logged on Hevy"));
    head.appendChild(who);
    post.appendChild(head);
    var body = el("div", "post-body");
    body.appendChild(el("h4", "post-title", w.title));
    var stats = el("dl", "stats");
    [["Minutes", s.mins], ["Sets", s.sets], ["lb lifted", s.volume.toLocaleString("en-CA")]].forEach(function (p) {
      var d = el("div"); d.appendChild(el("dt", null, p[0])); d.appendChild(el("dd", null, String(p[1]))); stats.appendChild(d);
    });
    body.appendChild(stats);
    var list = el("ul", "lifts");
    s.lifts.slice(0, 7).forEach(function (l) { var li = el("li"); li.appendChild(el("span", null, l.name)); li.appendChild(el("span", "best", l.best)); list.appendChild(li); });
    body.appendChild(list);
    var map = window.MuscleMap && MuscleMap.fromWorkout(w);
    if (map) {
      var mapBox = el("div", "post-map");
      mapBox.appendChild(map);
      var key = el("p", "map-key");
      key.innerHTML = '<span class="k-main"></span>Main <span class="k-other"></span>Also worked';
      mapBox.appendChild(key);
      body.appendChild(mapBox);
    }
    post.appendChild(body);
    var foot = el("div", "post-foot");
    if (w.description) foot.appendChild(el("p", null, w.description));
    foot.appendChild(el("p", "date", Workout.when(w.start_time)));
    post.appendChild(foot);
    box.appendChild(post);
    if (res.sample) box.appendChild(el("p", "sample-note", "Sample workout for the preview."));
  });

  // ---- History ----
  var load = window.EXERCISE_SAMPLE ? Promise.resolve(window.EXERCISE_SAMPLE)
    : fetch("/api/exercise", { headers: { accept: "application/json" } }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  load.then(render).catch(function () {
    document.querySelectorAll(".lift-section").forEach(function (sec) { if (!sec.contains(box)) sec.hidden = true; });
  });

  function render(d) {
    // Totals
    var t = d.totals, tiles = document.getElementById("totals");
    tiles.textContent = "";
    var list = [["Workouts", fmt(t.workouts)], ["Pounds lifted", fmt(t.pounds)]];
    if (t.runs) list.push(["Runs", fmt(t.runs)], ["Kilometres run", (Math.round(t.km * 10) / 10).toLocaleString("en-CA")]);
    list.push(["Hours trained", fmt(t.hours + (t.run_hours || 0))], ["Weeks in a row", fmt(t.week_streak)]);
    tiles.classList.toggle("six", list.length === 6);
    list.forEach(function (p) {
      var x = el("div"); x.appendChild(el("dt", null, p[0])); x.appendChild(el("dd", null, p[1])); tiles.appendChild(x);
    });
    if (t.since) {
      var h2 = tiles.parentNode.querySelector("h2");
      h2.textContent = "Past year ";
      h2.appendChild(el("span", "h-sub", "since " + niceDate(t.since, true)));
    }

    if (d.latest_run) runCard(d.latest_run);
    calendar(d.days, t.since);
    progress(d.progress);
  }

  // Calendar: one square per day for the last 53 weeks, a column per week (Monday on top).
  function calendar(days, since) {
    var cal = document.getElementById("cal");
    var today = new Date(); today.setHours(12, 0, 0, 0);
    var start = new Date(today); start.setDate(start.getDate() - 7 * 52 - ((today.getDay() + 6) % 7));
    var count = 0, lastMonth = -1, hasRuns = false;
    var months = el("div", "cal-months"), grid = el("div", "cal-grid");
    for (var col = 0; col < 53; col++) {
      var c = el("div", "cal-col");
      for (var r = 0; r < 7; r++) {
        var dt = new Date(start); dt.setDate(start.getDate() + col * 7 + r);
        if (r === 0) {
          var m = el("span", null, dt.getMonth() !== lastMonth && dt.getDate() <= 7 ? MONTHS[dt.getMonth()] : "");
          if (dt.getMonth() !== lastMonth && dt.getDate() <= 7) lastMonth = dt.getMonth();
          months.appendChild(m);
        }
        var key = dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
        var cell = el("span", "day");
        if (dt > today || (since && key < since)) { cell.classList.add("future"); c.appendChild(cell); continue; }
        var v = days[key] || { lift: 0, run: 0 };
        if (typeof v === "number") v = { lift: v, run: 0 };
        if (v.lift || v.run) { cell.classList.add(v.lift && v.run ? "both" : v.lift ? "lift" : "run"); count++; }
        if (v.run) hasRuns = true;
        // The pop-up shows the date, then each workout or run by the title I gave it.
        var lines = [niceDate(key, true)];
        if (v.titles && v.titles.length) v.titles.forEach(function (x) { lines.push((x.kind === "run" ? "Run: " : "Lift: ") + x.title); });
        else if (v.lift || v.run) { if (v.lift) lines.push(v.lift > 1 ? v.lift + " lifts" : "Lift"); if (v.run) lines.push(v.run > 1 ? v.run + " runs" : "Run"); }
        else lines.push("Rest day");
        cell.dataset.label = lines.join("\n");
        c.appendChild(cell);
      }
      grid.appendChild(c);
    }
    cal.textContent = "";
    cal.appendChild(months);
    cal.appendChild(grid);
    document.getElementById("cal-note").textContent = count + " training days in the past year. Each square is a day.";
    if (hasRuns) document.querySelectorAll("#cal-legend .run-only").forEach(function (li) { li.hidden = false; });
    grid.addEventListener("pointermove", function (e) {
      var c = e.target.closest(".day"); if (!c || !c.dataset.label) { hideTip(); return; }
      var parts = c.dataset.label.split("\n");
      showTip(e.clientX, e.clientY, parts);
    });
    grid.addEventListener("pointerleave", hideTip);
    grid.addEventListener("pointercancel", hideTip);
  }

  // Strength over time: one line for the chosen lift, with a crosshair and tooltip.
  function progress(list) {
    var pick = document.getElementById("lift-pick"), chart = document.getElementById("chart"), table = document.getElementById("chart-table");
    if (!list || !list.length) { pick.closest("section").hidden = true; return; }
    // Open on the lift with the biggest gain; the others are one tap away.
    var cur = 0, bestGain = -Infinity;
    list.forEach(function (l, i) { var g = l.points[l.points.length - 1].e1rm / l.points[0].e1rm; if (g > bestGain) { bestGain = g; cur = i; } });
    list.forEach(function (lift, i) {
      var b = el("button", "chip", lift.name);
      b.type = "button"; b.setAttribute("role", "tab");
      b.addEventListener("click", function () { cur = i; draw(); });
      pick.appendChild(b);
    });
    window.addEventListener("resize", function () { draw(); });
    draw();

    function draw() {
      Array.prototype.forEach.call(pick.children, function (b, i) { b.setAttribute("aria-selected", i === cur ? "true" : "false"); });
      var pts = list[cur].points;
      var W = chart.clientWidth || 600, H = 260, L = 44, R = 12, T = 14, B = 28;
      var t0 = Date.parse(pts[0].date), t1 = Date.parse(pts[pts.length - 1].date) || t0 + 1;
      if (t1 === t0) t1 = t0 + 86400000;
      var vals = pts.map(function (p) { return p.e1rm; });
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      var step = niceStep((hi - lo) / 4 || 10);
      lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; if (hi === lo) hi = lo + step;
      function x(d) { return L + (Date.parse(d) - t0) / (t1 - t0) * (W - L - R); }
      function y(v) { return T + (1 - (v - lo) / (hi - lo)) * (H - T - B); }
      var NS = "http://www.w3.org/2000/svg";
      function s(tag, attrs) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }
      var svg = s("svg", { width: W, height: H, viewBox: "0 0 " + W + " " + H, role: "img", "aria-label": list[cur].name + ": estimated one-rep max over time" });
      for (var v = lo; v <= hi + 0.001; v += step) {
        svg.appendChild(s("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: "grid" }));
        var tx = s("text", { x: L - 8, y: y(v) + 4, class: "axis", "text-anchor": "end" }); tx.textContent = fmt(v); svg.appendChild(tx);
      }
      // Month ticks along the bottom.
      var d0 = new Date(t0), md = new Date(d0.getFullYear(), d0.getMonth() + 1, 1), every = (t1 - t0) > 300 * 86400000 ? 3 : (t1 - t0) > 120 * 86400000 ? 2 : 1;
      for (var k = 0; md.getTime() <= t1; k++, md = new Date(md.getFullYear(), md.getMonth() + 1, 1)) {
        if (k % every) continue;
        var iso = md.getFullYear() + "-" + String(md.getMonth() + 1).padStart(2, "0") + "-01";
        var lx = x(iso);
        var mt = s("text", { x: lx, y: H - 8, class: "axis", "text-anchor": "middle" }); mt.textContent = MONTHS[md.getMonth()] + (md.getMonth() === 0 ? " " + String(md.getFullYear()).slice(2) : ""); svg.appendChild(mt);
      }
      svg.appendChild(s("path", { d: pts.map(function (p, i) { return (i ? "L" : "M") + x(p.date).toFixed(1) + " " + y(p.e1rm).toFixed(1); }).join(""), class: "line" }));
      var last = pts[pts.length - 1], first = pts[0];
      svg.appendChild(s("circle", { cx: x(last.date), cy: y(last.e1rm), r: 4.5, class: "dot" }));
      var hair = s("line", { y1: T, y2: H - B, class: "hair", visibility: "hidden" }); svg.appendChild(hair);
      var mark = s("circle", { r: 5, class: "dot", visibility: "hidden" }); svg.appendChild(mark);
      chart.textContent = "";
      chart.appendChild(svg);
      var gain = last.e1rm - first.e1rm;
      var cap = el("p", "chart-cap", list[cur].name + ": " + fmt(first.e1rm) + " → " + fmt(last.e1rm) + " lb" + (gain > 0 ? " (+" + fmt(gain) + ")" : ""));
      chart.appendChild(cap);
      svg.addEventListener("pointermove", function (e) {
        var r = svg.getBoundingClientRect(), mx = e.clientX - r.left, best = 0, bd = 1e9;
        pts.forEach(function (p, i) { var dd = Math.abs(x(p.date) - mx); if (dd < bd) { bd = dd; best = i; } });
        var p = pts[best];
        hair.setAttribute("x1", x(p.date)); hair.setAttribute("x2", x(p.date)); hair.setAttribute("visibility", "visible");
        mark.setAttribute("cx", x(p.date)); mark.setAttribute("cy", y(p.e1rm)); mark.setAttribute("visibility", "visible");
        showTip(r.left + x(p.date), r.top + y(p.e1rm), [fmt(p.e1rm) + " lb est. max", lb(p.weight) + " × " + p.reps + " · " + niceDate(p.date, true)]);
      });
      svg.addEventListener("pointerleave", function () { hair.setAttribute("visibility", "hidden"); mark.setAttribute("visibility", "hidden"); hideTip(); });

      // Table view of the same numbers.
      var tb = el("table"), hr = el("tr");
      ["Date", "Best set", "Est. max"].forEach(function (h) { hr.appendChild(el("th", null, h)); });
      var thead = el("thead"); thead.appendChild(hr); tb.appendChild(thead);
      var tbody = el("tbody");
      pts.slice().reverse().forEach(function (p) {
        var tr = el("tr");
        tr.appendChild(el("td", null, niceDate(p.date, true)));
        tr.appendChild(el("td", null, lb(p.weight) + " × " + p.reps));
        tr.appendChild(el("td", null, fmt(p.e1rm) + " lb"));
        tbody.appendChild(tr);
      });
      tb.appendChild(tbody);
      table.textContent = "";
      table.appendChild(tb);
    }
  }
  // Latest run, styled like the lift post. Data comes from Andy's Strava export.
  function runCard(r) {
    var col = document.getElementById("run-col"), box = document.getElementById("run");
    var post = el("article", "post run-post");
    var head = el("div", "post-head");
    head.appendChild(el("span", "avatar", "AH"));
    var who = el("div");
    who.appendChild(el("p", "handle", "andyhe"));
    who.appendChild(el("p", "where", "Recorded on Strava"));
    head.appendChild(who);
    post.appendChild(head);
    var body = el("div", "post-body");
    body.appendChild(el("h4", "post-title", r.name));
    var km = r.distance_km || 0, secs = r.moving_seconds || 0;
    var pace = km > 0 ? secs / km : 0;
    function clock(s) { s = Math.round(s); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); }
    var stats = el("dl", "stats");
    [["km", (Math.round(km * 100) / 100).toLocaleString("en-CA")], ["Time", clock(secs)], ["Pace /km", pace ? clock(pace) : "–"]].forEach(function (p) {
      var d = el("div"); d.appendChild(el("dt", null, p[0])); d.appendChild(el("dd", null, p[1])); stats.appendChild(d);
    });
    body.appendChild(stats);
    if (r.elevation_m) body.appendChild(el("p", "run-extra", Math.round(r.elevation_m) + " m climbed"));
    if (r.route && /^M[0-9. L]+$/.test(r.route)) {
      var NS = "http://www.w3.org/2000/svg";
      var map = document.createElementNS(NS, "svg");
      map.setAttribute("class", "route");
      map.setAttribute("viewBox", "-4 -4 108 108");
      map.setAttribute("preserveAspectRatio", "xMidYMid meet");
      map.setAttribute("aria-hidden", "true");
      var path = document.createElementNS(NS, "path");
      path.setAttribute("d", r.route);
      map.appendChild(path);
      body.classList.add("has-route");
      body.appendChild(map);
    }
    post.appendChild(body);
    var foot = el("div", "post-foot");
    foot.appendChild(el("p", "date", Workout.when(r.start_time)));
    var link = el("a", "strava-link", "View on Strava");
    link.href = "https://www.strava.com/activities/" + encodeURIComponent(r.id);
    link.rel = "noopener";
    foot.appendChild(link);
    post.appendChild(foot);
    box.textContent = "";
    box.appendChild(post);
    col.hidden = false;
  }

  function niceStep(raw) { var p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }

})();
