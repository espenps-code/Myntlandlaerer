// ============================================================
// Nytt i Myntland: beskjeden øverst på Min side.
//
// Ny beskjed? Bytt teksten under OG gi den en ny id (bruk datoen).
// Da dukker den opp på nytt, også hos dem som lukket den forrige.
// Ingen beskjed? Sett punkter til en tom liste: punkter: []
// ============================================================
window.MYNTLAND_NYHET = {
  id: '2026-12-23',
  tittel: 'Nytt i Myntland',
  punkter: [
    { ikon: '🏖️', tekst: 'Du kan nå sette klassen på ferie. Trykk «Ferie» øverst i lærerportalen, så stopper lønn, trekk og renter til dere er tilbake.' },
    { ikon: '🔒', tekst: 'Elevenes saldo er bedre sikret, og spillene gir høyst 500 mynter per dag hvis du ikke har satt et eget tak.' },
    { ikon: '📄', tekst: 'Personvernerklæringen er oppdatert.', lenke: 'personvern.html', lenketekst: 'Les den her' }
  ]
};

(function () {
  const n = window.MYNTLAND_NYHET, NOKKEL = 'myntland-nyhet-lukket';
  const boks = document.getElementById('nyhet');
  if (!boks || !n || !n.punkter || !n.punkter.length) return;
  try { if (localStorage.getItem(NOKKEL) === n.id) return; } catch (e) {}

  const lag = (navn, klasse, tekst) => {
    const el = document.createElement(navn);
    if (klasse) el.className = klasse;
    if (tekst) el.textContent = tekst;
    return el;
  };
  const liste = lag('ul');
  n.punkter.forEach(p => {
    const li = lag('li');
    const ikon = lag('span', 'nyhet-ikon', p.ikon); ikon.setAttribute('aria-hidden', 'true');
    const tekst = lag('span', '', p.tekst);
    if (p.lenke) {
      const a = lag('a', '', p.lenketekst || 'Les mer');
      a.href = p.lenke; a.target = '_blank'; a.rel = 'noopener';
      tekst.append(' ', a);
    }
    li.append(ikon, tekst); liste.append(li);
  });
  const knapp = lag('button', 'btn btn-ghost', 'Greit, skjul beskjeden');
  knapp.type = 'button';
  knapp.onclick = () => {
    try { localStorage.setItem(NOKKEL, n.id); } catch (e) {}
    boks.classList.add('hide');
  };
  boks.append(lag('h2', '', n.tittel), liste, knapp);
  boks.classList.remove('hide');
})();
