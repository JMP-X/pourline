'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mmss = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const g1 = n => (Math.abs(n) < 0.05 ? 0 : n).toFixed(1);
const round1 = n => Math.round(n * 10) / 10, round2 = n => Math.round(n * 100) / 100;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const copy = o => JSON.parse(JSON.stringify(o));
const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

// The same page runs in the Android app and, served by it, in a browser on another device.
const N = window.Native || null;
const REMOTE = !N && location.protocol === 'http:';

/* ---------- icons, motion ---------- */
const ICON = { back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', reset: 'M5 5v5h5M5.6 10A7.5 7.5 0 1 1 4.6 14', save: 'M7 4h10v16l-5-4-5 4z', drop: 'M12 3.5c3.5 4.4 6 7.4 6 10.5a6 6 0 0 1-12 0c0-3.1 2.5-6.1 6-10.5z', minus: 'M6 12h12', plus: 'M6 12h12M12 6v12' };
const ico = n => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;
// What a recipe is for. One line drawing each, in the ink of the color scheme.
const KIND_ART = {
  v60: '<path d="M7 10h30L26 29h-8z"/><path d="M15 10l5 19M29 10l-5 19"/><path d="M34.5 14.5H39a4 4 0 0 1 0 8h-8.5"/><path d="M12 29h20"/><path d="M22 34v2M22 40v2"/>',
  aero: '<path d="M15 5h18"/><path d="M20 5v16M28 5v16"/><path d="M16 14v20M32 14v20"/><path d="M16 21h16"/><path d="M10 34h28"/><path d="M17 34v5h14v-5"/><path d="M21 43v1M27 43v1"/>',
  esp: '<path d="M5 9h24v5a7 7 0 0 1-7 7H12a7 7 0 0 1-7-7z"/><path d="M29 12h14" stroke-width="5"/><path d="M13 21v6M21 21v6"/><path d="M8 32h18v4a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7z"/><path d="M26 34h2a3 3 0 0 1 0 6h-3"/>',
  mat: '<path d="M6 25h36c0 9-6 15-13 15H19C12 40 6 34 6 25z"/><path d="M18 40v3h12v-3"/><path d="M21 4h6v8h-6z"/><path d="M21 12l-5 13M27 12l5 13M24 12v13"/>',
  oth: '<path d="M15 5h18v6H15z"/><path d="M17 11c0 4-5 5-5 11v17a4 4 0 0 0 4 4h16a4 4 0 0 0 4-4V22c0-6-5-7-5-11"/><path d="M12 26c4-2.5 8-2.5 12 0s8 2.5 12 0"/>', };
const ADD_ART = { sweet: '<path d="M9 27l11-5 11 5v11l-11 5-11-5z"/><path d="M9 27l11 5 11-5M20 32v11"/><path d="M19 13l9-4 9 4v9l-7 3.5"/><path d="M19 13l9 4 9-4M28 17v5M19 13v5"/>',
  flavor: '<path d="M24 44V20"/><path d="M24 20c-7-2-8-9 0-15 8 6 7 13 0 15z"/><path d="M24 32c-3-7-10-9-16-7 1 7 8 11 16 7z"/><path d="M24 32c3-7 10-9 16-7-1 7-8 11-16 7z"/>', other: '<path d="M24 11v26M11 24h26"/>' };
const addIcon = k => `<svg width="26" height="26" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ADD_ART[k]}</svg>`;
const kico = (k, s, w) => `<svg class="kico" width="${s || 40}" height="${s || 40}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="${w || 2.7}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${KIND_ART[k]}</svg>`;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const move = (el, frames, ms, easing) => { if (el && el.animate && !still.matches) el.animate(frames, { duration: ms, easing: easing || 'cubic-bezier(.2,.8,.2,1)' }); };

/* ---------- color schemes: one paper, one ink, one warning, for day and night ---------- */
const SCHEMES = [
  { id: 'enamel', name: 'Enamel', day: ['#fbfcfd', '#1a2f86', '#c0341a'], night: ['#14236a', '#f3f5fc', '#ffab90'] },
  { id: 'cherry', name: 'Cherry', day: ['#fff3f1', '#9c1236', '#7a4300'], night: ['#4b0a20', '#ffdfe0', '#ffc05c'] },
  { id: 'saffron', name: 'Saffron', day: ['#ffd454', '#38200a', '#a3160f'], night: ['#2c1a08', '#ffcb45', '#ff9478'] },
  { id: 'palm', name: 'Palm', day: ['#e9f8ec', '#0a5140', '#b03010'], night: ['#063a2f', '#c5f5d6', '#ffb08a'] },
  { id: 'grape', name: 'Grape', day: ['#f5efff', '#4f1f9e', '#b32a12'], night: ['#260f52', '#e6d8ff', '#ffa98f'] }];
const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - k) + parseInt(b.substr(i, 2), 16) * k).toString(16).padStart(2, '0')).join('');
const shades = ([paper, ink, alert]) => ({ paper, ink, alert, soft: mix(paper, ink, .84), rule: mix(paper, ink, .2), tint: mix(paper, ink, .09), key: mix(paper, ink, .16), wash1: mix(paper, ink, .055), wash2: mix(paper, ink, .1) });
let look = { scheme: 'enamel', mode: 'auto' }, sysDark = false, INK = shades(SCHEMES[0].day);
try { look = Object.assign(look, JSON.parse(localStorage.getItem('look'))); } catch (e) {}
const isDark = () => look.mode === 'auto' ? sysDark : look.mode === 'night';
function applyLook() {
  const c = SCHEMES.find(q => q.id === look.scheme) || SCHEMES[0]; INK = shades(isDark() ? c.night : c.day);
  for (const k in INK) document.documentElement.style.setProperty('--' + k, INK[k]);
  document.documentElement.style.colorScheme = isDark() ? 'dark' : 'light'; if (N) N.paint(INK.paper);
  if (REMOTE) try { localStorage.setItem('paper', JSON.stringify(look.mode === 'auto' ? [c.day[0], c.night[0]] : [INK.paper, INK.paper])); } catch (e) {} // for tint.js
}
function keepLook() { db.look = look; if (N && sql) save(); else try { localStorage.setItem('look', JSON.stringify(look)); } catch (e) {} }
function setLook(change) {
  const apply = () => { Object.assign(look, change); keepLook(); applyLook(); render(true); };
  if (!document.startViewTransition || still.matches) return apply();
  document.startViewTransition(apply);
}
const WAVE = 'M0 26V13C33 0 67 0 100 13S167 26 200 13 267 0 300 13 367 26 400 13V26Z';
['#water1', '#water2'].forEach(q => { const w = `<b></b><div class="amp"><div class="strip"><svg viewBox="0 0 400 26" preserveAspectRatio="none"><path d="${WAVE}"/></svg></div></div>`; $(q).innerHTML = `<div class="lvl"><div class="a">${w}</div><div class="z">${w}</div></div>`; });
let stirred = 0; const waters = {};
function water(q, level) { // only moves finished layers, and only when something changed
  const o = waters[q] || (waters[q] = { el: $(q), lvl: $(q + ' .lvl'), amps: $$(q + ' .amp') }), y = Math.round((1 - clamp(level, 0, 1)) * 1000) / 10, a = Math.round((.3 + clamp(S.f / 8, 0, 1) * .7) * 5) / 5;
  if (o.y !== y) { o.y = y; o.lvl.style.transform = `translateY(${y}%)`; } if (o.a !== a) { o.a = a; o.amps.forEach(e => { e.style.transform = `scaleY(${a})`; }); }
  if (S.f > .2) stirred = now(); const calm = now() - stirred > 6; if (o.calm !== calm) { o.calm = calm; o.el.classList.toggle('calm', calm); }
}
// Writing the same text again still costs a layout, so skip it.
const put1 = (el, t) => { if (el.textContent !== t) el.textContent = t; };

/* ---------- data ---------- */
// "to" is the share of the poured water that is in by the end of that pour.
const PRESETS = [
  { id: 'iced', name: 'Japanese iced V60', dose: 20, ratio: 15, ice: 40, temp: 88, end: 165, pours: [
    { n: 'Bloom', at: 0, to: 25 }, { n: 'Second pour', at: 45, to: 50 }, { n: 'Third pour', at: 75, to: 75 }, { n: 'Last pour', at: 105, to: 100 }] },
  { id: 'v60', name: 'Everyday V60', dose: 15, ratio: 16, ice: 0, temp: 93, end: 180, pours: [
    { n: 'Bloom', at: 0, to: 20 }, { n: 'Main pour', at: 45, to: 60 }, { n: 'Last pour', at: 90, to: 100 }] },
  { id: 'five', name: 'Five even pours', dose: 20, ratio: 15, ice: 0, temp: 92, end: 210, pours: [
    { n: 'First pour', at: 0, to: 20 }, { n: 'Second pour', at: 45, to: 40 }, { n: 'Third pour', at: 90, to: 60 }, { n: 'Fourth pour', at: 130, to: 80 }, { n: 'Last pour', at: 165, to: 100 }] },
  { id: 'cold', name: 'Cold brew', dose: 60, ratio: 12, ice: 0, temp: 0, end: 60, pours: [{ n: 'Fill', at: 0, to: 100 }] }];
// Each recipe has a kind. "v60" and "oth" follow timed pours; the others have steps of their own.
const MODES = [['v60', 'V60', 'Timed pours'], ['aero', 'AeroPress', 'Steep, swirl, press'], ['esp', 'Espresso', 'Stops by weight'], ['mat', 'Matcha', 'Sift, water, whisk'], ['oth', 'Other', 'Any brewer']];
// Steps anyone can add to a recipe. t: sort, n: name, a: amount, u: unit, at: the step it follows ('' is first).
const ADDS = { sweet: ['Sweetener', [['Vanilla syrup', 10, 'g'], ['Honey', 10, 'g'], ['Date syrup', 10, 'g'], ['Sugar', 5, 'g'], ['Condensed milk', 20, 'g'], ['Caramel syrup', 10, 'g']]],
  flavor: ['Flavor', [['Cardamom', 2, 'pinch'], ['Cinnamon', 1, 'pinch'], ['Saffron', 1, 'pinch'], ['Rose water', 1, 'tsp'], ['Vanilla extract', 1, 'tsp'], ['Cocoa', 2, 'g']]],
  other: ['Other', [['Cold foam', 40, 'g'], ['Oat milk', 100, 'g'], ['Salt', 1, 'pinch'], ['Lemon juice', 5, 'g'], ['Tonic water', 120, 'g'], ['Orange zest', 1, 'pinch']]] };
const UNITS = { g: ['g', 'g'], pump: ['pump', 'pumps'], pinch: ['pinch', 'pinches'], tsp: ['tsp', 'tsp'] }, MOST = 12;
const unitOf = x => UNITS[x.u][x.a === 1 ? 0 : 1], amountOf = x => x.a + ' ' + unitOf(x);
// Preset names read better in small letters inside a sentence. A typed name stays as it was typed.
const inline = n => Object.values(ADDS).some(t => t[1].some(p => p[0] === n)) ? n.toLowerCase() : n;
const AFTER = { mat: ['', 'beans', 'water', 'whisk', 'ice', 'milk'], esp: ['', 'beans', 'grind', 'end'], aero: ['', 'beans', 'grind', 'ice', 'end'], v60: ['', 'beans', 'grind', 'rinse', 'ice', 'end'] }; AFTER.oth = AFTER.v60;
const afterName = (r, k) => ({ '': 'First', beans: r.kind === 'mat' ? 'After sifting' : 'After weighing', grind: 'After grinding', rinse: 'After rinsing', water: 'After the water', whisk: 'After whisking', ice: 'After the ice', milk: 'After the milk', end: r.kind === 'esp' ? 'After the shot' : 'After the brew' })[k];
const slots = r => AFTER[kindOf(r)].filter(k => k === 'ice' ? r.ice : k === 'milk' ? r.milk : k === 'rinse' ? r.temp : true);
function slotOf(r, x) { // a step that follows the ice moves up when the ice is taken out, and back when it returns
  const all = AFTER[kindOf(r)], has = slots(r); let i = all.indexOf(x.at); if (i < 0) i = all.length - 1; while (!has.includes(all[i])) i--; return all[i];
}
const added = (r, slot, make) => (r.adds || []).map((x, i) => slotOf(r, x) === slot ? make(x, i) : null).filter(Boolean);
const weave = (r, L, key, make) => [...added(r, '', make), ...L.flatMap(q => [q, ...(key(q) ? added(r, key(q), make) : [])])]; // not the ones that follow the brew
const byPours = k => k === 'v60' || k === 'oth';
// Recipes from older versions have no kind. They were all timed pours, so they stay that way.
const kindOf = r => MODES.some(m => m[0] === r.kind) ? r.kind : !r.temp || /aero|espresso|matcha|chemex|kalita|french/i.test(r.name) ? 'oth' : 'v60';
const EXTRA = { steep: 0, whisk: 0, early: 0, milk: 0 }, whole = n => [{ n, at: 0, to: 100 }], PRESS = 30, SETTLE = 30; // seconds
const START = { // where a new recipe of each kind begins
  v60: { dose: 15, ratio: 16, ice: 0, temp: 93, end: 180, pours: [{ n: 'Bloom', at: 0, to: 25 }, { n: 'Main pour', at: 45, to: 100 }] },
  oth: { dose: 15, ratio: 16, ice: 0, temp: 93, end: 180, pours: whole('Pour') },
  aero: { dose: 11, ratio: 18.18, ice: 0, temp: 92, end: 180, steep: 120, pours: whole('Pour water') },
  esp: { dose: 18, ratio: 2, ice: 0, temp: 0, end: 28, early: 2, pours: whole('Shot') },
  mat: { dose: 2, ratio: 30, ice: 0, temp: 80, end: 15, whisk: 15, pours: whole('Water') } };
const begins = (kind, o) => Object.assign({ name: '', kind, adds: [] }, EXTRA, copy(START[kind]), o);
const NEW_PRESETS = [
  begins('aero', { id: 'aero', name: 'Everyday AeroPress' }), begins('aero', { id: 'aeroiced', name: 'Iced AeroPress', dose: 15, ratio: 15, ice: 40 }),
  begins('esp', { id: 'double', name: 'Double espresso' }), begins('esp', { id: 'esplight', name: 'Light roast espresso', ratio: 2.5, end: 30 }), begins('esp', { id: 'espdark', name: 'Dark roast espresso', ratio: 1.5, end: 25 }),
  begins('mat', { id: 'matcha', name: 'Classic matcha' }), begins('mat', { id: 'matlatte', name: 'Hot matcha latte', dose: 3, ratio: 33.33, milk: 100 }), begins('mat', { id: 'maticed', name: 'Iced matcha latte', dose: 3, ratio: 50, ice: 60, milk: 150 })];
PRESETS.forEach(r => { r.kind = kindOf(r); r.adds = []; Object.assign(r, EXTRA); });
// Once per phone: give the old recipes a kind and add the new ones. Later on, a deleted recipe stays deleted.
function sortKinds(d) {
  let n = 0; d.recipes.forEach(r => { if (!MODES.some(m => m[0] === r.kind)) { r.kind = kindOf(r); n++; } for (const k in EXTRA) if (r[k] == null) r[k] = 0; if (!Array.isArray(r.adds)) r.adds = []; });
  if (!d.modes) { d.recipes.push(...copy(NEW_PRESETS).filter(p => !d.recipes.some(r => r.id === p.id))); d.modes = 1; n++; }
  return n;
}
const OPUS = { id: 'opus', name: 'Fellow Opus', min: 1, max: 11, step: .25 };
const EMPTY = () => ({ recipes: copy(PRESETS.concat(NEW_PRESETS)), modes: 1, brews: [], beans: [], grinders: [copy(OPUS)], dose: 0, bean: '', grinder: 'opus', lastBackup: '' });
const KINDS = ['recipes', 'beans', 'grinders', 'brews'], KEYS = ['dose', 'bean', 'grinder', 'lastBackup', 'look', 'modes'];
let db = EMPTY(), rev = Date.now();
// The app keeps its data in SQLite. A plain browser has none, so there it falls back to browser storage.
let sql = !!N, dbError = '';
const saved = { set: {} }; KINDS.forEach(k => { saved[k] = new Map(); }); // what the database holds now, as short fingerprints
const print = (kind, x, i) => (kind === 'brews' ? '' : i + '|') + JSON.stringify(x, (k, v) => k === 'curve' ? undefined : v); // a curve never changes after its brew is saved
function readLocal() { try { const s = JSON.parse(localStorage.getItem('pourline')); if (s && s.recipes && s.brews) { s.modes = s.modes || 0; return Object.assign(EMPTY(), s); } } catch (e) {} return null; }
const text0 = (o, ks) => ks.forEach(k => { if (o[k] == null) o[k] = ''; });
function fromSql(o) {
  const d = EMPTY(); d.modes = 0; KINDS.forEach(k => { d[k] = o[k]; });
  KEYS.forEach(k => { if (o.settings[k] !== undefined) try { d[k] = JSON.parse(o.settings[k]); } catch (e) {} });
  d.recipes.forEach(r => { try { r.adds = JSON.parse(r.adds) || []; } catch (e) { r.adds = []; } });
  d.beans.forEach(b => { text0(b, ['roaster', 'roast', 'date', 'notes']); b.refs.forEach(q => text0(q, ['r', 'n'])); });
  d.brews.forEach(b => { ['marks', 'curve'].forEach(k => { try { b[k] = JSON.parse(b[k]) || []; } catch (e) { b[k] = []; } }); try { b.recipe = JSON.parse(b.recipe); } catch (e) { b.recipe = null; } text0(b, ['note', 'bean', 'grind', 'beanId', 'grinderId']); ['dose', 'ice', 'temp', 'rate'].forEach(k => { b[k] = b[k] || 0; }); });
  return d;
}
const ids = d => { KINDS.forEach(k => d[k].forEach(x => { x.id = String(x.id); })); return d; };
function remember() { KINDS.forEach(k => { saved[k] = new Map(db[k].map((x, i) => [x.id, print(k, x, i)])); }); KEYS.forEach(k => { saved.set[k] = JSON.stringify(db[k]); }); }
function start() {
  if (REMOTE) return;
  const old = readLocal(); if (old) sortKinds(old); if (!sql) { if (old) db = ids(old); return; }
  let o; try { o = JSON.parse(N.dbLoad()); } catch (e) { o = null; }
  if (!o) { sql = false; if (old) db = ids(old); return; }
  if (o.error !== undefined) { dbError = o.error || 'unknown'; return; } // never write over a database that could not be read
  if (!o.fresh) { db = fromSql(o); if (db.look) look = Object.assign(look, db.look); remember(); if (sortKinds(db)) save(); return; }
  // First run on SQLite: move the old data in, read it back, and only trust the database if every item arrived.
  if (old) db = ids(old); db.look = look; const want = KINDS.map(k => db[k].length + ':' + db[k].map(x => x.id).sort());
  let ok = save(); if (ok) try { const back = fromSql(JSON.parse(N.dbLoad())); ok = KINDS.every((k, i) => back[k].length + ':' + back[k].map(x => x.id).sort() === want[i]) && back.brews.every(b => b.curve.length === (byId('brews', b.id).curve || []).length); } catch (e) { ok = false; }
  if (!ok) { sql = false; setTimeout(() => toast('The new database could not be set up, so the old storage is still in use.')); }
}
function save() {
  if (REMOTE) return true;
  rev++;
  if (!sql) try { localStorage.setItem('pourline', JSON.stringify(db)); return true; } catch (e) { toast('Storage is full. Delete some old brews.'); return false; }
  if (dbError) { toast('Your data could not be opened, so nothing is being saved.'); return false; }
  const ops = [], next = {}; // send only what changed, as one transaction
  KINDS.forEach(kind => {
    const m = next[kind] = new Map(); db[kind].forEach((x, pos) => {
      const f = print(kind, x, pos), was = saved[kind].get(x.id); m.set(x.id, f); if (was === f) return;
      const item = Object.assign({}, x); if (kind === 'recipes') item.adds = JSON.stringify(x.adds || []); if (kind === 'brews') { if (was !== undefined) delete item.curve; else item.curve = JSON.stringify(x.curve || []); item.marks = JSON.stringify(x.marks || []); item.recipe = x.recipe ? JSON.stringify(x.recipe) : null; }
      ops.push({ op: 'put', kind, pos, item }); });
    saved[kind].forEach((f, id) => { if (!m.has(id)) ops.push({ op: 'del', kind, id }); });
  });
  const set = {}; KEYS.forEach(key => { const value = JSON.stringify(db[key]); set[key] = value; if (value !== undefined && saved.set[key] !== value) ops.push({ op: 'set', key, value }); });
  if (!ops.length) return true;
  const bad = N.dbWrite(JSON.stringify(ops)); if (bad) { toast('Could not save: ' + bad); return false; }
  KINDS.forEach(k => { saved[k] = next[k]; }); saved.set = set; return true;
}

