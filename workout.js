// Shared helpers for showing Andy's latest Hevy workout.
window.Workout = (function () {
  var isPreview = location.protocol === "file:" || /(^|\.)localhost$|^127\.0\.0\.1$/.test(location.hostname);

  // Only used on a local preview, so the layout can be checked before Hevy is connected.
  var SAMPLE = {
    title: "Sample push day",
    start_time: "2026-11-25T22:00:00Z",
    end_time: "2026-11-25T23:10:00Z",
    exercises: [
      { title: "Bench Press (Barbell)", muscle: "chest", other_muscles: ["shoulders", "triceps"], sets: [{ type: "normal", weight_lbs: 175, reps: 8 }, { type: "normal", weight_lbs: 185, reps: 6 }, { type: "normal", weight_lbs: 185, reps: 5 }] },
      { title: "Incline Bench Press (Dumbbell)", muscle: "chest", other_muscles: ["shoulders", "triceps"], sets: [{ type: "normal", weight_lbs: 65, reps: 10 }, { type: "normal", weight_lbs: 65, reps: 9 }] },
      { title: "Shoulder Press (Machine)", muscle: "shoulders", other_muscles: ["triceps"], sets: [{ type: "normal", weight_lbs: 110, reps: 12 }, { type: "normal", weight_lbs: 120, reps: 10 }] },
      { title: "Lateral Raise (Cable)", muscle: "shoulders", other_muscles: [], sets: [{ type: "normal", weight_lbs: 20, reps: 15 }, { type: "normal", weight_lbs: 20, reps: 14 }] },
      { title: "Triceps Pushdown", muscle: "triceps", other_muscles: [], sets: [{ type: "normal", weight_lbs: 75, reps: 12 }, { type: "normal", weight_lbs: 75, reps: 11 }] }
    ]
  };

  function load() {
    return fetch("/api/latest-workout", { headers: { accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { return { workout: d.workout, sample: false }; })
      .catch(function () { return isPreview ? { workout: SAMPLE, sample: true } : null; });
  }

  function summary(w) {
    var mins = Math.round((new Date(w.end_time) - new Date(w.start_time)) / 60000);
    var volume = 0, sets = 0;
    var lifts = (w.exercises || []).map(function (ex) {
      var best = null;
      (ex.sets || []).forEach(function (s) {
        if (s.type === "warmup") return;
        sets++;
        if (s.weight_lbs && s.reps) volume += s.weight_lbs * s.reps;
        if (s.weight_lbs != null && (!best || s.weight_lbs > best.weight_lbs)) best = s;
      });
      var bestText = best && best.reps ? round(best.weight_lbs) + " lb × " + best.reps : (ex.sets || []).length + " sets";
      return { name: ex.title, best: bestText };
    });
    return { mins: mins, volume: Math.round(volume), sets: sets, lifts: lifts };
  }

  function round(n) { return Math.round(n * 10) / 10; }

  function when(iso) {
    var d = new Date(iso);
    var days = Math.floor((Date.now() - d) / 86400000);
    if (days <= 0) return "Today";
    if (days === 1) return "Yesterday";
    if (days < 7) return days + " days ago";
    return d.toLocaleDateString("en-CA", { month: "long", day: "numeric" });
  }

  return { load: load, summary: summary, when: when, isPreview: isPreview };
})();
