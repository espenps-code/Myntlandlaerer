/* ════════════════════════════════════════════════════════════════════════
   Myntland – FAKTURAER for faste utgifter, 5.–7. trinn (elevappen)
   ────────────────────────────────────────────────────────────────────────
   Lastes etter elevapp57.js i det nye nettbankdesignet. Legger kortet
   «Fakturaer» på Oversikt og et vindu der eleven:
   • ser ubetalte fakturaer med frist og status (purring / innkassovarsel)
   • godkjenner e-fakturaer, og velger «trekk automatisk heretter»
     (avtalegiro) eller «godkjenn hver gang»
   • betaler papirfakturaer ved å taste kontonummer, KID og beløp
   • ser og stopper avtalegiro-avtalene sine

   Læreren velger betalingsmåte i lærerportalen (faktura57-laerer.js).
   Nattjobben lager fakturaene hver fredag og kjører purretrappen:
   purring 10 % → innkassovarsel 25 % → tvangsinndragelse 50 %.

   Data (under classes/{id}/data/):
     invoiceSettings/mode          'auto' | 'efaktura' | 'papir'
     invoices57/{elev}/{id}        fakturaene
     students57/{elev}/invoiceAuto avtalegiro per utgift
   ════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var mode = 'auto';
  var mine = {};        // fakturaId -> faktura for innlogget elev
  var curKey = null;    // elevens fbKey vi lytter på nå
  var unsub = null;
  var started = false;
  var busy = false;
  var view = null;      // { type:'detalj'|'papir'|'avtaler'|'historikk', id }

  var MND = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
  var DAG = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];
  var UTGIFT = { desk: '🪑 Leie av pult', power: '⚡ Strøm', ipad: '📱 Leie av iPad' };
  var TRINN = ['', 'Purring', 'Innkassovarsel'];

  function $(id) { return document.getElementById(id); }
  function base() { return 'classes/' + window._CLASS_ID + '/data/'; }
  function R(p) { return window._ref(window._db, base() + p); }
  function rot() { return window._ref(window._db, '/'); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function idag() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dato(s) {
    var p = String(s || '').split('-').map(Number);
    if (p.length !== 3 || !p[0]) return '–';
    return DAG[new Date(p[0], p[1] - 1, p[2]).getDay()] + ' ' + p[2] + '. ' + MND[p[1] - 1];
  }
  function dagerIgjen(s) {
    var p = String(s || '').split('-').map(Number), n = new Date();
    return Math.round((Date.UTC(p[0], p[1] - 1, p[2]) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000);
  }
  function fristTekst(f) {
    var d = dagerIgjen(f.dueDate);
    if (d < 0) return 'Fristen gikk ut ' + dato(f.dueDate);
    if (d === 0) return 'Frist i dag';
    if (d === 1) return 'Frist i morgen';
    return 'Frist ' + dato(f.dueDate);
  }
  function aaBetale(f) { return (f.amount || 0) + (f.fee || 0); }
  function elev() { return window._currentStudent || null; }
  function siffer(s) { return String(s || '').replace(/\D/g, ''); }
  function visKonto(k) { k = String(k || ''); return k.slice(0, 4) + '.' + k.slice(4, 6) + '.' + k.slice(6); }

  // Samme kontrollsiffer som ekte KID (MOD10) og ekte kontonumre (MOD11)
  function mod10(d) {
    var sum = 0, dbl = true;
    for (var i = d.length - 1; i >= 0; i--) {
      var n = +d[i];
      if (dbl) { n *= 2; if (n > 9) n -= 9; }
      sum += n; dbl = !dbl;
    }
    return String((10 - (sum % 10)) % 10);
  }
  function kidOk(k) { return /^\d{4,25}$/.test(k) && mod10(k.slice(0, -1)) === k.slice(-1); }
  function kontoOk(k) {
    if (!/^\d{11}$/.test(k)) return false;
    var w = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2], s = 0;
    for (var i = 0; i < 10; i++) s += +k[i] * w[i];
    var r = 11 - (s % 11);
    return (r === 11 ? '0' : (r === 10 ? 'x' : String(r))) === k[10];
  }

  function aapne() {
    return Object.keys(mine).map(function (id) { return { id: id, f: mine[id] }; })
      .filter(function (x) { return x.f && x.f.status === 'open'; })
      .sort(function (a, b) { return String(a.f.dueDate).localeCompare(String(b.f.dueDate)) || String(a.f.desc).localeCompare(String(b.f.desc)); });
  }
  function avtaler() {
    var a = (elev() && elev().invoiceAuto) || {};
    return Object.keys(UTGIFT).filter(function (k) { return a[k]; });
  }

  // ── Utseende (bare det nye designet, alt under body.nb) ─────────────────
  function injectUI() {
    if ($('fak-kort')) return;
    var st = document.createElement('style');
    st.textContent =
      '.nb .fak-rad{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;width:100%;min-height:56px;padding:10px 12px;margin-top:8px;border-radius:16px;background:rgba(255,255,255,.08);cursor:pointer}' +
      '.nb .fak-rad:focus-visible{outline:2px solid #ffd28a;outline-offset:2px}' +
      '.nb .fak-rad.s1{background:rgba(239,159,39,.16)}.nb .fak-rad.s2{background:rgba(255,140,110,.18)}' +
      '.nb .fak-ikon{font-size:22px;width:32px;text-align:center;flex:0 0 auto}' +
      '.nb .fak-tekst{flex:1;min-width:0}.nb .fak-tekst b{display:block;font-family:Fredoka,sans-serif;font-weight:600;font-size:16px;color:#fff}' +
      '.nb .fak-tekst > span{display:block;font:700 12px Nunito,sans-serif;color:rgba(255,255,255,.74);margin-top:2px}' +
      '.nb .fak-sum{font-family:Fredoka,sans-serif;font-weight:600;font-size:18px;white-space:nowrap;text-align:right}' +
      '.nb .fak-chip{display:inline-block;padding:2px 9px;border-radius:999px;font:800 11px Nunito,sans-serif;margin-left:6px;vertical-align:middle;white-space:nowrap}' +
      '.nb .fak-chip.s1{background:#EF9F27;color:#2a1600}.nb .fak-chip.s2{background:#ffbfa8;color:#4a1505}.nb .fak-chip.av{background:rgba(255,255,255,.16);color:#fff}' +
      '.nb .fak-knapper{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}' +
      '.nb .fak-dl{display:grid;grid-template-columns:auto 1fr;gap:6px 16px;margin:0;font:700 14px Nunito,sans-serif}' +
      '.nb .fak-dl dt{color:rgba(255,255,255,.74)}.nb .fak-dl dd{margin:0;text-align:right;color:#fff}' +
      '.nb .fak-dl .tot{font-family:Fredoka,sans-serif;font-weight:600;font-size:20px;border-top:1px solid rgba(255,255,255,.2);padding-top:6px}' +
      '.nb .fak-varsel{border-radius:16px;padding:12px 14px;font:700 14px/1.45 Nunito,sans-serif}' +
      '.nb .fak-varsel.s1{background:rgba(239,159,39,.18);color:#ffd28a}.nb .fak-varsel.s2{background:rgba(255,140,110,.2);color:#ffbfa8}' +
      '.nb .fak-valg{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);cursor:pointer}' +
      '.nb .fak-valg.on{border-color:#ffd28a;background:rgba(239,159,39,.14)}' +
      '.nb .fak-valg input{width:20px;height:20px;margin:2px 0 0;flex:0 0 auto;accent-color:#EF9F27}' +
      '.nb .fak-valg b{display:block;font:800 15px Nunito,sans-serif;color:#fff}.nb .fak-valg span{display:block;font:700 12px/1.4 Nunito,sans-serif;color:rgba(255,255,255,.74);margin-top:2px}' +
      '.nb .fak-felt{display:block}.nb .fak-felt span{display:block;font:700 13px Nunito,sans-serif;color:rgba(255,255,255,.74);margin-bottom:4px}' +
      '.nb .fak-felt input{box-sizing:border-box;width:100%;min-height:48px;padding:0 16px;font-size:18px;letter-spacing:1px}' +
      '.nb .fak-feil{color:#ffbfa8;font:800 14px/1.4 Nunito,sans-serif;min-height:20px}';
    document.head.appendChild(st);

    var kort = document.createElement('section');
    kort.className = 'nb-glass';
    kort.id = 'fak-kort';
    kort.style.display = 'none';
    kort.innerHTML =
      '<div class="nb-sechead"><h2 class="section-title">Fakturaer</h2><span class="nb-chip" id="fak-antall"></span></div>' +
      '<div id="fak-liste"></div><div class="fak-knapper" id="fak-knapper"></div>';
    var stack = document.querySelector('#tab-bank .nb-stack') || $('tab-bank');
    if (!stack) return;
    stack.insertBefore(kort, stack.firstChild);

    var modal = document.createElement('div');
    modal.className = 'nb-modal';
    modal.id = 'fak-modal';
    modal.addEventListener('click', function (e) { if (e.target === modal) lukk(); });
    modal.innerHTML = '<div class="nb-dialog" role="dialog" aria-modal="true" aria-label="Faktura" style="max-width:520px">' +
      '<button class="nb-x" onclick="fakLukk()" aria-label="Lukk"><svg class="nb-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<div id="fak-innhold" style="display:flex;flex-direction:column;gap:14px"></div></div>';
    document.body.appendChild(modal);
  }

  // ── Kortet på Oversikt ──────────────────────────────────────────────────
  function renderKort() {
    var kort = $('fak-kort');
    if (!kort) return;
    var s = elev(), liste = aapne(), avt = avtaler();
    var betalte = Object.keys(mine).some(function (id) { return mine[id] && mine[id].status !== 'open'; });
    if (!s || (mode === 'auto' && !liste.length && !avt.length)) { kort.style.display = 'none'; return; }
    kort.style.display = '';

    var chip = $('fak-antall');
    chip.textContent = liste.length ? liste.length + ' ubetalt' + (liste.length > 1 ? 'e' : '') : 'Alt betalt';
    chip.style.background = liste.length ? 'rgba(239,159,39,.22)' : '';
    chip.style.color = liste.length ? '#ffd28a' : '';

    $('fak-liste').innerHTML = liste.length ? liste.map(function (x) {
      var f = x.f, st = f.stage || 0;
      var merke = st ? '<span class="fak-chip s' + st + '">' + TRINN[st] + '</span>'
        : (f.autoFailed ? '<span class="fak-chip av">Avtalegiro avvist</span>' : '');
      var klikk = f.mode === 'papir' ? "fakAapne('papir')" : "fakAapne('detalj','" + esc(x.id) + "')";
      return '<button class="fak-rad s' + st + '" onclick="' + klikk + '">' +
        '<span class="fak-ikon" aria-hidden="true">' + esc(f.icon || '🧾') + '</span>' +
        '<span class="fak-tekst"><b>' + esc(f.desc || 'Faktura') + merke + '</b><span>' + esc(fristTekst(f)) +
        (f.fee ? ' · gebyr ' + f.fee + ' 🪙' : '') + '</span></span>' +
        '<span class="fak-sum">' + aaBetale(f) + ' 🪙</span></button>';
    }).join('')
      : '<p class="nb-lbl" style="padding:6px 0">' + (mode === 'papir'
        ? 'Ingen ubetalte fakturaer. Får du en faktura på papir, betaler du den her.'
        : 'Ingen ubetalte fakturaer. Nye fakturaer kommer hver fredag.') + '</p>';

    var k = '';
    var harPapir = liste.some(function (x) { return x.f.mode === 'papir'; });
    if (harPapir || mode === 'papir') k += '<button class="nb-btn nb-btn-primary" onclick="fakAapne(\'papir\')">Betal faktura</button>';
    if (avt.length) k += '<button class="nb-btn nb-btn-ghost" onclick="fakAapne(\'avtaler\')">Avtalegiro (' + avt.length + ')</button>';
    if (betalte) k += '<button class="nb-btn nb-btn-ghost" onclick="fakAapne(\'historikk\')">Betalte</button>';
    $('fak-knapper').innerHTML = k;
  }

  // ── Vinduet ─────────────────────────────────────────────────────────────
  function lukk() { var m = $('fak-modal'); if (m) m.classList.remove('open'); view = null; }
  window.fakLukk = lukk;
  window.fakAapne = function (type, id) {
    if (!elev()) return;
    view = { type: type, id: id || null };
    renderVindu();
    $('fak-modal').classList.add('open');
    var inp = $('fak-innhold').querySelector('input[type="text"]');
    if (inp) setTimeout(function () { inp.focus(); }, 50);
  };

  function varselTekst(f) {
    var st = f.stage || 0;
    if (st === 1) return '<div class="fak-varsel s1"><b>Purring.</b> Du betalte ikke innen fristen, så fakturaen har fått 10 % gebyr. Betaler du ikke innen ' +
      esc(dato(f.dueDate)) + ', kommer et innkassovarsel med 25 % gebyr.</div>';
    if (st === 2) return '<div class="fak-varsel s2"><b>Innkassovarsel.</b> Gebyret er nå 25 %. Betaler du ikke innen ' + esc(dato(f.dueDate)) +
      ', trekker banken beløpet med 50 % gebyr – først fra brukskonto, så sparekonto, så fond.</div>';
    if (f.autoFailed) return '<div class="fak-varsel s1"><b>Avtalegiroen ble avvist.</b> Du hadde ikke nok på brukskontoen da banken prøvde å trekke. Du må betale denne selv.</div>';
    return '';
  }

  function renderVindu() {
    var el = $('fak-innhold'), s = elev();
    if (!el || !view || !s) return;
    var h = '';

    if (view.type === 'detalj') {
      var f = mine[view.id];
      if (!f || f.status !== 'open') { lukk(); return; }
      var harAvtale = !!(s.invoiceAuto && s.invoiceAuto[f.item]);
      h = '<h2 class="nb-h">' + esc(f.icon || '') + ' ' + esc(f.desc || 'Faktura') + '</h2>' +
        '<p class="nb-lbl">E-faktura fra ' + esc(f.creditor || 'Myntland') + '</p>' + varselTekst(f) +
        '<dl class="fak-dl"><dt>Fakturabeløp</dt><dd>' + (f.amount || 0) + ' 🪙</dd>' +
        (f.fee ? '<dt>' + (f.stage === 2 ? 'Innkassogebyr (25 %)' : 'Purregebyr (10 %)') + '</dt><dd>' + f.fee + ' 🪙</dd>' : '') +
        '<dt>Betalingsfrist</dt><dd>' + esc(dato(f.dueDate)) + '</dd>' +
        '<dt>Til konto</dt><dd>' + esc(visKonto(f.account)) + '</dd><dt>KID</dt><dd>' + esc(f.kid) + '</dd>' +
        '<dt class="tot">Å betale</dt><dd class="tot">' + aaBetale(f) + ' 🪙</dd></dl>';
      if (!harAvtale && UTGIFT[f.item]) {
        h += '<p class="nb-lbl">Hvordan vil du betale denne utgiften heretter?</p>' +
          '<label class="fak-valg on"><input type="radio" name="fak-auto" value="0" checked onchange="fakValg()"><div><b>Godkjenn hver gang</b><span>Du får en ny e-faktura hver fredag og må godkjenne den selv.</span></div></label>' +
          '<label class="fak-valg"><input type="radio" name="fak-auto" value="1" onchange="fakValg()"><div><b>Trekk automatisk heretter</b><span>Avtalegiro: banken betaler denne utgiften for deg hver fredag – så lenge du har nok på brukskontoen.</span></div></label>';
      }
      h += '<p class="nb-lbl">Du har ' + (s.balance || 0) + ' 🪙 på brukskontoen.</p><div class="fak-feil" id="fak-feil" role="alert"></div>' +
        '<div class="nb-row2"><button class="nb-btn nb-btn-ghost" onclick="fakLukk()">Ikke nå</button>' +
        '<button class="nb-btn nb-btn-primary" id="fak-betal" onclick="fakGodkjenn(\'' + esc(view.id) + '\')">Godkjenn og betal</button></div>';

    } else if (view.type === 'papir') {
      h = '<h2 class="nb-h">Betal faktura</h2><p class="nb-lbl">Tast inn det som står på fakturaen du har fått på papir.</p>' +
        '<label class="fak-felt"><span>Kontonummer (11 siffer)</span><input type="text" id="fak-konto" inputmode="numeric" autocomplete="off" placeholder="0000.00.00000" maxlength="16"></label>' +
        '<label class="fak-felt"><span>KID</span><input type="text" id="fak-kid" inputmode="numeric" autocomplete="off" placeholder="00000000" maxlength="12"></label>' +
        '<label class="fak-felt"><span>Beløp</span><input type="text" id="fak-belop" inputmode="numeric" autocomplete="off" placeholder="0" maxlength="6"></label>' +
        '<p class="nb-lbl">Du har ' + (s.balance || 0) + ' 🪙 på brukskontoen.</p><div class="fak-feil" id="fak-feil" role="alert"></div>' +
        '<div class="nb-row2"><button class="nb-btn nb-btn-ghost" onclick="fakLukk()">Avbryt</button>' +
        '<button class="nb-btn nb-btn-primary" id="fak-betal" onclick="fakBetalPapir()">Betal</button></div>';

    } else if (view.type === 'avtaler') {
      var avt = avtaler();
      h = '<h2 class="nb-h">Avtalegiro</h2><p class="nb-lbl">Disse utgiftene betaler banken for deg hver fredag. Har du ikke nok på brukskontoen, blir trekket avvist, og du får en vanlig faktura.</p>' +
        (avt.length ? avt.map(function (k) {
          return '<div class="fak-rad" style="cursor:default"><span class="fak-tekst"><b>' + UTGIFT[k] + '</b><span>Trekkes automatisk</span></span>' +
            '<button class="nb-btn nb-btn-ghost" onclick="fakStopp(\'' + k + '\')">Stopp</button></div>';
        }).join('') : '<p class="nb-p">Du har ingen avtaler.</p>') +
        '<div class="fak-feil" id="fak-feil" role="alert"></div><button class="nb-btn nb-btn-ghost" onclick="fakLukk()">Lukk</button>';

    } else {
      var gamle = Object.keys(mine).map(function (id) { return mine[id]; })
        .filter(function (f) { return f && f.status !== 'open'; })
        .sort(function (a, b) { return String(b.paidDate || b.issued).localeCompare(String(a.paidDate || a.issued)); }).slice(0, 12);
      h = '<h2 class="nb-h">Betalte fakturaer</h2><p class="nb-lbl">Nyeste først</p>' +
        (gamle.length ? gamle.map(function (f) {
          var hvordan = f.paidHow === 'tvang' ? 'Tvangsinndratt med 50 % gebyr' : (f.paidHow === 'avtalegiro' ? 'Avtalegiro' : 'Betalt av deg');
          return '<div class="fak-rad' + (f.paidHow === 'tvang' ? ' s2' : '') + '" style="cursor:default"><span class="fak-ikon" aria-hidden="true">' + esc(f.icon || '🧾') +
            '</span><span class="fak-tekst"><b>' + esc(f.desc || 'Faktura') + '</b><span>' + hvordan + ' · ' + esc(dato(f.paidDate || f.issued)) + '</span></span>' +
            '<span class="fak-sum">' + aaBetale(f) + ' 🪙</span></div>';
        }).join('') : '<p class="nb-p">Ingen betalte fakturaer ennå.</p>') +
        '<button class="nb-btn nb-btn-ghost" onclick="fakLukk()">Lukk</button>';
    }
    el.innerHTML = h;
  }

  window.fakValg = function () {
    document.querySelectorAll('#fak-innhold .fak-valg').forEach(function (l) {
      l.classList.toggle('on', l.querySelector('input').checked);
    });
  };
  function feil(t) { var e = $('fak-feil'); if (e) e.textContent = t || ''; }

  // ── Betaling ────────────────────────────────────────────────────────────
  async function betal(id, auto) {
    var s = elev(), f = mine[id];
    if (!s || !f || busy) return false;
    if (f.status !== 'open') { feil('Denne fakturaen er allerede betalt.'); return false; }
    var total = aaBetale(f), bal = s.balance || 0;
    if (bal < total) {
      feil('Du har ikke nok på brukskontoen. Du mangler ' + (total - bal) + ' 🪙. Flytt penger fra sparekontoen eller tjen mer før fristen.');
      return false;
    }
    busy = true;
    var btn = $('fak-betal'); if (btn) btn.disabled = true;
    try {
      var sk = s.fbKey, p = base(), upd = {}, naa = Date.now();
      upd[p + 'invoices57/' + sk + '/' + id + '/status'] = 'paid';
      upd[p + 'invoices57/' + sk + '/' + id + '/paidHow'] = 'manuell';
      upd[p + 'invoices57/' + sk + '/' + id + '/paidDate'] = idag();
      upd[p + 'students57/' + sk + '/balance'] = bal - total;
      if (auto && UTGIFT[f.item]) upd[p + 'students57/' + sk + '/invoiceAuto/' + f.item] = true;
      upd[p + 'transactions57/' + sk + '/' + naa + '_fak'] = {
        type: 'expense', icon: f.icon || '🧾',
        desc: (f.desc || 'Faktura') + (f.fee ? ' (faktura ' + f.amount + '🪙 + gebyr ' + f.fee + '🪙)' : ' (faktura)'),
        amount: -total, ts: naa, category: 'fixedExpense'
      };
      await window._update(rot(), upd);

      var felt = { balance: bal - total };
      if (auto && UTGIFT[f.item]) { felt.invoiceAuto = Object.assign({}, s.invoiceAuto || {}); felt.invoiceAuto[f.item] = true; }
      if (typeof patchStudent === 'function') patchStudent(sk, felt);
      mine[id] = Object.assign({}, f, { status: 'paid', paidHow: 'manuell', paidDate: idag() });
      lukk();
      if (typeof refreshAllDisplays === 'function') refreshAllDisplays();
      if (typeof loadTransactions === 'function') loadTransactions(sk);
      renderKort();
      if (typeof showSuccess === 'function') showSuccess('🧾', 'Faktura betalt!', '-' + total + ' 🪙',
        auto && UTGIFT[f.item] ? 'Avtalegiro er opprettet. Heretter trekkes «' + (f.desc || '') + '» automatisk hver fredag.' : 'Brukskonto: ' + (bal - total) + ' 🪙');
      return true;
    } catch (e) {
      console.error('[faktura] betaling feilet', e);
      feil('Noe gikk galt. Ingenting er trukket – prøv igjen.');
      return false;
    } finally {
      busy = false;
      var b2 = $('fak-betal'); if (b2) b2.disabled = false;
    }
  }

  window.fakGodkjenn = function (id) {
    var valgt = document.querySelector('#fak-innhold input[name="fak-auto"]:checked');
    betal(id, !!(valgt && valgt.value === '1'));
  };

  window.fakBetalPapir = function () {
    var konto = siffer($('fak-konto').value), kid = siffer($('fak-kid').value), belopTxt = siffer($('fak-belop').value);
    if (!konto || !kid || !belopTxt) { feil('Fyll ut kontonummer, KID og beløp.'); return; }
    if (konto.length !== 11) { feil('Kontonummeret skal ha 11 siffer. Du har tastet ' + konto.length + '.'); return; }
    if (!kontoOk(konto)) { feil('Kontonummeret er ikke gyldig. Sjekk sifrene en gang til.'); return; }
    if (!kidOk(kid)) { feil('KID-nummeret stemmer ikke. Sjekk at alle sifrene er riktige.'); return; }
    var treff = aapne().filter(function (x) { return x.f.kid === kid; })[0];
    if (!treff) { feil('Fant ingen ubetalt faktura med denne KID-en. Kanskje den er betalt allerede?'); return; }
    if (treff.f.account !== konto) { feil('Kontonummeret passer ikke til denne fakturaen. Sjekk arket en gang til.'); return; }
    var total = aaBetale(treff.f), belop = parseInt(belopTxt, 10);
    if (belop !== total) {
      feil(treff.f.fee
        ? 'Beløpet stemmer ikke. Fakturaen har fått gebyr og er nå på ' + total + ' 🪙.'
        : 'Beløpet stemmer ikke med fakturaen. Sjekk arket en gang til.');
      return;
    }
    betal(treff.id, false);
  };

  window.fakStopp = async function (item) {
    var s = elev();
    if (!s || busy) return;
    busy = true;
    try {
      var upd = {};
      upd[base() + 'students57/' + s.fbKey + '/invoiceAuto/' + item] = null;
      await window._update(rot(), upd);
      var a = Object.assign({}, s.invoiceAuto || {}); delete a[item];
      if (typeof patchStudent === 'function') patchStudent(s.fbKey, { invoiceAuto: a });
      renderKort();
      if (avtaler().length) renderVindu(); else lukk();
    } catch (e) {
      console.error('[faktura] stopp avtale feilet', e);
      feil('Noe gikk galt – prøv igjen.');
    } finally { busy = false; }
  };

  // ── Budsjett-fanen: «Trekkes hver fredag» stemmer ikke i fakturamodus ───
  function fiksBudsjett() {
    if (mode === 'auto') return;
    var avt = (elev() && elev().invoiceAuto) || {};
    var navn = { 'Leie av pult': 'desk', 'Strøm': 'power', 'Leie av iPad': 'ipad' };
    document.querySelectorAll('#bud-expenses-list .bud-row').forEach(function (rad) {
      var sub = rad.querySelector('.bud-row-sub'), lab = rad.querySelector('.bud-row-label');
      if (!sub || !lab) return;
      var k = navn[(lab.firstChild && lab.firstChild.textContent || '').trim()];
      sub.textContent = (mode === 'efaktura' && k && avt[k]) ? 'Avtalegiro hver fredag' : 'Faktura hver fredag';
    });
    var nf = $('bud-next-friday');
    if (nf) nf.textContent = nf.textContent.replace('Neste trekk', 'Neste faktura');
  }
  function wrapBudsjett() {
    var orig = window.renderBudgetTab;
    if (typeof orig !== 'function') return;
    window.renderBudgetTab = function () {
      var r = orig.apply(this, arguments);
      Promise.resolve(r).then(function () { try { fiksBudsjett(); } catch (e) {} });
      return r;
    };
  }

  // ── Oppstart ────────────────────────────────────────────────────────────
  function lytt() {
    var s = elev(), sk = s ? s.fbKey : null;
    if (sk !== curKey) {
      if (unsub) { try { unsub(); } catch (e) {} unsub = null; }
      curKey = sk; mine = {};
      lukk();
      if (sk) unsub = window._onValue(R('invoices57/' + sk), function (snap) {
        mine = snap.val() || {};
        renderKort();
        if (view) renderVinduTrygt();
      });
      renderKort();
    }
  }
  // Ikke tegn vinduet på nytt mens eleven taster i skjemaet
  function renderVinduTrygt() {
    if (!view || busy) return;
    if (view.type === 'papir') return;
    renderVindu();
  }

  function init() {
    if (started) return;
    if (!window._db || !window._ref || !window._onValue || !window._update || !window._CLASS_ID) {
      setTimeout(init, 400); return;
    }
    if (!document.body.classList.contains('nb')) return; // bare det nye designet
    started = true;
    injectUI();
    wrapBudsjett();
    window._onValue(R('invoiceSettings/mode'), function (snap) { mode = snap.val() || 'auto'; renderKort(); });
    window._onValue(R('students57'), function () { setTimeout(renderKort, 0); });
    setInterval(lytt, 500);
    lytt();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
