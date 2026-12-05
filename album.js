// The photo album in the middle of the home page.
//
// Why it works this way:
// - I wanted one big photo instead of a grid, so the home page fits on one screen and the
//   photo is the first thing you see.
// - Photos are in groups (Me, Cat, Nature, Loved ones, Food). Left alone, the album moves to
//   the next group's cover every 3 seconds, so a visitor gets a quick tour of every group
//   without waiting long on any one photo.
// - Two directions, like a grid of photos: left and right change group, up and down move
//   through the photos in the group. That's sideways swipes and up/down scrolling on a
//   trackpad, the arrow keys, swipes on a phone, and the ‹ › buttons for a mouse that
//   can only scroll up and down (Shift + scroll works too).
// - Changing group always lands on that group's cover, even when coming back to the group
//   you just left. The cover is the photo I picked to stand for the group, so sideways is
//   for browsing groups and only up/down goes deeper into one.
// - Hovering pins the photo, so someone curious can dig into one group without the album
//   moving away from under them. When the mouse leaves, it carries on.
// - The page itself never scrolls, so scrolling and swiping on the photo are free to mean
//   "next photo" here.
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

  // Scrolling over the photo: up/down moves within the group, sideways changes group.
  // Each direction adds up its own scroll, so a slightly diagonal swipe doesn't do both.
  // A sideways trackpad swipe keeps sending scroll events for a moment after the fingers
  // lift, so after changing group it waits for a quarter-second pause: one swipe, one group.
  var accY = 0, accX = 0, lockY = false, lockX = false, quietX = null;
  frame.addEventListener("wheel", function (e) {
    e.preventDefault();
    var dx = e.deltaX, dy = e.deltaY;
    if (e.shiftKey && !dx) { dx = dy; dy = 0; } // Shift + mouse wheel = sideways
    if (Math.abs(dx) > Math.abs(dy)) {
      clearTimeout(quietX);
      quietX = setTimeout(function () { lockX = false; accX = 0; }, 250);
      if (lockX) return;
      accX += dx; accY = 0;
      if (Math.abs(accX) >= 40) { stepGroup(accX > 0 ? 1 : -1); accX = 0; lockX = true; }
    } else {
      if (lockY) return;
      accY += dy; accX = 0;
      if (Math.abs(accY) >= 40) {
        stepPhoto(accY > 0 ? 1 : -1);
        accY = 0; lockY = true;
        setTimeout(function () { lockY = false; }, 280);
      }
    }
  }, { passive: false });

  // Keyboard: left and right change group, up and down move within the group.
  frame.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); stepGroup(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); stepGroup(-1); }
    if (e.key === "ArrowDown") { e.preventDefault(); stepPhoto(1); }
    if (e.key === "ArrowUp") { e.preventDefault(); stepPhoto(-1); }
  });

  // ‹ › buttons on the photo's sides, shown while pointing at it. Most mouse wheels can't
  // scroll sideways, so without these a mouse could never change group.
  [["prev", -1, "‹", "Previous group"], ["next", 1, "›", "Next group"]].forEach(function (b) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "album-arrow " + b[0];
    btn.textContent = b[2];
    btn.setAttribute("aria-label", b[3]);
    btn.tabIndex = -1; // keyboard users already have the arrow keys
    btn.addEventListener("click", function () { stepGroup(b[1]); });
    frame.appendChild(btn);
  });

  // Phones: swipe sideways to change group, up or down to move within it.
  // Touching pauses the album for 15 seconds.
  var x0 = null, y0 = null, touchedUntil = 0;
  frame.addEventListener("touchstart", function (e) {
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
    touchedUntil = Date.now() + 15000;
    loadGroup(g);
  }, { passive: true });
  frame.addEventListener("touchend", function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 40) {
      if (Math.abs(dx) > Math.abs(dy)) stepGroup(dx < 0 ? 1 : -1);
      else stepPhoto(dy < 0 ? 1 : -1);
      touchedUntil = Date.now() + 15000;
    }
    x0 = y0 = null;
  });

  // Every 3 seconds, move to the next group and show its cover.
  // While the mouse is on the photo (or it has keyboard focus), it stays put.
  var DELAY = 3000, timer = null, hovering = false, focused = false;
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
