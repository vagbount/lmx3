// app.js - η οθόνη: ο υπεύθυνος (πρόγραμμα, δηλώσεις, ρεπό, στελέχη, ρυθμίσεις) και η φόρμα του στελέχους (#d=...).
// Τα στοιχεία μένουν μόνο σε αυτόν τον browser (localStorage). Τίποτα δεν ανεβαίνει πουθενά.
(function () {
'use strict';
const Y = window.YP, $ = id => document.getElementById(id), app = $('app'), dlg = $('dlg');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'lmx-yp-v1', UIK = 'lmx-yp-ui', FRM = 'lmx-yp-form', SITE = 'https://vagbount.github.io/lmx3/ypiresies/';
const MER = ['Κυρ', 'Δευ', 'Τρί', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ'], MERA = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
const MHN = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'];
const MHG = ['Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου', 'Μαΐου', 'Ιουνίου', 'Ιουλίου', 'Αυγούστου', 'Σεπτεμβρίου', 'Οκτωβρίου', 'Νοεμβρίου', 'Δεκεμβρίου'];
const MARKS = { y: ['Υ', 'Προτιμώ υπηρεσία'], n: ['Ε', 'Θέλω ελεύθερος'], r: ['Ρ', 'Ρεπό'], a: ['Α', 'Άδεια'] };
const monName = k => MHN[Y.ym(k)[1] - 1] + ' ' + Y.ym(k)[0];
const monAcc = k => monName(k).replace('ς ', ' ');   // «για Ιανουάριο 2027»
const now = new Date(), TODAY = now.getFullYear() + '-' + Y.pad(now.getMonth() + 1) + '-' + Y.pad(now.getDate()), NOWK = TODAY.slice(0, 7);
const dm = s => +s.slice(8) + '/' + +s.slice(5, 7), dayS = s => MER[Y.dowI(s)] + ' ' + dm(s), dayL = s => MERA[Y.dowI(s)] + ' ' + +s.slice(8) + ' ' + MHG[+s.slice(5, 7) - 1];
const off7 = k => (Y.dowI(k + '-01') + 6) % 7;

// ------------------------------------------------------------ στοιχεία, σώσιμο, αναίρεση
function clean(o) {
  const e = Y.empty(), idOk = x => x && /^\w+$/.test(x.id); if (!o || !Array.isArray(o.ppl) || !o.mon || typeof o.mon !== 'object' || !o.ppl.every(idOk)) return null;
  o.set = Object.assign(e.set, o.set); o.set.gap = +o.set.gap || 0; o.set.lim = +o.set.lim || 0; if (!Array.isArray(o.set.posts) || !o.set.posts.length || !o.set.posts.every(idOk)) o.set.posts = Y.empty().set.posts;
  o.hol = o.hol || {}; for (const k in o.mon) o.mon[k] = Object.assign({ d: {}, pin: {}, mk: {}, c: {}, t: {}, kp: {}, ppl: {} }, o.mon[k]);
  return o;
}
const load = () => { try { return clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { return null; } };
let S = load() || Y.empty(), undo = [], saveErr = false;
const ui = Object.assign({ k: Y.addK(NOWK, 1), tab: 'prog', tool: 'n' }, (() => { try { return JSON.parse(localStorage.getItem(UIK) || '{}'); } catch (e) { return {}; } })());
let hl = '';
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); saveErr = false; } catch (e) { saveErr = true; } }
const saveUi = () => { try { localStorage.setItem(UIK, JSON.stringify(ui)); } catch (e) { } };
function commit(label, fn, quiet) {
  const b = JSON.stringify(S), r = fn(S);
  if (S.ppl.length) Y.snap(S, ui.k, NOWK);
  if (JSON.stringify(S) !== b) { undo.push([label, b]); if (undo.length > 60) undo.shift(); save(); }
  if (!quiet) render(); else { const u = $('undo'); if (u) { u.disabled = !undo.length; u.title = 'Αναίρεση: ' + label; } }
  return r;
}
function doUndo() { const u = undo.pop(); if (!u) return; S = JSON.parse(u[1]); save(); render(); toast('Αναίρεση: ' + u[0]); }
window.addEventListener('storage', e => { if (e.key === KEY && mode === 'admin') { S = load() || Y.empty(); undo = []; render(); } });

let tT; function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(tT); tT = setTimeout(() => { el.hidden = true; }, Math.max(2600, t.length * 60)); }
async function copy(t, msg) {
  try { await navigator.clipboard.writeText(t); }
  catch (e) { const a = document.createElement('textarea'); a.value = t; (dlg.open ? dlg : document.body).appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); if (!ok) { openDlg('Αντέγραψε το κείμενο', '<textarea rows="10" readonly>' + esc(t) + '</textarea>'); return; } }
  toast(msg);
}
async function share(t, msg) {
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text: t }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  copy(t, msg);
}
function openDlg(title, html) { dlg.innerHTML = '<button class="x ghost" data-x aria-label="Κλείσιμο">✕</button><h2 id="dlgT">' + title + '</h2>' + html; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
function ask(title, text, yes, fn) { openDlg(title, '<p>' + text + '</p><div class="acts"><button class="pri' + '" id="ayes">' + yes + '</button><button data-x>Άκυρο</button></div>'); $('ayes').onclick = () => { dlg.close(); fn(); }; }
dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-x]')) dlg.close(); });

// ------------------------------------------------------------ ονόματα
const P = id => S.ppl.find(p => p.id === id);
function short(id) {
  const p = P(id); if (!p) return '(διαγραμμένο)';
  const w = p.n.split(' '), same = S.ppl.some(q => q.id !== id && Y.fold(q.n.split(' ')[0]) === Y.fold(w[0]));
  return w[0] + (same && w[1] ? ' ' + w[1][0] + '.' : '');
}
const full = id => { const p = P(id); return p ? (p.r ? p.r + ' ' : '') + p.n : '(διαγραμμένο)'; };
const postN = id => { const p = S.set.posts.find(x => x.id === id); return p ? p.n : ''; };

// ------------------------------------------------------------ ημερολόγιο με σημάδια (ίδιο στη φόρμα και στον υπεύθυνο)
function pal(tool, texts) { return '<div class="pal" role="group" aria-label="Σημάδι">' + Object.keys(MARKS).map(c => '<button data-tool="' + c + '" aria-pressed="' + (tool === c) + '"><i class="' + c + '">' + MARKS[c][0] + '</i>' + (texts || {})[c] + '</button>').join('') + '<button data-tool="." aria-pressed="' + (tool === '.') + '"><i class="c">✕</i>Σβήσιμο</button></div>'; }
const TXA = { y: 'Προτιμώ υπηρεσία', n: 'Θέλω ελεύθερος', r: 'Ρεπό', a: 'Άδεια' }, TXB = { y: 'Προτιμά υπηρεσία', n: 'Θέλει ελεύθερος', r: 'Ρεπό', a: 'Άδεια' };
function pick(k, mk, isHol, duty) {
  const N = Y.daysIn(k); let h = '<div class="pick">' + [1, 2, 3, 4, 5, 6, 0].map(w => '<button class="wd" data-wd="' + w + '" aria-label="Όλες: ' + MERA[w] + '">' + MER[w] + '</button>').join('') + '<span></span>'.repeat(off7(k));
  for (let d = 1; d <= N; d++) { const c = mk[d - 1], m = MARKS[c]; h += '<button data-pd="' + d + '" class="' + (m ? c : isHol(d) ? 'we' : '') + (duty && duty.has(d) ? ' du' : '') + '" aria-label="' + dayL(Y.iso(k, d)) + (m ? ', ' + m[1] : '') + '"><b>' + d + '</b><small>' + (m ? m[0] : '&nbsp;') + '</small></button>'; }
  return h + '</div>';
}
// βάζει το σημάδι σε μέρες. Αν όλες το έχουν ήδη, το σβήνει. Το ρεπό μπαίνει μόνο σε εργάσιμη.
function paint(k, mk, days, tool, isHol, lim) {
  const a = mk.split(''); let l = tool === 'r' ? days.filter(d => !isHol(d)) : days;
  if (!l.length) { toast('Το ρεπό μπαίνει μόνο σε εργάσιμη μέρα.'); return mk; }
  if (tool !== '.' && l.every(d => a[d - 1] === tool)) { for (const d of l) a[d - 1] = '.'; return a.join(''); }
  let cnt = a.filter(c => c === 'n').length;
  for (const d of l) { if (tool === 'n' && a[d - 1] !== 'n') { if (lim && cnt >= lim) { toast('Μέχρι ' + lim + ' μέρες «θέλω ελεύθερος» τον μήνα.'); break; } cnt++; } a[d - 1] = tool; }
  return a.join('');
}
const wdDays = (k, w) => Array.from({ length: Y.daysIn(k) }, (_, i) => i + 1).filter(d => Y.dowI(Y.iso(k, d)) === w);