// Everything that comes from another device passes through here before it is stored.
const str = (v, n) => String(v == null ? '' : v).slice(0, n), numb = (v, a, b, d) => Number.isFinite(+v) ? clamp(+v, a, b) : d;
const okId = v => /^[a-z0-9]{1,40}$/i.test(v);
const maybe = (v, hi) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(n) ? round1(clamp(n, 0, hi)) : null; };
const cleanAdds = (L, kind) => (Array.isArray(L) ? L : []).filter(q => q && str(q.n, 24).trim()).slice(0, MOST).map(q => { const u = Object.keys(UNITS).includes(q.u) ? q.u : 'g', at = AFTER[kind].includes(q.at) ? q.at : AFTER[kind][AFTER[kind].length - 1];
  return { t: Object.keys(ADDS).includes(q.t) ? q.t : 'other', n: str(q.n, 24).trim(), a: round1(numb(q.a, .5, u === 'g' ? 500 : 20, 1)), u, at }; });
const CLEAN = {
  recipes(x) {
    const kind = kindOf(x), own = !byPours(kind), fine = kind === 'aero' || kind === 'mat', s = (k, on, a, b, d) => kind === on ? numb(x[k], a, b, d) : 0;
    const p = own ? whole(START[kind].pours[0].n) : (Array.isArray(x.pours) ? x.pours : []).slice(0, 10).map(q => ({ n: str(q.n, 24) || 'Pour', at: Math.round(numb(q.at, 0, 1200, 0)), to: Math.round(numb(q.to, 1, 100, 100)) }));
    if (!p.length) return null;
    p.forEach((q, i) => { if (i) { q.at = Math.max(q.at, p[i - 1].at + 1); q.to = Math.max(q.to, p[i - 1].to); } }); p[0].at = 0; p[p.length - 1].to = 100;
    return { id: x.id, name: str(x.name, 40) || 'Untitled recipe', kind, dose: round1(numb(x.dose, own ? .5 : 1, 200, 15)), ratio: fine ? round2(numb(x.ratio, 1, 400, 16)) : round1(numb(x.ratio, own ? 1 : 2, 25, 16)), ice: Math.round(numb(x.ice, 0, 70, 0)), temp: Math.round(numb(x.temp, 0, 100, 93)),
      end: kind === 'aero' ? Math.round(s('steep', 'aero', 15, 900, 120)) + SETTLE + PRESS : kind === 'mat' ? Math.round(s('whisk', 'mat', 5, 120, 15)) : kind === 'esp' ? Math.round(numb(x.end, 5, 120, 28)) : Math.max(p[p.length - 1].at + 5, Math.round(numb(x.end, 15, 1800, 180))),
      steep: Math.round(s('steep', 'aero', 15, 900, 120)), whisk: Math.round(s('whisk', 'mat', 5, 120, 15)), early: round1(s('early', 'esp', 0, 10, 2)), milk: Math.round(s('milk', 'mat', 0, 1000, 0)), pours: p, adds: cleanAdds(x.adds, kind) };
  },
  beans: x => ({ id: x.id, name: str(x.name, 60) || 'Unnamed beans', roaster: str(x.roaster, 60), roast: str(x.roast, 20), date: /^\d{4}-\d\d-\d\d$/.test(x.date) ? x.date : '', notes: str(x.notes, 500), bag: maybe(x.bag, 5000), left: maybe(x.left, 5000),
    refs: (Array.isArray(x.refs) ? x.refs : []).slice(0, 40).filter(r => r && okId(r.g) && (!r.r || okId(r.r))).map(r => ({ g: r.g, r: r.r || '', s: round2(numb(r.s, 0, 999, 0)), n: str(r.n, 80) })) }),
  grinders(x) { const min = numb(x.min, 0, 500, 1), max = numb(x.max, 0, 999, 10); return { id: x.id, name: str(x.name, 40) || 'Grinder', min, max: Math.max(max, min + 1), step: numb(x.step, .01, 50, 1) }; },
  brews(x) { const b = db.brews.find(q => q.id == x.id); return b ? Object.assign({}, b, { rate: Math.round(numb(x.rate, 0, 5, 0)), note: str(x.note, 500) }) : null; }
};
function store(kind, item) { const a = db[kind], i = a.findIndex(q => q.id == item.id); if (i < 0) kind === 'brews' ? a.unshift(item) : a.push(item); else a[i] = item; }
const pending = {};
function put(kind, item) {
  store(kind, item);
  if (!REMOTE) return save();
  clearTimeout(pending[kind + item.id]);
  pending[kind + item.id] = setTimeout(() => { delete pending[kind + item.id]; api({ op: 'put', kind, item }); }, 350);
  return true;
}
function drop(kind, item) {
  const i = db[kind].findIndex(q => q.id == item.id); if (i < 0) return; db[kind].splice(i, 1); let gone;
  if (REMOTE) { clearTimeout(pending[kind + item.id]); delete pending[kind + item.id]; gone = api({ op: 'del', kind, id: item.id }); } else save();
  // The list may have been replaced since, and the phone must have finished deleting before it is asked to put the item back.
  toast('Deleted ' + (item.name || 'item'), 'Undo', async () => { if (REMOTE) await gone; if (!byId(kind, item.id)) db[kind].splice(i, 0, item); if (REMOTE) api({ op: 'put', kind, item, undo: true }); else save(); render(); });
}
const byId = (k, id) => db[k].find(q => q.id == id);
start();

/* ---------- bean stock ---------- */
const grams = n => (n < 100 && n % 1 ? n.toFixed(1) : String(Math.round(n))) + ' g';
const usual = b => { const w = db.brews.find(q => q.beanId === b.id && q.dose); return w ? w.dose : db.recipes.length ? db.recipes[0].dose : 20; };
const isLow = b => b.left != null && b.left < usual(b) * 2; // fewer than two brews
function stock(b) { if (b.left == null) return ''; const n = Math.floor((b.left + .05) / usual(b)); return b.left <= 0 ? 'Bag is empty' : `${grams(b.left)} left, ${n < 1 ? 'less than one brew' : n === 1 ? 'one brew' : 'about ' + n + ' brews'}`; }
const bar = b => b.left == null || !b.bag ? '' : `<i class="stock"><i style="width:${clamp(b.left / b.bag * 100, 0, 100)}%"></i></i>`;

// The brew keeps its dose, grind and curve. Its grams go back to the old beans and come off the new ones.
const dayOf = id => { const d = new Date(+id); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const drawnFrom = (q, b) => q && q.left != null && b.dose && !(q.date && q.date > dayOf(b.id)); // a bag roasted after the brew was not the one used
function moveBeans(b, id) { // returns what to say and how to undo it, or null if nothing was saved
  const was = beanOf(b), to = byId('beans', id) || null, old = [b.bean, b.beanId, db.bean], left = [was, to].map(q => q && q.left), said = [];
  if (drawnFrom(was, b)) { was.left = round1(was.bag ? Math.max(was.left, Math.min(was.bag, was.left + b.dose)) : was.left + b.dose); said.push(`${grams(round1(was.left - left[0]))} back to ${was.name}`); }
  if (drawnFrom(to, b)) { to.left = round1(Math.max(0, to.left - b.dose)); said.push(`${grams(round1(left[1] - to.left))} off ${to.name}`); }
  b.bean = to ? to.name : ''; b.beanId = to ? to.id : ''; if (db.brews[0] === b) db.bean = b.beanId;
  const back = () => { [was, to].forEach((q, i) => { const live = q && byId('beans', q.id); if (live) live.left = left[i]; }); [b.bean, b.beanId, db.bean] = old; };
  if (!save()) { back(); return null; }
  return { said: said.join(', ') || 'Beans changed', back: () => { back(); save(); } };
}
const beanOf = b => byId('beans', b.beanId) || (!b.beanId && b.bean && db.beans.find(q => q.name === b.bean)) || null;

/* ---------- backup ---------- */
const plural = (n, w) => `${n} ${n === 1 ? w : w + 's'}`;
const tally = d => [plural(d.recipes.length, 'recipe'), plural(d.brews.length, 'brew'), d.beans.length === 1 ? '1 bag of beans' : `${d.beans.length} bags of beans`, plural(d.grinders.length, 'grinder')].join(', ');
function makeBackup() { const o = { app: 'pourline', format: 1, made: new Date().toISOString(), settings: {} }; KINDS.forEach(k => { o[k] = db[k]; }); ['dose', 'bean', 'grinder', 'look'].forEach(k => { o.settings[k] = db[k]; }); return JSON.stringify(o); }
function wholeBrew(x) { // a brew from a backup file, checked field by field
  const n = (v, hi) => round1(numb(v, 0, hi, 0)), id = v => okId(v) ? String(v) : '', pts = (Array.isArray(x.curve) ? x.curve : []).slice(0, 8000).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(p => [round1(p[0]), round1(p[1])]);
  if (!/^\d{10,16}$/.test(x.id)) return null;
  return { id: String(x.id), name: str(x.name, 60) || 'Brew', dose: n(x.dose, 1200), ice: n(x.ice, 5000), temp: n(x.temp, 100), time: Math.round(numb(x.time, 0, 1e5, 0)), water: n(x.water, 10000), rate: Math.round(numb(x.rate, 0, 5, 0)), note: str(x.note, 500), bean: str(x.bean, 60), grind: str(x.grind, 80),
    beanId: id(x.beanId), grinderId: id(x.grinderId), setting: Number.isFinite(x.setting) ? x.setting : null, recipe: x.recipe && okId(x.recipe.id) ? CLEAN.recipes(x.recipe) : null, marks: (Array.isArray(x.marks) ? x.marks : []).filter(Number.isFinite).slice(0, 12), curve: pts };
}
function readBackup(text) {
  let o; try { o = JSON.parse(text); } catch (e) { return null; } if (!o || o.app !== 'pourline' || !KINDS.every(k => Array.isArray(o[k]))) return null;
  const d = { made: o.made, settings: o.settings || {}, skipped: 0 };
  KINDS.forEach(k => { const seen = new Set(); d[k] = o[k].map(x => { let y = null; try { y = x && okId(x.id) && !seen.has(String(x.id)) ? (k === 'brews' ? wholeBrew(x) : CLEAN[k](x)) : null; } catch (e) {} if (y) { y.id = String(y.id); seen.add(y.id); } else d.skipped++; return y; }).filter(Boolean); });
  return d;
}
function restoreSheet(text) {
  const d = readBackup(text); if (!d) return toast('That file is not a Pourline backup.');
  const made = new Date(d.made), fresh = KINDS.reduce((n, k) => n + d[k].filter(x => !byId(k, x.id)).length, 0);
  sheet('restore', `<h1>Restore this backup?</h1><p class="num">${isNaN(made) ? '' : esc(made.toLocaleString(undefined, { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' })) + '<br>'}${tally(d)}</p>${d.skipped ? `<p class="alert">${plural(d.skipped, 'damaged item')} will be left out.</p>` : ''}
    <button class="act main" data-a="add">Add what is missing${fresh ? ', ' + plural(fresh, 'item') : ''}</button><button class="act alert" data-a="all">Replace everything here</button><button class="act" data-a="x">Cancel</button><p class="soft">Replacing removes what is in the app now: ${tally(db)}.</p>`, t => {
    if (t.dataset.a === 'x') return closeSheet(); const before = Object.assign({}, db); let n = 0;
    if (t.dataset.a === 'add') KINDS.forEach(k => { const add = d[k].filter(x => !byId(k, x.id)); n += add.length; db[k] = db[k].concat(add); });
    else { KINDS.forEach(k => { db[k] = d[k]; }); const q = d.settings; db.dose = round1(numb(q.dose, 0, 1200, 0)); db.bean = okId(q.bean) && byId('beans', q.bean) ? q.bean : ''; db.grinder = okId(q.grinder) ? q.grinder : 'opus'; if (q.look && SCHEMES.some(c => c.id === q.look.scheme)) { look = { scheme: q.look.scheme, mode: ['day', 'night'].includes(q.look.mode) ? q.look.mode : 'auto' }; db.look = look; applyLook(); } }
    db.brews.sort((a, b) => b.id - a.id); const back = () => { Object.assign(db, before); if (db.look) { look = db.look; applyLook(); } };
    if (!save()) { back(); return; } closeSheet(); render(); toast(t.dataset.a === 'add' ? 'Added ' + plural(n, 'item') : 'Backup restored', 'Undo', () => { back(); save(); render(); });
  });
}

const iceG = r => Math.round(r.dose * r.ratio * r.ice / 100), hot = r => Math.round(r.dose * r.ratio) - iceG(r);
const targets = r => r.pours.map(p => Math.round(hot(r) * p.to / 100));
// Water per pour: ml in this pour, its share, and what the scale should read after it (1 ml of water weighs 1 g).
const pourAt = (r, i) => { const t = targets(r), p = r.pours; return { ml: t[i] - (i ? t[i - 1] : 0), pct: p[i].to - (i ? p[i - 1].to : 0), sum: t[i] }; };
const setting = s => String(round2(s));
// Best known grind for these beans: same recipe first, then a general note, then any.
function refFor(bean, recipeId, grinderId) {
  if (!bean) return null; const a = bean.refs.filter(r => r.g === grinderId && byId('grinders', r.g));
  return a.find(r => r.r === recipeId) || a.find(r => !r.r) || a[0] || null;
}
const age = d => { const n = Math.round((new Date(today()) - new Date(d)) / 864e5); return n < 0 ? '' : n === 0 ? 'Roasted today' : n === 1 ? 'Roasted yesterday' : `Roasted ${n} days ago`; };

/* ---------- scale link: the phone's Bluetooth, or a simulated scale ---------- */
const S = { conn: 'idle', msg: '', name: '', delay: null, w: 0, f: 0, t: 0, bat: null, over: false, demo: false, running: false };
const found = new Map(), srv = { on: false, url: '', code: '' };
const Sim = { w: 0, zero: 0, f: 0, sec: 0, on: false, pouring: false, id: 0,
  start() { S.demo = true; S.running = false; timed = []; document.body.classList.add('demo'); App.on({ t: 'state', s: 'connected', m: 'Simulated scale' }); App.on({ t: 'bat', p: 82 });
    this.w = this.zero = this.sec = 0; this.on = false; clearInterval(this.id); this.id = setInterval(() => this.tick(), 100); },
  stop() { clearInterval(this.id); S.demo = S.running = false; S.bat = null; timed = []; this.pouring = false; document.body.classList.remove('demo'); App.on({ t: 'state', s: 'idle', m: '' }); },
  tick() { this.f += ((this.pouring ? run && run.r.kind === 'esp' ? 2 : 6 : 0) - this.f) * .35; if (this.f < .05) this.f = 0; this.w += this.f / 10; if (this.on) this.sec += .1;
    App.on({ t: 'w', w: round1(this.w - this.zero), f: round1(this.f), s: Math.floor(this.sec), o: false }); },
  tare() { this.zero = this.w; }, timer(a) { this.on = a === 1; if (a === 3) this.sec = 0; } };
const link = {
  tare() { if (need()) S.demo ? Sim.tare() : N.tare(); },
  timer(a) { S.running = a === 1; S.demo ? Sim.timer(a) : N && N.timer(a); },
  buzz(ms) { if (N) N.vibrate(ms); else if (navigator.vibrate) navigator.vibrate(ms); }
};
function need() { if (S.conn === 'connected') return true; connSheet(); return false; }

const App = window.App = {
  on(e) {
    if (e.t === 'w') { S.w = kept(e.w); S.f = Math.max(0, e.f); S.t = e.s; S.over = e.o; sample(); return; }
    if (e.t === 'backup') {
      if (e.error) toast(e.error); else if (e.saved) { db.lastBackup = new Date().toISOString(); save(); if (tab === 'data') rerender(); toast('Backup saved'); } else restoreSheet(e.text); return;
    }
    if (e.t === 'theme') { theme(e.dark); return; }
    if (e.t === 'server') { Object.assign(srv, { on: e.on, url: e.url, code: e.code }); if (sheetKind === 'remote') remoteSheet(); status(); return; }
    if (e.t === 'delay') { S.delay = e.ms; if (sheetKind === 'conn') connSheet(); return; }
    if (e.t === 'bat') S.bat = e.p;
    if (e.t === 'timer') S.running = e.s === 1;
    if (e.t === 'found') { found.set(e.a, e); if (sheetKind === 'conn') connSheet(); return; }
    if (e.t === 'state') {
      if (S.demo && e.s !== 'connected') return; // the real scale has nothing to say during a demo
      const was = S.conn; S.conn = e.s; S.msg = e.m; if (was === 'connected' && e.s !== was) touched = now();
      if (e.s === 'connected') { S.name = e.m; const next = waiting; if (was !== 'connected' && sheetKind === 'conn') closeSheet(); if (next && !run) next.go(); else if (saver.on && !run) { menu(false); go('scale'); } saverOff(); } else { S.f = 0; S.delay = null; }
      if (sheetKind === 'conn') connSheet();
    }
    status(); paint();
  },
  back() {
    if (saver.on) { saverOff(); return true; }
    if (sheetKind) { if (sheetKind !== 'done') closeSheet(); return true; }
    if (document.body.classList.contains('menu')) { menu(false); return true; }
    if (run) { quitRun(); return true; }
    if (sub) { up(); return true; }
    if (tab !== TABS[0][0]) { go(TABS[0][0]); return true; }
    return false;
  },
  // Requests from another device, already checked for the access code by the server.
  remote(json) {
    let q; try { q = JSON.parse(json); } catch (e) { return '{"error":"json"}'; }
    if (q && q.op === 'get') return JSON.stringify(q.rev === rev ? { rev } : { rev, db: { recipes: db.recipes, beans: db.beans, grinders: db.grinders, brews: db.brews } });
    if (q && q.op === 'bean') { const b = byId('brews', q.id); if (!b || (q.bean && !byId('beans', q.bean))) return '{"error":"request"}'; const m = moveBeans(b, q.bean); if (!m) return '{"error":"full"}'; if (!run && !sheetKind && !(sub && sub.edit)) rerender(); return JSON.stringify({ rev, said: m.said }); }
    if (!q || !Object.prototype.hasOwnProperty.call(CLEAN, q.kind)) return '{"error":"request"}';
    const id = q.op === 'put' ? q.item && q.item.id : q.id; if (!okId(id)) return '{"error":"request"}';
    if (q.op === 'put') { const back = q.undo === true && q.kind === 'brews' && !byId('brews', id), it = back ? wholeBrew(q.item) : CLEAN[q.kind](q.item); if (!it) return '{"error":"request"}'; if (!byId(q.kind, id) && db[q.kind].length >= 300 && q.kind !== 'brews') return '{"error":"full"}'; store(q.kind, it); if (back) db.brews.sort((a, b) => b.id - a.id); if (!save()) return '{"error":"full"}'; }
    else if (q.op === 'del') { db[q.kind] = db[q.kind].filter(x => x.id != id); save(); } else return '{"error":"request"}';
    if (!run && !sheetKind && !(sub && sub.edit)) rerender();
    return JSON.stringify({ rev });
  }
};

/* ---------- this page as the remote ---------- */
let code = '', online = true;
async function api(q) {
  try {
    const r = await fetch('/api', { method: 'POST', headers: { 'X-Code': code }, body: JSON.stringify(q) });
    if (r.status === 401) { gate(true); return null; }
    const j = await r.json(); if (!r.ok) throw 0;
    if (j.error) { toast(j.error === 'full' ? 'The phone has no room for more.' : 'The phone did not accept that change.'); rev = 0; return null; }
    online = true; if (q.op !== 'get' && j.rev === rev + 1) rev = j.rev; status(); return j;
  } catch (e) { online = false; status(); if (q.op !== 'get') { rev = 0; toast('Not saved. Keep Pourline open on the Android phone.'); } return null; }
}
let pulling = false;
async function pull() { if (pulling) return; pulling = true; try { await pullOnce(); } finally { pulling = false; } }
async function pullOnce() {
  if (document.body.classList.contains('locked') || Object.keys(pending).length) return;
  const j = await api({ op: 'get', rev }); if (!j || !j.db || Object.keys(pending).length) return;
  Object.assign(db, j.db); rev = j.rev; const a = document.activeElement;
  if (!sheetKind && !(sub && sub.edit) && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName))) rerender();
}
function gate(bad) {
  document.body.classList.add('locked'); let g = $('#gate');
  if (!g) { g = document.createElement('form'); g.id = 'gate'; document.body.prepend(g); }
  g.innerHTML = `<div><h1>Enter the code from your phone</h1><p class="${bad ? 'alert' : 'soft'}">${bad ? 'That code was not accepted.' : 'In Pourline on the Android phone, open the menu and tap Edit from iPhone.'}</p><label>Code<input id="gc" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label><button class="act main">Open</button></div>`;
  g.onsubmit = async e => { e.preventDefault(); code = $('#gc').value.trim(); document.body.classList.remove('locked'); g.remove(); rev = 0; await enter(); };
}
async function enter() { const j = await api({ op: 'get', rev: 0 }); if (j && j.db) { Object.assign(db, j.db); rev = j.rev; try { localStorage.setItem('code', code); } catch (e) {} render(); } }

