// phone.js - ο ΛΜΧ4 στο κινητό.
// Στο laptop η σελίδα μιλάει με τον server του ΛΜΧ4 (/api/...). Στο κινητό δεν υπάρχει server: αυτό το αρχείο
// απαντά στη θέση του. Τα στοιχεία έρχονται κλειδωμένα από το site (stoixeia.bin, με τον κωδικό του ΚΩΔΙΚΟΣ.txt),
// μένουν στο κινητό, και ό,τι αλλάζεις εδώ στέλνεται στο laptop ως αρχείο (Σύστημα › Στείλε τις αλλαγές).
(function () {
'use strict';
const PREVIEW = !!window.LMX4_PREVIEW;                       // προεπισκόπηση από το laptop (χωρίς κλείδωμα)
const LSK = 'lmx3-kinito-key-v1';                            // το ίδιο κλειδί με την παλιά εφαρμογή: δεν ξαναζητά κωδικό
const LSD = PREVIEW ? 'lmx4k-preview-v1' : 'lmx4k-store-v1';
const realFetch = window.fetch.bind(window);
const clone = v => JSON.parse(JSON.stringify(v));
const sj = v => JSON.stringify(v == null ? null : v);
const b64 = u => { let s = ''; for (const c of new Uint8Array(u)) s += String.fromCharCode(c); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const normCode = s => String(s).normalize('NFC').toLowerCase().replace(/[\s\-_.]/g, '');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = n => String(n).padStart(2, '0');
const fmtT = t => { const x = new Date(t); return isNaN(x) ? '—' : pad2(x.getDate()) + '/' + pad2(x.getMonth() + 1) + ' ' + pad2(x.getHours()) + ':' + pad2(x.getMinutes()); };

// ------------------------------------------------------------ αποθήκη του κινητού
// ST = { base: ό,τι ήρθε από το laptop, data: με τις αλλαγές του κινητού, ver, siteT, saved }
function loadST() { try { return JSON.parse(localStorage.getItem(LSD) || 'null') || {}; } catch (e) { return {}; } }
let ST = loadST();
function saveST() { try { localStorage.setItem(LSD, JSON.stringify(ST)); return true; } catch (e) { return false; } }
const localChanges = () => !!(ST.base && ST.data && sj(ST.base) !== sj(ST.data));
let note = '';   // μήνυμα για την κατάσταση των στοιχείων (χωρίς σύνδεση κ.λπ.)

// ------------------------------------------------------------ στοιχεία από το site
function loadKey() { try { const k = JSON.parse(localStorage.getItem(LSK) || 'null'); return k && k.raw ? k : null; } catch (e) { return null; } }
function parseBin(u8) {
  if (u8.length < 53 || String.fromCharCode(...u8.subarray(0, 4)) !== 'LMX1') throw new Error('Άγνωστη μορφή στοιχείων στο site.');
  return { salt: u8.slice(4, 20), it: new DataView(u8.buffer, u8.byteOffset).getUint32(20), iv: u8.slice(24, 36), ct: u8.slice(36) };
}
async function openWith(site, raw) {
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: site.iv }, key, site.ct);
  return JSON.parse(await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
}
async function derive(site, code) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(normCode(code)), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: site.salt, iterations: site.it }, base, 256));
}
// οθόνη κωδικού (μία φορά)
function askCode(site, msg) {
  return new Promise(resolve => {
    const d = document.createElement('div'); d.className = 'lock';
    d.innerHTML = '<div class="lockbox"><div class="brand"><b>ΛΜΧ4</b><span>υπηρεσίες · οπλισμός</span></div>' +
      '<p>Τα στοιχεία έρχονται κλειδωμένα από το laptop. Γράψε τον κωδικό από το αρχείο <b>ΚΩΔΙΚΟΣ.txt</b> (φάκελος «ΛΜΧ3 ΚΙΝΗΤΟ» στο laptop). Τον γράφεις μία φορά.</p>' +
      '<form><input id="lkCode" type="password" autocomplete="current-password" placeholder="Κωδικός" aria-label="Κωδικός"><button class="pri">Άνοιγμα</button></form>' +
      '<p class="st ' + (msg ? 'bad' : '') + '" id="lkSt">' + esc(msg || '') + '</p></div>';
    document.body.appendChild(d);
    const f = d.querySelector('form'), st = d.querySelector('#lkSt'), inp = d.querySelector('#lkCode');
    setTimeout(() => inp.focus(), 50);
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (!normCode(inp.value)) return;
      st.className = 'st'; st.textContent = 'Ξεκλειδώνω…';
      try {
        const raw = await derive(site, inp.value);
        const payload = await openWith(site, raw).catch(() => null);
        if (!payload) { st.className = 'st bad'; st.textContent = 'Λάθος κωδικός.'; return; }
        try { localStorage.setItem(LSK, JSON.stringify({ salt: b64(site.salt), it: site.it, raw: b64(raw) })); } catch (x) { }
        d.remove(); resolve(payload);
      } catch (x) { st.className = 'st bad'; st.textContent = 'Σφάλμα: ' + (x && x.message || x); }
    });
  });
}
async function fromSite() {
  let u8;
  try {
    const r = await realFetch('stoixeia.bin', { cache: 'no-cache' });
    if (!r.ok) throw new Error('Δεν βρέθηκαν στοιχεία στο site (' + r.status + ').');
    u8 = new Uint8Array(await r.arrayBuffer());
  } catch (e) {
    if (ST.data) { note = 'Χωρίς σύνδεση: δουλεύεις με τα στοιχεία που έχει ήδη το κινητό (' + fmtT(ST.siteT) + ').'; return null; }
    throw new Error('Χρειάζεται ίντερνετ την πρώτη φορά, για να έρθουν τα στοιχεία από το laptop.');
  }
  const site = parseBin(u8), k = loadKey();
  let payload = null;
  if (k && k.salt === b64(site.salt) && k.it === site.it) payload = await openWith(site, unb64(k.raw)).catch(() => null);
  if (!payload) payload = await askCode(site, k ? 'Ο κωδικός άλλαξε στο laptop· γράψε τον νέο.' : '');
  return payload;
}
// νέα στοιχεία από το laptop: αν το κινητό έχει δικές του αλλαγές, ρωτάει
async function merge(payload) {
  if (!payload) return;
  if (!payload.lmx4) {
    if (ST.data) { note = 'Τα στοιχεία στο site είναι της παλιάς μορφής. Στο laptop: ΛΜΧ4 › Σύστημα › «Στείλε τώρα».'; return; }
    throw new Error('Τα στοιχεία στο site είναι της παλιάς μορφής. Στο laptop: ΛΜΧ4 › Σύστημα › «Στείλε τώρα», και ξανάνοιξε τη σελίδα.');
  }
  if (ST.base && ST.siteT === payload.t) return;
  // αλλαγές του κινητού που δεν τις έχει ακόμα το laptop (όσες έχουν ήδη περάσει, δεν μετράνε)
  const A = window.A, pend = localChanges() ? A.diffParts(ST.base, ST.data).filter(p => sj(A.partOf(payload.lmx4, p.k)) !== sj(A.partOf(ST.data, p.k))) : [];
  if (pend.length) {
    const n = pend.length;
    const ch = await window.A.dialog('Νέα στοιχεία από το laptop', '<p>Ήρθαν νέα στοιχεία (' + esc(fmtT(payload.t)) + ').</p><p>Το κινητό έχει <b>' + n + '</b> δικές του αλλαγές που δεν έχουν σταλεί στο laptop.</p>', [
      { label: 'Κράτα τις αλλαγές μου', value: 'keep' },
      { label: 'Στείλε τες και πάρε τα νέα', value: 'send' },
      { label: 'Πάρε τα νέα (σβήνουν οι δικές μου)', value: 'new', cls: 'pri' }]);
    if (ch === 'keep' || ch == null) { note = 'Υπάρχουν νεότερα στοιχεία στο laptop (' + fmtT(payload.t) + '). Θα ρωτήσει ξανά στο επόμενο άνοιγμα.'; return; }
    if (ch === 'send') sendChanges();
  }
  ST.base = payload.lmx4; ST.data = clone(payload.lmx4); ST.siteT = payload.t; ST.ver = (ST.ver || 0) + 1; ST.saved = new Date().toISOString();
  if (!saveST()) note = 'Το κινητό δεν έχει χώρο να κρατήσει τα στοιχεία· θα τα ξαναφέρει στο επόμενο άνοιγμα.';
}
let readyP = null;
function ready() {
  if (!readyP) readyP = (async () => {
    if (PREVIEW) {
      const r = await realFetch('data.json', { cache: 'no-store' }); const d = await r.json();   // κάθε φορά τα τωρινά του laptop
      ST = { base: d, data: clone(d), ver: 1, siteT: new Date().toISOString() }; saveST();
      note = 'Προεπισκόπηση από το laptop: οι αλλαγές εδώ μένουν σε αυτό το παράθυρο.';
    } else await merge(await fromSite());
    phoneSys();
  })();
  return readyP;
}

