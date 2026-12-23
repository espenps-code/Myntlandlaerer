/* ════════════════════════════════════════════════════════════════════════
   Myntland – EGNE IKONER i nettbankene og lærerportalene (1.–4. og 5.–7.)
   ────────────────────────────────────────────────────────────────────────
   Lastes sist i elevappens nye design (body.nb, mørkt tema) og i
   lærerportalen (lyst tema). Bytter emojier mot Myntlands egne ikoner
   idet noe tegnes på skjermen:
   • motiv-emojier (💰 🛒 🧾 …)  → bilder i nettbankikoner/ og fagikoner/
   • 🪙                          → mynt.webp
   • små symboler (✅ ❌ ⚠️ …)    → enkle strekikoner (SVG)

   Ingenting i databasen endres: transaksjoner har fortsatt emojien lagret,
   og den oversettes her hver gang lista vises. Koden i elevapp57.js er
   urørt. Arbeidsplanen og «Dagen i dag» har eget utseende og er holdt utenfor.
   Tekstfelt (f.eks. emojifeltene læreren fyller ut), nedtrekkslister og
   utskriftsvinduer røres ikke. Emojier uten eget ikon blir stående.

   Nytt ikon? Legg bildet i nettbankikoner/ og en linje i BILDER under.
   ════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var N = 'nettbankikoner/ikon-', F = 'fagikoner/ikon-';
  // emoji → bildefil
  var BILDER = {
    '🪙': 'mynt.webp',
    '💰': N + 'spare', '🏦': N + 'bank', '📈': N + 'fond-opp', '📉': N + 'fond-ned', '✨': N + 'rente',
    '🎯': N + 'sparemaal', '🏛': N + 'skatt', '📋': N + 'laan', '🧾': N + 'faktura', '🔁': N + 'avtalegiro',
    '🚫': N + 'sperre', '💸': N + 'utgift', '🪑': N + 'pult', '⚡': N + 'strom', '📱': N + 'ipad',
    '💼': N + 'jobb', '🛒': N + 'butikk', '🔨': N + 'auksjon', '📊': N + 'budsjett', '📜': N + 'transaksjoner',
    '💳': N + 'bankkort', '📷': N + 'scan', '⭐': N + 'stjerne', '🌟': N + 'stjerne', '🏅': N + 'merke',
    '🥇': N + 'gull', '🥈': N + 'solv', '🥉': N + 'bronse', '🏆': N + 'pokal', '🎁': N + 'gave',
    '🎉': N + 'feiring', '🧠': N + 'quiz', '🎲': N + 'hendelse', '🎮': N + 'spill', '📅': N + 'kalender',
    '🗓': N + 'kalender', '💡': N + 'tips', '📨': N + 'soknad', '🖨': N + 'skriver', '👥': N + 'elever',
    '📲': N + 'ipad', '🏪': N + 'butikk', '👩‍🏫': N + 'elever', '👩‍🎓': N + 'elever',
    '🏫': N + 'skole', '🪜': N + 'stige', '🚀': N + 'rakett', '💪': N + 'sterk', '🐢': N + 'skilpadde',
    '😕': N + 'usikker', '😮': N + 'overrasket', '🙈': N + 'sjenert',
    '🍕': N + 'restaurant', '👨‍🍳': N + 'kokk', '👛': N + 'lommebok',
    '📚': F + 'book', '🧮': F + 'math'
  };
  // emoji → strekikon: [tegning, fargeklasse]
  var RING = '<circle cx="12" cy="12" r="9"/>';
  var STREK = {
    '✅': [RING + '<path d="M8 12.5l3 3 5-6"/>', 'ok'],
    '❌': [RING + '<path d="M9 9l6 6M15 9l-6 6"/>', 'nei'],
    '⚠': ['<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.4h.01"/>', 'obs'],
    '🚨': ['<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.4h.01"/>', 'nei'],
    'ℹ': [RING + '<path d="M12 11v6M12 7.6h.01"/>', ''],
    '⏳': [RING + '<path d="M12 7v5l3 2"/>', ''],
    '⏱': [RING + '<path d="M12 7v5l3 2"/>', ''],
    '🔒': ['<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>', ''],
    '🔍': ['<circle cx="11" cy="11" r="6"/><path d="M16 16l4.5 4.5"/>', ''],
    '👁': ['<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.5"/>', ''],
    '📌': ['<path d="M12 21s6-5.6 6-10.5a6 6 0 10-12 0C6 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2"/>', ''],
    '➕': ['<path d="M12 5v14M5 12h14"/>', ''],
    '➖': ['<path d="M5 12h14"/>', ''],
    '▶': ['<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>', ''],
    '⏭': ['<path d="M5 5.5v13l9-6.5z" fill="currentColor"/><path d="M18 5v14"/>', ''],
    '🏁': ['<path d="M6 21V4M6 5h11l-2.5 4 2.5 4H6"/>', ''],
    '🔴': ['<circle cx="12" cy="12" r="6" fill="currentColor"/>', 'nei'],
    '🟡': ['<circle cx="12" cy="12" r="6" fill="currentColor"/>', 'obs'],
    '🟢': ['<circle cx="12" cy="12" r="6" fill="currentColor"/>', 'ok'],
    '✖': ['<path d="M6 6l12 12M18 6L6 18"/>', ''],
    '✏': ['<path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19z"/><path d="M14.5 6l3.5 3.5"/>', ''],
    '📝': ['<path d="M4 20l1-4.5L16.5 4 20 7.5 8.5 19z"/><path d="M14.5 6l3.5 3.5"/>', ''],
    '🗑': ['<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13M10 11v6M14 11v6"/>', ''],
    '🔄': ['<path d="M19 12a7 7 0 01-12.5 4.3M5 12a7 7 0 0112.5-4.3"/><path d="M17.5 3.7v4h-4M6.5 20.3v-4h4"/>', ''],
    '💾': ['<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>', ''],
    '⚙': ['<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>', ''],
    '🔧': ['<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>', ''],
    '🔑': ['<circle cx="8" cy="15.5" r="4"/><path d="M11 12.5L19.5 4M16 7.5l2.5 2.5"/>', ''],
    '🔓': ['<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 017.6-1.8"/>', ''],
    '🔐': ['<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>', ''],
    '📄': ['<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/>', ''],
    '🔗': ['<path d="M10 14a4 4 0 005.7 0l3-3A4 4 0 0013 5.3l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3A4 4 0 0011 18.7l1-1"/>', ''],
    '✂': ['<circle cx="6" cy="7" r="2.5"/><circle cx="6" cy="17" r="2.5"/><path d="M8 8.5L20 18M8 15.5L20 6"/>', ''],
    '⏹': ['<rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor"/>', ''],
    '👤': ['<circle cx="12" cy="8" r="4"/><path d="M4.5 20c1-4 4-6 7.5-6s6.5 2 7.5 6"/>', ''],
    '👀': ['<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.5"/>', ''],
    '📺': ['<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 21h6M12 17v4"/>', ''],
    '🌐': [RING + '<path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>', ''],
    '🏷': ['<path d="M3.5 12.5v-8h8l9 9-8 8z"/><circle cx="7.8" cy="8.8" r="1.2"/>', ''],
    '⬛': ['<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2.5v2.5H14zM17.5 17.5H20V20h-2.5zM20 14v.01M14 20v.01"/>', ''],
    '🗂': ['<path d="M3 7.5V19h18V9.5h-9l-2-2z"/><path d="M3 7.5V5.5h6l1.5 2"/>', ''],
    '🔢': ['<path d="M9 4L7.5 20M16.5 4L15 20M4.5 9h15.5M4 15h15.5"/>', ''],
    '↔': ['<path d="M3.5 12h17M7.5 8l-4 4 4 4M16.5 8l4 4-4 4"/>', ''],
    '↩': ['<path d="M9 14l-5-5 5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>', ''],
    '📦': ['<path d="M4 8l8-4 8 4v9l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v9"/>', '']
  };

  // Lengste emojier først, og eventuell variantvelger (U+FE0F) tas med
  var keys = Object.keys(BILDER).concat(Object.keys(STREK)).sort(function (a, b) { return b.length - a.length; });
  var RE = new RegExp('(' + keys.join('|') + ')\\uFE0F?', 'g');
  var HOPP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, SELECT: 1, OPTION: 1, CANVAS: 1, svg: 1 };
  var LAERER = false; // true i lærerportalen (lyst tema)
  // Områder som holdes utenfor. I elevappen 1–4 gjelder det butikk, restaurant, servitør og kjøkken
  // med tilhørende betalingsvinduer: der skal emojiene læreren har valgt til varene vises som før.
  var HOPP_ID = { 'screen-arbeidsplan': 1, 'screen-dag': 1,
    'screen-cashier': 1, 'screen-restaurant': 1, 'screen-servitor': 1, 'screen-kjokken': 1,
    'rest-sum-overlay': 1, 'cashpay-overlay': 1, 'payment-overlay': 1, 'tellebrett-overlay': 1, 'customer-payreq-overlay': 1,
    // lærerportalen 1–4: forhåndsvisning av det som skrives ut til butikken
    'grocery-pdf-content': 1, 'handleliste-content': 1 };

  function utenfor(node) {
    var el = node.nodeType === 1 ? node : node.parentNode;
    while (el && el.nodeType === 1) {
      if (HOPP[el.nodeName] || HOPP_ID[el.id] ||
          (el.classList && (el.classList.contains('mi-av') || el.classList.contains('grocery-emoji')))) return true; // grocery-emoji: varens egen emoji
      el = el.parentNode;
    }
    return false;
  }

  function lagIkon(emoji) {
    if (BILDER[emoji]) {
      var img = document.createElement('img');
      var src = BILDER[emoji];
      img.src = /\.webp$/.test(src) ? src : src + '.webp';
      img.alt = '';
      img.className = 'mi' + (emoji === '🪙' ? ' mi-mynt' : '');
      img.setAttribute('aria-hidden', 'true');
      img.decoding = 'async';
      // Mangler bildet på serveren, vises emojien som før
      // Mangler bildet, vises emojien i stedet. Den pakkes i .mi-av, ellers ville den blitt byttet på nytt i det uendelige.
      img.onerror = function () {
        img.onerror = null;
        if (!img.parentNode) return;
        var s = document.createElement('span'); s.className = 'mi-av'; s.textContent = emoji;
        img.parentNode.replaceChild(s, img);
      };
      return img;
    }
    var s = STREK[emoji];
    var span = document.createElement('span');
    span.className = 'mi-g' + (s[1] ? ' mi-' + s[1] : '');
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = '<svg viewBox="0 0 24 24">' + s[0] + '</svg>';
    return span;
  }

  function byttTekst(t) {
    var txt = t.nodeValue;
    if (!txt || txt.length < 1) return;
    RE.lastIndex = 0;
    if (!RE.test(txt)) return;
    if (utenfor(t)) return;
    if (t.parentNode && t.parentNode.isContentEditable) return;
    RE.lastIndex = 0;
    var frag = document.createDocumentFragment(), sist = 0, m;
    while ((m = RE.exec(txt))) {
      if (m.index > sist) frag.appendChild(document.createTextNode(txt.slice(sist, m.index)));
      frag.appendChild(lagIkon(m[1]));
      sist = m.index + m[0].length;
    }
    if (sist < txt.length) frag.appendChild(document.createTextNode(txt.slice(sist)));
    if (t.parentNode) t.parentNode.replaceChild(frag, t);
  }

  function gaaGjennom(rot) {
    if (rot.nodeType === 3) { byttTekst(rot); return; }
    if (rot.nodeType !== 1 || HOPP[rot.nodeName]) return;
    var w = document.createTreeWalker(rot, NodeFilter.SHOW_TEXT, null), liste = [], n;
    while ((n = w.nextNode())) liste.push(n);
    for (var i = 0; i < liste.length; i++) byttTekst(liste[i]);
  }

  function stil() {
    var st = document.createElement('style');
    st.textContent =
      '.mi{display:inline-block;width:1.3em;height:1.3em;vertical-align:-.3em;object-fit:contain}' +
      '.mi.mi-mynt{width:1.05em;height:1.05em;vertical-align:-.16em}' +
      '.mi-g{display:inline-block;width:1.15em;height:1.15em;vertical-align:-.22em;line-height:0}' +
      '.mi-g svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}' +
      /* ── mørkt tema (elevappens nye design) ── */
      '.nb .mi{filter:drop-shadow(0 0 .6px rgba(255,255,255,.75)) drop-shadow(0 0 1.5px rgba(255,255,255,.35))}' +
      '.nb .mi.mi-mynt{filter:none}' +
      '.nb .mi-ok{color:#8ff0c6}.nb .mi-nei{color:#ffbfa8}.nb .mi-obs{color:#ffd28a}' +
      /* på knapper og lyse flater følger strekikonet tekstfargen */
      '.nb button .mi-g,.nb .nb-btn .mi-g,.nb .nb-chip .mi-g,.nb .fak-chip .mi-g{color:inherit}' +
      /* ikonbokser: fyll boksen i stedet for å følge skriftstørrelsen */
      '.nb .tx-icon .mi,.nb .bud-row-icon .mi{width:28px;height:28px;vertical-align:middle}' +
      '.nb .tx-icon .mi.mi-mynt,.nb .bud-row-icon .mi.mi-mynt{width:24px;height:24px}' +
      '.nb .fak-ikon .mi{width:30px;height:30px;vertical-align:middle}' +
      '.nb .success-emoji .mi,.nb .qr-emoji .mi,.nb .empty-icon .mi{width:1.25em;height:1.25em;vertical-align:middle}' +
      /* ── lyst tema (lærerportalen) ── */
      '.mi-lys .mi-ok{color:#16803c}.mi-lys .mi-nei{color:#c2410c}.mi-lys .mi-obs{color:#b45309}' +
      '.mi-lys button .mi-g,.mi-lys .btn .mi-g,.mi-lys .alert .mi-g,.mi-lys a .mi-g{color:inherit}';
    document.head.appendChild(st);
  }

  function init() {
    var nb = document.body.classList.contains('nb');
    LAERER = !nb && !!(document.getElementById('page-budsjett') || document.getElementById('page-restaurant')); // 5–7 | 1–4
    if (!nb && !LAERER) return; // bare elevappens nye design og lærerportalen
    if (LAERER) {
      document.body.classList.add('mi-lys');
      delete BILDER['🪙']; // lærerportalene bytter mynten selv (se nederst i laererportal57-ny.html og laererportal14-ny.html)
      keys = Object.keys(BILDER).concat(Object.keys(STREK)).sort(function (a, b) { return b.length - a.length; });
      RE = new RegExp('(' + keys.join('|') + ')\\uFE0F?', 'g');
    }
    stil();
    gaaGjennom(document.body);
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'characterData') { byttTekst(m.target); continue; }
        for (var j = 0; j < m.addedNodes.length; j++) gaaGjennom(m.addedNodes[j]);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