/* ---------- header, connection, remote sheet ---------- */
const LABEL = { idle: 'Connect scale', off: 'Bluetooth is off', denied: 'Permission needed', scanning: 'Searching', connecting: 'Connecting', pairing: 'Pairing', reconnecting: 'Reconnecting', waiting: 'Waiting for the Dot', error: 'Not connected' };
function status() {
  const s = $('#status'), c = S.conn;
  if (REMOTE) { s.textContent = online ? 'Editing on your phone' : 'Phone not reachable'; s.className = online ? '' : 'alert'; document.body.classList.toggle('offline', !online); showStatus(); return; }
  s.textContent = c === 'connected' ? (S.demo ? 'Simulated scale' : 'Dot') + (S.bat === null ? '' : ', ' + S.bat + '%') : LABEL[c];
  s.className = ['error', 'off', 'denied'].includes(c) ? 'alert' : ['scanning', 'connecting', 'pairing', 'reconnecting', 'waiting'].includes(c) ? 'busy' : ''; showStatus(); document.body.classList.toggle('idle', c !== 'connected');
  $('#menufoot').innerHTML = `<button data-a="conn">${c === 'connected' ? esc(s.textContent) : 'Connect scale'}</button><button data-a="remote">${srv.on ? 'iPhone editing is on' : 'Edit from iPhone'}</button>`;
}
const showStatus = () => document.body.classList.toggle('showstatus', !sub && (tab === 'scale' || (REMOTE && !online)));
function menu(on) { if (!on && document.body.classList.contains('menu')) { document.body.classList.add('closing'); setTimeout(() => document.body.classList.remove('closing'), 320); } document.body.classList.toggle('menu', on); $('#menubtn').setAttribute('aria-expanded', on); $('#menubtn').setAttribute('aria-label', on ? 'Close menu' : 'Menu'); }
$('#menubtn').onclick = () => menu(!document.body.classList.contains('menu'));
$('#menufoot').onclick = e => { const t = e.target.closest('button'); if (!t) return; menu(false); if (t.dataset.a === 'conn') $('#status').onclick(); else { if (N) N.remoteState(); remoteSheet(); } };
$('#status').onclick = () => { if (REMOTE) return pull(); if (N && S.conn === 'connected' && !S.demo) N.measure(); connSheet(); };
function remoteSheet() {
  sheet('remote', srv.on ? (srv.url ? `<h1>Scan with your iPhone</h1><canvas id="qr" width="420" height="420"></canvas>
      <p>Or open <b>${esc(srv.url)}</b> and enter <b class="num">${esc(srv.code)}</b>.</p><p class="soft">Both phones need the same Wi-Fi, and Pourline has to stay open here. Only use this on a network you trust: the connection is not encrypted.</p>`
      : '<h1>No Wi-Fi</h1><p class="soft">Join the same Wi-Fi as your iPhone, or turn on this phone\'s hotspot and join it from the iPhone.</p><button class="act" data-a="again">Check again</button>')
      + '<div class="pair"><button class="act" data-a="code">New code</button><button class="act" data-a="off">Turn off</button></div>'
    : '<h1>Edit from your iPhone</h1><p class="soft">Opens your recipes, beans, grinders and journal in Safari over Wi-Fi. A code keeps others out.</p><button class="act main" data-a="on">Turn on</button>',
    t => { if (!N) return toast('This works in the installed app.'); ({ on() { N.remote(true); }, off() { N.remote(false); closeSheet(); }, code() { N.newCode(); toast('New code set. The old one no longer works.'); }, again() { N.remoteState(); } })[t.dataset.a](); });
  if (srv.on && srv.url) {
    const q = qrcode(0, 'M'); q.addData(srv.url + '/#' + srv.code); q.make();
    const n = q.getModuleCount(), c = $('#qr').getContext('2d'), z = Math.floor(420 / (n + 8)), o = Math.floor((420 - n * z) / 2); c.fillStyle = '#fff'; c.fillRect(0, 0, 420, 420); c.fillStyle = '#101b52';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) c.fillRect(o + x * z, o + y * z, z, z);
  }
}
function pairSheet() {
  sheet('pair', '<h1>Pair the Dot again</h1><p>Hold the button on the Dot until it enters pairing mode, then tap Start.</p><p class="soft">This replaces the saved pairing. Your recipes and brews are not affected.</p><button class="act main" data-a="go">Start</button>', () => { found.clear(); sheetKind = 'conn'; N.forget(); connSheet(); });
}
function connSheet() {
  const c = S.conn, list = [...found.values()]; let h;
  if (c === 'connected') {
    h = `<h1>${S.demo ? 'Simulated scale' : 'Scale connected'}</h1><p class="soft">${S.demo ? 'Hold Pour to add water.' : esc(S.name || 'Timemore Dot') + (S.bat === null ? '' : ', battery ' + S.bat + '%')}</p>${S.demo || S.delay === null ? '' : `<p class="num">Scale delay ${(S.delay / 1000).toFixed(1)} s</p>`}
      ${S.demo ? '' : '<button class="act" data-a="off">Turn scale off</button>'}<button class="act" data-a="disc">${S.demo ? 'Stop simulating' : 'Disconnect'}</button>`;
  } else if (['connecting', 'pairing', 'reconnecting'].includes(c)) {
    h = `<h1>${LABEL[c]}</h1><p class="soft">${c === 'pairing' ? 'Accept the pairing request from Android. No PIN is needed.' : esc(S.msg || 'Keep the scale on and close to your phone.')}</p><button class="act" data-a="disc">Cancel</button>`;
  } else {
    const scan = c === 'scanning', known = !scan && !list.length && N && N.known(), bad = ['error', 'denied', 'off'].includes(c);
    const msg = c === 'idle' && S.msg === 'nothing' ? 'No scale found. Close the Timemore app if it is open, since the Dot talks to one app at a time.' : bad || c === 'waiting' ? S.msg : known ? 'Press the button on the Dot to wake it, then connect.' : 'Turn the Dot on. For the first pairing, hold its button until it enters pairing mode.';
    h = `<h1>${scan ? 'Searching for your Dot' : c === 'waiting' ? LABEL[c] : 'Connect your Dot'}</h1><p class="${bad ? 'alert' : 'soft'}">${esc(msg)}</p>`
      + list.map(d => `<button class="card" data-c="${esc(d.a)}"><div><b>${esc(d.n)}</b><span class="soft">${d.r > -65 ? 'Close by' : d.r > -80 ? 'Nearby' : 'Far away'}</span></div><span>Connect</span></button>`).join('')
      + (known ? `<button class="act main" data-a="re">${c === 'error' ? 'Try again' : 'Connect'}</button>${c === 'waiting' ? '<div class="pair"><button class="act" data-a="pair">Pair it again</button><button class="act" data-a="disc">Stop waiting</button></div>' : '<button class="act" data-a="pair">Pair it again</button>'}` : scan ? '' : `<button class="act main" data-a="scan">${list.length ? 'Search again' : 'Search'}</button>`) + (c === 'denied' ? '<button class="act" data-a="set">Open app settings</button>' : '')
      + '<button class="act" data-a="sim">Try without a scale</button>';
  }
  if (waiting && c !== 'connected') h = h.replace('</h1>', `</h1><p><b>${esc(waiting.name)}</b> starts once the scale is connected.</p>`);
  sheet('conn', h, t => {
    if (t.dataset.c) return N.connect(t.dataset.c);
    ({ scan() { found.clear(); if (N) N.scan(); else toast('Bluetooth works in the installed app.'); }, re() { N.reconnect(); }, pair() { pairSheet(); }, set() { N.settings(); },
      sim() { if (N) N.disconnect(); Sim.start(); closeSheet(); }, off() { N.powerOff(); closeSheet(); }, disc() { S.demo ? Sim.stop() : N.disconnect(); closeSheet(); } }[t.dataset.a])();
  });
}

/* ---------- sheet, toast, steppers ---------- */
let sheetKind = null, sheetFn = null, toastId, hold;
function sheet(kind, html, fn) { sheetKind = kind; sheetFn = fn; $('#sheet').innerHTML = html; $('#veil').classList.add('on'); }
function closeSheet() { waiting = null; if (sheetKind === 'conn' && S.conn === 'scanning' && N) { N.stopScan(); S.conn = 'idle'; S.msg = ''; status(); } sheetKind = null; $('#veil').classList.remove('on'); }
$('#sheet').onclick = e => { const t = e.target.closest('button'); if (t && !t.dataset.s && sheetFn) sheetFn(t); };
$('#veil').onclick = e => { if (e.target.id === 'veil' && !['done', 'form'].includes(sheetKind)) closeSheet(); };
function toast(msg, label, fn) {
  const t = $('#toast'), b = t.lastElementChild; t.firstElementChild.textContent = msg; b.textContent = label || 'OK';
  b.onclick = () => { t.classList.remove('on'); if (fn) fn(); }; t.classList.add('on'); clearTimeout(toastId); toastId = setTimeout(() => t.classList.remove('on'), 5000);
}
// Steppers: BUMP[key](direction) changes the value and returns {key: text} for every readout it affects.
const BUMP = {};
function stepper(key, label, text, fn, subKey, subText) {
  BUMP[key] = fn; return `<div class="stepper"><button type="button" data-s="${key},-1" aria-label="Less ${label}">${ico('minus')}</button><div><output data-o="${key}">${text}</output>${subKey ? `<small class="num" data-o="${subKey}">${subText}</small>` : ''}</div><button type="button" data-s="${key},1" aria-label="More ${label}">${ico('plus')}</button></div>`;
}
document.addEventListener('pointerdown', e => {
  const t = e.target.closest('[data-s]'); if (!t) return; const [k, d] = t.dataset.s.split(','); let wait = 420;
  const step = () => { const v = BUMP[k](+d); $$('[data-o]').forEach(o => { const n = v[o.dataset.o]; if (n === undefined || n === o.textContent) return; o.textContent = n; if (o.tagName === 'OUTPUT') move(o, [{ transform: `translateY(${d > 0 ? 9 : -9}px)`, opacity: .2 }, { transform: 'none', opacity: 1 }], 180); }); hold = setTimeout(step, wait); wait = 80; }; step();
});
['pointerup', 'pointercancel', 'visibilitychange'].forEach(n => document.addEventListener(n, () => clearTimeout(hold)));

