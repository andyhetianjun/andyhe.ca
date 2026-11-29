// Makes "CS @ Waterloo" exactly as wide as "Andy He".
// Why: the two lines read as one block, like a name plate. Fonts load at different times
// and widths change with the window, so the size is measured instead of hard-coded.
(function () {
  var name = document.querySelector(".home-name");
  var tag = document.querySelector(".tagline");
  if (!name || !tag) return;
  function fit() {
    tag.style.fontSize = "";
    var base = parseFloat(getComputedStyle(tag).fontSize);
    var w = tag.getBoundingClientRect().width;
    if (w > 0) tag.style.fontSize = (base * name.getBoundingClientRect().width / w).toFixed(2) + "px";
  }
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  var t;
  window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(fit, 60); });
})();
