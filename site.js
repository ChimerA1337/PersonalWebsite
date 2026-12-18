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

  /* expose for the leaderboard page's inline script */
  window.TS = { toast: toast, odometer: odometer };

  /* ================= tap pill glide (nav) ================= */

  var navLinks = document.getElementById('nav-links');
  if (navLinks) {
    var pill = document.createElement('span');
    pill.className = 'nav-pill';
    pill.setAttribute('aria-hidden', 'true');
    navLinks.insertBefore(pill, navLinks.firstChild);
    navLinks.classList.add('has-pill');

    function movePill(link) {
      /* rect-based: offsetLeft would be measured against the <li>, not the nav */
      var pr = navLinks.getBoundingClientRect();
      var r = link.getBoundingClientRect();
      pill.style.left = (r.left - pr.left) + 'px';
      pill.style.top = (r.top - pr.top) + 'px';
      pill.style.width = r.width + 'px';
      pill.style.height = r.height + 'px';
    }

    function refreshPill() {
      var a = navLinks.querySelector('a.active');
      if (a) movePill(a);
    }

    refreshPill();
    window.addEventListener('resize', refreshPill);
    window.addEventListener('load', refreshPill);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refreshPill);
    navLinks.addEventListener('click', function (e) {
      var a = e.target.closest('a');
      if (a) movePill(a); /* the pill glides to the tapped link */
    });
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
    var magSel = '.btn, .nav-links a, .theme-toggle, .nav-menu-btn, .heart-btn, .search-toggle, .carousel-nav button, .social-row a';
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
      liked = localStorage.getItem('tetorisu-liked') === '1';
      likes = parseInt(localStorage.getItem('tetorisu-likes') || '0', 10) || 0;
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
        localStorage.setItem('tetorisu-liked', liked ? '1' : '0');
        localStorage.setItem('tetorisu-likes', String(likes));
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

    /* wrap card content so swipe-actions can slide it; add reveal layer */
    cards.forEach(function (card) {
      var inner = document.createElement('div');
      inner.className = 'game-card-inner';
      while (card.firstChild) inner.appendChild(card.firstChild);
      card.appendChild(inner);
      var action = card.querySelector('.game-card-actions a');
      if (action && 'ontouchstart' in window) {
        var layer = document.createElement('div');
        layer.className = 'swipe-reveal';
        var a = document.createElement('a');
        a.href = action.getAttribute('href');
        if (action.target) { a.target = action.target; a.rel = 'noopener'; }
        a.textContent = 'open ↗';
        a.setAttribute('aria-label', 'open ' + action.textContent.trim());
        layer.appendChild(a);
        card.appendChild(layer);
      }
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

    /* ---------- swipe actions on cards (grid mode, touch) ---------- */

    cards.forEach(function (card) {
      if (!card.querySelector('.swipe-reveal')) return;
      var sx = null;
      card.addEventListener('touchstart', function (e) {
        if (grid.classList.contains('carousel-on') && !grid.classList.contains('filtering')) return;
        sx = e.changedTouches[0].clientX;
      }, { passive: true });
      card.addEventListener('touchmove', function (e) {
        if (sx === null) return;
        var dx = Math.min(0, e.changedTouches[0].clientX - sx);
        if (dx < -8) card.classList.add('swiped');
        else card.classList.remove('swiped');
      }, { passive: true });
      card.addEventListener('touchend', function () {
        if (sx !== null) card.classList.remove('swiped');
        sx = null;
      }, { passive: true });
    });
    document.addEventListener('touchstart', function (e) {
      document.querySelectorAll('.game-card.swiped').forEach(function (card) {
        if (!card.contains(e.target)) card.classList.remove('swiped');
      });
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

  /* ================= particle portrait (about photo) ================= */

  var photoWrap = document.getElementById('about-photo');
  var canvas = document.getElementById('particle-canvas');
  if (photoWrap && canvas) {
    var img = photoWrap.querySelector('img');

    /* drag lift */
    if (finePointer && !reduced && img) {
      var dragging = false, sx = 0, sy = 0, cx = 0, cy = 0;
      photoWrap.addEventListener('pointerdown', function (e) {
        dragging = true;
        sx = e.clientX - cx;
        sy = e.clientY - cy;
        photoWrap.classList.add('lifted');
        try { photoWrap.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
      });
      photoWrap.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        cx = e.clientX - sx;
        cy = e.clientY - sy;
        var rot = Math.max(-8, Math.min(8, cx * 0.05));
        photoWrap.style.transform =
          'translate(' + cx + 'px,' + cy + 'px) rotate(' + rot + 'deg) scale(1.06)';
      });
      function endDrag() {
        if (!dragging) return;
        dragging = false;
        photoWrap.classList.remove('lifted');
        photoWrap.style.transform = '';
        cx = 0; cy = 0;
      }
      photoWrap.addEventListener('pointerup', endDrag);
      photoWrap.addEventListener('pointercancel', endDrag);
    }

    /* particles */
    if (img && !reduced && window.HTMLCanvasElement) {
      var image = new Image();
      image.onload = function () {
        var size = 160;
        var dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = size * dpr;
        canvas.height = size * dpr;
        var off = document.createElement('canvas');
        off.width = size;
        off.height = size;
        var octx = off.getContext('2d');
        var scale = Math.max(size / image.width, size / image.height);
        octx.drawImage(image,
          (size - image.width * scale) / 2, (size - image.height * scale) / 2,
          image.width * scale, image.height * scale);
        var data;
        try { data = octx.getImageData(0, 0, size, size).data; }
        catch (err) { return; } /* tainted canvas: keep the plain photo */
        var particles = [];
        var gap = 3;
        for (var y = 0; y < size; y += gap) {
          for (var x = 0; x < size; x += gap) {
            var idx = (y * size + x) * 4;
            if (data[idx + 3] / 255 > 0.15) {
              particles.push({
                hx: x, hy: y, x: x, y: y, vx: 0, vy: 0,
                r: Math.max(0.9, (data[idx] + data[idx + 1] + data[idx + 2]) / 3 / 255 * 2.4 + 0.6),
                c: 'rgb(' + data[idx] + ',' + data[idx + 1] + ',' + data[idx + 2] + ')'
              });
            }
          }
        }
        img.classList.add('photo-fallback-hidden');
        canvas.hidden = false;
        var ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        var mouse = { x: -9999, y: -9999 };
        var running = true, rafId = null;
        function loop() {
          rafId = null;
          if (!running) return;
          ctx.clearRect(0, 0, size, size);
          for (var i = 0; i < particles.length; i++) {
            var p = particles[i];
            var dx = p.x - mouse.x, dy = p.y - mouse.y;
            var d2 = dx * dx + dy * dy;
            if (d2 < 3600) {
              var d = Math.sqrt(d2) || 1;
              var f = (60 - d) / 60 * 2.4;
              p.vx += (dx / d) * f;
              p.vy += (dy / d) * f;
            }
            p.vx += (p.hx - p.x) * 0.08;
            p.vy += (p.hy - p.y) * 0.08;
            p.vx *= 0.86;
            p.vy *= 0.86;
            p.x += p.vx;
            p.y += p.vy;
            ctx.fillStyle = p.c;
            ctx.fillRect(p.x, p.y, p.r, p.r);
          }
          rafId = requestAnimationFrame(loop);
        }
        function kick() { if (rafId === null && running) rafId = requestAnimationFrame(loop); }
        if ('IntersectionObserver' in window) {
          new IntersectionObserver(function (entries) {
            running = entries[0].isIntersecting;
            if (running) kick();
          }, { threshold: 0.05 }).observe(canvas);
        }
        canvas.addEventListener('mousemove', function (e) {
          var r = canvas.getBoundingClientRect();
          mouse.x = e.clientX - r.left;
          mouse.y = e.clientY - r.top;
        });
        canvas.addEventListener('mouseleave', function () { mouse.x = -9999; mouse.y = -9999; });
        kick();
      };
      image.src = img.getAttribute('src');
    }
  }
})();
