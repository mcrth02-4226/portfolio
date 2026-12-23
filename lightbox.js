/* Click a photo to see it large.
   Bigger version (optional): upload images/<name>-full.webp (or .jpg), e.g. images/portrait-1-full.webp */
(function () {
  if (!window.HTMLDialogElement) return;
  var SEL = '.photos img', list = [], i = 0, token = 0, full = {}, opener, startX = null, swiped = false;

  var css = document.createElement('style');
  css.textContent = 
    '.lb{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#000;color:#ededee;overflow:hidden;touch-action:pinch-zoom}' +
    '.lb::backdrop{background:#000}' +
    '.lb img{position:absolute;left:0;top:56px;width:100%;height:calc(100% - 134px);object-fit:contain}' +
    '.lb button{position:absolute;width:48px;height:48px;background:none;border:0;color:inherit;font:300 1.8rem/1 sans-serif;cursor:pointer}' +
    '.lb .bk{position:absolute;top:0;left:0;height:56px;padding:0 18px;display:flex;align-items:center;font-size:.85rem;color:#ededee;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:.3em;opacity:.85}.lb .bk:hover,.lb .bk:focus-visible{opacity:1}' +
    '.lb .x{top:4px;right:4px}.lb .p{bottom:4px;left:calc(50% - 90px)}.lb .n{bottom:4px;right:calc(50% - 90px)}' +
    '.lb p{position:absolute;bottom:50px;left:12px;right:12px;margin:0;text-align:center;font-size:.9rem;color:#ededee;pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.lb span{position:absolute;bottom:20px;left:0;right:0;text-align:center;font-size:.75rem;color:#a6a6ab;pointer-events:none}' +
    'html.lb-open{overflow:hidden}';
  document.head.appendChild(css);

  var box = document.createElement('dialog');
  box.className = 'lb';
  box.setAttribute('aria-label', 'Photo viewer');
  box.innerHTML = '<img alt=""><p></p><span></span><a class="bk" href="#">Book a shoot</a><button class="x" aria-label="Close">×</button>' +
    '<button class="p" aria-label="Previous photo">‹</button><button class="n" aria-label="Next photo">›</button>';
  document.body.appendChild(box);
  var big = box.querySelector('img'), count = box.querySelector('span'), title = box.querySelector('p');

  function findFile(base, ext, cb) {                  // first of base + .ext that exists
    var n = 0;
    (function next() {
      if (n === ext.length) return cb(null);
      var im = new Image(), url = base + '.' + ext[n++];
      im.onload = function () { cb(url); };
      im.onerror = next;
      im.src = url;
    })();
  }
  function nameOf(el) { return el.getAttribute('data-slot') || el.getAttribute('src').split('/').pop().replace(/\.\w+$/, ''); }

  function titleOf(el) {                               // the event's name, or Portrait / Aerial
    var ev = el.closest('.event'), b = ev && ev.querySelector('.evcap b');
    if (b) return b.textContent;
    var g = el.closest('.photos');
    while (g && (g = g.previousElementSibling)) if (g.matches('h2.label')) return g.textContent;
    return '';
  }
  function wholeOf(name) {                             // listed in small.js, so the browser never has to guess (or remember an old "not found")
    var v = window.OT_FULL && window.OT_FULL[name];
    return v ? (document.documentElement.getAttribute('data-root') || '') + 'images/' + name + '-full.webp?v=' + v : null;
  }
  function warm(k) {                                   // the photos next door, so the arrows feel instant
    var it = list[(k + list.length) % list.length];
    var url = it && (wholeOf(it.name) || it.full || it.src);
    if (url) new Image().src = url;
  }

  function show(k) {
    i = (k + list.length) % list.length;
    var item = list[i], mine = ++token, root = document.documentElement.getAttribute('data-root') || '';
    var base = root + 'images/' + item.name;
    box.querySelector('.bk').href = root + 'contact.html?type=' + (/^portrait/.test(item.name) ? 'portrait' : /^aerial/.test(item.name) ? 'aerial' : 'event');
    count.textContent = (i + 1) + ' / ' + list.length;
    title.textContent = item.title;
    big.removeAttribute('src');
    big.alt = item.alt || item.name.replace(/-/g, ' ');
    if (!item.alt) fetch(root + 'alt/' + item.name + '.txt').then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (t) { if (t && mine === token) big.alt = t.trim(); }).catch(function () {});
    var done = false;
    function put(url) { if (url && mine === token) big.src = url; }
    function preview() { if (!done) findFile(base, ['webp', 'jpg', 'jpeg', 'png', 'JPG', 'JPEG'], function (u) { if (!done) put(u); }); }
    var whole = wholeOf(item.name);
    if (whole) {                                        // an uncropped version: open that one straight away, never the crop first
      done = true;
      put(whole);
      var test = new Image();
      test.onerror = function () { put(item.full || item.src || base + '.webp'); };      // it cannot be loaded: the normal photo is better than nothing
      test.src = whole;
    }
    else if (item.src) big.src = item.src; else preview();   // the preview shows at once
    if (!whole && item.full && item.full !== item.src) {          // the page used a small copy: bring in the full photo
      var im = new Image();
      im.onload = function () { if (!done) put(item.full); };
      im.src = item.full;
    }
    setTimeout(function () { if (mine === token) { warm(i + 1); warm(i - 1); } }, 350);
    if (whole) return;
    if (full[base] !== undefined) { if (full[base]) { done = true; put(full[base]); } return; }
    findFile(base + '-full', ['webp', 'jpg'], function (u) { full[base] = u; if (u) { done = true; put(u); } });
  }

  function open(el) {
    var all = Array.prototype.filter.call(document.querySelectorAll(SEL + ', .photos .ph[data-slot]:not(.missing)'), function (e) { return e.getClientRects().length; });   // includes photos not loaded yet, not the ones behind a closed "More photos"
    list = all.map(function (e) { return { name: nameOf(e), src: e.getAttribute('src'), full: e.getAttribute('data-full'), title: titleOf(e), alt: e.getAttribute('alt') }; });
    opener = el;
    box.showModal();
    document.documentElement.classList.add('lb-open');
    history.pushState({ lb: 1 }, '');    // so the phone's back button closes the photo
    show(all.indexOf(el));
    if (window.track) window.track('photo_open', { photo: el.getAttribute('src').split('/').pop() });
  }
  function close() { if (history.state && history.state.lb) history.back(); else shut(); }
  function shut() {
    if (!box.open) return;
    token++;
    box.close();
    document.documentElement.classList.remove('lb-open');
    if (opener) opener.focus({ preventScroll: true });
  }
  window.addEventListener('popstate', shut);
  box.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
  box.addEventListener('close', function () {      // also when the browser closes it by itself (Esc)
    document.documentElement.classList.remove('lb-open');
    if (history.state && history.state.lb) history.back();
  });

  document.addEventListener('click', function (e) { if (e.target.matches(SEL)) open(e.target); });
  ['pointerover', 'touchstart'].forEach(function (t) {  // about to be opened: fetch the whole photo already
    document.addEventListener(t, function (e) { var u = e.target.matches && e.target.matches(SEL) && wholeOf(nameOf(e.target)); if (u) new Image().src = u; }, { passive: true });
  });
  document.addEventListener('keydown', function (e) {
    if (box.open) {
      if (e.key === 'ArrowLeft') show(i - 1);
      if (e.key === 'ArrowRight') show(i + 1);
    } else if ((e.key === 'Enter' || e.key === ' ') && e.target.matches(SEL)) { e.preventDefault(); open(e.target); }
  });
  box.addEventListener('click', function (e) {
    if (swiped) { swiped = false; return; }
    if (e.target.closest('a')) { if (window.track) window.track('lightbox_book'); return; }
    var b = e.target.closest('button');
    if (b) { if (b.className === 'x') close(); else show(i + (b.className === 'n' ? 1 : -1)); return; }
    // a click on the black area around the photo closes it
    var r = big.getBoundingClientRect(), s = Math.min(r.width / big.naturalWidth, r.height / big.naturalHeight);
    var w = big.naturalWidth * s, h = big.naturalHeight * s;
    if (Math.abs(e.clientX - r.left - r.width / 2) > w / 2 || Math.abs(e.clientY - r.top - r.height / 2) > h / 2) close();
  });
  box.addEventListener('pointerdown', function () { swiped = false; });
  box.addEventListener('touchstart', function (e) { startX = e.touches.length === 1 ? e.touches[0].clientX : null; swiped = false; }, { passive: true });
  box.addEventListener('touchend', function (e) {
    if (startX === null || (window.visualViewport && visualViewport.scale > 1.05)) return;   // zoomed in: dragging pans
    var d = e.changedTouches[0].clientX - startX;
    if (Math.abs(d) > 50) { swiped = true; show(i + (d < 0 ? 1 : -1)); }
  }, { passive: true });

  function mark() {
    Array.prototype.forEach.call(document.querySelectorAll(SEL), function (el) {
      el.tabIndex = 0; el.setAttribute('role', 'button');
    });
  }
  new MutationObserver(mark).observe(document.querySelector('main') || document.body, { childList: true, subtree: true });
  mark();
})();
