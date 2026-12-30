/* Rebelz staff register backend. Paste this whole file into Apps Script (Code.gs). */

/* Rebelz staff register: shared rules.
 * The same file runs in Google Apps Script (the live backend) and in the
 * browser (preview mode), so the checks are identical in both places.
 */
var STAFF = (function () {
  // Positions are given by Rebelz when a person is approved, not picked by staff.
  var ROLES = {
    seniorlead: 'Senior team leader',
    lead: 'Team leader',
    eventmanager: 'Event manager',
    senior: 'Senior bartender',
    bartender: 'Bartender',
    flair: 'Flair bartender',
    barista: 'Barista',
    helper: 'Bar helper',
    photographer: 'Photographer',
    support: 'Event support team',
    trainee: 'Trainee'
  };
  var TEAMS = { reg: 'Regular team', out: 'Outsourced team' };
  var CITIES = { VJA: 'Vijayawada', VSP: 'Visakhapatnam', HYD: 'Hyderabad', OTH: 'Other city' };
  var RELATIONS = ['Father', 'Mother', 'Brother', 'Sister', 'Spouse', 'Friend', 'Relative', 'Other'];
  var STATUSES = { 'new': 'Waiting for approval', approved: 'Approved', printed: 'Card printed', rejected: 'Rejected', inactive: 'Inactive' };
  var DEFAULTS = {
    open: true,          // registrations open
    minAge: 18,          // youngest age that can register
    barAge: 21,          // age to serve alcohol
    aadhaarDigits: 4,    // 4 = last 4 digits only (recommended), 12 = full number
    maxPerHour: 300,     // safety limit on new registrations
    outEvent: ''         // event name printed on outsourced team cards
  };
  var COLS = ['id', 'token', 'created', 'team', 'agency', 'name', 'phone', 'dob', 'city', 'role', 'emName', 'emRelation', 'emPhone',
    'aadhaar', 'photo', 'aadhaarFront', 'aadhaarBack', 'consent', 'status', 'statusAt', 'note', 'rulesAt', 'photoFit'];

  function err(code, message, extra) {
    var o = { ok: false, error: code, message: message };
    if (extra) for (var k in extra) o[k] = extra[k];
    return o;
  }
  function clean(s, max) {
    s = String(s == null ? '' : s).replace(/[<>\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
    return s.slice(0, max || 80);
  }
  // Indian mobile numbers are stored as 91XXXXXXXXXX.
  function phone(raw) {
    var d = String(raw == null ? '' : raw).replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '0') d = d.slice(1);
    if (d.length === 10 && /^[6-9]/.test(d)) return '91' + d;
    if (d.length === 12 && d.indexOf('91') === 0 && /^[6-9]/.test(d.charAt(2))) return d;
    return '';
  }
  // Today's date in India, as YYYY-MM-DD.
  function todayIST(nowIso) {
    return new Date(Date.parse(nowIso) + 330 * 60000).toISOString().slice(0, 10);
  }
  function age(dob, nowIso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dob || ''))) return -1;
    var t = todayIST(nowIso).split('-').map(Number), b = String(dob).split('-').map(Number);
    var a = t[0] - b[0];
    if (t[1] < b[1] || (t[1] === b[1] && t[2] < b[2])) a--;
    return a;
  }
  function validDate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return false;
    var p = s.split('-').map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
  }
  function image(dataUrl, maxBytes) {
    var s = String(dataUrl || '');
    var m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(s);
    if (!m) return null;
    if (m[2].length * 0.75 > maxBytes) return null;
    return { type: 'image/' + m[1], b64: m[2] };
  }
  // How the admin placed the photo in the card frame: "zoom,x,y" (zoom 0.5 to 3, x and y -50 to 50 percent).
  // New style "c:cx,cy,size,aspect": the circle the admin drew on the full photo
  // (centre as a share of width and height, circle size as a share of width, photo height / width).
  function fit(s) {
    s = String(s || '');
    if (/^c:/.test(s)) {
      var q = s.slice(2).split(',').map(Number);
      if (q.length !== 4 || q.some(function (n) { return !isFinite(n); })) return '';
      var lim = function (n, a, b) { return Math.round(Math.min(b, Math.max(a, n)) * 10000) / 10000; };
      return 'c:' + [lim(q[0], -0.5, 1.5), lim(q[1], -0.5, 1.5), lim(q[2], 0.05, 4), lim(q[3], 0.2, 5)].join(',');
    }
    var p = s.split(',').map(Number);
    if (p.length !== 3 || p.some(function (n) { return !isFinite(n); })) return '';
    var z = Math.min(3, Math.max(0.5, p[0])), x = Math.min(50, Math.max(-50, p[1])), y = Math.min(50, Math.max(-50, p[2]));
    return [Math.round(z * 100) / 100, Math.round(x * 10) / 10, Math.round(y * 10) / 10].join(',');
  }
  function numbered(r) { return /^RBZ-/.test(String(r.id)); }
  function maskAadhaar(a) {
    a = String(a || '');
    if (!a) return '';
    return 'XXXX XXXX ' + a.slice(-4);
  }

  function settings(store) {
    var raw = store.getSettings() || {};
    var s = {};
    for (var k in DEFAULTS) {
      var v = raw[k];
      if (v === undefined || v === null || v === '') { s[k] = DEFAULTS[k]; continue; }
      if (k === 'open') s[k] = !(v === false || /^(false|no)$/i.test(String(v)));
      else if (k === 'outEvent') s[k] = clean(v, 50);
      else s[k] = Number(v) || DEFAULTS[k];
    }
    s.aadhaarDigits = s.aadhaarDigits === 12 ? 12 : 4;
    return s;
  }
  function publicSettings(s) {
    return { open: s.open, minAge: s.minAge, barAge: s.barAge, aadhaarDigits: s.aadhaarDigits };
  }

  // What the admin page gets for each person (no images, Aadhaar masked).
  function adminView(r, nowIso, s) {
    var a = age(r.dob, nowIso);
    return {
      id: r.id, token: r.token, created: r.created, team: r.team, agency: r.agency, name: r.name, phone: r.phone, dob: r.dob, age: a,
      bar: a >= s.barAge, city: r.city, role: r.role, emName: r.emName, emRelation: r.emRelation, emPhone: r.emPhone,
      aadhaar: maskAadhaar(r.aadhaar), photo: r.photo, aadhaarFront: r.aadhaarFront, aadhaarBack: r.aadhaarBack,
      status: r.status, statusAt: r.statusAt, note: r.note, rulesAt: r.rulesAt, photoFit: r.photoFit
    };
  }

  // Regular team: RBZ-VJA-0001. Outsourced team: RBZ-OS-VJA-0001. Numbers never repeat.
  // The last number used is kept in Settings too, so a removed person's number is never given again.
  function nextId(store, list, team, city) {
    var prefix = 'RBZ-' + (team === 'out' ? 'OS-' : '') + city + '-', key = 'last_' + prefix.slice(0, -1);
    var max = Number((store.getSettings() || {})[key]) || 0;
    list.forEach(function (r) {
      if (String(r.id).indexOf(prefix) === 0) max = Math.max(max, Number(String(r.id).slice(prefix.length)) || 0);
    });
    var patch = {}; patch[key] = String(max + 1);
    store.setSettings(patch);
    return prefix + String(max + 1).padStart(4, '0');
  }

  function checkPin(store, pin) {
    if (store.limit('pin', 0) >= 20) return err('locked', 'Too many wrong PINs. Try again in 10 minutes.');
    var good = String(store.getPin() || '');
    if (!good || String(pin == null ? '' : pin).trim() !== good) {
      store.limit('pin', 600);
      return err('pin', 'That PIN is not right.');
    }
    return null;
  }

  function register(store, req, now) {
    var s = settings(store);
    if (!s.open) return err('closed', 'Registrations are closed right now. Please contact the Rebelz office.');
    if (req.website) return { ok: true, id: 'RBZ-OK', name: '' }; // bot trap
    var f = {
      team: req.team === 'out' ? 'out' : 'reg', agency: clean(req.agency, 60),
      name: clean(req.name, 60), phone: phone(req.phone), dob: String(req.dob || ''), city: String(req.city || ''),
      role: '', emName: clean(req.emName, 60), emRelation: clean(req.emRelation, 20),
      emPhone: phone(req.emPhone), aadhaar: String(req.aadhaar || '').replace(/\D/g, '')
    };
    var bad = {};
    if (f.team === 'out' && f.agency.length < 2) bad.agency = 'Write the name of your agency or team leader.';
    if (f.team === 'reg') f.agency = '';
    if (f.name.length < 3) bad.name = 'Write your full name as on your Aadhaar.';
    if (!f.phone) bad.phone = 'Enter a 10-digit mobile number.';
    var a = validDate(f.dob) ? age(f.dob, now) : -1;
    if (a < 0 || a > 75) bad.dob = 'Enter your date of birth.';
    else if (a < s.minAge) bad.dob = 'You need to be ' + s.minAge + ' or older to register.';
    if (!CITIES[f.city]) bad.city = 'Pick the city you work from.';
    if (f.emName.length < 2) bad.emName = 'Enter the name of someone we can call in an emergency.';
    if (RELATIONS.indexOf(f.emRelation) < 0) bad.emRelation = 'Pick how they are related to you.';
    if (!f.emPhone) bad.emPhone = 'Enter their 10-digit mobile number.';
    else if (f.emPhone === f.phone) bad.emPhone = 'This must be someone else\'s number, not yours.';
    if (s.aadhaarDigits === 12) {
      if (!/^[2-9]\d{11}$/.test(f.aadhaar)) bad.aadhaar = 'Enter your 12-digit Aadhaar number.';
    } else {
      f.aadhaar = f.aadhaar.slice(-4);
      if (!/^\d{4}$/.test(f.aadhaar)) bad.aadhaar = 'Enter the last 4 digits of your Aadhaar.';
    }
    var photo = image(req.photo, 1500000), front = image(req.aadhaarFront, 4000000), back = image(req.aadhaarBack, 4000000);
    if (!photo) bad.photo = 'Add a clear photo of your face.';
    if (!front) bad.aadhaarFront = 'Add a photo of the front of your Aadhaar.';
    if (!back) bad.aadhaarBack = 'Add a photo of the back of your Aadhaar.';
    if (req.consent !== true) bad.consent = 'Please tick to agree.';
    if (req.rules !== true) bad.rules = 'Please read the code of conduct and tick to agree.';
    if (Object.keys(bad).length) return err('invalid', 'Please fix the highlighted details.', { fields: bad });

    var list = store.list();
    for (var i = 0; i < list.length; i++) {
      if (list[i].phone === f.phone) {
        return err('duplicate', 'This mobile number is already registered as ' + list[i].id + '. To change your details, contact the Rebelz office.');
      }
    }
    if (store.limit('register', 0) >= s.maxPerHour) return err('busy', 'Too many registrations right now. Please try again in an hour.');
    store.limit('register', 3600);

    // The staff number is given only when the admin approves. Until then a reference code is used.
    var id = 'NEW-' + store.newCode().slice(0, 6);
    while (store.find(id)) id = 'NEW-' + store.newCode().slice(0, 6);
    var slug = id + ' ' + f.name.replace(/[^A-Za-z0-9 ]/g, '');
    var rec = {
      id: id, token: store.newCode(), created: now, team: f.team, agency: f.agency, name: f.name, phone: f.phone, dob: f.dob, city: f.city,
      role: f.role, emName: f.emName, emRelation: f.emRelation, emPhone: f.emPhone, aadhaar: f.aadhaar,
      photo: store.saveFile(slug + ' photo', photo),
      aadhaarFront: store.saveFile(slug + ' Aadhaar front', front),
      aadhaarBack: store.saveFile(slug + ' Aadhaar back', back),
      consent: true, status: 'new', statusAt: now, note: '', rulesAt: now, photoFit: ''
    };
    store.insert(rec);
    return { ok: true, ref: id, team: f.team, name: rec.name, city: CITIES[rec.city], bar: a >= s.barAge };
  }

  var ACTIONS = {
    config: function (store) { return { ok: true, settings: publicSettings(settings(store)) }; },
    register: register,
    verify: function (store, req, now) {
      if (store.limit('verify', 0) >= 600) return err('busy', 'Please try again in a few minutes.');
      store.limit('verify', 600);
      var r = store.find(String(req.id || ''));
      if (!r || !numbered(r) || !req.token || String(req.token) !== String(r.token) || r.status === 'rejected' || r.status === 'new') {
        return err('notfound', 'This card is not in the Rebelz staff register.');
      }
      var s = settings(store);
      return {
        ok: true, id: r.id, team: r.team, agency: r.agency, name: r.name, role: ROLES[r.role] || r.role, city: CITIES[r.city] || r.city,
        bar: age(r.dob, now) >= s.barAge, active: r.status !== 'inactive', photo: store.readFile(r.photo), photoFit: r.photoFit
      };
    },
    login: function (store, req) {
      var bad = checkPin(store, req.pin);
      return bad || { ok: true };
    },
    list: function (store, req, now) {
      var bad = checkPin(store, req.pin);
      if (bad) return bad;
      var s = settings(store);
      return { ok: true, settings: s, staff: store.list().map(function (r) { return adminView(r, now, s); }) };
    },
    photos: function (store, req) {
      var bad = checkPin(store, req.pin);
      if (bad) return bad;
      var ids = (req.ids || []).slice(0, 25), out = {};
      ids.forEach(function (fid) { out[fid] = store.readFile(String(fid)); });
      return { ok: true, photos: out };
    },
    update: function (store, req, now) {
      var bad = checkPin(store, req.pin);
      if (bad) return bad;
      var r = store.find(String(req.id || ''));
      if (!r) return err('notfound', 'That person is not in the register.');
      var p = req.patch || {}, patch = {};
      if (p.role !== undefined) { if (p.role && !ROLES[p.role]) return err('invalid', 'Unknown position.'); patch.role = p.role; }
      if (p.status !== undefined && p.status !== r.status) {
        if (!STATUSES[p.status]) return err('invalid', 'Unknown status.');
        if (p.status === 'approved' && !numbered(r)) return err('invalid', 'Use Approve to approve someone.');
        if ((p.status === 'printed' || p.status === 'inactive') && !numbered(r)) return err('invalid', 'Approve this person first.');
        patch.status = p.status; patch.statusAt = now;
      }
      if (p.photoFit !== undefined) patch.photoFit = fit(p.photoFit);
      if (p.team !== undefined) { if (!TEAMS[p.team]) return err('invalid', 'Unknown team.'); patch.team = p.team; }
      if (p.agency !== undefined) patch.agency = clean(p.agency, 60);
      if (p.note !== undefined) patch.note = clean(p.note, 300);
      if (p.name !== undefined) { var n = clean(p.name, 60); if (n.length < 3) return err('invalid', 'Name is too short.'); patch.name = n; }
      store.update(r.id, patch);
      return { ok: true };
    },
    bulkStatus: function (store, req, now) {
      var bad = checkPin(store, req.pin);
      if (bad) return bad;
      if (req.status !== 'printed' && req.status !== 'approved') return err('invalid', 'Unknown status.');
      (req.ids || []).forEach(function (id) {
        var r = store.find(String(id));
        if (r && numbered(r) && r.status !== req.status) store.update(r.id, { status: req.status, statusAt: now });
      });
      return { ok: true };
    },
    // Approve: give the position, set the photo, and only now create the staff number.
    approve: function (store, req, now) {
      var bad = checkPin(store, req.pin);
      if (bad) return bad;
      var r = store.find(String(req.id || ''));
      if (!r) return err('notfound', 'That person is not in the register.');
      var p = req.patch || {};
      var team = p.team === 'out' || p.team === 'reg' ? p.team : r.team;
      var role = p.role !== undefined ? p.role : r.role;
      if (!ROLES[role]) return err('invalid', 'Give a position before approving.');
      var patch = { team: team, role: role, status: 'approved', statusAt: now };
      if (p.agency !== undefined) patch.agency = clean(p.agency, 60);
      if (p.note !== undefined) patch.note = clean(p.note, 300);
      if (p.photoFit !== undefined) patch.photoFit = fit(p.photoFit);
      if (!numbered(r) || (team === 'out') !== /^RBZ-OS-/.test(r.id)) patch.id = nextId(store, store.list(), team, r.city);
      store.update(r.id, patch);
      return { ok: true, id: patch.id || r.id };
    },
    reject: function (store, req, now) {
      var bad = checkPin(store, req.pin);
      if (bad) return bad;
      var r = store.find(String(req.id || ''));
      if (!r) return err('notfound', 'That person is not in the register.');
      var patch = { status: 'rejected', statusAt: now };
      if (req.note !== undefined) patch.note = clean(req.note, 300);
      store.update(r.id, patch);
      return { ok: true };
    },
    // Admin swaps the face photo, for example when the one sent is not good enough for the card.
    setPhoto: function (store, req) {
      var bad = checkPin(store, req.pin);
      if (bad) return bad;
      var r = store.find(String(req.id || ''));
      if (!r) return err('notfound', 'That person is not in the register.');
      var img = image(req.photo, 1500000);
      if (!img) return err('invalid', 'That photo could not be used.');
      var fid = store.saveFile(r.id + ' ' + r.name.replace(/[^A-Za-z0-9 ]/g, '') + ' photo', img);
      if (r.photo) store.trashFile(r.photo);
      store.update(r.id, { photo: fid, photoFit: '' });
      return { ok: true, photo: fid };
    },
    remove: function (store, req) {
      var bad = checkPin(store, req.pin);
      if (bad) return bad;
      var r = store.find(String(req.id || ''));
      if (!r) return err('notfound', 'That person is not in the register.');
      [r.photo, r.aadhaarFront, r.aadhaarBack].forEach(function (f) { if (f) store.trashFile(f); });
      store.remove(r.id);
      return { ok: true };
    },
    setEvent: function (store, req) {
      var bad = checkPin(store, req.pin);
      if (bad) return bad;
      store.setSettings({ outEvent: clean(req.event, 50) });
      return { ok: true };
    },
    setOpen: function (store, req) {
      var bad = checkPin(store, req.pin);
      if (bad) return bad;
      store.setSettings({ open: req.open ? 'TRUE' : 'FALSE' });
      return { ok: true };
    }
  };

  function handle(store, req, now) {
    var fn = ACTIONS[req && req.action];
    if (!fn) return err('unknown', 'Unknown request.');
    return fn(store, req, now);
  }

  return {
    ROLES: ROLES, TEAMS: TEAMS, CITIES: CITIES, RELATIONS: RELATIONS, STATUSES: STATUSES, DEFAULTS: DEFAULTS, COLS: COLS,
    handle: handle, phone: phone, age: age, todayIST: todayIST, maskAadhaar: maskAadhaar, fit: fit
  };
})();

