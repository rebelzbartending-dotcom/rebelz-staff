/* Shared helpers for the registration, admin and card-check pages. */
(function () {
  var C = window.RBZ_STAFF_CONFIG || {};
  var DEMO = !C.API_URL;
  var KEY = 'rbz_staff_demo_v4';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ---------- Preview mode: a pretend backend kept in this browser ---------- */
  var memory = null;
  function seed() {
    var people = [
      ['reg', '', 'Ravi Teja', 'seniorlead', 'VJA', '1996-04-12', 'Lakshmi Devi', 'Mother', 'approved'],
      ['reg', '', 'Sravani K', 'bartender', 'VJA', '2001-09-03', 'Kiran K', 'Brother', 'printed'],
      ['reg', '', 'Arjun Reddy', 'lead', 'VJA', '1998-01-22', 'Swathi R', 'Spouse', 'approved'],
      ['reg', '', 'Karthik V', '', 'VSP', '2000-11-30', 'Venkat V', 'Father', 'new'],
      ['reg', '', 'Divya Sree', '', 'VSP', '2006-02-14', 'Padma S', 'Mother', 'new'],
      ['reg', '', 'Sai Kiran', '', 'VJA', '2007-06-08', 'Ramesh K', 'Father', 'new'],
      ['out', 'Sai Events crew', 'Meghana P', 'helper', 'VJA', '2006-08-19', 'Suresh P', 'Father', 'approved'],
      ['out', 'Sai Events crew', 'Pavan Kalyan', '', 'VJA', '1999-03-27', 'Anil K', 'Brother', 'new'],
      ['out', 'Coastal Hospitality', 'Naveen Babu', '', 'VSP', '1997-12-05', 'Rani B', 'Spouse', 'new'],
      ['out', 'Coastal Hospitality', 'Lahari S', '', 'VSP', '2005-10-11', 'Srinivas S', 'Father', 'rejected']
    ];
    var counters = {}, t0 = Date.UTC(2026, 11, 29, 4, 0, 0);
    var settings = {};
    var staff = people.map(function (x, i) {
      var key = (x[0] === 'out' ? 'OS-' : '') + x[4], done = x[8] === 'approved' || x[8] === 'printed';
      if (done) { counters[key] = (counters[key] || 0) + 1; settings['last_RBZ-' + key] = String(counters[key]); }
      var t = new Date(t0 + i * 53 * 60000).toISOString();
      return {
        id: done ? 'RBZ-' + key + '-' + String(counters[key]).padStart(4, '0') : 'NEW-DEMO' + String.fromCharCode(65 + i) + 'Q', token: 'DEMO' + (1000 + i), created: t,
        team: x[0], agency: x[1], name: x[2], phone: '9190000' + String(10000 + i * 41).slice(-5), dob: x[5], city: x[4], role: x[3],
        emName: x[6], emRelation: x[7], emPhone: '9191000' + String(20000 + i * 37).slice(-5), aadhaar: String(1000 + i * 731).slice(-4),
        photo: 'demo:' + i, aadhaarFront: 'demo-doc', aadhaarBack: 'demo-doc', consent: true, status: x[8], statusAt: t, note: x[8] === 'rejected' ? 'Photo not clear' : '', rulesAt: t, photoFit: ''
      };
    });
    return { settings: settings, pin: '2468', staff: staff, files: {}, lim: {} };
  }
  function readDemo() {
    if (memory) return memory;
    try { memory = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { memory = null; }
    if (!memory || !memory.staff) memory = seed();
    return memory;
  }
  function saveDemo() { try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch (e) {} }
  function resetDemo() { memory = seed(); saveDemo(); }
  function demoStore() {
    var st = readDemo();
    function copy(r) { return Object.assign({}, r); }
    return {
      getSettings: function () { return st.settings; },
      setSettings: function (p) { for (var k in p) st.settings[k] = p[k]; },
      getPin: function () { return st.pin; },
      list: function () { return st.staff.map(copy); },
      find: function (id) { for (var i = 0; i < st.staff.length; i++) if (st.staff[i].id === id) return copy(st.staff[i]); return null; },
      insert: function (r) { st.staff.push(copy(r)); },
      update: function (id, p) { st.staff.forEach(function (r) { if (r.id === id) Object.assign(r, p); }); },
      remove: function (id) { st.staff = st.staff.filter(function (r) { return r.id !== id; }); },
      // Preview keeps the face photo only; Aadhaar images are not kept in the browser.
      saveFile: function (name, img) {
        if (/Aadhaar/.test(name)) return 'demo-doc';
        var id = 'f' + Date.now() + Math.random().toString(36).slice(2, 6);
        st.files[id] = 'data:' + img.type + ';base64,' + img.b64;
        return id;
      },
      readFile: function (id) {
        if (!id) return '';
        if (/^demo:/.test(id)) return window.RBZ_DEMO_PHOTO ? RBZ_DEMO_PHOTO(Number(id.slice(5))) : '';
        return st.files[id] || '';
      },
      trashFile: function (id) { delete st.files[id]; },
      newCode: function () {
        var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', a = new Uint8Array(8), out = '';
        crypto.getRandomValues(a);
        for (var i = 0; i < 8; i++) out += abc.charAt(a[i] % 32);
        return out;
      },
      limit: function (k, ttl) { if (k === 'register' || k === 'verify') return 0; st.lim[k] = (st.lim[k] || 0) + (ttl > 0 ? 1 : 0); return st.lim[k]; }
    };
  }

  /* ---------- Talking to the backend ---------- */
  function api(action, data) {
    var body = Object.assign({}, data || {}, { action: action });
    if (DEMO) {
      return sleep(300).then(function () {
        var res = STAFF.handle(demoStore(), body, new Date().toISOString());
        saveDemo();
        return JSON.parse(JSON.stringify(res));
      });
    }
    return fetch(C.API_URL, { method: 'POST', body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .catch(function () { return { ok: false, error: 'network', message: 'Could not connect. Check your internet and try again.' }; });
  }

  /* ---------- Pictures: shrink on the phone before sending ---------- */
  function loadImage(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { res(img); setTimeout(function () { URL.revokeObjectURL(url); }, 1000); };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('That file is not a picture we can read. Try a JPG or PNG photo.')); };
      img.src = url;
    });
  }
  // Face photo: cropped to 3:4 portrait, 600 x 800.
  function facePhoto(file) {
    return loadImage(file).then(function (img) {
      var w = img.naturalWidth, h = img.naturalHeight, tw = 600, th = 800;
      var sw = w, sh = w * th / tw;
      if (sh > h) { sh = h; sw = h * tw / th; }
      var sx = (w - sw) / 2, sy = Math.max(0, (h - sh) * 0.3);
      var c = document.createElement('canvas'); c.width = tw; c.height = th;
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, tw, th);
      x.drawImage(img, sx, sy, sw, sh, 0, 0, tw, th);
      return c.toDataURL('image/jpeg', 0.85);
    });
  }
  // Document photo: longest side 1600px.
  function docPhoto(file) {
    return loadImage(file).then(function (img) {
      var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, 1600 / Math.max(w, h));
      var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.8);
    });
  }

  function fmtPhone(d) {
    d = String(d || '');
    if (d.length === 12 && d.indexOf('91') === 0) return '+91 ' + d.slice(2, 7) + ' ' + d.slice(7);
    return d ? '+' + d : '';
  }
  function fmtDate(iso) {
    if (!iso) return '';
    var d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T00:00:00') : new Date(iso);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function base() {
    var h = location.href.split('#')[0].split('?')[0];
    return h.slice(0, h.lastIndexOf('/') + 1);
  }
  function siteUrl(page) { return (C.SITE_URL ? C.SITE_URL.replace(/\/?$/, '/') : base()) + (page || ''); }

  function demoBanner(text) {
    if (!DEMO) return;
    var d = document.createElement('div');
    d.className = 'demo';
    var pages = [['index.html', 'Regular form'], ['outsourced.html', 'Outsourced form'], ['admin.html', 'Register and cards'], ['sample.html', 'Sample cards']];
    d.innerHTML = '<span>' + esc(text) + '</span><span>Preview pages: ' + pages.map(function (p) {
      return '<a href="' + p[0] + '">' + p[1] + '</a>';
    }).join(' · ') + '</span>';
    document.body.insertBefore(d, document.body.firstChild);
  }

  window.STAFF_APP = {
    C: C, DEMO: DEMO, api: api, esc: esc, facePhoto: facePhoto, docPhoto: docPhoto, fmtPhone: fmtPhone, fmtDate: fmtDate,
    siteUrl: siteUrl, demoBanner: demoBanner, resetDemo: resetDemo
  };
})();
