// What happens on the desktop. None of this reads content: not what is typed, not what is copied, not what files contain.
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as Volume from 'resource:///org/gnome/shell/ui/status/volume.js';

const goesDown = s => s.toLowerCase(), TEMP = ['.tmp', '.temp', '.part', '.partial', '.crdownload', '.download', '.opdownload', '.swp', '.lock', '.ini', '.db', '.db-journal', '.db-wal', '.db-shm', '.log'];
// "captura": macOS names screenshots that way in Spanish
const temp = n => !n || '.~$#'.includes(n[0]) || goesDown(n).startsWith('unconfirmed ') || TEMP.some(t => goesDown(n).endsWith(t)), screenshot = n => /^(captura|screenshot|screen shot|screen_shot)/i.test(n);
const reads = f => { try { return new TextDecoder().decode(GLib.file_get_contents(f)[1]).trim(); } catch { return null; } };
const list = d => { const o = []; try { const dir = GLib.Dir.open(d, 0); let n; while ((n = dir.read_name()) !== null) o.push(n); dir.close(); } catch { } return o; };

export class Events {
  /* notifies(q) for one-off things; keypress(n), erases(n), typed(caret); music(on); mic(on); volume() */
  constructor(av) {
    this.av = av; this.cx = []; this.mon = []; this.ts = new Map(); const T = Meta.WindowType, link = (o, s, f) => this.cx.push([o, o.connect(s, f)]);
    this.curX = null; this.tMouse = this.tClosing = -1e9; const clockMs = () => GLib.get_monotonic_time() / 1000;
    // GNOME doesn't let an extension see the keyboard, and that's fine. The text field does report that its cursor moved:
    // to the right, someone is typing; to the left, erasing. What was typed stays unknown.
    const im = Main.inputMethod; if (im) link(im, 'cursor-location-changed', (_, r) => { const x = r.get_x(), y = r.get_y(), a = this.curX; this.curX = [x, y]; if (!a || Math.abs(a[1] - y) > 2 || x === a[0] || Math.abs(x - a[0]) > 60 || clockMs() - this.tMouse < 120) return; av.typed(r); if (x > a[0]) av.keypress(1); else av.erases(1); });
    link(global.display.get_selection(), 'owner-changed', (_, kind, src) => { if (kind === Meta.SelectionType.SELECTION_CLIPBOARD && src && clockMs() - this.tClosing > 600) av.notifies('copy'); });
    link(global.display, 'window-created', (_, w) => { if (w.get_window_type() !== T.NORMAL || w.is_skip_taskbar()) return; av.notifies('open'); const id = w.connect('unmanaged', () => { w.disconnect(id); this.ts.delete(w); this.tClosing = clockMs(); if (this.av) av.notifies('close'); }); this.ts.set(w, id); });
    if (Main.screenshotUI) link(Main.screenshotUI, 'screenshot-taken', () => av.notifies('screenshot'));
    this.vm = Gio.VolumeMonitor.get(); link(this.vm, 'mount-added', () => av.notifies('usb'));
    try { const c = this.mix = Volume.getMixerControl(), put = () => { this.releaseSink(); const s = this.sal = c.get_default_sink(); if (s) { this.vol = s.volume; this.salIds = [s.connect('notify::volume', () => { if (s.volume !== this.vol) { this.vol = s.volume; av.volume(); } }), s.connect('notify::is-muted', () => { if (s.is_muted) av.notifies('silence'); })]; } }; link(c, 'default-sink-changed', put); put(); } catch (e) { logError(e, 'Pet Cursor'); }
    this.folders(); this.pollTick(); this.id = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 1500, () => { this.pollTick(); return GLib.SOURCE_CONTINUE; });
  }
  releaseSink() { if (this.sal) this.salIds.forEach(i => this.sal.disconnect(i)); this.sal = null; }
  peek(route, f) { try { const m = Gio.File.new_for_path(route).monitor_directory(Gio.FileMonitorFlags.WATCH_MOVES, null); m.connect('changed', (_, a, b, e) => f(e, a, b)); this.mon.push(m); } catch { } }
  folders() {
    const E = Gio.FileMonitorEvent, U = GLib.UserDirectory, home = GLib.get_home_dir(), av = this.av, gained = new Map(), info = (f, g) => f.query_info_async('standard::type,standard::size', Gio.FileQueryInfoFlags.NONE, GLib.PRIORITY_DEFAULT, null, (o, r) => { try { const i = o.query_info_finish(r); g(i.get_file_type() === Gio.FileType.DIRECTORY, i.get_size()); } catch { } });
    const arrived = (f, goesDown_) => { const n = f.get_basename(); if (temp(n)) return; if (screenshot(n)) return av.notifies('screenshot'); info(f, (car, tam) => { if (!this.av) return; if (car) av.notifies('folder'); else if (!goesDown_) av.notifies('create'); else if (tam > 0) av.notifies('download'); }); };
    for (const [d, b] of [[U.DIRECTORY_DESKTOP, false], [U.DIRECTORY_DOCUMENTS, false], [U.DIRECTORY_DOWNLOAD, true]]) { const r = GLib.get_user_special_dir(d); if (!r || r.replace(/\/+$/, '') === home) continue; this.peek(r, (e, a, o) => { if (e === E.MOVED_IN) arrived(a, b); else if (e === E.RENAMED) { if (b && o && temp(a.get_basename())) arrived(o, b); } else if (e === E.CREATED) { if (b) gained.set(a.get_path(), 1); else arrived(a, b); } else if (e === E.CHANGES_DONE_HINT && gained.delete(a.get_path())) arrived(a, b); else if (e === E.DELETED && !temp(a.get_basename())) av.notifies('delete'); }); }
    const p = this.pap = GLib.build_filenamev([GLib.get_user_data_dir(), 'Trash', 'files']); GLib.mkdir_with_parents(p, 0o700); this.peek(p, e => { if (e === E.MOVED_IN || e === E.CREATED) av.notifies('delete'); else if (e === E.DELETED && !this.tv) this.tv = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 500, () => { this.tv = 0; if (!list(p).length) av.notifies('emptyTrash'); return GLib.SOURCE_REMOVE; }); });
  }
  pollTick() { // power, battery and music
    const P = '/sys/class/power_supply', av = this.av; let c = null, by = null, discharging = false, car = false;
    for (const n of list(P)) { const t = reads(`${P}/${n}/type`); if (t === 'Mains' || t === 'USB') { const o = reads(`${P}/${n}/online`); if (o !== null) c = c || o === '1'; } else if (t === 'Battery' && reads(`${P}/${n}/scope`) !== 'Device') { by = parseInt(reads(`${P}/${n}/capacity`)); const s = reads(`${P}/${n}/status`); discharging = s === 'Discharging'; car = s === 'Charging' || s === 'Full'; } }
    if (by !== null) { c ??= car; if (c && this.onPower === false) av.notifies('power'); this.onPower = !!c; if (discharging && by <= 20 && !this.few) { this.few = true; av.notifies('battery'); } else if (by > 25 || car) this.few = false; if (by >= 99 && c && this.full === false) { this.full = true; av.notifies('done'); } else if (by < 95) this.full = false; }
    const A = '/proc/asound', sounds = k => list(A).some(d => /^card\d/.test(d) && list(`${A}/${d}`).some(g => g.startsWith('pcm') && g.endsWith(k) && reads(`${A}/${d}/${g}/sub0/status`)?.startsWith('state: RUNNING'))), m = sounds('p') && !sounds('c'); this.seg = m ? (this.seg || 0) + 1 : 0; const exists = this.seg >= 5 || !!(this.touches && m); if (exists !== !!this.touches) { this.touches = exists; av.music(exists); }
    // who is using the microphone, the same way GNOME decides whether to show its own icon; sound settings only draw the level
    let rec; try { rec = this.mix.get_source_outputs().some(o => !['org.gnome.VolumeControl', 'org.PulseAudio.pavucontrol'].includes(o.get_application_id())); } catch { rec = sounds('c'); }
    this.nMic = rec ? Math.min(2, (this.nMic || 0) + 1) : Math.max(0, (this.nMic || 0) - 1); const mic = this.nMic === 2 || !!(this.rec && this.nMic); if (mic !== !!this.rec) { this.rec = mic; av.mic(mic); } // twice in a row, so a blip doesn't count
  }
  mouse() { this.tMouse = GLib.get_monotonic_time() / 1000; }
  closes() { for (const [o, i] of this.cx) o.disconnect(i); for (const [w, i] of this.ts) w.disconnect(i); this.mon.forEach(m => m.cancel()); this.releaseSink(); if (this.id) GLib.source_remove(this.id); if (this.tv) GLib.source_remove(this.tv); this.cx = this.mon = []; this.ts.clear(); this.av = this.vm = this.mix = null; }
}
