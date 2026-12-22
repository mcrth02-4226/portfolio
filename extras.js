/* Small site-wide extras:
   1. the hexagon background (tiny hexagons, sized to the screen)
   2. the "Book a shoot" button in the menu turns solid once you scroll past the opening photo
   3. a hard stop at the very top of the page (the bottom still bounces)
   4. the "Available for events" line on the home page */

var AVAILABLE_FOR_WORK = true;     // set to false and the home page stops saying "Available for events."

(function () {
  // ---------- 1. hexagon background ----------
  var hex;
  function look() {
    var w = window.innerWidth, size = w < 560 ? 20 : w < 1100 ? 26 : 32;   // tiny hexagons; smaller screens get smaller ones
    return { size: size, reach: Math.round(110 / size * 10) / 10 };         // the glow around the cursor is about 110 px wide everywhere
  }
  if (typeof HexBackground === "function") {
    try {
      hex = HexBackground(Object.assign({ colors: ["#4fb7a6", "#6a5bc0", "#c07aa4"], background: "#070914" }, look()));
    } catch (e) { /* plain background colour stays */ }
  }
  var timer;
  window.addEventListener("resize", function () {
    clearTimeout(timer);
    timer = setTimeout(function () { if (hex) hex.set(look()); }, 150);
  });

  // ---------- 2. menu button turns solid after the opening photo ----------
  var btn = document.querySelector(".nav-contact");
  function nav() { if (btn) btn.classList.toggle("solid", window.scrollY > window.innerHeight * 0.7); }
  window.addEventListener("scroll", nav, { passive: true });
  nav();

  // ---------- 3. hard stop at the top ----------
  function atTop() { return (window.scrollY || document.documentElement.scrollTop) <= 0; }
  function locked(e) { return !e.cancelable || document.querySelector("dialog[open]") || (e.target.closest && e.target.closest("textarea")); }
  window.addEventListener("wheel", function (e) {
    if (e.deltaY < 0 && !e.ctrlKey && atTop() && !locked(e)) e.preventDefault();
  }, { passive: false });
  var lastY = 0;
  window.addEventListener("touchstart", function (e) { lastY = e.touches[0].clientY; }, { passive: true });
  window.addEventListener("touchmove", function (e) {
    var y = e.touches[0].clientY, pull = y - lastY; lastY = y;
    if (e.touches.length === 1 && pull > 0 && atTop() && !locked(e)) e.preventDefault();
  }, { passive: false });

  // the browser's own bounce is switched off in the page except near the bottom, so momentum
  // scrolling cannot run past the top; the last stretch keeps the bounce at the bottom
  function edge() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    document.documentElement.classList.toggle("hardtop", window.scrollY <= max - Math.min(max / 2, 200));    // only the last 200 px keep the bounce
  }
  window.addEventListener("scroll", edge, { passive: true });
  window.addEventListener("resize", edge);
  window.addEventListener("load", edge);
  edge();

  // ---------- 4. availability ----------
  if (!AVAILABLE_FOR_WORK) [].forEach.call(document.querySelectorAll(".avail"), function (el) { el.remove(); });
})();
