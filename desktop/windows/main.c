/* Pet Cursor for Windows 8.1, 10 and 11. A single .exe, nothing to install. */
#define UNICODE
#define _UNICODE
#define WINVER 0x0A00
#define _WIN32_WINNT 0x0A00
#define WIN32_LEAN_AND_MEAN
#define COBJMACROS
#include <initguid.h>
#include <windows.h>
#include <windowsx.h>
#include <shellapi.h>
#include <shlobj.h>
#include <mmsystem.h>
#include <objbase.h>
#include <mmdeviceapi.h>
#include <audiopolicy.h>
#include <winhttp.h>
#include <time.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "core.h"
#include "files.h"

#define NOTICE_TRAY (WM_APP + 1)
#define OPEN_SETTINGS (WM_APP + 2)
#define STEP (WM_APP + 3)
#define LATEST (WM_APP + 4)
#define CLASS L"PetCursorMain"
enum { M_SETTINGS = 1, M_PAUSE, M_QUIT, M_QUIRK, M_BALL, M_EAT, M_CUDDLES, M_TRICK, M_QUIET, M_NAP, M_UPDATE, M_PET = 100 };
static const wchar_t *NAMES[] = { L"Capybara", L"Caramel dog", L"Axolotl", L"Cat", L"Rabbit", L"Fox", L"Panda", L"Raccoon", L"Sheep", L"Dragon", L"Penguin", L"Duck", L"Koala", L"Hedgehog", L"Turtle", L"Alpaca", L"Tiger", L"Unicorn", L"Frog", L"Hamster", L"Kangaroo", L"Otter", L"Sloth", L"Toucan", L"Anteater", L"Marmoset", L"Armadillo", L"Jaguar", L"Chameleon", L"Octopus", L"Dinosaur" };
#define NMAS ((int)(sizeof NAMES / sizeof *NAMES))

static HINSTANCE inst; static HWND guide, va, vf[4]; static int paused, opened, outside, covered; static wchar_t file[MAX_PATH + 40]; static RECT mon; static double scaleOf = 1; static UINT TASKBAR;
static HCURSOR c_hand, c_text, c_arrow, c_waiting, c_starting;
typedef BOOL(WINAPI *MagFn)(void); typedef BOOL(WINAPI *MagVe)(BOOL); static MagVe mag_ve; static int mag_ok;
typedef HRESULT(WINAPI *Flush)(void); static Flush dwm_flush; typedef UINT(WINAPI *DpiMon)(HMONITOR, int, UINT *, UINT *); static DpiMon dpi_mon;
static LARGE_INTEGER freq; static double clock_ms(void) { LARGE_INTEGER t; QueryPerformanceCounter(&t); return t.QuadPart * 1e3 / freq.QuadPart; }
static FARPROC takeOut(const wchar_t *dll, const char *f) { HMODULE m = LoadLibraryExW(dll, NULL, LOAD_LIBRARY_SEARCH_SYSTEM32); return m ? GetProcAddress(m, f) : NULL; }

