/* Pet Cursor for Linux (X11). No dependencies: the X libraries are loaded at startup. */
#define _GNU_SOURCE
#include "core.h"
#include "files.h"
#include <X11/Xlib.h>
#include <X11/Xutil.h>
#include <X11/Xatom.h>
#include <X11/XKBlib.h>
#include <X11/keysym.h>
#include <X11/XF86keysym.h>
#include <X11/extensions/shape.h>
#include <X11/extensions/Xfixes.h>
#include <X11/extensions/XInput2.h>
#include <X11/extensions/Xrandr.h>
#include <dirent.h>
#include <dlfcn.h>
#include <errno.h>
#include <fcntl.h>
#include <math.h>
#include <poll.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <locale.h>
#include <sys/inotify.h>
#include <sys/mman.h>
#include <sys/stat.h>
#include <time.h>
#include <unistd.h>

#define X11(F) F(XOpenDisplay) F(XCloseDisplay) F(XSetErrorHandler) F(XMatchVisualInfo) F(XCreateColormap) F(XCreateWindow) F(XDestroyWindow) F(XMapRaised) F(XUnmapWindow) F(XRaiseWindow) F(XMoveWindow) F(XMoveResizeWindow) F(XResizeWindow) F(XCreateGC) F(XFreeGC) F(XCreatePixmap) F(XFreePixmap) F(XPutImage) F(XGetImage) F(XCopyArea) F(XCreateImage) F(XFlush) F(XSync) F(XPending) F(XNextEvent) F(XGetEventData) F(XFreeEventData) F(XQueryPointer) F(XGetGeometry) F(XInternAtom) F(XGetAtomName) F(XFree) F(XGetSelectionOwner) F(XSetSelectionOwner) F(XSendEvent) F(XGrabKey) F(XKeysymToKeycode) F(XSetWMProtocols) F(XStoreName) F(XChangeProperty) F(XSetClassHint) F(XSetWMNormalHints) F(XAllocSizeHints) F(XLookupString) F(XResourceManagerString) F(XQueryExtension) F(XSelectInput) F(XCreateBitmapFromData) F(XCreateSimpleWindow) F(XCreateFontCursor) F(XDefineCursor) F(XOpenIM) F(XCreateIC) F(Xutf8LookupString) F(XSetICFocus) F(XFilterEvent) F(XSetLocaleModifiers) F(XGetWindowAttributes) F(XTranslateCoordinates) F(XSetWMHints) F(XAllocWMHints) F(XkbKeycodeToKeysym) F(XGetWindowProperty)
#define XEXT(F) F(XShapeCombineMask) F(XShapeCombineRectangles)
#define XFIX(F) F(XFixesQueryExtension) F(XFixesQueryVersion) F(XFixesHideCursor) F(XFixesShowCursor) F(XFixesSelectCursorInput) F(XFixesGetCursorImage) F(XFixesSelectSelectionInput)
#define XINP(F) F(XIQueryVersion) F(XISelectEvents)
#define XRAN(F) F(XRRGetMonitors) F(XRRFreeMonitors) F(XRRSelectInput)
#define DECL(f) static __typeof__(f) *p_##f;
X11(DECL) XEXT(DECL) XFIX(DECL) XINP(DECL) XRAN(DECL)
static int charge(const char *so, const char *so2, int entire, int n, const char **nom, void ***fn) { void *h = dlopen(so, RTLD_NOW | RTLD_GLOBAL); if (!h) h = dlopen(so2, RTLD_NOW | RTLD_GLOBAL); if (!h) return 0; for (int i = 0; i < n; i++) { *fn[i] = dlsym(h, nom[i]); if (!*fn[i] && entire) { fprintf(stderr, "Missing %s in %s\n", nom[i], so); return 0; } } return 1; }
#define NOM(f) #f,
#define DIR(f) (void **)&p_##f,
#define CHARGE(L, a, b, t) ({ const char *n[] = { L(NOM) }; void **f[] = { L(DIR) }; charge(a, b, t, sizeof n / sizeof *n, n, f); })

static Display *d; static int pant; static Window root, vm, vp, vb, vq, va; static Visual *vis; static Colormap cmap; static GC gm, gp, gb, gq, ga; static Pixmap pm, pp, pb, pq; static int pmw, pmh, ppl; static int mx0, my0, mw, mh, xi_op, fix_ev = -1, covered, composes = 1, ran_ok; static double scaleOf = 1; static Atom A_delete, A_open, A_sel; static XIC ic; static Pixmap pa; static int paw, pah;
static char folder[1024], file[1100], startup[1100]; static volatile sig_atomic_t outside;
static Cursor c_hand, c_text, c_arrow;

static double clock_ms(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec * 1e3 + t.tv_nsec / 1e6; }
static int no_error(Display *x, XErrorEvent *e) { (void)x; (void)e; return 0; }