/* ---------- drawing ---------- */
function theme(dark) { sysDark = dark; applyLook(); if (tab === 'look' || tab === 'log' || sub) rerender(); paint(); }
const col = n => INK[n.slice(2)];
function canvas(cv) {
  const r = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return null;
  if (cv.width !== Math.round(W * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(W * r); cv.height = Math.round(H * r); }
  const c = cv.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, W, H); return [c, W, H];
}
function chart(cv, pts, o = {}) {
  const k = canvas(cv); if (!k) return; const [c, W, H] = k, ink = col('--ink'), soft = col('--soft'), rule = col('--rule');
  const two = o.other || []; const L = o.axes ? 36 : 0, B = o.axes ? 24 : 2, x0 = pts.length ? pts[0][0] : 0, xs = Math.max(o.span || 1, pts.length ? pts[pts.length - 1][0] - x0 : 1, two.length ? two[two.length - 1][0] - two[0][0] : 1);
  const top = Math.max(o.min || 1, ...pts.map(p => p[1]), ...two.map(p => p[1]), ...(o.marks || [])) * 1.08, X = t => L + (t - x0) / xs * (W - L - 8), Y = w => H - B - Math.max(0, w) / top * (H - B - 8);
  if (o.axes) {
    c.font = '14px Archivo'; c.fillStyle = soft; c.strokeStyle = rule; c.lineWidth = 1;
    const st = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find(s => top / s <= Math.max(2, (H - B) / 44)) || 2000;
    for (let v = 0; v < top; v += st) { c.beginPath(); c.moveTo(L, Math.round(Y(v)) + .5); c.lineTo(W, Math.round(Y(v)) + .5); c.stroke(); c.textAlign = 'left'; c.fillText(v, 0, Y(v) + 5); }
    if (o.time) { const ts = [5, 10, 15, 30, 60, 120, 300, 600].find(s => xs / s <= W / 70) || 1200; c.textAlign = 'center'; for (let t = ts; t < xs * .97; t += ts) c.fillText(mmss(t), X(t + x0), H - 3); }
  }
  if (two.length > 1) { c.save(); c.setLineDash([2, 7]); c.lineCap = 'round'; c.lineWidth = 3; c.strokeStyle = ink; c.beginPath(); two.forEach((p, i) => { const x = X(p[0] - two[0][0] + x0); i ? c.lineTo(x, Y(p[1])) : c.moveTo(x, Y(p[1])); }); c.stroke(); c.restore(); }
  if (pts.length < 2) return;
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))); c.strokeStyle = ink; c.lineWidth = 3; c.lineJoin = c.lineCap = 'round'; c.stroke();
  if (o.dot) { const p = pts[pts.length - 1]; c.fillStyle = ink; c.beginPath(); c.arc(X(p[0]), Y(p[1]), 6, 0, 7); c.fill(); }
}
// The ruler: it slides under a fixed pointer, so the pour target comes to you.
let tapeAt = 0, tapeTo = null, tapeRaf = 0, tapeT = 0;
// How far apart the marks are: units per small mark, small marks per number, and how much wider than the pour ruler.
const WIDE = { t: 2, n: 5, k: 1 }, MID = { t: 1, n: 5, k: 2.6 }, FINE = { t: .1, n: 10, k: 12 }, zoomFor = goal => goal < 5 ? FINE : goal < 61 ? MID : WIDE;
function tape(w, marks, focus, z = WIDE, unit = '') { const old = tapeTo; tapeTo = { w, marks, focus, z, unit }; if (!old || old.z !== z || old.unit !== unit) tapeAt = w; if (Math.abs(w - tapeAt) > 60 || still.matches) tapeAt = w; if (!tapeRaf && (!old || old.w !== w || old.focus !== focus || old.marks !== marks || old.z !== z || old.ink !== INK || Math.abs(w - tapeAt) > .04)) { tapeT = performance.now(); tapeRaf = requestAnimationFrame(glide); } tapeTo.ink = INK; }
function glide(t) {
  tapeRaf = 0; if (!run || !tapeTo) return; const o = tapeTo; tapeAt += (o.w - tapeAt) * (1 - Math.exp(-Math.min(100, Math.max(4, t - tapeT)) / 110)); tapeT = t; if (Math.abs(o.w - tapeAt) < .04) tapeAt = o.w;
  drawTape(o.marks, o.focus, o.z, o.unit); if (tapeAt !== o.w) tapeRaf = requestAnimationFrame(glide);
}
function drawTape(marks, focus, z, unit) {
  const k = canvas($('#tape')); if (!k) return; const [c, W, H] = k, ink = col('--ink'), rule = col('--rule'), soft = col('--soft');
  const px = clamp(W / 90, 4, 7) * z.k, cx = Math.round(W * .38), X = g => Math.round((cx + (g - tapeAt) * px) * 2) / 2, base = H - 1, a = Math.floor((tapeAt - cx / px) / z.t), b = Math.ceil((tapeAt + (W - cx) / px) / z.t);
  c.fillStyle = col('--key'); if (X(0) < cx) c.fillRect(Math.max(0, X(0)), H * .34, cx - Math.max(0, X(0)), H);
  c.fillStyle = ink; c.textAlign = 'center'; c.font = '500 15px Archivo';
  for (let i = Math.max(0, a); i <= b; i++) {
    const g = round1(i * z.t), ten = i % z.n === 0, x = X(g); c.fillStyle = ten ? ink : soft; c.fillRect(x, base - (ten ? 24 : 11), ten ? 2 : 1, ten ? 24 : 11);
    if (ten && !marks.some(m => Math.abs(m - g) * px < 26) && Math.abs(X(g) - cx) > 14) { c.fillText(g, x + 1, base - 31); }
  }
  marks.forEach((m, i) => { const x = X(m); if (x < -40 || x > W + 40) return; const now = i === focus; c.fillStyle = now ? ink : soft; c.fillRect(x - (now ? 2 : 0), H * .34, now ? 5 : 2, H); c.font = (now ? '700 24px' : '600 17px') + ' Archivo'; const near = Math.abs(x - cx) < 34; c.textAlign = near ? 'left' : 'center'; c.fillText(m + (now ? unit : ''), near ? Math.max(x, cx) + 14 : x + 1, H * .34 - 8); c.textAlign = 'center'; });
  c.fillStyle = ink; c.beginPath(); c.moveTo(cx - 9, 0); c.lineTo(cx + 9, 0); c.lineTo(cx, 14); c.closePath(); c.fill(); c.fillRect(cx - 1, 0, 2, H);
  c.fillStyle = rule; c.fillRect(0, H - 1, W, 1);
}

/* ---------- scale screen ---------- */
let live = [], timed = [], lastT = 0, raf = 0;
const now = () => performance.now() / 1000;
function sample() {
  const n = now(); live.push([n, S.w]); while (live.length && n - live[0][0] > 30) live.shift();
  if (S.t < lastT) timed = [];
  if (S.t > lastT || (S.t > 0 && S.running && (!timed.length || n - timed[timed.length - 1][2] > .45))) {
    const t = S.t > lastT ? S.t : Math.min(S.t + .99, (timed.length ? timed[timed.length - 1][0] : S.t) + .5); if (timed.length < 7200) timed.push([t, S.w, n]);
  }
  lastT = S.t; if (run) runTick(); paint();
}
function paint() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
function weight(el, w) { put1(el, S.over ? 'Over' : g1(w)); el.parentNode.classList.toggle('long', el.textContent.length > 5); }
function draw() {
  if (run) return drawRun(); if (tab !== 'scale') return;
  weight($('#w'), S.w); $('#w').classList.toggle('alert', S.over); put1($('#wt'), mmss(S.t)); put1($('#wf'), g1(S.f));
  put1($('#wr'), db.dose ? '1:' + (S.w > 0 ? (S.w / db.dose).toFixed(1) : '0') : 'Set'); put1($('#wd'), db.dose ? 'for ' + g1(db.dose) + ' g' : 'coffee dose');
  put1($('#wstart'), S.running ? 'Pause' : 'Start'); $('#wsave').disabled = !(timed.length > 5 && !S.running);
  water('#water1', S.conn === 'connected' && S.w > 0 ? .06 + S.w / Math.max(300, db.dose * 17) * .8 : 0);
  const t = timed.length > 1; chart($('#wchart'), t ? timed : live, { axes: true, time: t, span: 30, min: 20, dot: S.conn === 'connected' });
}
const pop = q => move($(q), [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], 450, 'ease-out'), dip = q => move($(q), [{ transform: 'translateY(-14px)', opacity: .25 }, { transform: 'none', opacity: 1 }], 380);
$('#wtare').onclick = () => { if (S.conn === 'connected') dip('#v-scale .big'); link.tare(); };
$('#wstart').onclick = () => { if (need()) { link.timer(S.running ? 2 : 1); paint(); } };
$('#wreset').onclick = () => { if (need()) { link.timer(3); timed = []; paint(); } };
$('#wsave').onclick = () => done({ name: 'Free brew', dose: db.dose, ice: 0, curve: timed.map(p => [round1(p[0]), p[1]]), time: S.t, water: round1(Math.max(...timed.map(p => p[1]))), marks: [] }, '', () => { link.timer(3); timed = []; });
$('#dose').onclick = () => {
  if (db.dose || S.w < 1) return doseSheet();
  db.dose = round1(S.w); save(); paint(); toast('Dose set to ' + g1(db.dose) + ' g', 'Undo', () => { db.dose = 0; save(); paint(); });
};
function doseSheet() {
  sheet('dose', `<h1>Coffee dose</h1><label>Grams<input id="di" inputmode="decimal" value="${db.dose || ''}"></label>
    ${S.w >= 1 ? `<button class="act" data-a="w">Use ${g1(S.w)} g from the scale</button>` : ''}<div class="pair"><button class="act" data-a="x">Clear</button><button class="act main" data-a="s">Set dose</button></div>`, t => {
    const v = t.dataset.a === 'x' ? 0 : t.dataset.a === 'w' ? S.w : parseFloat($('#di').value.replace(',', '.'));
    if (!(v >= 0 && v < 1200)) return toast('Enter the dose in grams.'); db.dose = round1(v); save(); closeSheet(); paint();
  });
}