/* ---------- Google Sheet and Drive storage (live backend) ---------- */

var SHEET_STAFF = 'Staff';
var SHEET_SETTINGS = 'Settings';
var HEADERS = ['Staff ID or reference', 'Card code', 'Registered at', 'Team', 'Agency', 'Full name', 'Mobile', 'Date of birth', 'City', 'Role',
  'Emergency contact', 'Relation', 'Emergency mobile', 'Aadhaar', 'Photo file', 'Aadhaar front file', 'Aadhaar back file',
  'Agreed to terms', 'Status', 'Status changed', 'Note', 'Agreed to code of conduct at', 'Photo position', 'Age', 'Crew'];

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('Run setup first.');
  return sh;
}
function safeCell_(v) {
  if (v === true) return 'Yes';
  if (v === false) return 'No';
  v = v == null ? '' : String(v);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}
function toCell_(col, v) {
  if (col === 'team') return v === 'out' ? 'Outsourced' : 'Regular';
  return safeCell_(v);
}
function fromCell_(col, v) {
  if (col === 'team') return String(v) === 'Outsourced' ? 'out' : 'reg';
  if (v instanceof Date) {
    v = col === 'dob'
      ? Utilities.formatDate(v, 'Asia/Kolkata', 'yyyy-MM-dd')
      : Utilities.formatDate(v, 'Asia/Kolkata', "yyyy-MM-dd'T'HH:mm:ss");
  }
  v = v == null ? '' : String(v);
  if (col === 'consent') return v === 'Yes';
  return v;
}
function readSettingsMap_() {
  var vals = sheet_(SHEET_SETTINGS).getDataRange().getValues();
  var map = {};
  for (var i = 1; i < vals.length; i++) {
    var k = String(vals[i][0] || '').trim();
    if (k) map[k] = vals[i][1];
  }
  return map;
}
function folder_() {
  var id = String(readSettingsMap_().folder_id || '');
  if (!id) throw new Error('Run setup first.');
  return DriveApp.getFolderById(id);
}
// The last two columns (Age in X, Crew in Y) are formulas so the sheet stays right as people get older.
function formulas_(row) {
  return ['=IF(H' + row + '="","",DATEDIF(DATEVALUE(H' + row + '),TODAY(),"Y"))',
    '=IF(X' + row + '="","",IF(X' + row + '>=21,"Bar crew 21+","Mocktail crew"))'];
}