/* ── what the core asks for ── */
void system_colors(int n, const int *xy, uint32_t *c, uint32_t *q) { // on Wayland the system won't let us look: it keeps its usual colors
  int s = DefaultScreen(d), W = DisplayWidth(d, s), H = DisplayHeight(d, s); for (int i = 0; i < n; i++) { c[i] = q[i] = 0xFFFFFFFFu; int x = mx0 + xy[i * 2] - 30, y = my0 + xy[i * 2 + 1] - 9; x = x < 0 ? 0 : x > W - 61 ? W - 61 : x; y = y < 0 ? 0 : y > H - 19 ? H - 19 : y; XImage *im = p_XGetImage(d, root, x, y, 61, 19, AllPlanes, ZPixmap); if (!im) continue; if (im->bits_per_pixel == 32 && im->red_mask == 0xFF0000) { uint32_t p[49]; for (int j = 0; j < 49; j++) p[j] = (uint32_t)XGetPixel(im, j % 7 * 10, j / 7 * 3) & 0xFFFFFF; core_modal(p, 49, c + i, q + i); } XDestroyImage(im); }
}
void system_log(const char *t) { fprintf(stderr, "pet-cursor: %s\n", t); }
void system_save(const char *j) { char t[1200]; snprintf(t, sizeof t, "%s.new", file); FILE *f = fopen(t, "w"); if (!f) return; int fine = fputs(j, f) >= 0; if (fclose(f)) fine = 0; if (fine) rename(t, file); else unlink(t); }
void system_play(const int16_t *m, int n, int hz) {
  if (fork()) return; /* the child plays the sound and exits */
  int fd = memfd_create("pet", 0); if (fd < 0) _exit(0); if (write(fd, m, (size_t)n * 2) < 0) _exit(0); lseek(fd, 0, SEEK_SET); dup2(fd, 0); int nul = open("/dev/null", O_WRONLY); dup2(nul, 1); dup2(nul, 2); char h[16], h2[24]; snprintf(h, 16, "%d", hz); snprintf(h2, 24, "--rate=%d", hz);
  execlp("pacat", "pacat", "--format=s16le", "--channels=1", h2, "--latency-msec=40", (char *)NULL); execlp("aplay", "aplay", "-q", "-t", "raw", "-f", "S16_LE", "-r", h, "-c", "1", "-", (char *)NULL); _exit(0);
}
static void arrow(int see) { if (see && covered) { p_XFixesShowCursor(d, root); covered = 0; } else if (!see && !covered) { p_XFixesHideCursor(d, root); covered = 1; } }
static int paused, opened; static double t_mine = -1e9; /* when I last opened or closed my own window */
static void arrange(void) { arrow(paused || !core_number("hideArrow")); if (paused) { p_XUnmapWindow(d, vm); p_XUnmapWindow(d, vp); p_XUnmapWindow(d, vb); p_XUnmapWindow(d, vq); } }
static int full_screen(void) { /* is the window in use full screen, with the pointer on it? */
  static Atom active, state, full; if (!active) { active = p_XInternAtom(d, "_NET_ACTIVE_WINDOW", False); state = p_XInternAtom(d, "_NET_WM_STATE", False); full = p_XInternAtom(d, "_NET_WM_STATE_FULLSCREEN", False); }
  Atom ti; int fo, found = 0; unsigned long n = 0, q; unsigned char *u = NULL; Window w = 0; if (p_XGetWindowProperty(d, root, active, 0, 1, False, XA_WINDOW, &ti, &fo, &n, &q, &u) == Success && u) { if (n) w = *(Window *)u; p_XFree(u); } if (!w || w == va) return 0;
  u = NULL; n = 0; if (p_XGetWindowProperty(d, w, state, 0, 64, False, XA_ATOM, &ti, &fo, &n, &q, &u) == Success && u) { for (unsigned long i = 0; i < n; i++) if (((Atom *)u)[i] == full) found = 1; p_XFree(u); } if (!found) return 0;
  Window r, c; int x, y, rx, ry; unsigned m, an, al, bo, de; if (!p_XGetGeometry(d, w, &r, &x, &y, &an, &al, &bo, &de) || !p_XQueryPointer(d, w, &r, &c, &rx, &ry, &x, &y, &m)) return 0; return x >= 0 && y >= 0 && x < (int)an && y < (int)al;
}
/* Two reasons to be out of the way: you sent it to rest (for a while or until you say so), or something fills the screen (game mode). The shortcut always wins. */
static int resting, away, ignored; static time_t t_nap; /* when the nap ends, by the wall clock, so it also counts while the computer sleeps */
static void settle(void) { int p = resting || (away && !ignored); if (p == paused) return; paused = p; double v = p; core_app("setPaused", 1, &v); arrange(); }
static void restBreak(void) { t_nap = 0; if (paused) { resting = 0; ignored = away; } else resting = 1; settle(); }
static void nap(void) { const char *s = getenv("PET_NAP"); t_nap = time(NULL) + (s ? atoi(s) : 3600); resting = 1; settle(); }
static void look_around(void) { static int seen; if (t_nap && time(NULL) >= t_nap) t_nap = resting = 0; seen = core_number("gameMode") && full_screen() ? seen + 1 : 0; if (!seen) ignored = 0; away = seen > 1; settle(); } /* twice in a row, so a passing window doesn't count */
static void startAtLogin(int si) {
  if (!si) { unlink(startup); return; } char exe[1024]; ssize_t k = readlink("/proc/self/exe", exe, sizeof exe - 1); if (k < 1) return; exe[k] = 0; char c[1100]; snprintf(c, sizeof c, "%s", startup); char *b = strrchr(c, '/'); if (b) { *b = 0; mkdir(c, 0755); }
  FILE *f = fopen(startup, "w"); if (!f) return; fprintf(f, "[Desktop Entry]\nType=Application\nName=Pet Cursor\nExec=\"%s\" --silent\nX-GNOME-Autostart-enabled=true\n", exe); fclose(f);
}
/* ── new versions: reads one line from the project's website, with curl or wget, whichever is there ── */
static int answer = -1; static char said[64]; static int nsaid;
static void ask_latest(void) {
  int p[2]; if (answer >= 0 || pipe2(p, O_CLOEXEC)) return; const char *e = getenv("PET_UPDATE_URL"), *u = e ? e : UPDATE_URL; pid_t h = fork(); if (h < 0) { close(p[0]); close(p[1]); return; }
  if (!h) { int nul = open("/dev/null", O_RDWR); dup2(nul, 0); dup2(p[1], 1); dup2(nul, 2); execlp("curl", "curl", "-fsSL", "-m", "20", "-A", "PetCursor", u, (char *)NULL); execlp("wget", "wget", "-qO-", "-T", "20", "-t", "1", "-U", "PetCursor", u, (char *)NULL); _exit(0); }
  close(p[1]); fcntl(p[0], F_SETFL, O_NONBLOCK); answer = p[0]; nsaid = 0;
}
static void listens(void) { /* the answer arrives a bit later: it's read without waiting */
  if (answer < 0) return; char b[256]; ssize_t n; while ((n = read(answer, b, sizeof b)) > 0) for (ssize_t i = 0; i < n && nsaid < 63; i++) said[nsaid++] = b[i]; if (n < 0 && (errno == EAGAIN || errno == EINTR)) return;
  close(answer); answer = -1; said[nsaid] = 0; if (nsaid) core_app_text("latest", said);
}
static void get_update(void) { if (fork()) return; int nul = open("/dev/null", O_RDWR); dup2(nul, 1); dup2(nul, 2); execlp("xdg-open", "xdg-open", UPDATE_PAGE, (char *)NULL); execlp("gio", "gio", "open", UPDATE_PAGE, (char *)NULL); _exit(0); }
static void new_version(const char *v) { char t[80]; snprintf(t, sizeof t, "Pet Cursor %s is available", v); system_log(t); if (fork()) return; int nul = open("/dev/null", O_RDWR); dup2(nul, 1); dup2(nul, 2); execlp("notify-send", "notify-send", "-a", "Pet Cursor", t, "Open Pet Cursor from your app menu to get it.", (char *)NULL); _exit(0); }
static void closes(void) { if (opened) { t_mine = clock_ms(); p_XUnmapWindow(d, va); opened = 0; core_app("close", 0, NULL); } }
void system_action(const char *c) { if (!strcmp(c, "restBreak")) restBreak(); else if (!strcmp(c, "nap")) nap(); else if (!strcmp(c, "quit")) outside = 1; else if (!strcmp(c, "close")) closes(); else if (!strcmp(c, "checkUpdate")) ask_latest(); else if (!strcmp(c, "getUpdate")) get_update(); else if (!strncmp(c, "newVersion", 10)) new_version(c + 10); else if (!strncmp(c, "startAtLogin", 12)) startAtLogin(c[12] == '1'); else if (!strncmp(c, "hideArrow", 9)) arrange(); }

