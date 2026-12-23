/* Small site-wide extras:
   1. the film background: black, grain and warm light leaks (film.js)
   2. the "Book a shoot" button in the menu turns solid once you scroll past the opening photo
   3. a hard stop at the very top of the page (the bottom still bounces)
   4. the "Available for events" line on the home page */

var SHOW_VIDEO_ON_HOME = false;    // set to true when the video section is ready; until then only you see it, in preview mode
var AVAILABLE_FOR_WORK = true;     // set to false and the home page stops saying "Available for events."

(function () {
  // ---------- 1. film background ----------
  if (typeof FilmBackground === "function") {
    try { FilmBackground(); } catch (e) { /* the plain black from style.css stays */ }
  }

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
  var SEL = "main h1, main h2:not(.label), main p, .cap, .tile img, .me img, .cta > *, .bio .pill, .soon > *, .credits > *, footer p, footer a";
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
  // photo grids: a whole row rises together, once every picture in it has loaded
  root.classList.add("rows");
  var waiting = new WeakMap(), queued = false;
  function showRows() {
    queued = false;
    [].forEach.call(document.querySelectorAll(".photos"), function (grid) {
      if (!grid.getClientRects().length) return;            // "More photos" that nobody has opened yet
      var rows = {};
      [].forEach.call(grid.children, function (el) {
        if (el.matches("img:not(.shown), .ph:not(.missing)")) (rows[el.offsetTop] = rows[el.offsetTop] || []).push(el);
      });
      Object.keys(rows).forEach(function (k) {
        var row = rows[k], r = row[0].getBoundingClientRect();
        if (r.top > window.innerHeight || r.bottom < 0) return;
        var since = waiting.get(row[0]) || Date.now(); waiting.set(row[0], since);
        var ready = row.every(function (el) { return el.tagName === "IMG" && el.complete; });
        if (!ready && Date.now() - since < 2500) { setTimeout(queue, 150); return; }
        row.forEach(function (el) { if (el.tagName === "IMG") el.classList.add("shown"); });
      });
    });
  }
  function queue() { if (!queued) { queued = true; requestAnimationFrame(showRows); } }
  ["scroll", "resize", "load"].forEach(function (t) { window.addEventListener(t, queue, { passive: true }); });
  document.addEventListener("load", queue, true);          // each picture as it arrives
  new MutationObserver(queue).observe(document.body, { childList: true, subtree: true });
  queue();

  scan();
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });   // photos arrive as they load
})();

// ---------- "More photos": the button under an event shows or hides the photos named in its aria-controls ----------
(function () {
  [].forEach.call(document.querySelectorAll(".morebtn"), function (btn) {
    var box = document.getElementById(btn.getAttribute("aria-controls")), more = btn.textContent, less = btn.getAttribute("data-less");
    if (!box) { btn.remove(); return; }
    btn.addEventListener("click", function () {
      var open = box.hidden, before = btn.getBoundingClientRect().top;
      box.hidden = !open;                                  // the event's name and buttons always stay under its last photo
      if (!open) window.scrollTo({ top: window.scrollY + btn.getBoundingClientRect().top - before, behavior: "instant" });    // closing: the button stays under the cursor
      btn.setAttribute("aria-expanded", open);
      btn.textContent = open ? less : more;
      if (open && window.track) window.track("more_photos", { event: box.id });
      window.dispatchEvent(new Event("resize"));           // the page got longer or shorter: let the other scripts measure again
    });
  });
})();