var SheetStore = {
  _rows: null,
  _load: function () {
    if (this._rows) return this._rows;
    var vals = sheet_(SHEET_STAFF).getDataRange().getValues();
    var cols = STAFF.COLS, rows = [];
    for (var i = 1; i < vals.length; i++) {
      if (!vals[i][0]) continue;
      var o = { _row: i + 1 };
      for (var c = 0; c < cols.length; c++) o[cols[c]] = fromCell_(cols[c], vals[i][c]);
      rows.push(o);
    }
    this._rows = rows;
    return rows;
  },
  _copy: function (r) { var o = {}; STAFF.COLS.forEach(function (c) { o[c] = r[c]; }); return o; },
  getSettings: function () { return readSettingsMap_(); },
  setSettings: function (patch) {
    var sh = sheet_(SHEET_SETTINGS), vals = sh.getDataRange().getValues();
    for (var k in patch) {
      var found = false;
      for (var i = 1; i < vals.length; i++) {
        if (String(vals[i][0]).trim() === k) { sh.getRange(i + 1, 2).setValue(String(patch[k])); found = true; break; }
      }
      if (!found) sh.appendRow([k, String(patch[k])]);
    }
  },
  getPin: function () { return String(readSettingsMap_().admin_pin || ''); },
  list: function () { var self = this; return this._load().map(function (r) { return self._copy(r); }); },
  find: function (id) {
    var rows = this._load();
    for (var i = 0; i < rows.length; i++) if (rows[i].id === id) return this._copy(rows[i]);
    return null;
  },
  insert: function (rec) {
    var sh = sheet_(SHEET_STAFF);
    var row = sh.getLastRow() + 1;
    var line = STAFF.COLS.map(function (c) { return toCell_(c, rec[c]); }).concat(formulas_(row));
    sh.getRange(row, 1, 1, line.length).setValues([line]);
    this._rows = null;
  },
  update: function (id, patch) {
    var rows = this._load();
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].id !== id) continue;
      for (var k in patch) rows[i][k] = patch[k];
      var line = STAFF.COLS.map(function (c) { return toCell_(c, rows[i][c]); });
      sheet_(SHEET_STAFF).getRange(rows[i]._row, 1, 1, line.length).setValues([line]);
      return;
    }
  },
  remove: function (id) {
    var rows = this._load();
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].id === id) { sheet_(SHEET_STAFF).deleteRow(rows[i]._row); this._rows = null; return; }
    }
  },
  saveFile: function (name, img) {
    var ext = img.type.split('/')[1].replace('jpeg', 'jpg');
    var blob = Utilities.newBlob(Utilities.base64Decode(img.b64), img.type, name + '.' + ext);
    return folder_().createFile(blob).getId();
  },
  readFile: function (id) {
    if (!id) return '';
    try {
      var b = DriveApp.getFileById(id).getBlob();
      return 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes());
    } catch (e) { return ''; }
  },
  trashFile: function (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) {} },
  newCode: function () {
    var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', out = '';
    while (out.length < 8) {
      var hex = Utilities.getUuid().replace(/-/g, '');
      for (var i = 0; i + 1 < hex.length && out.length < 8; i += 2) {
        var b = parseInt(hex.substr(i, 2), 16);
        if (b < 224) out += abc.charAt(b % 32);
      }
    }
    return out;
  },
  // ttl > 0: count one more hit for ttl seconds and return the count. ttl = 0: just read it.
  limit: function (key, ttl) {
    var cache = CacheService.getScriptCache();
    var n = Number(cache.get('lim_' + key) || 0);
    if (ttl > 0) { n++; cache.put('lim_' + key, String(n), ttl); }
    return n;
  }
};

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try { lock.waitLock(25000); } catch (x) {
    return json_({ ok: false, error: 'busy', message: 'Lots of people are registering right now. Please try again in a moment.' });
  }
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    SheetStore._rows = null;
    return json_(STAFF.handle(SheetStore, req, new Date().toISOString()));
  } catch (x) {
    console.error(x);
    return json_({ ok: false, error: 'server', message: 'Something went wrong. Please try again.' });
  } finally {
    lock.releaseLock();
  }
}