// ------------------------------------------------------------ αρχεία (PDF, Excel): στις Λήψεις του κινητού
const FILES = [];
function saveFile(name, blob) {
  const url = URL.createObjectURL(blob);
  FILES.unshift({ name, url, t: Date.now(), size: blob.size });
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => { if (window.A) window.A.toast('Έτοιμο: ' + name, 'Άνοιγμα', () => window.open(url, '_blank')); }, 60);
}
function sendChanges() {
  const n = new Date();
  const out = { lmx4kinito: 1, t: n.toISOString(), siteT: ST.siteT, base: ST.base, data: ST.data };
  saveFile('ΑΛΛΑΓΕΣ ΚΙΝΗΤΟΥ ' + n.getFullYear() + '-' + pad2(n.getMonth() + 1) + '-' + pad2(n.getDate()) + ' ' + pad2(n.getHours()) + pad2(n.getMinutes()) + '.json',
    new Blob([JSON.stringify(out)], { type: 'application/json' }));
}

// ------------------------------------------------------------ ο «server» του κινητού
const J = (obj, status) => new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json' } });
const NO = msg => J({ error: msg }, 400);
async function body(opt) { if (!opt || opt.body == null) return {}; return typeof opt.body === 'string' ? JSON.parse(opt.body) : opt.body; }
async function api(path, q, method, opt) {
  const r = method + ' ' + path;
  if (r === 'POST alive' || r === 'POST bye' || r === 'GET ping') return J({ ok: 1, app: 'ΛΜΧ4 κινητό' });
  if (r === 'GET data') { await ready(); return J({ data: ST.data || null, ver: ST.ver || 1, saved: ST.saved || null, settings: { autoKinito: false }, paths: {}, kinito: { phone: true, siteT: ST.siteT }, host: 'κινητό' }); }
  if (r === 'PUT data') {
    const b = await body(opt);
    ST.data = b.data; ST.ver = (ST.ver || 0) + 1; ST.saved = new Date().toISOString();
    if (!saveST()) return J({ error: 'Το κινητό δεν έχει άλλο χώρο για τα στοιχεία.' }, 507);
    renderFoot();
    return J({ ver: ST.ver, saved: ST.saved });
  }
  if (r === 'PUT settings') return J({ settings: { autoKinito: false }, paths: {}, kinito: { phone: true } });
  if (r === 'POST pdf') { const name = (q.get('name') || 'ΕΝΤΥΠΟ').replace(/[\\/:*?"<>|]/g, ' ').replace(/\.pdf$/i, '') + '.pdf'; saveFile(name, new Blob([opt.body], { type: 'application/pdf' })); return J({ name, path: name, size: opt.body.byteLength || 0 }); }
  if (r === 'POST xlsx') { const b = await body(opt); const name = String(b.name || 'ΑΡΧΕΙΟ').replace(/[\\/:*?"<>|]/g, ' ').replace(/\.xlsx$/i, '') + '.xlsx'; saveFile(name, new Blob([window.LMXXW.book(b.sheets)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); return J({ path: name }); }
  if (r === 'GET files') return J({ list: FILES.map(f => ({ file: f.name, size: f.size, t: f.t })) });
  if (r === 'POST open') { const b = await body(opt); const f = b.file && FILES.find(x => x.name === b.file); if (f) window.open(f.url, '_blank'); else if (window.A) window.A.toast('Στο κινητό τα PDF και τα Excel πάνε στις Λήψεις.'); return J({ ok: 1 }); }
  if (r === 'GET backups') return J({ list: [] });
  if (r === 'POST backup' || r === 'POST restore') return NO('Στο κινητό δεν χρειάζονται αντίγραφα: τα στοιχεία φυλάγονται στο laptop.');
  if (path.startsWith('import/')) return path === 'import/scan' ? J({ dir: '', exists: false, files: {} }) : NO('Η εισαγωγή από Excel γίνεται στο laptop.');
  if (r === 'GET kinito') return J({ phone: true, siteT: ST.siteT });
  if (r === 'POST kinito/now') { readyP = null; note = ''; await ready(); return J({ phone: true, siteT: ST.siteT }); }
  return NO('Δεν υπάρχει στο κινητό.');
}
window.fetch = async function (input, opt) {
  const u = typeof input === 'string' ? input : input.url;
  const m = /^\/api\/([^?]*)(?:\?(.*))?$/.exec(u);
  if (!m) return realFetch(input, opt);
  try { return await api(m[1], new URLSearchParams(m[2] || ''), ((opt && opt.method) || 'GET').toUpperCase(), opt); }
  catch (e) { return J({ error: e.message || String(e) }, 500); }
};

// ------------------------------------------------------------ Σύστημα (έκδοση κινητού)
function renderFoot() { const f = document.getElementById('phoneNote'); if (f) f.textContent = localChanges() ? 'Αλλαγές κινητού που δεν στάλθηκαν: ' + window.A.diffParts(ST.base, ST.data).length : ''; }
function phoneSys() {
  const A = window.A; if (!A || !A.register) return;
  A.register('sys', {
    title: 'Σύστημα', nav: 'Σύστημα',
    render(v) {
      const parts = A.diffParts(ST.base, ST.data);
      let h = '';
      if (note) h += '<div class="card warn">' + esc(note) + '</div>';
      h += '<div class="card"><h2>Στοιχεία από το laptop</h2><p style="margin-top:0">Τελευταία αποστολή: <b>' + esc(fmtT(ST.siteT)) + '</b></p>' +
        '<p class="note">Οι αλλαγές που κάνεις στο laptop έρχονται μόνες τους όταν ανοίγεις την εφαρμογή (με ίντερνετ).</p>' +
        (PREVIEW ? '' : '<div class="btnrow"><button id="phRefresh">Φέρε τα νεότερα τώρα</button></div>') + '</div>';
      h += '<div class="card"><h2>Αλλαγές αυτού του κινητού <span>' + parts.length + '</span></h2>' +
        (parts.length ? '<ul class="files">' + parts.map(p => '<li><span class="nm">' + esc(p.label) + '</span></li>').join('') + '</ul>' +
          '<p class="note">Για να περάσουν στο laptop: «Στείλε τις αλλαγές» φτιάχνει ένα αρχείο. Στείλ\' το στο laptop (Viber, email, καλώδιο) και εκεί: ΛΜΧ4 › Σύστημα › «Διάλεξε αρχείο αλλαγών».</p>' +
          '<div class="btnrow"><button class="pri" id="phSend">Στείλε τις αλλαγές στο laptop</button><button class="bad" id="phDrop">Σβήσε τις αλλαγές του κινητού</button></div>'
          : '<p class="note" style="margin:0">Καμία. Ό,τι αλλάξεις εδώ (σεντόνια, δύναμη, έντυπα) κρατιέται στο κινητό μέχρι να το στείλεις στο laptop.</p>') + '</div>';
      h += '<div class="card"><h2>Αρχεία</h2><p class="note" style="margin:0">Τα PDF και τα Excel που φτιάχνεις πάνε στις <b>Λήψεις</b> του κινητού.</p></div>';
      if (!PREVIEW) h += '<div class="card"><h2>Κλείδωμα</h2><p class="note" style="margin-top:0">Σβήνει από αυτό το κινητό τον κωδικό και τα στοιχεία. Την επόμενη φορά θα ζητήσει ξανά κωδικό.</p><div class="btnrow"><button class="bad" id="phLock">Κλείδωσε και σβήσε από το κινητό</button></div></div>';
      v.innerHTML = h;
    },
  });
  renderFoot();
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const A = window.A;
  if (b.id === 'menuBtn') { document.body.classList.toggle('navopen'); return; }
  if (b.closest('#nav')) document.body.classList.remove('navopen');
  if (b.id === 'phSend') { await A.flush(); sendChanges(); }
  if (b.id === 'phRefresh') { await A.flush(); b.disabled = true; readyP = null; note = ''; try { await ready(); await A.load(); A.undoStack = []; A.redoStack = []; A.refresh(); A.toast('Ενημερώθηκε.'); } catch (x) { A.toast(x.message); } }
  if (b.id === 'phDrop') {
    if (!await A.confirm('Σβήσιμο αλλαγών', '<p>Να σβηστούν οι αλλαγές αυτού του κινητού και να μείνουν μόνο τα στοιχεία του laptop;</p>', 'Σβήσιμο', 'pri bad')) return;
    await A.flush(); ST.data = clone(ST.base); ST.ver = (ST.ver || 0) + 1; saveST(); await A.load(); A.refresh(); A.toast('Σβήστηκαν.');
  }
  if (b.id === 'phLock') {
    if (!await A.confirm('Κλείδωμα', '<p>Να σβηστούν από το κινητό ο κωδικός και τα στοιχεία' + (localChanges() ? ' <b>και οι αλλαγές που δεν στάλθηκαν</b>' : '') + ';</p>', 'Κλείδωμα', 'pri bad')) return;
    try { localStorage.removeItem(LSK); localStorage.removeItem(LSD); } catch (x) { }
    location.reload();
  }
});
document.addEventListener('click', e => { if (document.body.classList.contains('navopen') && !e.target.closest('.side') && !e.target.closest('#menuBtn')) document.body.classList.remove('navopen'); }, true);

if (!PREVIEW && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
window.LMX4_PHONE = { get ST() { return ST; }, sendChanges };
})();