// ============================================================ ΥΠΕΥΘΥΝΟΣ
const TABS = [['prog', 'Πρόγραμμα'], ['dil', 'Δηλώσεις'], ['repo', 'Ρεπό'], ['ste', 'Στελέχη'], ['set', 'Ρυθμίσεις']];
let mode = 'admin';
function render() {
  if (mode !== 'admin') return;
  const keep = [...document.querySelectorAll('[data-keep]')].map(e => [e.dataset.keep, e.scrollLeft]), y = scrollY;
  const mon = S.mon[ui.k] || {}, ans = Y.active(S).filter(p => (mon.t || {})[p.id]).length;
  let h = '<header class="top"><div class="bar"><h1>Υπηρεσίες στελεχών' + (S.set.unit ? ' · ' + esc(S.set.unit) : '') + '</h1><div class="mon"><button data-mv="-1" aria-label="Προηγούμενος μήνας">‹</button><b>' + monName(ui.k) + '</b><button data-mv="1" aria-label="Επόμενος μήνας">›</button></div><button id="undo" title="' + esc(undo.length ? 'Αναίρεση: ' + undo[undo.length - 1][0] : 'Αναίρεση') + '"' + (undo.length ? '' : ' disabled') + '>↶ Αναίρεση</button></div>' +
    '<div class="tabs" role="tablist">' + TABS.map(t => '<button role="tab" data-tab="' + t[0] + '" aria-selected="' + (ui.tab === t[0]) + '">' + t[1] + (t[0] === 'dil' && S.ppl.length ? '<span class="n">' + ans + '/' + Y.active(S).length + '</span>' : '') + '</button>').join('') + '</div></header><main>';
  if (saveErr) h += '<div class="banner bad">Δεν σώθηκε: ο browser δεν αφήνει αποθήκευση (ιδιωτική περιήγηση ή γεμάτος χώρος). Κράτα αντίγραφο από τις Ρυθμίσεις πριν κλείσεις.</div>';
  if (S.demo) h += '<div class="banner">Παράδειγμα με φανταστικά ονόματα.<button data-act="wipeDemo">Σβήσ’ το και ξεκίνα με τα δικά σου</button></div>';
  h += !S.ppl.length && ui.tab !== 'set' ? startHtml() : { prog: progHtml, dil: dilHtml, repo: repoHtml, ste: steHtml, set: setHtml }[ui.tab]();
  app.innerHTML = h + '</main>';
  for (const [k, x] of keep) { const e = document.querySelector('[data-keep="' + k + '"]'); if (e) e.scrollLeft = x; }
  scrollTo(0, y); const on = document.querySelector('.tabs [aria-selected=true]'); if (on) on.parentNode.scrollLeft = on.offsetLeft - 40;
}

function startHtml() {
  let ph = false; try { ph = !!Y.lmx4Info((JSON.parse(localStorage.getItem('lmx4k-store-v1') || '{}')).data); } catch (e) { }
  return '<div class="start"><h2>Ξεκίνα με τα στελέχη</h2><p>Γράψε μια φορά ποιοι κάνουν υπηρεσία. Μετά κάθε μήνα στέλνεις ένα link, ο καθένας σημειώνει τις μέρες του και το πρόγραμμα βγαίνει μόνο του.</p>' +
    '<div class="card" style="margin-top:16px"><h2>Από τον ΛΜΧ4</h2><p class="note">Στελέχη, βαθμοί και ποιος έκανε πόσες ως τώρα. Διάλεξε το αρχείο <b>ΛΜΧ4.json</b> από τον φάκελο ΛΜΧ4 › ΔΕΔΟΜΕΝΑ. Διαβάζεται εδώ, δεν ανεβαίνει πουθενά.</p><div class="acts" style="margin:10px 0 0"><button class="pri" data-act="lmx4">Διάλεξε το ΛΜΧ4.json</button>' + (ph ? '<button data-act="lmx4ph">Πάρ’ τα από τον ΛΜΧ4 αυτού του κινητού</button>' : '') + '</div></div>' +
    '<div class="card"><h2>Ή γράψε τα ονόματα</h2>' + namesBox() + '</div>' +
    '<div class="acts"><button data-act="demo">Δες το πρώτα με παράδειγμα</button><button data-act="restore">Άνοιξε αντίγραφο ασφαλείας</button></div></div>';
}
const namesBox = () => '<label class="f">Ένα στέλεχος ανά γραμμή, ή αντιγραφή από Excel<textarea id="names" rows="5" placeholder="Λγός ΠΑΠΑΔΟΠΟΥΛΟΣ ΓΕΩΡΓΙΟΣ&#10;Επχίας ΝΙΚΟΛΑΟΥ ΑΝΝΑ"></textarea></label><div class="acts" style="margin:10px 0 0"><button data-act="addNames">Πρόσθεσε τα ονόματα</button></div>';

