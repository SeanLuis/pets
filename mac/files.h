/* What it means when a file shows up. Only its name and whether it's a folder are checked, never what's inside. */
#ifndef FILES_H
#define FILES_H
#include <ctype.h>
#include <string.h>
enum { L_WORK, L_DOWNLOADS, L_TRASH };
static int ar_starts(const char *n, const char *p) { for (; *p; n++, p++) if (tolower((unsigned char)*n) != *p) return 0; return 1; }
static int ar_ends(const char *n, const char *p) { size_t a = strlen(n), b = strlen(p); return a >= b && ar_starts(n + a - b, p); }
static int ar_temp(const char *n) { /* files that programs create and delete on their own */
  static const char *f[] = { ".tmp", ".temp", ".part", ".partial", ".crdownload", ".download", ".opdownload", ".swp", ".lock", ".ini", ".db", ".db-journal", ".db-wal", ".db-shm", ".log", 0 };
  if (!*n || *n == '.' || *n == '~' || *n == '$' || *n == '#' || ar_starts(n, "unconfirmed ") || ar_starts(n, "ntuser")) return 1; for (int i = 0; f[i]; i++) if (ar_ends(n, f[i])) return 1; return 0;
}
static int ar_screenshot(const char *n) { /* "captura": macOS names screenshots that way in Spanish */ return ar_starts(n, "captura") || ar_starts(n, "screenshot") || ar_starts(n, "screen shot") || ar_starts(n, "screen_shot"); }
static const char *ar_event(int spot, const char *n, int folder) { if (spot == L_TRASH) return *n == '.' || ar_ends(n, ".ini") ? 0 : "delete"; if (ar_temp(n)) return 0; if (ar_screenshot(n)) return "screenshot"; if (spot == L_DOWNLOADS && !folder) return "download"; return folder ? "folder" : "create"; }
#endif
