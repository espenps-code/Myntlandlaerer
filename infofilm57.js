/* ════════════════════════════════════════════════════════════════════════
   Myntland – INFOFILMER i nettbanken 5.–7. trinn (bare nytt design)
   ────────────────────────────────────────────────────────────────────────
   Tre korte, animerte forklaringer: brukskonto, sparekonto og fond.
   Hver film er en rekke scener med tegnet animasjon (CSS), tekst på
   skjermen og opplest stemme (lyd/infofilm57/<film>-<nr>.mp3).

   Fila er selvstendig: den legger selv inn «Se infofilm»-knappene og
   vinduet. Mangler fila på serveren, forsvinner bare knappene.
   Ingen saldo, PIN eller Firebase-skriving ligger her.

   Endre manus: teksten står i FILMS under (t = teksten på skjermen).
   Lydklippene må leses inn på nytt når teksten endres – se
   infofilm57-manus.json og lag-infofilmlyd.js.
   ════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var IK = 'nettbankikoner/ikon-', LYD = 'lyd/infofilm57/';
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
  var PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>';
  var REPLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 107-7H8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M11 1.5L7 5l4 3.5z" fill="currentColor"/></svg>';

  function $(id) { return document.getElementById(id); }

  /* ── Byggeklosser til scenene. x og y er prosent av scenen, s er størrelse
        i hundredeler av scenebredden, d er forsinkelse i sekunder. ── */
  function pos(x, y, d) { return 'left:' + x + '%;top:' + y + '%;--d:' + (d || 0) + 's'; }
  function ico(n, x, y, s, d) {
    return '<img class="if-el if-pop" src="' + IK + n + '.webp" alt="" style="' + pos(x, y, d) + ';--s:' + s + '">';
  }
  function tag(t, x, y, d, cls) {
    return '<div class="if-el if-tag if-pop ' + (cls || '') + '" style="' + pos(x, y, d) + '">' + t + '</div>';
  }
  function mid(t, x, y, d, cls) {
    return '<div class="if-el if-big if-mid if-pop ' + (cls || '') + '" style="' + pos(x, y, d) + '">' + t + '</div>';
  }
  function big(t, x, y, d, cls) {
    return '<div class="if-el if-big if-pop ' + (cls || '') + '" style="' + pos(x, y, d) + '">' + t + '</div>';
  }
  // Mynt som flyr TIL (x,y) fra et punkt (fx,fy) unna, om og om igjen.
  function coin(x, y, fx, fy, d) {
    return '<img class="if-el if-coin" src="mynt.webp" alt="" style="' + pos(x, y, d) + ';--fx:' + fx + ';--fy:' + fy + '">';
  }
  // Kurve som tegnes fra venstre mot høyre. ys er y-verdier i prosent av scenehøyden.
  function line(ys, color, d) {
    var n = ys.length, pts = ys.map(function (y, i) {
      return (8 + i * 84 / (n - 1)).toFixed(1) + ',' + (y * 0.5625).toFixed(1);
    }).join(' ');
    return '<svg class="if-svg" viewBox="0 0 100 56.25" preserveAspectRatio="none" aria-hidden="true">' +
      '<polyline class="if-line" pathLength="1" points="' + pts + '" stroke="' + color + '" style="--d:' + (d || 0) + 's"/></svg>';
  }

  /* ── Filmene ──────────────────────────────────────────────────────── */
  var FILMS = {
    bruk: {
      title: 'Slik bruker du brukskontoen',
      scenes: [
        { t: 'Brukskontoen er lommeboka di i Myntland. Det er her myntene dine kommer inn.',
          v: function () {
            return tag('Brukskonto', 50, 13, 0, 'gold') + ico('lommebok', 50, 60, 28, 0.1) +
              coin(50, 54, -26, -30, 0.6) + coin(50, 54, -15, -34, 1.0) + coin(50, 54, 15, -34, 1.4) + coin(50, 54, 26, -30, 1.8);
          } },
        { t: 'Lønn, belønninger og premier havner her. Bankkortet ditt er koblet til denne kontoen.',
          v: function () {
            return ico('jobb', 12, 22, 12, 0.1) + tag('Lønn', 27, 22, 0.2) +
              ico('gave', 12, 50, 12, 0.5) + tag('Belønning', 30, 50, 0.6) +
              ico('pokal', 12, 78, 12, 0.9) + tag('Premie', 28, 78, 1.0) +
              ico('lommebok', 58, 46, 20, 0.2) +
              coin(55, 46, -14, -13, 0.8) + coin(55, 46, -14, 0, 1.3) + coin(55, 46, -14, 14, 1.8) +
              '<div class="if-link if-fade" style="left:68%;top:46%;width:8%;--d:2.4s"></div>' +
              ico('bankkort', 86, 46, 17, 2.4) + tag('Bankkortet', 86, 80, 2.6, 'gold');
          } },
        { t: 'Når du handler i butikken eller betaler faste utgifter, går myntene ut herfra.',
          v: function () {
            return ico('lommebok', 17, 50, 20, 0.1) +
              ico('butikk', 62, 25, 15, 0.5) + tag('Butikken', 84, 25, 0.6) +
              ico('pult', 52, 68, 11, 1.4) + ico('strom', 66, 68, 11, 1.6) + ico('ipad', 80, 68, 11, 1.8) +
              tag('Faste utgifter', 66, 91, 2.0) +
              coin(58, 28, -36, 12, 0.9) + coin(58, 28, -36, 12, 1.7) +
              coin(60, 66, -38, -9, 2.2) + coin(60, 66, -38, -9, 3.0);
          } },
        { t: 'Men brukskontoen gir ingen rente. Mynter som bare ligger her, vokser ikke.',
          v: function () {
            return ico('lommebok', 32, 56, 24, 0.1) + '<div class="if-el if-zzz" style="' + pos(45, 22, 0.8) + '">z z z</div>' +
              big('0 %', 70, 44, 0.7, 'peach') + tag('rente', 70, 68, 1.0);
          } },
        { t: 'Lurt triks: La det ligge nok til det du skal betale denne uka. Flytt resten til sparing.',
          v: function () {
            return tag('Lurt triks', 50, 11, 0, 'gold') +
              ico('lommebok', 20, 48, 19, 0.2) + tag('Nok til denne uka', 22, 86, 0.5) +
              '<div class="if-el if-arrow if-pop" style="' + pos(50, 48, 1.0) + '">&#8594;</div>' +
              ico('spare', 80, 48, 19, 1.2) + tag('Resten til sparing', 78, 86, 1.5, 'mint') +
              coin(76, 48, -50, 0, 1.8) + coin(76, 48, -50, 0, 2.5) + coin(76, 48, -50, 0, 3.2);
          } },
        { t: 'I virkeligheten har voksne også en brukskonto. Der kommer lønna inn, og derfra betaler de regninger og handler med kort og mobil.',
          v: function () {
            return tag('I virkeligheten', 50, 11, 0, 'gold') + ico('bank', 20, 56, 20, 0.2) +
              mid('Lønna kommer inn', 64, 36, 0.9, 'mint') + mid('Regninger betales', 64, 56, 2.2) + mid('Kort og mobil', 64, 76, 3.4);
          } }
      ]
    },

    spare: {
      title: 'Slik bruker du sparekontoen',
      scenes: [
        { t: 'Sparekontoen er for mynter du ikke trenger med en gang. Her vokser de av seg selv.',
          v: function () {
            return tag('Sparekonto', 50, 13, 0, 'gold') + ico('spare', 40, 58, 27, 0.1) + ico('rente', 68, 54, 17, 0.9);
          } },
        { t: 'Banken gir deg rente. Det betyr at du får ekstra mynter, bare fordi pengene står der.',
          v: function (c) {
            var r = Math.round(100 * c.rate);
            return ico('rente', 20, 50, 18, 0.1) + big('100 mynter', 62, 30, 0.4) +
              big('+ ' + r + ' i rente', 62, 54, 1.4, 'mint') + tag('hver uke', 62, 78, 2.2, 'gold');
          } },
        { t: 'Renta regnes ut hver dag og betales ut hver mandag. Jo lenger myntene står, jo mer får du.',
          v: function () {
            var dager = ['Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn', 'Man'], h = tag('Litt rente hver dag', 50, 12, 0);
            dager.forEach(function (d, i) {
              var x = 11 + i * 13, dl = 0.5 + i * 0.5;
              h += '<img class="if-el if-pop" src="mynt.webp" alt="" style="' + pos(x, 36, dl) + ';--s:6">' +
                '<div class="if-el if-day if-pop' + (i === 6 ? ' pay' : '') + '" style="' + pos(x, 58, dl) + '">' + d + '</div>';
            });
            return h + tag('Utbetaling mandag', 74, 84, 4.2, 'gold');
          } },
        { t: 'Du kan bare ta ut noen få ganger i uka. Tenk deg derfor om før du flytter mynter tilbake.',
          v: function (c) {
            var n = Math.max(1, Math.min(6, c.maxW)), h = tag('Maks ' + c.maxW + ' uttak i uka', 50, 13, 0, 'gold');
            for (var i = 0; i < n; i++) {
              h += '<div class="if-el if-dot" style="' + pos(40 - (n - 1) * 6 + i * 12, 48, 0.6 + i * 0.7) + '"></div>';
            }
            return h + ico('sperre', 40 + (n - 1) * 6 + 22, 48, 15, 0.9 + n * 0.7) + tag('Tenk deg om først', 50, 86, 1.4 + n * 0.7);
          } },
        { t: 'Lurt triks: Sett inn tidlig i uka, og la myntene stå. Da får du rente på renta også.',
          v: function (c) {
            // 1000 mynter, rundet ned hver mandag slik banken i Myntland gjør. Med 100 mynter
            // spiser avrundingen opp hele effekten (+5, +5, +5); med 1000 vokser renta uke for uke.
            var START = 1000, v = [START], r = [0], i, h = tag('Rente på renta', 50, 10, 0, 'gold');
            for (i = 1; i < 4; i++) { r.push(Math.floor(v[i - 1] * c.rate)); v.push(v[i - 1] + r[i]); }
            var span = (v[3] - START) || 1;
            for (i = 0; i < 4; i++) {
              var x = 23 + i * 18, hh = 22 + (v[i] - START) / span * 28, dl = 0.4 + i * 0.6;
              h += '<div class="if-bar" style="left:' + (x - 5.5) + '%;bottom:24%;width:11%;height:' + hh.toFixed(1) + '%;--d:' + dl + 's"></div>' +
                tag(String(v[i]), x, 76 - hh - 7, dl + 0.3, 'mint') +
                '<div class="if-el if-week" style="' + pos(x, 87, 0) + '">' + (i ? 'Uke ' + i + '<br><b>+' + r[i] + ' i rente</b>' : 'Start') + '</div>';
            }
            return h;
          } },
        { t: 'I en ekte bank får du også rente, men mye mindre. Der er det noen få prosent i året, ikke i uka. Derfor lønner det seg å spare lenge.',
          v: function (c) {
            return tag('I virkeligheten', 50, 11, 0, 'gold') + ico('bank', 13, 56, 15, 0.2) +
              mid('Myntland: ' + Math.round(100 * c.rate) + ' % i uka', 61, 40, 0.8, 'mint') +
              mid('Ekte bank: noen få prosent i året', 61, 62, 2.4, 'peach') + tag('Spar lenge', 61, 85, 5.0);
          } }
      ]
    },

    fond: {
      title: 'Slik bruker du fond',
      scenes: [
        { t: 'Et fond eier små biter av mange bedrifter. Når du setter inn mynter, kjøper du andeler i fondet.',
          v: function () {
            return tag('Andeler i mange bedrifter', 50, 11, 0, 'gold') + ico('fond-opp', 50, 56, 22, 0.1) +
              ico('butikk', 17, 34, 11, 0.6) + ico('restaurant', 83, 34, 11, 0.9) +
              ico('bank', 17, 78, 11, 1.2) + ico('skole', 83, 78, 11, 1.5);
          } },
        { t: 'Verdien på andelene endrer seg hver natt. Noen dager går den opp, andre dager går den ned.',
          v: function () {
            return tag('Ny kurs hver natt', 50, 11, 0, 'gold') +
              line([60, 50, 57, 42, 50, 36, 46, 32, 41, 27], '#8ff0c6', 0.3) +
              tag('&#9650; opp', 32, 86, 1.6, 'mint') + tag('&#9660; ned', 68, 86, 2.4, 'peach');
          } },
        { t: 'Myntland har to fond. Lav risiko svinger lite. Høy risiko svinger mye, og kan både stige og falle mer.',
          v: function () {
            return line([58, 56, 57, 54, 55, 52, 53, 50, 51, 48], '#8ff0c6', 0.3) +
              line([64, 46, 62, 34, 56, 26, 58, 22, 44, 16], '#ffbfa8', 2.2) +
              ico('skilpadde', 12, 86, 9, 0.4) + tag('Lav risiko', 30, 86, 0.6, 'mint') +
              ico('rakett', 58, 86, 9, 2.3) + tag('Høy risiko', 77, 86, 2.5, 'peach');
          } },
        { t: 'Et fond kan gi deg mer enn sparekontoen, men du kan også tape mynter. Ingen vet det på forhånd.',
          v: function () {
            return ico('fond-opp', 21, 46, 20, 0.2) + tag('Kan gi mer', 21, 86, 0.5, 'mint') +
              ico('fond-ned', 79, 46, 20, 1.6) + tag('Kan tape', 79, 86, 1.9, 'peach') +
              big('?', 50, 46, 3.0, 'gold');
          } },
        { t: 'Selger du andeler med gevinst, betaler du litt skatt av det du har tjent.',
          v: function (c) {
            var p = Math.round(100 * c.tax), s = Math.round(50 * c.tax);
            return ico('skatt', 22, 52, 22, 0.1) + big('Gevinst: 50', 64, 28, 0.5, 'mint') +
              big('Skatt: ' + s, 64, 52, 1.5, 'peach') + tag(p + ' % skatt av gevinsten', 64, 78, 2.3, 'gold');
          } },
        { t: 'Lurt triks: Sett bare inn mynter du kan vente med. Vær tålmodig når kurven går ned, og spre myntene på flere kontoer.',
          v: function () {
            return tag('Lurt triks: spre myntene', 50, 11, 0, 'gold') +
              ico('lommebok', 20, 56, 17, 0.2) + ico('spare', 50, 56, 17, 0.5) + ico('fond-opp', 80, 56, 17, 0.8) +
              coin(20, 50, 0, -13, 1.2) + coin(50, 50, 0, -13, 1.7) + coin(80, 50, 0, -13, 2.2) +
              tag('Vær tålmodig', 50, 90, 3.0, 'mint');
          } },
        { t: 'Ekte fond virker omtrent på samme måte, men mye saktere. Derfor sparer voksne ofte i fond i mange år, for eksempel til bolig eller pensjon.',
          v: function () {
            return tag('I virkeligheten', 50, 11, 0, 'gold') +
              line([70, 66, 68, 60, 62, 54, 57, 47, 50, 40, 43, 32], '#8ff0c6', 0.4) +
              tag('Mange år', 26, 88, 2.8) + tag('Bolig', 58, 88, 5.2, 'mint') + tag('Pensjon', 80, 88, 5.8, 'mint');
          } }
      ]
    }
  };
  window.NB_INFOFILMER = FILMS;   // brukes av lyttesiden og lydskriptet

  /* ── Avspilleren ──────────────────────────────────────────────────── */
  var st = { key: null, i: 0, playing: false, done: false, audio: null, timer: 0, token: 0, opener: null };
  var muted = false;
  try { muted = localStorage.getItem('nbFilmLyd') === 'av'; } catch (e) {}

  function ctx() {
    return {
      rate: typeof getSavingsRate === 'function' ? getSavingsRate() : 0.05,
      maxW: typeof getMaxW === 'function' ? getMaxW() : 2,
      tax: typeof getFundTax === 'function' ? getFundTax() : 0.1
    };
  }

  function build() {
    if ($('nb-film-modal')) return;
    var m = document.createElement('div');
    m.className = 'nb-modal'; m.id = 'nb-film-modal';
    m.innerHTML =
      '<div class="nb-dialog w-film" role="dialog" aria-modal="true" aria-labelledby="if-title">' +
        '<button class="nb-x" type="button" id="if-x" aria-label="Lukk"><svg class="nb-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
        '<h2 class="nb-h" id="if-title"></h2>' +
        '<div class="if-prog" id="if-prog"></div>' +
        '<div class="if-stage" id="if-stage" aria-hidden="true"></div>' +
        '<p class="if-cap" id="if-cap" aria-live="polite"></p>' +
        '<div class="if-ctrl">' +
          '<button class="nb-btn nb-btn-ghost" type="button" id="if-prev">Forrige</button>' +
          '<button class="nb-btn nb-btn-primary if-playbtn" type="button" id="if-play"></button>' +
          '<button class="nb-btn nb-btn-ghost" type="button" id="if-next">Neste</button>' +
          '<button class="nb-btn nb-btn-ghost if-snd" type="button" id="if-snd"></button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(m);
    m.addEventListener('click', function (e) { if (e.target === m) close(); });
    $('if-x').onclick = close;
    $('if-prev').onclick = function () { go(st.i - 1); };
    $('if-next').onclick = function () { go(st.i + 1); };
    $('if-play').onclick = toggle;
    $('if-snd').onclick = toggleSound;
    // Lukkes vinduet av noe annet (Esc-tasten, utlogging), skal lyden også stoppe.
    new MutationObserver(function () { if (!m.classList.contains('open')) halt(); })
      .observe(m, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('resize', unit);
  }

  function unit() {
    var s = $('if-stage');
    if (s && s.clientWidth) s.style.setProperty('--u', (s.clientWidth / 100) + 'px');
  }

  function halt() {
    st.token++;
    if (st.timer) { clearTimeout(st.timer); st.timer = 0; }
    if (st.audio) { try { st.audio.pause(); } catch (e) {} st.audio = null; }
    st.playing = false;
  }

  function readTime(t) { return Math.max(4500, t.length * 70); }

  function paint() {
    var f = FILMS[st.key], n = f.scenes.length;
    $('if-prev').disabled = st.i === 0;
    $('if-next').disabled = st.i === n - 1;
    var pb = $('if-play');
    pb.innerHTML = st.done ? REPLAY + '<span>Se på nytt</span>' : st.playing ? PAUSE + '<span>Pause</span>' : PLAY + '<span>Spill av</span>';
    var sb = $('if-snd');
    sb.textContent = muted ? 'Lyd av' : 'Lyd på';
    sb.setAttribute('aria-pressed', muted ? 'false' : 'true');
    sb.classList.toggle('off', muted);
    $('if-stage').classList.toggle('paused', !st.playing && !st.done);
    var segs = $('if-prog').children;
    for (var k = 0; k < segs.length; k++) {
      segs[k].className = k < st.i || (st.done && k === st.i) ? 'done' : k === st.i ? 'on' : '';
    }
  }

  // Vis scene i (animasjonene starter på nytt) og spill den av.
  function show(i) {
    var f = FILMS[st.key];
    halt();
    st.i = i; st.done = false;
    $('if-stage').innerHTML = f.scenes[i].v(ctx());
    $('if-cap').textContent = f.scenes[i].t;
    run();
  }

  function run() {
    var f = FILMS[st.key], sc = f.scenes[st.i], my = ++st.token;
    st.playing = true;
    function after(ms) {
      if (my !== st.token) return;
      st.timer = setTimeout(function () { if (my === st.token) advance(); }, ms);
    }
    if (muted) { after(readTime(sc.t)); paint(); return; }
    var a = new Audio(LYD + st.key + '-' + (st.i + 1) + '.mp3'), failed = false;
    function fallback() { if (failed) return; failed = true; if (st.audio === a) st.audio = null; after(readTime(sc.t)); }
    a.onended = function () { after(900); };
    a.onerror = fallback;
    st.audio = a;
    var p = a.play();
    if (p && p.catch) p.catch(fallback);
    paint();
  }

  function advance() {
    var n = FILMS[st.key].scenes.length;
    if (st.i < n - 1) { show(st.i + 1); return; }
    halt(); st.done = true; paint();
  }

  function go(i) {
    var n = FILMS[st.key].scenes.length;
    if (i < 0 || i >= n) return;
    show(i);
  }

  function toggle() {
    if (st.done) { show(0); return; }
    if (st.playing) {
      st.token++;
      if (st.timer) { clearTimeout(st.timer); st.timer = 0; }
      if (st.audio) st.audio.pause();
      st.playing = false; paint(); return;
    }
    // Fortsett: lyden tar opp tråden der den stoppet; uten lyd starter scenen på nytt.
    if (st.audio && !st.audio.ended && !muted) {
      var my = ++st.token, a = st.audio;
      st.playing = true;
      a.onended = function () { if (my === st.token) st.timer = setTimeout(function () { if (my === st.token) advance(); }, 900); };
      var p = a.play(); if (p && p.catch) p.catch(function () { show(st.i); });
      paint();
    } else show(st.i);
  }

  function toggleSound() {
    muted = !muted;
    try { localStorage.setItem('nbFilmLyd', muted ? 'av' : 'på'); } catch (e) {}
    if (st.done) { paint(); return; }
    show(st.i);
  }

  function open(key) {
    if (!FILMS[key]) return;
    build();
    st.opener = document.activeElement;
    st.key = key;
    $('if-title').textContent = FILMS[key].title;
    $('if-prog').innerHTML = FILMS[key].scenes.map(function () { return '<i></i>'; }).join('');
    $('nb-film-modal').classList.add('open');
    unit();
    show(0);
    try { $('if-play').focus(); } catch (e) {}
  }

  function close() {
    var m = $('nb-film-modal');
    if (m) m.classList.remove('open');
    halt();
    if (st.opener && st.opener.focus) { try { st.opener.focus(); } catch (e) {} }
  }

  window.infofilmOpen = open;
  window.infofilmClose = close;

  /* ── Knappene på kontosidene ──────────────────────────────────────── */
  function knapp(key, tekst) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'nb-filmbtn'; b.setAttribute('data-film', key);
    b.innerHTML = PLAY + '<span>' + tekst + '</span>';
    b.onclick = function (e) { e.stopPropagation(); open(key); };
    return b;
  }
  function init() {
    if (!document.body.classList.contains('nb') || document.querySelector('.nb-filmbtn')) return;
    var bruk = document.querySelector('#tab-bank .account-card.bruk');
    if (bruk) bruk.appendChild(knapp('bruk', 'Se infofilm'));
    var spare = $('spare-info-box');
    if (spare) spare.appendChild(knapp('spare', 'Se infofilm om sparekontoen'));
    var fond = document.querySelector('#spare-seg-fond .nb-note');
    if (fond) fond.appendChild(knapp('fond', 'Se infofilm om fond'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
