/* Windowless test: runs the core, measures it and saves PNGs. */
#include "core.h"
#include "plutovg.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#include <math.h>
void system_save(const char *j) { printf("save %s\n", j); }
void system_action(const char *c) { printf("action %s\n", c); }
void system_play(const int16_t *m, int n, int hz) { int p = 0; for (int i = 0; i < n; i++) if (abs(m[i]) > p) p = abs(m[i]); printf("sound %d samples, peak %d, %d Hz\n", n, p, hz); }
void system_log(const char *t) { printf("NOTICE %s\n", t); }
void system_colors(int n, const int *xy, uint32_t *c, uint32_t *d) { for (int i = 0; i < n; i++) { c[i] = xy[i * 2] < 600 ? 0x2f6fed : 0xffd45c; d[i] = xy[i * 2] < 600 ? 0xffffff : 0x3a2a22; } }
static double clock_ms(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec * 1e3 + t.tv_nsec / 1e6; }
static void png(int c, const char *f) { Image i; if (!core_layer(c, &i, NULL, NULL)) { printf("layer %d not visible\n", c); return; } plutovg_surface_t *s = plutovg_surface_create_for_data((unsigned char *)i.px, i.w, i.h, i.step); plutovg_surface_write_to_png(s, f); plutovg_surface_destroy(s); }
int main(int n, char **a) {
  double esc = n > 1 ? atof(a[1]) : 1; const char *aj = n > 2 ? a[2] : ""; double t0 = clock_ms(); if (!core_start(aj, esc, 1920, 1080, 0, n > 3)) return 1; printf("startup %.0f ms\n", clock_ms() - t0);
  double ms = 1000, p[2] = { 300, 500 }; core_app("move", 2, p); double adds = 0, worst = 0; int k = 0;
  for (int i = 0; i < 360; i++) { ms += 1000. / 60; p[0] = 900 + 600 * sin(i * .03); p[1] = 550 + 200 * sin(i * .02); core_app("move", 2, p); double q = clock_ms(); core_frame(ms); q = clock_ms() - q; if (i > 20) { adds += q; k++; if (q > worst) worst = q; } char f[64]; if (i == 100 || i == 104 || i == 108 || i == 112) { snprintf(f, 64, "/tmp/nat_%d.png", i); png(0, f); } }
  printf("chasing: %.2f ms per frame, worst %.2f\n", adds / k, worst); double m = 1; core_app("mode", 1, &m); for (int i = 0; i < 20; i++) core_frame(ms += 16); png(1, "/tmp/nat_dot.png");
  { const char *su[] = { "delete", "create", "folder", "download", "copy", "cut", "paste", "save", "screenshot", "open", "power", "battery", "usb", "silence", "search", "done", "error" }; double q[2] = { 900, 550 }; core_app("move", 2, q); for (int i = 0; i < 90; i++) core_frame(ms += 1000. / 60); double worst2 = 0;
    for (int s = 0; s < 17; s++) { core_app_text("event", su[s]); for (int i = 0; i < 170; i++) { double g = clock_ms(); core_frame(ms += 1000. / 60); g = clock_ms() - g; if (g > worst2) worst2 = g; if (i == 52) { char f[64]; snprintf(f, 64, "/tmp/nat_s%02d.png", s); png(0, f); } } }
    double te[2] = { 1, 0 }; for (int i = 0; i < 120; i++) { if (i % 6 == 0) core_app("keystrokes", 2, te); core_frame(ms += 1000. / 60); } png(0, "/tmp/nat_s17.png"); double si = 1; core_app("music", 1, &si); for (int i = 0; i < 260; i++) core_frame(ms += 1000. / 60); png(0, "/tmp/nat_s18.png"); printf("reactions: worst frame %.2f ms\n", worst2); }
  { const char *g[] = { "quirk", "eat", "housefly", "wallow", "coffee", "sneeze" }; for (int i = 0; i < 400; i++) core_frame(ms += 1000. / 60); for (int s = 0; s < 6; s++) { core_app_text("play", g[s]); for (int i = 0; i < 260; i++) { core_frame(ms += 1000. / 60); if (i == 70) { char f[64]; snprintf(f, 64, "/tmp/nat_g%d.png", s); png(0, f); } } }
    double zero = 0; core_app("music", 1, &zero); core_app_text("play", "ball"); int va = 0, brings = 0; for (int i = 0; i < 500; i++) { int b = core_frame(ms += 1000. / 60); if (i == 14) png(3, "/tmp/nat_ball.png"); Image im; int ve = core_layer(3, &im, NULL, NULL); if (b & 8) va++; if (!ve && !brings) { brings = i; for (int q = 0; q < 24; q++) core_frame(ms += 1000. / 60); png(0, "/tmp/nat_mouth.png"); } } printf("ball: %d frames in play, caught after %.1f s\n", va, brings / 60.); }
  { char ti[120]; core_text("title", ti, 120); printf("title: %s, rhythm %g\n", ti, core_number("rhythm")); png(4, "/tmp/nat_friend.png"); }
  core_app("open", 1, &esc); core_frame(ms += 16); { static const int px[4] = { 430, 555, 680, 810 }; for (int j = 3; j >= 0; j--) { double q[2] = { px[j] * esc, 42 * esc }; core_app("uiDown", 2, q); core_app("uiUp", 2, q); double g = clock_ms(); core_frame(ms += 16); g = clock_ms() - g; for (int i = 0; i < 40; i++) core_frame(ms += 16); char f[64]; snprintf(f, 64, "/tmp/nat_aj%d.png", j); png(2, f); printf("tab %d: %.0f ms\n", j, g); } } adds = 0; for (int i = 0; i < 60; i++) { double q = clock_ms(); core_frame(ms += 16); adds += clock_ms() - q; } printf("with settings open: %.2f ms\n", adds / 60); Image im; core_layer(0, &im, NULL, NULL); printf("canvas %dx%d\n", im.w, im.h); core_stop(); return 0;
}
