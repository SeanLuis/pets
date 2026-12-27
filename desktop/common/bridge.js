/* The bare minimum of a browser that the engine needs, on top of the native canvas. */
globalThis.window = globalThis;
let CLOCK = 0; const tails = { raf: [], t: [], id: 1 };
globalThis.performance = { now: () => CLOCK };
globalThis.innerWidth = native.width; globalThis.innerHeight = native.height; globalThis.devicePixelRatio = 1;
globalThis.requestAnimationFrame = f => { tails.raf.push([tails.id, f]); return tails.id++; };
globalThis.cancelAnimationFrame = i => { tails.raf = tails.raf.filter(q => q[0] !== i); };
globalThis.setTimeout = (f, ms) => { tails.t.push([tails.id, CLOCK + (ms || 0), f]); return tails.id++; };
globalThis.clearTimeout = i => { tails.t = tails.t.filter(q => q[0] !== i); };
globalThis.matchMedia = q => ({ matches: q.includes('reduced-motion') ? native.still : q.includes('hover'), addEventListener() { } });
globalThis.addEventListener = globalThis.removeEventListener = () => { };
class Element {
  constructor(t) { this.tagName = t.toUpperCase(); this.style = {}; this.dataset = {}; this.classList = { add() { }, remove() { }, toggle() { } }; }
  append() { } remove() { } setAttribute() { } addEventListener() { } removeEventListener() { } closest() { return null; } matches() { return false; } animate() { return {}; } dispatchEvent() { }
}
class Canvas extends Element {
  constructor() { super('canvas'); this._w = 300; this._h = 150; this._x = native.canvasEl(1, 1); this._x.canvas = this; this._x._tam(300, 150); }
  get width() { return this._w; } set width(v) { this._w = v | 0; this._x._tam(this._w, this._h); }
  get height() { return this._h; } set height(v) { this._h = v | 0; this._x._tam(this._w, this._h); }
  getContext() { return this._x; }
}
globalThis.document = { hidden: false, currentScript: null, activeElement: null, documentElement: new Element('html'), head: new Element('head'), body: new Element('body'), createElement: t => t === 'canvas' ? new Canvas() : new Element(t), addEventListener() { }, removeEventListener() { }, elementsFromPoint: () => [], elementFromPoint: () => null };
/* WebAudio cut down to what the engine uses: oscillators with an envelope */
globalThis.AudioContext = class {
  constructor() { this.currentTime = 0; this.state = 'running'; this.destination = {}; }
  resume() { }
  createGain() { const g = { v: 0, gain: { setValueAtTime() { }, exponentialRampToValueAtTime(v) { g.v = Math.max(g.v, v); } }, connect: d => d }; return g; }
  createOscillator() { let t0 = 0, g = null, f0 = 440, f1 = 440, finish = 0; const o = { type: 'sine', frequency: { setValueAtTime(v) { f0 = f1 = v; }, exponentialRampToValueAtTime(v, t) { f1 = v; finish = t; } }, connect(d) { g = d; return d; }, start(t) { t0 = t; }, stop() { native.note({ sine: 0, triangle: 1, sawtooth: 2 }[o.type] || 0, f0, f1, Math.max(.02, finish - t0), g ? g.v : .1, t0); } }; return o; }
};
/*--ENGINE--*/
{
const C = PetCursor, M = C.PETS, esc = native.scaleOf, T = Math.PI * 2, win = native.system === 'windows';
const aj = { pet: 'capybara', color: 'chestnut', head: 'orange', size: 88, speed: 1, sound: false, volume: .7, rest: true, hideArrow: true, keystrokes: true, actions: true, breaks: false, gameMode: true, meeting: true, fade: true, quiet: false, updates: true, newest: '', checked: 0, told: '', startAtLogin: false, name: '', clothes: 'seasonal', growUp: true, friend: '', growth: {} };
aj.head = 'seasonal'; C.zone = native.zone || ''; try { const g = JSON.parse(native.settings || '{}'); if (typeof g.clothes !== 'string') delete g.head; for (const k in aj) if (typeof g[k] === typeof aj[k] && g[k] !== null) aj[k] = g[k]; } catch (e) { }
if (!M[aj.pet]) aj.pet = 'capybara'; if (!M[aj.pet].colors[aj.color]) aj.color = Object.keys(M[aj.pet].colors)[0];
aj.size = Math.max(52, Math.min(160, aj.size)); aj.speed = Math.max(.4, Math.min(2, aj.speed));
if (!M[aj.friend] || aj.friend === aj.pet) aj.friend = '';
let kPant = esc; // scale of the screen the pet is on
let mic = false; const hush = () => aj.quiet || (aj.meeting && mic); // quiet mode, or a meeting: the microphone is in use
/* New versions: once a week it reads a one-line file on the project's website that says which is the latest. It only tells you: nothing is downloaded or installed. */
const VERSION = '--VERSION--', newer = v => { const a = v.split('.'), b = VERSION.split('.'); for (let i = 0; i < 4; i++) { const d = (a[i] | 0) - (b[i] | 0); if (d) return d > 0; } return false; };
const latest = () => aj.updates && newer(aj.newest) ? aj.newest : ''; let askAt = Date.now() + (native.debug ? 0 : 60000);
function updateTick() {
  if (!aj.updates) return; const t = Date.now(), v = latest(); if (t >= askAt && Math.abs(t - aj.checked) > 7 * 864e5) { askAt = t + 36e5; native.perform('checkUpdate'); } // with no connection, it tries again in an hour
  if (v && v !== aj.told && !app.paused && !hush()) { aj.told = v; save(); native.perform('newVersion' + v); } // said once per version, and never in a game or a meeting
}
let tTyped = -1e9, fade = 1; const FADED = .28, typing = () => aj.fade && CLOCK - tTyped < 1500; // see-through while you type over text
/* Growing up: the journal keeps the day each pet arrived and how many different days it has been around. */
let young = null, youngF = null, shownAge = null; const today = () => globalThis.TODAY ? new Date(globalThis.TODAY) : new Date();
function logDay() { young = C.growth(aj.growth, aj.pet, today()); aj.growth = young.journal; youngF = aj.friend ? C.growth(aj.growth, aj.friend, today()) : null; if (youngF) aj.growth = youngF.journal; shownAge = null; return young; }
logDay();
/* The chameleon picks up the screen color at three points around it. Look, use, forget. */
const hexOf = n => n == null ? null : '#' + n.toString(16).padStart(6, '0'), peekColor = native.colors ? l => { const q = native.colors(...l.flat().map(Math.round)); return q && l.map((p, i) => q[i * 2] == null ? null : { c: hexOf(q[i * 2]), d: hexOf(q[i * 2 + 1]) }); } : null;
const engine = () => ({ clothes: aj.clothes, age: aj.growUp ? shownAge ?? young.age : null, tricks: young.tricks, birthday: young.birthday, friend: youngF ? { pet: aj.friend, color: null, age: aj.growUp ? youngF.age : null, tricks: youngF.tricks, birthday: youngF.birthday, head: aj.head === 'seasonal' ? 'seasonal' : null, clothes: aj.clothes === 'seasonal' ? 'seasonal' : 'none' } : '', pet: aj.pet, color: aj.color, head: aj.head, size: aj.size * kPant, speed: aj.speed, sound: aj.sound && !hush(), volume: aj.volume, rest: aj.rest && !hush(), breaks: aj.breaks && !hush() ? 50 : 0, footprints: false, clickDot: true, colorAt: peekColor });
const premiere = young.brandNew && young.days > 1; if (premiere) shownAge = young.before; // first time today: it shows up as it was yesterday and grows right then
const mc = C({ ...engine(), external: true }), E = mc.state, en = mc.feed;
const save = () => native.save(JSON.stringify(aj));
const list = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0] || '';
function celebrates() { // one more day together: it grows a little and shows off what it earned
  const c = young, q = c.gained; shownAge = null; save(); if (aj.growUp && c.age > c.before) mc.growUp(c.age); mc.update(engine());
  app.day = `Day ${c.days} together.` + (c.birthday ? ' Today is its birthday!' : c.leveledUp ? ` It's now a ${c.stageName.toLowerCase()}.` : '') + (q.length ? ' ' + q.map(p => (p.trick ? 'Learned: ' : 'Earned: ') + p.n.toLowerCase()).join('. ') + '.' : ''); V.dirty = true;
  const t = q.find(p => p.trick); if (t) setTimeout(() => mc.play(t.trick), 3600);
}
if (young.brandNew) setTimeout(() => premiere ? celebrates() : save(), 2600); let tDay = 0, checkAt = 0;
function dayTick() { const h = today(), k = h.getDate(); if (tDay && k !== tDay && !app.paused) { const n = logDay(); if (n.brandNew) { shownAge = n.before; celebrates(); } } tDay = k; }