// ------------------------------------------------------------ Πρόγραμμα
function restsByDay(k) { const o = {}; for (const p of S.ppl) for (const s in Y.repo(S, p.id).rest) if (s.startsWith(k)) (o[+s.slice(8)] = o[+s.slice(8)] || []).push(p.id); return o; }
function progHtml() {
  const k = ui.k, mon = S.mon[k] || {}, N = Y.daysIn(k), has = Y.hasDuties(mon), ck = Y.check(S, k), rs = restsByDay(k), bad = {}, one = S.set.posts.length === 1;
  for (const x of ck.list) if (x.id) bad[x.d + '|' + x.id] = x.t === 'konta' ? 'warn' : 'bad';
  let h = '<div class="acts">' + (mon.lock ? '<b>Οριστικό</b><button data-act="lock">Άνοιξέ το για αλλαγές</button>' : '<button class="pri" data-act="solve">' + (has ? 'Ξαναβγάλε το πρόγραμμα' : 'Βγάλε το πρόγραμμα') + '</button>' + (has ? '<button data-act="fill" title="Ό,τι υπάρχει μένει. Γεμίζουν οι κενές μέρες και όσες έχουν κάποιον σε άδεια.">Συμπλήρωσε μόνο τα κενά</button><button data-act="lock">Κάν’ το οριστικό</button>' : '')) +
    (has ? '<button class="sp" data-act="shareProg">Μήνυμα για Viber</button>' + '<button data-act="toLmx4">Στον ΛΜΧ4</button><button data-act="print">Εκτύπωση</button>' : '') + '</div>';
  h += '<div class="prog"><div><div class="cal">' + [1, 2, 3, 4, 5, 6, 0].map(w => '<div class="wd">' + MERA[w] + '</div>').join('') + '<div class="off"></div>'.repeat(off7(k));
  for (let d = 1; d <= N; d++) {
    const s = Y.iso(k, d), hn = Y.holName(S, s), hm = hl ? Y.mkOf(mon, hl, N)[d - 1] : '.';
    h += '<div class="day' + (Y.isOff(S, s) ? ' we' : '') + (s === TODAY ? ' today' : '') + (hm !== '.' ? ' hm-' + hm : '') + '"><div class="num"><b>' + d + '</b><span class="w">' + MERA[Y.dowI(s)] + '</span>' + (hn ? '<i title="' + hn + '">' + hn + '</i>' : '') + '</div>';
    for (const p of S.set.posts) {
      if (!Y.postOn(S, p, s)) continue;
      const id = Y.at(mon, p.id, d), m = id ? Y.mkOf(mon, id, N)[d - 1] : '';
      h += '<button class="slot ' + (!id ? 'keno' : (bad[d + '|' + id] || (m === 'y' ? 'y' : ''))) + (id && id === hl ? ' hl' : '') + (id && (mon.pin[p.id] || {})[d] ? ' pin' : '') + '" data-slot="' + p.id + '|' + d + '" aria-label="' + esc(dayL(s) + ', ' + p.n + ': ' + (id ? full(id) : 'κανένας')) + '">' + (one ? '' : '<small>' + esc(p.n) + '</small>') + '<b>' + (id ? esc(short(id)) : one ? 'κενή' : '—') + '</b></button>';
    }
    if (rs[d]) h += '<div class="rest"><em>Ρεπό</em> ' + rs[d].map(i => esc(short(i))).join(', ') + '</div>';
    h += '</div>';
  }
  h += '<div class="off"></div>'.repeat((7 - (off7(k) + N) % 7) % 7) + '</div><p class="note" style="margin-top:8px">Πάτα μια μέρα για να αλλάξεις στέλεχος ή να κάνεις ανταλλαγή. ✓ ήταν μέρα προτίμησης · ● μπήκε με το χέρι και δεν αλλάζει όταν ξαναβγάζεις το πρόγραμμα.</p></div><div>';
  if (has) {
    h += '<section class="card">' + (ck.pr.free[1] + ck.pr.pref[1] ? '<div class="big">' + [['free', 'ελεύθερα που ζητήθηκαν'], ['pref', 'μέρες προτίμησης']].filter(x => ck.pr[x[0]][1]).map(x => '<div><b>' + ck.pr[x[0]].join('/') + '</b>' + x[1] + '</div>').join('') + '</div>' : '') + (ck.list.length ? '<ul class="pros">' + ck.list.map(x => '<li><button data-go="' + (x.p || (S.set.posts.find(p => Y.at(mon, p.id, x.d) === x.id) || S.set.posts[0]).id) + '|' + x.d + '">' + MER[Y.dowI(Y.iso(k, x.d))] + ' ' + x.d + '</button> ' + proTxt(x) + '</li>').join('') + '</ul>' : '<p class="note">Όλες οι μέρες καλυμμένες, χωρίς συγκρούσεις.</p>') + '</section>';
  }
  h += '<section class="card"><h2>Ισορροπία' + (hl ? '<button class="ghost" style="float:right;min-height:0" data-hl="">Όλοι</button>' : '') + '</h2>' + balHtml(k) + '</section></div></div>';
  return h;
}
function proTxt(x) {
  const n = x.id ? '<b>' + esc(short(x.id)) + '</b>' : '';
  return { keno: 'κενή' + (S.set.posts.length > 1 ? ' (' + esc(postN(x.p)) + ')' : ''), agn: 'στέλεχος που διαγράφηκε', adeia: n + ' έχει άδεια', free: n + ' είχε ζητήσει ελεύθερος', repo: n + ' είχε ζητήσει ρεπό', dipli: n + ' μπήκε δύο φορές', konta: n + ' ' + (x.g ? 'με ' + x.g + (x.g === 1 ? ' μέρα' : ' μέρες') + ' απόσταση από την προηγούμενη' : 'έχει υπηρεσία και την προηγούμενη'), xoris: n + ' ζητά ρεπό, αλλά δεν του χρωστιέται' }[x.t];
}
function balHtml(k) {
  const st = Y.stats(S, k), ca = Y.carry(S, k), ids = Object.keys(st).filter(P).sort((a, b) => S.ppl.indexOf(P(a)) - S.ppl.indexOf(P(b)));
  if (!ids.length) return '<p class="note">Θα γεμίσει όταν βγει το πρόγραμμα.</p>';
  const sg = x => { const v = Math.round(x * 10) / 10; return !v ? '0' : (v > 0 ? '+' : '−') + String(Math.abs(v)).replace('.', ','); };
  return '<table class="bal"><thead><tr><th>Στέλεχος</th><th>Καθ.</th><th>Παρ.</th><th>ΣΚ/αργ.</th><th>Σύνολο</th><th>Από πριν</th><th>Χρωστ. ρεπό</th></tr></thead><tbody>' + ids.map(id => { const x = st[id]; return '<tr class="' + (id === hl ? 'hl' : '') + '"><td><button data-hl="' + id + '">' + esc(short(id)) + '</button></td><td>' + x.k + '</td><td>' + x.p + '</td><td>' + x.w + '</td><td class="t">' + x.t + '</td><td>' + sg((ca[id] || { t: 0 }).t) + '</td><td>' + Y.repo(S, id, k).open.length + '</td></tr>'; }).join('') +
    '</tbody></table><p class="note" style="margin-top:8px">«Από πριν»: + έκανε παραπάνω από όσες του αναλογούσαν τους προηγούμενους μήνες, − λιγότερες. Το πρόγραμμα το ισορροπεί. Πάτα όνομα για να δεις τις μέρες του.</p>';
}
function run(opt, label) {
  const k = ui.k; toast('Ψάχνω τον καλύτερο συνδυασμό…');
  setTimeout(() => {
    commit(label, () => { const mon = Y.month(S, k); Y.snap(S, k, NOWK); mon.seed = (mon.seed || 0) + (opt.fill ? 0 : 1); delete mon.imp; if (!Object.keys(mon.ppl).length) Y.snap(S, k); mon.d = Y.solve(S, k, Object.assign({ seed: mon.seed, today: TODAY }, opt)).d; });
    const c = Y.check(S, k), e = c.list.filter(x => x.t === 'keno').length;
    toast(e ? 'Έμειναν ' + e + ' κενές: δεν υπάρχει διαθέσιμο στέλεχος.' : c.list.length ? 'Έτοιμο. ' + c.list.length + (c.list.length === 1 ? ' σημείο θέλει' : ' σημεία θέλουν') + ' μια ματιά.' : 'Έτοιμο, χωρίς συγκρούσεις.');
  }, 40);
}
function slotDlg(post, d) {
  const k = ui.k, s = Y.iso(k, d), mon = Y.month(S, k), po = S.set.posts.find(p => p.id === post), N = Y.daysIn(k); if (!po) return;
  Y.snap(S, k, NOWK); const cur = Y.at(mon, post, d), rk = Y.rank(S, k, po, d), st = Y.stats(S, k);
  const tag = { y: ['y', 'προτιμά'], n: ['n', 'θέλει ελεύθερος'], r: ['r', 'ζητά ρεπό'], a: ['a', 'άδεια'] };
  const near = x => { const g = Math.min(...x.days.map(q => Math.abs(q - d))); return g <= (+S.set.gap || 0) ? '<span class="tag n">' + (g ? 'υπηρεσία ' + x.days.filter(q => Math.abs(q - d) === g).map(q => dm(Y.iso(k, q))).join(', ') : 'ήδη αυτή τη μέρα') + '</span>' : ''; };
  let h = '<ul class="cands">' + rk.map(x => '<li><button data-put="' + x.id + '" class="' + (x.cur ? 'on' : '') + '"><b>' + (x.cur ? '✓ ' : '') + esc(full(x.id)) + '</b>' + (tag[x.mark] ? '<span class="tag ' + tag[x.mark][0] + '">' + tag[x.mark][1] + '</span>' : '') + near(x) + '<small>' + st[x.id].t + ' τον μήνα, ' + st[x.id].w + ' ΣΚ</small></button></li>').join('') + '</ul>';
  if (cur) {
    const oth = []; for (let q = 1; q <= N; q++) { const o = Y.at(mon, post, q); if (o && o !== cur) oth.push('<option value="' + q + '">' + dayS(Y.iso(k, q)) + ' · ' + esc(short(o)) + '</option>'); }
    h += '<label class="f">Ή ανταλλαγή με την υπηρεσία της<select id="swp"><option value="">Διάλεξε μέρα…</option>' + oth.join('') + '</select></label>';
  }
  h += '<div class="acts">' + (cur ? '<button data-put="">Άφησέ την κενή</button><button data-unpin>' + ((mon.pin[post] || {})[d] ? 'Άσ’ την να αλλάζει αυτόματα' : 'Κράτα την όπως είναι') + '</button>' : '') + (Y.dowI(s) % 6 ? '<label class="chk"><input type="checkbox" id="arg"' + (Y.isOff(S, s) ? ' checked' : '') + '> Αργία</label>' : '') + '</div>';
  openDlg(dayL(s) + (S.set.posts.length > 1 ? ' · ' + esc(po.n) : ''), '<p class="note" style="margin-bottom:8px">Πρώτοι όσοι ταιριάζουν καλύτερα.</p>' + h);
  dlg.onclick = e => {
    const b = e.target.closest('[data-put]'), u = e.target.closest('[data-unpin]');
    if (b) { dlg.close(); commit('Αλλαγή ' + dayS(s), () => Y.put(Y.month(S, k), post, d, b.dataset.put, true)); }
    if (u) { dlg.close(); commit('Κλείδωμα ' + dayS(s), () => { const m = Y.month(S, k); Y.put(m, post, d, cur, !(m.pin[post] || {})[d]); }); }
  };
  dlg.onchange = e => {
    if (e.target.id === 'swp' && e.target.value) { const q = +e.target.value, o = Y.at(mon, post, q); dlg.close(); commit('Ανταλλαγή ' + dayS(s) + ' ⇄ ' + dayS(Y.iso(k, q)), () => { const m = Y.month(S, k); Y.put(m, post, d, o, true); Y.put(m, post, q, cur, true); }); toast('Ανταλλαγή: ' + short(o) + ' στις ' + dm(s) + ', ' + short(cur) + ' στις ' + dm(Y.iso(k, q))); }
    if (e.target.id === 'arg') { const on = e.target.checked; commit(on ? 'Αργία' : 'Εργάσιμη', () => { if (!!Y.argies(+s.slice(0, 4))[s] === on) delete S.hol[s]; else S.hol[s] = on ? 1 : 0; }); toast(dayS(s) + (on ? ': μετράει σαν αργία' : ': εργάσιμη')); }
  };
}
dlg.addEventListener('close', () => { dlg.onclick = dlg.onchange = null; dlg.innerHTML = ''; });
function progText(k) {
  const mon = S.mon[k], N = Y.daysIn(k), L = ['ΥΠΗΡΕΣΙΕΣ ΣΤΕΛΕΧΩΝ' + (S.set.unit ? ' ' + S.set.unit : '') + ' - ' + monName(k), ''], rs = restsByDay(k);
  for (let d = 1; d <= N; d++) { const s = Y.iso(k, d), a = S.set.posts.map(p => Y.at(mon, p.id, d) ? (S.set.posts.length > 1 ? p.n + ': ' : '') + short(Y.at(mon, p.id, d)) : '').filter(Boolean); L.push(dayS(s) + (Y.holName(S, s) ? ' (' + Y.holName(S, s) + ')' : '') + '  ' + (a.join(', ') || '—') + (rs[d] ? '   [ρεπό: ' + rs[d].map(short).join(', ') + ']' : '')); }
  const o = Y.active(S).map(p => [p, Y.repo(S, p.id, k).open.length]).filter(x => x[1]); if (o.length) L.push('', 'Ρεπό που μένουν: ' + o.map(x => short(x[0].id) + ' ' + x[1]).join(', '));
  return L.join('\n');
}
function doPrint(k) {
  const mon = S.mon[k], rs = restsByDay(k), N = Y.daysIn(k); let h = '<h1>Υπηρεσίες στελεχών' + (S.set.unit ? ' ' + esc(S.set.unit) : '') + ' · ' + monName(k) + '</h1><table><thead><tr><th>Ημέρα</th><th>Ημ/νία</th>' + S.set.posts.map(p => '<th>' + esc(p.n) + '</th>').join('') + '<th>Ρεπό</th></tr></thead><tbody>';
  for (let d = 1; d <= N; d++) { const s = Y.iso(k, d); h += '<tr class="' + (Y.isOff(S, s) ? 'we' : '') + '"><td>' + MERA[Y.dowI(s)] + '</td><td>' + dm(s) + '</td>' + S.set.posts.map(p => '<td>' + (Y.at(mon, p.id, d) ? esc(full(Y.at(mon, p.id, d))) : '') + '</td>').join('') + '<td>' + (rs[d] || []).map(i => esc(short(i))).join(', ') + '</td></tr>'; }
  const o = Y.active(S).map(p => [p, Y.repo(S, p.id, k).open.length]).filter(x => x[1]);
  $('print').innerHTML = h + '</tbody></table>' + (o.length ? '<p>Χρωστούμενα ρεπό: ' + o.map(x => esc(short(x[0].id)) + ' ' + x[1]).join(', ') + '</p>' : ''); print();
}
function lmx4Dlg(k) {
  openDlg('Πέρασμα στον ΛΜΧ4', '<ol class="how"><li>Αντέγραψε τη στήλη από εδώ.</li><li>Στον ΛΜΧ4 άνοιξε το <b>Σεντόνι στελεχών</b>, μήνας <b>' + monName(k) + '</b>.</li><li>Διάλεξε το κελί της 1ης του μήνα στη στήλη της υπηρεσίας και πάτα <b>Ctrl+V</b>.</li></ol><div class="acts">' + S.set.posts.map(p => '<button class="pri" data-col="' + p.id + '">Αντιγραφή: ' + esc(p.n) + '</button>').join('') + '</div><p class="note" style="margin-top:10px">Τα ονόματα πρέπει να είναι ίδια με της Δύναμης του ΛΜΧ4. Αν ήρθαν από το ΛΜΧ4.json, είναι ήδη.</p>');
  dlg.onclick = e => { const b = e.target.closest('[data-col]'); if (b) { const p = S.set.posts.find(x => x.id === b.dataset.col); copy(Y.lmx4Column(S, k, p), 'Αντιγράφηκε η στήλη ' + p.n + ' (' + Y.daysIn(k) + ' μέρες)'); } };
}