/* ── screens ── */
static void screen(int x, int y, int force) {
  int a = 0, b = 0, w = DisplayWidth(d, pant), h = DisplayHeight(d, pant); static XRRMonitorInfo *m; static int n; if (ran_ok && (force || !m)) { if (m) p_XRRFreeMonitors(m); m = p_XRRGetMonitors(d, root, True, &n); }
  for (int i = 0; m && i < n; i++) if (x >= m[i].x && y >= m[i].y && x < m[i].x + m[i].width && y < m[i].y + m[i].height) { a = m[i].x; b = m[i].y; w = m[i].width; h = m[i].height; break; }
  if (a == mx0 && b == my0 && w == mw && h == mh) return; int hadIt = mw; double v[3] = { mx0 - a, my0 - b }; mx0 = a; my0 = b; mw = w; mh = h; double q[3] = { w, h, scaleOf }; core_app("screen", 3, q); if (hadIt) core_app("scroll", 2, v);
}
static double dpi(void) { const char *s = p_XResourceManagerString(d), *p = s ? strstr(s, "Xft.dpi:") : NULL; double k = p ? atof(p + 8) / 96 : 1; const char *g = getenv("GDK_SCALE"); if (g && atof(g) > k) k = atof(g); return k < 1 ? 1 : k > 4 ? 4 : k; }

/* ── floating windows ── */
static Window floating(void) {
  XSetWindowAttributes a = { 0 }; a.override_redirect = True; a.colormap = cmap; a.border_pixel = 0; a.background_pixel = 0; a.event_mask = 0; Window v = p_XCreateWindow(d, root, -400, -400, 8, 8, 0, 32, InputOutput, vis, CWOverrideRedirect | CWColormap | CWBorderPixel | CWBackPixel, &a);
  p_XShapeCombineRectangles(d, v, ShapeInput, 0, 0, NULL, 0, ShapeSet, Unsorted); p_XStoreName(d, v, "Pet Cursor"); /* doesn't take clicks */
  Atom t = p_XInternAtom(d, "_NET_WM_WINDOW_TYPE_NOTIFICATION", False); p_XChangeProperty(d, v, p_XInternAtom(d, "_NET_WM_WINDOW_TYPE", False), XA_ATOM, 32, PropModeReplace, (unsigned char *)&t, 1); long no = 0; p_XChangeProperty(d, v, p_XInternAtom(d, "_COMPTON_SHADOW", False), XA_CARDINAL, 32, PropModeReplace, (unsigned char *)&no, 1); p_XChangeProperty(d, v, p_XInternAtom(d, "_GTK_FRAME_EXTENTS", False), XA_CARDINAL, 32, PropModeReplace, (unsigned char *)(long[4]){ 0 }, 4); long bp = 2; p_XChangeProperty(d, v, p_XInternAtom(d, "_NET_WM_BYPASS_COMPOSITOR", False), XA_CARDINAL, 32, PropModeReplace, (unsigned char *)&bp, 1); return v;
}
static void rises(Window v, GC g, Pixmap *p, int *w, int *h, const Image *im, int depth, Visual *vi) {
  if (*w != im->w || *h != im->h) { if (*p) p_XFreePixmap(d, *p); *p = p_XCreatePixmap(d, v, im->w, im->h, depth); *w = im->w; *h = im->h; }
  XImage *x = p_XCreateImage(d, vi, depth, ZPixmap, 0, (char *)im->px, im->w, im->h, 32, im->step); if (!x) return; int one = 1; x->byte_order = *(char *)&one ? LSBFirst : MSBFirst; p_XPutImage(d, *p, g, x, 0, 0, 0, 0, im->w, im->h); x->data = NULL; p_XFree(x);
}
static void silhouette(Window v, const Image *im) { /* no compositor means no transparency: the window is cut to shape */
  int s = (im->w + 7) / 8; char *b = calloc(s, im->h); for (int y = 0; y < im->h; y++) { const uint8_t *f = im->px + y * im->step; for (int x = 0; x < im->w; x++) if (f[x * 4 + 3] > 140) b[y * s + x / 8] |= 1 << (x & 7); } Pixmap m = p_XCreateBitmapFromData(d, v, b, im->w, im->h); p_XShapeCombineMask(d, v, ShapeBounding, 0, 0, m, ShapeSet); p_XFreePixmap(d, m); free(b);
}
static void dim(Image *im, double k) { /* see-through while you type: a fainter copy (the colors are already multiplied by their opacity) */
  static uint8_t *b; static size_t t; size_t n = (size_t)im->w * 4 * im->h; if (n > t) { uint8_t *q = realloc(b, n); if (!q) return; b = q; t = n; } unsigned m = (unsigned)(k * 256);
  for (int y = 0; y < im->h; y++) { const uint8_t *f = im->px + y * im->step; uint8_t *g = b + (size_t)y * im->w * 4; for (int x = 0; x < im->w * 4; x++) g[x] = f[x] * m >> 8; } im->px = b; im->step = im->w * 4;
}
static void placeAt(Window v, int cape, GC g, Pixmap *p, int *w, int *h, int *ve, int changed) {
  Image im; double x, y; int exists = core_layer(cape, &im, &x, &y); if (!exists) { if (*ve) p_XUnmapWindow(d, v); *ve = 0; return; } int brandNew = *w != im.w || *h != im.h; if (changed || brandNew || !*ve) { double k = cape == 0 || cape == 4 ? core_number("fade") : 1; if (k < 1 && composes) dim(&im, k); rises(v, g, p, w, h, &im, 32, vis); if (!composes) silhouette(v, &im); }
  static int ux[5] = { -9999, -9999, -9999, -9999, -9999 }, uy[5]; int X = mx0 + (int)x, Y = my0 + (int)y; if (brandNew) p_XMoveResizeWindow(d, v, X, Y, im.w, im.h); else if (X != ux[cape] || Y != uy[cape]) p_XMoveWindow(d, v, X, Y); ux[cape] = X; uy[cape] = Y; if (!*ve) { p_XMapRaised(d, v); *ve = 1; } if (changed || brandNew) p_XCopyArea(d, *p, v, g, 0, 0, im.w, im.h, 0, 0);
}