/* — dot: marks the exact click position — */
const P = { sideOf: 0, x: null, ve: false, px: 0, py: 0, w: 12, h: 12, r: 6, k: 1, c: 0, ult: '' };
function clickDot(dt) {
  const sideOf = Math.ceil(44 * kPant); if (P.sideOf !== sideOf) { P.sideOf = sideOf; P.x = native.canvasEl(sideOf, sideOf); P.ult = ''; }
  const m = E.mode || '', a = 1 - Math.exp(-dt * 22), meta = m === 'click' ? [20, 20, 10, 1] : m === 'text' ? [7, 26, 4, 0] : [12, 12, 6, 0];
  P.w += (meta[0] - P.w) * a; P.h += (meta[1] - P.h) * a; P.r += (meta[2] - P.r) * a; P.c += (meta[3] - P.c) * a; P.k += ((E.pointerDown ? .7 : 1) - P.k) * (1 - Math.exp(-dt * 30));
  P.ve = E.seen && aj.hideArrow && !app.paused; P.px = Math.round(E.mx - sideOf / 2); P.py = Math.round(E.my - sideOf / 2);
  const f = [P.w, P.h, P.r, P.k, P.c].map(v => v.toFixed(1)).join(); if (f === P.ult) return 0; P.ult = f;
  const x = P.x, w = P.w * P.k, h = P.h * P.k; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, sideOf, sideOf); x.translate(sideOf / 2, sideOf / 2); x.scale(kPant, kPant);
  for (const [e, c] of [[1.6, 'rgba(20,10,4,.16)'], [.8, 'rgba(20,10,4,.2)'], [0, '#fff8ea']]) { x.fillStyle = c; x.beginPath(); x.roundRect(-w / 2 - e, -h / 2 - e + (e ? .8 : 0), w + e * 2, h + e * 2, P.r + e); x.fill(); }
  const b = 2.5, mixCol = (u, v) => Math.round(u + (v - u) * P.c); x.fillStyle = `rgb(${mixCol(43, 246)},${mixCol(25, 138)},${mixCol(18, 30)})`; x.beginPath(); x.roundRect(-w / 2 + b, -h / 2 + b, Math.max(.5, w - b * 2), Math.max(.5, h - b * 2), Math.max(.5, P.r - b)); x.fill(); return 2;
}