/* ---------- navigation ---------- */
const TABS = REMOTE ? [['brew', 'Recipes'], ['shelf', 'Shelf'], ['log', 'Journal'], ['look', 'Colors']] : [['scale', 'Scale'], ['brew', 'Recipes'], ['shelf', 'Shelf'], ['log', 'Journal'], ['look', 'Colors'], ['data', 'Backup']];
let mode = 'v60'; // the open recipe category
let tab = TABS[0][0], sub = null; // sub: {kind, id, edit?, x?, fresh?}; x is the draft being edited
$('nav').innerHTML = TABS.map((t, i) => `<button data-tab="${t[0]}" style="--i:${i}">${t[1]}</button>`).join('');
$('nav').onclick = e => { const t = e.target.closest('button'); if (t) { menu(false); go(t.dataset.tab); } };
function go(t) { tab = t; sub = null; render(); arrive(0, 24); }
function arrive(x, y) { move($('#v-' + tab), [{ opacity: 0, transform: `translate(${x}px,${y}px)` }, { opacity: 1, transform: 'none' }], 420); }
function open(kind, id) { sub = { kind, id }; render(); arrive(56, 0); drawIn(); }
function edit(kind, x, fresh) { sub = { kind, id: x.id, edit: true, x: copy(x), fresh }; render(); arrive(56, 0); }
function stepEdit(r, i) { // -1 adds a new one
  const p = ADDS.sweet[1][0], was = i < 0 ? null : r.adds[i]; sub = { kind: 'recipes', id: r.id, edit: true, step: i, was: was && copy(was), x: was ? copy(was) : { t: 'sweet', n: p[0], a: p[1], u: p[2], at: r.kind === 'mat' ? 'whisk' : 'end' } }; render(); arrive(56, 0);
}
function up() { if (sub.vs) { sub = { kind: sub.kind, id: sub.id }; render(); return arrive(-56, 0); } sub = sub.edit && !sub.fresh && sub.kind !== 'grinders' ? { kind: sub.kind, id: sub.id } : null; render(); arrive(-56, 0); }
function render(keep) {
  $$('#menu nav button').forEach(b => b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + tab));
  if (sub && !sub.edit && !byId(sub.kind, sub.id)) sub = null;
  document.body.classList.toggle('sub', !!sub); showStatus(); $('#page').classList.toggle('wet', tab === 'scale');
  const own = sub && sub.kind === 'recipes' && tab === 'brew' && (sub.pick ? 'What is it for?' : sub.step !== undefined ? sub.step < 0 ? 'Add a step' : 'Edit step' : sub.edit ? '' : byId('recipes', sub.id)); // shown beside Back in landscape only
  $('#title').innerHTML = own ? own.name === undefined ? own : kico(kindOf(own), 38) + `<span>${esc(own.name)}</span>` : sub || tab === 'scale' || (REMOTE && !online) ? '' : TABS.find(t => t[0] === tab)[1];
  const at = keep ? $$('#v-' + tab + ' .col, #v-' + tab + ' .recs').map(c => c.scrollTop) : [];
  const v = $('#v-' + tab); if (tab !== 'scale') { v.oninput = v.onchange = null; (sub ? VIEW[(sub.step !== undefined ? 'step' : sub.edit ? 'edit' : 'show') + '_' + sub.kind] : VIEW[tab])(v); if (!keep) v.scrollTop = 0; v.classList.toggle('two', !!sub && sub.kind === 'recipes' && (!sub.edit || sub.step !== undefined)); v.classList.toggle('list', tab === 'brew' && !sub); v.classList.toggle('jour', tab === 'log' && !sub && !!db.brews.length); at.forEach((y, i) => { const c = v.querySelectorAll('.col, .recs')[i]; if (c) c.scrollTop = y; }); }
  paint();
}
const rerender = () => render(true);
function wire(el, fn) { el.onclick = e => { const t = e.target.closest('button, [data-add]'); if (t && !t.dataset.s) fn(t); }; }
const opt = (v, l, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(l)}</option>`;

$('#back').innerHTML = ico('back'); $('#back').onclick = () => { if (sub) up(); };
$('#rquit').innerHTML = ico('close'); $('#wreset').innerHTML = ico('reset'); $('#wsave').innerHTML = ico('save'); $$('.sim').forEach(b => b.innerHTML = ico('drop'));
// The pours of a recipe as a small staircase, the shape its brew curve should take.
function stairs(r) { const own = kindOf(r); if (!byPours(own)) return `<svg viewBox="0 0 84 46" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${SHAPE[own === 'mat' && r.milk ? 'milk' : own]}"/></svg>`; const T = r.end, y = p => 43 - p / 100 * 38; let d = `M2 ${y(0)}`, w = 0; r.pours.forEach((p, i) => { const e = i < r.pours.length - 1 ? r.pours[i + 1].at : T, x = t => 2 + t / T * 80, top = p.at + (e - p.at) * .4; d += `L${x(p.at)} ${y(w)}L${x(top)} ${y(p.to)}`; w = p.to; }); return `<svg viewBox="0 0 84 46" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${d}L82 ${y(100)}"/></svg>`; }
const SHAPE = { esp: 'M2 43L18 42C34 40 44 26 70 5L82 5', aero: 'M2 43L14 5L82 5', mat: 'M2 43L20 41L30 5L82 5', milk: 'M2 43L14 41L22 28L46 28L56 5L82 5' };
function facts(r) { // one line under a recipe's name
  const k = kindOf(r), ice = r.ice ? `, ${iceG(r)}\u00a0g\u00a0ice` : '';
  return k === 'esp' ? `${r.dose} g in, ${outG(r)} g out, ${r.end} s` : k === 'mat' ? `${r.dose} g matcha, ${hot(r)} ml water${r.milk ? `, ${r.milk}\u00a0g\u00a0milk` : ''}${ice}` : `${r.dose} g coffee, ${hot(r)} ml water${ice}`;
}
// The settings of a recipe that does not use timed pours. The water keeps its amount when the dose changes.
const FIELD = {
  dose: [r => r.kind === 'mat' ? 'Matcha' : r.kind === 'esp' ? 'Coffee in' : 'Coffee', r => r.dose + ' g', (r, d) => { const h = hot(r); r.dose = round1(clamp(r.dose + d * .5, .5, 200)); if (r.kind !== 'esp') setHot(r, h); }],
  ratio: [() => 'Ratio', r => '1:' + r.ratio, (r, d) => { r.ratio = round1(clamp(r.ratio + d * .1, 1, 25)); }, r => outG(r) + ' g in the cup'],
  water: [() => 'Water', r => hot(r) + ' g', (r, d) => setHot(r, clamp((Math.round(hot(r) / 5) + d) * 5, 10, 2000)), r => r.kind === 'aero' ? 'Ratio 1:' + Math.round(r.ratio) : ''],
  ice: [() => 'Ice', r => r.ice + '%', (r, d) => { const h = hot(r); r.ice = clamp(r.ice + d * 5, 0, 70); setHot(r, h); }, r => r.ice ? iceG(r) + ' g' : 'None'],
  temp: [() => 'Temperature', r => r.temp + ' °C', (r, d) => { r.temp = clamp(r.temp + d, 60, 100); }],
  steep: [() => 'Steep', r => mmss(r.steep), (r, d) => { r.steep = clamp(r.steep + d * 5, 15, 900); r.end = r.steep + SETTLE + PRESS; }],
  end: [() => 'Shot time', r => r.end + ' s', (r, d) => { r.end = clamp(r.end + d, 5, 120); }],
  early: [() => 'Stop early', r => r.early + ' g', (r, d) => { r.early = round1(clamp(r.early + d * .5, 0, 10)); }, () => 'For the last drips'],
  whisk: [() => 'Whisk', r => r.whisk + ' s', (r, d) => { r.whisk = r.end = clamp(r.whisk + d, 5, 120); }],
  milk: [() => 'Milk', r => r.milk ? r.milk + ' g' : 'None', (r, d) => { r.milk = clamp(r.milk + d * 10, 0, 1000); }] };
const FIELDS = { esp: ['dose', 'ratio', 'end', 'early'], aero: ['dose', 'water', 'temp', 'steep', 'ice'], mat: ['dose', 'water', 'temp', 'whisk', 'milk', 'ice'] };
const outG = r => Math.round(r.dose * r.ratio * 10) / 10;
function setHot(r, h) { // the ratio that gives this much water to pour, with the ice share as it is
  const q = h / (1 - r.ice / 100) / r.dose; for (const k of [0, .01, -.01, .02, -.02, .03, -.03]) { r.ratio = round2(q + k); if (hot(r) === h) return; } r.ratio = round2(q);
}
function fields(r, keep) {
  const L = FIELDS[r.kind], text = () => { const o = { facts: facts(r) }; L.forEach(k => { o[k] = FIELD[k][1](r); if (FIELD[k][3]) o[k + 'n'] = FIELD[k][3](r); }); ownSteps(r, null).forEach((q, i) => { if (q[1]) o['q' + i] = q[1]; }); return o; }, x = text();
  return L.map(k => `<div class="line"><div>${FIELD[k][0](r)}${x[k + 'n'] ? `<br><span class="soft num" data-o="${k}n">${x[k + 'n']}</span>` : ''}</div>${stepper(k, FIELD[k][0](r).toLowerCase(), x[k], d => { const n = ownSteps(r, null).length; FIELD[k][2](r, d); keep(); if (ownSteps(r, null).length !== n) setTimeout(rerender); return text(); })}</div>`).join('');
}
// What will happen, as rows of [step, amount or time]. The grind is left empty here when it is not known.
// Each row carries the name of its step, so that added steps find their place. An added row also carries its number.
const addRow = (x, i) => [esc(x.n), amountOf(x), '', i];
const ownSteps = (r, ref) => [...weave(r, baseSteps(r, ref), q => q[2], addRow), ...added(r, 'end', addRow)];
function baseSteps(r, ref) {
  const g = ['Grind', ref ? setting(ref.s) : '', 'grind'], ice = n => r.ice ? [[n, iceG(r) + ' g', 'ice']] : [];
  if (r.kind === 'esp') return [['Weigh coffee', r.dose + ' g', 'beans'], g, ['Cup on, tare', '0.0 g'], ['Pull the shot', outG(r) + ' g']];
  if (r.kind === 'aero') return [['Weigh coffee', r.dose + ' g', 'beans'], g, ...ice('Add ice to the server'), ['Pour water, plunger on', '0:00'], ['Swirl', mmss(r.steep)], ['Press', mmss(r.steep + SETTLE)], ['Done', mmss(r.end)]];
  return [['Sift matcha into the bowl', r.dose + ' g', 'beans'], ['Add water', hot(r) + ' g', 'water'], ['Whisk', r.whisk + ' s', 'whisk'], ...ice('Ice in the glass'), ...(r.milk ? [['Add milk', r.milk + ' g', 'milk']] : [])];
}
function drawIn() { // the curve of a saved brew draws itself once
  if (!sub || sub.kind !== 'brews' || sub.vs || still.matches) return; const b = byId('brews', sub.id), cv = $('#v-log canvas'), t0 = performance.now(); if (!b || b.curve.length < 3) return;
  const max = Math.max(...b.curve.map(p => p[1])), f = t => { if (!cv.isConnected || (sub && sub.vs)) return; const k = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - k, 3); chart(cv, b.curve.slice(0, Math.max(2, Math.ceil(b.curve.length * e))), { axes: true, time: true, marks: b.marks, span: b.curve[b.curve.length - 1][0] - b.curve[0][0], min: max }); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
}

const VIEW = {
  look(v) {
    v.innerHTML = `<div id="swatches">${SCHEMES.map(c => { const k = shades(isDark() ? c.night : c.day); return `<button class="sw${c.id === look.scheme ? ' on' : ''}" data-c="${c.id}" aria-pressed="${c.id === look.scheme}" style="background:${k.paper};color:${k.ink}"><svg viewBox="0 0 400 100" preserveAspectRatio="none" style="fill:${k.key}"><path d="M0 100V20C70 -8 130 -8 200 20S330 48 400 20V100Z"/></svg><span>${c.name}</span><b>18.0</b></button>`; }).join('')}</div>
      <h2>Brightness</h2><div class="seg gap-s">${[['auto', 'Follow phone'], ['day', 'Light'], ['night', 'Dark']].map(m => `<button data-m="${m[0]}" class="${m[0] === look.mode ? 'on' : ''}" aria-pressed="${m[0] === look.mode}">${m[1]}</button>`).join('')}</div>`;
    v.onclick = e => { const t = e.target.closest('button'); if (!t) return; setLook(t.dataset.c ? { scheme: t.dataset.c } : { mode: t.dataset.m }); };
  },
  /* ---- recipes ---- */
  brew(v) {
    const list = db.recipes.filter(r => kindOf(r) === mode);
    v.innerHTML = `<div class="cats" role="group" aria-label="Recipe categories">${MODES.map(([k, n]) => `<button data-k="${k}" class="${k === mode ? 'on' : ''}" aria-pressed="${k === mode}">${kico(k)}<span>${n}</span><small class="num">${db.recipes.filter(r => kindOf(r) === k).length}</small></button>`).join('')}</div>
      <div class="recs">${list.map(r => `<button class="card" data-r="${r.id}">${kico(mode)}<div><b>${esc(r.name)}</b><span class="soft num">${facts(r)}</span></div>${stairs(r)}</button>`).join('') || `<p class="soft none">No ${MODES.find(m => m[0] === mode)[1]} recipes yet.</p>`}<button class="link" data-a="new">New recipe</button></div>`;
    wire(v, t => { if (t.dataset.k) { if (t.dataset.k === mode) return; mode = t.dataset.k; render(); return move(v.querySelector('.recs'), [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], 320); }
      if (t.dataset.r) return open('recipes', t.dataset.r); sub = { kind: 'recipes', edit: true, fresh: true, pick: true }; render(); arrive(56, 0); });
  },
  show_recipes(v) {
    const r = byId('recipes', sub.id), kind = kindOf(r), own = !byPours(kind), bean = kind === 'mat' ? null : byId('beans', db.bean), gr = byId('grinders', db.grinder) || db.grinders[0], ref = gr && refFor(bean, r.id, gr.id);
    const text = () => { const o = { dose: r.dose + ' g', ratio: '1:' + r.ratio, ice: r.ice + '%', iceg: r.ice ? iceG(r) + ' g' : 'None', iceg2: iceG(r) + ' g', icep: r.ice + '% of the drink', sum: `${hot(r)} ml water${r.temp ? ' at ' + r.temp + ' °C' : ''}${r.ice ? ', ' + iceG(r) + ' g ice' : ''}` }; r.pours.forEach((p, i) => { const q = pourAt(r, i); o['g' + i] = `${q.ml} ml, ${q.pct}%`; o['s' + i] = `Scale reads ${q.sum} g`; }); return o; }, x = text();
    const b = (k, st, lo, hi) => d => { r[k] = round1(clamp(r[k] + d * st, lo, hi)); put('recipes', r); return text(); };
    const f = own ? fields(r, () => put('recipes', r)) : null, steps = own ? ownSteps(r, ref) : null;
    const mark = (i, n) => `<div class="add">${addIcon(r.adds[i].t)}<span>${n}</span></div>`, tap = i => i === undefined ? '' : ` class="added" data-add="${i}" role="button"`, side = (w, q) => `<tr${tap(q[3])}><td>${w}</td><td>${mark(q[3], q[0])}</td><td>${q[1]}</td></tr>`;
    const before = own ? [] : slots(r).filter(k => k !== 'end').flatMap(k => [...(k === 'ice' ? [`<tr><td>Before</td><td>Ice in the server<small data-o="icep">${x.icep}</small></td><td data-o="iceg2">${x.iceg2}</td></tr>`] : []), ...added(r, k, addRow)]);
    v.innerHTML = `<div class="col"><h1 class="rname">${kico(kind, 38)}<span>${esc(r.name)}</span></h1>${own ? `<p class="num sum" data-o="facts">${facts(r)}</p><div class="gap-s">${f}</div>` : `<p class="num" data-o="sum">${x.sum}</p>
      <div class="line gap-s"><span>Coffee</span>${stepper('dose', 'coffee', x.dose, b('dose', .5, 1, 200))}</div><div class="line"><span>Ratio</span>${stepper('ratio', 'water', x.ratio, b('ratio', .5, 2, 25))}</div><div class="line"><div>Ice<br><b class="num" data-o="iceg">${x.iceg}</b></div>${stepper('ice', 'ice', x.ice, d => { const had = r.ice; const o = b('ice', 5, 0, 70)(d); if (!had !== !r.ice) setTimeout(rerender); return o; })}</div>`}
      ${REMOTE || kind === 'mat' ? '' : `<label class="line">Beans<select id="bean">${opt('', db.beans.length ? 'Not chosen' : 'None on your shelf', !bean)}${db.beans.map(q => opt(q.id, q.name, q === bean)).join('')}</select></label>
        ${db.grinders.length > 1 ? `<label class="line">Grinder<select id="gr">${db.grinders.map(q => opt(q.id, q.name, q === gr)).join('')}</select></label>` : ''}
        ${bean && gr ? `<div class="line"><div>Grind<br><span class="soft">${ref ? esc(gr.name + (ref.r === r.id ? '' : ref.r ? ', from ' + (byId('recipes', ref.r) || { name: 'another recipe' }).name : ', any recipe')) : 'No setting saved for ' + esc(gr.name)}</span></div>${ref ? `<span class="val">${setting(ref.s)}</span>` : '<button class="link" data-a="ref">Add</button>'}</div>` : ''}`}
      ${!REMOTE && bean && bean.left != null && bean.left < r.dose ? `<p class="alert num gap-s">Only ${grams(bean.left)} of ${esc(bean.name)} left, this needs ${r.dose} g.</p>` : ''}
      </div><div class="col"><table class="gap-s${own ? ' own' : r.adds.length ? ' adds' : ''}">${own ? steps.map((q, i) => `<tr${tap(q[3])}><td>${q[3] === undefined ? q[0] : mark(q[3], q[0])}</td><td data-o="q${i}">${q[1] || 'Not set'}</td></tr>`).join('') : `${before.map(q => typeof q === 'string' ? q : side('Before', q)).join('')}${r.pours.map((p, i) => `<tr><td>${mmss(p.at)}</td><td>${esc(p.n)}<small data-o="s${i}">${x['s' + i]}</small></td><td data-o="g${i}">${x['g' + i]}</td></tr>`).join('')}<tr><td>${mmss(r.end)}</td><td>Done</td><td></td></tr>${added(r, 'end', addRow).map(q => side('After', q)).join('')}`}</table>
      <div class="pair gap-s stick"><button class="act" data-a="step">Add step</button>${REMOTE ? '' : `<button class="act main" data-a="go">${kind === 'esp' ? 'Start shot' : kind === 'mat' ? 'Start matcha' : 'Start brew'}</button>`}</div><div class="pair" style="margin-top:10px"><button class="act" data-a="edit">Edit recipe</button><button class="act" data-a="copy">Duplicate</button></div></div>`;
    v.onchange = e => { if (e.target.id === 'bean') db.bean = e.target.value; if (e.target.id === 'gr') db.grinder = e.target.value; save(); rerender(); };
    wire(v, t => t.dataset.add ? stepEdit(r, +t.dataset.add) : ({ back: up, step() { if (r.adds.length >= MOST) return toast(`A recipe can have ${MOST} added steps.`); stepEdit(r, -1); }, go() { brewRecipe(r.id); }, edit() { edit('recipes', r); }, ref() { refSheet(bean, -1, r.id); },
      copy() { edit('recipes', Object.assign(copy(r), { id: newId('r'), name: r.name + ' copy' }), true); } })[t.dataset.a]());
  },
  step_recipes(v) {
    const r = byId('recipes', sub.id), x = sub.x, fresh = sub.step < 0; if (!r) { sub = null; return setTimeout(render); }
    const top = x.u === 'g' ? 500 : 20, size = d => { const a = x.a; if (x.u !== 'g') return x.u === 'tsp' ? .5 : 1; return d > 0 ? a < 5 ? .5 : a < 50 ? 1 : 5 : a <= 5 ? .5 : a <= 50 ? 1 : 5; };
    v.innerHTML = `<div class="col form"><h1 class="rname"><span>${fresh ? 'Add a step' : 'Edit step'}</span></h1>
      <div class="seg sorts">${Object.keys(ADDS).map(k => `<button data-t="${k}" class="${k === x.t ? 'on' : ''}" aria-pressed="${k === x.t}">${addIcon(k)}<span>${ADDS[k][0]}</span></button>`).join('')}</div>
      <div class="chips">${ADDS[x.t][1].map((p, i) => `<button data-p="${i}" class="${p[0] === x.n ? 'on' : ''}" aria-pressed="${p[0] === x.n}">${p[0]}</button>`).join('')}</div>
      <label>Name<input id="an" maxlength="24" value="${esc(x.n)}" placeholder="Type your own"></label></div>
      <div class="col form"><div class="line bare"><div>Amount<br><span class="soft">${x.u === 'g' ? 'Weighed live' : 'Tap when it is in'}</span></div>${stepper('amt', 'to add', amountOf(x), d => { x.a = round1(clamp(x.a + d * size(d), x.u === 'g' || x.u === 'tsp' ? .5 : 1, top)); return { amt: amountOf(x) }; })}</div>
      <div class="seg">${Object.keys(UNITS).map(u => `<button data-u="${u}" class="${u === x.u ? 'on' : ''}" aria-pressed="${u === x.u}">${UNITS[u][1]}</button>`).join('')}</div>
      <label class="line bare">When<select id="aw">${slots(r).map(k => opt(k, afterName(r, k), k === slotOf(r, x))).join('')}</select></label>
      <div class="pair">${fresh ? '' : '<button class="act alert" data-a="del">Remove</button>'}<button class="act main" data-a="save">Save step</button></div></div>`;
    v.oninput = e => { if (e.target.id !== 'an') return; x.n = e.target.value; v.querySelectorAll('.chips button').forEach(b => { const on = b.textContent === x.n; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); };
    v.onchange = e => { if (e.target.id === 'aw') x.at = e.target.value; };
    const keep = next => { // the recipe may have changed on the other device since this was opened
      const was = JSON.stringify(sub.was), i = fresh ? -1 : r.adds.findIndex(q => JSON.stringify(q) === was); if (i >= 0) r.adds.splice(i, 1, ...next); else r.adds.push(...next); put('recipes', CLEAN.recipes(r)); up(); };
    const pick = p => { [x.n, x.a, x.u] = p; rerender(); };
    wire(v, t => { const d = t.dataset;
      if (d.t) { if (d.t !== x.t) { x.t = d.t; pick(ADDS[x.t][1][0]); } return; } if (d.p) return pick(ADDS[x.t][1][d.p]);
      if (d.u) { if (d.u !== x.u) { x.u = d.u; x.a = d.u === 'g' ? 10 : 1; rerender(); } return; }
      if (d.a === 'del') return keep([]); if (!x.n.trim()) { $('#an').placeholder = 'Give it a name'; $('#an').value = x.n = ''; return $('#an').focus(); } keep([x]); });
  },
  edit_recipes(v) {
    if (sub.pick) {
      v.innerHTML = `<h1 class="rname">What is it for?</h1><div class="picks">${MODES.map(([k, n, d]) => `<button data-k="${k}">${kico(k, 84, 2.2)}<div><b>${n}</b><span class="soft">${d}</span></div></button>`).join('')}</div>`;
      return wire(v, t => { mode = t.dataset.k; edit('recipes', begins(mode, { id: newId('r') }), true); });
    }
    const r = sub.x; if (!MODES.some(m => m[0] === r.kind)) r.kind = kindOf(r);
    const pick = `<label class="gap-s">Category<select id="ek">${MODES.map(m => opt(m[0], m[1], m[0] === r.kind)).join('')}</select></label>`, bye = sub.fresh ? '' : '<button class="act alert" data-a="del" style="margin-top:12px">Delete recipe</button>';
    const keep = () => { const c = CLEAN.recipes(r); mode = c.kind; put('recipes', c); open('recipes', c.id); }, del = () => { const g = byId('recipes', r.id); sub = null; if (g) drop('recipes', g); render(); };
    const typed = e => { if (e.target.id === 'en') r.name = e.target.value; };
    v.onchange = e => { if (e.target.id !== 'ek') return; const from = r.kind, to = e.target.value; if (byPours(from) && !byPours(to)) sub.was = { pours: r.pours, dose: r.dose, ratio: r.ratio, ice: r.ice, temp: r.temp, end: r.end };
      r.kind = to; if (byPours(from) && byPours(to)) return rerender(); Object.assign(r, EXTRA, copy(START[to]), byPours(to) ? sub.was : null); rerender(); };
    if (!byPours(r.kind)) {
      v.innerHTML = `<label>Recipe name<input id="en" maxlength="40" value="${esc(r.name)}"></label>${pick}<div class="gap-s">${fields(r, () => {}, true)}</div><button class="act main gap-s" data-a="save">Save recipe</button>${bye}`;
      v.oninput = typed; return wire(v, t => ({ save: keep, del })[t.dataset.a]());
    }
    const P = r.pours;
    const text = () => { const o = { temp: r.temp ? r.temp + ' °C' : 'Cold', end: mmss(r.end), dose: r.dose + ' g', ratio: '1:' + r.ratio, ice: r.ice + '%', iceg: r.ice ? iceG(r) + ' g' : 'None', sum: hot(r) + ' ml of water to pour' }; P.forEach((p, i) => { const q = pourAt(r, i); o['at' + i] = mmss(p.at); o['to' + i] = q.pct + '%'; o['ml' + i] = q.ml + ' ml'; }); return o; }, x = text();
    const fix = () => { r.end = Math.max(r.end, P[P.length - 1].at + 15); return text(); };
    const b = (k, st, lo, hi) => d => { r[k] = round1(clamp(r[k] + d * st, lo, hi)); return text(); };
    const share = i => d => { // this pour grows, the last one gives, the rest keep their size
      const n = P.length - 1, own = P[i].to - (i ? P[i - 1].to : 0) + d * 5, rest = 100 - P[n - 1].to - d * 5; if (own >= 5 && rest >= 5) for (let k = i; k < n; k++) P[k].to += d * 5; return text(); };
    const pour = (i, f, st) => d => { // pours stay in order between their neighbours
      const lo = i ? P[i - 1][f] + st : f === 'at' ? 0 : 5, hi = i < P.length - 1 ? P[i + 1][f] - st : f === 'at' ? 1200 : 100; if (hi >= lo && !(f === 'at' && !i)) P[i][f] = clamp(P[i][f] + d * st, lo, hi); return fix(); };
    v.innerHTML = `<label>Recipe name<input id="en" maxlength="40" value="${esc(r.name)}"></label>${pick}
      <div class="line gap-s"><span>Coffee</span>${stepper('dose', 'coffee', x.dose, b('dose', .5, 1, 200))}</div><div class="line"><span>Ratio</span>${stepper('ratio', 'water', x.ratio, b('ratio', .5, 2, 25))}</div><div class="line"><div>Ice<br><b class="num" data-o="iceg">${x.iceg}</b></div>${stepper('ice', 'ice', x.ice, b('ice', 5, 0, 70))}</div>
      <div class="line"><span>Water temperature</span>${stepper('temp', 'heat', x.temp, d => { r.temp = !r.temp ? (d > 0 ? 80 : 0) : r.temp + d < 60 ? 0 : Math.min(100, r.temp + d); return text(); })}</div><div class="line"><span>Done at</span>${stepper('end', 'time', x.end, d => { r.end = Math.min(1800, r.end + d * 5); return fix(); })}</div>
      <h2 class="gap">Pours</h2><p class="soft"><span class="num" data-o="sum">${x.sum}</span>. The last pour takes whatever the others leave.</p>
      ${P.map((p, i) => `<div style="border-bottom:1px solid var(--rule);padding:12px 0"><div style="display:flex;gap:16px;align-items:flex-end"><label style="flex:1">Pour ${i + 1}<input data-pn="${i}" maxlength="24" value="${esc(p.n)}"></label>${P.length > 1 ? `<button class="link alert" data-del="${i}" style="align-self:flex-end">Remove</button>` : ''}</div>
        <div class="tight" style="display:flex;justify-content:space-between;align-items:center;min-height:52px;margin-top:10px">${i ? stepper('at' + i, 'delay', x['at' + i], pour(i, 'at', 5)) : '<span>Starts at 0:00</span>'}${i < P.length - 1 ? stepper('to' + i, 'water', x['to' + i], share(i), 'ml' + i, x['ml' + i]) : `<span class="rest num"><span data-o="to${i}">${x['to' + i]}</span><small data-o="ml${i}">${x['ml' + i]}</small></span>`}</div></div>`).join('')}
      <button class="link gap-s" data-a="add">Add pour</button><button class="act main gap-s" data-a="save">Save recipe</button>${bye}`;
    v.oninput = e => { if (e.target.id === 'en') r.name = e.target.value; else if (e.target.dataset.pn) P[e.target.dataset.pn].n = e.target.value; };
    wire(v, t => {
      if (t.dataset.del) { P.splice(+t.dataset.del, 1); P[0].at = 0; P[P.length - 1].to = 100; return rerender(); }
      ({ back: up, add() { const l = P[P.length - 1], b = P.length > 1 ? P[P.length - 2].to : 0; if (100 - b < 10 || P.length >= 10) return toast('No room for another pour.');
          l.to = Math.round((b + 100) / 10) * 5; P.push({ n: 'Pour ' + (P.length + 1), at: l.at + 30, to: 100 }); fix(); rerender(); },
        save: keep, del })[t.dataset.a]();
    });
  },

  /* ---- shelf: beans and grinders ---- */
  shelf(v) {
    v.innerHTML = `<h2>Beans</h2>${db.beans.length ? db.beans.map(b => { const r = b.refs[0], g = r && byId('grinders', r.g); return `<button class="card" data-b="${b.id}"><div><b>${esc(b.name)}</b><span class="soft">${esc([b.roaster, b.roast].filter(Boolean).join(', ') || (b.date ? age(b.date) : b.left == null ? 'No details yet' : ''))}</span>${b.left == null ? '' : `<span class="num ${isLow(b) ? 'alert' : 'soft'}" style="display:block">${stock(b)}</span>${bar(b)}`}</div>${g ? `<span class="val">${setting(r.s)}</span>` : ''}</button>`; }).join('') : '<p class="soft" style="margin-top:6px">Add the beans you have, then note the grind that works for each recipe.</p>'}
      <button class="link gap-s" data-a="bean">Add beans</button>
      <h2 class="gap">Grinders</h2>${db.grinders.map(g => `<button class="card" data-g="${g.id}"><div><b>${esc(g.name)}</b><span class="soft num">${setting(g.min)} to ${setting(g.max)}, in steps of ${setting(g.step)}</span></div></button>`).join('')}
      <button class="link gap-s" data-a="grinder">Add grinder</button>`;
    wire(v, t => t.dataset.b ? open('beans', t.dataset.b) : t.dataset.g ? edit('grinders', byId('grinders', t.dataset.g)) : t.dataset.a === 'bean' ? newBeans()
      : edit('grinders', { id: newId('g'), name: '', min: 1, max: 40, step: 1 }, true));
  },
  show_beans(v) {
    const b = byId('beans', sub.id), refs = b.refs.map((r, i) => ({ r, i, g: byId('grinders', r.g) })).filter(q => q.g);
    v.innerHTML = `<h1>${esc(b.name)}</h1><p class="soft">${esc([b.roaster, b.roast && b.roast + ' roast', b.date && age(b.date)].filter(Boolean).join(', '))}</p>${b.notes ? `<p style="white-space:pre-wrap;margin-top:8px;overflow-wrap:anywhere">${esc(b.notes)}</p>` : ''}
      ${b.left == null ? '' : `<p class="num gap-s ${isLow(b) ? 'alert' : ''}"><b>${stock(b)}</b>${b.bag ? `<br><span class="soft">${grams(b.bag)} bag</span>` : ''}</p>${bar(b)}`}
      <h2 class="gap">Grind settings</h2>${refs.length ? refs.map(q => `<button class="card" data-ref="${q.i}"><div><b>${esc(q.r.r ? (byId('recipes', q.r.r) || { name: 'Deleted recipe' }).name : 'Any recipe')}</b><span class="soft">${esc(q.g.name + (q.r.n ? ', ' + q.r.n : ''))}</span></div><span class="val">${setting(q.r.s)}</span></button>`).join('') : '<p class="soft" style="margin-top:6px">Nothing noted yet.</p>'}
      <button class="link gap-s" data-a="add">Add grind setting</button><div class="pair gap"><button class="act" data-a="edit">Edit beans</button><button class="act" data-a="bag">New bag</button></div>`;
    wire(v, t => t.dataset.ref ? refSheet(b, +t.dataset.ref) : ({ back: up, add() { refSheet(b, -1); }, edit() { edit('beans', b); }, bag() { edit('beans', Object.assign(copy(b), { left: b.bag, date: '' })); toast('Set the new roast date and weight.'); } })[t.dataset.a]());
  },
  edit_beans(v) {
    const b = sub.x, roasts = ['', 'Light', 'Medium light', 'Medium', 'Medium dark', 'Dark'];
    v.innerHTML = `<label>Name<input data-f="name" maxlength="60" value="${esc(b.name)}"></label><label class="gap-s">Roaster<input data-f="roaster" maxlength="60" value="${esc(b.roaster)}"></label>
      <label class="gap-s">Roast<select data-f="roast">${roasts.map(r => opt(r, r || 'Not set', r === b.roast)).join('')}</select></label><label class="gap-s">Roasted on<input type="date" data-f="date" max="${today()}" value="${esc(b.date)}"></label>
      <div style="display:flex;gap:12px" class="gap-s"><label style="flex:1;min-width:0">Bag weight, g<input data-f="bag" inputmode="decimal" value="${b.bag == null ? '' : b.bag}"></label><label style="flex:1;min-width:0">Left in bag, g<input data-f="left" inputmode="decimal" value="${b.left == null ? '' : b.left}"></label></div><p class="soft" style="margin-top:8px">Each saved brew takes its dose off what is left.</p>
      <label class="gap-s">Notes<textarea data-f="notes" rows="3" maxlength="500">${esc(b.notes)}</textarea></label><button class="act main gap" data-a="save">Save beans</button>${sub.fresh ? '' : '<button class="act alert" data-a="del" style="margin-top:12px">Delete beans</button>'}`;
    let same = b.left == null; // while adding a bag, a full bag is the obvious starting point
    v.oninput = e => { const f = e.target.dataset.f; if (!f) return; b[f] = e.target.value; if (f === 'left') same = false; if (f === 'bag' && same) { b.left = b.bag; v.querySelector('[data-f=left]').value = b.bag; } };
    wire(v, t => ({ back: up, save() { b.name = b.name.trim(); if (!b.name) return toast('Give the beans a name.'); const live = byId('beans', b.id); if (live) b.refs = live.refs; put('beans', CLEAN.beans(b)); if (sub.fresh && !REMOTE) { db.bean = b.id; save(); } open('beans', b.id); },
      del() { const g = byId('beans', b.id); sub = null; if (g) drop('beans', g); render(); } })[t.dataset.a]());
  },
  edit_grinders(v) {
    const g = sub.x; const f = (k, l) => `<label style="flex:1;min-width:0">${l}<input data-f="${k}" inputmode="decimal" value="${typeof g[k] === 'number' ? setting(g[k]) : esc(g[k])}"></label>`;
    v.innerHTML = `<label>Grinder<input data-f="name" maxlength="40" value="${esc(g.name)}"></label><div style="display:flex;gap:20px" class="gap-s">${f('min', 'Finest')}${f('max', 'Coarsest')}${f('step', 'One click')}</div>
      <p class="soft gap-s">One click is the smallest step on the dial. On the Opus that is 0.25.</p><button class="act main gap" data-a="save">Save grinder</button>${sub.fresh ? '' : '<button class="act alert" data-a="del" style="margin-top:12px">Delete grinder</button>'}`;
    v.oninput = e => { if (e.target.dataset.f) g[e.target.dataset.f] = e.target.value; };
    wire(v, t => ({ back: up, save() { const n = k => parseFloat(String(g[k]).replace(',', '.')), a = n('min'), b = n('max'), s = n('step'); if (!g.name.trim()) return toast('Give the grinder a name.'); if (!(a >= 0 && b > a && s > 0 && s <= b - a)) return toast('Check the numbers: finest must be below coarsest.');
        put('grinders', CLEAN.grinders({ id: g.id, name: g.name.trim(), min: a, max: b, step: s })); sub = null; render(); }, del() { const q = byId('grinders', g.id); sub = null; if (q) drop('grinders', q); render(); } })[t.dataset.a]());
  },

  /* ---- journal ---- */
  log(v) {
    if (!db.brews.length) { v.innerHTML = `<h1>No brews yet</h1><p class="soft" style="margin:8px 0 20px">Finished brews are kept here with their curve, beans, grind and your notes.</p>${REMOTE ? '' : '<button class="act main">Choose a recipe</button>'}`; return wire(v, () => go('brew')); }
    v.innerHTML = db.brews.map(b => `<button class="card" data-b="${b.id}">${brewIcon(b)}<div><b>${esc(b.bean || b.name)}</b><span class="soft num">${esc(when(b.id))}${b.bean ? '<br>' + esc(b.name) : ''}${b.rate ? '<br>Rated ' + b.rate + ' of 5' : ''}</span></div><canvas></canvas></button>`).join('');
    v.querySelectorAll('canvas').forEach((c, i) => chart(c, db.brews[i].curve)); wire(v, t => open('brews', t.dataset.b));
  },
  show_brews(v) {
    const b = byId('brews', sub.id), vs = sub.vs && byId('brews', sub.vs); if (vs) return compareView(v, b, vs); const again = !REMOTE && recipeOf(b);
    v.innerHTML = `<div class="top"><div><h1>${esc(b.bean || b.name)}</h1><p class="soft num">${esc((b.bean ? b.name + ', ' : '') + when(b.id))}</p></div>${brewKind(b) === 'mat' || !db.beans.length ? '' : `<button class="link" data-a="bean">${b.bean ? 'Change beans' : 'Choose beans'}</button>`}</div><canvas style="width:100%;height:220px;margin:16px 0 8px"></canvas>
      <table>${brewFacts(b).filter(q => q[1]).map(q => `<tr><td>${q[0]}</td><td${q[0] === 'Extras' ? ' class="wrap"' : ''}>${esc(q[1])}</td></tr>`).join('')}</table>
      <div class="gap-s">${rates(b.rate)}</div><label class="gap-s">Notes<textarea id="bn" rows="3" maxlength="500">${esc(b.note)}</textarea></label>
      ${again ? '<button class="act main gap-s" data-a="again">Brew again</button>' : ''}<div class="pair" style="margin-top:${again ? 10 : 16}px">${db.brews.length > 1 ? '<button class="act" data-a="cmp">Compare</button>' : ''}${REMOTE ? '' : '<button class="act" data-a="share">Share CSV</button>'}</div><button class="link alert gap-s" data-a="del">Delete brew</button>`;
    chart(v.querySelector('canvas'), b.curve, { axes: true, time: true, marks: b.marks });
    v.oninput = e => { if (e.target.id === 'bn') { b.note = e.target.value; put('brews', b); } };
    wire(v, t => { if (t.dataset.n) { b.rate = b.rate === +t.dataset.n ? 0 : +t.dataset.n; put('brews', b); return rerender(); }
      ({ again() { brewAgain(b); }, cmp() { compareSheet(b); }, bean() { changeBeans(b); }, share() { if (N) N.share(b.name + ', ' + when(b.id), 'seconds,grams\n' + b.curve.map(p => p.join(',')).join('\n')); else toast('Sharing works in the installed app.'); }, del() { sub = null; drop('brews', b); render(); } })[t.dataset.a](); });
  },

  /* ---- backup ---- */
  data(v) {
    const n = db.lastBackup ? Math.floor((Date.now() - new Date(db.lastBackup)) / 864e5) : -1;
    v.innerHTML = `<h2>${n < 0 ? 'No backup yet' : n === 0 ? 'Backed up today' : n === 1 ? 'Backed up yesterday' : `Backed up ${n} days ago`}</h2><p class="num" style="margin-top:6px">${tally(db)}</p><p class="soft gap-s">A backup is one file with everything in it. Keep it outside this phone, in Google Drive or OneDrive for example, so it survives a lost phone.</p>
      <button class="act main gap" data-a="out">Back up now</button><button class="act" data-a="in" style="margin-top:10px">Restore from a file</button>`;
    wire(v, t => { if (!N) return toast('Backups work in the installed app.'); if (t.dataset.a === 'in') return N.openBackup(); if (dbError) return toast('Your data could not be opened, so there is nothing safe to back up.'); N.saveBackup(`Pourline backup ${today()}.json`, makeBackup()); });
  }
};
const brewKind = b => { const r = recipeOf(b); return r ? kindOf(r) : ''; }, brewIcon = b => { const k = brewKind(b); return k ? kico(k) : ''; };
// The words that depend on what was made. The rows stay in the same order so that any two brews can be compared.
const brewFacts = b => [[brewKind(b) === 'mat' ? 'Whisk' : 'Time', mmss(b.time)], [brewKind(b) === 'mat' ? 'Matcha' : 'Coffee', b.dose ? g1(b.dose) + ' g' : ''], [brewKind(b) === 'esp' ? 'In cup' : 'Water', g1(b.water) + ' g'], ['Temp', b.temp ? b.temp + ' °C' : ''], ['Ice', b.ice ? b.ice + ' g' : ''], ['Milk', b.recipe && b.recipe.milk ? b.recipe.milk + ' g' : ''], ['Extras', b.recipe && b.recipe.adds ? b.recipe.adds.map(x => x.n + ' ' + amountOf(x)).join(', ') : ''], ['Ratio', b.dose && brewKind(b) !== 'mat' ? '1:' + ((b.water + b.ice) / b.dose).toFixed(1) : ''], ['Grind', b.grind || '']];
function changeBeans(b) {
  const now = beanOf(b);
  beanSheet({ h: 'Which beans did you use?', p: b.dose ? `The ${grams(b.dose)} will move to the beans you pick.` : '', dose: 0, on: now ? now.id : b.bean ? null : '', tag: 'Saved now', none: 'No beans', g: '' }, async id => {
    closeSheet(); if (now ? now.id === id : !id && !b.bean) return;
    if (REMOTE) { const j = await api({ op: 'bean', id: b.id, bean: id }); rev = 0; await pull(); return toast(j && j.said ? j.said : 'That did not work. Try again.'); }
    const m = moveBeans(b, id); rerender(); if (m) toast(m.said, 'Undo', () => { m.back(); render(); });
  });
}
function compareSheet(b) { // brews of the same recipe or beans first
  const near = q => (q.bean && q.bean === b.bean ? 2 : 0) + (q.name === b.name ? 1 : 0), list = db.brews.filter(q => q !== b).map((q, i) => [q, near(q), i]).sort((x, y) => y[1] - x[1] || x[2] - y[2]).slice(0, 40).map(q => q[0]);
  sheet('compare', `<h1>Compare with</h1>${list.map(q => `<button class="card" data-v="${q.id}" style="margin-top:10px">${brewIcon(q)}<div><b>${esc(q.bean || q.name)}</b><span class="soft num">${esc(when(q.id))}${q.grind ? '<br>' + esc(q.grind) : ''}${q.rate ? '<br>Rated ' + q.rate + ' of 5' : ''}</span></div><canvas></canvas></button>`).join('')}`, t => { closeSheet(); sub = { kind: 'brews', id: b.id, vs: t.dataset.v }; render(); arrive(56, 0); });
  $$('#sheet canvas').forEach((c, i) => chart(c, list[i].curve)); $('#sheet').scrollTop = 0;
}
function compareView(v, a, b) {
  const A = brewFacts(a), B = brewFacts(b); A.push(['Rating', a.rate ? a.rate + ' of 5' : '']); B.push(['Rating', b.rate ? b.rate + ' of 5' : '']); const head = q => `<b>${esc(q.bean || q.name)}</b><small>${esc(when(q.id))}</small>`;
  v.innerHTML = `<h1>Compare brews</h1><canvas style="width:100%;height:240px;margin:16px 0 8px"></canvas><table class="cmp"><tr><td></td><td><i class="key"></i>${head(a)}</td><td><i class="key dots"></i>${head(b)}</td></tr>${A.map((q, i) => q[1] || B[i][1] ? `<tr><td>${q[0]}</td><td class="${q[1] !== B[i][1] ? 'diff' : ''}">${esc(q[1] || 'Not set')}</td><td class="${q[1] !== B[i][1] ? 'diff' : ''}">${esc(B[i][1] || 'Not set')}</td></tr>` : '').join('')}${a.note || b.note ? `<tr><td>Notes</td><td class="note">${esc(a.note)}</td><td class="note">${esc(b.note)}</td></tr>` : ''}</table>
    <button class="act gap-s" data-a="cmp">Pick another brew</button>`;
  chart(v.querySelector('canvas'), a.curve, { axes: true, time: true, other: b.curve }); v.oninput = null; wire(v, () => compareSheet(a));
}
const when = id => new Date(+id).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const rates = v => `<div class="rate" role="group" aria-label="Rating out of 5">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" aria-pressed="${n === v}" class="${n === v ? 'on' : ''}">${n}</button>`).join('')}</div>`;
const nudge = (g, s, d) => round2(clamp(g.min + Math.round((s - g.min) / g.step + d) * g.step, g.min, g.max));