/* ── what the core asks for ── */
static void width8(const char *s, wchar_t *w, int n) { MultiByteToWideChar(CP_UTF8, 0, s, -1, w, n); w[n - 1] = 0; }
void system_colors(int n, const int *xy, uint32_t *c, uint32_t *q) { // a single screen copy that covers every point
  static HDC dc; static uint32_t *px; enum { L = 480 }; for (int i = 0; i < n; i++) c[i] = q[i] = 0xFFFFFFFFu; if (!dc) { BITMAPINFO b = { { sizeof(BITMAPINFOHEADER), L, -L, 1, 32, BI_RGB, 0, 0, 0, 0, 0 } }; dc = CreateCompatibleDC(NULL); HBITMAP h = CreateDIBSection(dc, &b, DIB_RGB_COLORS, (void **)&px, NULL, 0); if (!h) { DeleteDC(dc); dc = NULL; return; } SelectObject(dc, h); }
  int x0 = 1 << 30, y0 = 1 << 30, x1 = -(1 << 30), y1 = x1; for (int i = 0; i < n; i++) { int x = xy[i * 2], y = xy[i * 2 + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } x0 -= 31; y0 -= 10; int w = x1 - x0 + 32, h = y1 - y0 + 11; if (w > L) w = L; if (h > L) h = L;
  HDC p = GetDC(NULL); if (!p) return; int fine = BitBlt(dc, 0, 0, w, h, p, mon.left + x0, mon.top + y0, SRCCOPY); ReleaseDC(NULL, p); if (!fine) return; GdiFlush();
  for (int i = 0; i < n; i++) { uint32_t m[49]; int x = xy[i * 2] - x0 - 30, y = xy[i * 2 + 1] - y0 - 9; if (x < 0 || y < 0 || x + 61 > w || y + 19 > h) continue; for (int j = 0; j < 49; j++) m[j] = px[(y + j / 7 * 3) * L + x + j % 7 * 10] & 0xFFFFFF; core_modal(m, 49, c + i, q + i); }
}
void system_log(const char *t) { wchar_t w[1200]; width8(t, w, 1200); OutputDebugStringW(w); if (getenv("PET_DEBUG")) { fprintf(stderr, "NOTICE %s\n", t); fflush(stderr); } }
void system_save(const char *j) { wchar_t t[MAX_PATH + 60]; wsprintfW(t, L"%s.new", file); HANDLE f = CreateFileW(t, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, 0, NULL); if (f == INVALID_HANDLE_VALUE) return; DWORD n = 0, k = (DWORD)strlen(j); BOOL b = WriteFile(f, j, k, &n, NULL) && n == k; CloseHandle(f); if (b) MoveFileExW(t, file, MOVEFILE_REPLACE_EXISTING); else DeleteFileW(t); }
void system_play(const int16_t *m, int n, int hz) {
  static BYTE *wav; PlaySoundW(NULL, NULL, 0); free(wav); DWORD d = (DWORD)n * 2; wav = malloc(44 + d); if (!wav) return; BYTE *p = wav;
#define D4(v) do { DWORD q = (v); memcpy(p, &q, 4); p += 4; } while (0)
#define D2(v) do { WORD q = (v); memcpy(p, &q, 2); p += 2; } while (0)
  memcpy(p, "RIFF", 4); p += 4; D4(36 + d); memcpy(p, "WAVEfmt ", 8); p += 8; D4(16); D2(1); D2(1); D4(hz); D4(hz * 2); D2(2); D2(16); memcpy(p, "data", 4); p += 4; D4(d); memcpy(p, m, d); PlaySoundW((LPCWSTR)wav, NULL, SND_MEMORY | SND_ASYNC | SND_NODEFAULT);
}
/* The Windows Magnifier API can hide the arrow system-wide, and Windows brings it back by itself if the app closes. */
static void arrow(int see) { if (!mag_ok) return; if (see && covered) { mag_ve(TRUE); covered = 0; } else if (!see && !covered) { if (mag_ve(FALSE)) covered = 1; } }
static const wchar_t *RUNS = L"Software\\Microsoft\\Windows\\CurrentVersion\\Run";
static int has_login_item(void) { return RegGetValueW(HKEY_CURRENT_USER, RUNS, L"PetCursor", RRF_RT_REG_SZ, NULL, NULL, NULL) == ERROR_SUCCESS; }
static void startAtLogin(int si) { HKEY k; if (RegOpenKeyExW(HKEY_CURRENT_USER, RUNS, 0, KEY_SET_VALUE, &k)) return; if (si) { wchar_t e[MAX_PATH], c[MAX_PATH + 20]; GetModuleFileNameW(NULL, e, MAX_PATH); wsprintfW(c, L"\"%s\" --silent", e); RegSetValueExW(k, L"PetCursor", 0, REG_SZ, (BYTE *)c, (DWORD)(wcslen(c) + 1) * 2); } else RegDeleteValueW(k, L"PetCursor"); RegCloseKey(k); }
static void arrange(void) { arrow(paused || !core_number("hideArrow")); if (paused) for (int i = 0; i < 4; i++) ShowWindow(vf[i], SW_HIDE); }
static double t_mine = -1e9; /* when I last opened or closed my own window */
static void title(wchar_t *w, int n) { char b[160]; core_text("title", b, sizeof b); if (!MultiByteToWideChar(CP_UTF8, 0, b, -1, w, n)) lstrcpynW(w, L"Pet Cursor", n); } /* "Luna: baby, day 3" */
static int resting; static time_t t_nap; /* when the nap ends, by the wall clock, so it also counts while the computer sleeps */ static void tray(DWORD que) { NOTIFYICONDATAW n = { .cbSize = sizeof n }; n.hWnd = guide; n.uID = 1; n.uFlags = NIF_ICON | NIF_MESSAGE | NIF_TIP; n.uCallbackMessage = NOTICE_TRAY; n.hIcon = LoadIconW(inst, MAKEINTRESOURCEW(1)); title(n.szTip, 100); if (paused) lstrcatW(n.szTip, t_nap ? L" (napping)" : resting ? L" (resting)" : L" (game mode)"); Shell_NotifyIconW(que, &n); }
static int full_screen(void) { /* does the window in use fill the screen the pointer is on? A maximized window keeps its title bar, so it doesn't count */
  QUERY_USER_NOTIFICATION_STATE s; if (SUCCEEDED(SHQueryUserNotificationState(&s)) && (s == QUNS_RUNNING_D3D_FULL_SCREEN || s == QUNS_PRESENTATION_MODE)) return 1;
  HWND f = GetForegroundWindow(); if (!f || f == va || f == guide || !IsWindowVisible(f)) return 0; if (IsZoomed(f) && (GetWindowLongW(f, GWL_STYLE) & WS_CAPTION) == WS_CAPTION) return 0;
  static const wchar_t *shell[] = { L"Progman", L"WorkerW", L"Shell_TrayWnd", L"Windows.UI.Core.CoreWindow", L"XamlExplorerHostIslandWindow", L"MultitaskingViewFrame", L"ForegroundStaging" }; wchar_t c[80] = L""; GetClassNameW(f, c, 80); for (int i = 0; i < 7; i++) if (!lstrcmpW(c, shell[i])) return 0; /* desktop, Start, Alt+Tab */
  RECT r; POINT p; HMONITOR m = MonitorFromWindow(f, MONITOR_DEFAULTTONEAREST); MONITORINFO i = { .cbSize = sizeof i }; if (!GetWindowRect(f, &r) || !GetMonitorInfoW(m, &i) || !GetCursorPos(&p) || MonitorFromPoint(p, MONITOR_DEFAULTTONEAREST) != m) return 0;
  return r.left <= i.rcMonitor.left && r.top <= i.rcMonitor.top && r.right >= i.rcMonitor.right && r.bottom >= i.rcMonitor.bottom;
}
/* Two reasons to be out of the way: you sent it to rest (for a while or until you say so), or something fills the screen (game mode). The shortcut always wins. */
static int away, ignored;
static void settle(void) { int p = resting || (away && !ignored); if (p == paused) return; paused = p; double v = p; core_app("setPaused", 1, &v); arrange(); tray(NIM_MODIFY); }
static void restBreak(void) { t_nap = 0; if (paused) { resting = 0; ignored = away; } else resting = 1; settle(); }
static void nap(void) { const char *s = getenv("PET_NAP"); t_nap = time(NULL) + (s ? atoi(s) : 3600); resting = 1; settle(); }
static void look_around(void) { static int seen; if (t_nap && time(NULL) >= t_nap) t_nap = resting = 0; seen = core_number("gameMode") && full_screen() ? seen + 1 : 0; if (!seen) ignored = 0; away = seen > 1; settle(); } /* twice in a row, so a passing window doesn't count */
/* ── new versions: reads one line from the project's website ── */
static DWORD WINAPI ask_latest(void *p) {
  (void)p; const char *e = getenv("PET_UPDATE_URL"); wchar_t u[400], host[200], route[200]; width8(e ? e : UPDATE_URL, u, 400); URL_COMPONENTS c = { .dwStructSize = sizeof c }; c.lpszHostName = host; c.dwHostNameLength = 200; c.lpszUrlPath = route; c.dwUrlPathLength = 200; if (!WinHttpCrackUrl(u, 0, 0, &c)) return 0;
  HINTERNET s = WinHttpOpen(L"PetCursor", WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, NULL, NULL, 0), h = NULL, r = NULL; if (!s) s = WinHttpOpen(L"PetCursor", WINHTTP_ACCESS_TYPE_DEFAULT_PROXY, NULL, NULL, 0); if (!s) return 0; WinHttpSetTimeouts(s, 15000, 15000, 15000, 15000); char *b = calloc(1, 64); DWORD code = 0, z = sizeof code, n = 0, k;
  if ((h = WinHttpConnect(s, host, c.nPort, 0)) && (r = WinHttpOpenRequest(h, L"GET", route, NULL, NULL, NULL, c.nScheme == INTERNET_SCHEME_HTTPS ? WINHTTP_FLAG_SECURE : 0)) && WinHttpSendRequest(r, NULL, 0, NULL, 0, 0, 0) && WinHttpReceiveResponse(r, NULL) && WinHttpQueryHeaders(r, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER, NULL, &code, &z, NULL) && code == 200)
    while (b && n < 63 && WinHttpReadData(r, b + n, 63 - n, &k) && k) n += k;
  if (r) WinHttpCloseHandle(r); if (h) WinHttpCloseHandle(h); WinHttpCloseHandle(s); if (!b || !n || !PostMessageW(guide, LATEST, 0, (LPARAM)b)) free(b); return 0;
}
static void get_update(void) { wchar_t w[200]; width8(UPDATE_PAGE, w, 200); ShellExecuteW(NULL, L"open", w, NULL, NULL, SW_SHOWNORMAL); }
static void new_version(const char *v) { NOTIFYICONDATAW n = { .cbSize = sizeof n }; wchar_t w[40]; width8(v, w, 40); n.hWnd = guide; n.uID = 1; n.uFlags = NIF_INFO; n.dwInfoFlags = NIIF_INFO | NIIF_NOSOUND | NIIF_RESPECT_QUIET_TIME; wsprintfW(n.szInfoTitle, L"Pet Cursor %s is available", w); lstrcpyW(n.szInfo, L"Click here to get it."); Shell_NotifyIconW(NIM_MODIFY, &n); system_log("new version notice"); }
static void closes(void) { if (opened) { t_mine = clock_ms(); ShowWindow(va, SW_HIDE); opened = 0; core_app("close", 0, NULL); } }
void system_action(const char *c) { if (!strcmp(c, "restBreak")) restBreak(); else if (!strcmp(c, "nap")) nap(); else if (!strcmp(c, "quit")) outside = 1; else if (!strcmp(c, "close")) closes(); else if (!strcmp(c, "checkUpdate")) { HANDLE h = CreateThread(NULL, 0, ask_latest, NULL, 0, NULL); if (h) CloseHandle(h); } else if (!strcmp(c, "getUpdate")) get_update(); else if (!strncmp(c, "newVersion", 10)) new_version(c + 10); else if (!strncmp(c, "startAtLogin", 12)) startAtLogin(c[12] == '1'); else if (!strncmp(c, "hideArrow", 9)) arrange(); }

/* ── screens ── */
static double scale_of(HMONITOR m) { UINT x = 96, y = 96; if (dpi_mon && dpi_mon(m, 0, &x, &y) == 0) return x / 96.; HDC h = GetDC(NULL); x = GetDeviceCaps(h, LOGPIXELSX); ReleaseDC(NULL, h); return x / 96.; }
static void screen(POINT p, int force) {
  static HMONITOR um; HMONITOR m = MonitorFromPoint(p, MONITOR_DEFAULTTONEAREST); if (m == um && !force) return; MONITORINFO i = { .cbSize = sizeof i }; if (!GetMonitorInfoW(m, &i)) return; double k = scale_of(m); if (um && EqualRect(&mon, &i.rcMonitor) && k == scaleOf) return;
  double v[2] = { mon.left - i.rcMonitor.left, mon.top - i.rcMonitor.top }; int hadIt = um != NULL; um = m; mon = i.rcMonitor; scaleOf = k; double q[3] = { mon.right - mon.left, mon.bottom - mon.top, k }; core_app("screen", 3, q); if (hadIt) core_app("scroll", 2, v);
}

/* ── floating windows: transparent, always on top, and clicks go through them ── */
typedef struct { HDC dc; HBITMAP b; void *px; int w, h, ve, x, y; } Layer; static Layer layers[4]; /* pet, dot, ball and companion */
static void placeAt(int i, int changed) {
  Layer *c = &layers[i]; Image im; double x, y; if (!core_layer(i >= 2 ? i + 1 : i, &im, &x, &y)) { if (c->ve) ShowWindow(vf[i], SW_HIDE); c->ve = 0; return; }
  if (c->w != im.w || c->h != im.h) { if (c->b) { DeleteDC(c->dc); DeleteObject(c->b); } BITMAPINFO b = { .bmiHeader = { sizeof(BITMAPINFOHEADER), im.w, -im.h, 1, 32, BI_RGB } }; c->dc = CreateCompatibleDC(NULL); c->b = CreateDIBSection(c->dc, &b, DIB_RGB_COLORS, &c->px, NULL, 0); SelectObject(c->dc, c->b); c->w = im.w; c->h = im.h; changed = 1; }
  POINT p = { mon.left + (int)x, mon.top + (int)y }, o = { 0, 0 }; if (!changed && c->ve && p.x == c->x && p.y == c->y) return; c->x = p.x; c->y = p.y; if (changed) { GdiFlush(); for (int f = 0; f < im.h; f++) memcpy((BYTE *)c->px + f * im.w * 4, im.px + f * im.step, im.w * 4); }
  SIZE s = { im.w, im.h }; BLENDFUNCTION bf = { AC_SRC_OVER, 0, i == 0 || i == 3 ? (BYTE)(core_number("fade") * 255) : 255, AC_SRC_ALPHA }; /* see-through while you type */ UpdateLayeredWindow(vf[i], NULL, &p, &s, c->dc, &o, 0, &bf, ULW_ALPHA); if (!c->ve) { ShowWindow(vf[i], SW_SHOWNOACTIVATE); c->ve = 1; }
}

/* ── what happens on the computer ──
 * Keyboard: Windows says when there was activity, so we know that you type but not what you type. Only a few
 * specific keys are checked (delete, arrows, volume, print screen, and Ctrl with S, F, Z, V or X).
 * Files: only the name and whether it's a folder. Nothing leaves this computer. */
static DWORD t_mousePos; static double t_short = -1e9; static void event(const char *q) { core_app_text("event", q); }
#define GOES_DOWN(k) (GetAsyncKeyState(k) & 0x8000)
static int rising_edge(int i, int k) { static unsigned char u[16]; int s = GetAsyncKeyState(k), v = !!(s & 0x8000), n = (v || s & 1) && !u[i]; u[i] = v; return n; }
static void keyboard(void) {
  static DWORD ult; static int mid; LASTINPUTINFO q = { .cbSize = sizeof q }; if (!GetLastInputInfo(&q)) return; int happened = ult && q.dwTime != ult && (LONG)(q.dwTime - t_mousePos) > 24; ult = q.dwTime;
  int ctrl = GOES_DOWN(VK_CONTROL), alt = GOES_DOWN(VK_MENU) || GOES_DOWN(VK_LWIN) || GOES_DOWN(VK_RWIN), b = rising_edge(0, VK_BACK) + rising_edge(1, VK_DELETE), g = rising_edge(2, 'S'), f = rising_edge(3, 'F'), z = rising_edge(4, 'Z'), v = rising_edge(5, 'V'), x = rising_edge(6, 'X');
  if (rising_edge(7, VK_SNAPSHOT)) event("screenshot"); if (rising_edge(8, VK_VOLUME_MUTE)) event("silence"); if (rising_edge(9, VK_VOLUME_UP) + rising_edge(10, VK_VOLUME_DOWN)) core_app("volume", 0, NULL);
  if (ctrl) { if (!alt) { if (g) event("save"); if (f) event("search"); if (z) event("undo"); if (v) event("paste"); if (x) t_short = clock_ms(); } mid = 0; return; } if (alt) return;
  double a[2] = { 0, b }; if (happened && !b && !GOES_DOWN(VK_BACK) && !GOES_DOWN(VK_LEFT) && !GOES_DOWN(VK_RIGHT) && !GOES_DOWN(VK_UP) && !GOES_DOWN(VK_DOWN) && !GOES_DOWN(VK_ESCAPE)) { mid++; a[0] = mid & 1; } /* each key reports twice: on press and on release */
  if (a[0] || a[1]) core_app("keystrokes", 2, a);
}
/* folders: one thread per folder waits for changes and reports them */
typedef struct { wchar_t route[MAX_PATH + 80]; int spot; } Vig; static Vig vig[4]; static const char *NOTICES[] = { "", "delete", "create", "folder", "download", "screenshot", "emptyTrash" };
static void notifies(const char *q) { for (int i = 1; q && i < 7; i++) if (!strcmp(q, NOTICES[i])) PostMessageW(guide, STEP, i, 0); }
static int emptied(const wchar_t *r) { wchar_t b[MAX_PATH + 90]; wsprintfW(b, L"%s\\*", r); WIN32_FIND_DATAW f; HANDLE h = FindFirstFileW(b, &f); if (h == INVALID_HANDLE_VALUE) return 0; int n = 0; do if (f.cFileName[0] == '$') n++; while (FindNextFileW(h, &f)); FindClose(h); return !n; }
static DWORD WINAPI watchDir(void *p) {
  Vig *v = p; static __declspec(thread) DWORD b[4096]; for (;;) {
    HANDLE h = CreateFileW(v->route, FILE_LIST_DIRECTORY, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, FILE_FLAG_BACKUP_SEMANTICS, NULL); if (h == INVALID_HANDLE_VALUE) { Sleep(20000); continue; } /* the recycle bin only exists once something has been deleted */
    DWORD n; while (ReadDirectoryChangesW(h, b, sizeof b, FALSE, FILE_NOTIFY_CHANGE_FILE_NAME | FILE_NOTIFY_CHANGE_DIR_NAME, &n, NULL, NULL)) {
      if (!n) continue; FILE_NOTIFY_INFORMATION *e = (void *)b; int removed = 0; char ant[700] = ""; for (;;) {
        wchar_t w[MAX_PATH + 1], r[MAX_PATH * 2 + 90]; int k = e->FileNameLength / 2; if (k > MAX_PATH) k = MAX_PATH; memcpy(w, e->FileName, k * 2); w[k] = 0; char u[700]; WideCharToMultiByte(CP_UTF8, 0, w, -1, u, sizeof u, NULL, NULL); u[699] = 0;
        if (v->spot == L_TRASH) { if (e->Action == FILE_ACTION_ADDED && ar_starts(u, "$r")) notifies("delete"); if (e->Action == FILE_ACTION_REMOVED) removed = 1; }
        else if (e->Action == FILE_ACTION_RENAMED_OLD_NAME) strcpy(ant, u);
        else if (e->Action == FILE_ACTION_ADDED || (e->Action == FILE_ACTION_RENAMED_NEW_NAME && ar_temp(ant) && v->spot == L_DOWNLOADS)) { /* renaming isn't creating, but a .crdownload getting its final name does mean the download finished */
          wsprintfW(r, L"%s\\%s", v->route, w); WIN32_FILE_ATTRIBUTE_DATA a; if (GetFileAttributesExW(r, GetFileExInfoStandard, &a)) { int car = !!(a.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY); if (!(a.dwFileAttributes & (FILE_ATTRIBUTE_HIDDEN | FILE_ATTRIBUTE_TEMPORARY)) && !(v->spot == L_DOWNLOADS && !car && !a.nFileSizeLow && !a.nFileSizeHigh)) notifies(ar_event(v->spot, u, car)); } }
        if (!e->NextEntryOffset) break; e = (void *)((BYTE *)e + e->NextEntryOffset); }
      if (removed) { Sleep(400); if (emptied(v->route)) notifies("emptyTrash"); }
    }
    CloseHandle(h); Sleep(3000);
  }
}
static void folders(void) {
  static const GUID downloads = { 0x374DE290, 0x123F, 0x4565, { 0x91, 0x64, 0x39, 0xC4, 0x92, 0x5E, 0x46, 0x7B } }; int n = 0; if (SUCCEEDED(SHGetFolderPathW(NULL, CSIDL_DESKTOPDIRECTORY, NULL, 0, vig[n].route))) vig[n++].spot = L_WORK; if (SUCCEEDED(SHGetFolderPathW(NULL, CSIDL_PERSONAL, NULL, 0, vig[n].route))) vig[n++].spot = L_WORK;
  PWSTR p = NULL; if (SUCCEEDED(SHGetKnownFolderPath(&downloads, 0, NULL, &p)) && p) { lstrcpynW(vig[n].route, p, MAX_PATH); vig[n++].spot = L_DOWNLOADS; } CoTaskMemFree(p);
  HANDLE k; BYTE b[200]; DWORD l; if (OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &k)) { if (GetTokenInformation(k, TokenUser, b, sizeof b, &l)) { SID *s = ((TOKEN_USER *)b)->User.Sid; wchar_t t[120]; int j = wsprintfW(t, L"S-%d-%d", s->Revision, s->IdentifierAuthority.Value[5]); for (int i = 0; i < s->SubAuthorityCount && j < 100; i++) j += wsprintfW(t + j, L"-%u", s->SubAuthority[i]); wchar_t w[MAX_PATH]; GetWindowsDirectoryW(w, MAX_PATH); wsprintfW(vig[n].route, L"%c:\\$Recycle.Bin\\%s", w[0], t); vig[n++].spot = L_TRASH; } CloseHandle(k); }
  for (int i = 0; i < n; i++) { HANDLE h = CreateThread(NULL, 65536, watchDir, &vig[i], 0, NULL); if (h) CloseHandle(h); }
}
static const IID ID_METER = { 0xC02216F6, 0x8C67, 0x4B5B, { 0x9D, 0x00, 0xD0, 0x08, 0xE7, 0x3E, 0x00, 0x64 } };
typedef struct Meter Meter; struct Meter { struct { HRESULT(STDMETHODCALLTYPE *QueryInterface)(Meter *, const IID *, void **); ULONG(STDMETHODCALLTYPE *AddRef)(Meter *); ULONG(STDMETHODCALLTYPE *Release)(Meter *); HRESULT(STDMETHODCALLTYPE *GetPeakValue)(Meter *, float *); } *v; }; /* IAudioMeterInformation */
static Meter *meter; static double t_med;
static void music(double t) { /* measures the volume coming out of the speaker: music is steady, speech has pauses */
  static int n, height, exists; if (!t_med || t - t_med > 30000) { t_med = t; if (meter) meter->v->Release(meter); meter = NULL; IMMDeviceEnumerator *e = NULL; IMMDevice *v = NULL; if (SUCCEEDED(CoCreateInstance(&CLSID_MMDeviceEnumerator, NULL, CLSCTX_ALL, &IID_IMMDeviceEnumerator, (void **)&e)) && SUCCEEDED(IMMDeviceEnumerator_GetDefaultAudioEndpoint(e, eRender, eMultimedia, &v))) IMMDevice_Activate(v, &ID_METER, CLSCTX_ALL, NULL, (void **)&meter); if (v) IMMDevice_Release(v); if (e) IMMDeviceEnumerator_Release(e); } if (!meter) return;
  float p = 0; if (FAILED(meter->v->GetPeakValue(meter, &p))) { meter->v->Release(meter); meter = NULL; p = 0; } height += p > .012; if (++n < 40) return; int si = exists ? height >= 18 : height >= 37; n = height = 0; if (si != exists) { exists = si; double q = si; core_app("music", 1, &q); } /* 40 samples = 5 seconds */
}
static int recording(void) { /* is any program using a microphone? Windows keeps a list of who is; nothing is listened to */
  IMMDeviceEnumerator *e = NULL; IMMDeviceCollection *l = NULL; UINT n = 0; int si = 0; if (FAILED(CoCreateInstance(&CLSID_MMDeviceEnumerator, NULL, CLSCTX_ALL, &IID_IMMDeviceEnumerator, (void **)&e))) return 0;
  if (SUCCEEDED(IMMDeviceEnumerator_EnumAudioEndpoints(e, eCapture, DEVICE_STATE_ACTIVE, &l))) IMMDeviceCollection_GetCount(l, &n);
  for (UINT i = 0; i < n && !si; i++) {
    IMMDevice *v = NULL; IAudioSessionManager2 *m = NULL; IAudioSessionEnumerator *s = NULL; int k = 0; if (FAILED(IMMDeviceCollection_Item(l, i, &v))) continue;
    if (SUCCEEDED(IMMDevice_Activate(v, &IID_IAudioSessionManager2, CLSCTX_ALL, NULL, (void **)&m)) && SUCCEEDED(IAudioSessionManager2_GetSessionEnumerator(m, &s))) IAudioSessionEnumerator_GetCount(s, &k);
    for (int j = 0; j < k && !si; j++) { IAudioSessionControl *c = NULL; AudioSessionState z = AudioSessionStateInactive; if (SUCCEEDED(IAudioSessionEnumerator_GetSession(s, j, &c))) { if (SUCCEEDED(IAudioSessionControl_GetState(c, &z)) && z == AudioSessionStateActive) si = 1; IAudioSessionControl_Release(c); } }
    if (s) IAudioSessionEnumerator_Release(s); if (m) IAudioSessionManager2_Release(m); IMMDevice_Release(v);
  }
  if (l) IMMDeviceCollection_Release(l); IMMDeviceEnumerator_Release(e); return si;
}
static BOOL CALLBACK counts(HWND v, LPARAM n) { if (v != va && IsWindowVisible(v) && !GetWindow(v, GW_OWNER) && GetWindowTextLengthW(v) && !(GetWindowLongW(v, GWL_EXSTYLE) & WS_EX_TOOLWINDOW)) (*(int *)n)++; return TRUE; }
static void every_tick(void) { /* power, battery, drives and the microphone */
  { static int mic, n; n = recording() ? n < 2 ? n + 1 : 2 : n ? n - 1 : 0; int v = n == 2 || (mic && n); if (v != mic) { mic = v; double q = v; core_app("mic", 1, &q); } } /* twice in a row, so a blip doesn't count */
  static int corr = -1, few, full = 1; static DWORD disc; SYSTEM_POWER_STATUS s; if (GetSystemPowerStatus(&s) && !(s.BatteryFlag & 128) && s.BatteryFlag != 255) { int c = s.ACLineStatus == 1, by = s.BatteryLifePercent; if (c && corr == 0) event("power"); corr = c; if (!c && by <= 20 && !few) { few = 1; event("battery"); } else if (c || (by > 25 && by <= 100)) few = 0; if (c && by >= 99 && by <= 100 && !full) { full = 1; event("done"); } else if (by < 95) full = 0; }
  { static int nv = -1; int n = 0; EnumWindows(counts, (LPARAM)&n); if (nv >= 0 && n != nv && clock_ms() - t_mine > 2500) event(n > nv ? "open" : "close"); nv = n; } /* how many windows there are, not which ones */
  { static wchar_t ut[100]; wchar_t w[100]; title(w, 100); if (lstrcmpW(w, ut)) { lstrcpyW(ut, w); tray(NIM_MODIFY); } }
  DWORD u = GetLogicalDrives(); if (disc && u & ~disc) event("usb"); disc = u;
}

