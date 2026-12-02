// Projects page: a list of projects on the left and the real, working project on the right.
//
// Why it works this way:
// - Screenshots of my projects were mostly walls of small text, and they didn't show what
//   the projects do. So on a wide screen the right side runs the actual demo, live, and you
//   can click around in it without leaving the page.
// - Pointing at a project in the list shows it (after a short pause, so sweeping the mouse
//   down the list doesn't start loading every demo). Clicking or tabbing to it works too.
// - Demos are built for a full browser window, so each one is drawn at desktop width and
//   scaled down to fit, like a small browser. Tabby is a phone app, so it gets a phone-sized
//   frame instead.
// - The last few demos stay loaded, so going back to one is instant, but no more than three
//   at once, to keep the page light.
// - On phones there's no room for a second window, so every project shows its description
//   and "Try it" link instead, and nothing extra loads.
(function () {
  var view = document.getElementById("pj-view");
  var items = [].slice.call(document.querySelectorAll(".pj-item"));
  if (!view || !items.length) return;
  var wide = window.matchMedia("(min-width: 900px) and (min-height: 560px)");
  var stage = view.querySelector(".pj-stage");
  var urlText = view.querySelector(".pj-url");
  var openLink = view.querySelector(".pj-open");
  var DESKTOP = 1200; // the width each demo is drawn at before scaling
  var KEEP = 3;
  var frames = []; // most recently shown first: { item, box, frame }
  var active = null, timer = null;

  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }

  function fit(entry) {
    if (!entry.frame || entry.item.dataset.device === "phone") return;
    var w = stage.clientWidth, h = stage.clientHeight, s = Math.min(1, w / DESKTOP);
    entry.frame.style.width = DESKTOP + "px";
    entry.frame.style.height = Math.ceil(h / s) + "px";
    entry.frame.style.transform = "scale(" + s + ")";
  }

  function build(item) {
    var box = el("div", "pj-shot"), entry = { item: item, box: box, frame: null };
    if (item.dataset.image) {
      var img = el("img"); img.src = item.dataset.image; img.alt = item.dataset.alt || ""; img.decoding = "async";
      box.classList.add("pj-image"); box.appendChild(img);
    } else {
      var wait = el("p", "pj-loading"); wait.textContent = "Loading " + item.dataset.name + "…";
      box.appendChild(wait);
      var f = el("iframe");
      f.src = item.dataset.demo;
      f.title = item.dataset.name + ", live demo";
      f.setAttribute("allow", "clipboard-write");
      if (item.dataset.device === "phone") box.classList.add("pj-phone");
      f.addEventListener("load", function () { box.classList.add("ready"); });
      box.appendChild(f);
      entry.frame = f;
    }
    stage.appendChild(box);
    fit(entry);
    return entry;
  }

  function show(item) {
    if (item === active) return;
    active = item;
    items.forEach(function (it) {
      var on = it === item;
      it.classList.toggle("on", on);
      it.querySelector(".pj-pick").setAttribute("aria-pressed", String(on));
    });
    var entry = null;
    frames = frames.filter(function (f) { if (f.item === item) { entry = f; return false; } return true; });
    if (!entry) entry = build(item);
    frames.unshift(entry);
    frames.slice(KEEP).forEach(function (f) { f.box.remove(); });
    frames = frames.slice(0, KEEP);
    frames.forEach(function (f) { f.box.hidden = f !== entry; });

    var link = item.dataset.demo || item.querySelector(".links a").href;
    urlText.textContent = link.replace(/^https?:\/\//, "").replace(/\/$/, "");
    openLink.href = link;
    openLink.textContent = item.dataset.demo ? "Open in a new tab ↗" : "Code ↗";
  }

  items.forEach(function (item) {
    var pick = item.querySelector(".pj-pick");
    pick.addEventListener("click", function () { clearTimeout(timer); show(item); });
    pick.addEventListener("focus", function () { if (wide.matches) show(item); });
    item.addEventListener("mouseenter", function () {
      clearTimeout(timer);
      timer = setTimeout(function () { show(item); }, 220);
    });
    item.addEventListener("mouseleave", function () { clearTimeout(timer); });
  });

  function setup() {
    if (!wide.matches) { view.hidden = true; document.body.classList.remove("pj-live"); return; }
    view.hidden = false;
    document.body.classList.add("pj-live");
    if (!active) show(items[0]);
    frames.forEach(fit);
  }
  if (window.ResizeObserver) new ResizeObserver(function () { frames.forEach(fit); }).observe(stage);
  if (wide.addEventListener) wide.addEventListener("change", setup);
  setup();
})();
