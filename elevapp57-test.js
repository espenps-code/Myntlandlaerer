/* =====================================================================
   Myntland nettbank 5–7 – NYTT DESIGN (TESTVERSJON)

   Små tillegg til utseendet. Lastes ETTER elevapp57.js og endrer ikke
   logikken der: ingen saldo, PIN, scan eller Firebase-skriving ligger her.

   Innhold:
     1. Menysøyla: gropen og den grønne bobla som glir til aktiv fane
     2. Topplinja: overskrift, hilsen, dato, forbokstav
     3. Småting på kortene: rentesats, uttak brukt, fondskurve
     4. Vinduer: butikk, alle transaksjoner, logg ut
     5. Farger i fondsgrafen
   ===================================================================== */
(function () {
  'use strict';

  var TABS = ['oversikt', 'sparing', 'fond', 'laan', 'jobber', 'budsjett', 'merker', 'kort'];
  var NAMES = { oversikt: 'Nettbank', sparing: 'Sparing', fond: 'Fond', laan: 'Lån', jobber: 'Jobber', budsjett: 'Budsjett', merker: 'Mine merker', kort: 'Bankkort' };
  var W = 76, R = 24, HW = 54, DUR = 550;

  var wide = window.matchMedia('(min-width:860px) and (min-height:560px)');
  var calm = window.matchMedia('(prefers-reduced-motion:reduce)');

  var app, nav, svg, path, bubble, bubIcon, heading;
  var items = {}, centers = {};
  var cur = null, y = null, raf = 0, navH = 0, queued = false;

  function $(id) { return document.getElementById(id); }

  /* ── 1. Menysøyla ───────────────────────────────────────────────── */

  // Hvilken fane vises nå? Leses fra det elevapp57.js allerede har satt.
  function logicalTab() {
    var act = app.querySelector('.tab-content.active');
    var id = act ? act.id : 'tab-bank';
    if (id === 'tab-spare') {
      var fond = $('spare-seg-fond');
      return fond && fond.classList.contains('active') ? 'fond' : 'sparing';
    }
    return { 'tab-bank': 'oversikt', 'tab-laan': 'laan', 'tab-oppdrag': 'jobber', 'tab-budsjett': 'budsjett', 'tab-merker': 'merker', 'tab-kort': 'kort' }[id] || 'oversikt';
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

  /* ── 2 + 3. Topplinje og småting på kortene ─────────────────────── */

  function refreshExtras() {
    var s = window._currentStudent;
    if (!s) return;
    var first = String(s.firstname || '').trim();
    var av = $('nb-avatar');
    if (av) av.textContent = (first.charAt(0) || 'M').toUpperCase();

    var sub = $('nb-subline');
    if (sub) {
      var dato = new Date().toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' });
      sub.textContent = 'Hei, ' + first + ' · ' + dato + (s.class ? ' · ' + s.class : '');
    }

    var rate = typeof getSavingsRate === 'function' ? Math.round(getSavingsRate() * 100) : null;
    var ss = $('spare-sub');
    if (ss && rate != null) ss.textContent = '+' + rate + ' % rente hver mandag';

    var ut = $('nb-uttak');
    if (ut) {
      var max = typeof getMaxW === 'function' ? getMaxW() : 2;
      var used = Math.min(max, s.withdrawalsThisWeek || 0);
      var html = '<span class="nb-lbl">Uttak denne uka</span>';
      for (var i = 0; i < max && i < 6; i++) html += '<i' + (i < used ? ' class="on"' : '') + '></i>';
      html += '<span class="nb-lbl">' + used + ' av ' + max + ' brukt</span>';
      ut.innerHTML = html;
    }

    var sb = $('nb-shop-bal');
    if (sb) sb.textContent = s.balance || 0;

    drawSpark();
  }

  // Liten kurve på fondskortet: høyrisikofondet siste 14 dager.
  function drawSpark() {
    var pl = $('nb-spark-line');
    if (!pl) return;
    var hist = window._fundHistory || {};
    var days = Object.keys(hist).sort().slice(-14);
    var arr = days.map(function (d) { return +(hist[d] && hist[d].high) || 100; });
    if (arr.length < 2) { pl.setAttribute('points', ''); return; }
    var mn = Math.min.apply(null, arr), mx = Math.max.apply(null, arr), span = (mx - mn) || 1;
    pl.setAttribute('points', arr.map(function (v, i) {
      return (i * 260 / (arr.length - 1)).toFixed(1) + ',' + (66 - (v - mn) / span * 60).toFixed(1);
    }).join(' '));
  }

  /* ── 4. Vinduer ─────────────────────────────────────────────────── */

  window.nbOpen = function (id) { var m = $(id); if (m) m.classList.add('open'); };
  window.nbClose = function (id) { var m = $(id); if (m) m.classList.remove('open'); };

  window.nbOpenShop = function () {
    if (!window._currentStudent) return;
    refreshExtras();
    var inp = $('nb-shop-search');
    if (inp) inp.value = '';
    if (typeof filterShop57Public === 'function') filterShop57Public('');   // tegner også lista
    else if (typeof renderShopPublic === 'function') renderShopPublic();
    window.nbOpen('nb-shop-modal');
  };

  window.nbOpenAllTx = function () {
    var src = $('transaction-list'), dst = $('nb-tx-list');
    if (src && dst) dst.innerHTML = src.innerHTML;
    window.nbOpen('nb-tx-modal');
  };

  window.nbOpenLogout = function () { window.nbOpen('nb-logout-modal'); };
  window.nbLogout = function () {
    ['nb-logout-modal', 'nb-shop-modal', 'nb-tx-modal'].forEach(window.nbClose);
    if (typeof goToSplash === 'function') goToSplash();
  };

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var open = document.querySelectorAll('.nb-modal.open');
    if (open.length) open[open.length - 1].classList.remove('open');
  });

  /* ── Koble på ───────────────────────────────────────────────────── */

  function wrap(name, after) {
    var orig = window[name];
    if (typeof orig !== 'function') return;
    window[name] = function () {
      var r = orig.apply(this, arguments);
      try { after(); } catch (e) { console.warn('[nytt design] ' + name, e); }
      return r;
    };
  }

  function init() {
    app = $('screen-app');
    nav = app && app.querySelector('.bottom-nav');
    svg = $('nb-rail-bg'); path = $('nb-rail-path');
    bubble = $('nb-bubble'); bubIcon = $('nb-bubble-icon'); heading = $('nb-heading');
    if (!app || !nav || !svg || !path || !bubble || !bubIcon || !heading) return;
    TABS.forEach(function (t) { items[t] = nav.querySelector('[data-nb="' + t + '"]'); });
    if (TABS.some(function (t) { return !items[t]; })) return;

    // Følg med på fanebytter som elevapp57.js gjør (class="active" flyttes).
    new MutationObserver(queueSync).observe(app, { attributes: true, attributeFilter: ['class'], subtree: true });
    window.addEventListener('resize', relayout);
    window.addEventListener('orientationchange', function () { setTimeout(relayout, 250); });
    if (wide.addEventListener) wide.addEventListener('change', function () { cur = null; y = null; queueSync(); });

    wrap('refreshAllDisplays', refreshExtras);

    /* ── 5. Farger i fondsgrafen ── */
    if (window.Chart && window.Chart.defaults) {
      window.Chart.defaults.color = 'rgba(255,255,255,.78)';
      window.Chart.defaults.borderColor = 'rgba(255,255,255,.12)';
    }
    wrap('renderFondChart', function () {
      /* global _fondChart */
      if (typeof _fondChart === 'undefined' || !_fondChart) return;
      var ds = _fondChart.data.datasets;
      if (ds[0]) { ds[0].borderColor = '#8ff0c6'; ds[0].backgroundColor = 'rgba(143,240,198,.14)'; ds[0].pointBackgroundColor = '#8ff0c6'; }
      if (ds[1]) { ds[1].borderColor = '#ffbfa8'; ds[1].backgroundColor = 'rgba(255,191,168,.14)'; ds[1].pointBackgroundColor = '#ffbfa8'; }
      _fondChart.update('none');
    });

    queueSync();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