// ------------------------------------------------------------ Δηλώσεις
const base = () => /^https?:$/.test(location.protocol) ? location.origin + location.pathname : SITE;
function askMsg(k) {
  const mon = S.mon[k] || {};
  return 'Δηλώσεις υπηρεσιών, ' + monName(k) + (S.set.unit ? ' (' + S.set.unit + ')' : '') + '\nΆνοιξε το link, βρες το όνομά σου, σημείωσε πότε προτιμάς υπηρεσία και πότε θέλεις ελεύθερος, και στείλε μου το μήνυμα που θα βγάλει.' + (mon.dl ? '\nΜέχρι ' + dayS(mon.dl) + '.' : '') + '\n' + base() + '#d=' + Y.encAsk(S, k);
}
function dilHtml() {
  const k = ui.k, mon = S.mon[k] || {}, N = Y.daysIn(k), ppl = Y.active(S), miss = ppl.filter(p => !(mon.t || {})[p.id]), done = ppl.length - miss.length;
  let h = '<div class="two"><section class="card"><h2>1. Στείλε το link</h2><p class="note" style="margin-bottom:10px">Ένα link για όλους, στην ομάδα του Viber. Δεν θέλει λογαριασμό ούτε εγκατάσταση.</p><div class="fs"><label class="f">Απάντηση μέχρι<input type="date" id="dl" value="' + esc(mon.dl || '') + '"></label></div><div class="acts" style="margin:12px 0 0"><button class="pri" data-act="sendAsk">Στείλε το link</button><button data-act="seeAsk">Δες τι βλέπουν</button></div></section>' +
    '<section class="card"><h2>2. Πέρασε τις απαντήσεις<span>' + done + ' από ' + ppl.length + '</span></h2><label class="f">Επικόλλησε εδώ τα μηνύματα που σου έστειλαν, ένα ένα ή όλα μαζί<textarea id="ans" rows="3" placeholder="Δήλωση υπηρεσιών…"' + (mon.lock ? ' disabled' : '') + '></textarea></label>' + (miss.length && done ? '<p class="note" style="margin-top:8px">Λείπουν: ' + miss.map(p => esc(short(p.id))).join(', ') + ' <button class="ghost" style="min-height:28px;text-decoration:underline" data-act="remind">Υπενθύμιση</button></p>' : miss.length ? '' : '<p class="note" style="margin-top:8px">Απάντησαν όλοι. Πήγαινε στο Πρόγραμμα.</p>') + '</section></div>';
  h += '<section class="card"><h2>Οι μέρες του καθενός<span>διάλεξε σημάδι και πάτα μέρες, ή πάτα ένα όνομα</span></h2>' + (mon.lock ? '<p class="note" style="margin-bottom:8px">Ο μήνας είναι οριστικός. Άνοιξέ τον από το Πρόγραμμα για αλλαγές.</p>' : '<div style="margin-bottom:10px">' + pal(ui.tool, TXB) + '</div>') + '<div class="scroll" data-keep="mx"><table class="mx"><thead><tr><th class="name">✓ έχει απαντήσει</th>';
  const we = []; for (let d = 1; d <= N; d++) { const s = Y.iso(k, d); we[d] = Y.isOff(S, s) ? ' we' : ''; h += '<th class="' + we[d] + '">' + MER[Y.dowI(s)][0] + '<b>' + d + '</b></th>'; }
  h += '</tr></thead><tbody>'; const cnt = Array(N + 1).fill(0);
  for (const p of ppl) {
    const m = Y.mkOf(mon, p.id, N), du = new Set(Y.dutiesOf(S, k, p.id).map(x => x.d)), c = (mon.c || {})[p.id];
    h += '<tr><th class="name"><button data-pc="' + p.id + '" title="' + esc(full(p.id) + (c ? ': ' + c : '')) + '">' + ((mon.t || {})[p.id] ? '<span class="ok">✓</span> ' : '') + esc(short(p.id)) + (c ? ' ”' : '') + '</button></th>';
    for (let d = 1; d <= N; d++) { const x = m[d - 1]; if (x === '.' || x === 'y') cnt[d]++; h += '<td class="m ' + (MARKS[x] ? x : we[d]) + (du.has(d) ? ' du' : '') + '" data-m="' + p.id + '|' + d + '">' + (MARKS[x] ? MARKS[x][0] : '') + '</td>'; }
    h += '</tr>';
  }
  h += '</tbody><tfoot><tr><th class="name">διαθέσιμοι</th>'; for (let d = 1; d <= N; d++) h += '<td class="' + (cnt[d] <= S.set.posts.length ? 'few' : we[d]) + '">' + cnt[d] + '</td>';
  h += '</tr></tfoot></table></div><p class="note" style="margin-top:8px">Με μαύρο πλαίσιο οι μέρες που έχει υπηρεσία στο πρόγραμμα. ” έγραψε σχόλιο.</p></section>';
  const cs = ppl.filter(p => (mon.c || {})[p.id]); if (cs.length) h += '<section class="card"><h2>Σχόλια</h2><ul class="pros">' + cs.map(p => '<li><b>' + esc(short(p.id)) + '</b>: ' + esc(mon.c[p.id]) + '</li>').join('') + '</ul></section>';
  return h;
}
function takeAnswers(text) {
  const b = JSON.stringify(S), r = Y.readAnswers(S, text);
  if (r.ok.length) { const k = r.ok[r.ok.length - 1].a.k; undo.push(['Απαντήσεις', b]); ui.k = k; saveUi(); Y.snap(S, k, NOWK); save(); } else S = JSON.parse(b);
  const L = []; if (r.ok.length) L.push('Πέρασαν: ' + r.ok.map(x => short(x.p.id)).join(', ') + (new Set(r.ok.map(x => x.a.k)).size > 1 ? ' (σε διαφορετικούς μήνες)' : ' (' + monName(ui.k) + ')'));
  if (r.old.length) L.push('Υπάρχει ήδη νεότερη: ' + r.old.map(x => short(x.p.id)).join(', '));
  if (r.locked.length) L.push('Ο μήνας είναι οριστικός, δεν πέρασαν: ' + r.locked.map(x => short(x.p.id)).join(', '));
  if (r.unknown.length) L.push(r.unknown.length + ' από στέλεχος που δεν υπάρχει εδώ');
  if (r.broken) L.push(r.broken + ' με κομμένο link: ζήτησέ το ξανά');
  return L.length ? L.join('. ') : 'Δεν βρέθηκε δήλωση σε αυτό το κείμενο.';
}
function personDlg(id) {
  const k = ui.k, mon = () => S.mon[k] || {}, hol = d => Y.isOff(S, Y.iso(k, d));
  const draw = () => openDlg(esc(full(id)) + ' · ' + monName(k), (mon().lock ? '' : pal(ui.tool, TXB) + '<div style="height:10px"></div>') + pick(k, Y.mkOf(mon(), id, Y.daysIn(k)), hol, new Set(Y.dutiesOf(S, k, id).map(x => x.d))) + ((mon().c || {})[id] ? '<p style="margin-top:10px">«' + esc(mon().c[id]) + '»</p>' : ''));
  draw();
  dlg.onclick = e => {
    const t = e.target.closest('[data-tool]'), d = e.target.closest('[data-pd]'), w = e.target.closest('[data-wd]');
    if (t) { ui.tool = t.dataset.tool; saveUi(); draw(); }
    if ((d || w) && !mon().lock) { commit('Μέρες ' + short(id), () => { const m = Y.month(S, k), v = paint(k, Y.mkOf(m, id, Y.daysIn(k)), d ? [+d.dataset.pd] : wdDays(k, +w.dataset.wd), ui.tool, hol); if (/[^.]/.test(v)) m.mk[id] = v; else delete m.mk[id]; }); draw(); }
  };
}