/* — settings window, drawn with the same canvas — */
const W = 900, H = 680, osc = native.dark, col = osc ? { paper: '#2b1e16', paper2: '#423023', ink: '#fff1da', sub: '#d9bfa0', ruleLine: '#6a5545' } : { paper: '#fff8ea', paper2: '#f4e6c9', ink: '#2b1912', sub: '#6a4a35', ruleLine: '#d0c3b2' }, NAR = '#f68a1e', INK = '#2b1912', CREAM = '#fff8ea';
const V = { ab: false, tabId: 'pet', x: null, els: [], bulb: -1, keyboard: false, enc: null, strip: null, dirty: true, clip: 'idle', t0: 0, mid: 0, k: esc };
const acting = c => { V.clip = c; V.t0 = CLOCK; };
function update(o) {
  if (o.pet && o.pet !== aj.pet) { const n = M[o.pet]; if (!o.color) o.color = Object.keys(n.colors)[0]; acting('jump'); setTimeout(() => mc.play('jump'), 60); }
  const oc = aj.hideArrow; Object.assign(aj, o); if (o.pet && aj.friend === aj.pet) aj.friend = ''; if ('pet' in o || 'friend' in o) logDay(); shownAge = null; mc.update(engine()); V.dirty = true; save(); if (o.actions === false || hush()) { en.event('music', false); en.event('waiting', false); } if (oc !== aj.hideArrow) native.perform('hideArrow' + (aj.hideArrow ? 1 : 0)); if ('startAtLogin' in o) native.perform('startAtLogin' + (o.startAtLogin ? 1 : 0));
}
const HAT_IDS = ['none', ...Object.keys(C.GARMENTS).filter(k => C.GARMENTS[k].where === 'head')], CLOTHES_IDS = ['none', ...Object.keys(C.GARMENTS).filter(k => C.GARMENTS[k].where !== 'head')], TABS = [['pet', 'Pet'], ['clothes', 'Clothes'], ['growUp', 'Grow'], ['settings', 'Settings']];
const SHORT = C.SHORTS;
const SEASON_ITEMS = { flowers: 'a flower crown', strawHat: 'a straw hat', sunglasses: 'sunglasses', leaves: 'autumn leaves', scarf: 'a scarf', wool: 'a wool hat', christmas: 'a Santa hat' };
const outfit = () => C.dress({ pet: aj.pet, head: aj.head, clothes: aj.clothes, date: today(), birthday: young.birthday }); // what it's wearing today
function wearIt(k) { // one garment per spot: picking another for the same spot swaps it, clicking it again takes it off
  const p = outfit(); update({ head: p.head, clothes: C.putOn(p.clothes, k) }); acting('happy');
}
const SI = [['hideArrow', 'Hide the arrow', 'Only your pet stays, plus a small dot on the exact spot'], ['actions', 'React to what I do', 'Delete, copy, download, plug in, turn up the volume'], ['keystrokes', 'Type with me', 'It only counts how many keys you press, never which ones'], ['breaks', 'Remind me to take breaks', 'Every 50 minutes it brings you a coffee'], ['rest', 'Sleep when the mouse is still', 'It also plays by itself while it waits'], ['sound', 'Sounds', 'Soft meows, little footsteps and chimes'], ['gameMode', 'Game mode', 'It steps aside in full-screen games, movies and slides'], ['meeting', 'Meeting mode', 'It goes quiet while the microphone is in use'], ['fade', 'See-through while I type', 'So it never covers the text under it'], ['quiet', 'Quiet mode', 'It just follows you: no playing, sounds or reactions'], ['updates', 'Tell me about new versions', 'It checks once a week. Nothing is installed by itself'], ['startAtLogin', win ? 'Open at startup' : 'Open at login', 'It will be ready when you turn on your computer']];
const TX = 340; // width of the pet column
function glyph(x, t, a, b, z, weight, c, al, max) { x.font = `${weight} ${z}px x`; if (max) while (x.measureText(t).width > max && z > 9) x.font = `${weight} ${z -= .5}px x`; x.fillStyle = c; x.textAlign = al || 'left'; x.textBaseline = 'middle'; x.fillText(t, a, b); }
function textLines(x, t, z, weight, max) { x.font = `${weight} ${z}px x`; const o = ['']; for (const p of t.split(' ')) { const q = (o[o.length - 1] + ' ' + p).trim(); if (x.measureText(q).width > max && o[o.length - 1]) o.push(p); else o[o.length - 1] = q; } return o; }
const box = (x, a, b, w, h, r, c) => { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
function buildUI() {
  const x = V.x, L = []; V.els = L; x.setTransform(V.k, 0, 0, V.k, 0, 0); x.fillStyle = col.paper; x.fillRect(0, 0, W, H);
  const put = (id, a, b, w, h, r, doIt, extra) => { L.push({ id, x: a, y: b, w, h, r, doIt, ...extra }); return L[L.length - 1]; }, m = M[aj.pet];
  // pet column
  x.fillStyle = m.background; x.fillRect(0, 0, TX, H);
  const nom = put('name', 28, 432, TX - 56, 52, 18, null, { text: true }); box(x, nom.x, nom.y, nom.w, nom.h, 18, CREAM); const fN = V.bulb >= 0 && V.focusId === 'name'; glyph(x, aj.name || (fN ? '' : 'Give it a name'), TX / 2, 459, 24, 800, aj.name ? INK : '#a98f78', 'center', nom.w - 24); V.caret = fN ? TX / 2 + (aj.name ? Math.min(nom.w - 24, (x.font = '800 24px x', x.measureText(aj.name).width)) / 2 : 0) + 3 : null;
  { const n = app.note || app.day, z = n ? 13.5 : 16; textLines(x, n || (aj.growUp ? `${young.stageName}, day ${young.days} together` : m.motto), z, 600, TX - (n ? 44 : 60)).forEach((q, i) => glyph(x, q, TX / 2, (n ? 500 : 510) + i * (n ? 16.5 : 20), z, 600, INK, 'center')); }
  const bm = put('quirk', 28, 562, TX - 56, 46, 23, () => { acting(m.quirk); mc.play('quirk'); }); box(x, bm.x, bm.y, bm.w, bm.h, 23, INK); glyph(x, 'Quirk: ' + C.CLIPS[m.quirk].n.toLowerCase(), TX / 2, bm.y + 24, 17, 700, CREAM, 'center', bm.w - 30);
  [['ball', 'Ball', 'jump'], ['eat', 'Treat', 'eat'], ['cuddles', 'Cuddles', 'cuddles']].forEach(([k, n, c], i) => { const w = (TX - 56 - 16) / 3, b = put('j-' + k, 28 + i * (w + 8), 618, w, 38, 19, () => { acting(c); mc.play(k); }); box(x, b.x, b.y, b.w, b.h, 19, CREAM); glyph(x, n, b.x + w / 2, b.y + 20, 15, 700, INK, 'center', w - 14); });
  // right side
  const X = TX + 30, R = W - 28, an = R - X; { const w = (an - 18) / 4; TABS.forEach(([k, n], i) => { const a = X + i * (w + 6), si = k === V.tabId; put('p-' + k, a, 22, w, 38, 19, () => { V.tabId = k; V.dirty = true; }, { si }); box(x, a, 22, w, 38, 19, si ? NAR : col.paper2); glyph(x, n, a + w / 2, 42, 16, 700, si ? INK : col.ink, 'center', w - 14); }); }
  const card = (id, a, b, w, h, name, si, doIt, photo, days) => { put(id, a, b, w, h, 16, doIt, { si }); box(x, a, b, w, h, 16, si ? NAR : col.paper2); photo(a + 3, b + 4, w - 6, h - 24); if (days) veil(a, b + 2, w, h - 24, 12, col.paper2, .66); glyph(x, days ? `Day ${days}` : name, a + w / 2, b + h - 11, 12.5, 600, days ? col.sub : si ? INK : col.ink, 'center', w - 8); };
  const veil = (a, b, w, h, r, c, k) => { x.globalAlpha = k; box(x, a, b, w, h, r, c); x.globalAlpha = 1; };
  const switchRow = (id, a, b, w, si, doIt) => { const sx = a + w - 46; box(x, sx, b, 46, 24, 12, si ? NAR : col.ruleLine); x.fillStyle = CREAM; x.beginPath(); x.arc(sx + (si ? 34 : 12), b + 12, 9, 0, T); x.fill(); put(id, a - 6, b - 8, w + 12, 40, 12, doIt, { si }); };
  const yo = o => ({ pet: aj.pet, color: aj.color, head: 'none', clothes: 'none', halo: true, ...o });
  if (V.tabId === 'pet') {
    glyph(x, 'Who will be your mouse?', X, 86, 20, 800, col.ink);
    Object.keys(M).forEach((k, i) => { const w = (an - 42) / 8, a = X + (i % 8) * (w + 6), b = 106 + Math.floor(i / 8) * 68, si = k === aj.pet; card('m-' + k, a, b, w, 62, k === 'dog' ? 'Caramel' : M[k].short || M[k].name, si, () => update({ pet: k }), (p, q, u, v) => C.portrait(x, { pet: k, color: si ? aj.color : null, head: 'none' }, p, q, u, v, 'head')); });
    glyph(x, 'Color', X, 402, 18, 800, col.ink); Object.entries(m.colors).forEach(([k, c], i) => { const a = X + 74 + i * 46, b = 383, si = k === aj.color; put('c-' + k, a, b, 38, 38, 19, () => update({ color: k }), { si }); x.fillStyle = si ? col.ink : col.ruleLine; x.beginPath(); x.arc(a + 19, b + 19, si ? 20 : 18, 0, T); x.fill(); x.fillStyle = col.paper; x.beginPath(); x.arc(a + 19, b + 19, si ? 17 : 16.6, 0, T); x.fill();
      const parts = c.m1 ? [c.m1, c.c, c.m2] : c.f && c.e ? [c.c, c.t] : [c.p && m.mask === 'eyePatches' ? c.p : c.c]; x.save(); x.beginPath(); x.arc(a + 19, b + 19, 14.5, 0, T); x.clip(); x.translate(a + 19, b + 19); x.rotate(-T / 8); parts.forEach((q, j) => { x.fillStyle = q; x.fillRect(-15 + j * 30 / parts.length, -15, 30 / parts.length + .5, 30); }); x.restore(); });
    glyph(x, 'Company', X, 446, 18, 800, col.ink); glyph(x, 'Another pet that follows it and plays with it', X + 94, 447, 14, 600, col.sub, 'left', an - 94);
    ['', ...Object.keys(M).filter(k => k !== aj.pet)].forEach((k, i) => { const w = (an - 50) / 11, a = X + (i % 11) * (w + 5), b = 464 + Math.floor(i / 11) * 43, si = k === aj.friend; put('a-' + (k || 'nobody'), a, b, w, 38, 12, () => update({ friend: k }), { si }); box(x, a, b, w, 38, 12, si ? NAR : col.paper2); if (k) C.portrait(x, { pet: k, head: 'none' }, a + 2, b + 2, w - 4, 34, 'head'); else glyph(x, 'Nobody', a + w / 2, b + 20, 12.5, 600, si ? INK : col.ink, 'center', w - 6); });
    glyph(x, aj.friend ? (aj.growUp ? `${M[aj.friend].name}: ${youngF.stageName.toLowerCase()}, day ${youngF.days}` : `${M[aj.friend].name} is keeping it company`) : 'On its own for now', X, 602, 14, 600, col.sub, 'left', an);
  } else if (V.tabId === 'clothes') {
    const auto = aj.clothes === 'seasonal' && aj.head === 'seasonal', p = outfit(), te = C.seasonal(today()), tt = C.SEASONS_OF[te], brings = [tt.head, tt.clothes].filter(Boolean).map(q => SEASON_ITEMS[q] || q);
    glyph(x, 'Seasonal clothes', X, 88, 18, 800, col.ink); glyph(x, `It dresses for the season. Now: ${tt.n}, with ${list(brings)}.`, X, 110, 14, 600, col.sub, 'left', an - 60); switchRow('auto', X, 84, an, auto, () => { if (auto) update({ head: p.head, clothes: p.clothes || 'none' }); else { update({ head: 'seasonal', clothes: 'seasonal' }); acting('happy'); } });
    const w = (an - 42) / 8; glyph(x, 'On its head', X, 142, 16, 800, col.ink); HAT_IDS.forEach((k, i) => { const d = C.GARMENTS[k]; card('g-' + k, X + (i % 8) * (w + 6), 157 + Math.floor(i / 8) * 95, w, 88, d ? SHORT[k] || d.n : 'None', p.head === k, () => { update({ head: k, clothes: p.clothes || 'none' }); acting('happy'); }, (a, b, c, e) => C.portrait(x, yo({ head: k }), a, b, c, e, 'head')); });
    glyph(x, 'Everything else', X, 362, 16, 800, col.ink); glyph(x, 'Faded ones are earned as the days go by', X + 130, 363, 14, 600, col.sub, 'left', an - 130); CLOTHES_IDS.forEach((k, i) => { const d = C.GARMENTS[k], missing = d && d.days && !young.clothes.includes(k) ? d.days : 0, si = k === 'none' ? !p.clothes : p.clothes.split(' ').includes(k); card('r-' + k, X + (i % 8) * (w + 6), 377 + Math.floor(i / 8) * 95, w, 88, d ? SHORT[k] || d.n : 'None', si, () => missing ? 0 : wearIt(k), (a, b, c, e) => C.portrait(x, yo({ clothes: k }), a, b, c, e, k === 'none' || d.where === 'face' ? 'head' : 'body'), missing); });
  } else if (V.tabId === 'growUp') {
    glyph(x, 'Grow up with me', X, 88, 18, 800, col.ink); glyph(x, 'It arrives as a baby and grows every day you use it. Skip a day and it waits.', X, 110, 14, 600, col.sub, 'left', an - 60); switchRow('s-growUp', X, 84, an, aj.growUp, () => { update({ growUp: !aj.growUp }); acting('happy'); });
    box(x, X, 134, an, 196, 20, m.background); const D = young.days, et = C.STAGES, cx = i => X + an * (i + .5) / 4; let av = 0; for (let i = 0; i < 4; i++) if (D >= et[i][0]) av = i + (i < 3 ? Math.min(1, (D - et[i][0]) / (et[i + 1][0] - et[i][0])) : 0);
    box(x, cx(0), 285, cx(3) - cx(0), 6, 3, 'rgba(43,25,18,.22)'); box(x, cx(0), 285, Math.max(6, (cx(3) - cx(0)) * av / 3), 6, 3, INK);
    et.forEach(([d, n], i) => { const si = D >= d; x.save(); x.translate(cx(i) - 4, 262); C.draw(x, yo({ clip: 'sit', t: .2, yaw: 1.05, S: aj.pet === 'alpaca' || aj.pet === 'unicorn' ? 56 : 66, age: C.ageAtDay(d) })); x.restore(); if (!si) veil(cx(i) - 60, 142, 120, 134, 10, m.background, .58); x.fillStyle = INK; x.beginPath(); x.arc(cx(i), 288, 9, 0, T); x.fill(); x.fillStyle = si ? NAR : CREAM; x.beginPath(); x.arc(cx(i), 288, 6, 0, T); x.fill(); glyph(x, n, cx(i) - 3, 311, 14, 700, INK, 'center'); });
    const px = young.next; glyph(x, `Day ${D} together`, X, 356, 20, 800, col.ink); glyph(x, px ? `${px.days - D === 1 ? 'Tomorrow' : 'In ' + (px.days - D) + ' days'} ${px.trick ? 'it learns' : 'it earns'}: ${px.n.toLowerCase()}` : 'It has learned every trick and earned all its clothes', X, 380, 15, 600, col.sub, 'left', an);
    glyph(x, 'Its tricks', X, 416, 18, 800, col.ink); glyph(x, 'Click one to see it', X + 100, 417, 14, 600, col.sub, 'left', an - 100); const w = (an - 32) / 5; C.TRICKS.forEach(([k, d], i) => { const knows = young.tricks.includes(k), K = C.CLIPS[k]; card('t-' + k, X + i * (w + 8), 434, w, 116, K.n, 0, () => { if (knows) { acting(k); mc.play(k); } }, (a, b, c, e) => { x.save(); x.beginPath(); x.rect(a, b, c, e); x.clip(); x.translate(a + c / 2 - 3, b + e - (k === 'backflip' ? 6 : 12)); C.draw(x, yo({ clip: k, t: K.d * ({ paw: .5, spin: .4, kiss: .45, balance: .5, backflip: .42 }[k] || .5), yaw: 1.05, S: aj.pet === 'alpaca' || aj.pet === 'unicorn' ? 34 : k === 'backflip' ? 30 : 40, shadow: false })); x.restore(); }, knows ? 0 : d); });
    glyph(x, 'It also does the ones it knows by itself when it feels calm', X, 576, 14, 600, col.sub, 'left', an);
  } else {
    [['size', 'Size', 52, 160, aj.size, v => Math.round(v)], ['speed', 'Speed', .4, 2, aj.speed, v => Math.round(v * 20) / 20]].forEach(([k, n, a0, b0, v, red], i) => { const y = 88 + i * 36, sx = X + 92, sw = an - 92; glyph(x, n, X, y, 17, 600, col.ink); box(x, sx, y - 3.5, sw, 7, 3.5, col.ruleLine); const q = (v - a0) / (b0 - a0), kx = sx + 11 + q * (sw - 22); box(x, sx, y - 3.5, kx - sx, 7, 3.5, NAR); x.fillStyle = INK; x.beginPath(); x.arc(kx, y, 13, 0, T); x.fill(); x.fillStyle = CREAM; x.beginPath(); x.arc(kx, y, 11, 0, T); x.fill(); x.fillStyle = NAR; x.beginPath(); x.arc(kx, y, 8, 0, T); x.fill();
      put(k, sx - 4, y - 16, sw + 8, 32, 14, null, { bar: q => update({ [k]: red(a0 + Math.max(0, Math.min(1, q)) * (b0 - a0)) }), q, sx: sx + 11, sw: sw - 22 }); });
    SI.forEach(([k, n, s], i) => { const y = 148 + i * 40.5; x.fillStyle = col.paper2; x.fillRect(X, y, an, 1.5); glyph(x, n, X, y + 13.5, 15.5, 600, col.ink, 'left', an - 60); glyph(x, s, X, y + 29.5, 12.5, 600, col.sub, 'left', an - 60); switchRow('s-' + k, X, y + 8.5, an, aj[k], () => update({ [k]: !aj[k] })); });
  }
  const bot = (id, t, a, f) => { x.font = '700 14px x'; const w = x.measureText(t).width + 30; put(id, a - w, 641, w, 32, 16, f); box(x, a - w, 641, w, 32, 16, col.paper2); glyph(x, t, a - w / 2, 658, 14, 700, col.ink, 'center'); return a - w - 8; };
  { const a = bot('restBreak', app.paused ? 'Bring it back' : 'Send it to rest', R, () => native.perform('restBreak')), b = app.paused ? a : bot('nap', 'Nap for 1 hour', a, () => native.perform('nap')); const c = bot('quit', 'Quit', b, () => native.perform('quit')) - X, v = latest(); if (v) { put('getUpdate', X, 641, c, 32, 16, () => native.perform('getUpdate')); box(x, X, 641, c, 32, 16, NAR); glyph(x, `Get version ${v}`, X + c / 2, 658, 14, 700, INK, 'center', c - 20); } else glyph(x, 'Ctrl+Alt+M hides or shows it', X, 658, 13, 600, col.sub, 'left', c); }
  if (V.keyboard && V.bulb >= 0) { const e = L.find(q => q.id === V.focusId); if (e && !e.text) { x.strokeStyle = e.x < TX ? CREAM : col.ink; x.lineWidth = 2.5; x.beginPath(); x.roundRect(e.x - 3, e.y - 3, e.w + 6, e.h + 6, e.r + 3); x.stroke(); } }
}
function stage() {
  const x = V.x, m = M[aj.pet], k = C.CLIPS[V.clip]; let s = (CLOCK - V.t0) / 1000; if (!k.loop && s > k.d) { V.clip = 'idle'; V.t0 = CLOCK; s = 0; }
  x.setTransform(V.k, 0, 0, V.k, 0, 0); x.save(); x.beginPath(); x.rect(0, 0, TX, 426); x.clip(); x.fillStyle = m.background; x.fillRect(0, 0, TX, 426); x.translate(TX / 2, 340); C.draw(x, { pet: aj.pet, color: aj.color, head: aj.head, clothes: aj.clothes, date: today(), birthday: young.birthday, age: aj.growUp ? young.age : null, clip: V.clip, t: s, yaw: 1.2 + (V.clip === 'idle' ? .25 * Math.sin(CLOCK / 2600) : .7), S: aj.pet === 'alpaca' || aj.pet === 'unicorn' ? 108 : 120 }); x.restore();
  if (V.caret != null) { x.fillStyle = CREAM; x.fillRect(V.caret - 1, 442, 3, 32); if (CLOCK % 1060 < 560) { x.fillStyle = NAR; x.fillRect(V.caret - 1, 444, 2.4, 28); } }
}
function settings() {
  if (!V.ab) return 0; const w = Math.round(W * V.k), h = Math.round(H * V.k); if (!V.x || V.w !== w) { V.w = w; V.x = native.canvasEl(w, h); V.dirty = true; }
  if (V.dirty) { V.dirty = false; buildUI(); stage(); return 4; } if ((V.mid = (V.mid + 1) % 2)) return 0; stage(); return 4;
}
const ULT = {}; // when each event last happened, so it doesn't get tiresome
const enUI = (x, y) => V.els.find(e => x >= e.x && x <= e.x + e.w && y >= e.y && y <= e.y + e.h);
const focusOn = e => { V.focusId = e ? e.id : null; V.bulb = e ? V.els.indexOf(e) : -1; V.dirty = true; };

const layerOf = q => { if (!q) return { ve: false }; const c = q.cape(); return { x: c.canvasEl._x, ve: E.seen && c.ve && !app.paused, px: Math.round(c.px), py: Math.round(c.py) }; };
globalThis.app = {
  paused: false, note: '', day: '', get petLayer() { return layerOf(mc); }, get friendLayer() { return layerOf(mc.friend); }, get friendInFront() { return mc.friend && mc.friend.state.y > E.y ? 1 : 0; }, get title() { return aj.growUp ? `${aj.name || M[aj.pet].name}: ${young.stageName.toLowerCase()}, day ${young.days}` : aj.name || M[aj.pet].name; }, get dotLayer() { return P; }, get ballLayer() { const b = E.orb; return b && b.ve ? { x: b.canvasEl._x, ve: E.seen && !app.paused, px: Math.round(b.px), py: Math.round(b.py) } : { ve: false }; }, get settingsLayer() { return { x: V.x, ve: V.ab, px: 0, py: 0 }; },
  get uiWidth() { return Math.round(W * V.k); }, get uiHeight() { return Math.round(H * V.k); }, get hideArrow() { return aj.hideArrow ? 1 : 0; }, get startAtLogin() { return aj.startAtLogin ? 1 : 0; }, get gameMode() { return aj.gameMode ? 1 : 0; }, get quiet() { return aj.quiet ? 1 : 0; }, get newVersion() { return latest(); }, get fade() { return fade; }, get isNew() { return native.settings ? 0 : 1; },
  /* how often it needs drawing: 1 = every frame, 2 = every other frame, 4 = asleep */
  get rhythm() { const a = mc.friend && mc.friend.state; return app.paused ? 4 : a && (a.single || a.a > .12 || E.jg) ? 1 : E.orb && (E.orb.calm < .3 || E.orb.finish) ? 1 : (E.clip === 'sleep' || E.clip === 'idle' || E.clip === 'sit' || E.clip === 'lieDown') && CLOCK - E.idleSince > 700 && Math.hypot(E.vx, E.vy) < 2 && !E.single ? (E.clip === 'idle' ? 2 : 3) : 1; },
  move(x, y) { if (Math.hypot(x - E.mx, y - E.my) > 3) tTyped = -1e9; en.move(x, y); }, pointerDown: en.pointerDown, pointerUp: en.pointerUp, wheel: en.wheel, scroll: en.scroll,
  mode(k) { en.mode(k === 1 ? 'click' : k === 2 ? 'text' : ''); },
  screen(w, h, k) { globalThis.innerWidth = w; globalThis.innerHeight = h; if (k !== kPant) { kPant = k; mc.update(engine()); } },
  play: c => mc.play(c === 'trick' && !young.tricks.length ? 'happy' : c),
  /* what happens on the computer: how many keys (never which ones) and what got copied, deleted, created, downloaded… */
  keystrokes(n, b) { if (app.paused) return; if (E.mode === 'text' || typing()) tTyped = CLOCK; if (!aj.keystrokes || hush()) return; if (b) en.event('erases', { n: b }); if (n) en.event('keypress', { n }); },
  event(q) { if (!aj.actions || hush() || app.paused) return; const p = { open: 9000, close: 9000, copy: 2400, volume: 900 }[q] || 0; if (p && CLOCK - (ULT[q] ?? -1e9) < p) return; ULT[q] = CLOCK; if (native.debug) native.notice('event ' + q); en.event(q); },
  music(v) { if (aj.actions && !hush() || !v) en.event('music', !!v); }, waiting(v) { if (aj.actions && !hush() || !v) en.event('waiting', !!v); },
  mic(v) { mic = !!v; if (!aj.meeting) return; if (native.debug) native.notice('microphone ' + (mic ? 'on' : 'off')); mc.update(engine()); if (mic) { en.event('music', false); en.event('waiting', false); } },
  volume() { if (aj.actions && !hush() && !app.paused) en.volume(); },
  choose: i => update({ pet: Object.keys(M)[i] }),
  setPaused(v) { app.paused = !!v; V.dirty = true; if (!v) mc.play('jump'); },
  setQuiet(v) { update({ quiet: !!v }); },
  latest(t) { const v = t.trim(); if (!/^\d{1,4}(\.\d{1,4}){1,3}$/.test(v)) return; if (native.debug) native.notice('latest version ' + v); aj.newest = v; aj.checked = Date.now(); V.dirty = true; save(); updateTick(); },
  setStartup(v) { aj.startAtLogin = !!v; V.dirty = true; },
  open(k) { V.ab = true; V.k = k || esc; V.dirty = true; acting('jump'); }, close() { V.ab = false; V.x = null; V.w = 0; V.strip = null; },
  warn(t) { app.note = t; V.dirty = true; },
  uiDown(a, b) { const x = a / V.k, y = b / V.k, e = enUI(x, y); V.keyboard = false; focusOn(e && e.text ? e : null); if (!e) return; if (e.bar) { V.strip = e; e.bar((x - e.sx) / e.sw); } else V.pre = e.id; },
  uiMove(a, b) { if (V.strip) V.strip.bar((a / V.k - V.strip.sx) / V.strip.sw); },
  uiUp(a, b) { const e = enUI(a / V.k, b / V.k); if (!V.strip && e && e.doIt && V.pre === e.id) e.doIt(); V.strip = null; V.pre = null; },
  uiHand: 0, uiHover(a, b) { const e = enUI(a / V.k, b / V.k); app.uiHand = e ? e.text ? 2 : 1 : 0; },
  uiText(t) { if (V.focusId !== 'name') return; const n = (aj.name + t).slice(0, 18); if (n !== aj.name) update({ name: n }); },
  uiKey(t) {
    const e = V.els.find(q => q.id === V.focusId); if (t === 'erase') { if (V.focusId === 'name') update({ name: [...aj.name].slice(0, -1).join('') }); return; } if (t === 'escape') { native.perform('close'); return; }
    if (t === 'tab' || t === 'backtab') { const n = V.els.length, i = e ? V.els.indexOf(e) : t === 'tab' ? -1 : 0; V.keyboard = true; focusOn(V.els[(i + (t === 'tab' ? 1 : n - 1)) % n]); return; }
    if (!e) return; if (e.bar && (t === 'lft' || t === 'rgt')) e.bar(e.q + (t === 'rgt' ? .05 : -.05)); else if ((t === 'enter' || t === 'space') && e.doIt) e.doIt();
  },
  frame(ms) {
    if (!CLOCK) { CLOCK = ms; E.idleSince = E.since = ms; } // the system clock doesn't start at zero: without this it would start out asleep
    const dt = Math.min(.05, Math.max(.001, (ms - CLOCK) / 1000)); CLOCK = ms; if (tails.t.length) { const v = tails.t.filter(q => q[1] <= ms); if (v.length) { tails.t = tails.t.filter(q => q[1] > ms); for (const q of v) q[2](); } }
    fade += ((typing() ? FADED : 1) - fade) * (1 - Math.exp(-dt * 9)); if (fade > .995) fade = 1; let b = 0; if (!app.paused) { const q = tails.raf; tails.raf = []; for (const f of q) f[1](ms); b |= 1 | clickDot(dt) | (E.orb ? 8 : 0) | (mc.friend ? 16 : 0); if (ms > checkAt) { checkAt = ms + 30000; dayTick(); updateTick(); } } return b | settings();
  }
};
}