/* ── settings ── */
static void show(HDC h) { Image im; if (!core_layer(2, &im, NULL, NULL)) return; BITMAPINFO b = { .bmiHeader = { sizeof(BITMAPINFOHEADER), im.step / 4, -im.h, 1, 32, BI_RGB } }; SetDIBitsToDevice(h, 0, 0, im.w, im.h, 0, 0, 0, im.h, im.px, &b, DIB_RGB_COLORS); }
static void opens(void) {
  if (!opened) {
    POINT p; GetCursorPos(&p); HMONITOR m = MonitorFromPoint(p, MONITOR_DEFAULTTONEAREST); MONITORINFO i = { .cbSize = sizeof i }; GetMonitorInfoW(m, &i); double k = scale_of(m), height = i.rcWork.bottom - i.rcWork.top - 60; if (680 * k > height) k = height / 680; core_app("open", 1, &k);
    RECT r = { 0, 0, (LONG)core_number("uiWidth"), (LONG)core_number("uiHeight") }; DWORD e = WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX; AdjustWindowRectEx(&r, e, FALSE, WS_EX_APPWINDOW); int w = r.right - r.left, h = r.bottom - r.top; SetWindowPos(va, NULL, i.rcWork.left + (i.rcWork.right - i.rcWork.left - w) / 2, i.rcWork.top + (i.rcWork.bottom - i.rcWork.top - h) / 2, w, h, SWP_NOZORDER | SWP_NOACTIVATE); opened = 1;
  }
  t_mine = clock_ms(); ShowWindow(va, IsIconic(va) ? SW_RESTORE : SW_SHOW); SetForegroundWindow(va); InvalidateRect(va, NULL, FALSE);
}
static LRESULT CALLBACK proc_settings(HWND v, UINT m, WPARAM w, LPARAM l) {
  double q[2] = { GET_X_LPARAM(l), GET_Y_LPARAM(l) };
  switch (m) {
    case WM_PAINT: { PAINTSTRUCT p; HDC h = BeginPaint(v, &p); if (opened) show(h); EndPaint(v, &p); return 0; }
    case WM_ERASEBKGND: return 1; case WM_CLOSE: closes(); return 0; case WM_DPICHANGED: return 0;
    case WM_LBUTTONDOWN: SetCapture(v); core_app("uiDown", 2, q); return 0; case WM_LBUTTONUP: ReleaseCapture(); core_app("uiUp", 2, q); return 0;
    case WM_MOUSEMOVE: core_app("uiMove", 2, q); core_app("uiHover", 2, q); return 0;
    case WM_SETCURSOR: if (LOWORD(l) == HTCLIENT) { int k = (int)core_number("uiHand"); SetCursor(k == 1 ? c_hand : k == 2 ? c_text : c_arrow); return TRUE; } break;
    case WM_KEYDOWN: { const char *t = w == VK_ESCAPE ? "escape" : w == VK_TAB ? (GetKeyState(VK_SHIFT) < 0 ? "backtab" : "tab") : w == VK_LEFT ? "lft" : w == VK_RIGHT ? "rgt" : w == VK_RETURN ? "enter" : w == VK_BACK ? "erase" : NULL; if (t) core_app_text("uiKey", t); return 0; }
    case WM_CHAR: { static wchar_t height; wchar_t c[3] = { (wchar_t)w, 0, 0 }; if (w < 32) return 0; if (IS_HIGH_SURROGATE(w)) { height = (wchar_t)w; return 0; } if (IS_LOW_SURROGATE(w)) { c[0] = height; c[1] = (wchar_t)w; } if (w == ' ') core_app_text("uiKey", "space"); char u[12]; WideCharToMultiByte(CP_UTF8, 0, c, -1, u, 12, NULL, NULL); core_app_text("uiText", u); return 0; }
  }
  return DefWindowProcW(v, m, w, l);
}

