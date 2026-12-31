/* timsergelstam.dev — shared micro-interactions (the "reel" techniques).
   Vanilla JS, no dependencies. Every feature is feature-detected, respects
   prefers-reduced-motion, and animates transform/opacity only (rAF-driven). */
(function () {
  'use strict';

  var doc = document.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(pointer: fine)').matches;

  /* ================= theme: system default + dark-mode wipe ================= */

  var MODES = ['system', 'light', 'dark'];
  var GLYPHS = { system: '◐', light: '☀', dark: '☾' };
  var WIPE_BG = { light: '#f2f7f3', dark: '#0d120e' };

  function storedMode() {
    try { return localStorage.getItem('ts-theme'); } catch (e) { return null; }
  }

  function systemIsLight() {
    return window.matchMedia('(prefers-color-scheme: light)').matches;
  }

  function effectiveOf(mode) {
    if (mode === 'light' || mode === 'dark') return mode;
    return systemIsLight() ? 'light' : 'dark';
  }

  var themeBtn = document.getElementById('theme-toggle');
  var themeKnob = document.getElementById('theme-knob');

  function updateToggle(mode) {
    if (!themeBtn) return;
    if (themeKnob) themeKnob.textContent = GLYPHS[mode] || GLYPHS.system;
    themeBtn.setAttribute('aria-label', 'color theme: ' + mode + ' (activate for next)');
    themeBtn.setAttribute('title', 'color theme: ' + mode);
  }

  function applyTheme(mode, x, y) {
    var effective = effectiveOf(mode);
    try {
      if (mode === 'system') localStorage.removeItem('ts-theme');
      else localStorage.setItem('ts-theme', mode);
    } catch (e) { /* storage unavailable: session-only theme */ }
    updateToggle(mode);
    if (reduced || !document.body) {
      doc.setAttribute('data-theme', effective);
      return;
    }
    /* circular wipe growing from the toggle position */
    var wipe = document.createElement('div');
    wipe.className = 'theme-wipe';
    wipe.style.setProperty('--wx', (typeof x === 'number' ? x : window.innerWidth / 2) + 'px');
    wipe.style.setProperty('--wy', (typeof y === 'number' ? y : 0) + 'px');
    wipe.style.background = WIPE_BG[effective] || '#000';
    document.body.appendChild(wipe);
    /* commit the 0px start circle first: Firefox (and Zen) otherwise styles
       the start and end in one pass and skips the transition */
    void window.getComputedStyle(wipe).clipPath;
    requestAnimationFrame(function () {
      wipe.classList.add('grow');
      window.setTimeout(function () { doc.setAttribute('data-theme', effective); }, 260);
      window.setTimeout(function () { wipe.classList.add('fade'); }, 560);
      window.setTimeout(function () { wipe.remove(); }, 920);
    });
  }

  if (themeBtn) {
    updateToggle(storedMode() || 'system');
    themeBtn.addEventListener('click', function (e) {
      var cur = storedMode() || 'system';
      var next = MODES[(MODES.indexOf(cur) + 1) % MODES.length];
      var r = themeBtn.getBoundingClientRect();
      /* squash the knob on toggle */
      if (themeKnob) {
        themeKnob.classList.add('squash');
        window.setTimeout(function () { themeKnob.classList.remove('squash'); }, 200);
      }
      applyTheme(next, r.left + r.width / 2, r.top + r.height / 2);
    });
    /* follow the OS theme live while in system mode */
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', function () {
      if (!storedMode()) {
        doc.setAttribute('data-theme', systemIsLight() ? 'light' : 'dark');
        updateToggle('system');
      }
    });
  }

  /* ================= toast stack ================= */

  var toastStack = null;

  function ensureToasts() {
    if (!toastStack) {
      toastStack = document.createElement('div');
      toastStack.className = 'toast-stack';
      toastStack.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastStack);
    }
    return toastStack;
  }

  function dismissToast(el) {
    if (!el || el.classList.contains('leaving')) return;
    el.classList.add('leaving');
    window.setTimeout(function () { el.remove(); }, 260);
  }

  function toast(msg) {
    var stack = ensureToasts();
    while (stack.children.length >= 3) dismissToast(stack.firstElementChild);
    var el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'check-icon');
    svg.setAttribute('aria-hidden', 'true');
    var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M4 12.5l5 5L20 6.5');
    svg.appendChild(path);
    var span = document.createElement('span');
    span.textContent = msg;
    el.appendChild(svg);
    el.appendChild(span);
    stack.appendChild(el);
    requestAnimationFrame(function () { svg.classList.add('draw'); });
    var t = window.setTimeout(function () { dismissToast(el); }, 3400);
    el.addEventListener('click', function () { window.clearTimeout(t); dismissToast(el); });
  }

  /* ================= number odometer ================= */

  function odometer(el, value) {
    var str = String(value);
    if (reduced) { el.textContent = str; return; }
    el.classList.add('odometer');
    el.textContent = '';
    var strips = [];
    for (var i = 0; i < str.length; i++) {
      var col = document.createElement('span');
      col.className = 'odo-col';
      var strip = document.createElement('span');
      strip.className = 'odo-strip';
      for (var d = 0; d <= 9; d++) {
        var s = document.createElement('span');
        s.textContent = d;
        strip.appendChild(s);
      }
      col.appendChild(strip);
      el.appendChild(col);
      strips.push(strip);
    }
    function set(v) {
      var s = String(Math.max(0, Math.round(v)));
      while (s.length < strips.length) s = '0' + s;
      for (var i = 0; i < strips.length; i++) {
        var digit = Math.min(9, parseInt(s.charAt(i) || '0', 10));
        strips[i].style.transform = 'translateY(' + (-digit * 1.2) + 'em)';
      }
    }
    var start = null;
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / 900);
      set(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    }
    set(0);
    requestAnimationFrame(step);
  }

  window.TS = { toast: toast, odometer: odometer };

  /* ================= tap pill glide (nav) ================= */

  var navLinks = document.getElementById('nav-links');
  var pill = null;
  var movePill = null;
  if (navLinks) {
    pill = document.createElement('span');
    pill.className = 'nav-pill';
    pill.setAttribute('aria-hidden', 'true');
    navLinks.insertBefore(pill, navLinks.firstChild);
    navLinks.classList.add('has-pill');

    movePill = function (link) {
      /* layout offsets (link inside its <li>, <li> inside the list), not
         rects: rects would include the closed mobile menu's scale(0.5).
         Wider, padded pill. Size snaps instantly; only the transform glides,
         so the animation never touches layout. */
      var li = link.parentElement;
      var x = li.offsetLeft + link.offsetLeft - 9;
      var y = li.offsetTop + link.offsetTop - 4;
      pill.style.width = (link.offsetWidth + 18) + 'px';
      pill.style.height = (link.offsetHeight + 8) + 'px';
      pill.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    };

    function refreshPill() {
      var a = navLinks.querySelector('a.active');
      if (a) movePill(a);
    }

    /* on page load / resize the pill must sit on the active link with NO
       animation — clicks and the scroll-spy glide it */
    function snapPill() {
      pill.style.transition = 'none';
      refreshPill();
      /* setTimeout, not rAF: rAF may never fire in background tabs */
      window.setTimeout(function () { pill.style.transition = ''; }, 80);
    }

    snapPill();
    window.addEventListener('resize', snapPill);
    window.addEventListener('load', snapPill);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(snapPill);
  }

  /* mark one nav link active; the pill glides to it */
  function setActiveNav(href) {
    if (!navLinks) return;
    var links = navLinks.querySelectorAll('a');
    var hit = null;
    for (var i = 0; i < links.length; i++) {
      var on = links[i].getAttribute('href') === href;
      links[i].classList.toggle('active', on);
      if (on) { links[i].parentElement.setAttribute('aria-current', 'page'); hit = links[i]; }
      else links[i].parentElement.removeAttribute('aria-current');
    }
    if (hit && pill) movePill(hit);
  }

  /* ================= origin-aware menu (mobile) ================= */

  var menuBtn = document.getElementById('nav-menu-btn');
  if (menuBtn && navLinks) {
    function setMenu(open) {
      navLinks.classList.toggle('open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'close menu' : 'open menu');
      if (open) {
        /* open from the button's position, not the panel corner */
        var b = menuBtn.getBoundingClientRect();
        var p = navLinks.getBoundingClientRect();
        navLinks.style.transformOrigin =
          (b.left - p.left + b.width / 2) + 'px ' + Math.max(0, b.top - p.top) + 'px';
      }
    }
    menuBtn.addEventListener('click', function () {
      setMenu(!navLinks.classList.contains('open'));
    });
    document.addEventListener('click', function (e) {
      if (navLinks.classList.contains('open') &&
          !navLinks.contains(e.target) && !menuBtn.contains(e.target)) setMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && navLinks.classList.contains('open')) {
        setMenu(false);
        menuBtn.focus();
      }
    });
    navLinks.addEventListener('click', function (e) {
      if (e.target.closest('a')) setMenu(false);
    });
  }

  /* ================= magnetic buttons ================= */

  if (finePointer && !reduced) {
    /* nav links are deliberately excluded: the pill tracks their rect, so a
       magnetic drift would make the pill chase a moving target and jank */
    var magSel = '.btn, .theme-toggle, .nav-menu-btn, .heart-btn, .search-toggle, .carousel-nav button, .social-row a';
    document.querySelectorAll(magSel).forEach(function (el) {
      el.addEventListener('mousemove', function (e) {
        var r = el.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2);
        var dy = e.clientY - (r.top + r.height / 2);
        var d = Math.hypot(dx, dy);
        var max = 26;
        if (d > max) { el.style.transform = ''; return; }
        var f = (1 - d / max) * 6;
        el.style.transition = 'transform 0.08s linear';
        el.style.transform = 'translate(' + (dx / max * f).toFixed(2) + 'px,' + (dy / max * f).toFixed(2) + 'px)';
      });
      el.addEventListener('mouseleave', function () {
        el.style.transition = 'transform 0.4s var(--ease-spring)';
        el.style.transform = '';
      });
    });
  }

  /* ================= text decode (hero h1) ================= */

  function decode(el) {
    var text = el.getAttribute('data-decode') || el.textContent;
    if (reduced || !text) return;
    el.setAttribute('aria-label', text);
    var span = document.createElement('span');
    span.setAttribute('aria-hidden', 'true');
    el.textContent = '';
    el.appendChild(span);
    var chars = '!<>-_\\/[]{}=+*^?#@$%&';
    var total = Math.max(20, text.length * 2.2);
    var frame = 0;
    (function tick() {
      frame++;
      var p = frame / total;
      var reveal = Math.floor(p * text.length);
      var out = '';
      for (var i = 0; i < text.length; i++) {
        out += i < reveal ? text.charAt(i)
             : (text.charAt(i) === ' ' ? ' ' : chars[Math.floor(Math.random() * chars.length)]);
      }
      span.textContent = out;
      if (p < 1) requestAnimationFrame(tick);
      else span.textContent = text;
    })();
  }

  document.querySelectorAll('h1[data-decode]').forEach(decode);

  /* ================= velocity tilt (cards, grid mode) ================= */

  var tiltEls = [];
  if (finePointer && !reduced) {
    document.querySelectorAll('.game-card').forEach(function (card) {
      var state = { el: card, tx: 0, ty: 0, cx: 0, cy: 0, active: false, lx: 0, ly: 0, lt: 0 };
      tiltEls.push(state);
      card.addEventListener('mousemove', function (e) {
        if (card.closest('.carousel-on') && !card.closest('.filtering')) return; /* carousel owns transforms there */
        var now = performance.now();
        var dt = Math.max(1, now - state.lt);
        var vx = (e.clientX - state.lx) / dt;  /* px per ms */
        var vy = (e.clientY - state.ly) / dt;
        state.lx = e.clientX; state.ly = e.clientY; state.lt = now;
        /* gentle velocity tilt: small angles so it never feels seasick */
        state.tx = Math.max(-3.5, Math.min(3.5, vx * 5));
        state.ty = Math.max(-3.5, Math.min(3.5, -vy * 5));
        if (!state.active) { state.active = true; card.style.transition = 'none'; }
      });
      card.addEventListener('mouseleave', function () {
        state.tx = 0; state.ty = 0;
        card.style.transition = 'transform 0.5s var(--ease-spring)';
      });
    });
    (function tiltLoop() {
      for (var i = 0; i < tiltEls.length; i++) {
        var s = tiltEls[i];
        if (!s.active && s.cx === 0 && s.cy === 0) continue;
        s.cx += (s.tx - s.cx) * 0.18;
        s.cy += (s.ty - s.cy) * 0.18;
        if (Math.abs(s.cx - s.tx) < 0.05 && Math.abs(s.cy - s.ty) < 0.05 && s.tx === 0 && s.ty === 0) {
          s.cx = 0; s.cy = 0; s.active = false;
          s.el.style.transform = '';
          continue;
        }
        s.el.style.transform =
          'perspective(900px) rotateX(' + s.cy.toFixed(2) + 'deg) rotateY(' + s.cx.toFixed(2) + 'deg) translateY(-1px)';
      }
      requestAnimationFrame(tiltLoop);
    })();
  }

  /* ================= liquid heart ================= */

  var heart = document.getElementById('heart-btn');
  if (heart) {
    var countEl = document.getElementById('heart-count');
    var liked = false, likes = 0;
    try {
      // keys renamed with the game (tetorisu -> yomiya); old values carry over
      var oldLiked = localStorage.getItem('tetorisu-liked'), oldLikes = localStorage.getItem('tetorisu-likes');
      if (localStorage.getItem('yomiya-liked') === null && oldLiked !== null) localStorage.setItem('yomiya-liked', oldLiked);
      if (localStorage.getItem('yomiya-likes') === null && oldLikes !== null) localStorage.setItem('yomiya-likes', oldLikes);
      liked = localStorage.getItem('yomiya-liked') === '1';
      likes = parseInt(localStorage.getItem('yomiya-likes') || '0', 10) || 0;
    } catch (e) { /* private mode */ }
    function renderHeart() {
      heart.classList.toggle('liked', liked);
      heart.setAttribute('aria-pressed', String(liked));
      if (countEl) {
        if (reduced) countEl.textContent = String(likes);
        else odometer(countEl, likes);
      }
    }
    heart.addEventListener('click', function () {
      liked = !liked;
      likes = Math.max(0, likes + (liked ? 1 : -1));
      try {
        localStorage.setItem('yomiya-liked', liked ? '1' : '0');
        localStorage.setItem('yomiya-likes', String(likes));
      } catch (e) { /* ignore */ }
      renderHeart();
      if (liked) toast('thanks for the love — see you in the arena');
    });
    renderHeart();
  }

  /* ================= hold to confirm (copy email) ================= */

  document.querySelectorAll('[data-hold-copy]').forEach(function (btn) {
    var text = btn.getAttribute('data-hold-copy');
    var HOLD_MS = 900;
    var start = null, raf = null, done = false;

    function setFill(f) {
      btn.style.setProperty('--fill', f);
      btn.classList.toggle('is-loading', f > 0 && f < 1);
    }
    function finish() {
      done = true;
      btn.classList.remove('is-loading');
      btn.classList.add('is-done');
      setFill(1);
      var icon = btn.querySelector('.check-icon');
      if (icon) { icon.classList.remove('draw'); void icon.getBoundingClientRect(); icon.classList.add('draw'); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          function () { toast('email copied to clipboard'); },
          function () { toast(text); });
      } else {
        toast(text);
      }
      window.setTimeout(function () {
        btn.classList.remove('is-done');
        setFill(0);
        done = false;
      }, 1800);
    }
    function tick(ts) {
      if (start === null) start = ts;
      var f = Math.min(1, (ts - start) / HOLD_MS);
      setFill(f);
      if (f >= 1) { finish(); return; }
      raf = requestAnimationFrame(tick);
    }
    function cancel() {
      if (raf) cancelAnimationFrame(raf);
      raf = null; start = null;
      if (!done) setFill(0);
    }
    btn.addEventListener('pointerdown', function (e) {
      if (done) return;
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
      raf = requestAnimationFrame(tick);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) {
      btn.addEventListener(ev, cancel);
    });
    btn.addEventListener('pointerleave', cancel);
    btn.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && !done && !raf) {
        e.preventDefault();
        raf = requestAnimationFrame(tick);
      }
    });
    btn.addEventListener('keyup', function (e) {
      if (e.key === 'Enter' || e.key === ' ') cancel();
    });
  });

  /* ================= button to progress (real download progress) ================= */

  var dl = document.getElementById('cv-download');
  if (dl) {
    dl.addEventListener('click', function (e) {
      if (dl.classList.contains('is-loading') || dl.classList.contains('is-done')) return;
      if (!window.fetch || !dl.getAttribute('href')) return; /* no JS fetch: normal download */
      e.preventDefault();
      dl.classList.add('is-loading');
      fetch(dl.getAttribute('href'))
        .then(function (resp) {
          if (!resp.ok || !resp.body) throw new Error('no body');
          var total = parseInt(resp.headers.get('content-length') || '0', 10);
          var reader = resp.body.getReader();
          var chunks = [];
          var received = 0;
          function pump() {
            return reader.read().then(function (r) {
              if (r.done) return;
              chunks.push(r.value);
              received += r.value.length;
              dl.style.setProperty('--fill', total ? Math.min(1, received / total) : 0.99);
              return pump();
            });
          }
          return pump().then(function () {
            var blob = new Blob(chunks, { type: 'application/pdf' });
            var url = URL.createObjectURL(blob);
            var a = document.createElement('a');
            a.href = url;
            a.download = 'CV.pdf';
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
            dl.classList.remove('is-loading');
            dl.classList.add('is-done');
            dl.style.setProperty('--fill', 1);
            var icon = dl.querySelector('.check-icon');
            if (icon) { icon.classList.remove('draw'); void icon.getBoundingClientRect(); icon.classList.add('draw'); }
            toast('CV.pdf downloaded');
            window.setTimeout(function () {
              dl.classList.remove('is-done');
              dl.style.setProperty('--fill', 0);
            }, 2200);
          });
        })
        .catch(function () {
          dl.classList.remove('is-loading');
          dl.style.setProperty('--fill', 0);
          window.location.href = dl.getAttribute('href'); /* graceful fallback */
        });
    });
  }

  /* ================= search expand + delete-collapse filter ================= */

  var grid = document.getElementById('projects-grid');
  var searchBox = document.getElementById('search-box');
  if (grid && searchBox) {
    var searchToggle = document.getElementById('search-toggle');
    var searchInput = document.getElementById('search-input');
    var status = document.getElementById('search-status');
    var carNav = document.getElementById('carousel-nav');
    var cards = Array.prototype.slice.call(grid.querySelectorAll(':scope > .game-card'));

    /* wrap card content (flex column) — the card's actions are the normal
       buttons inside it, the same on touch and desktop */
    cards.forEach(function (card) {
      var inner = document.createElement('div');
      inner.className = 'game-card-inner';
      while (card.firstChild) inner.appendChild(card.firstChild);
      card.appendChild(inner);
    });

    /* ---------- carousel depth ---------- */

    var carIndex = 0;

    function visibleCards() {
      return cards.filter(function (c) { return c.style.display !== 'none'; });
    }

    function layoutCarousel() {
      if (!grid.classList.contains('carousel-on') || grid.classList.contains('filtering')) return;
      var vis = visibleCards();
      var range = window.innerWidth > 700 ? 1 : 0;
      var maxH = 0;
      vis.forEach(function (card, i) {
        var pos = i - carIndex;
        var ap = Math.abs(pos);
        if (ap > range) {
          card.style.opacity = '0';
          card.style.pointerEvents = 'none';
          card.style.zIndex = '0';
          card.style.transform = 'translateX(calc(-50% + ' + (pos > 0 ? 55 : -55) + '%)) translateZ(-220px) rotateY(' + (-pos * 24) + 'deg) scale(0.85)';
          return;
        }
        card.style.opacity = String(1 - ap * 0.45);
        card.style.pointerEvents = ap === 0 ? '' : 'none';
        card.style.zIndex = String(10 - ap);
        card.style.transform =
          'translateX(calc(-50% + ' + (pos * 58) + '%)) translateZ(' + (-ap * 140) + 'px) rotateY(' + (-pos * 22) + 'deg) scale(' + (1 - ap * 0.08) + ')';
        maxH = Math.max(maxH, card.offsetHeight); /* side cards can be taller than the active one */
      });
      if (maxH) grid.style.height = maxH + 'px';
      if (status && !searchInput.value.trim()) {
        status.textContent = (Math.min(carIndex, Math.max(0, vis.length - 1)) + 1) + ' / ' + vis.length;
      }
    }

    function carouselOn() {
      if (!searchInput.value.trim()) {
        grid.classList.remove('filtering');
        grid.classList.add('carousel-on');
        if (carNav) carNav.hidden = false;
        layoutCarousel();
      }
    }

    function carouselOff() {
      grid.classList.remove('carousel-on');
      grid.style.height = '';
      cards.forEach(function (c) { c.style.transform = ''; c.style.opacity = ''; c.style.pointerEvents = ''; c.style.zIndex = ''; });
      if (carNav) carNav.hidden = true;
    }

    var prevBtn = document.getElementById('car-prev');
    var nextBtn = document.getElementById('car-next');
    if (prevBtn) prevBtn.addEventListener('click', function () {
      var n = visibleCards().length;
      carIndex = (carIndex - 1 + n) % n;
      layoutCarousel();
    });
    if (nextBtn) nextBtn.addEventListener('click', function () {
      var n = visibleCards().length;
      carIndex = (carIndex + 1) % n;
      layoutCarousel();
    });
    grid.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft' && prevBtn) { prevBtn.click(); }
      if (e.key === 'ArrowRight' && nextBtn) { nextBtn.click(); }
    });
    window.addEventListener('resize', layoutCarousel);

    /* swipe left/right pages the carousel */
    var touchX = null;
    grid.addEventListener('touchstart', function (e) {
      if (grid.classList.contains('carousel-on') && !grid.classList.contains('filtering')) {
        touchX = e.changedTouches[0].clientX;
      }
    }, { passive: true });
    grid.addEventListener('touchend', function (e) {
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (dx > 50 && prevBtn) prevBtn.click();
      else if (dx < -50 && nextBtn) nextBtn.click();
    }, { passive: true });

    /* ---------- search ---------- */

    function setCardVisible(card, visible) {
      if (visible) {
        if (card.style.display === 'none') {
          card.style.display = '';
          var h = card.dataset.h || '';
          card.style.overflow = 'hidden';
          requestAnimationFrame(function () {
            card.style.height = h;
            card.style.opacity = '1';
            window.setTimeout(function () {
              card.style.height = ''; card.style.opacity = ''; card.style.overflow = '';
            }, 320);
          });
        }
      } else if (card.style.display !== 'none') {
        /* delete collapse: shrink to zero, then remove from flow */
        card.dataset.h = card.offsetHeight + 'px';
        card.style.overflow = 'hidden';
        card.style.height = card.offsetHeight + 'px';
        void card.offsetHeight;
        card.style.height = '0px';
        card.style.opacity = '0';
        window.setTimeout(function () {
          if (card.style.height === '0px') card.style.display = 'none';
        }, 320);
      }
    }

    function applyFilter(qRaw) {
      var q = qRaw.trim().toLowerCase();
      var shown = 0;
      cards.forEach(function (card) {
        var match = !q || card.textContent.toLowerCase().indexOf(q) !== -1;
        if (match) shown++;
        setCardVisible(card, match);
      });
      if (q) {
        carouselOff();
        grid.classList.add('filtering');
        status.textContent = shown + (shown === 1 ? ' project' : ' projects') + ' matching "' + qRaw.trim() + '"';
      } else {
        grid.classList.remove('filtering');
        status.textContent = '';
        carouselOn();
      }
    }

    searchToggle.addEventListener('click', function () {
      var open = searchBox.classList.toggle('open');
      searchToggle.setAttribute('aria-expanded', String(open));
      if (open) searchInput.focus();
      else { searchInput.value = ''; applyFilter(''); }
    });
    searchInput.addEventListener('input', function () { applyFilter(searchInput.value); });
    searchInput.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        searchInput.value = '';
        applyFilter('');
        searchBox.classList.remove('open');
        searchToggle.setAttribute('aria-expanded', 'false');
        searchToggle.focus();
      }
    });

    carouselOn();
  }

  /* ================= leaderboard (live from Supabase PostgREST) ================= */

  var lbBody = document.getElementById('lb-body');
  if (lbBody) {
    /* publishable (public) key only: row-level security guards the table */
    var SUPABASE_URL = "https://lafmxjtpnqrjmpfjejmn.supabase.co";
    var SUPABASE_ANON_KEY = "sb_publishable_YG3k-PtTH8rYSf2kZIaA5Q_7lFuCrZk";
    var LB_LIMIT = 20;

    var lbSetState = function (loading, empty, error) {
      var skels = lbBody.querySelectorAll('.lb-skel');
      for (var i = 0; i < skels.length; i++) skels[i].hidden = !loading;
      var loadingRow = document.getElementById('lb-loading');
      if (loadingRow) loadingRow.hidden = !loading;
      document.getElementById('lb-empty').hidden = !empty;
      document.getElementById('lb-error').hidden = !error;
    };

    var lbAddRow = function (rank, username, elo, wins, losses) {
      var tr = document.createElement('tr');
      if (rank <= 3) tr.className = 'lb-top-' + rank;
      var tdRank = document.createElement('td');
      tdRank.className = 'lb-col-rank';
      var badge = document.createElement('span');
      badge.className = 'lb-badge' + (rank <= 3 ? ' lb-badge-' + rank : '');
      badge.textContent = rank <= 3 ? '★ ' + rank : String(rank);
      tdRank.appendChild(badge);
      var tdName = document.createElement('td');
      tdName.className = 'lb-name';
      tdName.textContent = username; /* textContent: usernames are never parsed as HTML */
      var tdElo = document.createElement('td');
      tdElo.className = 'lb-col-num lb-elo';
      tdElo.textContent = elo;
      odometer(tdElo, parseInt(elo, 10) || 0);
      var tdWl = document.createElement('td');
      tdWl.className = 'lb-col-num';
      tdWl.textContent = wins + '–' + losses;
      tr.appendChild(tdRank);
      tr.appendChild(tdName);
      tr.appendChild(tdElo);
      tr.appendChild(tdWl);
      lbBody.appendChild(tr);
    };

    /* skeleton handoff: fade the whole group out, swap, fade back in as a group */
    var lbSwap = function (fill) {
      lbBody.classList.add('is-hidden');
      window.setTimeout(function () {
        lbBody.textContent = '';
        fill();
        lbBody.classList.remove('is-hidden');
      }, 320);
    };

    lbSetState(true, false, false);
    var lbUrl = SUPABASE_URL + '/rest/v1/profiles?select=username,elo,wins,losses&order=elo.desc&limit=' + LB_LIMIT;
    fetch(lbUrl, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': 'Bearer ' + SUPABASE_ANON_KEY,
        'Accept': 'application/json'
      }
    })
      .then(function (resp) {
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return resp.json();
      })
      .then(function (rows) {
        lbSwap(function () {
          if (!Array.isArray(rows) || rows.length === 0) {
            lbSetState(false, true, false);
            return;
          }
          rows.forEach(function (r, i) {
            lbAddRow(i + 1, String(r.username ?? '?'), String(r.elo ?? 0), String(r.wins ?? 0), String(r.losses ?? 0));
          });
          lbSetState(false, false, false);
        });
      })
      .catch(function () {
        lbSwap(function () { lbSetState(false, false, true); });
      });
  }

  /* ================= one-page router: clean paths <-> sections ================= */

  /* Every section with data-route is a "page": /about, /games, ... are served
     index.html by Cloudflare Pages (_redirects 200 rewrites). Nav clicks
     smooth-scroll + pushState; scrolling by hand replaceState's (debounced);
     back/forward and deep links scroll to the section for location.pathname. */
  var sections = Array.prototype.slice.call(document.querySelectorAll('main section[data-route]'));
  if (sections.length && window.history && history.pushState) {
    var header = document.getElementById('site-header') || document.querySelector('.site-header');
    var motionMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
    var byRoute = {};
    sections.forEach(function (sec) { byRoute[sec.getAttribute('data-route')] = sec; });

    var headerH = function () { return header ? header.getBoundingClientRect().height : 0; };
    var syncHeaderVar = function () { doc.style.setProperty('--header-h', Math.ceil(headerH()) + 'px'); };
    syncHeaderVar();
    window.addEventListener('resize', syncHeaderVar);

    /* "/about", "/about/", "/about.html", "/index.html" -> a route key */
    var normalize = function (path) {
      var p = (path || '/').replace(/\/index\.html$/, '/').replace(/\.html$/, '');
      if (p.length > 1) p = p.replace(/\/+$/, '');
      return p || '/';
    };

    var routeFromLocation = function () {
      var r = normalize(location.pathname);
      var h = location.hash.replace(/^#/, ''); /* /#about style anchors */
      var el = h && document.getElementById(h);
      if (r === '/' && el && el.hasAttribute('data-route')) return el.getAttribute('data-route');
      return byRoute[r] ? r : '/';
    };

    var sectionTop = function (route) {
      if (route === '/') return 0;
      var sec = byRoute[route];
      return Math.max(0, Math.round(sec.getBoundingClientRect().top + window.scrollY - headerH()));
    };

    var current = null;
    var setCurrent = function (route) {
      if (route === current) return;
      current = route;
      setActiveNav(route);
      var t = byRoute[route].getAttribute('data-title');
      if (t) document.title = t;
    };

    /* ---- programmatic scrolls lock the spy until they settle ---- */
    var lockRoute = null, lockTimer = null, lastY = -1;
    var unlock = function () {
      lockRoute = null;
      window.clearTimeout(lockTimer);
    };
    var settle = function () {
      /* poll until the scroll stops: scrollend is not everywhere yet */
      window.clearTimeout(lockTimer);
      lockTimer = window.setTimeout(function () {
        if (lockRoute === null) return;
        if (window.scrollY !== lastY) { lastY = window.scrollY; settle(); return; }
        /* late layout shifts (fonts, leaderboard rows) can move the target */
        var want = sectionTop(lockRoute);
        var maxY = document.documentElement.scrollHeight - window.innerHeight;
        if (Math.abs(window.scrollY - Math.min(want, maxY)) > 2) window.scrollTo(0, want);
        unlock();
      }, 140);
    };

    var scrollToRoute = function (route, smooth) {
      lockRoute = route;
      lastY = -1;
      setCurrent(route);
      window.scrollTo({ top: sectionTop(route), behavior: smooth && !motionMQ.matches ? 'smooth' : 'auto' });
      settle();
      /* move focus for keyboard + screen-reader users, without a second jump */
      var sec = byRoute[route];
      var focusEl = route === '/' ? sec.querySelector('h1') : sec.querySelector('.page-title');
      if (focusEl) {
        focusEl.setAttribute('tabindex', '-1');
        try { focusEl.focus({ preventScroll: true }); } catch (e) { /* old browsers */ }
      }
    };

    /* any user scroll gesture hands control back to the spy */
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (ev) {
      window.addEventListener(ev, function (e) {
        if (ev === 'keydown' && e.key === 'Tab') return;
        if (lockRoute !== null) unlock();
        anchorUntil = 0;
      }, { passive: true });
    });

    /* ---- scroll-spy: highlight on the next frame, URL after a pause ---- */
    var spyFrame = null, urlTimer = null;
    var routeInView = function () {
      var line = headerH() + window.innerHeight * 0.3;
      var docEl = document.documentElement;
      if (window.scrollY + window.innerHeight >= docEl.scrollHeight - 2) {
        return sections[sections.length - 1].getAttribute('data-route');
      }
      var hit = sections[0].getAttribute('data-route');
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].getBoundingClientRect().top <= line) hit = sections[i].getAttribute('data-route');
      }
      return hit;
    };
    var writeUrl = function () {
      if (current && normalize(location.pathname) !== current) {
        history.replaceState({ route: current }, '', current + location.search);
      }
    };
    window.addEventListener('scroll', function () {
      if (lockRoute !== null) { settle(); return; }
      if (spyFrame) return;
      spyFrame = requestAnimationFrame(function () {
        spyFrame = null;
        setCurrent(routeInView());
        window.clearTimeout(urlTimer);
        urlTimer = window.setTimeout(writeUrl, 250);
      });
    }, { passive: true });

    /* ---- clicks on links to a section path (nav, hero, in-text links) ---- */
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest('a[href]');
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      var url = new URL(a.getAttribute('href'), location.href);
      if (url.origin !== location.origin) return;
      var route = normalize(url.pathname);
      if (!byRoute[route] || url.hash) return;
      e.preventDefault();
      if (normalize(location.pathname) !== route) {
        history.pushState({ route: route }, '', route + url.search);
      }
      scrollToRoute(route, true);
    });

    /* canonicalise odd forms (/about/, /about.html, /#about) without a reload */
    var cleanUrl = function (route) {
      if (location.pathname !== route || location.hash) {
        history.replaceState({ route: route }, '', route + location.search);
      }
    };

    /* ---- back / forward (and same-page #section links) ---- */
    window.addEventListener('popstate', function () {
      /* a plain in-page anchor (the skip link's #main) is the browser's job */
      var h = location.hash.replace(/^#/, '');
      var el = h && document.getElementById(h);
      if (el && !el.hasAttribute('data-route')) return;
      var route = routeFromLocation();
      cleanUrl(route);
      scrollToRoute(route, true);
    });

    /* ---- deep link / refresh: open scrolled to the section ---- */
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    var initial = routeFromLocation();
    cleanUrl(initial);
    var anchorUntil = 0;
    if (initial !== '/') {
      scrollToRoute(initial, false);
      /* keep the section pinned while fonts, the PDF embed and leaderboard
         rows settle above it — until the user scrolls or 4 s pass */
      anchorUntil = Date.now() + 4000;
      var pin = function () {
        if (Date.now() > anchorUntil || current !== initial) return;
        var want = sectionTop(initial);
        if (Math.abs(window.scrollY - want) > 2) { lockRoute = initial; window.scrollTo(0, want); settle(); }
      };
      if (window.ResizeObserver) new ResizeObserver(pin).observe(document.querySelector('main'));
      window.addEventListener('load', pin);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(pin);
    } else {
      setCurrent('/');
    }
  }

  /* ================= photo lightbox (about section) ================= */

  var photoLink = document.getElementById('photo-link');
  var lightbox = document.getElementById('lightbox');
  if (photoLink && lightbox) {
    photoLink.addEventListener('click', function (e) {
      e.preventDefault();
      lightbox.hidden = false;
      document.body.style.overflow = 'hidden';
      var lbImg = lightbox.querySelector('img');
      if (lbImg) { lbImg.setAttribute('tabindex', '-1'); lbImg.focus(); }
    });
    function closeLightbox() {
      lightbox.hidden = true;
      document.body.style.overflow = '';
      photoLink.focus();
    }
    lightbox.addEventListener('click', closeLightbox);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !lightbox.hidden) closeLightbox();
    });
  }
})();
