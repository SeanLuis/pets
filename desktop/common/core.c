/* Pet Cursor — core: QuickJS + a 2D canvas on top of plutovg. */
#include "core.h"
#include "quickjs.h"
#include "plutovg.h"
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <stdio.h>
#ifdef _WIN32
#include <windows.h>
#else
#include <unistd.h>
#endif

extern const unsigned char engine_data[], bridge_data[], font600_data[], font800_data[];
extern const unsigned int engine_len, bridge_len, font600_len, font800_len;

#define PI 3.14159265358979323846
static JSRuntime *rt; static JSContext *cx; static JSValue app;
static JSClassID class_canvas, class_grad;
static plutovg_font_face_t *typeface[2];

/* ───────── gradients ───────── */
typedef struct { int ref, radial, n; float p[6]; plutovg_gradient_stop_t s[16]; } Grad;
static Grad *grad_ref(Grad *g) { if (g) g->ref++; return g; }
static void grad_unref(Grad *g) { if (g && --g->ref == 0) free(g); }
static void grad_free(JSRuntime *r, JSValue v) { (void)r; grad_unref(JS_GetOpaque(v, class_grad)); }
static JSClassDef def_grad = { "Gradient", .finalizer = grad_free };

/* ───────── canvas ───────── */
typedef struct { plutovg_color_t c; Grad *g; } Paint;
typedef struct { plutovg_matrix_t m; Paint f, s; float alfa, lw, glyph; int cap, joint, thick, alin, base; } State;
typedef struct { plutovg_surface_t *sup; plutovg_canvas_t *c; plutovg_path_t *p; int w, h, n, exists, closedPath; float ix, iy; State e, saveStack[48]; } Canvas;

static void state_new(State *e) {
  memset(e, 0, sizeof *e); plutovg_matrix_init_identity(&e->m); plutovg_color_init_rgb(&e->f.c, 0, 0, 0); e->s.c = e->f.c;
  e->alfa = 1; e->lw = 1; e->glyph = 10; e->joint = PLUTOVG_LINE_JOIN_MITER; e->cap = PLUTOVG_LINE_CAP_BUTT;
}
static void state_free(State *e) { grad_unref(e->f.g); grad_unref(e->s.g); }
static void canvas_resize(Canvas *l, int w, int h) {
  if (w < 1) w = 1; if (h < 1) h = 1; if (w > 8192) w = 8192; if (h > 8192) h = 8192;
  while (l->n) state_free(&l->saveStack[--l->n]); state_free(&l->e); state_new(&l->e);
  if (l->c) plutovg_canvas_destroy(l->c); if (l->sup) plutovg_surface_destroy(l->sup);
  l->sup = plutovg_surface_create(w, h); l->c = plutovg_canvas_create(l->sup); l->w = w; l->h = h; l->exists = 0; if (l->p) plutovg_path_reset(l->p);
}
static void canvas_free(JSRuntime *r, JSValue v) {
  (void)r; Canvas *l = JS_GetOpaque(v, class_canvas); if (!l) return; while (l->n) state_free(&l->saveStack[--l->n]); state_free(&l->e);
  if (l->p) plutovg_path_destroy(l->p); if (l->c) plutovg_canvas_destroy(l->c); if (l->sup) plutovg_surface_destroy(l->sup); free(l);
}
static JSClassDef def_canvas = { "Canvas", .finalizer = canvas_free };

#define YO Canvas *l = JS_GetOpaque2(cx, yo, class_canvas); if (!l) return JS_EXCEPTION; (void)n; (void)a
#define FN(name) static JSValue name(JSContext *cx, JSValueConst yo, int n, JSValueConst *a)
static float num(JSContext *cx, int n, JSValueConst *a, int i) { double d = 0; if (i < n) JS_ToFloat64(cx, &d, a[i]); return isfinite(d) ? (float)d : 0; }
#define N(i) num(cx, n, a, i)
static void pt(Canvas *l, float x, float y, float *X, float *Y) { plutovg_matrix_map(&l->e.m, x, y, X, Y); }
static void opens(Canvas *l, float X, float Y) { /* makes sure there is a current point */
  if (!l->exists) { plutovg_path_move_to(l->p, X, Y); l->ix = X; l->iy = Y; l->exists = 1; } else if (l->closedPath) plutovg_path_move_to(l->p, l->ix, l->iy);
  l->closedPath = 0;
}
static void moves(Canvas *l, float X, float Y) { plutovg_path_move_to(l->p, X, Y); l->ix = X; l->iy = Y; l->exists = 1; l->closedPath = 0; }
static void line(Canvas *l, float X, float Y) { if (!l->exists) { moves(l, X, Y); return; } opens(l, X, Y); plutovg_path_line_to(l->p, X, Y); }

