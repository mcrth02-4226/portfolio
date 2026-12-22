/* COVER TEST: which cover makes more people watch the Berlin film?
   Every time the Video page opens, one of two covers is picked at random, half and half (see the small script in video.html).
   Nothing is saved on the visitor's device and nothing personal is sent.

   In Umami, under Events, each cover (sunset / tower) has its own numbered lines:
     berlin sunset 1 seen            the cover was really on the screen (at least half of it, for half a second)
     berlin sunset 2 played          someone pressed play
     berlin sunset 3 watched 25%     and 4 = 50%, 5 = 75%, 6 = to the end (time really played, skipping does not count)
     berlin sunset 7 clicked book    went on to "Book a shoot" after seeing it
     berlin sunset watch time        with the number of seconds
   Each line counts at most once per page visit.

   To look at one cover yourself:  /work/video?cover=sunset  or  /work/video?cover=tower  (those visits are not counted)
   To end the test: keep the winner as images/berlin-film.jpg, then remove the small script and this file from video.html. */
(function () {
  'use strict';
  var card = document.getElementById('berlin'), link = card && card.querySelector('a[data-film]');
  var cover = link && link.getAttribute('data-variant');
  if (!cover || /[?&]cover=/.test(location.search)) return;
  var sent = {}, seen = false;

  function log(line, data) {
    if (sent[line]) return;
    sent[line] = true;
    if (window.track) window.track('berlin ' + cover + ' ' + line, data);
  }

  // 1. seen
  if ('IntersectionObserver' in window) {
    var timer = 0;
    var io = new IntersectionObserver(function (e) {
      clearTimeout(timer);
      if (e[e.length - 1].intersectionRatio >= 0.5) timer = setTimeout(function () { seen = true; io.disconnect(); log('1 seen'); }, 500);
    }, { threshold: [0, 0.5] });
    io.observe(link);
  }

  // 2 to 6. played and watched (player.js says when a film starts)
  document.addEventListener('filmstart', function (e) {
    if (e.detail.film !== link.getAttribute('data-film')) return;
    var v = e.detail.video, watched = 0, last = null, reported = false;
    seen = true;
    log('1 seen');                       // pressed play very quickly: it was certainly seen
    log('2 played');
    function add() {
      var t = v.currentTime, d = last === null ? 0 : t - last;
      if (d > 0 && d < 1.5) watched += d;     // a bigger jump is someone skipping, not watching
      last = t;
      var part = v.duration ? watched / v.duration : 0;
      if (part >= 0.25) log('3 watched 25%');
      if (part >= 0.5) log('4 watched 50%');
      if (part >= 0.75) log('5 watched 75%');
      if (part >= 0.95) log('6 watched to the end');
    }
    function report() {
      if (reported) return;
      reported = true;
      add();
      log('watch time', { seconds: Math.round(watched * 10) / 10 });
    }
    v.addEventListener('timeupdate', add);
    v.addEventListener('seeking', function () { last = null; });
    v.addEventListener('ended', report);
    window.addEventListener('pagehide', report);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') report(); });
  });

  // 7. went on to book
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="contact"]');
    if (a && seen) log('7 clicked book');
  });
})();