/* ── settings window ── */
static void opens(void) {
  if (!va) {
    double k = scaleOf; int w, h; if (680 * k > mh - 70) k = (mh - 70) / 680.; core_app("open", 1, &k); w = core_number("uiWidth"); h = core_number("uiHeight"); XSetWindowAttributes a = { 0 }; a.event_mask = ExposureMask | ButtonPressMask | ButtonReleaseMask | PointerMotionMask | KeyPressMask | FocusChangeMask; a.background_pixel = WhitePixel(d, pant);
    va = p_XCreateWindow(d, root, mx0 + (mw - w) / 2, my0 + (mh - h) / 2, w, h, 0, CopyFromParent, InputOutput, CopyFromParent, CWEventMask | CWBackPixel, &a); ga = p_XCreateGC(d, va, 0, NULL); p_XStoreName(d, va, "Pet Cursor"); const char *t = "Pet Cursor"; p_XChangeProperty(d, va, p_XInternAtom(d, "_NET_WM_NAME", False), p_XInternAtom(d, "UTF8_STRING", False), 8, PropModeReplace, (const unsigned char *)t, strlen(t));
    XClassHint c = { "pet-cursor", "Pet-cursor" }; p_XSetClassHint(d, va, &c); XSizeHints *s = p_XAllocSizeHints(); s->flags = PMinSize | PMaxSize | PPosition; s->min_width = s->max_width = w; s->min_height = s->max_height = h; p_XSetWMNormalHints(d, va, s); p_XFree(s); XWMHints *q = p_XAllocWMHints(); q->flags = InputHint; q->input = True; p_XSetWMHints(d, va, q); p_XFree(q); p_XSetWMProtocols(d, va, &A_delete, 1);
    { Image im; double x, y; if (core_layer(0, &im, &x, &y) || im.w) { int n = 64; long *ic2 = calloc(2 + n * n, sizeof(long)); ic2[0] = ic2[1] = n; for (int yy = 0; yy < n; yy++) for (int xx = 0; xx < n; xx++) { int sx = im.w / 2 + (xx - 32) * im.h / 160, sy = (int)(im.h * .60) + (yy - 32) * im.h / 160; if (sx < 0 || sy < 0 || sx >= im.w || sy >= im.h) continue; const uint8_t *u = im.px + sy * im.step + sx * 4; int al = u[3]; if (al) ic2[2 + yy * n + xx] = ((long)al << 24) | (u[2] * 255 / al) << 16 | (u[1] * 255 / al) << 8 | (u[0] * 255 / al); } p_XChangeProperty(d, va, p_XInternAtom(d, "_NET_WM_ICON", False), XA_CARDINAL, 32, PropModeReplace, (unsigned char *)ic2, 2 + n * n); free(ic2); } }
    XIM im = p_XOpenIM(d, NULL, NULL, NULL); if (im) ic = p_XCreateIC(im, XNInputStyle, XIMPreeditNothing | XIMStatusNothing, XNClientWindow, va, XNFocusWindow, va, (char *)NULL);
  } else if (!opened) { double k = core_number("uiHeight") / 680.; core_app("open", 1, &k); }
  opened = 1; t_mine = clock_ms(); p_XMapRaised(d, va); if (vm) p_XRaiseWindow(d, vm); if (vp) p_XRaiseWindow(d, vp);
}
static void show(void) { Image im; if (core_layer(2, &im, NULL, NULL)) { rises(va, ga, &pa, &paw, &pah, &im, DefaultDepth(d, pant), DefaultVisual(d, pant)); p_XCopyArea(d, pa, va, ga, 0, 0, im.w, im.h, 0, 0); } }
static void keypress(XKeyEvent *k) {
  char t[32]; KeySym s = 0; int n; if (ic) { Status st; n = p_Xutf8LookupString(ic, k, t, sizeof t - 1, &s, &st); } else { n = p_XLookupString(k, t, 8, &s, NULL); if (n == 1 && (unsigned char)t[0] > 127) { unsigned char c = t[0]; t[0] = 0xc0 | c >> 6; t[1] = 0x80 | (c & 63); n = 2; } } t[n < 0 ? 0 : n] = 0;
  const char *q = s == XK_BackSpace ? "erase" : s == XK_Escape ? "escape" : s == XK_ISO_Left_Tab || (s == XK_Tab && k->state & ShiftMask) ? "backtab" : s == XK_Tab ? "tab" : s == XK_Return || s == XK_KP_Enter ? "enter" : s == XK_Left ? "lft" : s == XK_Right ? "rgt" : NULL;
  if (q) core_app_text("uiKey", q); else if (n > 0 && (unsigned char)t[0] >= 32 && !(k->state & ControlMask)) { if (t[0] == ' ') core_app_text("uiKey", "space"); core_app_text("uiText", t); }
}

/* ── what happens on the computer ──
 * Keyboard: each key is turned right away into "text", "erase" or a shortcut; which one it was is never stored or used.
 * Files: only the name and whether it's a folder. Nothing leaves this computer. */