FN(j_begin) { YO; plutovg_path_reset(l->p); l->exists = 0; l->closedPath = 0; return JS_UNDEFINED; }
FN(j_move) { YO; float X, Y; pt(l, N(0), N(1), &X, &Y); moves(l, X, Y); return JS_UNDEFINED; }
FN(j_line) { YO; float X, Y; pt(l, N(0), N(1), &X, &Y); line(l, X, Y); return JS_UNDEFINED; }
FN(j_quad) { YO; float a1, b1, a2, b2; pt(l, N(0), N(1), &a1, &b1); pt(l, N(2), N(3), &a2, &b2); opens(l, a1, b1); plutovg_path_quad_to(l->p, a1, b1, a2, b2); return JS_UNDEFINED; }
FN(j_cub) { YO; float q[6]; for (int i = 0; i < 3; i++) pt(l, N(i * 2), N(i * 2 + 1), q + i * 2, q + i * 2 + 1); opens(l, q[0], q[1]); plutovg_path_cubic_to(l->p, q[0], q[1], q[2], q[3], q[4], q[5]); return JS_UNDEFINED; }
FN(j_close) { YO; if (l->exists && !l->closedPath) { plutovg_path_close(l->p); l->closedPath = 1; } return JS_UNDEFINED; }
static void arch(Canvas *l, double x, double y, double rx, double ry, double g, double a0, double a1, int al) {
  double d = a1 - a0; if (!al) { if (d >= 2 * PI) d = 2 * PI; else { d = fmod(d, 2 * PI); if (d < 0) d += 2 * PI; } } else { if (d <= -2 * PI) d = -2 * PI; else { d = fmod(d, 2 * PI); if (d > 0) d -= 2 * PI; } }
  double cg = cos(g), sg = sin(g); int k = (int)ceil(fabs(d) / (PI / 2) - 1e-6); if (k < 1) k = 1; double h = d / k, t = 4.0 / 3 * tan(h / 4), c = cos(a0), s = sin(a0); float X, Y;
#define P(u, v) pt(l, (float)(x + (u) * rx * cg - (v) * ry * sg), (float)(y + (u) * rx * sg + (v) * ry * cg), &X, &Y)
  P(c, s); line(l, X, Y);
  for (int i = 0; i < k; i++) { double b = a0 + h * (i + 1), c2 = cos(b), s2 = sin(b); float q[6]; P(c - t * s, s + t * c); q[0] = X; q[1] = Y; P(c2 + t * s2, s2 - t * c2); q[2] = X; q[3] = Y; P(c2, s2); q[4] = X; q[5] = Y; plutovg_path_cubic_to(l->p, q[0], q[1], q[2], q[3], q[4], q[5]); c = c2; s = s2; }
}
FN(j_arc) { YO; float r = N(2); arch(l, N(0), N(1), r, r, 0, N(3), N(4), n > 5 && JS_ToBool(cx, a[5])); return JS_UNDEFINED; }
FN(j_ell) { YO; arch(l, N(0), N(1), N(2), N(3), N(4), N(5), N(6), n > 7 && JS_ToBool(cx, a[7])); return JS_UNDEFINED; }
static void rectangle(Canvas *l, float x, float y, float w, float h) { float X, Y; pt(l, x, y, &X, &Y); moves(l, X, Y); pt(l, x + w, y, &X, &Y); line(l, X, Y); pt(l, x + w, y + h, &X, &Y); line(l, X, Y); pt(l, x, y + h, &X, &Y); line(l, X, Y); plutovg_path_close(l->p); l->closedPath = 1; }
FN(j_rect) { YO; rectangle(l, N(0), N(1), N(2), N(3)); return JS_UNDEFINED; }
static void roundedR(Canvas *l, double x, double y, double w, double h, double r) {
  if (r > w / 2) r = w / 2; if (r > h / 2) r = h / 2; float X, Y; pt(l, (float)(x + r), (float)y, &X, &Y); moves(l, X, Y);
  arch(l, x + w - r, y + r, r, r, 0, -PI / 2, 0, 0); arch(l, x + w - r, y + h - r, r, r, 0, 0, PI / 2, 0); arch(l, x + r, y + h - r, r, r, 0, PI / 2, PI, 0); arch(l, x + r, y + r, r, r, 0, PI, PI * 1.5, 0); plutovg_path_close(l->p); l->closedPath = 1;
}
FN(j_round) { YO; float r; if (n > 4 && JS_IsArray(a[4])) { JSValue v = JS_GetPropertyUint32(cx, a[4], 0); double d = 0; JS_ToFloat64(cx, &d, v); JS_FreeValue(cx, v); r = (float)d; } else r = N(4); roundedR(l, N(0), N(1), N(2), N(3), r); return JS_UNDEFINED; }
FN(j_arcto) { /* rounded corner between the current point, (x1,y1) and (x2,y2) */
  YO; float cxp, cyp; double x1 = N(0), y1 = N(1), x2 = N(2), y2 = N(3), r = N(4); plutovg_matrix_t inv; if (!l->exists || !plutovg_matrix_invert(&l->e.m, &inv)) return JS_UNDEFINED;
  plutovg_path_get_current_point(l->p, &cxp, &cyp); plutovg_matrix_map(&inv, cxp, cyp, &cxp, &cyp);
  double ax = cxp - x1, ay = cyp - y1, bx = x2 - x1, by = y2 - y1, la = hypot(ax, ay), lb = hypot(bx, by); float X, Y; if (la < 1e-6 || lb < 1e-6 || r <= 0) { pt(l, (float)x1, (float)y1, &X, &Y); line(l, X, Y); return JS_UNDEFINED; }
  ax /= la; ay /= la; bx /= lb; by /= lb; double co = ax * bx + ay * by, cr = ax * by - ay * bx; if (fabs(cr) < 1e-6) { pt(l, (float)x1, (float)y1, &X, &Y); line(l, X, Y); return JS_UNDEFINED; }
  double t = r / tan(acos(co < -1 ? -1 : co > 1 ? 1 : co) / 2), p1x = x1 + ax * t, p1y = y1 + ay * t, p2x = x1 + bx * t, p2y = y1 + by * t, s = cr > 0 ? 1 : -1, ox = p1x - ay * r * s, oy = p1y + ax * r * s;
  arch(l, ox, oy, r, r, 0, atan2(p1y - oy, p1x - ox), atan2(p2y - oy, p2x - ox), cr > 0); return JS_UNDEFINED;
}

