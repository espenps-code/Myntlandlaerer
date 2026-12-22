/* ───────────────────────────────────────────────────────────
   Myntland – FERIE (begge lærerportalene)
   Knappen «Ferie» øverst setter spillet på pause for klassen.
   Lagres i classes/{id}/ferie = { fra, til } (begge dager er med).
   Selve pausen skjer på serveren (functions/index.js): nattjobben hopper over
   klassen, banken er stengt, og frister på lån og fakturaer flyttes.
   Elevene har ikke skrivetilgang hit, så de kan ikke slå ferien av eller på.
   ─────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  var MAKS_DAGER = 90, ferie = null, startet = false;
  function dato(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function idag() { return dato(new Date()); }
  function pluss(s, n) { var p = s.split('-').map(Number); return dato(new Date(p[0], p[1] - 1, p[2] + n)); }
  function dager(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5) + 1; }
  function pen(s) { return new Date(s + 'T12:00:00').toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' }); }
  function $(id) { return document.getElementById(id); }
  function sti() { return window._ref(window._db, 'classes/' + window._CLASS_ID + '/ferie'); }
  function status() {
    var i = idag();
    if (!ferie || !ferie.fra || !ferie.til || ferie.til < i) return 'av';
    return ferie.fra <= i ? 'na' : 'snart';
  }

  var css = document.createElement('style');
  css.textContent =
    '.logout-btn.ferie-pa{background:#FFE08A;color:#5B3A00;border-color:#FFE08A}.logout-btn.ferie-pa:hover{background:#FFD35C}' +
    '#ferie-banner{display:none;margin:0 0 1rem;padding:.8rem 1rem;border-radius:12px;background:#FFF4D1;border:1.5px solid #F2CB62;color:#5B3A00;font-weight:700;line-height:1.45}' +
    '#ferie-vindu{position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;padding:1rem;background:rgba(4,52,44,.55)}' +
    '#ferie-vindu.apen{display:flex}' +
    '#ferie-vindu .boks{background:#fff;color:#04342C;border-radius:18px;padding:1.4rem;width:100%;max-width:440px;max-height:92vh;overflow:auto;font-family:Nunito,sans-serif}' +
    '#ferie-vindu h2{margin:0 0 .5rem;font-family:"Fredoka One",cursive;font-weight:400;font-size:1.4rem;color:#085041}' +
    '#ferie-vindu p,#ferie-vindu li{font-size:.92rem;line-height:1.5}#ferie-vindu p{margin:0 0 .6rem}#ferie-vindu ul{margin:0 0 1rem;padding-left:1.2rem}' +
    '#ferie-vindu .datoer{display:flex;gap:.8rem;flex-wrap:wrap}#ferie-vindu label{flex:1 1 150px;font-weight:800;font-size:.88rem}' +
    '#ferie-vindu input{display:block;width:100%;box-sizing:border-box;margin-top:.3rem;padding:.6rem;font:inherit;font-size:1rem;border:2px solid #9FD8C5;border-radius:10px;color:#04342C;background:#fff}' +
    '#ferie-melding{min-height:1.4em;margin:.7rem 0;font-weight:700;font-size:.9rem;color:#A32D2D}' +
    '#ferie-vindu .rad{display:flex;gap:.6rem;flex-wrap:wrap}#ferie-vindu button{font:inherit;font-weight:800;padding:.7rem 1rem;border-radius:10px;border:2px solid transparent;cursor:pointer;min-height:44px}' +
    '#ferie-lagre{background:#085041;color:#fff;flex:1}#ferie-avslutt{background:#fff;color:#8A2323;border-color:#D98A8A!important}#ferie-lukk{background:#EAF5F0;color:#085041}' +
    '#ferie-vindu button:disabled{opacity:.5}#ferie-vindu :focus-visible{outline:3px solid #EF9F27;outline-offset:2px}';
  document.head.appendChild(css);

  function byggUt() {
    var min = document.querySelector('.logout-btn');
    if (!min || $('ferie-knapp')) return;
    var b = document.createElement('button');
    b.id = 'ferie-knapp'; b.type = 'button'; b.className = 'logout-btn';
    b.innerHTML = '<i class="ti ti-beach" aria-hidden="true"></i><span></span>';
    b.onclick = apne;
    min.parentNode.insertBefore(b, min);

    var banner = document.createElement('div');
    banner.id = 'ferie-banner'; banner.setAttribute('role', 'status');
    var main = document.querySelector('main');
    if (main) main.insertBefore(banner, main.firstChild);

    var v = document.createElement('div');
    v.id = 'ferie-vindu'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-labelledby', 'ferie-tittel');
    v.innerHTML = '<div class="boks"><h2 id="ferie-tittel">🏖️ Ferie</h2>' +
      '<p>Sett Myntland på pause for denne klassen. Spillet starter av seg selv når ferien er over.</p>' +
      '<ul><li>Ingen lønn, faste trekk, renter eller hendelser.</li><li>Frister på lån og fakturaer flyttes. Alle får minst en uke etter ferien.</li>' +
      '<li>Elevene kan logge inn og se på kontoen, men ikke handle, spare eller tjene mynter.</li></ul>' +
      '<div class="datoer"><label>Første feriedag<input type="date" id="ferie-fra"></label><label>Siste feriedag<input type="date" id="ferie-til"></label></div>' +
      '<div id="ferie-melding" role="alert"></div>' +
      '<div class="rad"><button type="button" id="ferie-lagre"></button><button type="button" id="ferie-avslutt"></button><button type="button" id="ferie-lukk">Lukk</button></div></div>';
    document.body.appendChild(v);
    v.addEventListener('click', function (e) { if (e.target === v) lukk(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && v.classList.contains('apen')) lukk(); });
    $('ferie-lukk').onclick = lukk; $('ferie-lagre').onclick = lagre; $('ferie-avslutt').onclick = avslutt;
    vis();
  }

  function vis() {
    var b = $('ferie-knapp'); if (!b) return;
    var st = status(), tekst = st === 'na' ? 'Ferie til ' + pen(ferie.til) : st === 'snart' ? 'Ferie fra ' + pen(ferie.fra) : 'Ferie';
    b.classList.toggle('ferie-pa', st !== 'av');
    b.querySelector('span').textContent = tekst; b.title = tekst; b.setAttribute('aria-label', tekst);
    var ba = $('ferie-banner');
    if (ba) {
      ba.style.display = st === 'na' ? 'block' : 'none';
      if (st === 'na') ba.textContent = '🏖️ Myntland er på pause til og med ' + pen(ferie.til) + '. Ingen lønn, trekk eller renter, og banken er stengt for elevene.';
    }
    $('ferie-lagre').textContent = st === 'av' ? 'Start ferie' : 'Lagre nye datoer';
    $('ferie-avslutt').style.display = st === 'av' ? 'none' : '';
    $('ferie-avslutt').textContent = st === 'na' ? 'Avslutt ferien nå' : 'Avbestill ferien';
  }
  function apne() {
    var pa = status() !== 'av';
    $('ferie-fra').value = pa ? ferie.fra : idag();
    $('ferie-til').value = pa ? ferie.til : '';
    $('ferie-melding').textContent = '';
    vis(); $('ferie-vindu').classList.add('apen'); $('ferie-til').focus();
  }
  function lukk() { $('ferie-vindu').classList.remove('apen'); $('ferie-knapp').focus(); }
  function skriv(verdi) {
    var k = [$('ferie-lagre'), $('ferie-avslutt')], m = $('ferie-melding');
    k.forEach(function (x) { x.disabled = true; }); m.textContent = '';
    return Promise.resolve(window._set(sti(), verdi)).then(lukk, function (e) {
      console.error('[ferie]', e); m.textContent = 'Fikk ikke lagret. Sjekk nettet og prøv igjen.';
    }).then(function () { k.forEach(function (x) { x.disabled = false; }); });
  }
  function lagre() {
    var fra = $('ferie-fra').value, til = $('ferie-til').value, m = $('ferie-melding');
    if (!fra || !til) { m.textContent = 'Velg både første og siste feriedag.'; return; }
    if (til < fra) { m.textContent = 'Siste feriedag må være etter den første.'; return; }
    if (til < idag()) { m.textContent = 'Siste feriedag kan ikke ha vært allerede.'; return; }
    if (dager(fra, til) > MAKS_DAGER) { m.textContent = 'Ferien kan vare i høyst ' + MAKS_DAGER + ' dager.'; return; }
    skriv({ fra: fra, til: til });
  }
  // Har ferien vart noen dager, settes siste feriedag til i går. Da får elevene uka si etterpå.
  function avslutt() { skriv(status() === 'na' && ferie.fra < idag() ? { fra: ferie.fra, til: pluss(idag(), -1) } : null); }

  // Portalen gjør databasen klar først. Vent til den er der og læreren er logget inn.
  var tid = setInterval(function () {
    if (startet || !window._fbReady || !window._onValue || !window._CLASS_ID || !window._currentTeacher) return;
    startet = true; clearInterval(tid); byggUt();
    window._onValue(sti(), function (s) { ferie = s.val(); vis(); }, function (e) { console.warn('[ferie]', e); });
  }, 300);
})();
