/* Rebelz staff ID card: front and back, drawn in HTML so it prints sharp.
 * Card design is 54 x 85.6 units, portrait. RBZ_CARD.cw widens it (in the same units) for bigger badges;
 * the height always stays 85.6 and the print page scales the units to millimetres.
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
    f = String(f || '');
    if (/^c:/.test(f)) {
      var c = f.slice(2).split(',').map(Number);
      if (c.length !== 4 || c.some(isNaN) || c[2] <= 0) return '';
      var w = 100 / c[2];
      return ' style="position:absolute;max-width:none;object-fit:fill;transform:none;width:' + w.toFixed(3) + '%;height:auto;left:' +
        (50 - c[0] * w).toFixed(3) + '%;top:' + (50 - c[1] * c[3] * w).toFixed(3) + '%"';
    }
    var v = f.split(',').map(Number);
    if (v.length !== 3 || v.some(isNaN)) return '';
    return ' style="transform:translate(' + v[1] + '%,' + v[2] + '%) scale(' + v[0] + ')"';
  }
  function photo(p) {
    if (p.blank) return '<span class="bt"><b>BAR</b><b>TEAM</b></span>';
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
      '<circle cx="50" cy="50" r="38.9" fill="none" stroke="' + (out ? '#d4af37' : '#2a1b0c') + '" stroke-width=".8"/></svg>';
  }

  // Sun rays behind the whole card, drawn as shapes so they print cleanly.
  var rayN = 0;
  function cw() { var w = Number(window.RBZ_CARD && window.RBZ_CARD.cw); return w > 40 && w < 120 ? Math.round(w * 100) / 100 : 54; }
  function wStyle() { var w = cw(); return w === 54 ? '' : ' style="--cw:' + w + '"'; }
  function rays(out) {
    var W = cw(), id = 'rg' + (++rayN), cx = W / 2, cy = 34, R = 120, n = 36, d = '';
    for (var i = 0; i < n; i++) {
      var a1 = (i * 2) * Math.PI / n, a2 = (i * 2 + 1) * Math.PI / n;
      d += 'M' + cx + ' ' + cy + 'L' + (cx + R * Math.cos(a1)).toFixed(1) + ' ' + (cy + R * Math.sin(a1)).toFixed(1) +
        'L' + (cx + R * Math.cos(a2)).toFixed(1) + ' ' + (cy + R * Math.sin(a2)).toFixed(1) + 'Z';
    }
    var ray = out ? 'rgba(169,82,31,.09)' : 'rgba(232,181,42,.10)';
    return '<svg class="rays" viewBox="0 0 ' + W + ' 85.6" preserveAspectRatio="none" aria-hidden="true">' +
      (out ? '' : '<defs><radialGradient id="' + id + '" cx="' + cx + '" cy="' + cy + '" r="26" gradientUnits="userSpaceOnUse">' +
        '<stop offset="0" stop-color="#e8b52a" stop-opacity=".30"/><stop offset="1" stop-color="#e8b52a" stop-opacity="0"/></radialGradient></defs>' +
        '<rect width="' + W + '" height="85.6" fill="url(#' + id + ')"/>') +
      '<path d="' + d + '" fill="' + ray + '"/></svg>';
  }

  // The ribbon names the team: bar staff are Bar crew, the rest get their own team name.
  var CREW = { eventmanager: 'Event management', photographer: 'Photography team', support: 'Event support team' };
  function front(p) {
    var out = p.team === 'out';
    var len = String(p.name || '').length;
    return '<div class="idc front ' + (out ? 'out' : 'reg') + '"' + wStyle() + '>' + rays(out) +
      '<div class="head">' + logo() + '<div class="bnd"><b>Rebelz</b><span>Bartending Services</span></div></div>' +
      '<div class="medal">' + burst(out) + '<div class="pic">' + photo(p) + '</div></div>' +
      (p.blank ? '<div class="who"><div class="rl">Rebelz event crew</div><div class="ev">Event partner</div><div class="vt">Valid for this event only</div></div>' :
      '<div class="who"><div class="nm' + (len > 22 ? ' xlong' : len > 14 ? ' long' : '') + '">' + esc(p.name) + '</div>' +
      '<div class="rl">' + [p.roleLabel, p.cityLabel].filter(Boolean).map(esc).join(' · ') + '</div>' +
      (out ? '<div class="ev">' + esc(p.event ? p.event : 'Event partner') + '</div>' : '') +
      '<div class="num">' + esc(p.id) + '</div></div>') +
      '<div class="strip"><span>' + esc(CREW[p.role] || 'Bar crew') + '</span></div></div>';
  }

  function back(p) {
    var out = p.team === 'out';
    // Gold ink on the black regular card, dark ink on the ivory outsourced card.
    var sig = out ? C.SIGNATURE : (C.SIGNATURE_LIGHT || C.SIGNATURE);
    var em = C.EMERGENCY_PHONE
      ? '<div class="emg"><small>In an emergency, call Rebelz</small><b>' + esc(C.EMERGENCY_PHONE) + '</b></div>' : '';
    var who = out
      ? '<div class="sec small">Outsourced staff' + (p.agency ? ' through ' + esc(p.agency) : '') +
        (p.event ? ', for ' + esc(p.event) + ' only' : ', for this event only') + '.</div>'
      : '<div class="sec small">This card belongs to Rebelz. If found, please return it.</div>';
    return '<div class="idc back ' + (out ? 'out' : 'reg') + (p.name && !p.blank ? ' hasholder' : '') + '"' + wStyle() + '>' + rays(out) +
      '<div class="bhead">' + logo() + '<div><b>' + esc(C.COMPANY || 'Rebelz Events and Promotion Pvt Ltd') + '</b><i class="mot">Think of party, think of us</i></div></div>' +
      em +
      (p.blank ? '<div class="hold big"><small>Card holder</small><b>Rebelz bar team</b><span>Event card, valid for this event only</span></div>' +
        '<div class="sec small">This card belongs to Rebelz. If found, please return it.</div>' :
      '<div class="qr">' + qrSvg(verifyUrl(p)) + '<span>Scan to check this card</span></div>' +
      (p.name ? '<div class="hold"><small>Card holder</small><b>' + esc(p.name) + '</b><span>' + esc(p.id) + '</span></div>' : '') +
      who) +
      '<div class="foot"><div class="sign">' +
      (sig ? '<img src="' + esc(sig) + '" alt="Signature">' : '<span class="blank"></span>') +
      '<small>Authorised signatory</small></div></div>' +
      (C.WEBSITE ? '<div class="web">' + esc(C.WEBSITE) + '</div>' : '') +
      '</div>';
  }

  window.RBZ_CARD = { cw: 54, front: front, back: back, verifyUrl: verifyUrl, qrSvg: qrSvg, fmtPhone: fmtPhone, esc: esc };
})();
