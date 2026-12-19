/* ════════════════════════════════════════════════════════════════════════
   Myntland – FAKTURAER for faste utgifter, 5.–7. trinn (lærerportalen)
   ────────────────────────────────────────────────────────────────────────
   Lastes etter laererportal57.js. Legger kortet «🧾 Slik betales faste
   utgifter» øverst på Budsjett-siden:
   • læreren velger Automatisk (standard), E-faktura eller Papirfaktura
   • oversikt over ubetalte fakturaer, purringer og innkassovarsel
   • utskrift av papirfakturaer (tre per A4-ark)
   • «Lag fakturaer nå» og «Kjør purresjekk nå» (det nattjobben ellers gjør)

   Elevdelen ligger i faktura57-elev.js. Nattjobben (functions/index.js og
   cron.mjs) lager fakturaene hver fredag og kjører purretrappen hver natt.
   ════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ═══ F57-KJERNE START (v1) ═══════════════════════════════════════════════
     Fakturasystem for faste utgifter, 5.–7. trinn.
     SAMME BLOKK ligger i functions/index.js, cron.mjs og faktura57-laerer.js.
     Endrer du noe her, må alle tre kopiene oppdateres likt.

     Data (under classes/{id}/data/):
       invoiceSettings/mode            'auto' (standard) | 'efaktura' | 'papir'
       invoices57/{elev}/{fakturaId}   én faktura (se lagFaktura under)
       students57/{elev}/invoiceAuto   { desk:true, power:true, ipad:true } = avtalegiro

     Løpet (7 dager per trinn – alt skjer natt til fredag):
       fredag uke 0  faktura lages, frist t.o.m. torsdag
       fredag uke 1  purring:        10 % gebyr av fakturabeløpet
       fredag uke 2  innkassovarsel: 25 % gebyr (erstatter purregebyret)
       fredag uke 3  tvangsinndragelse: 50 % gebyr, trekkes fra brukskonto →
                     sparekonto → fond lav risiko → fond høy risiko → resten
                     blir minus på brukskontoen (samme rekkefølge som for lån)
     io = { get(sti) → verdi, update({sti: verdi}) } – stier er relative til
     klassens data-mappe.
     ═══════════════════════════════════════════════════════════════════════ */
  const F57 = (function () {
    const GEBYR = { 1: 0.10, 2: 0.25, 3: 0.50 };
    const FRIST_DAGER = 6;    // fredag + 6 = torsdag. Neste trinn tas første natt etter fristen.
    const BEHOLD_DAGER = 60;  // betalte fakturaer ryddes bort etter så mange dager
    const KREDITOR = {
      desk:   { navn: 'Myntland Eiendom',   konto: '15032012342', icon: '🪑', desc: 'Leie av pult' },
      power:  { navn: 'Myntkraft',          konto: '15033056785', icon: '⚡', desc: 'Strøm' },
      ipad:   { navn: 'Myntland Utstyr',    konto: '15035034568', icon: '📱', desc: 'Leie av iPad' },
      samlet: { navn: 'Myntland Klasserom', konto: '15036078909', icon: '🧾', desc: 'Faste utgifter' }
    };
    const TRINN_NAVN = ['', 'Purring', 'Innkassovarsel'];

    let _n = 0;
    const nyKey = () => Date.now() + '_' + String(++_n).padStart(4, '0');

    // KID: MOD10 (Luhn) – samme kontroll som ekte KID-nummer
    function mod10(d) {
      let sum = 0, dbl = true;
      for (let i = d.length - 1; i >= 0; i--) {
        let n = +d[i];
        if (dbl) { n *= 2; if (n > 9) n -= 9; }
        sum += n; dbl = !dbl;
      }
      return String((10 - (sum % 10)) % 10);
    }
    function kidOk(k) { return /^\d{4,25}$/.test(k) && mod10(k.slice(0, -1)) === k.slice(-1); }
    // Kontonummer: 11 siffer, MOD11 – samme kontroll som ekte norske kontonumre
    function mod11(d10) {
      const w = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
      let s = 0;
      for (let i = 0; i < 10; i++) s += +d10[i] * w[i];
      const r = 11 - (s % 11);
      return r === 11 ? '0' : (r === 10 ? null : String(r));
    }
    function kontoOk(k) { return /^\d{11}$/.test(k) && mod11(k.slice(0, 10)) === k.slice(10); }
    function visKonto(k) { k = String(k || ''); return k.slice(0, 4) + '.' + k.slice(4, 6) + '.' + k.slice(6); }
    function nyKid(brukte) {
      for (;;) {
        let b = String(1 + Math.floor(Math.random() * 9));
        for (let i = 0; i < 6; i++) b += Math.floor(Math.random() * 10);
        const kid = b + mod10(b);
        if (!brukte.has(kid)) { brukte.add(kid); return kid; }
      }
    }

    function plussDager(s, n) {
      const p = String(s).split('-').map(Number);
      return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10);
    }
    function aaBetale(f) { return (f.amount || 0) + (f.fee || 0); }

    // Ukas beløp for én elev (strøm er tilfeldig innenfor lærerens intervall)
    function belop(bs) {
      bs = bs || {};
      const pMin = +bs.powerMin || 0, pMax = Math.max(pMin, +bs.powerMax || 0);
      return {
        desk:  +bs.rentDesk || 0,
        power: pMax > 0 ? Math.floor(pMin + Math.random() * (pMax - pMin + 1)) : 0,
        ipad:  +bs.rentIpad || 0
      };
    }

    function lagFaktura(item, amount, mode, today, brukte, ekstra) {
      const K = KREDITOR[item];
      return Object.assign({
        item, desc: K.desc, icon: K.icon, creditor: K.navn, account: K.konto,
        kid: nyKid(brukte), amount, fee: 0, stage: 0, status: 'open', mode,
        issued: today, dueDate: plussDager(today, FRIST_DAGER), ts: Date.now()
      }, ekstra || {});
    }

    // ── FREDAG: lag ukas fakturaer (i stedet for å trekke direkte) ──────────
    // o = { mode:'efaktura'|'papir', bs:budgetSettings, today:'ÅÅÅÅ-MM-DD', students:[{fbKey,…}] }
    async function fredag(io, o) {
      const alle = (await io.get('invoices57')) || {};
      const upd = {};
      let antall = 0, trukket = 0, avvist = 0;
      for (const s of o.students) {
        const egne = alle[s.fbKey] || {};
        const brukte = new Set(Object.values(egne).map(f => f && f.kid));
        const b = belop(o.bs);
        const linjer = ['desk', 'power', 'ipad'].filter(k => b[k] > 0)
          .map(k => ({ item: k, desc: KREDITOR[k].desc, icon: KREDITOR[k].icon, amount: b[k] }));
        if (!linjer.length) continue;
        const base = 'invoices57/' + s.fbKey + '/f';

        if (o.mode === 'papir') {
          // Papir: én samlefaktura per elev per uke (ett kontonummer, én KID, ett beløp)
          const sum = linjer.reduce((a, l) => a + l.amount, 0);
          upd[base + nyKey()] = lagFaktura('samlet', sum, 'papir', o.today, brukte,
            { lines: linjer.map(l => ({ desc: l.desc, icon: l.icon, amount: l.amount })) });
          antall++;
          continue;
        }

        // E-faktura: én faktura per utgift. Har eleven avtalegiro på utgiften,
        // trekkes den med en gang – hvis det er dekning. Uten dekning avvises
        // trekket, og fakturaen blir liggende ubetalt.
        let bal = s.balance || 0, balEndret = false;
        for (const l of linjer) {
          const f = lagFaktura(l.item, l.amount, 'efaktura', o.today, brukte);
          if (s.invoiceAuto && s.invoiceAuto[l.item]) {
            if (bal >= l.amount) {
              bal -= l.amount; balEndret = true;
              f.status = 'paid'; f.paidHow = 'avtalegiro'; f.paidDate = o.today;
              upd['transactions57/' + s.fbKey + '/' + nyKey() + '_fak'] = {
                type: 'expense', icon: l.icon, desc: l.desc + ' (avtalegiro)',
                amount: -l.amount, ts: Date.now(), category: 'fixedExpense'
              };
              trukket++;
            } else { f.autoFailed = true; avvist++; }
          }
          upd[base + nyKey()] = f;
          antall++;
        }
        if (balEndret) upd['students57/' + s.fbKey + '/balance'] = bal;
      }
      await io.update(upd);
      return { antall, trukket, avvist };
    }

    // ── Tvangsinndragelse: samme rekkefølge som checkLoanExpiry i elevapp57.js ──
    const r6 = u => Math.round((u || 0) * 1e6) / 1e6;
    function selgFond(units, inv, kurs, owed, skatt) {
      const verdi = Math.round((units || 0) * (kurs || 100));
      if (verdi <= 0) return { units: units || 0, inv: inv || 0, dekket: 0, overskudd: 0 };
      const alleNet = verdi - Math.round(Math.max(0, verdi - inv) * skatt);
      if (alleNet <= owed) return { units: 0, inv: 0, dekket: alleNet, overskudd: 0 };
      const ratio = Math.min(1, (owed / alleNet) * 1.02); // litt buffer pga skatt
      const brutto = Math.round(verdi * ratio), solgt = r6(units * ratio), kost = Math.round(inv * ratio);
      const net = brutto - Math.round(Math.max(0, brutto - kost) * skatt);
      return {
        units: Math.max(0, r6(units - solgt)), inv: Math.max(0, inv - kost),
        dekket: Math.min(net, owed), overskudd: Math.max(0, net - owed)
      };
    }
    // Endrer s (en arbeidskopi av eleven) og returnerer feltene som må lagres.
    function inndra(s, skyldig, kurs, fondSkatt) {
      let owed = skyldig;
      let bal = s.balance || 0, savings = s.savings || 0;
      const felt = {};

      // 1) Brukskonto
      if (owed > 0 && bal > 0) { const t = Math.min(bal, owed); bal -= t; owed -= t; }

      // 2) Sparekonto (nyeste innskudd først, så låst saldo – som ved vanlig uttak)
      if (owed > 0 && savings > 0) {
        const t = Math.min(savings, owed);
        savings -= t; owed -= t;
        let pend = Array.isArray(s.savingsPending) ? s.savingsPending.map(p => Object.assign({}, p))
                 : (s.savingsPending && typeof s.savingsPending === 'object'
                    ? Object.values(s.savingsPending).map(p => Object.assign({}, p)) : []);
        let locked = (s.savingsLocked !== undefined && s.savingsLocked !== null) ? s.savingsLocked : (s.savings || 0);
        pend.sort((a, b) => (b.ts || 0) - (a.ts || 0));
        let rest = t;
        while (rest > 0 && pend.length) {
          if ((pend[0].amount || 0) <= rest) { rest -= (pend[0].amount || 0); pend.shift(); }
          else { pend[0].amount -= rest; rest = 0; }
        }
        if (rest > 0) locked = Math.max(0, locked - rest);
        felt.savings = s.savings = savings;
        felt.savingsLocked = s.savingsLocked = locked;
        felt.savingsPending = s.savingsPending = pend;
      }

      // 3) Fond lav risiko, 4) fond høy risiko (fondsskatt på gevinst, overskudd til brukskonto)
      for (const [u, i, k] of [['fund_low_units', 'fund_low_invested', kurs.low], ['fund_high_units', 'fund_high_invested', kurs.high]]) {
        if (owed > 0 && (s[u] || 0) > 0) {
          const r = selgFond(s[u] || 0, s[i] || 0, k, owed, fondSkatt);
          owed -= r.dekket; bal += r.overskudd;
          felt[u] = s[u] = r.units; felt[i] = s[i] = r.inv;
        }
      }

      // 5) Resten blir minus på brukskontoen (gjeld)
      if (owed > 0) { bal -= owed; owed = 0; }
      felt.balance = s.balance = bal;
      return felt;
    }

    // ── HVER NATT: purring → innkassovarsel → tvangsinndragelse ─────────────
    // Trygg å kjøre flere ganger samme dag: etter et trinn er fristen flyttet fram.
    async function daglig(io, today) {
      const res = { purring: 0, innkasso: 0, tvang: 0, ryddet: 0 };
      const alle = await io.get('invoices57');
      if (!alle) return res;
      const studs = (await io.get('students57')) || {};
      const hist = (await io.get('fundHistory')) || {};
      const dager = Object.keys(hist).sort();
      const siste = dager.length ? hist[dager[dager.length - 1]] : null;
      const kurs = { low: (siste && siste.low) || 100, high: (siste && siste.high) || 100 };
      const sett = (await io.get('settings')) || {};
      const fondSkatt = (sett.fundTax || 10) / 100;
      const gammel = plussDager(today, -BEHOLD_DAGER);
      const upd = {};

      for (const [sk, egne] of Object.entries(alle)) {
        if (!studs[sk]) { upd['invoices57/' + sk] = null; continue; } // eleven er slettet
        let s = null, felt = {};
        const liste = Object.entries(egne || {}).sort((a, b) => String(a[1].issued).localeCompare(String(b[1].issued)));
        for (const [id, f] of liste) {
          const p = 'invoices57/' + sk + '/' + id;
          if (f.status !== 'open') {
            if ((f.paidDate || f.issued || '') < gammel) { upd[p] = null; res.ryddet++; }
            continue;
          }
          if (today <= f.dueDate) continue;
          const stage = f.stage || 0;
          if (stage < 2) {
            const ns = stage + 1;
            upd[p + '/stage'] = ns;
            upd[p + '/fee'] = Math.ceil((f.amount || 0) * GEBYR[ns]);
            upd[p + '/dueDate'] = plussDager(today, FRIST_DAGER);
            upd[p + '/stageDate'] = today;
            if (ns === 1) res.purring++; else res.innkasso++;
          } else {
            const fee = Math.ceil((f.amount || 0) * GEBYR[3]);
            const total = (f.amount || 0) + fee;
            if (!s) s = Object.assign({}, studs[sk]);
            Object.assign(felt, inndra(s, total, kurs, fondSkatt));
            upd[p + '/status'] = 'collected';
            upd[p + '/stage'] = 3;
            upd[p + '/fee'] = fee;
            upd[p + '/paidHow'] = 'tvang';
            upd[p + '/paidDate'] = today;
            upd['transactions57/' + sk + '/' + nyKey() + '_fak'] = {
              type: 'expense', icon: '🚫',
              desc: 'Tvangsinndragelse: ' + (f.desc || 'faktura') + ' (' + (f.amount || 0) + '🪙 + 50% gebyr ' + fee + '🪙 = ' + total + '🪙)',
              amount: -total, ts: Date.now(), category: 'fixedExpense'
            };
            res.tvang++;
          }
        }
        for (const k of Object.keys(felt)) upd['students57/' + sk + '/' + k] = felt[k];
      }
      await io.update(upd);
      return res;
    }

    return { GEBYR, FRIST_DAGER, KREDITOR, TRINN_NAVN, mod10, kidOk, mod11, kontoOk, visKonto, nyKid, plussDager, aaBetale, belop, fredag, daglig, inndra };
  })();
  /* ═══ F57-KJERNE SLUTT ═══ */

  // ══════════════════════════════════════════════════════════════════════
  // LÆRERPORTALEN
  // ══════════════════════════════════════════════════════════════════════
  var mode = 'auto';
  var tre = {};          // invoices57: { elev: { fakturaId: faktura } }
  var started = false;
  var MND = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];
  var DAG = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];

  function R(p) { return window._ref(window._db, p); }
  var io = {
    get: function (p) { return window._get(R(p)).then(function (s) { return s.val(); }); },
    update: function (obj) { return Object.keys(obj).length ? window._update(R('/'), obj) : Promise.resolve(); }
  };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function idag() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dato(s, kort) {
    var p = String(s || '').split('-').map(Number);
    if (p.length !== 3 || !p[0]) return '–';
    var d = new Date(p[0], p[1] - 1, p[2]);
    return kort ? p[2] + '.' + p[1] + '.' : DAG[d.getDay()] + ' ' + p[2] + '. ' + MND[p[1] - 1];
  }
  function elever() {
    var a = (typeof getStudents === 'function') ? getStudents() : (window._students || []);
    return a || [];
  }
  function elevNavn(sk) {
    var s = (window._students || []).find(function (x) { return x.fbKey === sk; });
    return s ? ((s.firstname || '') + ' ' + (s.lastname || '')).trim() : 'Ukjent elev';
  }
  // Alle åpne fakturaer for elevene læreren ser, verst først
  function aapne() {
    var synlige = {};
    elever().forEach(function (s) { synlige[s.fbKey] = s; });
    var ut = [];
    Object.keys(tre).forEach(function (sk) {
      if (!synlige[sk]) return;
      Object.keys(tre[sk] || {}).forEach(function (id) {
        var f = tre[sk][id];
        if (f && f.status === 'open') ut.push({ sk: sk, id: id, f: f, navn: elevNavn(sk) });
      });
    });
    ut.sort(function (a, b) {
      return ((b.f.stage || 0) - (a.f.stage || 0)) || a.navn.localeCompare(b.navn, 'nb') || String(a.f.issued).localeCompare(String(b.f.issued));
    });
    return ut;
  }
  function varsle(html, ms) {
    var el = document.getElementById('fak-alert');
    if (!el) return;
    el.innerHTML = html;
    if (ms) setTimeout(function () { if (el.innerHTML === html) el.innerHTML = ''; }, ms);
  }

  // ── Kortet på Budsjett-siden ────────────────────────────────────────────
  var VALG = [
    { v: 'auto', ikon: '⚙️', navn: 'Automatisk', tekst: 'Utgiftene trekkes av seg selv fra brukskontoen hver fredag. Slik har det alltid vært.' },
    { v: 'efaktura', ikon: '📲', navn: 'E-faktura', tekst: 'Fakturaene kommer i elevens nettbank. Eleven godkjenner, og velger selv om utgiften skal trekkes automatisk heretter eller godkjennes hver gang.' },
    { v: 'papir', ikon: '🖨️', navn: 'Papirfaktura', tekst: 'Du skriver ut fakturaene og deler dem ut. Eleven betaler i nettbanken ved å taste kontonummer, KID og beløp fra arket.' }
  ];

  function injectUI() {
    var page = document.getElementById('page-budsjett');
    if (!page || document.getElementById('fak-card')) return;
    var st = document.createElement('style');
    st.textContent =
      '#fak-modes{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:.75rem;margin-bottom:1rem}' +
      '.fak-valg{display:block;border:2px solid var(--border,#d7e3dc);border-radius:14px;padding:.8rem .9rem;cursor:pointer;background:#fff}' +
      '.fak-valg.on{border-color:var(--teal,#1a5fa5);background:var(--teal-light,#dbeafe)}' +
      '.fak-valg b{display:flex;align-items:center;gap:.45rem;font-size:1rem;color:var(--teal-dark,#1e0f52)}' +
      '.fak-valg span{display:block;font-size:.8rem;color:var(--muted,#5a7a5a);margin-top:.3rem;line-height:1.4}' +
      '.fak-tbl{width:100%;border-collapse:collapse;font-size:.85rem}' +
      '.fak-tbl th{text-align:left;font-size:.72rem;text-transform:uppercase;letter-spacing:.4px;color:var(--muted,#5a7a5a);padding:.35rem .5rem;border-bottom:2px solid var(--border,#d7e3dc)}' +
      '.fak-tbl td{padding:.45rem .5rem;border-bottom:1px solid var(--border,#d7e3dc);vertical-align:middle}' +
      '.fak-st{display:inline-block;padding:2px 9px;border-radius:999px;font-size:.72rem;font-weight:800;white-space:nowrap}' +
      '.fak-st.s0{background:#e6f1fb;color:#185fa5}.fak-st.s1{background:#faeeda;color:#854f0b}.fak-st.s2{background:#faece7;color:#b0401c}' +
      '.fak-x{border:0;background:none;cursor:pointer;color:var(--muted,#5a7a5a);font-size:.8rem;font-weight:700;text-decoration:underline;padding:0}';
    document.head.appendChild(st);

    var card = document.createElement('div');
    card.className = 'card';
    card.id = 'fak-card';
    card.style.marginBottom = '1.5rem';
    card.innerHTML =
      '<div class="card-title">🧾 Slik betales faste utgifter</div>' +
      '<p style="font-size:.85rem;color:var(--muted);margin-bottom:1rem;">Velg hvordan elevene betaler leie av pult, strøm og leie av iPad. Beløpene setter du under.</p>' +
      '<div id="fak-modes" role="radiogroup" aria-label="Slik betales faste utgifter">' +
      VALG.map(function (o) {
        return '<label class="fak-valg" data-v="' + o.v + '"><b><input type="radio" name="fak-mode" value="' + o.v + '"> ' + o.ikon + ' ' + o.navn + '</b><span>' + o.tekst + '</span></label>';
      }).join('') +
      '</div>' +
      '<div id="fak-alert"></div>' +
      '<div id="fak-regler" style="display:none;background:var(--teal-light);border-radius:10px;padding:.7rem .9rem;font-size:.82rem;color:var(--teal-dark);font-weight:700;line-height:1.6;margin-bottom:1rem;">' +
        'Fakturaene lages natt til fredag, med frist til og med torsdag uka etter. Betaler ikke eleven, skjer dette natt til fredag:<br>' +
        '1. uke over frist: <b>purring</b> med 10 % gebyr · 2. uke: <b>innkassovarsel</b> med 25 % gebyr · 3. uke: <b>tvangsinndragelse</b> med 50 % gebyr, ' +
        'trukket fra brukskonto, så sparekonto, så fond. Gebyret regnes av fakturabeløpet.' +
        '<div style="margin-top:.5rem;padding:.5rem .7rem;border-radius:8px;background:#FAEEDA;color:#854F0B;">' +
        '⚠️ Elevene ser og betaler fakturaene bare i den nye nettbanken, som foreløpig er en testversjon. ' +
        'Ikke bytt fra «Automatisk» før klassen din bruker den – ellers får elevene purringer de ikke kan se.</div>' +
      '</div>' +
      '<div id="fak-oversikt"></div>';
    var sub = page.querySelector('.page-subtitle');
    if (sub && sub.nextSibling) page.insertBefore(card, sub.nextSibling); else page.appendChild(card);

    card.querySelectorAll('input[name="fak-mode"]').forEach(function (inp) {
      inp.addEventListener('change', function () { if (inp.checked) lagreMode(inp.value); });
    });

    // «Kjør trekk nå» sender fakturaer i stedet når fakturamodus er valgt
    var orig = window.runBudgetExpensesNow;
    window.runBudgetExpensesNow = async function () {
      if (mode === 'auto' && typeof orig === 'function') return orig.apply(this, arguments);
      if (!confirm('Lage ukas fakturaer for ALLE elever nå? Elevene får en ny faktura i tillegg til de som alt ligger der.')) return;
      var al = document.getElementById('bud-alert');
      if (al) al.innerHTML = '<div class="alert alert-info">⏳ Lager fakturaer…</div>';
      try {
        var r = await fakturaFredag(true, idag());
        if (al) al.innerHTML = '<div class="alert alert-success">✅ ' + r.antall + ' fakturaer laget' +
          (r.trukket || r.avvist ? ' (avtalegiro: ' + r.trukket + ' trukket, ' + r.avvist + ' avvist)' : '') + '.</div>';
      } catch (e) {
        if (al) al.innerHTML = '<div class="alert alert-error">⚠️ Feilet: ' + esc(e.message) + '</div>';
      }
      if (al) setTimeout(function () { al.innerHTML = ''; }, 5000);
    };
  }

  function render() {
    var card = document.getElementById('fak-card');
    if (!card) return;
    card.querySelectorAll('.fak-valg').forEach(function (l) {
      var on = l.getAttribute('data-v') === mode;
      l.classList.toggle('on', on);
      l.querySelector('input').checked = on;
    });
    var regler = document.getElementById('fak-regler');
    if (regler) regler.style.display = (mode === 'auto') ? 'none' : 'block';

    // Teksten og knappen i kortet «Faste ukentlige utgifter» følger valget
    var btn = document.querySelector('#page-budsjett button[onclick="runBudgetExpensesNow()"]');
    if (btn) {
      btn.textContent = (mode === 'auto') ? '⚡ Kjør trekk nå' : '🧾 Lag fakturaer nå';
      btn.title = (mode === 'auto') ? 'Kjør trekk for alle elever nå – som om det var fredag' : 'Lag ukas fakturaer for alle elever nå – som om det var fredag';
      var p = btn.closest('.card') && btn.closest('.card').querySelector('p');
      if (p) p.textContent = (mode === 'auto')
        ? 'Disse trekkes automatisk fra elevenes brukskonto hver fredag (kl. 08:00 eller senere).'
        : (mode === 'efaktura'
          ? 'Hver fredag får elevene én e-faktura for hver av disse utgiftene i nettbanken.'
          : 'Hver fredag får elevene én samlet faktura for disse utgiftene. Skriv den ut og del den ut.');
    }

    var ov = document.getElementById('fak-oversikt');
    if (!ov) return;
    var liste = aapne();
    var papirNye = liste.filter(function (x) { return x.f.mode === 'papir' && x.f.printedStage !== (x.f.stage || 0); });
    var papirAlle = liste.filter(function (x) { return x.f.mode === 'papir'; });
    if (mode === 'auto' && !liste.length) { ov.innerHTML = ''; return; }

    var n1 = liste.filter(function (x) { return x.f.stage === 1; }).length;
    var n2 = liste.filter(function (x) { return x.f.stage === 2; }).length;
    var h = '<div style="display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;margin-bottom:.6rem;">' +
      '<div style="font-weight:800;color:var(--teal-dark);flex:1;min-width:200px;">Ubetalte fakturaer: ' + liste.length +
      (n1 ? ' · ' + n1 + ' purring' + (n1 > 1 ? 'er' : '') : '') + (n2 ? ' · ' + n2 + ' innkassovarsel' : '') + '</div>';
    if (mode === 'papir' || papirAlle.length) {
      h += '<button class="btn btn-primary" onclick="fakSkrivUt(false)"' + (papirNye.length ? '' : ' disabled style="opacity:.5"') + '>🖨️ Skriv ut nye (' + papirNye.length + ')</button>' +
           '<button class="btn btn-ghost" onclick="fakSkrivUt(true)"' + (papirAlle.length ? '' : ' disabled style="opacity:.5"') + '>Skriv ut alle ubetalte (' + papirAlle.length + ')</button>';
    }
    h += '<button class="btn btn-ghost" onclick="fakPurresjekk()" title="Gjør det nattjobben gjør: purring, innkassovarsel og tvangsinndragelse for fakturaer som er over fristen">Kjør purresjekk nå</button></div>';

    if (!liste.length) {
      h += '<div style="color:var(--muted);font-size:.88rem;padding:.4rem 0;">Ingen ubetalte fakturaer akkurat nå.</div>';
    } else {
      var td = idag();
      h += '<div style="overflow-x:auto"><table class="fak-tbl"><thead><tr><th>Elev</th><th>Faktura</th><th>Å betale</th><th>Frist</th><th>Status</th><th></th></tr></thead><tbody>' +
        liste.map(function (x) {
          var f = x.f, st = f.stage || 0;
          var navn = st ? F57.TRINN_NAVN[st] : (f.autoFailed ? 'Avtalegiro avvist' : 'Ubetalt');
          return '<tr><td>' + esc(x.navn) + '</td>' +
            '<td>' + esc(f.icon || '') + ' ' + esc(f.desc || '') + ' <span style="color:var(--muted)">(' + dato(f.issued, true) + ')</span></td>' +
            '<td><b>' + F57.aaBetale(f) + ' 🪙</b>' + (f.fee ? ' <span style="color:var(--muted)">(' + f.amount + ' + ' + f.fee + ' gebyr)</span>' : '') + '</td>' +
            '<td>' + dato(f.dueDate, true) + (td > f.dueDate ? ' <span style="color:#b0401c;font-weight:800">over frist</span>' : '') + '</td>' +
            '<td><span class="fak-st s' + st + '">' + navn + '</span></td>' +
            '<td><button class="fak-x" onclick="fakSlett(\'' + esc(x.sk) + '\',\'' + esc(x.id) + '\')">Slett</button></td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<div style="margin-top:.6rem;text-align:right;"><button class="fak-x" onclick="fakSlettAlle()">Slett alle ubetalte fakturaer</button></div>';
    }
    ov.innerHTML = h;
  }

  async function lagreMode(v) {
    var forrige = mode;
    if (v === forrige) return;
    try {
      await window._set(R('invoiceSettings'), { mode: v, updated: Date.now() });
      var n = aapne().length;
      varsle('<div class="alert alert-success">✅ Lagret: ' + esc(VALG.find(function (o) { return o.v === v; }).navn) + '.' +
        (v === 'auto' && n ? ' De ' + n + ' ubetalte fakturaene gjelder fortsatt – slett dem under hvis elevene skal slippe.' : '') +
        (v !== 'auto' ? ' Første fakturaer kommer natt til fredag.' : '') + '</div>', 6000);
    } catch (e) {
      mode = forrige; render();
      varsle('<div class="alert alert-error">⚠️ Lagring feilet: ' + esc(e.message) + '</div>');
    }
  }

  // Lager ukas fakturaer. Brukes av reserveløsningen i laererportal57-ny.html
  // (fredag etter kl. 08 hvis nattjobben ikke har kjørt) og av «Lag fakturaer nå».
  async function fakturaFredag(force, today) {
    var m = (await io.get('invoiceSettings/mode')) || 'auto';
    if (m !== 'efaktura' && m !== 'papir') return false;
    var bs = (await io.get('budgetSettings')) || { rentDesk: 300, powerMin: 50, powerMax: 150, rentIpad: 50 };
    var raw = (await io.get('students57')) || {};
    var studs = Object.keys(raw).map(function (k) { return Object.assign({}, raw[k], { fbKey: k }); })
      .filter(function (s) { return s.class && String(s.class).trim() !== ''; });
    var r = await F57.fredag(io, { mode: m, bs: bs, today: today, students: studs });
    if (!force) await window._set(R('fridayBudgetLastPaid'), today);
    console.log('✅ Fredagsfakturaer (' + m + '): ' + r.antall + ' fakturaer');
    return r;
  }
  window._fakturaFredag = fakturaFredag;

  window.fakPurresjekk = async function () {
    if (!confirm('Kjøre purresjekk nå? Fakturaer som er over fristen går ett trinn videre: purring, innkassovarsel eller tvangsinndragelse. Dette kan ikke angres.')) return;
    try {
      var r = await F57.daglig(io, idag());
      varsle('<div class="alert alert-success">✅ Purresjekk ferdig: ' + r.purring + ' purring · ' + r.innkasso + ' innkassovarsel · ' + r.tvang + ' tvangsinndragelse.</div>', 8000);
    } catch (e) {
      varsle('<div class="alert alert-error">⚠️ Feilet: ' + esc(e.message) + '</div>');
    }
  };

  window.fakSlett = async function (sk, id) {
    var f = tre[sk] && tre[sk][id];
    if (!f) return;
    if (!confirm('Slette fakturaen «' + (f.desc || '') + '» (' + F57.aaBetale(f) + ' mynter) for ' + elevNavn(sk) + '? Eleven slipper da å betale den.')) return;
    try { await window._remove(R('invoices57/' + sk + '/' + id)); }
    catch (e) { varsle('<div class="alert alert-error">⚠️ Sletting feilet: ' + esc(e.message) + '</div>'); }
  };
  window.fakSlettAlle = async function () {
    var liste = aapne();
    if (!liste.length) return;
    if (!confirm('Slette ALLE ' + liste.length + ' ubetalte fakturaer? Elevene slipper da å betale dem. Dette kan ikke angres.')) return;
    var upd = {};
    liste.forEach(function (x) { upd['invoices57/' + x.sk + '/' + x.id] = null; });
    try { await io.update(upd); }
    catch (e) { varsle('<div class="alert alert-error">⚠️ Sletting feilet: ' + esc(e.message) + '</div>'); }
  };

  // ── Utskrift av papirfakturaer (tre per A4-ark) ─────────────────────────
  function fakturaArk(x) {
    var f = x.f, st = f.stage || 0;
    var s = (window._students || []).find(function (e) { return e.fbKey === x.sk; }) || {};
    var tittel = st === 2 ? 'INNKASSOVARSEL' : (st === 1 ? 'PURRING' : 'FAKTURA');
    var linjer = (f.lines && f.lines.length ? f.lines : [{ desc: f.desc, amount: f.amount }]).map(function (l) {
      return '<tr><td>' + esc(l.desc) + '</td><td class="r">' + l.amount + '</td></tr>';
    }).join('');
    if (f.fee) linjer += '<tr><td>' + (st === 2 ? 'Innkassogebyr (25 %)' : 'Purregebyr (10 %)') + '</td><td class="r">' + f.fee + '</td></tr>';
    var neste = st === 0 ? 'Betaler du ikke innen fristen, kommer en purring med 10 % gebyr.'
      : (st === 1 ? 'Betaler du ikke innen fristen, kommer et innkassovarsel med 25 % gebyr.'
        : 'Betaler du ikke innen fristen, trekker banken beløpet med 50 % gebyr fra brukskonto, sparekonto og fond.');
    return '<section class="ark s' + st + '">' +
      '<header><div><div class="kred">' + esc(f.creditor || 'Myntland') + '</div><div class="liten">Myntland · 5.–7. trinn</div></div><div class="tittel">' + tittel + '</div></header>' +
      '<div class="midt"><div class="til"><div class="liten">Til</div><b>' + esc(x.navn) + '</b>' + (s.class ? '<div class="liten">' + esc(s.class) + '</div>' : '') +
        '<div class="liten" style="margin-top:2mm">Fakturadato: ' + dato(f.issued, true) + '</div></div>' +
      '<table class="lin"><tbody>' + linjer + '</tbody><tfoot><tr><td>Å betale</td><td class="r">' + F57.aaBetale(f) + ' mynter</td></tr></tfoot></table></div>' +
      '<div class="giro"><div><span>Kontonummer</span><b>' + F57.visKonto(f.account) + '</b></div><div><span>KID</span><b>' + esc(f.kid) + '</b></div>' +
        '<div><span>Beløp</span><b>' + F57.aaBetale(f) + '</b></div><div><span>Betalingsfrist</span><b>' + dato(f.dueDate) + '</b></div></div>' +
      '<footer>Betal i nettbanken: åpne «Fakturaer» og tast kontonummer, KID og beløp. ' + neste + '</footer></section>';
  }
  window.fakSkrivUt = function (alle) {
    var liste = aapne().filter(function (x) { return x.f.mode === 'papir' && (alle || x.f.printedStage !== (x.f.stage || 0)); });
    if (!liste.length) { alert('Ingen papirfakturaer å skrive ut.'); return; }
    liste.sort(function (a, b) { return a.navn.localeCompare(b.navn, 'nb') || String(a.f.issued).localeCompare(String(b.f.issued)); });
    var w = window.open('', '_blank');
    if (!w) { alert('Nettleseren blokkerte utskriftsvinduet. Tillat sprettoppvinduer for myntland.no og prøv igjen.'); return; }
    var css =
      '@page{size:A4;margin:8mm}*{box-sizing:border-box}body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#111;font-size:10.5pt}' +
      '.ark{height:91mm;border:1.2pt solid #111;border-radius:3mm;padding:5mm 6mm;margin-bottom:3mm;display:flex;flex-direction:column;gap:3mm;break-inside:avoid;page-break-inside:avoid}' +
      '.ark:nth-of-type(3n){margin-bottom:0;break-after:page;page-break-after:always}.ark:last-of-type{break-after:auto;page-break-after:auto}' +
      'header{display:flex;justify-content:space-between;align-items:flex-start}.kred{font-size:14pt;font-weight:700}.liten{font-size:8.5pt;color:#444}' +
      '.tittel{font-size:16pt;font-weight:700;letter-spacing:1pt;padding:1mm 4mm;border:1.2pt solid #111;border-radius:2mm}' +
      '.s1 .tittel,.s2 .tittel{background:#111;color:#fff}' +
      '.midt{display:flex;gap:8mm;flex:1;min-height:0}.til{flex:1}.til b{font-size:12pt}' +
      '.lin{border-collapse:collapse;width:78mm;align-self:flex-start}.lin td{padding:.8mm 0;border-bottom:.5pt solid #999}.lin .r{text-align:right}' +
      '.lin tfoot td{font-weight:700;border-bottom:0;border-top:1.2pt solid #111;padding-top:1.2mm;font-size:11.5pt}' +
      '.giro{display:grid;grid-template-columns:1.4fr 1fr .8fr 1.6fr;gap:3mm;background:#f1f1f1;border-radius:2mm;padding:2.5mm 3.5mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      '.giro span{display:block;font-size:8pt;color:#444}.giro b{font-size:13pt;font-family:"Courier New",monospace;letter-spacing:.5pt}' +
      '.giro div:last-child b{font-family:Arial,Helvetica,sans-serif;font-size:10.5pt;letter-spacing:0}' +
      'footer{font-size:8.5pt;color:#333;line-height:1.35}@media screen{body{background:#ddd;padding:8mm}.ark{background:#fff;width:194mm;margin:0 auto 4mm}}';
    w.document.open();
    w.document.write('<!DOCTYPE html><html lang="nb"><head><meta charset="utf-8"><title>Fakturaer – Myntland</title><style>' + css + '</style></head><body>' +
      liste.map(fakturaArk).join('') + '<script>window.onload=function(){setTimeout(function(){window.print();},300);};<\/script></body></html>');
    w.document.close();
    // Husk hva som er skrevet ut, så «Skriv ut nye» bare tar med nye fakturaer og nye purringer
    var upd = {};
    liste.forEach(function (x) { upd['invoices57/' + x.sk + '/' + x.id + '/printedStage'] = x.f.stage || 0; });
    io.update(upd).catch(function (e) { console.warn('[faktura] kunne ikke merke som utskrevet', e); });
  };

  // ── Oppstart ────────────────────────────────────────────────────────────
  function init() {
    if (started) return;
    if (!window._fbReady || !window._db || !window._get || !window._currentTeacher || !window._CLASS_ID) {
      setTimeout(init, 500); return;
    }
    started = true;
    injectUI();
    window._onValue(R('invoiceSettings/mode'), function (snap) { mode = snap.val() || 'auto'; render(); });
    window._onValue(R('invoices57'), function (snap) { tre = snap.val() || {}; render(); });
    window._onValue(R('students57'), function () { setTimeout(render, 0); });
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
