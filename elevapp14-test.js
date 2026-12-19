/* =====================================================================
   Myntland nettbank 1–4 – NYTT DESIGN (TESTVERSJON)

   Små tillegg til utseendet. Lastes ETTER elevapp14.js og endrer ikke
   logikken der: ingen saldo, PIN, scan eller Firebase-skriving ligger her.

   Innhold:
     1. Menysøyla: gropen og den grønne bobla som glir til aktiv fane
     2. Topplinja: overskrift, hilsen og dato
     3. Vinduer: alle transaksjoner, logg ut
   ===================================================================== */
(function () {
  'use strict';

  var TABS = ['oversikt', 'sparing', 'merker', 'kort'];
  var NAMES = { oversikt: 'Nettbank', sparing: 'Sparing', merker: 'Mine merker', kort: 'Bankkort' };
  var FROM_ID = { 'tab-bank': 'oversikt', 'tab-savings': 'sparing', 'tab-merker': 'merker', 'tab-card': 'kort' };
  var W = 76, R = 24, HW = 54, DUR = 550;

  var wide = window.matchMedia('(min-width:860px) and (min-height:560px)');
  var calm = window.matchMedia('(prefers-reduced-motion:reduce)');

  var app, nav, svg, path, bubble, bubIcon, heading;
  var items = {}, centers = {};
  var cur = null, y = null, raf = 0, navH = 0, queued = false;

  function $(id) { return document.getElementById(id); }

  /* ── 1. Menysøyla ───────────────────────────────────────────────── */

  // Hvilken fane vises nå? Leses fra det elevapp14.js allerede har satt.
  function logicalTab() {
    var act = app.querySelector('.customer-tab-content.active');
    return FROM_ID[act ? act.id : 'tab-bank'] || 'oversikt';
  }

  function measure() {
    var nr = nav.getBoundingClientRect();
    navH = nr.height;
    TABS.forEach(function (t) {
      var r = items[t].getBoundingClientRect();
      centers[t] = r.top - nr.top + r.height / 2;
    });
    svg.setAttribute('width', W);
    svg.setAttribute('height', Math.round(navH));
  }

  function setIcon(t) {
    var s = items[t] && items[t].querySelector('svg');
    bubIcon.innerHTML = s ? s.outerHTML : '';
  }

  // Tegner søyla med gropen ved yy, flytter bobla og toner ned ikonene bak den.
  function draw(yy, iconOp) {
    var H = navH;
    var yc = Math.round(Math.min(H - R - HW, Math.max(R + HW, yy)) * 10) / 10;
    path.setAttribute('d',
      'M' + R + ',0 L' + (W - R) + ',0 A' + R + ',' + R + ' 0 0 1 ' + W + ',' + R +
      ' L' + W + ',' + (yc - HW) + ' C' + W + ',' + (yc - 28) + ' ' + (W - 36) + ',' + (yc - 34) + ' ' + (W - 36) + ',' + yc +
      ' C' + (W - 36) + ',' + (yc + 34) + ' ' + W + ',' + (yc + 28) + ' ' + W + ',' + (yc + HW) +
      ' L' + W + ',' + (H - R) + ' A' + R + ',' + R + ' 0 0 1 ' + (W - R) + ',' + H + ' L' + R + ',' + H +
      ' A' + R + ',' + R + ' 0 0 1 0,' + (H - R) + ' L0,' + R + ' A' + R + ',' + R + ' 0 0 1 ' + R + ',0 Z');
    bubble.style.transform = 'translate3d(0,' + (yc - 32).toFixed(1) + 'px,0)';
    bubIcon.style.opacity = iconOp == null ? '1' : iconOp.toFixed(2);
    TABS.forEach(function (t) {
      var o = Math.min(1, Math.max(0, (Math.abs(centers[t] - yc) - 8) / 28));
      items[t].style.opacity = o.toFixed(2);
      items[t].style.transform = 'translateX(' + ((1 - o) * -10).toFixed(1) + 'px)';
    });
  }

  function glideTo(t) {
    var from = y, to = centers[t], t0 = null, swapped = false;
    if (raf) cancelAnimationFrame(raf);
    if (calm.matches || from == null) { y = to; setIcon(t); draw(y, 1); return; }
    var step = function (now) {
      // Start regnes fra første bilde. I en ramme (demoen på forsiden) går ikke
      // performance.now() og bildeklokka likt, og da rykket bobla bakover før den gled.
      if (t0 === null) t0 = now;
      var p = Math.min(1, Math.max(0, (now - t0) / DUR));
      var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;   // jevn, uten sprett
      if (!swapped && p >= 0.5) { setIcon(t); swapped = true; }
      y = from + (to - from) * e;
      draw(y, p < 0.5 ? Math.max(0, 1 - p * 3) : Math.min(1, (p - 0.5) * 3));
      raf = p < 1 ? requestAnimationFrame(step) : 0;
    };
    raf = requestAnimationFrame(step);
  }

  function clearRail() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    y = null;
    TABS.forEach(function (t) { items[t].style.opacity = ''; items[t].style.transform = ''; });
  }

  function sync() {
    queued = false;
    if (!app.classList.contains('active')) { clearRail(); cur = null; return; }
    var t = logicalTab(), changed = t !== cur;
    if (changed) {
      TABS.forEach(function (k) {
        var on = k === t;
        items[k].classList.toggle('nb-cur', on);
        if (on) items[k].setAttribute('aria-current', 'page'); else items[k].removeAttribute('aria-current');
      });
      heading.textContent = NAMES[t];
      refreshExtras();
      // Grafen måler bredden sin når den tegnes – tegn den på nytt når fanen er synlig.
      if (t === 'sparing' && typeof drawSavingsChart === 'function') {
        try { drawSavingsChart(); } catch (e) { console.warn('[nytt design] graf', e); }
      }
    }
    if (!wide.matches) { clearRail(); cur = t; return; }
    if (y == null) {                       // første gang, eller etter at søyla har vært skjult
      measure(); y = centers[t]; setIcon(t); draw(y, 1);
    } else if (changed) {
      glideTo(t);
    }
    cur = t;
  }
  function queueSync() { if (!queued) { queued = true; requestAnimationFrame(sync); } }

  function relayout() {
    if (!app || !app.classList.contains('active')) return;
    if (!wide.matches) { clearRail(); return; }
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    measure();
    y = centers[cur || logicalTab()];
    setIcon(cur || logicalTab());
    draw(y, 1);
  }

  /* ── 2. Topplinje ───────────────────────────────────────────────── */

  function refreshExtras() {
    var s = window._currentStudent;
    var sub = $('nb-subline');
    if (!s || !sub) return;
    var first = String(s.firstname || '').trim();
    var dato = new Date().toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' });
    sub.textContent = 'Hei, ' + first + ' · ' + dato + (s.class ? ' · ' + s.class : '');
  }

  /* ── 3. Vinduer ─────────────────────────────────────────────────── */

  window.nbOpen = function (id) { var m = $(id); if (m) m.classList.add('open'); };
  window.nbClose = function (id) { var m = $(id); if (m) m.classList.remove('open'); };

  window.nbOpenAllTx = function () {
    var src = $('transaction-list'), dst = $('nb-tx-list');
    if (src && dst) dst.innerHTML = src.innerHTML;
    window.nbOpen('nb-tx-modal');
  };

  window.nbOpenLogout = function () { window.nbOpen('nb-logout-modal'); };
  window.nbLogout = function () {
    ['nb-logout-modal', 'nb-tx-modal'].forEach(window.nbClose);
    if (typeof goToSplash === 'function') goToSplash();
  };

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var open = document.querySelectorAll('.nb-modal.open');
    if (open.length) open[open.length - 1].classList.remove('open');
  });

  /* ── Koble på ───────────────────────────────────────────────────── */

  function init() {
    app = $('screen-customer');
    nav = app && app.querySelector('.bottom-nav');
    svg = $('nb-rail-bg'); path = $('nb-rail-path');
    bubble = $('nb-bubble'); bubIcon = $('nb-bubble-icon'); heading = $('nb-heading');
    if (!app || !nav || !svg || !path || !bubble || !bubIcon || !heading) return;
    TABS.forEach(function (t) { items[t] = nav.querySelector('[data-nb="' + t + '"]'); });
    if (TABS.some(function (t) { return !items[t]; })) return;

    // Følg med på fanebytter som elevapp14.js gjør (class="active" flyttes).
    new MutationObserver(queueSync).observe(app, { attributes: true, attributeFilter: ['class'], subtree: true });
    window.addEventListener('resize', relayout);
    window.addEventListener('orientationchange', function () { setTimeout(relayout, 250); });
    if (wide.addEventListener) wide.addEventListener('change', function () { cur = null; y = null; queueSync(); });

    queueSync();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
