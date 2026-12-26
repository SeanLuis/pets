// A 2D canvas like the browser's, drawn with Cairo.
import cairo from 'cairo';
const PI = Math.PI, colors = new Map();
function color(s) {
  let c = colors.get(s); if (c) return c; s = String(s); c = [0, 0, 0, 1];
  if (s[0] === '#') { const h = s.slice(1), v = h.length < 6 ? [...h].map(q => parseInt(q + q, 16)) : h.match(/../g).map(q => parseInt(q, 16)); c = [v[0] / 255, v[1] / 255, v[2] / 255, v.length > 3 ? v[3] / 255 : 1]; }
  else if (s.startsWith('rgb')) { const v = s.match(/[\d.]+/g).map(Number); c = [v[0] / 255, v[1] / 255, v[2] / 255, v.length > 3 ? v[3] : 1]; }
  if (colors.size > 4000) colors.clear(); colors.set(s, c); return c;
}
class Gradient {
  constructor(r, p) { this.r = r; this.p = p; this.s = []; }
  addColorStop(o, c) { this.s.push([o, color(c)]); }
}
class Context2D {
  constructor() { this.saveStack = []; this._f = '#000'; this._s = '#000'; this._a = 1; this._lw = 1; this._font = 10; this._weight = 0; this._align = 'left'; this._base = ''; this.m = [1, 0, 0, 1, 0, 0]; this.exists = false; }
  tam(w, h) { this.w = Math.max(1, w); this.h = Math.max(1, h); this.c?.$dispose(); this.sup = new cairo.ImageSurface(cairo.Format.ARGB32, this.w, this.h); this.c = new cairo.Context(this.sup); this.saveStack = []; this.m = [1, 0, 0, 1, 0, 0]; this._a = 1; this._lw = 1; this.exists = false; }
  X(x, y) { const m = this.m; return m[0] * x + m[2] * y + m[4]; }
  Y(x, y) { const m = this.m; return m[1] * x + m[3] * y + m[5]; }
  get k() { const m = this.m; return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])); }
  set fillStyle(v) { this._f = v; } set strokeStyle(v) { this._s = v; } get globalAlpha() { return this._a; } set globalAlpha(v) { this._a = Math.max(0, Math.min(1, v)); } get lineWidth() { return this._lw; } set lineWidth(v) { this._lw = v; }
  set lineCap(v) { this.c.setLineCap(v === 'round' ? cairo.LineCap.ROUND : v === 'square' ? cairo.LineCap.SQUARE : cairo.LineCap.BUTT); } set lineJoin(v) { this.c.setLineJoin(v === 'round' ? cairo.LineJoin.ROUND : v === 'bevel' ? cairo.LineJoin.BEVEL : cairo.LineJoin.MITER); }
  set font(v) { this._font = parseFloat(v.match(/([\d.]+)px/)?.[1] ?? 10); this._weight = parseInt(v) >= 700 || v.includes('bold') ? 1 : 0; } set textAlign(v) { this._align = v; } set textBaseline(v) { this._base = v; }
  save() { this.saveStack.push([this.m.slice(), this._f, this._s, this._a, this._lw, this._font, this._weight, this._align, this._base]); this.c.save(); }
  restore() { const p = this.saveStack.pop(); if (!p) return; [this.m, this._f, this._s, this._a, this._lw, this._font, this._weight, this._align, this._base] = p; this.c.restore(); }
  setTransform(a, b, c, d, e, f) { this.m = [a, b, c, d, e, f]; } getTransform() { const [a, b, c, d, e, f] = this.m; return { a, b, c, d, e, f }; }
  translate(x, y) { const m = this.m; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; } scale(x, y) { const m = this.m; m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; }
  rotate(g) { const c = Math.cos(g), s = Math.sin(g), [a, b, p, q] = this.m; this.m[0] = a * c + p * s; this.m[1] = b * c + q * s; this.m[2] = p * c - a * s; this.m[3] = q * c - b * s; }
  beginPath() { this.c.newPath(); this.exists = false; }
  moveTo(x, y) { this.c.moveTo(this.X(x, y), this.Y(x, y)); this.exists = true; } lineTo(x, y) { this.c.lineTo(this.X(x, y), this.Y(x, y)); this.exists = true; }
  bezierCurveTo(a, b, c, d, x, y) { this.c.curveTo(this.X(a, b), this.Y(a, b), this.X(c, d), this.Y(c, d), this.X(x, y), this.Y(x, y)); this.exists = true; }
  quadraticCurveTo(a, b, x, y) { const X1 = this.X(a, b), Y1 = this.Y(a, b), X2 = this.X(x, y), Y2 = this.Y(x, y); if (!this.exists) { this.c.moveTo(X1, Y1); this.exists = true; } const [X0, Y0] = this.c.getCurrentPoint(); this.c.curveTo(X0 + (X1 - X0) * 2 / 3, Y0 + (Y1 - Y0) * 2 / 3, X2 + (X1 - X2) * 2 / 3, Y2 + (Y1 - Y2) * 2 / 3, X2, Y2); }
  closePath() { if (this.exists) this.c.closePath(); }
  arc(x, y, r, a, b, al) { this.ellipse(x, y, r, r, 0, a, b, al); }
  ellipse(x, y, rx, ry, g, a0, a1, al = false) {
    let d = a1 - a0; if (!al) { if (d >= 2 * PI) d = 2 * PI; else { d %= 2 * PI; if (d < 0) d += 2 * PI; } } else if (d <= -2 * PI) d = -2 * PI; else { d %= 2 * PI; if (d > 0) d -= 2 * PI; }
    const cg = Math.cos(g), sg = Math.sin(g), k = Math.max(1, Math.ceil(Math.abs(d) / (PI / 2) - 1e-6)), h = d / k, t = 4 / 3 * Math.tan(h / 4), px = (u, v) => x + u * rx * cg - v * ry * sg, py = (u, v) => y + u * rx * sg + v * ry * cg; let c = Math.cos(a0), s = Math.sin(a0);
    this[this.exists ? 'lineTo' : 'moveTo'](px(c, s), py(c, s)); for (let i = 1; i <= k; i++) { const b = a0 + h * i, c2 = Math.cos(b), s2 = Math.sin(b); this.bezierCurveTo(px(c - t * s, s + t * c), py(c - t * s, s + t * c), px(c2 + t * s2, s2 - t * c2), py(c2 + t * s2, s2 - t * c2), px(c2, s2), py(c2, s2)); c = c2; s = s2; }
  }
  rect(x, y, w, h) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); }
  roundRect(x, y, w, h, r) { r = Math.min(Array.isArray(r) ? r[0] : r, w / 2, h / 2); this.moveTo(x + r, y); this.arc(x + w - r, y + r, r, -PI / 2, 0); this.arc(x + w - r, y + h - r, r, 0, PI / 2); this.arc(x + r, y + h - r, r, PI / 2, PI); this.arc(x + r, y + r, r, PI, PI * 1.5); this.closePath(); }
  arcTo(x1, y1, x2, y2, r) {
    if (!this.exists) return; const [a, b, c, d, e, f] = this.m, q = a * d - b * c, [PX, PY] = this.c.getCurrentPoint(), px = (d * (PX - e) - c * (PY - f)) / q, py = (a * (PY - f) - b * (PX - e)) / q; let ax = px - x1, ay = py - y1, bx = x2 - x1, by = y2 - y1; const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by); if (la < 1e-6 || lb < 1e-6) { this.lineTo(x1, y1); return; }
    ax /= la; ay /= la; bx /= lb; by /= lb; const cr = ax * by - ay * bx; if (Math.abs(cr) < 1e-6) { this.lineTo(x1, y1); return; } const t = r / Math.tan(Math.acos(Math.max(-1, Math.min(1, ax * bx + ay * by))) / 2), s = cr > 0 ? 1 : -1, ox = x1 + ax * t - ay * r * s, oy = y1 + ay * t + ax * r * s; this.arc(ox, oy, r, Math.atan2(y1 + ay * t - oy, x1 + ax * t - ox), Math.atan2(y1 + by * t - oy, x1 + bx * t - ox), cr > 0);
  }
  ink(q) { // gets the paint ready; returns false if there is nothing to paint
    const c = this.c, a = this._a; if (a <= 0) return false; if (!(q instanceof Gradient)) { const v = color(q); if (v[3] <= 0) return false; c.setSourceRGBA(v[0], v[1], v[2], v[3] * a); return true; }
    const p = q.p; let g; if (q.r) { const m = this.m, sx = Math.hypot(m[0], m[1]) || 1e-6, sy = (m[0] * m[3] - m[1] * m[2]) / sx; c.save(); c.translate(m[4], m[5]); c.rotate(Math.atan2(m[1], m[0])); c.scale(sx, sy); g = new cairo.RadialGradient(...p); } else g = new cairo.LinearGradient(this.X(p[0], p[1]), this.Y(p[0], p[1]), this.X(p[2], p[3]), this.Y(p[2], p[3]));
    for (const [o, v] of q.s) g.addColorStopRGBA(o, v[0], v[1], v[2], v[3] * a); c.setSource(g); return q.r ? 2 : true;
  }
  fill(par) { if (!this.exists) return; const t = this.ink(this._f); if (!t) return; if (par === 'evenodd') this.c.setFillRule(cairo.FillRule.EVEN_ODD); this.c.fillPreserve(); if (par === 'evenodd') this.c.setFillRule(cairo.FillRule.WINDING); if (t === 2) this.c.restore(); }
  stroke() { if (!this.exists || !this.ink(this._s)) return; this.c.setLineWidth(this._lw * this.k); this.c.strokePreserve(); }
  clip() { this.c.clipPreserve(); }
  clearRect(x, y, w, h) { const c = this.c; c.save(); c.newPath(); c.setOperator(cairo.Operator.CLEAR); c.rectangle(this.X(x, y), this.Y(x, y), w * this.m[0], h * this.m[3]); c.fill(); c.restore(); this.exists = false; }
  fillRect(x, y, w, h) { this.beginPath(); this.rect(x, y, w, h); this.fill(); this.beginPath(); }
  drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh) { const c = this.c, q = im._x; if (dx === undefined) { dx = sx; dy = sy; sx = sy = 0; sw = dw = q.w; sh = dh = q.h; } q.sup.flush(); c.save(); c.newPath(); const X = this.X(dx, dy), Y = this.Y(dx, dy); c.rectangle(X, Y, dw * this.m[0], dh * this.m[3]); c.clip(); c.setSourceSurface(q.sup, X - sx, Y - sy); c.paintWithAlpha(this._a); c.restore(); this.exists = false; }
  glyph(k) { this.c.selectFontFace('sans-serif', cairo.FontSlant.NORMAL, this._weight ? cairo.FontWeight.BOLD : cairo.FontWeight.NORMAL); this.c.setFontSize(this._font * k); }
  measureText(t) { this.glyph(1); return { width: this.c.textExtents(t).xAdvance }; }
  fillText(t, x, y) { const c = this.c, k = this.k; this.glyph(k); const w = c.textExtents(t).xAdvance, v = color(this._f); c.save(); c.newPath(); c.moveTo(this.X(x, y) - (this._align === 'center' ? w / 2 : 0), this.Y(x, y) + (this._base === 'middle' ? this._font * k * .35 : 0)); c.setSourceRGBA(v[0], v[1], v[2], v[3] * this._a); c.showText(t); c.restore(); c.newPath(); this.exists = false; }
  createLinearGradient(...p) { return new Gradient(0, p); } createRadialGradient(...p) { return new Gradient(1, p); }
}
export class Element {
  constructor(t) { this.tagName = t.toUpperCase(); this.style = {}; this.dataset = {}; this.classList = { add() { }, remove() { }, toggle() { } }; }
  append() { } remove() { } setAttribute() { } addEventListener() { } removeEventListener() { } closest() { return null; } matches() { return false; } animate() { return {}; } dispatchEvent() { }
}
export class Canvas extends Element {
  constructor() { super('canvas'); this._w = 300; this._h = 150; this._x = new Context2D(); this._x.canvas = this; this._x.tam(300, 150); }
  get width() { return this._w; } set width(v) { v |= 0; if (v !== this._w) { this._w = v; this._x.tam(v, this._h); } } get height() { return this._h; } set height(v) { v |= 0; if (v !== this._h) { this._h = v; this._x.tam(this._w, v); } }
  getContext() { return this._x; }
}
