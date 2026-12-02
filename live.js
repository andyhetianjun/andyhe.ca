// Home page: what Andy is listening to and his latest workout.
(function () {
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // Music: one Spotify player under a short heading.
  var music = document.getElementById("music");
  fetch("/api/now-playing", { headers: { accept: "application/json" } })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (t) {
      if (!t || !t.id) return;
      music.appendChild(el("p", "now-label", t.playing ? "What I'm listening to now!" : "What I was just listening to"));
      var player = el("iframe", "embed");
      player.src = "https://open.spotify.com/embed/track/" + encodeURIComponent(t.id) + "?utm_source=generator&theme=0";
      player.title = t.track + " by " + t.artist + " on Spotify";
      player.loading = "lazy";
      player.allow = "autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture";
      music.appendChild(player);
      if (window.Wrapped) Wrapped.attach(music);
      music.hidden = false;
    })
    .catch(function () {
      if (!window.Workout || !Workout.isPreview) return;
      music.appendChild(el("p", "now-label", "What I'm listening to now!"));
      music.appendChild(el("div", "embed embed-sample"));
      if (window.Wrapped) Wrapped.attach(music);
      music.hidden = false;
    });

  // Latest workout
  var lift = document.getElementById("lift");
  if (!window.Workout) return;
  Workout.load().then(function (res) {
    if (!res || !res.workout) return;
    var s = Workout.summary(res.workout);
    lift.appendChild(el("p", "now-label", "My most recent workout"));
    var a = el("a", "strip");
    a.href = "exercise/";
    a.appendChild(el("span", "plate-badge", String(s.sets)));
    var txt = el("div");
    var when = Workout.when(res.workout.start_time);
    txt.appendChild(el("p", "what", when.charAt(0).toUpperCase() + when.slice(1)));
    txt.appendChild(el("p", "title", res.workout.title));
    txt.appendChild(el("p", "sub", s.sets + " sets in " + s.mins + " minutes, " + s.volume.toLocaleString("en-CA") + " lb lifted"));
    a.appendChild(txt);
    lift.appendChild(a);
    if (res.sample) lift.appendChild(el("p", "sample-note", "Sample workout. Andy's real one shows up once Hevy is connected."));
    lift.hidden = false;
  });
})();
