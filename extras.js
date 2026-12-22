/* Small site-wide extras:
   1. the hexagon background (tiny hexagons, sized to the screen)
   2. the "Book a shoot" button in the menu turns solid once you scroll past the opening photo
   3. a hard stop at the very top of the page (the bottom still bounces)
   4. the "Available for events" line on the home page */

var SHOW_VIDEO_ON_HOME = false;    // set to true when the video section is ready; until then only you see it, in preview mode
var AVAILABLE_FOR_WORK = true;     // set to false and the home page stops saying "Available for events."

(function () {
  // ---------- 1. hexagon background ----------
  var hex, plain = document.documentElement.getAttribute("data-bg") === "plain";   // home and contact: no hexagons
  function look() {
    var w = window.innerWidth, size = w < 560 ? 20 : w < 1100 ? 26 : 32;   // tiny hexagons; smaller screens get smaller ones
    return { size: size, reach: Math.round(110 / size * 10) / 10 };         // the glow around the cursor is about 110 px wide everywhere
  }
  if (typeof HexBackground === "function") {
    try {
      hex = HexBackground(Object.assign({ colors: ["#4fb7a6", "#6a5bc0", "#c07aa4"], background: plain ? "#0b0b0c" : "#070914", plain: plain }, look()));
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

// ---------- home: one full-screen photo, or Video + Photo side by side ----------
(function () {
  var preview = false;
  try { preview = sessionStorage.getItem("ot-preview") === "on"; } catch (e) { preview = !!document.querySelector(".previewbadge"); }
  if (SHOW_VIDEO_ON_HOME || preview) document.documentElement.classList.add("with-video");
})();

// ---------- things slide up softly as they come into view ----------
(function () {
  var root = document.documentElement;
  if (!window.IntersectionObserver) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches && !root.classList.contains("force-motion")) return;
  var SEL = "main h1, main h2, main p, .cap, .photos img, .tile img, .me img, .cta > *, .bio .pill, .soon > *, .credits > *, footer p, footer a";
  var io = new IntersectionObserver(function (entries) {
    var n = 0;
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      var el = en.target, delay = Math.min(n++, 4) * 110;      // neighbours follow one another
      io.unobserve(el);
      el.style.setProperty("--d", delay + "ms");
      el.classList.add("in-view");
      setTimeout(function () { el.classList.remove("rise", "in-view"); }, delay + 1300);
    });
  });
  var seen = new WeakSet();
  function scan() {
    [].forEach.call(document.querySelectorAll(SEL), function (el) {
      if (seen.has(el)) return;
      seen.add(el);
      el.classList.add("rise");
      io.observe(el);
    });
  }
  scan();
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });   // photos arrive as they load
})();