function refSheet(bean, i, recipeId) {
  if (!db.grinders.length) return toast('Add a grinder first.');
  const r = i >= 0 ? copy(bean.refs[i]) : { g: (byId('grinders', db.grinder) || db.grinders[0]).id, r: recipeId || '', s: null, n: '' };
  const g = () => byId('grinders', r.g), mid = () => nudge(g(), (g().min + g().max) / 2, 0); if (r.s === null) r.s = mid();
  sheet('form', `<h1>Grind setting</h1><p class="soft">${esc(bean.name)}</p><label>Recipe<select id="fr">${opt('', 'Any recipe', !r.r)}${db.recipes.filter(q => kindOf(q) !== 'mat').map(q => opt(q.id, q.name, q.id === r.r)).join('')}</select></label><label>Grinder<select id="fg">${db.grinders.map(q => opt(q.id, q.name, q.id === r.g)).join('')}</select></label>
    <div class="line"><span>Setting</span>${stepper('set', 'coarse', setting(r.s), d => { r.s = nudge(g(), r.s, d); return { set: setting(r.s) }; })}</div><label>Note<input id="fn" maxlength="80" value="${esc(r.n)}" placeholder="Inner ring, taste, drawdown"></label>
    <div class="pair"><button class="act" data-a="x">Cancel</button><button class="act main" data-a="s">Save setting</button></div>${i >= 0 ? '<button class="link alert" data-a="d">Remove this setting</button>' : ''}`, t => {
    if (t.dataset.a !== 'x') { const b = byId('beans', bean.id); if (!b) return closeSheet(); if (i >= 0) b.refs.splice(i, 1); if (t.dataset.a === 's') { r.n = $('#fn').value.trim(); setRef(b, r, i); } put('beans', b); }
    closeSheet(); rerender();
  });
  $('#fr').onchange = e => { r.r = e.target.value; }; $('#fg').onchange = e => { r.g = e.target.value; r.s = mid(); $('[data-o=set]').textContent = setting(r.s); };
}
// One setting per recipe and grinder; saving again replaces it.
function setRef(b, r, at) { b.refs = b.refs.filter(q => !(q.g === r.g && q.r === r.r)); b.refs.splice(at >= 0 ? at : b.refs.length, 0, r); }