static void paintOn(Canvas *l, Paint *t) {
  plutovg_canvas_set_opacity(l->c, l->e.alfa);
  if (!t->g) { plutovg_canvas_set_color(l->c, &t->c); return; }
  Grad *g = t->g; if (g->radial) plutovg_canvas_set_radial_gradient(l->c, g->p[3], g->p[4], g->p[5], g->p[0], g->p[1], g->p[2], PLUTOVG_SPREAD_METHOD_PAD, g->s, g->n, &l->e.m); else plutovg_canvas_set_linear_gradient(l->c, g->p[0], g->p[1], g->p[2], g->p[3], PLUTOVG_SPREAD_METHOD_PAD, g->s, g->n, &l->e.m);
}
static void full(Canvas *l, const plutovg_path_t *p, int par) { if (l->e.alfa <= 0) return; paintOn(l, &l->e.f); plutovg_canvas_set_fill_rule(l->c, par ? PLUTOVG_FILL_RULE_EVEN_ODD : PLUTOVG_FILL_RULE_NON_ZERO); plutovg_canvas_fill_path(l->c, p); }
static int es_par(JSContext *cx, int n, JSValueConst *a) { if (n < 1 || !JS_IsString(a[0])) return 0; const char *s = JS_ToCString(cx, a[0]); int r = s && !strcmp(s, "evenodd"); JS_FreeCString(cx, s); return r; }
FN(j_fill) { YO; if (l->exists) full(l, l->p, es_par(cx, n, a)); return JS_UNDEFINED; }
FN(j_stroke) {
  YO; if (!l->exists || l->e.alfa <= 0) return JS_UNDEFINED; paintOn(l, &l->e.s); float k = sqrtf(fabsf(l->e.m.a * l->e.m.d - l->e.m.b * l->e.m.c));
  plutovg_canvas_set_line_width(l->c, l->e.lw * k); plutovg_canvas_set_line_cap(l->c, l->e.cap); plutovg_canvas_set_line_join(l->c, l->e.joint); plutovg_canvas_stroke_path(l->c, l->p); return JS_UNDEFINED;
}
FN(j_clip) { YO; plutovg_canvas_set_fill_rule(l->c, es_par(cx, n, a) ? PLUTOVG_FILL_RULE_EVEN_ODD : PLUTOVG_FILL_RULE_NON_ZERO); plutovg_canvas_clip_path(l->c, l->p); return JS_UNDEFINED; }
FN(j_save) { YO; if (l->n < 48) { l->saveStack[l->n++] = l->e; grad_ref(l->e.f.g); grad_ref(l->e.s.g); plutovg_canvas_save(l->c); } return JS_UNDEFINED; }
FN(j_restore) { YO; if (l->n) { state_free(&l->e); l->e = l->saveStack[--l->n]; plutovg_canvas_restore(l->c); } return JS_UNDEFINED; }
FN(j_trans) { YO; plutovg_matrix_translate(&l->e.m, N(0), N(1)); return JS_UNDEFINED; }
FN(j_scale) { YO; plutovg_matrix_scale(&l->e.m, N(0), N(1)); return JS_UNDEFINED; }
FN(j_rot) { YO; plutovg_matrix_rotate(&l->e.m, N(0)); return JS_UNDEFINED; }
FN(j_setm) { YO; plutovg_matrix_init(&l->e.m, N(0), N(1), N(2), N(3), N(4), N(5)); return JS_UNDEFINED; }
FN(j_getm) { YO; JSValue o = JS_NewObject(cx); const char *k[] = { "a", "b", "c", "d", "e", "f" }; float v[] = { l->e.m.a, l->e.m.b, l->e.m.c, l->e.m.d, l->e.m.e, l->e.m.f }; for (int i = 0; i < 6; i++) JS_SetPropertyStr(cx, o, k[i], JS_NewFloat64(cx, v[i])); return o; }
FN(j_clear) {
  YO; float x0, y0, x1, y1; pt(l, N(0), N(1), &x0, &y0); pt(l, N(0) + N(2), N(1) + N(3), &x1, &y1); int a0 = (int)floorf(fminf(x0, x1) + .01f), b0 = (int)floorf(fminf(y0, y1) + .01f), a1 = (int)ceilf(fmaxf(x0, x1) - .01f), b1 = (int)ceilf(fmaxf(y0, y1) - .01f);
  if (a0 < 0) a0 = 0; if (b0 < 0) b0 = 0; if (a1 > l->w) a1 = l->w; if (b1 > l->h) b1 = l->h; uint8_t *d = plutovg_surface_get_data(l->sup); int st = plutovg_surface_get_stride(l->sup); if (a1 > a0) for (int y = b0; y < b1; y++) memset(d + y * st + a0 * 4, 0, (size_t)(a1 - a0) * 4); return JS_UNDEFINED;
}
FN(j_frect) {
  YO; plutovg_path_t *g = l->p; int h = l->exists, c = l->closedPath; float ix = l->ix, iy = l->iy; l->p = plutovg_path_create(); rectangle(l, N(0), N(1), N(2), N(3)); full(l, l->p, 0); plutovg_path_destroy(l->p); l->p = g; l->exists = h; l->closedPath = c; l->ix = ix; l->iy = iy; return JS_UNDEFINED;
}
FN(j_image) { /* drawImage(ctx, sx, sy, sw, sh, dx, dy, dw, dh) or (ctx, dx, dy) */
  YO; JSValue o = JS_GetPropertyStr(cx, a[0], "_x"); Canvas *q = JS_GetOpaque(o, class_canvas); JS_FreeValue(cx, o); if (!q) return JS_UNDEFINED; float sx = 0, sy = 0, sw = (float)q->w, sh = (float)q->h, dx, dy, dw = sw, dh = sh; if (n >= 9) { sx = N(1); sy = N(2); sw = N(3); sh = N(4); dx = N(5); dy = N(6); dw = N(7); dh = N(8); } else { dx = N(1); dy = N(2); if (n >= 5) { dw = N(3); dh = N(4); } }
  if (sw <= 0 || sh <= 0 || l->e.alfa <= 0) return JS_UNDEFINED; plutovg_matrix_t m = l->e.m; plutovg_matrix_translate(&m, dx, dy); plutovg_matrix_scale(&m, dw / sw, dh / sh); plutovg_matrix_translate(&m, -sx, -sy);
  if (fabsf(m.a - 1) < 1e-4f && fabsf(m.d - 1) < 1e-4f && fabsf(m.b) < 1e-5f && fabsf(m.c) < 1e-5f) { m.e = roundf(m.e); m.f = roundf(m.f); }
  plutovg_canvas_set_opacity(l->c, l->e.alfa); plutovg_canvas_set_texture(l->c, q->sup, PLUTOVG_TEXTURE_TYPE_PLAIN, 1, &m); plutovg_path_t *g = l->p; int h = l->exists, c = l->closedPath; l->p = plutovg_path_create(); rectangle(l, dx, dy, dw, dh); plutovg_canvas_set_fill_rule(l->c, PLUTOVG_FILL_RULE_NON_ZERO); plutovg_canvas_fill_path(l->c, l->p); plutovg_path_destroy(l->p); l->p = g; l->exists = h; l->closedPath = c; return JS_UNDEFINED;
}
static float text_width(Canvas *l, const char *s) { return plutovg_font_face_text_extents(typeface[l->e.thick], l->e.glyph, s, -1, PLUTOVG_TEXT_ENCODING_UTF8, NULL); }
FN(j_ftext) {
  YO; const char *s = JS_ToCString(cx, a[0]); if (!s) return JS_EXCEPTION; float x = N(1), y = N(2), asc, des, lg; plutovg_rect_t r; plutovg_font_face_t *f = typeface[l->e.thick];
  if (l->e.alin) x -= text_width(l, s) * (l->e.alin == 1 ? .5f : 1); plutovg_font_face_get_metrics(f, l->e.glyph, &asc, &des, &lg, &r); if (l->e.base == 1) y += l->e.glyph * .32f;
  plutovg_path_t *p = plutovg_path_create(); plutovg_text_iterator_t it; plutovg_text_iterator_init(&it, s, -1, PLUTOVG_TEXT_ENCODING_UTF8); while (plutovg_text_iterator_has_next(&it)) { plutovg_codepoint_t c = plutovg_text_iterator_next(&it); x += plutovg_font_face_get_glyph_path(f, l->e.glyph, x, y, c, p); }
  plutovg_path_transform(p, &l->e.m); full(l, p, 0); plutovg_path_destroy(p); JS_FreeCString(cx, s); return JS_UNDEFINED;
}
FN(j_mtext) { YO; const char *s = JS_ToCString(cx, a[0]); JSValue o = JS_NewObject(cx); JS_SetPropertyStr(cx, o, "width", JS_NewFloat64(cx, s ? text_width(l, s) : 0)); JS_FreeCString(cx, s); return o; }
FN(j_tam) { YO; canvas_resize(l, (int)N(0), (int)N(1)); return JS_UNDEFINED; }

