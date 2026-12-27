// Pet Cursor for GNOME: it lives inside the desktop, so it works on Wayland too.
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import Soup from 'gi://Soup?version=3.0';
import St from 'gi://St';
import cairo from 'cairo';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as Slider from 'resource:///org/gnome/shell/ui/slider.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';
import { Element, Canvas } from './canvas.js';
import { createEngine } from './engine.js';
import { Events } from './events.js';

const UPDATE_URL = 'https://seanluis.github.io/pets/version.txt', UPDATE_PAGE = 'https://seanluis.github.io/pets/#getIt';
const today = () => { const h = GLib.getenv('PET_TODAY'); return h ? new Date(h) : new Date(); };
const copyOf = (c, cr, w, h) => { c._x.sup.flush(); cr.scale(w / c.width, h / c.height); cr.setSourceSurface(c._x.sup, 0, 0); cr.paint(); };
const clockMs = () => GLib.get_monotonic_time() / 1000;

/* sounds: built once as .wav files, then played by GNOME itself */
class Audio {
  constructor() { this.currentTime = 0; this.state = 'running'; this.destination = {}; this.notes = []; }
  resume() { }
  createGain() { const g = { v: 0, gain: { setValueAtTime() { }, exponentialRampToValueAtTime(v) { g.v = Math.max(g.v, v); } }, connect: d => d }; return g; }
  createOscillator() { const yo = this; let t0 = 0, g = null, f0 = 440, f1 = 440, finish = 0; const o = { type: 'sine', frequency: { setValueAtTime(v) { f0 = f1 = v; }, exponentialRampToValueAtTime(v, t) { f1 = v; finish = t; } }, connect(d) { g = d; return d; }, start(t) { t0 = t; }, stop() { yo.notes.push([o.type, f0, f1, Math.max(.02, finish - t0), g ? g.v : .1, t0]); yo.asks(); } }; return o; }
  asks() { if (!this.id) this.id = GLib.idle_add(GLib.PRIORITY_DEFAULT, () => { this.id = 0; const n = this.notes; this.notes = []; try { this.touches(n); } catch (e) { logError(e, 'Pet Cursor'); } return GLib.SOURCE_REMOVE; }); }
  touches(n) {
    const keyId = GLib.compute_checksum_for_string(GLib.ChecksumType.MD5, JSON.stringify(n), -1), dir = GLib.build_filenamev([GLib.get_user_cache_dir(), 'pet-cursor']), route = GLib.build_filenamev([dir, keyId + '.wav']);
    if (!GLib.file_test(route, GLib.FileTest.EXISTS)) {
      GLib.mkdir_with_parents(dir, 0o755); const hz = 22050, finish = Math.min(4, Math.max(...n.map(q => q[5] + q[3])) + .03), k = Math.floor(finish * hz), b = new Float32Array(k);
      for (const [kind, f0, f1, dur, vol, en] of n) { const a = Math.floor(en * hz), m = Math.floor(dur * hz), at = .012 * hz, r = Math.log(f1 / f0) / m, v = Math.max(.0002, vol), su = Math.log(v / .0001) / at, ba = Math.log(.0001 / v) / Math.max(1, m - at); let phase = 0; for (let j = 0; j < m && a + j < k; j++) { const e = j < at ? .0001 * Math.exp(su * j) : v * Math.exp(ba * (j - at)), u = phase % 1; phase += f0 * Math.exp(r * j) / hz; b[a + j] += e * (kind === 'sine' ? Math.sin(u * 2 * Math.PI) : kind === 'triangle' ? 1 - 4 * Math.abs(u - .5) : 2 * u - 1); } }
      const d = new DataView(new ArrayBuffer(44 + k * 2)), t = (o, s) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0))); t(0, 'RIFF'); d.setUint32(4, 36 + k * 2, true); t(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, hz, true); d.setUint32(28, hz * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); t(36, 'data'); d.setUint32(40, k * 2, true); for (let i = 0; i < k; i++) d.setInt16(44 + i * 2, Math.max(-1, Math.min(1, b[i])) * 32000, true); GLib.file_set_contents(route, new Uint8Array(d.buffer));
    }
    global.display.get_sound_player().play_from_file(Gio.File.new_for_path(route), 'Pet Cursor', null);
  }
  closes() { if (this.id) GLib.source_remove(this.id); this.id = 0; }
}

