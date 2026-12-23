/* ───────────────────────────────────────────────────────────
   Myntland – QR-KODER LAGES HER, I NETTLESEREN
   Tidligere ble noen QR-bilder hentet fra en ekstern nettjeneste, og da ble
   innholdet i koden sendt dit. Nå forlater ingenting maskinen.

   qrBilde(innhold, nivaa, marg) → bildeadresse til <img src="…">
   innhold: tekst eller objekt. nivaa: 'L' (standard), 'M', 'Q', 'H'. marg: hvite ruter rundt.
   Bruker qrcodejs, som sidene alt laster (qrcode.min.js).
   ─────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  function ruter(tekst, nivaa) {
    var boks = document.createElement('div');
    var qr = new QRCode(boks, { text: tekst, width: 64, height: 64, correctLevel: QRCode.CorrectLevel[nivaa] });
    var m = qr._oQRCode, n = m.getModuleCount(), d = '';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (m.isDark(y, x)) {
      var b = 1; while (x + b < n && m.isDark(y, x + b)) b++;
      d += 'M' + x + ' ' + y + 'h' + b + 'v1h-' + b + 'z'; x += b - 1;
    }
    return { n: n, d: d };
  }
  // qrcodejs koder emojier feil, så skanneren får tom tekst. I JSON kan alle spesialtegn
  // skrives som \uXXXX i stedet. Det betyr nøyaktig det samme når appen leser koden.
  window.qrTekst = function (innhold) {
    var t = typeof innhold === 'string' ? innhold : JSON.stringify(innhold);
    if (!/^\s*[{[]/.test(t)) return t;
    return t.replace(/[^\x20-\x7e]/g, function (c) { return '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'); });
  };
  window.qrBilde = function (innhold, nivaa, marg) {
    var tekst = window.qrTekst(innhold), r = null;
    [nivaa || 'L', 'L', 'M', 'Q'].some(function (k) {          // qrcodejs snubler i noen få lengder, da hjelper et annet nivå
      try { r = ruter(tekst, k); } catch (e) { r = null; }
      return r;
    });
    var svg;
    if (r) {
      var g = marg == null ? 4 : marg, s = r.n + 2 * g;
      svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + s * 10 + '" height="' + s * 10 + '" viewBox="0 0 ' + s + ' ' + s +
        '" shape-rendering="crispEdges"><rect width="' + s + '" height="' + s + '" fill="#fff"/><path transform="translate(' + g + ' ' + g + ')" d="' + r.d + '"/></svg>';
    } else {
      console.error('[QR] Klarte ikke å lage QR-kode.');
      svg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><rect width="200" height="200" fill="#fff" stroke="#c2410c" stroke-width="4"/>' +
        '<text x="100" y="95" font-family="sans-serif" font-size="17" text-anchor="middle">QR ble ikke laget.</text><text x="100" y="120" font-family="sans-serif" font-size="17" text-anchor="middle">Last siden på nytt.</text></svg>';
    }
    return 'data:image/svg+xml,' + encodeURIComponent(svg).replace(/'/g, '%27');
  };
})();