/* styles */
static int hexOf(int c) { return c >= '0' && c <= '9' ? c - '0' : (c | 32) >= 'a' && (c | 32) <= 'f' ? (c | 32) - 'a' + 10 : 0; }
static void color(const char *s, plutovg_color_t *c) {
  if (*s == '#') { size_t k = strlen(s + 1); int v[8] = { 0 }; for (size_t i = 0; i < k && i < 8; i++) v[i] = hexOf(s[1 + i]); if (k < 6) plutovg_color_init_rgb8(c, v[0] * 17, v[1] * 17, v[2] * 17); else plutovg_color_init_rgba8(c, v[0] * 16 + v[1], v[2] * 16 + v[3], v[4] * 16 + v[5], k >= 8 ? v[6] * 16 + v[7] : 255); return; }
  if (!strncmp(s, "rgb", 3)) { float v[4] = { 0, 0, 0, 1 }; const char *p = strchr(s, '('); for (int i = 0; p && i < 4; i++) { char *e; v[i] = strtof(p + 1, &e); p = strpbrk(e, ",/"); } plutovg_color_init_rgba(c, v[0] / 255, v[1] / 255, v[2] / 255, v[3]); return; }
  plutovg_color_parse(c, s, -1);
}
static JSValue set_paint(JSContext *cx, JSValueConst yo, JSValueConst v, int k) {
  Canvas *l = JS_GetOpaque2(cx, yo, class_canvas); if (!l) return JS_EXCEPTION; Paint *t = k ? &l->e.s : &l->e.f; Grad *g = JS_GetOpaque(v, class_grad);
  if (g) { grad_ref(g); grad_unref(t->g); t->g = g; return JS_UNDEFINED; } const char *s = JS_ToCString(cx, v); if (!s) return JS_EXCEPTION; grad_unref(t->g); t->g = NULL; color(s, &t->c); JS_FreeCString(cx, s); return JS_UNDEFINED;
}
static JSValue get_paint(JSContext *cx, JSValueConst yo, int k) { (void)yo; (void)k; return JS_NewString(cx, "#000"); }
static JSValue set_num(JSContext *cx, JSValueConst yo, JSValueConst v, int k) { Canvas *l = JS_GetOpaque2(cx, yo, class_canvas); double d; if (!l || JS_ToFloat64(cx, &d, v)) return JS_EXCEPTION; if (!isfinite(d)) return JS_UNDEFINED; if (k) l->e.lw = (float)d; else l->e.alfa = d < 0 ? 0 : d > 1 ? 1 : (float)d; return JS_UNDEFINED; }
static JSValue get_num(JSContext *cx, JSValueConst yo, int k) { Canvas *l = JS_GetOpaque2(cx, yo, class_canvas); return l ? JS_NewFloat64(cx, k ? l->e.lw : l->e.alfa) : JS_EXCEPTION; }
static JSValue set_text(JSContext *cx, JSValueConst yo, JSValueConst v, int k) {
  Canvas *l = JS_GetOpaque2(cx, yo, class_canvas); if (!l) return JS_EXCEPTION; const char *s = JS_ToCString(cx, v); if (!s) return JS_EXCEPTION;
  if (k == 0) l->e.cap = *s == 'r' ? PLUTOVG_LINE_CAP_ROUND : *s == 's' ? PLUTOVG_LINE_CAP_SQUARE : PLUTOVG_LINE_CAP_BUTT; else if (k == 1) l->e.joint = *s == 'r' ? PLUTOVG_LINE_JOIN_ROUND : *s == 'b' ? PLUTOVG_LINE_JOIN_BEVEL : PLUTOVG_LINE_JOIN_MITER;
  else if (k == 2) l->e.alin = *s == 'c' ? 1 : (*s == 'r' || *s == 'e') ? 2 : 0; else if (k == 3) l->e.base = *s == 'm'; else { const char *p = strstr(s, "px"); int w = atoi(s); l->e.thick = w >= 700 || strstr(s, "bold") != NULL; if (p) { while (p > s && (strchr("0123456789.", p[-1]))) p--; l->e.glyph = strtof(p, NULL); } }
  JS_FreeCString(cx, s); return JS_UNDEFINED;
}
static JSValue g_new(JSContext *cx, int radial, int n, JSValueConst *a) { Grad *g = calloc(1, sizeof *g); g->ref = 1; g->radial = radial; for (int i = 0; i < (radial ? 6 : 4); i++) g->p[i] = N(i); JSValue o = JS_NewObjectClass(cx, class_grad); JS_SetOpaque(o, g); return o; }
FN(j_glin) { (void)yo; return g_new(cx, 0, n, a); }
FN(j_grad) { (void)yo; return g_new(cx, 1, n, a); }
FN(g_stop) { Grad *g = JS_GetOpaque2(cx, yo, class_grad); if (!g) return JS_EXCEPTION; if (g->n < 16) { const char *s = JS_ToCString(cx, a[1]); if (!s) return JS_EXCEPTION; float o = N(0); if (g->n && o < g->s[g->n - 1].offset) o = g->s[g->n - 1].offset; g->s[g->n].offset = o; color(s, &g->s[g->n].color); g->n++; JS_FreeCString(cx, s); } return JS_UNDEFINED; }
static const JSCFunctionListEntry fn_grad[] = { JS_CFUNC_DEF("addColorStop", 2, g_stop) };

