// The photo album in the middle of the home page.
//
// Why it works this way:
// - I wanted one big photo instead of a grid, so the home page fits on one screen and the
//   photo is the first thing you see.
// - Photos are in groups (Me, Cat, Nature, Loved ones, Food). Left alone, the album moves to
//   the next group's cover every 5 seconds, so a visitor gets a quick tour of every group.
// - Hovering pins the photo and scrolling flips through that group, so someone curious can
//   dig into one group without the album moving away from under them. When the mouse leaves
//   it carries on, and coming back to a group starts again from its cover.
// - The page itself never scrolls, so the scroll wheel is free to mean "next photo" here.
// - On phones there is no hover, so a swipe does the same thing and pauses the album.
(function () {
  // Groups of photos from photos.js. Each group's first photo is its cover.
  var groups = (window.ALBUM || []).filter(function (gr) { return gr.photos && gr.photos.length; });
  var root = document.getElementById("album");
  if (!root || !groups.length) return;
  var frame = root.querySelector(".frame");

  var g = 0, k = 0, imgs = {}, current = null;

  // Photos are only downloaded when needed: covers first, a group's other photos when someone looks at it.
  function img(gi, pi) {
    var key = gi + "-" + pi;
    if (imgs[key]) return imgs[key];
    var p = groups[gi].photos[pi], el = new Image();
    el.alt = p.alt || "";
    el.decoding = "async";
    if (p.focus) el.style.objectPosition = p.focus;
    el.src = p.src;
    frame.appendChild(el);
    return (imgs[key] = el);
  }
  function loadGroup(gi) { groups[gi].photos.forEach(function (_, pi) { img(gi, pi); }); }

  function show(gi, pi) {
    g = (gi + groups.length) % groups.length;
    var n = groups[g].photos.length;
    k = (pi + n) % n;
    var el = img(g, k);
    if (current && current !== el) current.classList.remove("on");
    el.classList.add("on");
    current = el;
    img((g + 1) % groups.length, 0); // have the next cover ready
  }
  function stepPhoto(d) { show(g, k + d); restart(); }
  function stepGroup(d) { show(g + d, 0); restart(); }

  // Scrolling over the photo flips through the photos in this group, and wraps around.
  var acc = 0, lock = false;
  frame.addEventListener("wheel", function (e) {
    e.preventDefault();
    var d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (lock) return;
    acc += d;
    if (Math.abs(acc) >= 40) {
      stepPhoto(acc > 0 ? 1 : -1);
      acc = 0;
      lock = true;
      setTimeout(function () { lock = false; }, 280);
    }
  }, { passive: false });

  // Keyboard: left and right move within the group, up and down change group.
  frame.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); stepPhoto(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); stepPhoto(-1); }
    if (e.key === "ArrowDown") { e.preventDefault(); stepGroup(1); }
    if (e.key === "ArrowUp") { e.preventDefault(); stepGroup(-1); }
  });

  // Phones: swiping moves within the group. Touching pauses the album for 15 seconds.
  var x0 = null, touchedUntil = 0;
  frame.addEventListener("touchstart", function (e) {
    x0 = e.touches[0].clientX;
    touchedUntil = Date.now() + 15000;
    loadGroup(g);
  }, { passive: true });
  frame.addEventListener("touchend", function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 40) { stepPhoto(dx < 0 ? 1 : -1); touchedUntil = Date.now() + 15000; }
    x0 = null;
  });

  // Every 5 seconds, move to the next group and show its cover.
  // While the mouse is on the photo (or it has keyboard focus), it stays put.
  var DELAY = 5000, timer = null, hovering = false, focused = false;
  function paused() { return hovering || focused || document.hidden || Date.now() < touchedUntil; }
  function restart() {
    clearTimeout(timer);
    timer = setTimeout(function tick() {
      if (!paused()) show(g + 1, 0);
      timer = setTimeout(tick, DELAY);
    }, DELAY);
  }
  frame.addEventListener("mouseenter", function () { hovering = true; loadGroup(g); });
  frame.addEventListener("mouseleave", function () { hovering = false; restart(); });
  frame.addEventListener("focus", function () { focused = frame.matches(":focus-visible"); if (focused) loadGroup(g); });
  frame.addEventListener("blur", function () { focused = false; restart(); });

  show(0, 0);
  restart();
})();