static void menu(void) {
  HMENU h = CreatePopupMenu(), s = CreatePopupMenu(); for (int i = 0; i < NMAS; i++) AppendMenuW(s, MF_STRING, M_PET + i, NAMES[i]); { wchar_t w[100]; title(w, 100); AppendMenuW(h, MF_STRING | MF_GRAYED, 0, w); char v[32]; core_text("newVersion", v, sizeof v); if (*v) { wchar_t q[32]; width8(v, q, 32); wsprintfW(w, L"Get version %s…", q); AppendMenuW(h, MF_STRING, M_UPDATE, w); } AppendMenuW(h, MF_SEPARATOR, 0, NULL); } AppendMenuW(h, MF_STRING, M_SETTINGS, L"Choose pet and settings…"); AppendMenuW(h, MF_POPUP, (UINT_PTR)s, L"Change pet"); AppendMenuW(h, MF_STRING | (paused ? MF_GRAYED : 0), M_QUIRK, L"Do its quirk"); AppendMenuW(h, MF_STRING | (paused ? MF_GRAYED : 0), M_TRICK, L"Do a trick"); AppendMenuW(h, MF_SEPARATOR, 0, NULL); { int g = MF_STRING | (paused ? MF_GRAYED : 0); AppendMenuW(h, g, M_BALL, L"Throw the ball"); AppendMenuW(h, g, M_EAT, L"Give it a treat"); AppendMenuW(h, g, M_CUDDLES, L"Cuddle it"); } AppendMenuW(h, MF_SEPARATOR, 0, NULL); AppendMenuW(h, MF_STRING | (core_number("quiet") ? MF_CHECKED : 0), M_QUIET, L"Quiet mode"); AppendMenuW(h, MF_STRING, M_PAUSE, paused ? L"Bring it back\tCtrl+Alt+M" : L"Send it to rest\tCtrl+Alt+M"); if (!paused) AppendMenuW(h, MF_STRING, M_NAP, L"Nap for 1 hour"); AppendMenuW(h, MF_STRING, M_QUIT, L"Quit"); SetMenuDefaultItem(h, M_SETTINGS, FALSE);
  POINT p; GetCursorPos(&p); SetForegroundWindow(guide); TrackPopupMenu(h, TPM_RIGHTBUTTON, p.x, p.y, 0, guide, NULL); PostMessageW(guide, WM_NULL, 0, 0); DestroyMenu(h);
}
static void raw(HRAWINPUT h) { /* mouse only: clicks and wheel, even when the app isn't in front */
  RAWINPUT r; UINT n = sizeof r; if (GetRawInputData(h, RID_INPUT, &r, &n, sizeof(RAWINPUTHEADER)) == (UINT)-1 || r.header.dwType != RIM_TYPEMOUSE) return; t_mousePos = GetMessageTime(); USHORT b = r.data.mouse.usButtonFlags; if (!b) return; if (paused) return;
  int k = b & RI_MOUSE_LEFT_BUTTON_DOWN ? 0 : b & RI_MOUSE_MIDDLE_BUTTON_DOWN ? 1 : b & RI_MOUSE_RIGHT_BUTTON_DOWN ? 2 : -1; if (k >= 0) { if (GetSystemMetrics(SM_SWAPBUTTON) && k != 1) k = 2 - k; POINT p; GetCursorPos(&p); double q[2] = { p.x - mon.left, p.y - mon.top }, v = k; core_app("move", 2, q); core_app("pointerDown", 1, &v); }
  if (b & (RI_MOUSE_LEFT_BUTTON_UP | RI_MOUSE_MIDDLE_BUTTON_UP | RI_MOUSE_RIGHT_BUTTON_UP)) core_app("pointerUp", 0, NULL); if (b & (RI_MOUSE_WHEEL | RI_MOUSE_HWHEEL)) { double v = -(SHORT)r.data.mouse.usButtonData / 3.; core_app("wheel", 1, &v); }
}
static LRESULT CALLBACK proc_guide(HWND v, UINT m, WPARAM w, LPARAM l) {
  if (m == TASKBAR && TASKBAR) { tray(NIM_ADD); return 0; } /* Explorer restarted */
  switch (m) {
    case WM_INPUT: raw((HRAWINPUT)l); break; case STEP: event(NOTICES[w < 7 ? w : 0]); return 0; case LATEST: core_app_text("latest", (char *)l); free((char *)l); return 0; case WM_CLIPBOARDUPDATE: { static double u; double t = clock_ms(); if (t - u > 400) event(t - t_short < 900 ? "cut" : "copy"); u = t; t_short = -1e9; return 0; } case OPEN_SETTINGS: opens(); return 0; case WM_HOTKEY: restBreak(); return 0;
    case NOTICE_TRAY: if (LOWORD(l) == WM_LBUTTONUP) opens(); else if (LOWORD(l) == NIN_BALLOONUSERCLICK) get_update(); else if (LOWORD(l) == WM_RBUTTONUP || LOWORD(l) == WM_CONTEXTMENU) menu(); return 0;
    case WM_COMMAND: { int k = LOWORD(w); if (k == M_SETTINGS) opens(); else if (k == M_PAUSE) restBreak(); else if (k == M_NAP) nap(); else if (k == M_UPDATE) get_update(); else if (k == M_QUIET) { double q = !core_number("quiet"); core_app("setQuiet", 1, &q); } else if (k == M_QUIT) outside = 1; else if (k == M_QUIRK) core_app_text("play", "quirk"); else if (k == M_BALL) core_app_text("play", "ball"); else if (k == M_EAT) core_app_text("play", "eat"); else if (k == M_CUDDLES) core_app_text("play", "cuddles"); else if (k == M_TRICK) core_app_text("play", "trick"); else if (k >= M_PET && k < M_PET + NMAS) { double i = k - M_PET; core_app("choose", 1, &i); } return 0; }
    case WM_DISPLAYCHANGE: case WM_SETTINGCHANGE: { POINT p; GetCursorPos(&p); screen(p, 1); break; } case WM_ENDSESSION: if (w) { arrow(1); outside = 1; } return 0; case WM_CLOSE: outside = 1; return 0;
  }
  return DefWindowProcW(v, m, w, l);
}
static LONG WINAPI on_crash(EXCEPTION_POINTERS *e) { (void)e; if (covered) mag_ve(TRUE); return EXCEPTION_CONTINUE_SEARCH; }

