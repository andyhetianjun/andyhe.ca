// Muscle map: a front and back figure with the trained muscles filled in.
// Why a hand-drawn map: the lift card had empty space, and a body map shows a whole workout
// at a glance. Hevy has exercise pictures, but they belong to Hevy, so the figures here are
// simple shapes drawn for this site. Hevy's own muscle labels drive it, so any new exercise
// lights up the right muscles without updating this file.
// Hevy labels each exercise with a main muscle and "other" muscles; main ones are
// filled solid, other ones half-filled. Regions are mirrored left/right.
(function () {
  var NS = "http://www.w3.org/2000/svg";
  // Shapes for the LEFT side of each figure (the right side is mirrored).
  // Front figure is centred on x=50, back figure on x=150.
  var FRONT = {
    neck: ["M46 24 Q46.5 28 44.5 31 L55.5 31 Q53.5 28 54 24 Z"],
    traps: ["M45 29 L36 34 L45 34 Z"],
    shoulders: ["M37 34 Q28 35 26 44 Q30 47 35 45 Q37 40 37 34 Z"],
    chest: ["M49 35 L38 35 Q35 42 37 51 Q43 55 49 52 Z"],
    biceps: ["M27 46 Q24 54 25 63 Q29 65 32 62 Q34 54 34 47 Q30 48 27 46 Z"],
    forearms: ["M25 66 Q21 76 22 87 L26 88 Q30 78 31 66 Q28 68 25 66 Z"],
    abdominals: ["M43.5 55 L49.3 55 L49.3 86 Q45 85 43.5 80 Z", "M42 56 L38 55 Q36 70 40 84 L42 85 Z"],
    abductors: ["M38 86 Q34 92 35 101 L38 99 Q38 92 40 87 Z"],
    quadriceps: ["M40 88 Q35 96 36 112 Q37 124 40 132 L47 132 Q48.5 118 48.5 104 Q46 98 40 88 Z"],
    adductors: ["M49 92 L49.6 92 L49.6 118 Q48.6 110 47.5 101 Z"],
    calves: ["M39 138 Q36 148 38 162 Q40 168 42 168 Q45 158 45 140 Q42 141 39 138 Z"]
  };
  var BACK = {
    neck: ["M146 24 Q146.5 27 145 29 L155 29 Q153.5 27 154 24 Z"],
    traps: ["M150 27 L149.4 27 L137 36 Q144 42 149.4 60 L150 60 Z"],
    shoulders: ["M137 34 Q128 35 126 44 Q130 47 135 45 Q138 40 137 34 Z"],
    upper_back: ["M138 38.5 Q137 46 140 52 L147 56 Q143 44 138 38.5 Z"],
    lats: ["M138 53 Q134 63 139 77 L148 73 L148 60 Z"],
    lower_back: ["M144 73 L149.4 72 L149.4 89 L144 89 Q143 81 144 73 Z"],
    triceps: ["M127 46 Q124 54 125 63 Q129 65 132 62 Q134 54 134 47 Q130 48 127 46 Z"],
    forearms: ["M125 66 Q121 76 122 87 L126 88 Q130 78 131 66 Q128 68 125 66 Z"],
    glutes: ["M149.4 89 L143 89 Q136 93 138 102 Q143 107 149.4 104 Z"],
    hamstrings: ["M139 105 Q135 115 137 126 Q138 131 140 134 L147 134 Q149 122 148.6 107 Q144 108 139 105 Z"],
    calves: ["M139 138 Q135 148 138 160 Q140 167 143 167 Q147 157 146 140 Q142 141 139 138 Z"]
  };
  // Parts that aren't muscles: head, hands, feet, knees.
  var BODY = [
    "M50 3 a8.5 10 0 1 0 0.01 0 Z", "M150 3 a8.5 10 0 1 0 0.01 0 Z",
    "M22 88 q-2 5 0 9 l4 0 q1 -5 0 -9 Z", "M78 88 q2 5 0 9 l-4 0 q-1 -5 0 -9 Z",
    "M122 88 q-2 5 0 9 l4 0 q1 -5 0 -9 Z", "M178 88 q2 5 0 9 l-4 0 q-1 -5 0 -9 Z",
    "M38 168 l4 0 l1 6 l-6 0 Z", "M62 168 l-4 0 l-1 6 l6 0 Z",
    "M138 167 l5 0 l1 6 l-7 0 Z", "M162 167 l-5 0 l-1 6 l7 0 Z"
  ];
  var ALL = ["neck", "traps", "shoulders", "chest", "biceps", "forearms", "abdominals", "abductors", "quadriceps", "adductors", "calves", "upper_back", "lats", "lower_back", "triceps", "glutes", "hamstrings"];

  function mirror(d, cx) {
    // Reflect absolute coordinates across x = cx; relative ("a", "q", "l") moves flip their x.
    var out = "", rel = false, i = 0, cmd = "";
    var toks = d.match(/[A-Za-z]|-?\d*\.?\d+/g);
    var n = 0, argIdx = 0;
    var argsPer = { M: 2, L: 2, Q: 4, Z: 0, a: 7, q: 4, l: 2 };
    toks.forEach(function (t) {
      if (/[A-Za-z]/.test(t)) { cmd = t; rel = t === t.toLowerCase(); argIdx = 0; out += t + " "; return; }
      var v = parseFloat(t), per = argsPer[cmd] || 2, k = argIdx % per;
      var isX;
      if (cmd === "a") isX = k === 5; else isX = k % 2 === 0;
      if (cmd === "a" && k === 4) { out += (v ? 0 : 1) + " "; argIdx++; return; } // sweep flag flips
      if (cmd === "a" && k < 5 && k !== 4) { out += v + " "; argIdx++; return; }
      if (isX) v = rel ? -v : 2 * cx - v;
      out += Math.round(v * 100) / 100 + " ";
      argIdx++;
    });
    return out.trim();
  }

  function el(name, attrs) { var e = document.createElementNS(NS, name); for (var k in attrs) e.setAttribute(k, attrs[k]); return e; }

  // primary / secondary: arrays of Hevy muscle names.
  function build(primary, secondary) {
    var p = {}, s = {};
    (primary || []).forEach(function (m) { if (m === "full_body") ALL.forEach(function (a) { p[a] = 1; }); else p[m] = 1; });
    (secondary || []).forEach(function (m) { if (m === "full_body") ALL.forEach(function (a) { s[a] = 1; }); else s[m] = 1; });
    var svg = el("svg", { viewBox: "18 0 164 178", class: "muscle-map", role: "img" });
    var worked = Object.keys(p).concat(Object.keys(s).filter(function (m) { return !p[m]; }));
    var title = el("title", {}); title.textContent = "Muscles worked: " + (worked.length ? worked.map(function (m) { return m.replace(/_/g, " "); }).join(", ") : "none listed");
    svg.appendChild(title);
    BODY.forEach(function (d) { svg.appendChild(el("path", { d: d, class: "mm-body" })); });
    [[FRONT, 50], [BACK, 150]].forEach(function (fig) {
      Object.keys(fig[0]).forEach(function (m) {
        var cls = "mm" + (p[m] ? " mm-main" : s[m] ? " mm-other" : "");
        fig[0][m].forEach(function (d) {
          svg.appendChild(el("path", { d: d, class: cls, "data-m": m }));
          svg.appendChild(el("path", { d: mirror(d, fig[1]), class: cls, "data-m": m }));
        });
      });
    });
    return svg;
  }

  // From a workout: muscles weighted by working sets. Main = the exercise's own muscle.
  function fromWorkout(w) {
    var main = {}, other = {};
    (w.exercises || []).forEach(function (ex) {
      var n = (ex.sets || []).filter(function (x) { return x.type !== "warmup"; }).length || 1;
      if (ex.muscle && ex.muscle !== "other" && ex.muscle !== "cardio") main[ex.muscle] = (main[ex.muscle] || 0) + n;
      (ex.other_muscles || []).forEach(function (m) { if (m !== "other" && m !== "cardio") other[m] = (other[m] || 0) + n; });
    });
    var mains = Object.keys(main);
    if (!mains.length && !Object.keys(other).length) return null;
    return build(mains, Object.keys(other));
  }

  window.MuscleMap = { build: build, fromWorkout: fromWorkout };
})();
