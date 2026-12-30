/* Rebelz staff ID card: front and back, drawn in HTML so it prints sharp.
 * Card size is the standard ID / bank card size, 54 x 85.6 mm, portrait.
 * Every size inside is in em, and 1em = 1mm when printed.
 */
(function () {
  var C = window.RBZ_STAFF_CONFIG || {};
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtPhone(d) {
    d = String(d || '');
    if (d.length === 12 && d.indexOf('91') === 0) return '+91 ' + d.slice(2, 7) + ' ' + d.slice(7);
    return d ? '+' + d : '';
  }
  function base() {
    if (C.SITE_URL) return C.SITE_URL.replace(/\/?$/, '/');
    var h = location.href.split('#')[0].split('?')[0];
    return h.slice(0, h.lastIndexOf('/') + 1);
  }
  function verifyUrl(p) { return base() + 'verify.html#' + encodeURIComponent(p.id) + '.' + encodeURIComponent(p.token || ''); }
  function qrSvg(text) {
    if (typeof qrcode !== 'function') return '';
    var q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    var n = q.getModuleCount(), d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + c + ' ' + r + 'h1v1h-1z';
    return '<svg viewBox="-2 -2 ' + (n + 4) + ' ' + (n + 4) + '" shape-rendering="crispEdges" aria-label="Card check QR code">' +
      '<rect x="-2" y="-2" width="' + (n + 4) + '" height="' + (n + 4) + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  function logo(cls) { return '<img class="' + (cls || 'lg') + '" src="' + (C.LOGO || 'assets/logo-badge.png') + '" alt="Rebelz Bartending">'; }
  // photoFit "zoom,x,y" is how the admin placed the photo in the frame.
  function fitStyle(f) {
    var v = String(f || '').split(',').map(Number);
    if (v.length !== 3 || v.some(isNaN)) return '';
    return ' style="transform:translate(' + v[1] + '%,' + v[2] + '%) scale(' + v[0] + ')"';
  }
  function photo(p) {
    return p.photoUrl
      ? '<img src="' + esc(p.photoUrl) + '" alt=""' + fitStyle(p.photoFit) + '>'
      : '<span class="nopic">Photo</span>';
  }
  // The sunburst from the Rebelz badge, drawn behind the photo.
  var burstN = 0;
  function burst(out) {
    var pts = [], n = 18, id = 'bg' + (++burstN);
    for (var i = 0; i < n * 2; i++) {
      var a = Math.PI * i / n - Math.PI / 2, r = i % 2 ? 43 : 50;
      pts.push((50 + r * Math.cos(a)).toFixed(2) + ',' + (50 + r * Math.sin(a)).toFixed(2));
    }
    var g = out ? ['#3a2a1a', '#1b1813'] : ['#f6c93a', '#a9521f'];
    return '<svg class="sun" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="' + g[0] + '"/><stop offset="1" stop-color="' + g[1] + '"/></linearGradient></defs>' +
      '<polygon points="' + pts.join(' ') + '" fill="url(#' + id + ')"/>' +
      '<circle cx="50" cy="50" r="39.5" fill="none" stroke="' + (out ? '#d4af37' : '#2a1b0c') + '" stroke-width=".8"/></svg>';
  }

  function front(p) {
    var out = p.team === 'out';
    var strip = '<div class="strip bar"><span>Bar crew</span></div>';
    return '<div class="idc front ' + (out ? 'out' : 'reg') + '">' +
      '<div class="head">' + logo() + '<div class="brand"><b>Rebelz</b><span>Bartending</span></div>' +
      '<div class="tag">' + (out ? 'Event<br>partner' : 'Team<br>Rebelz') + '</div></div>' +
      '<div class="medal">' + burst(out) + '<div class="pic">' + photo(p) + '</div></div>' +
      '<div class="who"><div class="nm' + (String(p.name).length > 24 ? ' xlong' : String(p.name).length > 15 ? ' long' : '') + '">' + esc(p.name) + '</div>' +
      '<div class="rl">' + [p.roleLabel, p.cityLabel].filter(Boolean).map(esc).join(' · ') + '</div>' +
      (out && p.agency ? '<div class="ag">Through ' + esc(p.agency) + '</div>' : '') +
      '<div class="num">' + esc(p.id) + '</div></div>' + strip + '</div>';
  }

  function back(p) {
    var out = p.team === 'out';
    // Gold ink on the black regular card, dark ink on the ivory outsourced card.
    var sig = out ? C.SIGNATURE : (C.SIGNATURE_LIGHT || C.SIGNATURE);
    var em = p.emName ? '<div class="sec"><small>In an emergency call</small><b>' + esc(p.emName) +
      (p.emRelation ? ' <i>(' + esc(p.emRelation) + ')</i>' : '') + '</b><b>' + esc(fmtPhone(p.emPhone)) + '</b></div>' : '';
    return '<div class="idc back ' + (out ? 'out' : 'reg') + '">' +
      '<div class="bhead">' + logo() + '<div><b>' + esc(C.COMPANY || 'Rebelz Events and Promotion Pvt Ltd') + '</b><i class="mot">Think of party, think of us</i></div></div>' +
      em +
      '<div class="qr">' + qrSvg(verifyUrl(p)) + '<span>Scan to check this card</span></div>' +
      '<div class="sec small">' +
      (out ? 'Outsourced staff working at Rebelz events. ' : '') +
      'This card belongs to Rebelz. If found, please return it' + (C.OFFICE_PHONE ? ' or call ' + esc(C.OFFICE_PHONE) : '') + '.</div>' +
      '<div class="foot"><div class="sign">' +
      (sig ? '<img src="' + esc(sig) + '" alt="Signature">' : '<span class="blank"></span>') +
      '<small>Authorised signatory</small></div></div>' +
      (C.WEBSITE ? '<div class="web">' + esc(C.WEBSITE) + '</div>' : '') +
      '</div>';
  }

  window.RBZ_CARD = { front: front, back: back, verifyUrl: verifyUrl, qrSvg: qrSvg, fmtPhone: fmtPhone, esc: esc };
})();