static const JSCFunctionListEntry fn_canvas[] = {
  JS_CFUNC_DEF("beginPath", 0, j_begin), JS_CFUNC_DEF("moveTo", 2, j_move), JS_CFUNC_DEF("lineTo", 2, j_line), JS_CFUNC_DEF("quadraticCurveTo", 4, j_quad), JS_CFUNC_DEF("bezierCurveTo", 6, j_cub), JS_CFUNC_DEF("closePath", 0, j_close), JS_CFUNC_DEF("arc", 6, j_arc), JS_CFUNC_DEF("ellipse", 8, j_ell), JS_CFUNC_DEF("arcTo", 5, j_arcto), JS_CFUNC_DEF("rect", 4, j_rect), JS_CFUNC_DEF("roundRect", 5, j_round),
  JS_CFUNC_DEF("fill", 1, j_fill), JS_CFUNC_DEF("stroke", 0, j_stroke), JS_CFUNC_DEF("clip", 1, j_clip), JS_CFUNC_DEF("save", 0, j_save), JS_CFUNC_DEF("restore", 0, j_restore), JS_CFUNC_DEF("translate", 2, j_trans), JS_CFUNC_DEF("scale", 2, j_scale), JS_CFUNC_DEF("rotate", 1, j_rot), JS_CFUNC_DEF("setTransform", 6, j_setm), JS_CFUNC_DEF("getTransform", 0, j_getm),
  JS_CFUNC_DEF("clearRect", 4, j_clear), JS_CFUNC_DEF("fillRect", 4, j_frect), JS_CFUNC_DEF("drawImage", 9, j_image), JS_CFUNC_DEF("fillText", 3, j_ftext), JS_CFUNC_DEF("measureText", 1, j_mtext), JS_CFUNC_DEF("createLinearGradient", 4, j_glin), JS_CFUNC_DEF("createRadialGradient", 6, j_grad), JS_CFUNC_DEF("_tam", 2, j_tam),
  JS_CGETSET_MAGIC_DEF("fillStyle", get_paint, set_paint, 0), JS_CGETSET_MAGIC_DEF("strokeStyle", get_paint, set_paint, 1), JS_CGETSET_MAGIC_DEF("globalAlpha", get_num, set_num, 0), JS_CGETSET_MAGIC_DEF("lineWidth", get_num, set_num, 1),
  JS_CGETSET_MAGIC_DEF("lineCap", NULL, set_text, 0), JS_CGETSET_MAGIC_DEF("lineJoin", NULL, set_text, 1), JS_CGETSET_MAGIC_DEF("textAlign", NULL, set_text, 2), JS_CGETSET_MAGIC_DEF("textBaseline", NULL, set_text, 3), JS_CGETSET_MAGIC_DEF("font", NULL, set_text, 4),
};
FN(j_canvas) { (void)yo; Canvas *l = calloc(1, sizeof *l); l->p = plutovg_path_create(); state_new(&l->e); canvas_resize(l, (int)N(0), (int)N(1)); JSValue o = JS_NewObjectClass(cx, class_canvas); JS_SetOpaque(o, l); return o; }