// ------------------------------------------------------------ Ρεπό
function repoHtml() {
  const k = ui.k, mon = S.mon[k] || {}, N = Y.daysIn(k);
  let h = '<section class="card"><h2>Ρεπό · ' + monName(k) + '</h2><p class="note">Κάθε υπηρεσία δίνει ένα ρεπό για την επόμενη μέρα. Αν η επόμενη είναι Σαββατοκύριακο ή αργία, μένει χρωστούμενο για άλλη καθημερινή. Πάτα μια υπηρεσία για να κρατηθεί το ρεπό της για αργότερα.</p>';
  for (const p of S.ppl.filter(q => q.on !== 0 || Y.dutiesOf(S, k, q.id).length)) {
    const r = Y.repo(S, p.id, k), du = Y.dutiesOf(S, k, p.id), days = new Set(du.map(x => x.d)), m = Y.mkOf(mon, p.id, N);
    h += '<div class="rp"><b>' + esc(full(p.id)) + '</b><div class="own">' + r.open.length + '<small>χρωστούμενα</small></div><div class="chips">';
    for (const x of du) { const s = Y.iso(k, x.d), n = Y.isoAdd(s, 1), can = !Y.isOff(S, n) && Y.markAt(S, p.id, n) !== 'a' && !Y.dutiesOf(S, n.slice(0, 7), p.id).some(q => q.d === +n.slice(8)); h += can ? '<button class="chip' + (r.auto[s] ? ' r' : '') + '" data-kp="' + p.id + '|' + x.d + '" title="' + (r.auto[s] ? 'Πάτα για να κρατηθεί για αργότερα' : 'Πάτα για να το πάρει την επόμενη') + '">' + dayS(s) + ' → ' + (r.auto[s] ? 'ρεπό ' + dayS(n) : 'το κρατά') + '</button>' : '<span class="chip">' + dayS(s) + ' → για αργότερα</span>'; }
    for (let d = 1; d <= N; d++) if (m[d - 1] === 'r') { const s = Y.iso(k, d); h += '<button class="chip ' + (r.bad.includes(s) ? 'n' : 'r') + '" data-ur="' + p.id + '|' + s + '" title="Πάτα για να βγει">Ρεπό ' + dayS(s) + (r.bad.includes(s) ? ' (δεν χρωστιέται)' : r.rest[s] && r.rest[s] !== 'παλιό' && r.auto[r.rest[s]] !== s ? ' από ' + dm(r.rest[s]) : '') + ' ✕</button>'; }
    if (!du.length && !/r/.test(m)) h += '<span class="note" style="padding-top:6px">Καμία υπηρεσία αυτόν τον μήνα</span>';
    h += '</div>' + (r.open.length ? '<select data-gr="' + p.id + '" aria-label="Δώσε ρεπό: ' + esc(short(p.id)) + '"><option value="">Δώσε ρεπό…</option>' + Array.from({ length: N }, (_, i) => i + 1).filter(d => !Y.isOff(S, Y.iso(k, d)) && !days.has(d) && !r.rest[Y.iso(k, d)] && m[d - 1] !== 'r' && m[d - 1] !== 'a' && r.open.some(o => o === 'παλιό' || o < Y.iso(k, d))).map(d => '<option value="' + Y.iso(k, d) + '">' + dayS(Y.iso(k, d)) + '</option>').join('') + '</select>' : '<span></span>') + '</div>';
    if (r.open.length) h = h.replace(/<\/div>$/, '') + '<p class="note" style="grid-column:1/-1;margin-top:-6px">Από: ' + r.open.map(o => o === 'παλιό' ? 'παλιά' : dayS(o)).join(', ') + '</p></div>';
  }
  return h + '</section>';
}

// ------------------------------------------------------------ Στελέχη
function steHtml() {
  const many = S.set.posts.length > 1;
  return '<section class="card"><h2>Στελέχη που κάνουν υπηρεσία<span>' + Y.active(S).length + '</span></h2><table class="lst stack"><thead><tr><th style="width:120px">Βαθμός</th><th>Ονοματεπώνυμο</th><th style="width:130px">Φόρτος</th><th style="width:100px">Παλιά ρεπό που χρωστιούνται</th><th style="width:140px">Τα ρεπό του</th>' + (many ? '<th>Κάνει</th>' : '') + '<th style="width:100px">Μετέχει</th><th style="width:50px"></th></tr></thead><tbody>' +
    S.ppl.map(p => '<tr class="' + (p.on === 0 ? 'out' : '') + '" data-p="' + p.id + '"><td data-l="Βαθμός"><input data-f="r" value="' + esc(p.r) + '" aria-label="Βαθμός"></td><td data-l="Ονοματεπώνυμο"><input data-f="n" value="' + esc(p.n) + '" aria-label="Ονοματεπώνυμο"></td>' +
      '<td data-l="Φόρτος"><select data-f="w" aria-label="Φόρτος">' + [100, 75, 50, 25].map(w => '<option value="' + w + '"' + ((p.w || 100) === w ? ' selected' : '') + '>' + { 100: 'Κανονικός', 75: 'Τα 3/4', 50: 'Ο μισός', 25: 'Το 1/4' }[w] + '</option>').join('') + '</select></td><td data-l="Παλιά ρεπό που χρωστιούνται"><input data-f="b0" type="number" min="0" max="99" value="' + (p.b0 || 0) + '" aria-label="Παλιά ρεπό"></td>' +
      '<td data-l="Τα ρεπό του"><select data-f="keep" aria-label="Τα ρεπό του"><option value="0">την επόμενη</option><option value="1"' + (p.keep ? ' selected' : '') + '>τα κρατά</option></select></td>' + (many ? '<td data-l="Κάνει" class="full">' + S.set.posts.map(q => '<label class="chk" style="margin-right:10px"><input type="checkbox" data-post="' + q.id + '"' + (Y.can(p, q) ? ' checked' : '') + '> ' + esc(q.n) + '</label>').join('') + '</td>' : '') +
      '<td data-l="Μετέχει"><label class="chk"><input type="checkbox" data-f="on"' + (p.on !== 0 ? ' checked' : '') + ' aria-label="Μετέχει"> ναι</label></td><td><button class="ghost red" data-del="' + p.id + '" aria-label="Διαγραφή: ' + esc(p.n) + '">✕</button></td></tr>').join('') + '</tbody></table></section>' +
    '<div class="two"><section class="card"><h2>Πρόσθεσε στελέχη</h2>' + namesBox() + '</section><section class="card"><h2>Από τον ΛΜΧ4</h2><p class="note">Διάλεξε το ΛΜΧ4.json (φάκελος ΛΜΧ4 › ΔΕΔΟΜΕΝΑ). Προσθέτει όσους λείπουν και φέρνει ποιος έκανε πόσες τους προηγούμενους μήνες.</p><div class="acts" style="margin:10px 0 0"><button data-act="lmx4">Διάλεξε το ΛΜΧ4.json</button></div></section></div>';
}
// διάλεξε αρχείο JSON από τη συσκευή (διαβάζεται τοπικά)
function file(cb) { let i = $('file'); if (i) i.remove(); i = document.createElement('input'); i.id = 'file'; i.type = 'file'; i.hidden = true; i.accept = '.json,application/json'; document.body.appendChild(i); i.onchange = async () => { if (!i.files[0]) return; try { cb(JSON.parse((await i.files[0].text()).replace(/^\uFEFF/, ''))); } catch (e) { toast('Αυτό το αρχείο δεν διαβάζεται.'); } }; i.click(); }
function lmx4In(D) {
  const x = Y.lmx4Info(D); if (!x) { toast('Αυτό δεν είναι το ΛΜΧ4.json.'); return; }
  if (!x.posts.length) { toast('Ο Κατάλογος του ΛΜΧ4 δεν έχει υπηρεσία με ΠΟΙΟΣ = ΣΤΕΛΕΧΟΣ.'); return; }
  const have = S.set.posts.map(p => p.k), any = x.posts.some(p => have.includes(p.k)), top = Math.max(...x.posts.filter(p => !p.apon).map(p => p.c), 0);
  openDlg('Από τον ΛΜΧ4', '<p>' + x.ste + ' στελέχη, ' + x.months.length + ' μήνες. Ποιες υπηρεσίες θέλεις να βγάζει το πρόγραμμα;</p><div style="margin:8px 0">' + x.posts.map(p => '<label class="chk" style="display:flex"><input type="checkbox" name="lp" value="' + esc(p.k) + '"' + ((any ? have.includes(p.k) : p.c === top && !p.apon) ? ' checked' : '') + '> <span><b>' + esc(p.k) + '</b> ' + esc(p.n !== p.k ? p.n : '') + ' <span class="note">' + p.c + ' φορές στα σεντόνια</span></span></label>').join('') + '</div><p class="note">Διάλεξε μόνο τις 24ωρες που δίνουν ρεπό. Όποιος δεν κάνει υπηρεσία, βγάλ’ τον μετά από τη στήλη «Μετέχει».</p><div class="acts"><button class="pri" id="lgo">Φέρ’ τα</button><button data-x>Άκυρο</button></div>');
  $('lgo').onclick = () => { const ks = [...dlg.querySelectorAll('[name=lp]:checked')].map(i => i.value); if (!ks.length) { toast('Διάλεξε τουλάχιστον μία υπηρεσία.'); return; } dlg.close(); ui.tab = 'ste'; saveUi(); const r = commit('Από τον ΛΜΧ4', () => { if (S.demo) S = Y.empty(); return Y.lmx4Import(S, D, ks, NOWK); }); toast('Νέα στελέχη: ' + r.added + '. Μήνες με ιστορικό: ' + r.mines + '.'); };
}