export default class PetCursorExt extends Extension {
  enable() {
    this.s = this.getSettings(); this.aj = { pet: 'capybara', color: 'chestnut', head: 'seasonal', clothes: 'seasonal', growUp: true, friend: '', growth: {}, name: '', size: 88, speed: 1, sound: false, volume: .7, rest: true, hideArrow: true, keystrokes: true, actions: true, breaks: false, gameMode: true, meeting: true, fade: true, quiet: false, updates: true, newest: '', checked: 0, told: '' };
    try { const g = JSON.parse(this.s.get_string('settings')); if (typeof g.clothes !== 'string') delete g.head; for (const k in this.aj) if (typeof g[k] === typeof this.aj[k] && g[k] !== null) this.aj[k] = g[k]; } catch { }
    this.mic = false; this.fade = 1; this.tTyped = -1e9; this.raf = []; this.times = []; this.ids = 1; this.clock = clockMs(); this.audio = new Audio(); this.canvases = []; const yo = this, audio = this.audio;
    this.env = {
      innerWidth: 1920, innerHeight: 1080, devicePixelRatio: 1, performance: { now: () => yo.clock }, addEventListener() { }, removeEventListener() { },
      requestAnimationFrame: f => { yo.raf.push([yo.ids, f]); return yo.ids++; }, cancelAnimationFrame: i => { yo.raf = yo.raf.filter(q => q[0] !== i); }, setTimeout: (f, ms = 0) => { yo.times.push([yo.ids, yo.clock + ms, f]); return yo.ids++; }, clearTimeout: i => { yo.times = yo.times.filter(q => q[0] !== i); },
      matchMedia: q => ({ matches: q.includes('reduced-motion') ? !new Gio.Settings({ schema_id: 'org.gnome.desktop.interface' }).get_boolean('enable-animations') : q.includes('hover'), addEventListener() { } }), AudioContext: function () { return audio; },
      document: { hidden: false, currentScript: null, activeElement: null, documentElement: new Element('html'), head: new Element('head'), body: new Element('body'), createElement: t => { if (t !== 'canvas') return new Element(t); const c = new Canvas(); yo.canvases.push(c); return c; }, addEventListener() { }, removeEventListener() { }, elementsFromPoint: () => [], elementFromPoint: () => null },
    };
    this.C = createEngine(this.env); if (!this.C.PETS[this.aj.pet]) this.aj.pet = 'capybara'; if (!this.C.PETS[this.aj.pet].colors[this.aj.color]) this.aj.color = Object.keys(this.C.PETS[this.aj.pet].colors)[0];
    if (!this.C.PETS[this.aj.friend] || this.aj.friend === this.aj.pet) this.aj.friend = ''; this.logDay(); const premiere = this.young.brandNew && this.young.days > 1; if (premiere) this.shownAge = this.young.before; this.tDay = today().getDate();
    this.k = St.ThemeContext.get_for_stage(global.stage).scale_factor; this.mc = this.C({ ...this.engine(), external: true }); this.E = this.mc.state; this.env.setTimeout(() => premiere ? this.celebrates() : this.store(), 2600);
    this.area = this.cape((cr, w, h) => { copyOf(this.mc.canvasEl, cr, w, h); }); this.frd = this.cape((cr, w, h) => { if (this.mc.friend) copyOf(this.mc.friend.canvasEl, cr, w, h); }); this.pel = this.cape((cr, w, h) => { const c = this.E.orb?.canvasEl; if (!c) return; c._x.sup.flush(); cr.scale(w / c.width, h / c.height); cr.setSourceSurface(c._x.sup, 0, 0); cr.paint(); }); this.clickDot = this.cape((cr, w, h) => this.paintDot(cr, w, h)); this.pw = [12, 12, 6, 1];
    this.ears(); this.paused = this.resting = this.away = this.ignored = false; this.seenFull = 0; this.bot = this.napEnds = 0; this.mon = null; this.askAt = Date.now() + (GLib.getenv('PET_DEBUG') ? 0 : 60000); this.menu(); this.arrow(!this.aj.hideArrow);
    Main.wm.addKeybinding('toggle-rest', this.s, Meta.KeyBindingFlags.IGNORE_AUTOREPEAT, Shell.ActionMode.ALL, () => this.restBreak()); this.watcher = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => { this.lookAround(); this.updateTick(); return GLib.SOURCE_CONTINUE; }); this.late(16);
  }
  disable() {
    this.web?.abort(); this.web = null; this.su?.closes(); this.su = null; if (this.id) GLib.source_remove(this.id); this.id = 0; if (this.watcher) GLib.source_remove(this.watcher); this.watcher = 0; Main.wm.removeKeybinding('toggle-rest'); this.arrow(true); this.audio.closes(); this.mc?.destroy(); this.btn?.destroy(); this.area?.destroy(); this.frd?.destroy(); this.pel?.destroy(); this.clickDot?.destroy();
    for (const l of this.canvases ?? []) l._x.c?.$dispose(); this.mc = this.C = this.E = this.btn = this.area = this.frd = this.pel = this.clickDot = this.canvases = this.env = this.s = this.audio = this.raf = this.times = null;
  }
  /* New versions: once a week it reads a one-line file on the project's website that says which is the latest. It only tells you: nothing is downloaded or installed. */
  latest() { const a = this.aj.newest.split('.'), b = this.metadata['version-name'].split('.'); if (this.aj.updates) for (let i = 0; i < 4; i++) { const d = (a[i] | 0) - (b[i] | 0); if (d) return d > 0 ? this.aj.newest : ''; } return ''; }
  updateTick() {
    if (!this.aj.updates || this.paused) return; const t = Date.now(), v = this.latest(); if (t >= this.askAt && Math.abs(t - this.aj.checked) > 7 * 864e5) { this.askAt = t + 36e5; this.askLatest(); } // with no connection, it tries again in an hour
    if (v && v !== this.aj.told && !this.hush()) { this.aj.told = v; this.store(); Main.notify(`Pet Cursor ${v} is available`, 'Get it from the paw menu.'); } // said once per version, and never in a game or a meeting
  }
  askLatest() {
    const s = this.web ??= new Soup.Session({ user_agent: 'PetCursor', timeout: 20 }), m = Soup.Message.new('GET', GLib.getenv('PET_UPDATE_URL') ?? UPDATE_URL);
    s.send_and_read_async(m, GLib.PRIORITY_DEFAULT, null, (_, r) => { let v = ''; try { v = new TextDecoder().decode(s.send_and_read_finish(r).get_data()).trim(); } catch { } if (!this.s || m.get_status() !== Soup.Status.OK || !/^\d{1,4}(\.\d{1,4}){1,3}$/.test(v)) return; this.aj.newest = v; this.aj.checked = Date.now(); this.store(); this.puts(); });
  }
  hush() { return this.aj.quiet || this.aj.meeting && this.mic; } // quiet mode, or a meeting: the microphone is in use
  typed(r) { // see-through while the text being typed is under the pet
    if (!this.aj.fade || this.paused || !this.mon) return; const s = this.aj.size * this.k, x = r.get_x() - this.mon.x - this.E.x, y = r.get_y() - this.mon.y - this.E.y; if (Math.abs(x) < s * 1.6 && y > -s * 2 && y < s * .6) this.tTyped = this.clock;
  }
  ears() { // tells the engine what happens on the computer
    const en = this.mc.feed, ult = {}, waiting = { open: 9000, close: 9000, copy: 2400 }, si = k => !this.paused && !this.hush() && this.aj[k];
    this.su = new Events({ notifies: q => { if (!si('actions') || this.clock - (ult[q] ?? -1e9) < (waiting[q] ?? 0)) return; ult[q] = this.clock; if (GLib.getenv('PET_DEBUG')) console.log('Pet Cursor event ' + q); en.event(q); }, keypress: n => { if (si('keystrokes')) en.event('keypress', { n }); }, erases: n => { if (si('keystrokes')) en.event('erases', { n }); }, music: v => { this.sounds = v; en.event('music', v && this.aj.actions && !this.hush()); }, typed: r => this.typed(r), mic: v => { this.mic = v; this.mc.update(this.engine()); en.event('music', !!(this.sounds && this.aj.actions && !this.hush())); }, volume: () => { if (si('actions')) en.volume(); } });
  }
  /* growing up: the day each pet arrived and how many different days it has been around */
  logDay() { const a = this.aj; this.young = this.C.growth(a.growth, a.pet, today()); a.growth = this.young.journal; this.youngF = a.friend ? this.C.growth(a.growth, a.friend, today()) : null; if (this.youngF) a.growth = this.youngF.journal; this.shownAge = null; }
  store() { this.s?.set_string('settings', JSON.stringify(this.aj)); }
  celebrates() { const c = this.young, q = c.gained; this.shownAge = null; this.store(); if (this.aj.growUp && c.age > c.before) this.mc.growUp(c.age); this.mc.update(this.engine()); const t = q.find(p => p.trick); if (t) this.env.setTimeout(() => this.mc?.play(t.trick), 3600); this.uc = null; this.puts(); }
  outfit() { return this.C.dress({ pet: this.aj.pet, head: this.aj.head, clothes: this.aj.clothes, date: today(), birthday: this.young.birthday }); }
  wearIt(k) { // one garment per spot; clicking it again takes it off
    if (k === 'seasonal') { this.update({ clothes: k, head: k }); return; } const p = this.outfit(); this.update({ head: p.head, clothes: this.C.putOn(p.clothes, k) });
  }
  engine() { const a = this.aj, c = this.young, b = this.youngF; return { clothes: a.clothes, age: a.growUp ? this.shownAge ?? c.age : null, tricks: c.tricks, birthday: c.birthday, friend: b ? { pet: a.friend, color: null, age: a.growUp ? b.age : null, tricks: b.tricks, birthday: b.birthday, head: a.head === 'seasonal' ? 'seasonal' : null, clothes: a.clothes === 'seasonal' ? 'seasonal' : 'none' } : '', pet: a.pet, color: a.color, head: a.head, size: a.size * this.k, speed: a.speed, sound: a.sound && !this.hush(), volume: a.volume, rest: a.rest && !this.hush(), breaks: a.breaks && !this.hush() ? 50 : 0, footprints: false, clickDot: true, colorAt: l => this.peek(l) }; }
  /* The chameleon picks up the screen color at three points around it. GNOME answers one at a time and a bit later: meanwhile, the last colors seen are used. */
  peek(l) {
    if (!this.watching && this.mon && !this.paused) { this.watching = true; (async () => { const q = []; try { const s = this.dropper ??= new Shell.Screenshot(); for (const [x, y] of l) { const [c] = await s.pick_color(Math.round(this.mon.x + x), Math.round(this.mon.y + y)); q.push({ c: '#' + [c.red, c.green, c.blue].map(v => Math.round(v).toString(16).padStart(2, '0')).join(''), d: null }); } this.seenOnes = q; this.watching = false; } catch (e) { this.seenOnes = null; } })(); }
    return this.seenOnes ?? null;
  }
  cape(paintOn) { const a = new St.DrawingArea({ reactive: false, visible: false, width: 8, height: 8 }); a.connect('repaint', () => { const cr = a.get_context(), [w, h] = a.get_surface_size(); try { paintOn(cr, w, h); } finally { cr.$dispose(); } }); global.stage.add_child(a); return a; }
  paintDot(cr, w) { const k = w / this.clickDot.width * this.k, [a, b, r] = this.pw.map(v => v * this.pw[3]), ca = (x, y, ww, hh, rr, c) => { cr.newPath(); rr = Math.min(rr, ww / 2, hh / 2); cr.arc(x + ww - rr, y + rr, rr, -Math.PI / 2, 0); cr.arc(x + ww - rr, y + hh - rr, rr, 0, Math.PI / 2); cr.arc(x + rr, y + hh - rr, rr, Math.PI / 2, Math.PI); cr.arc(x + rr, y + rr, rr, Math.PI, Math.PI * 1.5); cr.closePath(); cr.setSourceRGBA(...c); cr.fill(); }; cr.translate(w / 2, w / 2); cr.scale(k, k); ca(-a / 2 - 1.2, -b / 2 - .6, a + 2.4, b + 2.4, r + 1.2, [.08, .04, .02, .28]); ca(-a / 2, -b / 2, a, b, r, [1, .973, .918, 1]); ca(-a / 2 + 2.5, -b / 2 + 2.5, a - 5, b - 5, r - 2.5, [.169, .098, .071, 1]); }

  /* the system arrow: GNOME changed how it's hidden in version 49 */
  arrow(see) {
    const t = global.backend.get_cursor_tracker ? global.backend.get_cursor_tracker() : Meta.CursorTracker.get_for_display(global.display);
    if (see === !this.covered) return; const seat = (global.stage.get_context?.()?.get_backend?.() ?? Clutter.get_default_backend()).get_default_seat(); if (see) seat.uninhibit_unfocus(); else seat.inhibit_unfocus(); // without this, clicks reach nobody while the arrow is hidden
    if (t.inhibit_cursor_visibility) { if (!see && !this.covered) t.inhibit_cursor_visibility(); if (see && this.covered) t.uninhibit_cursor_visibility(); }
    else if (see) { if (this.vis) t.disconnect(this.vis); this.vis = 0; if (this.covered) t.set_pointer_visible(true); }
    else if (!this.covered) { t.set_pointer_visible(false); this.vis = t.connect('visibility-changed', () => { if (t.get_pointer_visible()) t.set_pointer_visible(false); }); }
    this.covered = !see;
  }
  update(o) {
    const M = this.C.PETS; if (o.pet && o.pet !== this.aj.pet) { o.color ??= Object.keys(M[o.pet].colors)[0]; this.env.setTimeout(() => this.mc.play('jump'), 60); }
    Object.assign(this.aj, o); if (this.aj.friend === this.aj.pet) this.aj.friend = ''; if ('pet' in o || 'friend' in o) this.logDay(); this.shownAge = null; this.mc.update(this.engine()); this.store(); if ('actions' in o || 'quiet' in o || 'meeting' in o) this.mc.feed.event('music', !!(this.sounds && this.aj.actions && !this.hush())); if ('hideArrow' in o) this.arrow(!o.hideArrow || this.paused); this.puts();
  }
  /* Two reasons to be out of the way: you sent it to rest (for a while or until you say so), or something fills the screen (game mode). The shortcut always wins. */
  nap() { this.napEnds = Date.now() + (GLib.getenv('PET_NAP') ?? 3600) * 1000; this.resting = true; this.settle(); }
  restBreak() { this.napEnds = 0; if (this.paused) { this.resting = false; this.ignored = this.away; } else this.resting = true; this.settle(); }
  lookAround() { // twice in a row, so a passing window doesn't count
    if (this.napEnds && Date.now() >= this.napEnds) { this.napEnds = 0; this.resting = false; }
    const w = global.display.focus_window, [x, y] = global.get_pointer(), r = this.aj.gameMode && w?.is_fullscreen() ? w.get_frame_rect() : null;
    this.seenFull = r && x >= r.x && y >= r.y && x < r.x + r.width && y < r.y + r.height ? this.seenFull + 1 : 0; if (!this.seenFull) this.ignored = false; this.away = this.seenFull > 1; this.settle();
  }
  settle() { const p = this.resting || this.away && !this.ignored; if (p !== this.paused) this.setPaused(p); }
  setPaused(p) { this.paused = p; this.arrow(this.paused || !this.aj.hideArrow); if (this.paused) { this.area.hide(); this.frd.hide(); this.pel.hide(); this.clickDot.hide(); } else { this.mc.play('jump'); this.late(1); } this.puts(); }

  menu() {
    const b = this.btn = new PanelMenu.Button(0, 'Pet Cursor'); b.add_child(new St.Icon({ gicon: Gio.icon_new_for_string(this.path + '/paw-symbolic.svg'), style_class: 'system-status-icon' })); this.marks = [];
    const sub = (n, l, k, f) => { const m = new PopupMenu.PopupSubMenuMenuItem(n); b.menu.addMenuItem(m); for (const [id, t] of l) { const i = new PopupMenu.PopupMenuItem(t); i.connect('activate', () => f(id)); m.menu.addMenuItem(i); this.marks.push([i, k, id]); } return m; };
    this.mTit = new PopupMenu.PopupMenuItem('', { reactive: false }); b.menu.addMenuItem(this.mTit); this.mNew = new PopupMenu.PopupMenuItem(''); this.mNew.connect('activate', () => Gio.AppInfo.launch_default_for_uri(UPDATE_PAGE, global.create_app_launch_context(0, -1))); b.menu.addMenuItem(this.mNew); this.mPro = new PopupMenu.PopupMenuItem('', { reactive: false }); b.menu.addMenuItem(this.mPro); b.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
    const M = this.C.PETS; this.mPets = sub('Pet', Object.keys(M).map(k => [k, M[k].name]), 'pet', k => this.update({ pet: k })); this.mCol = new PopupMenu.PopupSubMenuMenuItem('Color'); b.menu.addMenuItem(this.mCol); this.mFrd = sub('Company', [['', 'Nobody'], ...Object.keys(M).map(k => [k, M[k].name])], 'friend', k => this.update({ friend: k })); const P = this.C.GARMENTS, isNew = n => { const m = new PopupMenu.PopupSubMenuMenuItem(n); b.menu.addMenuItem(m); return m; }; this.mHd = isNew('On its head'); this.mWear = isNew('Clothes'); this.mTru = isNew('Tricks'); this.garments = P;
    b.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem()); this.mMan = new PopupMenu.PopupMenuItem(''); this.mMan.connect('activate', () => this.mc.play('quirk')); b.menu.addMenuItem(this.mMan); for (const [n, c] of [['Throw the ball', 'ball'], ['Give it a treat', 'eat'], ['Cuddle it', 'cuddles']]) { const i = new PopupMenu.PopupMenuItem(n); i.connect('activate', () => this.paused || this.mc.play(c)); b.menu.addMenuItem(i); } b.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem()); const sett = isNew('Settings');
    const bar = (n, k, a, z) => { const i = new PopupMenu.PopupBaseMenuItem({ activate: false }), s = new Slider.Slider((this.aj[k] - a) / (z - a)); i.add_child(new St.Label({ text: n, y_align: Clutter.ActorAlign.CENTER, style: 'min-width:5.5em' })); s.x_expand = true; s.accessible_name = n; s.connect('notify::value', () => this.update({ [k]: a + s.value * (z - a) })); i.add_child(s); sett.menu.addMenuItem(i); }; bar('Size', 'size', 52, 160); bar('Speed', 'speed', .4, 2);
    const si = (n, k) => { const i = new PopupMenu.PopupSwitchMenuItem(n, this.aj[k]); i.connect('toggled', (_, v) => this.update({ [k]: v })); sett.menu.addMenuItem(i); }; si('Grow up with me', 'growUp'); si('Hide the arrow', 'hideArrow'); si('React to what I do', 'actions'); si('Type with me', 'keystrokes'); si('Sleep when the mouse is still', 'rest'); si('Remind me to take breaks', 'breaks'); si('Sounds', 'sound'); si('Game mode: steps aside in full screen', 'gameMode'); si('Meeting mode: quiet while the microphone is in use', 'meeting'); si('See-through while I type', 'fade'); si('Quiet mode: it just follows you', 'quiet'); si('Tell me about new versions', 'updates');
    this.mPau = new PopupMenu.PopupMenuItem(''); this.mPau.connect('activate', () => this.restBreak()); b.menu.addMenuItem(this.mPau); this.mNap = new PopupMenu.PopupMenuItem('Nap for 1 hour'); this.mNap.connect('activate', () => this.nap()); b.menu.addMenuItem(this.mNap); Main.panel.addToStatusArea('pet-cursor', b); this.puts();
  }
  puts() { // marks what's selected
    const M = this.C.PETS[this.aj.pet]; for (const [i, k, id] of this.marks) i.setOrnament(this.aj[k] === id ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE); this.mPets.label.text = `Pet: ${M.name}`;
    const c = this.young, P = this.garments, dot = (i, v) => i.setOrnament(v ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE), pr = c.next; this.mTit.label.text = (this.aj.name || M.name) + `: ${c.stageName.toLowerCase()}, day ${c.days} together`; this.mPro.label.text = pr ? `${pr.days - c.days === 1 ? 'Tomorrow' : 'In ' + (pr.days - c.days) + ' days'} ${pr.trick ? 'it learns' : 'it earns'}: ${pr.n.toLowerCase()}` : 'It has learned every trick and earned all its clothes';
    this.mFrd.label.text = `Company: ${this.aj.friend ? this.C.PETS[this.aj.friend].name.toLowerCase() : 'nobody'}`; const w = this.outfit(), auto = this.aj.clothes === 'seasonal' && this.aj.head === 'seasonal', te = this.C.SEASONS_OF[this.C.seasonal(today())].n, keyId = this.aj.pet + c.days; this.mHd.label.text = `On its head: ${(P[w.head]?.n ?? 'none').toLowerCase()}`; this.mWear.label.text = auto ? `Clothes: seasonal (${te})` : `Clothes: ${w.clothes.split(/[\s,]+/).filter(q => P[q]).map(q => P[q].n.toLowerCase()).join(', ') || 'none'}`;
    if (this.uv !== keyId) { // what hasn't been earned yet looks faded, with the day it arrives
      this.uv = keyId; for (const m of [this.mHd, this.mWear, this.mTru]) m.menu.removeAll(); this.iHd = []; this.iWear = []; const putIn = (m, l, id, n, f, missing) => { const i = new PopupMenu.PopupMenuItem(missing ? `${n} (day ${missing})` : n); if (missing) i.setSensitive(false); i.connect('activate', () => f(id)); m.menu.addMenuItem(i); l?.push([i, id]); };
      putIn(this.mHd, this.iHd, 'seasonal', 'Seasonal', () => this.update({ head: 'seasonal' })); putIn(this.mWear, this.iWear, 'seasonal', 'Seasonal', k => this.wearIt(k)); for (const k of ['none', ...Object.keys(P)]) { const d = P[k], missing = d?.days && !c.clothes.includes(k) ? d.days : 0; if (!d || d.where === 'head') putIn(this.mHd, this.iHd, k, d?.n ?? 'None', q => { const p = this.outfit(); this.update({ head: q, clothes: this.aj.clothes === 'seasonal' ? p.clothes || 'none' : this.aj.clothes }); }); if (!d || d.where !== 'head') putIn(this.mWear, this.iWear, k, d?.n ?? 'None', q => this.wearIt(q), missing); }
      for (const [k, d] of this.C.TRICKS) putIn(this.mTru, null, k, this.C.CLIPS[k].n, q => this.paused || this.mc.play(q), c.tricks.includes(k) ? 0 : d);
    } for (const [i, k] of this.iHd) dot(i, k === 'seasonal' ? this.aj.head === k : this.aj.head !== 'seasonal' && w.head === k); for (const [i, k] of this.iWear) dot(i, k === 'seasonal' ? this.aj.clothes === k : this.aj.clothes !== 'seasonal' && (k === 'none' ? !w.clothes : w.clothes.split(' ').includes(k)));
    if (this.uc !== this.aj.pet) { this.uc = this.aj.pet; this.mCol.menu.removeAll(); this.cols = Object.entries(M.colors).map(([k, c]) => { const i = new PopupMenu.PopupMenuItem(c.n); i.connect('activate', () => this.update({ color: k })); this.mCol.menu.addMenuItem(i); return [i, k]; }); } for (const [i, k] of this.cols) i.setOrnament(k === this.aj.color ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
    this.mCol.label.text = `Color: ${M.colors[this.aj.color].n.toLowerCase()}`; this.mMan.label.text = `Do its quirk: ${this.C.CLIPS[M.quirk].n.toLowerCase()}`; this.mPau.label.text = this.paused ? 'Bring it back (Ctrl+Alt+M)' : 'Send it to rest (Ctrl+Alt+M)'; this.mNap.visible = !this.paused; const v = this.latest(); this.mNew.visible = !!v; this.mNew.label.text = `Get version ${v}…`;
  }

  late(ms) { if (this.id) GLib.source_remove(this.id); this.id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, Math.max(1, Math.round(ms)), () => { this.id = 0; if (!this.paused && this.mc) { let r = 16; try { r = this.frame(); } catch (e) { logError(e, 'Pet Cursor'); r = 500; } this.late(r); } return GLib.SOURCE_REMOVE; }); }
  frame() {
    const t = clockMs(), dt = Math.min(.05, (t - this.clock) / 1000), en = this.mc.feed, E = this.E, [x, y, mods] = global.get_pointer(); this.clock = t; const m = Main.layoutManager.monitors.find(q => x >= q.x && y >= q.y && x < q.x + q.width && y < q.y + q.height) ?? Main.layoutManager.primaryMonitor; if (!m) return 200;
    if (x !== this.ux || y !== this.uy || mods & (Clutter.ModifierType.BUTTON1_MASK | Clutter.ModifierType.BUTTON3_MASK)) this.su?.mouse();
    if (this.mon !== m) { const a = this.mon; this.mon = m; this.env.innerWidth = m.width; this.env.innerHeight = m.height; if (a) en.scroll(a.x - m.x, a.y - m.y); } if (x !== this.ux || y !== this.uy) { if (Math.hypot(x - this.ux, y - this.uy) > 3) this.tTyped = -1e9; this.ux = x; this.uy = y; en.move(x - m.x, y - m.y); }
    const B = [Clutter.ModifierType.BUTTON1_MASK, Clutter.ModifierType.BUTTON2_MASK, Clutter.ModifierType.BUTTON3_MASK], b = B.reduce((s, q, i) => s | (mods & q ? 1 << i : 0), 0); if (b !== this.bot) { const n = b & ~this.bot; if (n) en.pointerDown(n & 1 ? 0 : n & 2 ? 1 : 2); else if (!b) en.pointerUp(); this.bot = b; }
    const dpr = Math.max(1, Math.ceil(this.area.get_resource_scale())); if (dpr !== this.env.devicePixelRatio) { this.env.devicePixelRatio = dpr; this.mc.update({}); }
    const v = this.times.filter(q => q[1] <= t); if (v.length) { this.times = this.times.filter(q => q[1] > t); v.forEach(q => q[2]()); } const f = this.raf; this.raf = []; for (const q of f) q[1](t);
    this.fade += ((t - this.tTyped < 1500 ? .28 : 1) - this.fade) * (1 - Math.exp(-dt * 9)); this.area.opacity = this.frd.opacity = Math.round(this.fade * 255);
    const wears = (area, q) => { const c = q.cape(), w = Math.round(c.canvasEl.width / dpr), h = Math.round(c.canvasEl.height / dpr); if (area.width !== w || area.height !== h) area.set_size(w, h); area.set_position(Math.round(m.x + c.px), Math.round(m.y + c.py)); area.queue_repaint(); area.visible = E.seen && !!c.ve; }; wears(this.area, this.mc); const am = this.mc.friend; if (am) wears(this.frd, am); else this.frd.visible = false; if (t > (this.tRev ?? 0)) { this.tRev = t + 30000; const d = today().getDate(); if (d !== this.tDay) { this.tDay = d; this.logDay(); if (this.young.brandNew) { this.shownAge = this.young.before; this.celebrates(); } } }
    const orb = E.orb; if (orb?.ve) { const bw = Math.round(orb.canvasEl.width / dpr), bh = Math.round(orb.canvasEl.height / dpr); if (this.pel.width !== bw || this.pel.height !== bh) this.pel.set_size(bw, bh); this.pel.set_position(Math.round(m.x + orb.px), Math.round(m.y + orb.py)); this.pel.queue_repaint(); this.pel.visible = E.seen; } else this.pel.visible = false;
    const l = Math.ceil(44 * this.k), s = this.pw[3], me = E.pointerDown ? .7 : 1; if (this.clickDot.width !== l) { this.clickDot.set_size(l, l); this.clickDot.queue_repaint(); } if (Math.abs(me - s) > .01) { this.pw[3] += (me - s) * (1 - Math.exp(-dt * 30)); this.clickDot.queue_repaint(); } this.clickDot.set_position(Math.round(x - l / 2), Math.round(y - l / 2)); this.clickDot.visible = E.seen && this.aj.hideArrow;
    if (t > (this.rises ?? 0)) { this.rises = t + 400; global.stage.set_child_above_sibling(this.pel, null); const inFront = am && am.state.y > E.y; if (am && !inFront) global.stage.set_child_above_sibling(this.frd, null); global.stage.set_child_above_sibling(this.area, null); if (inFront) global.stage.set_child_above_sibling(this.frd, null); global.stage.set_child_above_sibling(this.clickDot, null); }
    const q = ['idle', 'sit', 'lieDown', 'sleep'].includes(E.clip) && t - E.idleSince > 700 && !E.single && !E.orb && !(am && (am.state.single || am.state.a > .12 || E.jg)) && Math.hypot(E.vx, E.vy) < 2 ? (E.clip === 'idle' ? 33 : 50) : 16; return Math.max(1, q - (clockMs() - t));
  }
}