/* ───────── sound: a sum of oscillators with an envelope ───────── */
typedef struct { int kind; float f0, f1, dur, vol, en; } Note; static Note notes[64]; static int n_notes;
FN(j_note) { (void)yo; if (n_notes < 64) notes[n_notes++] = (Note){ (int)N(0), N(1), N(2), N(3), N(4), N(5) }; return JS_UNDEFINED; }
static void sounds(void) {
  if (!n_notes) return; const int hz = 44100; float finish = 0; for (int i = 0; i < n_notes; i++) { float f = notes[i].en + notes[i].dur + .03f; if (f > finish) finish = f; } if (finish > 4) finish = 4; int k = (int)(finish * hz); float *b = calloc(k, sizeof *b); int16_t *o = malloc(k * sizeof *o); if (!b || !o) { free(b); free(o); n_notes = 0; return; }
  for (int i = 0; i < n_notes; i++) { Note q = notes[i]; int a = (int)(q.en * hz), m = (int)(q.dur * hz); double phase = 0, r = log(q.f1 / q.f0) / m, v = q.vol < .0002 ? .0002 : q.vol, at = .012 * hz, su = log(v / .0001) / at, ba = log(.0001 / v) / (m - at > 1 ? m - at : 1);
    for (int j = 0; j < m && a + j < k; j++) { double f = q.f0 * exp(r * j), e = j < at ? .0001 * exp(su * j) : v * exp(ba * (j - at)), s, u = phase - floor(phase); phase += f / hz; s = q.kind == 0 ? sin(u * 2 * PI) : q.kind == 1 ? 1 - 4 * fabs(u - .5) : 2 * u - 1; b[a + j] += (float)(s * e); } }
  for (int i = 0; i < k; i++) { float v = b[i]; v = v > 1 ? 1 : v < -1 ? -1 : v; o[i] = (int16_t)(v * 32000); } n_notes = 0; system_play(o, k, hz); free(b); free(o);
}

