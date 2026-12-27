/* Shared core: runs pet-cursor.js and bridge.js, and draws in memory.
 * Each system (Windows, Linux) only provides windows, mouse and sound. */
#ifndef CORE_H
#define CORE_H
#include <stdint.h>

typedef struct { const uint8_t *px; int w, h, step; } Image; /* premultiplied BGRA */

int core_start(const char *settings, double scaleOf, int width, int height, int still, int dark);
void core_stop(void);

/* calls app.<fn>(args…) in bridge.js */
void core_app(const char *fn, int n, const double *a);
void core_app_text(const char *fn, const char *text);
/* advances one frame; returns flags: 1 = pet changed, 2 = dot changed, 4 = settings changed, 8 = ball changed, 16 = companion changed */
int core_frame(double ms);
double core_number(const char *name); /* reads app.<name> as a number */

void core_text(const char *name, char *b, int n); /* reads app.<name> as UTF-8 text */

/* layers: 0 pet, 1 dot, 2 settings, 3 ball, 4 companion */
int core_layer(int which, Image *im, double *x, double *y);

/* what each system has to know how to do */
void system_save(const char *json);
void system_action(const char *which); /* "restBreak" "nap" "quit" "close" "startAtLogin1" "startAtLogin0" "hideArrow1" "hideArrow0"
                                       "checkUpdate" (read UPDATE_URL in the background, then app.latest) "newVersion8.3" (say it) "getUpdate" (open UPDATE_PAGE) */
#define UPDATE_URL "https://seanluis.github.io/pets/version.txt"
#define UPDATE_PAGE "https://seanluis.github.io/pets/#getIt"
void system_play(const int16_t *samples, int n, int hz);
void system_log(const char *text);
/* n small screen patches (x, y of the center): the most common color in each one and the one that contrasts most with it. 0xFFFFFFFF = unknown */
void system_colors(int n, const int *xy, uint32_t *background, uint32_t *glyph);
void core_modal(const uint32_t *px, int n, uint32_t *background, uint32_t *glyph);
#endif