int WINAPI wWinMain(HINSTANCE i, HINSTANCE a, PWSTR order, int s) {
  (void)a; (void)s; inst = i; int silent = wcsstr(order, L"--silent") != NULL; HANDLE u = CreateMutexW(NULL, FALSE, L"PetCursorSingle"); if (u && GetLastError() == ERROR_ALREADY_EXISTS) { HWND o = FindWindowW(CLASS, NULL); if (o) { AllowSetForegroundWindow(ASFW_ANY); PostMessageW(o, OPEN_SETTINGS, 0, 0); } return 0; }
  QueryPerformanceFrequency(&freq); { typedef BOOL(WINAPI * F)(HANDLE); F f = (F)takeOut(L"user32.dll", "SetProcessDpiAwarenessContext"); if (!f || !f((HANDLE)-4)) SetProcessDPIAware(); } dpi_mon = (DpiMon)takeOut(L"shcore.dll", "GetDpiForMonitor"); dwm_flush = (Flush)takeOut(L"dwmapi.dll", "DwmFlush");
  { MagFn f = (MagFn)takeOut(L"magnification.dll", "MagInitialize"); mag_ve = (MagVe)takeOut(L"magnification.dll", "MagShowSystemCursor"); mag_ok = f && mag_ve && !takeOut(L"ntdll.dll", "wine_get_version") && f(); } /* Wine doesn't have it */ SetUnhandledExceptionFilter(on_crash);
  wchar_t c[MAX_PATH]; if (FAILED(SHGetFolderPathW(NULL, CSIDL_APPDATA, NULL, 0, c))) lstrcpyW(c, L"."); wsprintfW(file, L"%s\\Pet Cursor", c); CreateDirectoryW(file, NULL); lstrcatW(file, L"\\settings.json");
  static char aj[8192]; HANDLE f = CreateFileW(file, GENERIC_READ, FILE_SHARE_READ, NULL, OPEN_EXISTING, 0, NULL); if (f != INVALID_HANDLE_VALUE) { DWORD n = 0; ReadFile(f, aj, sizeof aj - 1, &n, NULL); aj[n] = 0; CloseHandle(f); }
  BOOL animates = TRUE; SystemParametersInfoW(SPI_GETCLIENTAREAANIMATION, 0, &animates, 0); DWORD light = 1, nb = 4; RegGetValueW(HKEY_CURRENT_USER, L"Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize", L"AppsUseLightTheme", RRF_RT_REG_DWORD, NULL, &light, &nb);
  POINT p; GetCursorPos(&p); double k = scale_of(MonitorFromPoint(p, MONITOR_DEFAULTTONEAREST)); if (!core_start(aj, k, GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN), !animates, !light)) { MessageBoxW(NULL, L"Your pet couldn't be opened.", L"Pet Cursor", MB_ICONERROR); return 1; } { double v = has_login_item(); core_app("setStartup", 1, &v); }
  c_hand = LoadCursorW(NULL, (LPCWSTR)IDC_HAND); c_text = LoadCursorW(NULL, (LPCWSTR)IDC_IBEAM); c_arrow = LoadCursorW(NULL, (LPCWSTR)IDC_ARROW); c_waiting = LoadCursorW(NULL, (LPCWSTR)IDC_WAIT); c_starting = LoadCursorW(NULL, (LPCWSTR)IDC_APPSTARTING); TASKBAR = RegisterWindowMessageW(L"TaskbarCreated");
  HICON ic = LoadIconW(inst, MAKEINTRESOURCEW(1)); WNDCLASSEXW w = { .cbSize = sizeof w }; w.hInstance = inst; w.hIcon = ic; w.lpfnWndProc = proc_guide; w.lpszClassName = CLASS; RegisterClassExW(&w); w.lpfnWndProc = DefWindowProcW; w.lpszClassName = L"PetCursorLayer"; RegisterClassExW(&w); w.lpfnWndProc = proc_settings; w.lpszClassName = L"PetCursorSettings"; w.hCursor = NULL; RegisterClassExW(&w);
  guide = CreateWindowExW(0, CLASS, L"Pet Cursor", WS_POPUP, 0, 0, 0, 0, NULL, NULL, inst, NULL); va = CreateWindowExW(WS_EX_APPWINDOW, L"PetCursorSettings", L"Pet Cursor", WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX, 0, 0, 100, 100, NULL, NULL, inst, NULL);
  for (int j = 0; j < 4; j++) vf[j] = CreateWindowExW(WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, L"PetCursorLayer", L"Pet", WS_POPUP, 0, 0, 8, 8, NULL, NULL, inst, NULL);
  RAWINPUTDEVICE r = { 1, 2, RIDEV_INPUTSINK, guide }; RegisterRawInputDevices(&r, 1, sizeof r); CoInitializeEx(NULL, COINIT_APARTMENTTHREADED); AddClipboardFormatListener(guide); folders(); RegisterHotKey(guide, 1, MOD_CONTROL | MOD_ALT | MOD_NOREPEAT, 'M'); tray(NIM_ADD); mon = (RECT){ 0, 0, GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN) }; screen(p, 1); arrange(); if (!silent) opens();
  timeBeginPeriod(1); double prox = clock_ms(), pointerUp = 0; HCURSOR uc = NULL; POINT ult = { -99999, 0 }; 
  int loops = 0, frames = 0; double each = clock_ms(), spent = 0; const int debug = getenv("PET_DEBUG") != NULL;
  while (!outside) {
    loops++; if (debug && clock_ms() - each > 2000) { char q[120]; sprintf(q, "loops %d frames %d engine %.1f ms", loops / 2, frames / 2, frames ? spent / frames : 0); system_log(q); loops = frames = 0; spent = 0; each = clock_ms(); }
    MSG m; while (PeekMessageW(&m, NULL, 0, 0, PM_REMOVE)) { if (m.message == WM_QUIT) outside = 1; TranslateMessage(&m); DispatchMessageW(&m); }
    double t = clock_ms(); if (t < prox - .5) { POINT q; GetCursorPos(&q); if (paused || (q.x == ult.x && q.y == ult.y)) { DWORD e = (DWORD)(prox - t); if (e > 16) e = 16; MsgWaitForMultipleObjects(0, NULL, FALSE, e < 1 ? 1 : e, QS_ALLINPUT); continue; } }
    { static double lk; if (t > lk) { lk = t + 500; look_around(); } }
    if (!paused) {
      POINT q; if (GetCursorPos(&q) && (q.x != ult.x || q.y != ult.y)) { screen(q, 0); ult = q; double v[2] = { q.x - mon.left, q.y - mon.top }; core_app("move", 2, v); }
      CURSORINFO ci = { .cbSize = sizeof ci }; if (GetCursorInfo(&ci) && ci.hCursor != uc) { uc = ci.hCursor; double v = uc == c_hand ? 1 : uc == c_text ? 2 : 0, es = uc == c_waiting || uc == c_starting; static double ue; core_app("mode", 1, &v); if (es != ue) { ue = es; core_app("waiting", 1, &es); } }
      keyboard(); { static double tm, tr; if (t > tm) { tm = t + 125; music(t); } if (t > tr) { tr = t + 1500; every_tick(); } }
    }
    double g0 = clock_ms(); int b = core_frame(t); frames++; spent += clock_ms() - g0; if (!paused) { placeAt(0, b & 1); placeAt(1, b & 2); if (layers[2].ve || b & 8) placeAt(2, b & 8); if (layers[3].ve || b & 16) placeAt(3, b & 16); static int ud; int del = layers[3].ve && core_number("friendInFront"); if (t > pointerUp || del != ud) { ud = del; pointerUp = t + 500; const int order[4] = { 2, del ? 0 : 3, del ? 3 : 0, 1 }; for (int o = 0; o < 4; o++) { int j = order[o]; if (layers[j].ve) SetWindowPos(vf[j], HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER | SWP_NOSENDCHANGING); } } } else layers[0].ve = layers[1].ve = layers[2].ve = layers[3].ve = 0;
    if (opened && b & 4 && !IsIconic(va)) { HDC h = GetDC(va); show(h); ReleaseDC(va, h); }
    double ri = paused && !opened ? 6 : opened ? 1 : core_number("rhythm"); prox += 1000. / 60 * ri; t = clock_ms(); if (prox < t) prox = t;
    if (ri == 1 && dwm_flush && !paused) { static double uc2; static int bad; for (int n = 0; n < 4; n++) { double q = clock_ms(); if (dwm_flush()) break; if (clock_ms() - q < .25) bad++; else if (bad) bad--; if (clock_ms() - uc2 >= 11) break; } if (bad > 30) dwm_flush = NULL; uc2 = clock_ms(); if (dwm_flush) prox = uc2; } /* in step with the screen */
  }
  arrow(1); tray(NIM_DELETE); PlaySoundW(NULL, NULL, 0); timeEndPeriod(1); return 0;
}