/* ---------- guided brew ---------- */
let run = null, waiting = null; // waiting: the brew to start as soon as the scale connects
function whenReady(name, go) { if (S.conn === 'connected') { waiting = null; go(); } else { waiting = { name, go }; connSheet(); } }
// One tap on the beans in the hopper. o: heading, line under it, dose, the marked beans and their tag, the wording for none, grinder and recipe for the grind.
function beanSheet(o, pick) {
  const card = q => { const ref = o.g && refFor(q, o.r, o.g), few = o.dose && q.left != null && q.left < o.dose;
    return `<button class="card${q.id === o.on ? ' on' : ''}" data-b="${q.id}"><div><b>${esc(q.name)}</b><span class="num ${few ? 'alert' : 'soft'}">${q.left == null ? esc([q.roaster, q.roast].filter(Boolean).join(', ')) : few ? `Only ${grams(q.left)} left` : grams(q.left) + ' left'}</span>${q.id === o.on ? `<span class="tag">${o.tag}</span>` : ''}</div>${ref ? `<span class="val">${setting(ref.s)}</span>` : ''}</button>`; };
  sheet('beans', `<div class="top"><div><h1>${o.h}</h1>${o.p ? `<p class="soft num">${esc(o.p)}</p>` : ''}</div><button class="round" data-a="x" aria-label="Close">${ico('close')}</button></div><div class="bags">${db.beans.map(card).join('')}</div>
    <div class="pair"><button class="act" data-a="none">${o.none}</button>${o.add ? '<button class="act" data-a="add">Add new beans</button>' : ''}</div>`, t => {
    if (t.dataset.b) return byId('beans', t.dataset.b) ? pick(t.dataset.b) : closeSheet(); if (t.dataset.a === 'none') return pick(''); closeSheet(); if (t.dataset.a === 'add') newBeans(); });
  $('#sheet').scrollTop = 0;
}
const newBeans = () => edit('beans', { id: newId('b'), name: '', roaster: '', roast: '', date: '', notes: '', bag: null, left: null, refs: [] }, true);
function askBeans(r, on, gr, go) { // matcha never uses the coffee beans
  if (kindOf(r) === 'mat' || !db.beans.length) return go(null);
  beanSheet({ h: 'Which beans?', p: `${r.name}, ${r.dose} g${gr ? '. The number is the grind.' : ''}`, dose: r.dose, on, tag: on === db.bean ? 'Last used' : 'Used in that brew', none: 'Brew without beans', add: true, g: gr && gr.id, r: r.id }, id => { closeSheet(); db.bean = id; save(); go(byId('beans', id) || null); });
}
function brewRecipe(id) {
  const r = byId('recipes', id); if (!r) return; const gr = kindOf(r) === 'mat' ? null : byId('grinders', db.grinder) || db.grinders[0];
  askBeans(r, db.bean, gr, bean => whenReady(r.name, () => startRun(r, bean, gr, gr && refFor(bean, id, gr.id))));
}
// The recipe a saved brew used. Brews from older versions did not keep a copy, so look it up by name.
const recipeOf = b => b.recipe || db.recipes.find(r => r.name === b.name) || null;
function brewAgain(b) {
  const r = recipeOf(b); if (!r) return; if (kindOf(r) === 'mat') return whenReady(r.name, () => startRun(r, null, null, null));
  const had = beanOf(b), gr = byId('grinders', b.grinderId) || byId('grinders', db.grinder) || db.grinders[0], s = b.setting != null ? b.setting : parseFloat(b.grind);
  askBeans(r, had ? had.id : null, gr, bean => { // the same beans get the grind of that brew, others their own
    const known = bean && gr && refFor(bean, r.id, gr.id), ref = gr && bean === had && Number.isFinite(s) ? { g: gr.id, r: r.id, s, n: known && known.s === s ? known.n : '' } : known || null;
    whenReady(r.name, () => { if (gr) db.grinder = gr.id; save(); startRun(r, bean, gr, ref); });
  });
}
// Everything before the first drop. Steps with a goal are weighed live.
const setupSteps = (r, gr, ref) => weave(r, r.kind === 'mat' ? matchaSteps(r) : coffeeSteps(r, gr, ref), q => q.k, addStep);
function addStep(x) { // grams are weighed, anything else waits for a tap
  const q = { k: 'add', row: x.n, val: amountOf(x), h: `Add ${x.u === 'g' ? amountOf(x) + ' of ' : ''}${inline(x.n)}`, marks: [] };
  return Object.assign(q, x.u === 'g' ? { s: 'Put what it goes into on the scale, tare, then add it.', goal: x.a, tol: Math.max(.2, x.a * .04), marks: [x.a] } : { s: 'Tap Next when it is in.', show: [String(x.a), unitOf(x)] });
}
function coffeeSteps(r, gr, ref) {
  const vessel = r.kind === 'esp' ? 'cup' : r.ice ? 'server' : 'cup or server', L = [{ k: 'beans', row: 'Weigh coffee', val: r.dose + ' g', h: `Weigh ${r.dose} g of coffee`, s: 'Put a cup on the scale, tare, then add beans.', goal: r.dose, tol: Math.max(.2, r.dose * .01) }];
  L.push({ k: 'grind', row: 'Grind', val: ref ? setting(ref.s) : '', h: ref ? 'Grind the coffee' : 'Grind your coffee', s: ref ? `${gr.name} at ${setting(ref.s)}${ref.n ? '. ' + ref.n : ''}` : 'No grind saved for these beans yet. You can add it after the brew.', show: ref ? [setting(ref.s), ''] : null });
  if (r.kind === 'aero') L.push({ k: 'heat', row: 'Heat water', val: r.temp + ' °C', h: 'Heat the water', s: `Heat the water to ${r.temp} °C.`, show: [String(r.temp), '°C'] });
  else if (r.temp && r.kind !== 'esp') L.push({ k: 'rinse', row: 'Rinse filter', val: r.temp + ' °C', h: 'Rinse the filter', s: `Heat the water to ${r.temp} °C, rinse, then empty the ${vessel}.`, show: [String(r.temp), '°C'] });
  if (r.ice) L.push({ k: 'ice', row: 'Add ice', val: iceG(r) + ' g', h: `Add ${iceG(r)} g of ice`, s: 'Put the empty server on the scale, tare, then add ice.', goal: iceG(r), tol: Math.max(3, iceG(r) * .04) });
  L.push({ k: 'place', row: r.kind === 'esp' ? 'Cup on, tare' : r.kind === 'aero' ? 'AeroPress on, tare' : 'Dripper on, tare', val: '', vessel }); L.forEach(q => { q.marks = q.goal ? [q.goal] : []; }); return L;
}
// Matcha is weighed step by step, with one timed step in the middle.
function matchaSteps(r) {
  const weigh = (k, row, goal, h, s, tol) => ({ k, row, val: goal + ' g', h, s, goal, tol }), h = hot(r), ice = iceG(r);
  const L = [weigh('beans', 'Sift matcha', r.dose, `Sift ${r.dose} g of matcha`, 'Put the bowl and sieve on the scale, tare, then add matcha.', .15),
    { k: 'heat', row: 'Heat water', val: r.temp + ' °C', h: 'Heat the water', s: `Heat the water to ${r.temp} °C.`, show: [String(r.temp), '°C'] },
    weigh('water', 'Add water', h, `Add ${h} g of water`, 'Put the bowl on the scale, tare, then pour.', Math.max(2, h * .04)),
    { k: 'whisk', row: 'Whisk', val: r.whisk + ' s', h: 'Whisk fast, in an M shape', s: `Tap Start, then whisk for ${r.whisk} s.`, secs: r.whisk }];
  if (ice) L.push(weigh('ice', 'Ice in the glass', ice, `Add ${ice} g of ice`, 'Put an empty glass on the scale, tare, then add ice.', Math.max(3, ice * .04)));
  if (r.milk) L.push(weigh('milk', 'Add milk', r.milk, `Add ${r.milk} g of milk`, 'Put the glass or cup on the scale, tare, then add milk.', Math.max(3, r.milk * .04)));
  L.forEach(q => { q.marks = q.goal ? [q.goal] : []; }); return L;
}
// The timed part: pours with a target, or the moments of an AeroPress. "tg" is what the scale should read after each.
const timeline = r => r.kind === 'aero' ? [{ n: 'Pour water', at: 0 }, { n: 'Swirl', at: r.steep }, { n: 'Press', at: r.steep + SETTLE }] : r.pours;
function startRun(r, bean, gr, ref) {
  r = CLEAN.recipes(copy(r)); const kind = r.kind, line = timeline(r), setup = setupSteps(r, gr, ref), tail = added(r, 'end', addStep);
  run = { r, bean, gr, ref, setup, tail, fin: null, rows: setup.length + (kind === 'mat' ? 0 : kind === 'esp' ? 1 : line.length), at: 0, kind, line, dose: r.dose, tg: kind === 'aero' ? line.map(() => hot(r)) : kind === 'esp' ? [outG(r)] : targets(r), got: 0, w0: 0, whisk: 0, over: false, still: 0, phase: 'setup', tared: false, left: 0, t0: 0, pausedAt: 0, pts: [], hit: {}, called: { 0: true }, peak: 0 }; tapeAt = 0; tapeTo = null;
  $('#plan').innerHTML = setup.map((q, i) => `<li data-k="${i}"><span></span><span>${esc(q.row)}</span><span class="to">${q.val}</span></li>`).join('') + (kind === 'mat' ? '' : kind === 'esp' ? `<li><span></span><span>Pull the shot</span><span>${r.end} s</span><span class="to">${run.tg[0]} g</span></li>`
    : line.map((p, i) => `<li><span>${mmss(p.at)}</span><span>${esc(p.n)}</span><span>${kind === 'aero' ? '' : pourAt(r, i).ml + ' ml'}</span><span class="to">${kind === 'aero' && i ? '' : run.tg[i] + ' g'}</span></li>`).join(''))
    + tail.map((q, i) => `<li data-z="${i}"><span></span><span>${esc(q.row)}</span><span class="to">${q.val}</span></li>`).join('');
  $('#rname').innerHTML = kico(kind, 34) + `<span>${esc(r.name)}</span>`; $('#run').classList.toggle('mat', kind === 'mat');
  $('#plan').scrollTop = 0; $('#run').classList.remove('timing'); $('#run').classList.add('on'); document.body.classList.add('running'); paint();
}
function setupGo(i) {
  const q = run.setup[run.at]; if (q.k === 'beans' && i > run.at && Math.abs(S.w - run.r.dose) < run.r.dose * .25) run.dose = round1(S.w); // keep what was really weighed
  if (q.k === 'water' && i > run.at && Math.abs(S.w - q.goal) < q.goal * .25) run.got = round1(S.w);
  run.whisk = 0; run.clear = false; if (run.setup[i].k === 'water') run.pts = [];
  run.at = i; run.tared = false; run.zero = false; run.left = 0; run.phase = run.setup[i].k === 'place' ? 'prep' : 'setup'; run.setup[i].hit = false; link.buzz(30); paint();
}
// Steps that follow the brew. The brew itself is finished by then and waits in run.fin.
function tailGo(b) { Object.assign(run, { fin: b, setup: run.tail, at: 0, phase: 'setup', over: false, clear: false }); tapeTo = null; tapeAt = 0; link.buzz(40); paint(); }
// These start from zero, so the weight of the step before does not count.
const fresh = () => run.kind === 'mat' || run.setup[run.at].k === 'add' || (run.at > 0 && run.setup[run.at - 1].k === 'add'), lastOne = () => run.at === run.setup.length - 1 && (run.kind === 'mat' || !!run.fin);
$('#plan').onclick = e => { const z = e.target.closest('[data-z]'); if (run.fin) { if (z && +z.dataset.z !== run.at) setupGo(+z.dataset.z); return; } const t = e.target.closest('[data-k]'); if (t && run.phase !== 'pour' && +t.dataset.k !== run.at) setupGo(+t.dataset.k); };
$('#rskip').onclick = () => setupGo(run.setup.length - 1);
const elapsed = () => !run || run.phase !== 'pour' ? 0 : (run.pausedAt || now()) - run.t0;
function begin() { run.phase = 'pour'; run.t0 = run.left || now(); run.keep = null; if (S.t || S.running) link.timer(3); link.timer(1); link.buzz(40); }
function stepAt(t) { const p = run.line; let i = p.length - 1; while (i > 0 && p[i].at > t) i--; return i; }
// The Dot can go back to zero in the middle of a brew: its own tare button, a restart, or a tare that arrives late.
// The targets count all the water, so what was already in is added back. A lifted server drops far below zero instead.
function kept(raw) {
  if (!run || run.phase !== 'pour') return raw;
  const k = run.keep || (run.keep = { add: 0, last: 0, seen: [], from: 0 }), t = now(), prev = k.seen[k.seen.length - 1];
  if (k.from) { // it just fell to zero: hold the old weight until it is clear what happened
    if (raw < -1.5 || raw > 12 || raw > k.was - .5) k.from = 0;
    else if (t - k.from < .5) { k.seen.push([t, raw]); return round1(k.was + k.add); }
    else { k.from = 0; k.add += k.last = k.was; k.seen = []; toast(`The scale went back to zero. Still counting your ${Math.round(k.add)} g.`); }
  } else if (prev) {
    const was = Math.max(...k.seen.map(q => q[1]));
    if (k.last && t - prev[0] < .5 && raw - prev[1] > Math.max(12, k.last * .4)) { k.add -= k.last; k.last = 0; } // a jump: something was off the scale and is back
    else if (Math.abs(raw) <= 1 && was >= 4 && was + k.add < run.tg[run.tg.length - 1] - 1) { k.from = t; k.was = was; k.seen.push([t, raw]); return round1(was + k.add); }
  }
  k.seen.push([t, raw]); while (k.seen.length > 1 && t - k.seen[0][0] > .6) k.seen.shift();
  return round1(raw + k.add);
}
function runTick() {
  if (run.phase === 'setup') { const q = run.setup[run.at]; if (Math.abs(S.w) < .6) run.clear = true; if (fresh() && !run.clear) return; if (q.k === 'water') { const p = run.pts; if (S.w > .6 && !p.length) run.w0 = now(); if (p.length || S.w > .6) { const t = now() - run.w0; if (t < 600 && (!p.length || t - p[p.length - 1][0] >= .5)) p.push([round1(t), S.w]); } } if (q.goal && !q.hit && Math.abs(S.w - q.goal) <= q.tol) { q.hit = true; link.buzz(140); pop('#run .big'); } return; }
  if (run.phase === 'prep') { // after a tare, a slow rise is water; a jump is someone putting the dripper down
    if (Math.abs(S.w) < .6) { run.zero = run.tared; run.left = run.low = 0; }
    else if (run.zero && S.w > .6) {
      if (!run.left) { run.left = now(); run.low = 0; }
      if (S.w > 30) { run.zero = false; run.left = 0; } else if (S.w > 2 && S.w - run.low > 1.4 && now() - run.left > .5) begin();
      else if (now() - run.left > 3) { run.left = now(); run.low = S.w; } // melting ice or a drip, not the pour: do not start the clock from here
    }
    return;
  }
  if (run.pausedAt) return; const t = elapsed(), i = stepAt(t);
  if (run.kind === 'aero' && i) return; // swirling and pressing are not weight
  if (run.kind === 'esp') return shotTick(t);
  if (!run.pts.length || t - run.pts[run.pts.length - 1][0] >= .5) run.pts.push([round1(t), S.w]);
  run.peak = Math.max(run.peak, S.w); if (!run.hit[i] && S.w >= run.tg[i] - 1) { run.hit[i] = true; pop('#run .big'); link.buzz(i === run.tg.length - 1 ? 350 : 140); }
}
function shotTick(t) { // ends by itself once the cup is full and the last drips are in
  const goal = run.tg[0]; if (!run.pts.length || t - run.pts[run.pts.length - 1][0] >= .25) run.pts.push([round2(t), S.w]);
  run.peak = Math.max(run.peak, S.w); if (!run.hit[0] && S.w >= goal - run.r.early) { run.hit[0] = true; pop('#run .big'); link.buzz(350); }
  if (!run.hit[0] || S.f >= .3) run.still = 0; else if (!run.still) run.still = now(); else if (now() - run.still > 1.2) { run.pausedAt = run.still; run.over = true; link.timer(2); link.buzz(60); }
}
setInterval(() => { // cues that depend on time, not on new weight data
  if (!run) return; if (run.phase === 'pour' && !run.pausedAt) { const i = stepAt(elapsed()); if (!run.called[i]) { run.called[i] = true; link.buzz(60); setTimeout(() => link.buzz(60), 160); } if (run.kind === 'aero' && !run.over && elapsed() >= run.r.end) { run.over = true; link.buzz(350); } }
  if (run.whisk && !run.over && now() - run.whisk >= run.r.whisk) { run.over = true; link.buzz(350); } paint();
}, 200);
const secsMark = (m => n => m[n] || (m[n] = [n]))({}); // the same array each time, so the ruler can tell nothing changed
function drawRun() {
  const t = elapsed(), i = stepAt(t), p = run.line, kind = run.kind, last = p.length - 1, goal = run.tg[i], prep = run.phase === 'prep', q = run.phase === 'setup' ? run.setup[run.at] : null; let h, s, over = false, focus = i, secs = null; // secs: [passed, of] while a clock matters more than the weight
  if (q) {
    if (q.secs) { const w = run.whisk ? Math.min(q.secs, now() - run.whisk) : 0; secs = [w, q.secs]; }
    h = q.secs && run.over ? 'Stop whisking' : q.h; s = q.secs && run.whisk ? run.over ? 'It should look foamy.' : `Stop at ${q.secs} s. Longer brings out bitterness.` : q.k === 'add' && q.show && lastOne() ? 'Tap Finish when it is in.' : q.s; const d = q.goal ? S.w - q.goal : 0;
    // a step that starts from zero does not count the weight of the one before
    if (q.goal && S.w > q.goal * .03 && (run.clear || !fresh())) { if (Math.abs(d) <= q.tol) { h = 'That is enough'; s = `${g1(S.w)} g. Tap ${lastOne() ? 'Finish' : 'Next'}.`; } else if (d < 0) s = `${q.goal < 5 ? (-d).toFixed(1) : q.goal < 60 ? g1(-d) : Math.round(-d)} g to go`; else if (d < q.goal * 1.5) { over = true; s = `${q.goal < 60 ? g1(d) : Math.round(d)} g too much`; } }
  } else if (prep) { focus = 0; const e = kind === 'esp'; /* only once the scale really reads zero */ h = run.zero ? e ? 'Start the pump' : 'Start pouring' : e ? 'Cup on, then tare' : `${kind === 'aero' ? 'AeroPress' : 'Dripper'} on, then tare`;
    s = run.zero ? e ? 'Tap Start timer with the pump, or it starts with the first drops.' : 'The timer starts with the water.' : e ? 'Put the cup on the scale, then tap Tare.' : `Put the ${kind === 'aero' ? 'AeroPress' : 'dripper'} and ground coffee on the ${run.setup[run.at].vessel}, then tap Tare.`; }
  else if (kind === 'esp' && run.over) { h = 'Shot done'; s = `${g1(run.peak)} g in ${mmss(t)}, planned ${goal} g in ${mmss(run.r.end)}`; }
  else if (run.pausedAt) { h = 'Paused'; s = 'Resume when you are ready.'; }
  else if (kind === 'esp') {
    const stop = round1(goal - run.r.early); if (run.hit[0]) { h = 'Stop now'; s = `It should land near ${goal} g.`; } else { h = run.r.early ? `Stop at ${stop}, lands at ${goal}` : `Stop at ${goal}`; s = S.f < .2 ? 'Waiting for the first drops' : `${g1(S.f)} g per second, about ${Math.ceil((stop - S.w) / S.f)} s left`; }
  }
  else if (kind === 'aero' && (i || run.hit[0])) {
    if (!i) { h = 'Plunger on, then wait'; s = `Swirl in ${mmss(Math.ceil(p[1].at - t))}`; } else if (i === 1) { h = 'Swirl gently'; s = 'Hold the brewer and plunger, then let it settle.'; secs = [t - p[1].at, SETTLE]; }
    else { secs = [Math.min(PRESS, t - p[2].at), PRESS]; h = run.over ? 'Done' : 'Press slowly'; s = run.over ? 'Tap Finish.' : `Off the scale first, then press for ${PRESS} s.`; }
  }
  else if (!run.hit[i]) { h = `${p[i].n} to ${goal}`; s = `${Math.max(0, goal - S.w).toFixed(0)} g to go`; }
  else if (i < last) { h = 'Wait'; s = `${p[i + 1].n} in ${mmss(Math.ceil(p[i + 1].at - t))}`; focus = i + 1; }
  else if (t < run.r.end) { h = 'Let it drain'; s = `About ${mmss(run.r.end - t)} left`; } else { h = 'Done'; s = 'Finish when the bed is dry.'; }
  if (kind === 'esp' && !q && !prep && run.peak > goal + 1.5) { over = true; s = `${g1(run.peak - goal)} g over. ` + s; }
  else if (!q && !prep && !secs && run.hit[i] && kind !== 'esp' && S.w > goal + 4 && S.w < goal + 80) { over = true; s = `${Math.round(S.w - goal)} g over. ` + s; }
  if (secs) { put1($('#rw'), String(Math.ceil(secs[1] - secs[0] - .01))); $('#rw').parentNode.classList.remove('long'); } else if (q && q.show) { put1($('#rw'), q.show[0]); $('#rw').parentNode.classList.remove('long'); } else weight($('#rw'), kind === 'esp' && run.over ? run.peak : S.w); put1($('#run .big small'), secs ? 's left' : q && q.show ? q.show[1] : 'g'); $('#run').classList.toggle('setup', run.phase !== 'pour' && !run.fin); $('#run').classList.toggle('noruler', !!q && !q.goal && !q.secs); $('#run').classList.toggle('timing', !!(q && q.secs && run.whisk)); $('#rw').classList.toggle('alert', over); put1($('#rtime'), mmss(run.fin ? run.fin.time : q && secs ? secs[0] : t)); put1($('#rconn'), S.conn === 'connected' ? '' : LABEL[S.conn]);
  if ($('#rhead').textContent !== h) { const same = $('#rhead').textContent.replace(/\d/g, '') === h.replace(/\d/g, ''); $('#rhead').textContent = h; if (!same) move($('#rhead'), [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 400); } put1($('#rsub'), s); [...$('#plan').children].forEach((m, j) => {
    const n = run.setup.length, k = j - n, z = j - run.rows, before = run.phase !== 'pour' && !run.tared, c = run.fin ? z === run.at ? 'now' : z < run.at ? 'past' : '' : z >= 0 ? '' : j < n ? (before && j === run.at ? 'now' : j < run.at || !before ? 'past' : '') : before ? '' : k === focus && !(run.hit[last] && k === last) ? 'now' : !prep && (k < i || run.hit[k]) ? 'past' : '';
    if (m.className === c) return; m.className = c; if (c === 'now') $('#plan').scrollTo({ top: Math.max(0, m.offsetTop - m.offsetHeight), behavior: still.matches ? 'auto' : 'smooth' });
  });
  if (secs) { tape(round2(secs[0]), secsMark(secs[1]), 0, MID, ' s'); water('#water2', secs[0] / secs[1] * .4); }
  else if (q) { tape(q.goal ? Math.max(0, S.w) : 0, q.marks, 0, q.goal ? zoomFor(q.goal) : WIDE); water('#water2', q.goal ? S.w / q.goal * .4 : 0); } else { tape(prep && !run.tared ? 0 : S.w, kind === 'aero' ? run.one || (run.one = [run.tg[0]]) : run.tg, kind === 'aero' ? 0 : focus, kind === 'esp' ? MID : WIDE); water('#water2', prep && !run.tared ? 0 : S.w / run.tg[last] * .82); }
  if (q) { put1($('#rtare'), q.goal ? 'Tare' : 'Back'); const idle = q.secs && !run.whisk; put1($('#rgo'), idle ? 'Start' : lastOne() ? 'Finish' : 'Next'); $('#rtare').disabled = !q.goal && !run.at; $('#rtare').classList.toggle('main', false); $('#rgo').classList.toggle('main', true); return; }
  $('#rtare').disabled = false; put1($('#rtare'), prep ? 'Tare' : kind === 'esp' ? 'Start over' : run.pausedAt ? 'Resume' : 'Pause'); put1($('#rgo'), prep ? 'Start timer' : 'Finish'); const first = prep && !run.tared; $('#rtare').classList.toggle('main', first); $('#rgo').classList.toggle('main', !first);
}
$('#rtare').onclick = () => {
  if (run.phase === 'setup') { if (!run.setup[run.at].goal) setupGo(run.at - 1); else if (need()) { dip('#run .big'); link.tare(); if (run.setup[run.at].k === 'water') run.pts = []; } return; }
  if (run.phase === 'prep') { if (need()) { dip('#run .big'); link.tare(); run.tared = true; run.zero = false; run.left = 0; } }
  else if (run.kind === 'esp') { Object.assign(run, { phase: 'prep', tared: false, zero: false, left: 0, pausedAt: 0, over: false, still: 0, pts: [], hit: {}, peak: 0 }); link.timer(3); }
  else if (run.pausedAt) { run.t0 += now() - run.pausedAt; run.pausedAt = 0; link.timer(1); } else { run.pausedAt = now(); link.timer(2); } paint();
};
$('#rgo').onclick = () => {
  if (run.phase === 'setup') {
    const q = run.setup[run.at]; if (q.secs && !run.whisk) { run.whisk = now(); run.over = false; link.buzz(40); return paint(); }
    if (run.at < run.setup.length - 1) { setupGo(run.at + 1); run.over = false; return; }
    if (run.fin) return done(run.fin, run.r.id, endRun, run);
    if (q.k === 'water' && !run.got) run.got = round1(Math.max(0, S.w)); const x = run, w = x.got || hot(x.r);
    return done({ name: x.r.name, dose: x.dose, ice: iceG(x.r), temp: x.r.temp, curve: x.pts, time: x.r.whisk, water: w, marks: [hot(x.r)], recipe: x.r }, x.r.id, endRun, x);
  }
  if (run.phase === 'prep') { run.left = 0; begin(); paint(); return; }
  const x = run, t = elapsed(); if (!x.pausedAt) x.pausedAt = now(); link.timer(2);
  const b = { name: x.r.name, dose: x.dose, ice: iceG(x.r), temp: x.r.temp, curve: x.pts, time: Math.floor(x.kind === 'aero' ? Math.min(t, x.r.end) : t), water: round1(x.peak), marks: x.tg, recipe: x.r }; if (x.tail.length) tailGo(b); else done(b, x.r.id, endRun, x);
};
function endRun() { run = null; link.timer(3); timed = []; $('#run').classList.remove('on'); document.body.classList.remove('running'); render(); }
function quitRun() {
  if (run.phase !== 'pour' && !run.fin && !(run.kind === 'mat' && run.at)) return endRun();
  sheet('quit', '<h1>Leave this brew?</h1><p class="soft">Nothing from it will be saved.</p><div class="pair"><button class="act alert" data-a="y">Leave</button><button class="act main" data-a="n">Keep brewing</button></div>', t => { closeSheet(); if (t.dataset.a === 'y') endRun(); });
}
$('#rquit').onclick = quitRun;
const total = b => b.recipe && b.recipe.kind === 'mat' ? `${b.recipe.name} is ready` : `${g1(b.water)} g in ${mmss(b.time)}`;
function done(b, recipeId, after, from) {
  if (S.demo) return sheet('done', `<h1 class="num">${total(b)}</h1><p class="soft">Simulated brews are not saved. Your journal and beans stay as they are.</p><button class="act main">Close</button>`, () => { closeSheet(); after(); });
  let bean = byId('beans', from ? from.bean && from.bean.id : db.bean), rate = 0; const gr = from ? from.gr : byId('grinders', db.grinder) || db.grinders[0], first = bean, best = () => from && bean === first ? from.ref : gr && refFor(bean, recipeId, gr.id);
  let ref = best(), s = ref ? ref.s : null; const show = () => s === null ? 'Not set' : setting(s), coffee = !(b.recipe && b.recipe.kind === 'mat');
  sheet('done', `<h1 class="num">${total(b)}</h1><p class="soft">${esc(b.name)}</p>
    ${coffee && db.beans.length ? `<label class="line">Beans<select id="whose">${opt('', 'No beans', !bean)}${db.beans.map(q => opt(q.id, q.name, q === bean)).join('')}</select></label>` : ''}
    ${gr ? `<div class="line"><div>Grind<br><span class="soft">${esc(gr.name)}</span></div>${stepper('dg', 'coarse', show(), d => { s = s === null ? nudge(gr, (gr.min + gr.max) / 2, 0) : nudge(gr, s, d); return { dg: show() }; })}</div>` : ''}
    ${gr ? `<label class="check" id="keepl"${bean ? '' : ' style="display:none"'}><input type="checkbox" id="keep">Use this grind for these beans next time</label>` : ''}${rates(0)}<label>Notes<textarea id="note" rows="2" maxlength="500"></textarea></label><div class="pair"><button class="act" data-a="x">Discard</button><button class="act main" data-a="s">Save brew</button></div>`, t => {
    if (t.dataset.n) { rate = +t.dataset.n; $$('#sheet .rate button').forEach(q => q.classList.toggle('on', +q.dataset.n === rate)); return; }
    if (t.dataset.a === 's') {
      Object.assign(b, { id: String(Date.now()), rate, note: $('#note').value.trim(), bean: bean ? bean.name : '', grind: s === null ? '' : `${setting(s)} on ${gr.name}`, beanId: bean ? bean.id : '', grinderId: gr ? gr.id : '', setting: s, recipe: b.recipe || null }); db.brews.unshift(b); const hadBean = db.bean; if (coffee) db.bean = b.beanId;
      const hadLeft = bean && bean.left, hadRefs = bean && bean.refs; if (bean && bean.left != null && b.dose) bean.left = round1(Math.max(0, bean.left - b.dose));
      if (bean && s !== null && $('#keep') && $('#keep').checked) setRef(bean, { g: gr.id, r: recipeId, s, n: ref && ref.r === recipeId ? ref.n : '' }, bean.refs.findIndex(q => q.g === gr.id && q.r === recipeId));
      if (!save()) { db.brews.shift(); db.bean = hadBean; if (bean) { bean.left = hadLeft; bean.refs = hadRefs; } return; } closeSheet(); after(); toast(bean && isLow(bean) ? `Saved. ${bean.name}: ${stock(bean)}` : 'Brew saved', 'View', () => { tab = 'log'; open('brews', b.id); });
    } else { closeSheet(); after(); }
  });
  if ($('#whose')) $('#whose').onchange = e => { bean = byId('beans', e.target.value) || null; const own = best(); if (own) { ref = own; s = own.s; } $('[data-o=dg]') && ($('[data-o=dg]').textContent = show()); $('#keepl') && ($('#keepl').style.display = bean ? '' : 'none'); };
}

/* ---------- screen saver: the time, while the scale is away ---------- */
const SAVER = { after: 120, night: [22, 7] }; // seconds, dimmed from hour to hour
const saver = { on: false, id: 0, minute: 0, w: 0 };
let touched = now();
const night = () => { const h = new Date().getHours(); return h >= SAVER.night[0] || h < SAVER.night[1]; };
// Not over a brew, and not over anything half typed. The connect sheet may stay open underneath.
const saverMay = () => !REMOTE && !run && S.conn !== 'connected' && S.conn !== 'pairing' && (!sheetKind || sheetKind === 'conn') && !(sub && sub.edit) && !document.hidden;
function saverOn() {
  if (saver.on) return;
  saver.on = true; saverDraw(); saverTick(); $('#saver').classList.add('on'); saver.id = setInterval(saverTick, 50);
}
function saverOff() {
  touched = now(); if (!saver.on) return;
  saver.on = false; clearInterval(saver.id); $('#saver').classList.remove('on'); if (N) N.dim(false);
}
function saverDraw() { // once a minute, and when the screen turns
  const t = new Date(), W = saver.w = $('#saver').clientWidth, H = $('#saver').clientHeight; saver.minute = Math.floor(t / 6e4);
  if (N) N.dim(night());
  put1($('#saver .clock'), `${(t.getHours() + 11) % 12 + 1}:${String(t.getMinutes()).padStart(2, '0')}`);
  // The time drifts around the middle, so no part of the display shows the same thing for long.
  $('#saver .clock').style.transform = `translate(${(W * .035 * Math.sin(saver.minute * .13)).toFixed(1)}px,${(H * .05 * Math.sin(saver.minute * .21) - 10).toFixed(1)}px)`;
}
function saverTick() { // low water that moves along the bottom edge
  const W = saver.w, m = still.matches ? 0 : now(), p = [];
  if (Math.floor(Date.now() / 6e4) !== saver.minute) saverDraw();
  for (let x = 0; x <= W + 12; x += 12) p.push(`${x}px ${(10 + Math.sin(x / 70 + m * .5) * 7 + Math.sin(x / 37 - m * .3) * 2.5).toFixed(1)}px`);
  $('#saver .tide').style.clipPath = `polygon(${p.join()},${W + 12}px 100%,0px 100%)`;
}
$('#saver').innerHTML = '<div class="clock"></div><div class="tide"></div>';
$('#saver').onclick = saverOff;
['pointerdown', 'keydown', 'input', 'visibilitychange'].forEach(n => document.addEventListener(n, () => { touched = now(); }, true));
setInterval(() => { if (saver.on) { if (!saverMay()) saverOff(); } else if (now() - touched >= SAVER.after && saverMay()) saverOn(); }, 1000);

/* ---------- start ---------- */
$$('.sim').forEach(b => { b.onpointerdown = e => { b.setPointerCapture(e.pointerId); Sim.pouring = true; }; b.onpointerup = b.onpointercancel = () => Sim.pouring = false; });
addEventListener('resize', () => { if (saver.on) saverDraw(); if (tapeTo) tapeTo.ink = null;  if (tab === 'log' && !sheetKind) { const a = document.activeElement; if (!a || a.tagName !== 'TEXTAREA') rerender(); } paint(); });
const mq = matchMedia('(prefers-color-scheme: dark)'); sysDark = N ? N.dark() : mq.matches; applyLook(); if (!N) mq.addEventListener('change', () => theme(mq.matches));
document.fonts.load('600 40px Archivo').then(paint); status(); render();
if (N) N.ready(); if (dbError) toast('Your saved data could not be opened: ' + dbError);
if (REMOTE) {
  code = location.hash.slice(1); try { code = code || localStorage.getItem('code') || ''; } catch (e) {} if (location.hash) history.replaceState(null, '', '/');
  code ? enter() : gate(); setInterval(() => { if (!document.hidden) pull(); }, 1000); document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });
}