enum { T_NONE, T_TEXT, T_ERASE, T_SAVE, T_SEARCH, T_UNDO, T_PASTE, T_CUT, T_PHOTO, T_MUTE, T_VOL, T_CTRL, T_ALT }; static unsigned char klass[256]; static Atom A_list, A_clip; static double t_short = -1e9; static const char *SUS = "/sys/class/power_supply", *ASO = "/proc/asound";
static void event(const char *q) { core_app_text("event", q); }
static void klasses(void) {
  for (int k = 8; k < 256; k++) { KeySym s = p_XkbKeycodeToKeysym(d, k, 0, 0); klass[k] = s == XK_BackSpace || s == XK_Delete ? T_ERASE : s == XK_s ? T_SAVE : s == XK_f ? T_SEARCH : s == XK_z ? T_UNDO : s == XK_v ? T_PASTE : s == XK_x ? T_CUT : s == XK_Print ? T_PHOTO : s == XK_Control_L || s == XK_Control_R ? T_CTRL : s == XK_Alt_L || s == XK_Alt_R || s == XK_Super_L || s == XK_Super_R || s == XK_Meta_L || s == XK_Meta_R ? T_ALT : s == XF86XK_AudioMute ? T_MUTE : s == XF86XK_AudioLowerVolume || s == XF86XK_AudioRaiseVolume ? T_VOL : (s >= 0x20 && s < 0xfe00) || s == XK_Return || s == XK_KP_Enter || (s >= XK_KP_Space && s <= XK_KP_9) || (s > 0x1000000 && s < 0x1110000) || (s >= 0xfe50 && s <= 0xfe8f) ? T_TEXT : T_NONE; }
}
/* Ctrl and Alt are followed from their own key presses: asking the server afterwards is too late if they were let go in the meantime. */
static unsigned held; static void holds(int k, int down) { int c = klass[k & 255]; unsigned m = c == T_CTRL ? ControlMask : c == T_ALT ? Mod1Mask : 0; if (down) held |= m; else held &= ~m; }
static void pressedKey(int k, unsigned mods) {
  int c = klass[k & 255]; if (c == T_NONE || c == T_CTRL || c == T_ALT) return; if (c == T_PHOTO) { event("screenshot"); return; } if (c == T_MUTE) { event("silence"); return; } if (c == T_VOL) { core_app("volume", 0, NULL); return; }
  if (mods & ControlMask) { if (c == T_SAVE) event("save"); else if (c == T_SEARCH) event("search"); else if (c == T_UNDO) event("undo"); else if (c == T_PASTE) event("paste"); else if (c == T_CUT) t_short = clock_ms(); return; } if (mods & (Mod1Mask | Mod4Mask)) return;
  double v[2] = { c != T_ERASE, c == T_ERASE }; core_app("keystrokes", 2, v);
}
static int windows(void) { Atom ti; int fo; unsigned long n = 0, q; unsigned char *u = NULL; if (p_XGetWindowProperty(d, root, A_list, 0, 4096, False, XA_WINDOW, &ti, &fo, &n, &q, &u) || !u) return -1; p_XFree(u); return (int)n; }
/* folders being watched: Desktop, Documents, Downloads and the trash (top level only, not what's inside subfolders) */
static int ino = -1; static struct { int id, spot; char route[900]; } vig[4]; static char gained[8][256]; static int i_new; static double t_empty;
static void peek(int i, int spot, const char *route) { snprintf(vig[i].route, sizeof vig[i].route, "%s", route); vig[i].spot = spot; vig[i].id = inotify_add_watch(ino, route, IN_CREATE | IN_CLOSE_WRITE | IN_MOVED_TO | IN_DELETE | IN_ONLYDIR | IN_EXCL_UNLINK); }
static int entries(const char *route) { DIR *q = opendir(route); if (!q) return 0; int n = 0; struct dirent *e; while ((e = readdir(q))) if (strcmp(e->d_name, ".") && strcmp(e->d_name, "..")) n++; closedir(q); return n; }
static void folders(const char *home, const char *base) {
  char f[1000], l[1200], r[3][900]; snprintf(r[0], 900, "%s/Desktop", home); snprintf(r[1], 900, "%s/Documents", home); snprintf(r[2], 900, "%s/Downloads", home); snprintf(f, sizeof f, "%s/user-dirs.dirs", base); FILE *a = fopen(f, "r"); static const char *cl[] = { "XDG_DESKTOP_DIR=\"", "XDG_DOCUMENTS_DIR=\"", "XDG_DOWNLOAD_DIR=\"" };
  while (a && fgets(l, sizeof l, a)) for (int i = 0; i < 3; i++) if (!strncmp(l, cl[i], strlen(cl[i]))) { char *v = l + strlen(cl[i]), *z = strrchr(v, '"'); if (z) *z = 0; if (!strncmp(v, "$HOME", 5)) snprintf(r[i], 900, "%s%s", home, v + 5); else snprintf(r[i], 900, "%s", v); } if (a) fclose(a);
  ino = inotify_init1(IN_NONBLOCK | IN_CLOEXEC); if (ino < 0) return; char p[900]; const char *da = getenv("XDG_DATA_HOME"); if (da && *da) snprintf(p, sizeof p, "%s/Trash/files", da); else snprintf(p, sizeof p, "%s/.local/share/Trash/files", home);
  for (int i = 0; i < 3; i++) { size_t k = strlen(r[i]); while (k && r[i][k - 1] == '/') r[i][--k] = 0; if (strcmp(r[i], home)) peek(i, i == 2 ? L_DOWNLOADS : L_WORK, r[i]); else vig[i].id = -2; } peek(3, L_TRASH, p);
}
static void files(void) {
  char b[8192] __attribute__((aligned(8))); ssize_t n; while (ino >= 0 && (n = read(ino, b, sizeof b)) > 0) for (char *p = b; p < b + n;) {
    struct inotify_event *e = (void *)p; p += sizeof *e + e->len; int i = 0; while (i < 4 && vig[i].id != e->wd) i++; if (i == 4) continue; if (e->mask & IN_IGNORED) { vig[i].id = -1; continue; } if (!e->len) continue; const char *q = NULL; int car = !!(e->mask & IN_ISDIR), L = vig[i].spot;
    if (L == L_TRASH) { if (e->mask & IN_DELETE) t_empty = clock_ms() + 500; else if (e->mask & (IN_CREATE | IN_MOVED_TO)) q = ar_event(L, e->name, car); }
    else if (e->mask & IN_MOVED_TO || (e->mask & IN_CREATE && car)) q = ar_event(L, e->name, car);
    else if (e->mask & IN_CREATE) snprintf(gained[i_new++ & 7], 256, "%s", e->name); /* wait until it's fully written */
    else if (e->mask & IN_CLOSE_WRITE) { for (int k = 0; k < 8; k++) if (!strcmp(gained[k], e->name)) { gained[k][0] = 0; q = ar_event(L, e->name, car); if (L == L_DOWNLOADS) { char f[1300]; struct stat s; snprintf(f, sizeof f, "%s/%s", vig[i].route, e->name); if (stat(f, &s) || !s.st_size) q = NULL; } break; } }
    else if (e->mask & IN_DELETE && !ar_temp(e->name)) { for (int k = 0; k < 8; k++) if (!strcmp(gained[k], e->name)) { gained[k][0] = 0; car = 2; } if (car != 2) q = "delete"; }
    if (q) event(q);
  }
}
static int reads(const char *f, char *b, int n) { int h = open(f, O_RDONLY | O_CLOEXEC); if (h < 0) return 0; ssize_t k = read(h, b, n - 1); close(h); if (k < 0) k = 0; b[k] = 0; while (k && b[k - 1] == '\n') b[--k] = 0; return k > 0; }
static int sounds(char kind) { /* is any sound card playing (p) or recording (c)? */
  DIR *a = opendir(ASO), *b; struct dirent *e, *g; int si = 0; char f[700], v[64]; while (a && !si && (e = readdir(a))) { if (strncmp(e->d_name, "card", 4) || !isdigit((unsigned char)e->d_name[4])) continue; snprintf(f, sizeof f, "%s/%s", ASO, e->d_name); b = opendir(f); while (b && !si && (g = readdir(b))) { size_t k = strlen(g->d_name); if (strncmp(g->d_name, "pcm", 3) || g->d_name[k - 1] != kind) continue; snprintf(f, sizeof f, "%s/%s/%s/sub0/status", ASO, e->d_name, g->d_name); if (reads(f, v, sizeof v) && !strncmp(v, "state: RUNNING", 14)) si = 1; } if (b) closedir(b); } if (a) closedir(a); return si;
}
static void every_tick(void) { /* every second and a half: power, battery, drives and music */
  static int on_power = -1, few, full = 1, disc = -1, music, seg; int c = -1, by = -1, discharging = 0, car = 0; char f[600], v[8192]; DIR *a = opendir(SUS); struct dirent *e;
  while (a && (e = readdir(a))) { if (e->d_name[0] == '.') continue; snprintf(f, sizeof f, "%s/%s/type", SUS, e->d_name); if (!reads(f, v, sizeof v)) continue; if (!strcmp(v, "Mains") || !strcmp(v, "USB")) { snprintf(f, sizeof f, "%s/%s/online", SUS, e->d_name); if (reads(f, v, sizeof v)) { if (c < 0) c = 0; if (*v == '1') c = 1; } } else if (!strcmp(v, "Battery")) { snprintf(f, sizeof f, "%s/%s/scope", SUS, e->d_name); if (reads(f, v, sizeof v) && !strcmp(v, "Device")) continue; snprintf(f, sizeof f, "%s/%s/capacity", SUS, e->d_name); if (reads(f, v, sizeof v)) by = atoi(v); snprintf(f, sizeof f, "%s/%s/status", SUS, e->d_name); if (reads(f, v, sizeof v)) { discharging = !strcmp(v, "Discharging"); car = !strcmp(v, "Charging") || !strcmp(v, "Full"); } } } if (a) closedir(a);
  if (by >= 0) { if (c < 0) c = car; if (c == 1 && on_power == 0) event("power"); on_power = c; if (discharging && by <= 20 && !few) { few = 1; event("battery"); } else if (by > 25 || car) few = 0; if (by >= 99 && c == 1 && !full) { full = 1; event("done"); } else if (by < 95) full = 0; }
  int n = 0; if (reads("/proc/mounts", v, sizeof v)) for (char *p = v; p; p = strchr(p, '\n'), p = p ? p + 1 : 0) { char *q = strchr(p, ' '), *z = strchr(p, '\n'); if (q && (!z || q < z) && (!strncmp(q + 1, "/media/", 7) || !strncmp(q + 1, "/run/media/", 11))) n++; } if (disc >= 0 && n > disc) event("usb"); disc = n;
  int rec = sounds('c'), m = sounds('p') && !rec; { static int mic, n; n = rec ? n < 2 ? n + 1 : 2 : n ? n - 1 : 0; int v = n == 2 || (mic && n); if (v != mic) { mic = v; double q = v; core_app("mic", 1, &q); } } /* twice in a row, so a blip doesn't count */ seg = m ? seg + 1 : 0; int exists = seg >= 5 || (music && m); if (exists != music) { music = exists; double q = exists; core_app("music", 1, &q); }
  for (int i = 0; i < 4; i++) if (vig[i].id == -1 && ino >= 0) peek(i, vig[i].spot, vig[i].route); /* in case the trash didn't exist yet */
}