function doGet() { return json_({ ok: true, message: 'Rebelz staff register is running.' }); }

/**
 * Run this once from the Apps Script editor (pick "setup", press Run).
 * It makes the Staff and Settings tabs, a private Drive folder for photos and
 * Aadhaar images, and your admin PIN.
 */
function setup() {
  var ss = ss_();
  var st = ss.getSheetByName(SHEET_STAFF) || ss.insertSheet(SHEET_STAFF);
  if (st.getLastRow() === 0) st.appendRow(HEADERS);
  st.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#111111').setFontColor('#d4af37');
  st.setFrozenRows(1);
  st.getRange(1, 1, st.getMaxRows(), STAFF.COLS.length).setNumberFormat('@');

  var se = ss.getSheetByName(SHEET_SETTINGS) || ss.insertSheet(SHEET_SETTINGS);
  if (se.getLastRow() === 0) se.appendRow(['Setting', 'Value']);
  se.getRange(1, 1, 1, 2).setFontWeight('bold').setBackground('#111111').setFontColor('#d4af37');
  se.getRange(1, 2, se.getMaxRows(), 1).setNumberFormat('@');
  var have = readSettingsMap_(), add = [];
  for (var k in STAFF.DEFAULTS) if (have[k] === undefined) add.push([k, String(STAFF.DEFAULTS[k])]);
  if (!have.admin_pin) {
    var pin = '';
    while (pin.length < 8) pin += String(parseInt(Utilities.getUuid().replace(/-/g, '').slice(0, 8), 16) % 10);
    add.push(['admin_pin', pin]);
  }
  if (!have.folder_id) {
    var folder = DriveApp.createFolder('Rebelz staff documents (private)');
    folder.setDescription('Staff photos and Aadhaar images from the Rebelz staff register. Do not share this folder.');
    add.push(['folder_id', folder.getId()]);
  }
  if (add.length) se.getRange(se.getLastRow() + 1, 1, add.length, 2).setValues(add);
  var def = ss.getSheetByName('Sheet1');
  if (def && def.getLastRow() === 0 && ss.getSheets().length > 2) ss.deleteSheet(def);
  Logger.log('Setup done. Admin PIN: ' + SheetStore.getPin() + ' (also in the Settings tab).');
}