/* ───────── bridge to the system ───────── */
FN(j_store) { (void)yo; (void)n; const char *s = JS_ToCString(cx, a[0]); if (s) system_save(s); JS_FreeCString(cx, s); return JS_UNDEFINED; }
FN(j_action) { (void)yo; (void)n; const char *s = JS_ToCString(cx, a[0]); if (s) system_action(s); JS_FreeCString(cx, s); return JS_UNDEFINED; }
FN(j_log) { (void)yo; (void)n; const char *s = JS_ToCString(cx, a[0]); if (s) system_log(s); JS_FreeCString(cx, s); return JS_UNDEFINED; }
/* The chameleon asks what color the screen is at three points around it. Nothing is stored or sent anywhere. */
FN(j_colors) { (void)yo; int xy[8]; uint32_t c[4], d[4]; if (n < 2) return JS_NULL; if (n > 8) n = 8; n /= 2; for (int i = 0; i < n * 2; i++) { double v = 0; JS_ToFloat64(cx, &v, a[i]); xy[i] = (int)v; } system_colors(n, xy, c, d); JSValue r = JS_NewArray(cx); for (int i = 0; i < n; i++) { JS_SetPropertyUint32(cx, r, i * 2, c[i] == 0xFFFFFFFFu ? JS_NULL : JS_NewInt32(cx, (int)c[i])); JS_SetPropertyUint32(cx, r, i * 2 + 1, d[i] == 0xFFFFFFFFu ? JS_NULL : JS_NewInt32(cx, (int)d[i])); } return r; }
static int lamp(uint32_t p) { return (int)((p >> 16 & 255) * 3 + (p >> 8 & 255) * 6 + (p & 255)) / 10; }
void core_modal(const uint32_t *px, int n, uint32_t *background, uint32_t *glyph) {
  int best = -1, which = 0; for (int i = 0; i < n; i++) { int k = 0; uint32_t q = px[i] & 0xF8F8F8; for (int j = 0; j < n; j++) k += (px[j] & 0xF8F8F8) == q; if (k > best) { best = k; which = i; } } *background = px[which] & 0xFFFFFF; int l = lamp(*background), gap = 70; *glyph = 0xFFFFFFFFu; for (int i = 0; i < n; i++) { int e = abs(lamp(px[i]) - l); if (e > gap) { gap = e; *glyph = px[i] & 0xFFFFFF; } }
}
static void error_js(void) { JSValue e = JS_GetException(cx); const char *s = JS_ToCString(cx, e); JSValue p = JS_GetPropertyStr(cx, e, "stack"); const char *q = JS_ToCString(cx, p); char m[1200]; snprintf(m, sizeof m, "%s\n%s", s ? s : "error", q ? q : ""); system_log(m); JS_FreeCString(cx, q); JS_FreeValue(cx, p); JS_FreeCString(cx, s); JS_FreeValue(cx, e); }
static int runs(const unsigned char *d, unsigned n, const char *name) { JSValue v = JS_Eval(cx, (const char *)d, n, name, JS_EVAL_TYPE_GLOBAL); int failed = JS_IsException(v); if (failed) error_js(); JS_FreeValue(cx, v); return !failed; }