static void which_arrow(void) { /* hand = clickable; bar = text */
  XFixesCursorImage *c = p_XFixesGetCursorImage(d); if (!c) return; const char *n = c->name ? c->name : ""; double m = 0; if (strstr(n, "hand") || !strcmp(n, "pointer") || strstr(n, "pointing")) m = 1; else if (strstr(n, "text") || !strcmp(n, "xterm") || !strcmp(n, "ibeam")) m = 2; double es = strstr(n, "watch") || strstr(n, "wait") || strstr(n, "progress"); static double ue; p_XFree(c); core_app("mode", 1, &m); if (es != ue) { ue = es; core_app("waiting", 1, &es); }
}
static void finish(int s) { (void)s; outside = 1; }

int main(int argc, char **argv) {
  int silent = argc > 1 && !strcmp(argv[1], "--silent"); setlocale(LC_ALL, ""); signal(SIGCHLD, SIG_IGN); signal(SIGPIPE, SIG_IGN); signal(SIGTERM, finish); signal(SIGINT, finish); signal(SIGHUP, finish);
  if (!CHARGE(X11, "libX11.so.6", "libX11.so", 1) || !CHARGE(XEXT, "libXext.so.6", "libXext.so", 1) || !CHARGE(XFIX, "libXfixes.so.3", "libXfixes.so", 1) || !CHARGE(XINP, "libXi.so.6", "libXi.so", 1)) { fprintf(stderr, "pet-cursor needs X11 (libX11, libXext, libXfixes and libXi).\n"); return 1; } ran_ok = CHARGE(XRAN, "libXrandr.so.2", "libXrandr.so", 1);
  d = p_XOpenDisplay(NULL); if (!d) { fprintf(stderr, "No X11 display found.\n"); return 1; } p_XSetErrorHandler(no_error); pant = DefaultScreen(d); root = RootWindow(d, pant);
  A_sel = p_XInternAtom(d, "_PET_CURSOR", False); A_open = p_XInternAtom(d, "_PET_OPEN", False); A_delete = p_XInternAtom(d, "WM_DELETE_WINDOW", False); Window other = p_XGetSelectionOwner(d, A_sel);
  if (other) { XEvent e = { 0 }; e.xclient.type = ClientMessage; e.xclient.window = other; e.xclient.message_type = A_open; e.xclient.format = 32; p_XSendEvent(d, other, False, 0, &e); p_XSync(d, False); return 0; } /* already open: show the settings */
  Window guard = p_XCreateSimpleWindow(d, root, -10, -10, 1, 1, 0, 0, 0); p_XSetSelectionOwner(d, A_sel, guard, CurrentTime);
  XVisualInfo vi; if (!p_XMatchVisualInfo(d, pant, 32, TrueColor, &vi)) { fprintf(stderr, "This display doesn't support transparent windows.\n"); return 1; } vis = vi.visual; cmap = p_XCreateColormap(d, root, vis, AllocNone);
  const char *cfg = getenv("XDG_CONFIG_HOME"), *home = getenv("HOME"); char base[900]; if (cfg && *cfg) snprintf(base, sizeof base, "%s", cfg); else snprintf(base, sizeof base, "%s/.config", home ? home : "."); mkdir(base, 0755); snprintf(folder, sizeof folder, "%s/pet-cursor", base); mkdir(folder, 0755); snprintf(file, sizeof file, "%s/settings.json", folder); snprintf(startup, sizeof startup, "%s/autostart/pet-cursor.desktop", base);
  char aj[8192] = ""; FILE *f = fopen(file, "r"); if (f) { size_t k = fread(aj, 1, sizeof aj - 1, f); aj[k] = 0; fclose(f); }
  scaleOf = dpi(); if (!core_start(aj, scaleOf, DisplayWidth(d, pant), DisplayHeight(d, pant), 0, 0)) return 1; { double v = access(startup, F_OK) == 0; core_app("setStartup", 1, &v); }
  char cm[32]; snprintf(cm, 32, "_NET_WM_CM_S%d", pant); Atom acm = p_XInternAtom(d, cm, False); composes = p_XGetSelectionOwner(d, acm) != None;
  vb = floating(); vq = floating(); vm = floating(); vp = floating(); gb = p_XCreateGC(d, vb, 0, NULL); gq = p_XCreateGC(d, vq, 0, NULL); gm = p_XCreateGC(d, vm, 0, NULL); gp = p_XCreateGC(d, vp, 0, NULL); c_hand = p_XCreateFontCursor(d, 60); c_text = p_XCreateFontCursor(d, 152); c_arrow = p_XCreateFontCursor(d, 68);
  int ev, er, a = 4, b = 0; p_XFixesQueryExtension(d, &fix_ev, &er); p_XFixesQueryVersion(d, &a, &b); p_XFixesSelectCursorInput(d, root, XFixesDisplayCursorNotifyMask);
  if (p_XQueryExtension(d, "XInputExtension", &xi_op, &ev, &er)) { int M = 2, m = 2; /* since 2.1 events arrive even when another window has grabbed the mouse */ p_XIQueryVersion(d, &M, &m); unsigned char bits[XIMaskLen(XI_LASTEVENT)] = { 0 }; XISetMask(bits, XI_RawButtonPress); XISetMask(bits, XI_RawButtonRelease); XISetMask(bits, XI_RawMotion); XISetMask(bits, XI_RawKeyPress); XISetMask(bits, XI_RawKeyRelease); XIEventMask k = { XIAllMasterDevices, sizeof bits, bits }; p_XISelectEvents(d, root, &k, 1); } klasses();
  A_list = p_XInternAtom(d, "_NET_CLIENT_LIST", False); A_clip = p_XInternAtom(d, "CLIPBOARD", False); p_XSelectInput(d, root, PropertyChangeMask); if (fix_ev >= 0) p_XFixesSelectSelectionInput(d, root, A_clip, XFixesSetSelectionOwnerNotifyMask); if (getenv("PET_SYS")) SUS = getenv("PET_SYS"); if (getenv("PET_ASOUND")) ASO = getenv("PET_ASOUND"); folders(home ? home : ".", base); int nven = windows(); double pollTick = clock_ms() + 1500;
  { KeyCode k = p_XKeysymToKeycode(d, XK_m); unsigned q[] = { 0, LockMask, Mod2Mask, LockMask | Mod2Mask }; for (int i = 0; i < 4; i++) p_XGrabKey(d, k, ControlMask | Mod1Mask | q[i], root, False, GrabModeAsync, GrabModeAsync); }
  if (ran_ok) p_XRRSelectInput(d, root, RRScreenChangeNotifyMask);
  const char *ses = getenv("XDG_SESSION_TYPE"); int wl = (ses && !strcmp(ses, "wayland")) || (getenv("WAYLAND_DISPLAY") && *getenv("WAYLAND_DISPLAY")); if (wl) core_app_text("warn", "Your session uses Wayland, where I can only follow the mouse over some windows. On GNOME, run install.sh to add the extension, which works everywhere.");
  Window w1, w2; int x, y, wx, wy; unsigned ms; p_XQueryPointer(d, root, &w1, &w2, &x, &y, &wx, &wy, &ms); screen(x, y, 1); int ux = -1, uy = -1, vem = 0, vepu = 0, vebo = 0, veam = 0; if (!silent) opens(); arrange(); which_arrow();
  double prox = clock_ms(), raises = 0, cmt = 0; int asks = 0, low = 0;
  while (!outside) {
    while (p_XPending(d)) {
      XEvent e; p_XNextEvent(d, &e); if (p_XFilterEvent(&e, None)) continue;
      if (e.type == GenericEvent && e.xcookie.extension == xi_op && p_XGetEventData(d, &e.xcookie)) {
        XIRawEvent *r = e.xcookie.data; int bt = r->detail; if (e.xcookie.evtype == XI_RawButtonPress) { if (bt >= 4 && bt <= 7) { double v = (bt == 4 || bt == 6) ? -40 : 40; core_app("wheel", 1, &v); } else if (bt <= 3) { p_XQueryPointer(d, root, &w1, &w2, &x, &y, &wx, &wy, &ms); double q[2] = { x - mx0, y - my0 }; core_app("move", 2, q); double v = bt - 1; core_app("pointerDown", 1, &v); low = 1; } } else if (e.xcookie.evtype == XI_RawButtonRelease && bt <= 3) { core_app("pointerUp", 0, NULL); low = 0; } else if (e.xcookie.evtype == XI_RawKeyPress) { p_XQueryPointer(d, root, &w1, &w2, &x, &y, &wx, &wy, &ms); holds(bt, 1); pressedKey(bt, ms | held); } else if (e.xcookie.evtype == XI_RawKeyRelease) holds(bt, 0); asks = 1; p_XFreeEventData(d, &e.xcookie);
      } else if (e.type == fix_ev + XFixesCursorNotify) which_arrow();
      else if (e.type == fix_ev + XFixesSelectionNotify) { if (((XFixesSelectionNotifyEvent *)&e)->owner) { event(clock_ms() - t_short < 900 ? "cut" : "copy"); t_short = -1e9; } }
      else if (e.type == MappingNotify) klasses();
      else if (e.type == PropertyNotify && e.xproperty.window == root) { if (e.xproperty.atom == A_list) { int n = windows(); if (n >= 0 && nven >= 0 && n != nven && clock_ms() - t_mine > 1500) event(n > nven ? "open" : "close"); nven = n; } }
      else if (e.type == ClientMessage && e.xclient.message_type == A_open) opens();
      else if (e.type == ClientMessage && (Atom)e.xclient.data.l[0] == A_delete) closes();
      else if (e.type == KeyPress && e.xkey.window == root) restBreak();
      else if (va && e.xany.window == va) {
        double q[2]; if (e.type == Expose) show(); else if (e.type == ButtonPress && e.xbutton.button == 1) { q[0] = e.xbutton.x; q[1] = e.xbutton.y; core_app("uiDown", 2, q); } else if (e.type == ButtonRelease && e.xbutton.button == 1) { q[0] = e.xbutton.x; q[1] = e.xbutton.y; core_app("uiUp", 2, q); }
        else if (e.type == MotionNotify) { q[0] = e.xmotion.x; q[1] = e.xmotion.y; core_app("uiMove", 2, q); core_app("uiHover", 2, q); int m = core_number("uiHand"); static int um = -1; if (m != um) { um = m; p_XDefineCursor(d, va, m == 1 ? c_hand : m == 2 ? c_text : c_arrow); } } else if (e.type == KeyPress) keypress(&e.xkey); else if (e.type == FocusIn && ic) p_XSetICFocus(ic);
      } else if (e.xany.window == root && e.type != GenericEvent) screen(ux, uy, 1);
    }
    double t = clock_ms(); if (t < prox && !(asks && prox - t > 17)) { struct pollfd p[2] = { { .fd = ConnectionNumber(d), .events = POLLIN }, { .fd = ino, .events = POLLIN } }; int q = (int)ceil(prox - t); poll(p, ino >= 0 ? 2 : 1, q < 1 ? 1 : q); if (p[1].revents) files(); continue; }
    { static double lk; if (t > lk) { lk = t + 500; look_around(); } } listens(); files(); if (t > pollTick) { pollTick = t + 1500; every_tick(); } if (t_empty && t > t_empty) { t_empty = 0; int n = entries(vig[3].route); if (!n) event("emptyTrash"); }
    asks = 0; p_XQueryPointer(d, root, &w1, &w2, &x, &y, &wx, &wy, &ms); if (x != ux || y != uy) { screen(x, y, 0); ux = x; uy = y; double q[2] = { x - mx0, y - my0 }; core_app("move", 2, q); }
    { static int lost; if (held && !(ms & (ControlMask | Mod1Mask | Mod4Mask))) { if (++lost > 30) held = lost = 0; } else lost = 0; } /* the same for Ctrl and Alt */
    if (low && !(ms & (Button1Mask | Button2Mask | Button3Mask))) { low = 0; core_app("pointerUp", 0, NULL); } /* in case the release event got lost */
    int c = core_frame(t); if (!paused) { placeAt(vm, 0, gm, &pm, &pmw, &pmh, &vem, c & 1); static int pw, ph; placeAt(vp, 1, gp, &pp, &pw, &ph, &vepu, c & 2); static int bw, bh; if (vebo || c & 8) placeAt(vb, 3, gb, &pb, &bw, &bh, &vebo, c & 8); static int qw, qh, ud; if (veam || c & 16) placeAt(vq, 4, gq, &pq, &qw, &qh, &veam, c & 16); int in_front = veam && core_number("friendInFront"); if (in_front != ud) { ud = in_front; raises = 0; } } else vem = vepu = vebo = veam = 0; if (opened && c & 4) show();
    if (t > raises) { raises = t + 400; if (!paused) { if (vebo) p_XRaiseWindow(d, vb); int in_front = veam && core_number("friendInFront"); if (veam && !in_front) p_XRaiseWindow(d, vq); p_XRaiseWindow(d, vm); if (in_front) p_XRaiseWindow(d, vq); p_XRaiseWindow(d, vp); } } if (t > cmt) { cmt = t + 3000; int k = p_XGetSelectionOwner(d, acm) != None; if (k != composes) { composes = k; if (k) { p_XShapeCombineMask(d, vb, ShapeBounding, 0, 0, None, ShapeSet); p_XShapeCombineMask(d, vq, ShapeBounding, 0, 0, None, ShapeSet); p_XShapeCombineMask(d, vm, ShapeBounding, 0, 0, None, ShapeSet); p_XShapeCombineMask(d, vp, ShapeBounding, 0, 0, None, ShapeSet); } } }
    p_XFlush(d); double r = paused && !opened ? 6 : opened ? 1 : core_number("rhythm"); prox += 1000. / 60 * r; if (prox < t) prox = t + 1;
  }
  arrow(1); p_XCloseDisplay(d); return 0; /* when the connection closes, X brings the arrow back by itself */
}
