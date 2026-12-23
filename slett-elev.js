/* ───────────────────────────────────────────────────────────
   Myntland – SLETTING AV ELEVER (begge lærerportalene)
   slettElever([nøkler]) fjerner ALT som er knyttet til elevene, i én operasjon:
   profil, PIN, foresattkode, kontoutskrift, sparing, fakturaer, arbeidsplan,
   jobbsøknader, bud og innlogginger. Der andre elevers historikk må bestå
   (auksjoner, leselodd), byttes navnet med «Slettet elev».

   Den leser klassens data og finner elevens nøkkel uansett hvor den står, så nye
   funksjoner som lagrer noe under elevens nøkkel, blir med av seg selv.
   ─────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  var BORT = 'Slettet elev', FJERN_POST = { auctionBids57: 1, rewardHolds: 1, devices: 1 };
  var norm = function (c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); };

  // Ren funksjon: klassens data inn, liste over endringer ut.
  window.elevSletteliste = function (klasse, classId, nokler) {
    var rot = 'classes/' + classId, ut = {}, valgt = {}, navn = {}, data = (klasse && klasse.data) || {};
    nokler.forEach(function (k) {
      valgt[k] = true;
      ['students57', 'students14'].forEach(function (n) {
        var s = data[n] && data[n][k];
        if (s) navn[(String(s.firstname || '') + (s.lastname ? ' ' + String(s.lastname).charAt(0) + '.' : '')).trim()] = true;
        ut[rot + '/data/' + n + '/' + k] = null;
      });
      ['pins', 'guardianCodes'].forEach(function (n) { ut[rot + '/secret/' + n + '/' + k] = null; });
      [klasse && klasse.secret && klasse.secret.guardianCodes, data.guardianCodes].forEach(function (g) {
        var kode = g && g[k] && norm(typeof g[k] === 'string' ? g[k] : g[k].code);
        if (kode) ut['guardianIndex/' + kode] = null;
      });
    });
    (function gaa(node, sti, del) {
      if (!node || typeof node !== 'object') return;
      Object.keys(node).forEach(function (k) {
        var v = node[k], her = sti + '/' + k, d = del || (k === 'data' || k === 'secret' ? null : k);
        if (valgt[k]) { ut[her] = null; return; }
        if (!v || typeof v !== 'object') return;
        if (valgt[v.sk] || valgt[v.student]) {
          if (FJERN_POST[d]) { ut[her] = null; return; }
          if (v.name) ut[her + '/name'] = BORT;
        }
        if (valgt[v.usedBy] && v.usedName) ut[her + '/usedName'] = BORT;
        if (d === 'auctions57' && /\/recent$/.test(sti) && navn[v.name]) ut[her + '/name'] = BORT;
        gaa(v, her, d);
      });
    })(klasse, rot, null);
    // Firebase godtar ikke at både en mappe og noe inni den endres samtidig
    Object.keys(ut).forEach(function (p) {
      var del = p.split('/');
      for (var i = del.length - 1; i > 0; i--) { var over = del.slice(0, i).join('/'); if (over in ut) { delete ut[p]; return; } }
    });
    return ut;
  };

  window.slettElever = async function (nokler) {
    if (!nokler.length) return;
    var id = window._CLASS_ID, klasse = (await window._get(window._ref(window._db, 'classes/' + id))).val();
    await window._update(window._ref(window._db, '/'), window.elevSletteliste(klasse, id, nokler));
  };
})();