// ------------------------------------------------------------ Ρυθμίσεις
function setHtml() {
  const k = ui.k, N = Y.daysIn(k), hs = []; for (let d = 1; d <= N; d++) { const s = Y.iso(k, d); if (Y.dowI(s) % 6 && (Y.argies(+s.slice(0, 4))[s] || S.hol[s] === 1)) hs.push(s); }
  return '<div class="two"><div><section class="card"><h2>Κανόνες</h2><div class="fs"><label class="f">Μονάδα (φαίνεται στα μηνύματα)<input data-s="unit" value="' + esc(S.set.unit) + '" placeholder="π.χ. ΛΜΧ"></label><label class="f">Ελεύθερες μέρες ανάμεσα σε δύο υπηρεσίες, τουλάχιστον<input data-s="gap" type="number" min="0" max="14" value="' + S.set.gap + '"></label><label class="f">Πόσες «θέλω ελεύθερος» το πολύ ανά μήνα (0 = όσες θέλει)<input data-s="lim" type="number" min="0" max="31" value="' + S.set.lim + '"></label></div></section>' +
    '<section class="card"><h2>Υπηρεσίες<span>μία γραμμή για κάθε στέλεχος που χρειάζεται την ίδια μέρα</span></h2><table class="lst stack"><thead><tr><th>Όνομα</th><th style="width:190px">Ποιες μέρες</th><th style="width:50px"></th></tr></thead><tbody>' + S.set.posts.map(p => '<tr data-po="' + p.id + '"><td data-l="Όνομα"><input data-pf="n" value="' + esc(p.n) + '" aria-label="Όνομα υπηρεσίας"></td><td data-l="Ποιες μέρες"><select data-pf="w" aria-label="Ποιες μέρες">' + [['all', 'Κάθε μέρα'], ['wk', 'Μόνο εργάσιμες'], ['off', 'Μόνο ΣΚ και αργίες']].map(o => '<option value="' + o[0] + '"' + ((p.w || 'all') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></td><td>' + (S.set.posts.length > 1 ? '<button class="ghost red" data-pdel="' + p.id + '" aria-label="Διαγραφή: ' + esc(p.n) + '">✕</button>' : '') + '</td></tr>').join('') + '</tbody></table><div class="acts" style="margin:10px 0 0"><button data-act="addPost">Νέα υπηρεσία</button></div></section>' +
    '<section class="card"><h2>Αργίες · ' + monName(k) + '</h2><div class="chips">' + (hs.map(s => '<label class="chk"><input type="checkbox" data-hol="' + s + '"' + (Y.isOff(S, s) ? ' checked' : '') + '> ' + dayS(s) + ' ' + esc(Y.argies(+s.slice(0, 4))[s] || 'Αργία') + '</label>').join('') || '<span class="note">Καμία σε καθημερινή αυτόν τον μήνα.</span>') + '</div><label class="f" style="margin-top:10px;max-width:220px">Πρόσθεσε αργία (τοπική, της Μονάδας)<input type="date" id="nh" min="' + Y.iso(k, 1) + '" max="' + Y.iso(k, N) + '"></label></section></div>' +
    '<div><section class="card"><h2>Αντίγραφο ασφαλείας</h2><p class="note">Τα στοιχεία υπάρχουν μόνο σε αυτόν τον browser. Κράτα ένα αρχείο κάθε μήνα, ή για να συνεχίσεις σε άλλη συσκευή.' + (S.bak ? ' Τελευταίο: ' + dm(S.bak) + '/' + S.bak.slice(0, 4) + '.' : '') + '</p><div class="acts" style="margin:10px 0 0"><button data-act="backup">Σώσε αρχείο</button><button data-act="restore">Άνοιξε αρχείο</button><button class="red" data-act="wipe">Σβήσ’ τα όλα</button></div></section>' +
    '<section class="card"><h2>Πώς βγαίνει το πρόγραμμα</h2><ol class="how"><li>Όποιος έχει <b>άδεια</b> δεν μπαίνει ποτέ.</li><li>Όποιος ζήτησε <b>ελεύθερος</b> ή <b>ρεπό</b> μένει έξω, εκτός αν δεν υπάρχει κανείς άλλος. Τότε η μέρα κοκκινίζει.</li><li>Κρατιέται η ελάχιστη <b>απόσταση</b> ανάμεσα σε δύο υπηρεσίες, και με τον προηγούμενο μήνα.</li><li>Μοιράζονται ίσα πρώτα το <b>σύνολο</b>, μετά τα <b>ΣΚ/αργίες</b>, μετά οι <b>Παρασκευές</b>. Μετράνε και οι προηγούμενοι μήνες.</li><li>Οι μέρες <b>προτίμησης</b> δίνονται όπου δεν χαλάει η ισορροπία.</li><li>Όποιος λείπει με άδεια κάνει αναλογικά λιγότερες εκείνο τον μήνα.</li></ol></section></div></div>';
}

// ------------------------------------------------------------ παράδειγμα
function demo() {
  S = Y.empty(); S.demo = 1; S.set.unit = 'ΛΜΧ';
  Y.addPeople(S, Y.parseNames('Υπλγός ΑΝΤΩΝΙΟΥ ΝΙΚΟΛΑΟΣ\nΑνθλγός ΒΛΑΧΟΣ ΔΗΜΗΤΡΙΟΣ\nΑνθστής ΓΕΩΡΓΙΟΥ ΜΑΡΙΑ\nΑλχίας ΔΗΜΟΥ ΣΤΑΥΡΟΣ\nΑλχίας ΕΥΑΓΓΕΛΟΥ ΠΕΤΡΟΣ\nΕπχίας ΖΕΡΒΑΣ ΙΩΑΝΝΗΣ\nΕπχίας ΗΛΙΟΠΟΥΛΟΥ ΕΛΕΝΗ\nΛχίας ΘΕΟΔΩΡΟΥ ΚΩΣΤΑΣ\nΛχίας ΚΑΡΑΣ ΑΓΓΕΛΟΣ\nΔΕΑ ΛΑΜΠΡΟΥ ΣΠΥΡΟΣ'));
  const k = ui.k, pk = Y.addK(k, -1), id = S.ppl.map(p => p.id), N = Y.daysIn(k);
  Y.snap(S, pk); S.mon[pk].d = Y.solve(S, pk, { seed: 3 }).d;
  const mon = Y.month(S, k), M = (i, days, c) => days.forEach(d => { if (d <= N && !(c === 'r' && Y.isOff(S, Y.iso(k, d)))) Y.setMark(S, id[i], Y.iso(k, d), c); });
  M(0, [12, 13, 14], 'n'); M(0, [3, 24], 'y'); M(1, [6, 7, 20], 'n'); M(2, Array.from({ length: 8 }, (_, i) => 15 + i), 'a'); M(3, [5, 19], 'y'); M(4, [13, 14, 27, 28], 'n'); M(4, [10], 'r'); M(5, wdDays(k, 3), 'y'); M(6, [1, 2], 'n'); M(7, [17], 'r'); M(7, [13, 14], 'n'); M(8, wdDays(k, 0), 'n');
  mon.c[id[4]] = 'Βάφτιση στις 13, αν γίνεται να μην έχω και 14.'; id.slice(0, 9).forEach(x => { mon.t[x] = 1; });
  Y.snap(S, k); mon.seed = 1; mon.d = Y.solve(S, k, { seed: 1 }).d; undo = []; save(); ui.tab = 'prog'; saveUi(); render();
}

// ------------------------------------------------------------ κλικ και αλλαγές
const ACT = {
  solve: () => run({}, 'Αυτόματο πρόγραμμα'), fill: () => run({ fill: 1 }, 'Συμπλήρωση κενών'),
  lock: () => commit('Οριστικό', () => { const m = Y.month(S, ui.k); Y.snap(S, ui.k, NOWK); if (m.lock) delete m.lock; else m.lock = 1; }),
  shareProg: () => share(progText(ui.k), 'Αντιγράφηκε. Επικόλλησέ το στο Viber.'), toLmx4: () => lmx4Dlg(ui.k), print: () => doPrint(ui.k),
  sendAsk: () => share(askMsg(ui.k), 'Αντιγράφηκε το μήνυμα με το link. Επικόλλησέ το στην ομάδα.'),
  seeAsk: () => { const l = location.href.split('#')[0] + '#d=' + Y.encAsk(S, ui.k); if (!window.open(l, '_blank')) location.href = l; },
  remind: () => { const m = S.mon[ui.k]; share('Λείπουν δηλώσεις υπηρεσιών για ' + monAcc(ui.k) + ': ' + Y.active(S).filter(p => !(m.t || {})[p.id]).map(p => short(p.id)).join(', ') + (m.dl ? '. Μέχρι ' + dayS(m.dl) + '.' : '.') + '\n' + base() + '#d=' + Y.encAsk(S, ui.k), 'Αντιγράφηκε η υπενθύμιση.'); },
  addNames: () => { const l = Y.parseNames($('names').value); if (!l.length) { toast('Γράψε πρώτα τα ονόματα.'); return; } if (ui.tab !== 'ste') ui.tab = 'ste'; saveUi(); toast('Νέα στελέχη: ' + commit('Νέα στελέχη', () => Y.addPeople(S, l)) + '.'); },
  lmx4: () => file(lmx4In), lmx4ph: () => lmx4In(JSON.parse(localStorage.getItem('lmx4k-store-v1')).data), demo,
  addPost: () => commit('Νέα υπηρεσία', () => S.set.posts.push({ id: 'p' + Math.random().toString(36).slice(2, 6), n: 'Υπηρεσία ' + (S.set.posts.length + 1), k: '', w: 'all' })),
  backup: () => { commit('Αντίγραφο', () => { S.bak = TODAY; }); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' })); a.download = 'Υπηρεσίες στελεχών ' + TODAY + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  restore: () => file(o => { const n = clean(o); if (!n || !n.set) { toast('Αυτό δεν είναι αντίγραφο αυτής της σελίδας.'); return; } const go = () => { commit('Άνοιγμα αντιγράφου', () => { S = n; }); toast('Άνοιξε το αντίγραφο: ' + S.ppl.length + ' στελέχη.'); }; if (S.ppl.length && !S.demo) ask('Άνοιγμα αντιγράφου', 'Θα αντικαταστήσει ό,τι έχεις τώρα (' + S.ppl.length + ' στελέχη). Μπορείς να το πάρεις πίσω με την Αναίρεση.', 'Άνοιξέ το', go); else go(); }),
  wipe: () => ask('Σβήσιμο', 'Να σβηστούν όλα τα στελέχη, οι δηλώσεις και τα προγράμματα από αυτόν τον browser;', 'Σβήσ’ τα όλα', () => { commit('Σβήσιμο όλων', () => { S = Y.empty(); }); }),
  wipeDemo: () => { S = Y.empty(); undo = []; hl = ''; ui.tab = 'prog'; save(); saveUi(); render(); },
};
app.addEventListener('click', e => {
  if (mode !== 'admin') return;
  const g = a => { const b = e.target.closest('[data-' + a + ']'); return b && app.contains(b) ? b : null; }; let b;
  if (e.target.closest('#undo')) return doUndo();
  if ((b = g('tab'))) { ui.tab = b.dataset.tab; saveUi(); render(); scrollTo(0, 0); }
  else if ((b = g('mv'))) { ui.k = Y.addK(ui.k, +b.dataset.mv); saveUi(); render(); }
  else if ((b = g('act'))) ACT[b.dataset.act]();
  else if ((b = g('slot') || g('go'))) { const [p, d] = (b.dataset.slot || b.dataset.go).split('|'); slotDlg(p, +d); }
  else if ((b = g('hl'))) { hl = hl === b.dataset.hl ? '' : b.dataset.hl; render(); }
  else if ((b = g('tool'))) { ui.tool = b.dataset.tool; saveUi(); render(); }
  else if ((b = g('pc'))) personDlg(b.dataset.pc);
  else if ((b = g('m'))) { if (!mouse) { const [id, d] = b.dataset.m.split('|'); cells([[id, +d]]); } }
  else if ((b = g('kp'))) { const [id, d] = b.dataset.kp.split('|'); const on = b.classList.contains('r'); commit('Ρεπό ' + short(id), () => { Y.month(S, ui.k).kp[id + ':' + d] = on ? 1 : 0; }); }
  else if ((b = g('ur'))) { const [id, s] = b.dataset.ur.split('|'); commit('Ρεπό ' + short(id), () => Y.setMark(S, id, s, '.')); }
  else if ((b = g('del'))) {
    const id = b.dataset.del, p = P(id), used = Object.keys(S.mon).some(k => Y.dutiesOf(S, k, id).length);
    if (used) ask('Έχει υπηρεσίες στο ιστορικό', esc(p.n) + ': για να μείνουν σωστά τα παλιά προγράμματα, δεν διαγράφεται. Θα μείνει στη λίστα χωρίς να μετέχει.', 'Βγάλ’ τον από τις υπηρεσίες', () => commit('Εκτός: ' + p.n, () => { p.on = 0; }));
    else commit('Διαγραφή ' + p.n, () => { S.ppl = S.ppl.filter(q => q.id !== id); for (const m of Object.values(S.mon)) for (const f of ['mk', 'c', 't', 'ppl']) delete m[f][id]; });
  }
  else if ((b = g('pdel'))) { const id = b.dataset.pdel, po = S.set.posts.find(x => x.id === id); ask('Διαγραφή υπηρεσίας', 'Θα φύγει η «' + esc(po.n) + '» από όλους τους μήνες, μαζί με όποιον την έχει κάνει.', 'Διαγραφή', () => commit('Διαγραφή ' + po.n, () => { S.set.posts = S.set.posts.filter(x => x.id !== id); for (const m of Object.values(S.mon)) { delete m.d[id]; delete m.pin[id]; } })); }
});
// σημάδια στον πίνακα: με το ποντίκι και σύροντας, στην αφή με πάτημα
let mouse = false, drag = null;
function cells(list) {
  const k = ui.k; if ((S.mon[k] || {}).lock) { toast('Ο μήνας είναι οριστικός.'); return; }
  const by = {}; for (const [id, d] of list) (by[id] = by[id] || []).push(d);
  commit('Μέρες', () => { const m = Y.month(S, k); for (const id in by) { const v = paint(k, Y.mkOf(m, id, Y.daysIn(k)), by[id], ui.tool, d => Y.isOff(S, Y.iso(k, d))); if (/[^.]/.test(v)) m.mk[id] = v; else delete m.mk[id]; } });
}
app.addEventListener('pointerdown', e => { mouse = e.pointerType === 'mouse'; const c = mouse && e.button === 0 && e.target.closest('[data-m]'); if (c) { e.preventDefault(); drag = new Map([[c.dataset.m, c]]); c.style.outline = '2px solid var(--acc)'; } });
app.addEventListener('pointerover', e => { const c = drag && e.target.closest('[data-m]'); if (c && !drag.has(c.dataset.m)) { drag.set(c.dataset.m, c); c.style.outline = '2px solid var(--acc)'; } });
window.addEventListener('pointerup', () => { if (!drag) return; const l = [...drag.keys()].map(x => x.split('|')).map(x => [x[0], +x[1]]); drag = null; cells(l); });
app.addEventListener('change', e => {
  if (mode !== 'admin') return;
  const t = e.target, D = t.dataset, tr = t.closest('[data-p]'), po = t.closest('[data-po]');
  if (tr && D.f) { const p = P(tr.dataset.p), v = D.f === 'on' ? (t.checked ? 1 : 0) : D.f === 'r' || D.f === 'n' ? t.value.replace(/\s+/g, ' ').trim() : Math.max(0, +t.value || 0); if (D.f === 'n' && !v) { t.value = p.n; return; } commit('Στέλεχος ' + p.n, () => { p[D.f] = v; }, D.f !== 'on'); }
  else if (tr && D.post) { const p = P(tr.dataset.p); commit('Στέλεχος ' + p.n, () => { p.no = (p.no || []).filter(x => x !== D.post).concat(t.checked ? [] : [D.post]); }, true); }
  else if (po && D.pf) { const v = t.value.trim(); const q = S.set.posts.find(x => x.id === po.dataset.po); if (D.pf === 'n' && !v) { t.value = q.n; return; } commit('Υπηρεσία', () => { q[D.pf] = v; }, true); }
  else if (D.s) commit('Ρυθμίσεις', () => { S.set[D.s] = D.s === 'unit' ? t.value.trim() : Math.max(0, +t.value || 0); }, true);
  else if (D.hol || t.id === 'nh') { const s = D.hol || t.value, on = D.hol ? t.checked : true; if (s) commit('Αργίες', () => { if (!!Y.argies(+s.slice(0, 4))[s] === on) delete S.hol[s]; else S.hol[s] = on ? 1 : 0; }); }
  else if (t.id === 'dl') commit('Προθεσμία', () => { Y.month(S, ui.k).dl = t.value; }, true);
  else if (D.gr && t.value) commit('Ρεπό ' + short(D.gr), () => Y.setMark(S, D.gr, t.value, 'r'));
});
app.addEventListener('input', e => { if (e.target.id === 'ans' && e.target.value.trim()) { const m = takeAnswers(e.target.value); if (!/^Δεν βρέθηκε/.test(m) || e.inputType === 'insertFromPaste') { render(); toast(m); } } });
document.addEventListener('keydown', e => { if (mode === 'admin' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !dlg.open && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); doUndo(); } });

// ============================================================ ΦΟΡΜΑ ΣΤΕΛΕΧΟΥΣ
let F = null;
function formStart(q) {
  let d = {}; try { d = JSON.parse(localStorage.getItem(FRM) || '{}'); } catch (e) { }
  F = { q, all: d, id: q.ppl.some(p => p.id === d.me) ? d.me : '', tool: 'n' }; formLoad(); formDraw();
}
function formLoad() { const x = (F.all[F.q.k] || {})[F.id] || {}, N = Y.daysIn(F.q.k); F.mk = String(x.mk || '').padEnd(N, '.').slice(0, N); F.c = x.c || ''; F.kd = x.kd != null ? x.kd : (F.q.ppl.find(p => p.id === F.id) || {}).k || 0; F.sent = x.sent || 0; }
function formSave() { if (!F.id) return; F.all.me = F.id; (F.all[F.q.k] = F.all[F.q.k] || {})[F.id] = { mk: F.mk, c: F.c, kd: F.kd, sent: F.sent }; try { localStorage.setItem(FRM, JSON.stringify(F.all)); } catch (e) { } }
const fHol = d => { const w = Y.dowI(Y.iso(F.q.k, d)); return w % 6 === 0 || F.q.hol.includes(d); };
const daysOf = c => [...F.mk].map((x, i) => x === c ? i + 1 : 0).filter(Boolean);
function formText() {
  const p = F.q.ppl.find(x => x.id === F.id), L = ['Δήλωση υπηρεσιών, ' + monName(F.q.k), p.n];
  for (const c of 'ynra') { const l = daysOf(c); if (l.length) L.push(TXA[c] + ': ' + l.join(', ')); }
  if (/^\.*$/.test(F.mk)) L.push('Όλες οι μέρες μού κάνουν'); if (F.kd) L.push('Τα ρεπό μου: τα κρατάω για αργότερα'); if (F.c) L.push('Σχόλιο: ' + F.c);
  return L.join('\n') + '\n' + base() + '#a=' + Y.encAns({ k: F.q.k, id: F.id, mk: F.mk, t: Date.now(), c: F.c, kd: F.kd });
}
function formDraw() {
  const q = F.q, p = q.ppl.find(x => x.id === F.id), y = scrollY;
  let h = '<div class="form"><h1>Υπηρεσίες για ' + monAcc(q.k) + '</h1><p class="note" style="margin-top:6px">' + (q.unit ? esc(q.unit) + '. ' : '') + (q.dl && /^\d{4}-\d\d-\d\d$/.test(q.dl) ? 'Απάντησε μέχρι ' + dayL(q.dl) + '.' : '') + '</p><div class="card"><label class="f">Ποιος είσαι;<select id="who"><option value="">Διάλεξε το όνομά σου…</option>' + q.ppl.map(x => '<option value="' + esc(x.id) + '"' + (x.id === F.id ? ' selected' : '') + '>' + esc(x.n) + '</option>').join('') + '</select></label></div>';
  if (p) {
    h += '<div class="card"><h2>Σημείωσε τις μέρες σου</h2><p class="note" style="margin-bottom:10px">Διάλεξε σημάδι και πάτα τις μέρες. Πάτα «Δευ», «Σάβ» κ.λπ. για όλες μαζί. Όσες αφήσεις κενές, σου κάνουν.</p>' + pal(F.tool, TXA) + '<div style="height:12px"></div>' + pick(q.k, F.mk, fHol) + '<div class="counts">' + [...'ynra'].map(c => [c, daysOf(c).length]).filter(x => x[1]).map(x => '<span class="' + x[0] + '">' + TXA[x[0]] + ': ' + x[1] + (x[0] === 'n' && q.lim ? ' από ' + q.lim : '') + '</span>').join('') + '</div>' +
      '</div><div class="card"><h2>Τα ρεπό σου</h2><div class="pal" role="group" aria-label="Τα ρεπό σου"><button data-kd="0" aria-pressed="' + !F.kd + '">Την επόμενη μέρα</button><button data-kd="1" aria-pressed="' + !!F.kd + '">Τα κρατάω για αργότερα</button></div><p class="note" style="margin-top:10px">Αν η επόμενη είναι Σαββατοκύριακο ή αργία, το ρεπό κρατιέται έτσι κι αλλιώς. Σου χρωστιούνται: <b>' + p.b + '</b>.' + (p.b ? ' Βάλε «Ρεπό» στη μέρα που θέλεις να το πάρεις.' : '') + (daysOf('r').length > p.b ? ' Ζητάς περισσότερα: θα ισχύσουν μόνο αν έχεις κάνει υπηρεσία μέχρι τότε.' : '') + '</p></div>' +
      '<div class="card"><label class="f">Σχόλιο, αν χρειάζεται<textarea id="fc" rows="2" maxlength="300">' + esc(F.c) + '</textarea></label></div><button class="pri send" id="fs">Στείλε τη δήλωση</button><div class="acts" style="margin-top:10px"><button id="fcopy">Αντιγραφή μηνύματος</button></div><p class="note">Βγαίνει ένα έτοιμο μήνυμα. Στείλ’ το, στο Viber ή αλλού, σε όποιον βγάζει τις υπηρεσίες.' + (F.sent ? ' Το έβγαλες τελευταία φορά στις ' + dm(F.sent) + '. Αν αλλάξεις κάτι, στείλε το ξανά: μετράει το πιο νέο.' : '') + '</p>';
  }
  app.innerHTML = h + '</div>'; scrollTo(0, y);
}
app.addEventListener('click', e => {
  if (mode !== 'form') return;
  const t = e.target.closest('[data-tool]'), d = e.target.closest('[data-pd]'), w = e.target.closest('[data-wd]');
  const kd = e.target.closest('[data-kd]'); if (kd) { F.kd = +kd.dataset.kd; formSave(); formDraw(); }
  if (t) { F.tool = t.dataset.tool; formDraw(); }
  if (d || w) { F.mk = paint(F.q.k, F.mk, d ? [+d.dataset.pd] : wdDays(F.q.k, +w.dataset.wd), F.tool, fHol, F.q.lim); formSave(); formDraw(); }
  if (e.target.id === 'fs' || e.target.id === 'fcopy') { const m = formText(); F.sent = TODAY; formSave(); (e.target.id === 'fs' ? share : copy)(m, 'Αντιγράφηκε. Επικόλλησέ το σε μήνυμα προς αυτόν που βγάζει τις υπηρεσίες.'); }
});
app.addEventListener('input', e => { if (mode === 'form' && e.target.id === 'fc') { F.c = e.target.value; formSave(); } });
app.addEventListener('change', e => { if (mode === 'form' && e.target.id === 'who') { F.id = e.target.value; formLoad(); formSave(); formDraw(); } });

// ------------------------------------------------------------ απάντηση που ανοίχτηκε σαν link
function answerView(t) {
  const a = Y.decAns(t);
  if (a && S.mon && P(a.id)) { mode = 'admin'; history.replaceState(null, '', location.pathname + location.search); ui.tab = 'dil'; const m = takeAnswers('a=' + t); render(); toast(m); return; }
  mode = 'msg'; app.innerHTML = '<div class="form"><h1>' + (a ? 'Δήλωση για ' + monAcc(a.k) : 'Το link είναι κομμένο') + '</h1><div class="card">' + (a ? '<p>Ανήκει σε πρόγραμμα που δεν υπάρχει σε αυτόν τον browser. Αν βγάζεις εσύ τις υπηρεσίες, αντέγραψε το μήνυμα και επικόλλησέ το στις <b>Δηλώσεις</b>, εκεί που κρατάς το πρόγραμμα.</p>' + '<div style="margin-top:12px">' + pick(a.k, a.mk, d => Y.dowI(Y.iso(a.k, d)) % 6 === 0) + '</div>' : '<p>Ζήτησε να σου το ξαναστείλουν ολόκληρο.</p>') + '</div></div>';
}
function boot() {
  if (dlg.open) dlg.close();
  const m = location.hash.match(/^#([da])=(.+)$/);
  if (m && m[1] === 'd') { const q = Y.decAsk(m[2]); if (q) { mode = 'form'; document.title = 'Δήλωση υπηρεσιών'; formStart(q); return; } mode = 'msg'; app.innerHTML = '<div class="form"><h1>Το link είναι κομμένο</h1><div class="card"><p>Ζήτησε να σου το ξαναστείλουν ολόκληρο.</p></div></div>'; return; }
  if (m) return answerView(m[2]);
  mode = 'admin'; document.title = 'Υπηρεσίες στελεχών'; render();
}
window.addEventListener('hashchange', boot);
if (navigator.storage && navigator.storage.persist && S.ppl.length) navigator.storage.persist().catch(() => { });
boot();
})();
