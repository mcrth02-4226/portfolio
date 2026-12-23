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

  /* ---------- the controls: play, a thin line to skip along, time, sound, full screen ----------
     They fade away while the film plays and come back when the mouse moves or the film is tapped.
     Keys: space = play / pause, left / right = 5 seconds, M = sound, F = full screen. */
  var ICON = {
    play: '<path d="M7 4.6v14.8a.6.6 0 0 0 .92.5l11.5-7.4a.6.6 0 0 0 0-1L7.92 4.1A.6.6 0 0 0 7 4.6z" fill="currentColor"/>',
    pause: '<path d="M6.5 4.5h3.6v15H6.5zM13.9 4.5h3.6v15h-3.6z" fill="currentColor"/>',
    sound: '<path d="M4 9.4v5.2h3.4L12 18.6V5.4L7.4 9.4z" fill="currentColor"/><path d="M15.2 9a4.3 4.3 0 0 1 0 6M17.6 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    muted: '<path d="M4 9.4v5.2h3.4L12 18.6V5.4L7.4 9.4z" fill="currentColor"/><path d="M15.6 9.6l4.8 4.8M20.4 9.6l-4.8 4.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    full: '<path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    exit: '<path d="M9 4.5V9H4.5M19.5 9H15V4.5M15 19.5V15h4.5M4.5 15H9v4.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + ICON[k] + '</svg>'; }
  function clock(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }

  function controls(stage, v, title) {
    var bar = document.createElement('div'), big = document.createElement('button'), timer = 0, dragging = false, frame = 0, off = [];
    big.type = 'button';
    big.className = 'fp-big';
    big.setAttribute('aria-label', 'Play');
    big.innerHTML = svg('play');
    big.hidden = true;                                      // only when paused, not while the film is still loading
    bar.className = 'fp-bar';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Player: ' + title);
    bar.innerHTML = '<button type="button" class="fp-play"></button>' +
      '<input class="fp-seek" type="range" min="0" max="1000" step="1" value="0" aria-label="Position in the film">' +
      '<span class="fp-time" aria-hidden="true"></span>' +
      '<button type="button" class="fp-mute"></button><button type="button" class="fp-full"></button>';
    var playBtn = bar.querySelector('.fp-play'), seek = bar.querySelector('.fp-seek'), time = bar.querySelector('.fp-time');
    var mute = bar.querySelector('.fp-mute'), full = bar.querySelector('.fp-full');
    stage.appendChild(big); stage.appendChild(bar);
    stage.classList.add('fp');

    function set(btn, icon, label) { if (btn.getAttribute('data-i') === icon) return; btn.setAttribute('data-i', icon); btn.innerHTML = svg(icon); btn.setAttribute('aria-label', label); btn.title = label; }
    function isFull() { return (document.fullscreenElement || document.webkitFullscreenElement) === stage; }
    function draw() {
      var d = v.duration || 0, t = v.currentTime || 0;
      if (!dragging) seek.value = d ? Math.round(t / d * 1000) : 0;
      seek.style.setProperty('--p', seek.value / 10 + '%');
      seek.setAttribute('aria-valuetext', clock(t) + ' of ' + clock(d));
      time.textContent = clock(dragging ? seek.value / 1000 * d : t) + ' / ' + clock(d);
    }
    function loop() { draw(); frame = v.paused ? 0 : requestAnimationFrame(loop); }      // a smooth line while it plays
    function state() {
      set(playBtn, v.paused ? 'play' : 'pause', v.paused ? 'Play' : 'Pause');
      set(mute, v.muted || !v.volume ? 'muted' : 'sound', v.muted ? 'Sound on' : 'Sound off');
      set(full, isFull() ? 'exit' : 'full', isFull() ? 'Leave full screen' : 'Full screen');
      big.hidden = !v.paused || !v.readyState;
      if (!v.paused && !frame) loop();
      draw();
    }
    function wake() {
      stage.classList.remove('fp-idle');
      clearTimeout(timer);
      timer = setTimeout(function () { if (!v.paused && !dragging && !bar.querySelector(':focus-visible')) stage.classList.add('fp-idle'); }, 2200);
    }
    function toggle() { if (v.paused) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); wake(); }
    function jump(s) { if (v.duration) v.currentTime = Math.min(v.duration - .05, Math.max(0, v.currentTime + s)); wake(); draw(); }
    function fullscreen() {
      if (isFull()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else if (stage.requestFullscreen) stage.requestFullscreen().catch(function () {});
      else if (stage.webkitRequestFullscreen) stage.webkitRequestFullscreen();
      else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();                        // iPhone: its own full-screen player
      wake();
    }
    function on(el, type, fn) { el.addEventListener(type, fn); off.push(function () { el.removeEventListener(type, fn); }); }

    on(playBtn, 'click', toggle); on(big, 'click', toggle);
    on(mute, 'click', function () { v.muted = !v.muted; wake(); });
    on(full, 'click', fullscreen);
    var touch = false;
    on(v, 'pointerdown', function (e) { touch = e.pointerType !== 'mouse'; });
    on(v, 'click', function () {                            // mouse: play / pause. Finger: the first tap brings the controls back
      if (touch && stage.classList.contains('fp-idle')) { wake(); return; }
      toggle();
    });
    on(v, 'dblclick', function () { if (!touch) fullscreen(); });
    on(seek, 'input', function () { dragging = true; if (v.duration) v.currentTime = seek.value / 1000 * v.duration; draw(); wake(); });
    on(seek, 'change', function () { dragging = false; draw(); wake(); });
    on(stage, 'pointermove', function (e) { if (e.pointerType === 'mouse') wake(); });
    on(stage, 'pointerleave', function (e) { if (e.pointerType === 'mouse' && !v.paused && !dragging) stage.classList.add('fp-idle'); });
    on(stage, 'focusin', wake);
    on(stage, 'keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var k = e.key.toLowerCase(), button = e.target.tagName === 'BUTTON';
      if ((k === ' ' && !button) || k === 'k') toggle();
      else if (k === 'arrowleft') jump(-5);
      else if (k === 'arrowright') jump(5);
      else if (k === 'm') { v.muted = !v.muted; wake(); }
      else if (k === 'f') fullscreen();
      else return;
      e.preventDefault();
    });
    ['play', 'pause', 'volumechange', 'loadedmetadata', 'loadeddata', 'durationchange', 'seeked', 'ended'].forEach(function (t) { on(v, t, state); });
    on(v, 'play', wake); on(v, 'pause', wake);
    on(document, 'fullscreenchange', state); on(document, 'webkitfullscreenchange', state);
    state(); wake();
    return {
      focus: function () { playBtn.focus({ preventScroll: true }); },
      remove: function () { clearTimeout(timer); cancelAnimationFrame(frame); off.forEach(function (f) { f(); }); off = []; bar.remove(); big.remove(); stage.classList.remove('fp', 'fp-idle'); }
    };
  }

  // puts a playing video into `stage`; must be called straight from a click, so phones allow the sound
  function play(stage, name, title, small, cover) {
    var light = small && (Math.min(window.innerWidth, screen.width || 9999) <= 700 || (navigator.connection && navigator.connection.saveData));
    var url = root + 'clips/' + (light ? small : name) + '.mp4', gone = false, blobUrl = null, whole = WHOLE;
    var abort = window.AbortController ? new AbortController() : null;      // closing the film stops its download
    var v = document.createElement('video'), note = document.createElement('span');
    v.setAttribute('playsinline', '');
    v.setAttribute('controlslist', 'nodownload');          // no "Download" where a phone shows its own full-screen player
    v.poster = cover || root + 'images/' + name + '.jpg';
    v.setAttribute('aria-label', title);
    note.className = 'filmnote';
    note.setAttribute('role', 'status');
    note.innerHTML = 'Loading<span aria-hidden="true"></span>';         // the percentage is not read out over and over
    var percent = note.firstElementChild;
    stage.appendChild(v);
    var ui = controls(stage, v, title);
    stage.appendChild(note);

    function start() { var p = v.play(); if (p && p.catch) p.catch(function () {}); }   // if refused, the big play button is there
    function fail() {
      note.innerHTML = 'The film could not be loaded. <a href="https://www.instagram.com/otamitto/" target="_blank" rel="noopener">See it on Instagram</a>';
      note.hidden = false;
      ui.remove();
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
    return { video: v, ui: ui, stop: function () { gone = true; ui.remove(); if (abort) abort.abort(); v.pause(); v.removeAttribute('src'); v.load(); if (blobUrl) URL.revokeObjectURL(blobUrl); stage.textContent = ''; if (current === v) current = null; } };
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
    box.now.ui.focus();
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

  var openFilm = null;                                      // the film that is open on the Video page
  function backToCover() {
    if (!openFilm) return;
    openFilm.film.stop();
    openFilm.stage.replaceWith(openFilm.cover);
    openFilm = null;
  }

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
    backToCover();                                          // only one film at a time: the last one shows its cover again
    var stage = document.createElement('div'), pic = a.querySelector('img');
    stage.className = 'shot';
    a.replaceWith(stage);
    var film = play(stage, name, title, a.getAttribute('data-small'), pic && pic.getAttribute('src'));
    openFilm = { film: film, stage: stage, cover: a };
    film.video.loop = true;                                 // films on the Video page start over until paused
    film.ui.focus();
  });
})();
