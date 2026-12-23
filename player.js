/* Films that play on the page itself.
   Any link with data-film="name" plays clips/name.mp4, with images/name.jpg as its cover:
   - inside <div class="films"> it plays in place
   - anywhere else it opens over the page
   data-small="name" (optional) is a lighter copy in clips/ for phones. If you replace a film, replace both or remove data-small.
   Nothing is downloaded until someone presses play. Without JavaScript the link just opens the Video page.

   Safari and every iPhone browser only play a video straight from the address if the web host can send it in
   pieces. This host sends whole files, so there the film is downloaded first (with a percentage), then played. */
(function () {
  'use strict';
  var root = document.documentElement.getAttribute('data-root') || '';
  var WHOLE = 'GestureEvent' in window || /[?&]player=whole\b/.test(location.search);   // Safari and iPhones (?player=whole tests that way elsewhere)
  var current = null, box = null, opener = null;

  function track(name, data) { if (window.track) window.track(name, data); }

  function download(url, onProgress, signal) {
    return fetch(url, signal ? { signal: signal } : {}).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var total = +r.headers.get('content-length') || 0, got = 0, parts = [];
      if (!r.body || !r.body.getReader) return r.blob();
      var reader = r.body.getReader();
      return (function next() {
        return reader.read().then(function (x) {
          if (x.done) return new Blob(parts, { type: 'video/mp4' });
          parts.push(x.value); got += x.value.length;
          if (total) onProgress(Math.min(99, Math.round(got / total * 100)));
          return next();
        });
      })();
    });
  }

  // puts a playing video into `stage`; must be called straight from a click, so phones allow the sound
  function play(stage, name, title, small, cover) {
    var light = small && (Math.min(window.innerWidth, screen.width || 9999) <= 700 || (navigator.connection && navigator.connection.saveData));
    var url = root + 'clips/' + (light ? small : name) + '.mp4', gone = false, blobUrl = null, whole = WHOLE;
    var abort = window.AbortController ? new AbortController() : null;      // closing the film stops its download
    var v = document.createElement('video'), note = document.createElement('span');
    v.setAttribute('playsinline', '');
    v.controls = true;
    v.setAttribute('controlslist', 'nodownload');          // no "Download" in the player's menu
    v.poster = cover || root + 'images/' + name + '.jpg';
    v.setAttribute('aria-label', title);
    note.className = 'filmnote';
    note.setAttribute('role', 'status');
    note.innerHTML = 'Loading<span aria-hidden="true"></span>';         // the percentage is not read out over and over
    var percent = note.firstElementChild;
    stage.appendChild(v); stage.appendChild(note);

    function start() { var p = v.play(); if (p && p.catch) p.catch(function () {}); }   // if refused, the play button in the controls is there
    function fail() {
      note.innerHTML = 'The film could not be loaded. <a href="https://www.instagram.com/otamitto/" target="_blank" rel="noopener">See it on Instagram</a>';
      note.hidden = false;
      v.controls = false;
    }
    function giveUp() {                                     // the small copy is missing: use the normal film
      if (!light) { fail(); return; }
      light = false; url = root + 'clips/' + name + '.mp4';
      viaDownload();
    }
    function viaDownload() {
      whole = true;
      note.hidden = false;
      download(url, function (pc) { percent.textContent = ' ' + pc + '%'; }, abort && abort.signal).then(function (b) {
        if (gone) return;
        blobUrl = URL.createObjectURL(b);
        v.src = blobUrl;
        note.hidden = true;
        start();
      }).catch(function () { if (!gone) giveUp(); });
    }
    v.addEventListener('playing', function () { note.hidden = true; });
    v.addEventListener('loadeddata', function () { note.hidden = true; });
    v.addEventListener('play', function () { if (current && current !== v) current.pause(); current = v; });
    v.addEventListener('ended', function () { track('film_end', { film: name }); });
    v.addEventListener('error', function () { if (gone || !v.getAttribute('src')) return; if (whole) giveUp(); else viaDownload(); });
    if (whole) { v.load(); viaDownload(); }                 // load() inside the click is what lets Safari play it with sound later
    else { v.src = url; start(); }
    track('film_play', { film: name });
    document.dispatchEvent(new CustomEvent('filmstart', { detail: { film: name, video: v } }));     // covertest.js listens to this
    return { video: v, stop: function () { gone = true; if (abort) abort.abort(); v.pause(); v.removeAttribute('src'); v.load(); if (blobUrl) URL.revokeObjectURL(blobUrl); stage.textContent = ''; if (current === v) current = null; } };
  }

  /* ---------- over the page (Photo page captions) ---------- */
  function openBox(name, title, from, small) {
    if (!box) {
      box = document.createElement('dialog');
      box.className = 'filmbox';
      box.innerHTML = '<div class="stage"></div><button type="button" class="x" aria-label="Close">×</button>';
      document.body.appendChild(box);
      box.querySelector('.x').addEventListener('click', close);
      box.addEventListener('click', function (e) { if (e.target === box) close(); });
      box.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
      box.addEventListener('close', tidy);
      window.addEventListener('popstate', shut);            // the phone's back button closes the film
    }
    opener = from;
    box.setAttribute('aria-label', title);
    box.showModal();
    document.documentElement.classList.add('film-open');
    history.pushState({ film: 1 }, '');
    box.now = play(box.querySelector('.stage'), name, title, small);
  }
  function close() { if (history.state && history.state.film) history.back(); else shut(); }
  function shut() {
    if (!box || !box.open) return;
    box.close();
    tidy();
  }
  function tidy() {                                         // also runs when the browser closes the film by itself (Esc), so it never keeps playing unseen
    if (!box.now) return;
    box.now.stop();
    box.now = null;
    document.documentElement.classList.remove('film-open');
    if (opener) opener.focus({ preventScroll: true });
    if (history.state && history.state.film) history.back();
  }

  // no right-click or long-press menu on films and their covers, so no "Save video" / "Save link"
  document.addEventListener('contextmenu', function (e) {
    var t = e.target;
    if (t.closest && (t.closest('a[data-film]') || t.tagName === 'VIDEO')) e.preventDefault();
  });

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-film]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    var name = a.getAttribute('data-film'), title = a.getAttribute('data-title') || 'Film';
    if (!a.closest('.films')) {
      if (!window.HTMLDialogElement) return;                // very old browser: follow the link to the Video page
      e.preventDefault();
      openBox(name, title, a, a.getAttribute('data-small'));
      return;
    }
    e.preventDefault();
    var stage = document.createElement('div'), pic = a.querySelector('img');
    stage.className = 'shot';
    a.replaceWith(stage);
    var film = play(stage, name, title, a.getAttribute('data-small'), pic && pic.getAttribute('src')).video;
    film.loop = true;                                       // films on the Video page start over until paused
    film.focus({ preventScroll: true });
  });
})();