/* To dress it for the season we need to know which hemisphere the computer is in. */
static const char *zone(void) {
#ifdef _WIN32
  static const char *south[] = { "E. South America", "Central Brazilian", "SA Eastern", "Bahia", "Tocantins", "Argentina", "Montevideo", "Paraguay", "Pacific SA", "Magallanes", "SA Western", "Easter Island", "South Africa", "Namibia", "Mauritius", "Madagascar", "AUS ", "Aus Central", "E. Australia", "W. Australia", "Cen. Australia", "Tasmania", "Lord Howe", "Norfolk", "New Zealand", "Chatham", "Fiji", "Tonga", "Samoa", NULL };
  DYNAMIC_TIME_ZONE_INFORMATION z; if (GetDynamicTimeZoneInformation(&z) == TIME_ZONE_ID_INVALID) return ""; char k[130]; int i = 0; for (; z.TimeZoneKeyName[i] && i < 128; i++) k[i] = (char)z.TimeZoneKeyName[i]; k[i] = 0; if (!i) return "";
  for (int j = 0; south[j]; j++) if (!strncmp(k, south[j], strlen(south[j]))) return "south"; return "north";
#else
  static char b[256]; const char *e = getenv("TZ"); if (e && strchr(e, '/')) { snprintf(b, sizeof b, "%s", e[0] == ':' ? e + 1 : e); char *q = strstr(b, "zoneinfo/"); return q ? q + 9 : b; }
  char f[256]; ssize_t n = readlink("/etc/localtime", f, sizeof f - 1); if (n > 0) { f[n] = 0; char *q = strstr(f, "zoneinfo/"); if (q) { snprintf(b, sizeof b, "%s", q + 9); return b; } }
  FILE *a = fopen("/etc/timezone", "r"); if (a) { char *q = fgets(b, sizeof b, a); fclose(a); if (q) { b[strcspn(b, "\r\n")] = 0; return b; } } return "";
#endif
}
int core_start(const char *aj, double scaleOf, int w, int h, int still, int dark) {
  rt = JS_NewRuntime(); if (!rt) return 0; JS_SetMaxStackSize(rt, 1024 * 1024); cx = JS_NewContext(rt); if (!cx) return 0;
  typeface[0] = plutovg_font_face_load_from_data(font600_data, font600_len, 0, NULL, NULL); typeface[1] = plutovg_font_face_load_from_data(font800_data, font800_len, 0, NULL, NULL); if (!typeface[0] || !typeface[1]) return 0;
  JS_NewClassID(rt, &class_canvas); JS_NewClassID(rt, &class_grad); JS_NewClass(rt, class_canvas, &def_canvas); JS_NewClass(rt, class_grad, &def_grad);
  JSValue p = JS_NewObject(cx); JS_SetPropertyFunctionList(cx, p, fn_canvas, sizeof fn_canvas / sizeof *fn_canvas); JS_SetClassProto(cx, class_canvas, p); p = JS_NewObject(cx); JS_SetPropertyFunctionList(cx, p, fn_grad, 1); JS_SetClassProto(cx, class_grad, p);
  JSValue g = JS_GetGlobalObject(cx), o = JS_NewObject(cx); JS_SetPropertyStr(cx, o, "canvasEl", JS_NewCFunction(cx, j_canvas, "canvasEl", 2)); JS_SetPropertyStr(cx, o, "note", JS_NewCFunction(cx, j_note, "note", 6)); JS_SetPropertyStr(cx, o, "save", JS_NewCFunction(cx, j_store, "save", 1)); JS_SetPropertyStr(cx, o, "perform", JS_NewCFunction(cx, j_action, "perform", 1)); JS_SetPropertyStr(cx, o, "notice", JS_NewCFunction(cx, j_log, "notice", 1)); JS_SetPropertyStr(cx, o, "colors", JS_NewCFunction(cx, j_colors, "colors", 6));
  JS_SetPropertyStr(cx, o, "settings", JS_NewString(cx, aj ? aj : "")); JS_SetPropertyStr(cx, o, "scaleOf", JS_NewFloat64(cx, scaleOf)); JS_SetPropertyStr(cx, o, "width", JS_NewInt32(cx, w)); JS_SetPropertyStr(cx, o, "height", JS_NewInt32(cx, h)); JS_SetPropertyStr(cx, o, "still", JS_NewBool(cx, still)); JS_SetPropertyStr(cx, o, "dark", JS_NewBool(cx, dark)); JS_SetPropertyStr(cx, o, "debug", JS_NewBool(cx, getenv("PET_DEBUG") != NULL));
#ifdef _WIN32
  JS_SetPropertyStr(cx, o, "system", JS_NewString(cx, "windows"));
#else
  JS_SetPropertyStr(cx, o, "system", JS_NewString(cx, "linux"));
#endif
  JS_SetPropertyStr(cx, o, "zone", JS_NewString(cx, zone())); if (getenv("PET_TODAY")) JS_SetPropertyStr(cx, g, "TODAY", JS_NewString(cx, getenv("PET_TODAY")));
  JS_SetPropertyStr(cx, g, "native", o);
  /* bridge.js has two parts: before the engine (the make-believe browser) and after it (the app) */
  const char *cutLine = strstr((const char *)bridge_data, "/*--ENGINE--*/"); if (!cutLine) return 0; unsigned a1 = (unsigned)(cutLine - (const char *)bridge_data); char *one = malloc(a1 + 1); memcpy(one, bridge_data, a1); one[a1] = 0;
  int fine = runs((unsigned char *)one, a1, "bridge.js") && runs(engine_data, engine_len, "pet-cursor.js") && runs((const unsigned char *)cutLine, bridge_len - a1, "app.js"); free(one); if (fine) app = JS_GetPropertyStr(cx, g, "app"); JS_FreeValue(cx, g); return fine && JS_IsObject(app);
}
void core_app(const char *fn, int n, const double *a) { JSValue v[8], f = JS_GetPropertyStr(cx, app, fn); for (int i = 0; i < n && i < 8; i++) v[i] = JS_NewFloat64(cx, a[i]); JSValue r = JS_Call(cx, f, app, n, v); if (JS_IsException(r)) error_js(); JS_FreeValue(cx, r); JS_FreeValue(cx, f); }
void core_app_text(const char *fn, const char *t) { JSValue v = JS_NewString(cx, t), f = JS_GetPropertyStr(cx, app, fn), r = JS_Call(cx, f, app, 1, &v); if (JS_IsException(r)) error_js(); JS_FreeValue(cx, r); JS_FreeValue(cx, f); JS_FreeValue(cx, v); }
int core_frame(double ms) { JSValue v = JS_NewFloat64(cx, ms), f = JS_GetPropertyStr(cx, app, "frame"), r = JS_Call(cx, f, app, 1, &v); int32_t b = 0; if (JS_IsException(r)) error_js(); else JS_ToInt32(cx, &b, r); JS_FreeValue(cx, r); JS_FreeValue(cx, f); sounds(); return b; }
double core_number(const char *k) { JSValue v = JS_GetPropertyStr(cx, app, k); double d = 0; JS_ToFloat64(cx, &d, v); JS_FreeValue(cx, v); return d; }
void core_text(const char *k, char *b, int n) { JSValue v = JS_GetPropertyStr(cx, app, k); const char *s = JS_ToCString(cx, v); snprintf(b, n, "%s", s ? s : ""); if (s) JS_FreeCString(cx, s); JS_FreeValue(cx, v); }
int core_layer(int which, Image *im, double *x, double *y) {
  const char *k[] = { "petLayer", "dotLayer", "settingsLayer", "ballLayer", "friendLayer" }; JSValue o = JS_GetPropertyStr(cx, app, k[which]); int ve = 0; if (JS_IsObject(o)) { JSValue c = JS_GetPropertyStr(cx, o, "x"), v; Canvas *l = JS_GetOpaque(c, class_canvas); JS_FreeValue(cx, c); double d;
    if (l) { im->px = plutovg_surface_get_data(l->sup); im->w = l->w; im->h = l->h; im->step = plutovg_surface_get_stride(l->sup); } v = JS_GetPropertyStr(cx, o, "ve"); ve = l && JS_ToBool(cx, v) > 0; JS_FreeValue(cx, v); v = JS_GetPropertyStr(cx, o, "px"); d = 0; JS_ToFloat64(cx, &d, v); if (x) *x = d; JS_FreeValue(cx, v); v = JS_GetPropertyStr(cx, o, "py"); d = 0; JS_ToFloat64(cx, &d, v); if (y) *y = d; JS_FreeValue(cx, v); }
  JS_FreeValue(cx, o); return ve;
}
void core_stop(void) { if (cx) { JS_FreeValue(cx, app); JS_FreeContext(cx); cx = NULL; } }
