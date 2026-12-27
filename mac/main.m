// Pet Cursor for Mac.
// A transparent window on top of everything draws the pet; the real mouse is read from the system.
// It knows that you type, but not what you type; it looks at file names, never at contents; and it only goes online once a week, to read the number of the latest version.
#ifndef NO_SDK
#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
#import <CoreAudio/CoreAudio.h>
#import <Carbon/Carbon.h>
#else
#import "mini.h"
#endif
#ifndef NO_SDK
#import <CoreServices/CoreServices.h>
#import <ServiceManagement/ServiceManagement.h>
#endif
#import <dlfcn.h>
#import <sys/stat.h>
#import <time.h>
#import <stdlib.h>
#include "files.h"

static NSString *const kSettings = @"settings", *const kNewest = @"newestVersion", *const kChecked = @"checkedForUpdates";
static NSString *const kUpdateURL = @"https://seanluis.github.io/pets/version.txt", *const kUpdatePage = @"https://seanluis.github.io/pets/#getIt";

@interface Pet : NSObject <NSApplicationDelegate, WKNavigationDelegate, WKScriptMessageHandler> {
  NSWindow *cape, *panel;
  WKWebView *scene, *settings;
  NSStatusItem *item;
  NSMenuItem *pauseItem, *napItem, *titleItem, *quietItem, *updateItem;
  NSRect frameBox;
  NSPoint lastPt;
  double wheel;
  BOOL list, paused, wantsHidden, hidden, gameMode, resting, away, ignored, updates;
  int times;
  NSString *mode, *spots[4];
  id activity;
  uint32_t keystrokes;
  NSInteger copyCount;
  double tShort;
  time_t napEnds, askAt;
}
- (void)toggleRestPause;
@end

@implementation Pet

// ───── windows ─────
- (NSURL *)resource:(NSString *)name {
  return [[NSBundle mainBundle] URLForResource:name withExtension:@"html"];
}

- (WKWebView *)webWith:(NSRect)r transparent:(BOOL)transparent {
  WKWebViewConfiguration *c = [[WKWebViewConfiguration alloc] init];
  [[c userContentController] addScriptMessageHandler:self name:@"app"];
  NSString *saved = [[NSUserDefaults standardUserDefaults] stringForKey:kSettings];
  NSString *typeface = [NSString stringWithFormat:@"window.SETTINGS=%@;window.START_AT_LOGIN=%d;window.PAUSED=%d;window.LATEST='%@';", saved ? saved : @"null", [self loginItemState], paused, [self latest]];
  WKUserScript *s = [[WKUserScript alloc] initWithSource:typeface injectionTime:0 forMainFrameOnly:YES];
  [[c userContentController] addUserScript:s];
  [c setMediaTypesRequiringUserActionForPlayback:0];
  WKWebView *w = [[WKWebView alloc] initWithFrame:r configuration:c];
  [w setAutoresizingMask:2 | 16];
  [w setNavigationDelegate:self];
  if (transparent) {
    @try { [w setValue:[NSNumber numberWithBool:NO] forKey:@"drawsBackground"]; } @catch (id e) { }
  }
  return w;
}

- (void)open:(WKWebView *)w page:(NSString *)name {
  NSURL *u = [self resource:name];
  if (u) [w loadFileURL:u allowingReadAccessToURL:[u URLByDeletingLastPathComponent]];
}

- (void)createLayer {
  frameBox = [self screenOf:[NSEvent mouseLocation]];
  cape = [[NSWindow alloc] initWithContentRect:frameBox styleMask:0 backing:2 defer:NO];
  [cape setReleasedWhenClosed:NO];
  [cape setOpaque:NO];
  [cape setBackgroundColor:[NSColor clearColor]];
  [cape setHasShadow:NO];
  [cape setIgnoresMouseEvents:YES];
  [cape setLevel:1001];                                              // above the screen saver and the menus
  [cape setCollectionBehavior:(1 << 0) | (1 << 4) | (1 << 6) | (1 << 8)]; // every desktop and full-screen app
  NSRect r = frameBox; r.origin.x = 0; r.origin.y = 0;
  scene = [self webWith:r transparent:YES];
  [cape setContentView:scene];
  [cape setFrame:frameBox display:YES];
  [self open:scene page:@"scene"];
  [cape orderFrontRegardless];
}

- (void)showPanel {
  if (!panel) {
    NSRect r; r.origin.x = 0; r.origin.y = 0; r.size.width = 940; r.size.height = 750;
    panel = [[NSWindow alloc] initWithContentRect:r styleMask:1 | 2 | 4 | (1 << 15) backing:2 defer:NO];
    [panel setReleasedWhenClosed:NO];
    [panel setTitle:@"Pet Cursor"];
    [panel setTitlebarAppearsTransparent:YES];
    [panel setTitleVisibility:1];
    settings = [self webWith:r transparent:NO];
    [panel setContentView:settings];
    [self open:settings page:@"settings"];
    [panel center];
  }
  [NSApp activateIgnoringOtherApps:YES];
  [panel makeKeyAndOrderFront:nil];
}

// ───── screens and mouse ─────
static BOOL inside(NSPoint p, NSRect r) {
  return p.x >= r.origin.x && p.y >= r.origin.y && p.x <= r.origin.x + r.size.width && p.y <= r.origin.y + r.size.height;
}

- (NSRect)screenOf:(NSPoint)p {
  NSArray *every = [NSScreen screens];
  for (NSUInteger i = 0; i < [every count]; i++) { NSRect r = [(NSScreen *)[every objectAtIndex:i] frame]; if (inside(p, r)) return r; }
  return [[NSScreen mainScreen] frame];
}

- (void)js:(NSString *)snippet { [scene evaluateJavaScript:snippet completionHandler:nil]; }

- (void)adjustScreen:(NSPoint)p {
  NSRect n = [self screenOf:p];
  if (n.origin.x == frameBox.origin.x && n.origin.y == frameBox.origin.y && n.size.width == frameBox.size.width && n.size.height == frameBox.size.height) return;
  double dx = frameBox.origin.x - n.origin.x, dy = (n.origin.y + n.size.height) - (frameBox.origin.y + frameBox.size.height);
  frameBox = n;
  [cape setFrame:frameBox display:YES];
  if (list) [self js:[NSString stringWithFormat:@"app.scroll(%.1f,%.1f)", dx, dy]];
}

- (void)heartbeat:(NSTimer *)t {
  if (!list || paused) return;
  static int spin; if (t && ++spin % 3 == 0) [self keyboard];
  NSPoint p = [NSEvent mouseLocation];
  if (p.x != lastPt.x || p.y != lastPt.y) {
    lastPt = p;
    if (!inside(p, frameBox)) [self adjustScreen:p];
    [self js:[NSString stringWithFormat:@"app.move(%.1f,%.1f)", p.x - frameBox.origin.x, frameBox.origin.y + frameBox.size.height - p.y]];
  }
  if (wheel != 0) { [self js:[NSString stringWithFormat:@"app.wheel(%.1f)", wheel]]; wheel = 0; }
}

- (void)evt:(NSEvent *)e {
  if (!list || paused) return;
  NSUInteger kind = [e type];
  if (kind == 1 || kind == 3 || kind == 25) {
    lastPt.x = -99999; [self heartbeat:nil];                            // first the exact position, then the click
    [self js:[NSString stringWithFormat:@"app.pointerDown(%d)", kind == 1 ? 0 : kind == 3 ? 2 : 1]];
  } else if (kind == 2 || kind == 4 || kind == 26) {
    [self js:@"app.pointerUp()"];
  } else if (kind == 22) {
    double d = [e scrollingDeltaY]; if (d == 0) d = [e scrollingDeltaX];
    wheel -= [e hasPreciseScrollingDeltas] ? d : d * 12;
  }
}

- (void)watchMouse {
  NSUInteger m = (1ull << 1) | (1ull << 2) | (1ull << 3) | (1ull << 4) | (1ull << 22) | (1ull << 25) | (1ull << 26);
  [[NSEvent addGlobalMonitorForEventsMatchingMask:m handler:^(NSEvent *e) { [self evt:e]; }] retain];
  [[NSEvent addLocalMonitorForEventsMatchingMask:m handler:^NSEvent *(NSEvent *e) { [self evt:e]; return e; }] retain];
  NSTimer *t = [NSTimer timerWithTimeInterval:1.0 / 100 target:self selector:@selector(heartbeat:) userInfo:nil repeats:YES];
  [[NSRunLoop mainRunLoop] addTimer:t forMode:@"kCFRunLoopCommonModes"];
  NSTimer *v = [NSTimer timerWithTimeInterval:0.12 target:self selector:@selector(lookout:) userInfo:nil repeats:YES];
  [[NSRunLoop mainRunLoop] addTimer:v forMode:@"kCFRunLoopCommonModes"];
}

// ───── the system arrow ─────
/* macOS only lets the frontmost app hide the cursor. This property, which Apple doesn't
 * document, allows it in the background too. If it ever goes away, the arrow simply
 * stays visible. When the app closes, the system brings it back by itself. */
static BOOL allowInBackground(void) {
  static int finished = 0; if (finished) return finished > 0;
  int (*connFn)(void) = dlsym(RTLD_DEFAULT, "_CGSDefaultConnection"); if (!connFn) connFn = dlsym(RTLD_DEFAULT, "CGSMainConnectionID");
  int (*setIt)(int, int, CFStringRef, CFTypeRef) = dlsym(RTLD_DEFAULT, "CGSSetConnectionProperty");
  if (!connFn || !setIt) { finished = -1; return NO; }
  int c = connFn(); setIt(c, c, (CFStringRef)@"SetsCursorInBackground", (CFTypeRef)[NSNumber numberWithBool:YES]);
  finished = 1; return YES;
}

- (void)arrow {
  BOOL hideArrow = wantsHidden && list && !paused;
  if (hideArrow && !hidden && allowInBackground()) { hidden = YES; times = 1; CGDisplayHideCursor(CGMainDisplayID()); }
  else if (!hideArrow && hidden) { hidden = NO; for (int i = 0; i < times; i++) CGDisplayShowCursor(CGMainDisplayID()); times = 0; }
}

- (void)lookout:(NSTimer *)t {
  static int k; if (list && ++k % 4 == 0) [self lookAround];
  if (!list || paused) return;
  if (hidden && times < 60 && CGCursorIsVisible()) { times++; CGDisplayHideCursor(CGMainDisplayID()); } // some app showed it again
  NSString *m = @"";
  if ([NSCursor respondsToSelector:@selector(currentSystemCursor)]) {
    NSCursor *c = [NSCursor currentSystemCursor];
    if ([self cursor:c matches:[NSCursor IBeamCursor]]) m = @"text"; else if ([self cursor:c matches:[NSCursor pointingHandCursor]]) m = @"click";
  }
  [self pollTick];
  if (![m isEqualToString:mode]) { mode = m; [self js:[NSString stringWithFormat:@"app.mode('%@')", m]]; }
}

- (BOOL)cursor:(NSCursor *)a matches:(NSCursor *)b {
  if (!a || !b) return NO;
  NSPoint p = [a hotSpot], q = [b hotSpot]; NSSize s = [[a image] size], t = [[b image] size];
  return fabs(p.x - q.x) < .6 && fabs(p.y - q.y) < .6 && fabs(s.width - t.width) < .6 && fabs(s.height - t.height) < .6;
}

// ───── messages from the pages ─────
- (void)userContentController:(WKUserContentController *)c didReceiveScriptMessage:(WKScriptMessage *)msg {
  NSDictionary *d = [msg body];
  if (![d isKindOfClass:[NSDictionary class]]) return;
  NSString *t = [d objectForKey:@"t"]; NSString *json = [d objectForKey:@"json"]; BOOL v = [[d objectForKey:@"v"] boolValue];
  NSString *title = [d objectForKey:@"title"]; if ([title isKindOfClass:[NSString class]]) [titleItem setTitle:title]; // "Luna: baby, day 3"
  if ([d objectForKey:@"game"]) { gameMode = [[d objectForKey:@"game"] boolValue]; [quietItem setState:[[d objectForKey:@"quiet"] boolValue] ? 1 : 0]; updates = [[d objectForKey:@"updates"] boolValue]; [self showUpdate]; }
  if ([t isEqualToString:@"list"]) { list = YES; wantsHidden = v; lastPt.x = -99999; [self heartbeat:nil]; [self arrow]; [self step:nil]; }
  else if ([t isEqualToString:@"update"] && json) [self js:[NSString stringWithFormat:@"app.update(%@)", json]];
  else if ([t isEqualToString:@"save"] && json) {
    [[NSUserDefaults standardUserDefaults] setObject:json forKey:kSettings];
    wantsHidden = v; [self arrow];
    if (settings) [settings evaluateJavaScript:[NSString stringWithFormat:@"window.receive&&receive(%@)", json] completionHandler:nil];
  }
  else if ([t isEqualToString:@"play"] && json) [self js:[NSString stringWithFormat:@"app.play(%@)", json]];
  else if ([t isEqualToString:@"startAtLogin"]) { int r = [self setLoginItem:v]; [settings evaluateJavaScript:[NSString stringWithFormat:@"window.startAtLogin&&startAtLogin(%d)", r] completionHandler:nil]; }
  else if ([t isEqualToString:@"restBreak"]) [self toggleRestPause];
  else if ([t isEqualToString:@"nap"]) [self nap:nil];
  else if ([t isEqualToString:@"getUpdate"]) [self getUpdate:nil];
  else if ([t isEqualToString:@"close"]) [panel orderOut:nil];
}

- (void)webViewWebContentProcessDidTerminate:(WKWebView *)w {        // if the page crashes, bring the arrow back and reload it
  if (w == scene) { list = NO; [self arrow]; [self open:scene page:@"scene"]; } else [self open:settings page:@"settings"];
}

// ───── open at login (macOS 13 or newer) ─────
- (id)loginService {
  dlopen("/System/Library/Frameworks/ServiceManagement.framework/ServiceManagement", RTLD_LAZY);
  Class k = NSClassFromString(@"SMAppService");
  return k ? [k mainAppService] : nil;
}
- (int)loginItemState { id s = [self loginService]; return s ? ([(SMAppService *)s status] == 1 ? 1 : 0) : -1; }
- (int)setLoginItem:(BOOL)si {
  id s = [self loginService]; if (!s) return -1;
  NSError *e = nil; if (si) [(SMAppService *)s registerAndReturnError:&e]; else [(SMAppService *)s unregisterAndReturnError:&e];
  return [self loginItemState];
}

// ───── menu bar ─────
- (void)choose:(NSMenuItem *)m { [self js:[NSString stringWithFormat:@"app.update({pet:'%@'})", [m representedObject]]]; }
- (void)quirk:(id)m { [self js:@"app.play('quirk')"]; }
- (void)ball:(id)m { [self js:@"app.play('ball')"]; }
- (void)eat:(id)m { [self js:@"app.play('eat')"]; }
- (void)petIt:(id)m { [self js:@"app.play('cuddles')"]; }
- (void)trick:(id)m { [self js:@"app.play('trick')"]; }
- (void)quiet:(id)m { [self js:@"app.update({quiet:!app.quiet})"]; }
- (void)quit:(id)m { [NSApp terminate:nil]; }
- (void)restBreak:(id)m { [self toggleRestPause]; }
- (void)seePanel:(id)m { [self showPanel]; }

/* Two reasons to be out of the way: you sent it to rest (for a while or until you say so), or a game, a movie or some slides fill the screen (game mode).
 * The shortcut always wins. */
- (void)toggleRestPause { napEnds = 0; if (paused) { resting = NO; ignored = away; } else resting = YES; [self settle]; }

- (void)nap:(id)m { const char *s = getenv("PET_NAP"); napEnds = time(NULL) + (s ? atoi(s) : 3600); resting = YES; [self settle]; } // by the wall clock, so it also counts while the Mac sleeps

- (void)lookAround { // twice in a row, so a passing window doesn't count
  if (napEnds && time(NULL) >= napEnds) { napEnds = 0; resting = NO; }
  static int seen; seen = gameMode && [self fullScreen] ? seen + 1 : 0; if (!seen) ignored = NO; away = seen > 1; [self settle];
  if (updates && !paused && time(NULL) >= askAt) [self askLatest];
}

// ───── new versions ─────
/* Once a week it reads a one-line file on the project's website that says which version is the latest. It only tells you: nothing is downloaded or installed. */
- (NSString *)latest { // the newer version, or nothing
  NSString *v = [[NSUserDefaults standardUserDefaults] stringForKey:kNewest], *mine = [[[NSBundle mainBundle] infoDictionary] objectForKey:@"CFBundleShortVersionString"];
  return updates && v && mine && [mine compare:v options:64] == -1 ? v : @""; // 64: compares the numbers, so 8.10 comes after 8.9
}

- (void)askLatest {
  time_t now = time(NULL), last = (time_t)[[[NSUserDefaults standardUserDefaults] stringForKey:kChecked] doubleValue], week = 7 * 86400; if (last <= now && now - last < week) { askAt = last + week; return; }
  askAt = now + 3600; // with no connection, it tries again in an hour
  const char *e = getenv("PET_UPDATE_URL"); NSURL *u = [NSURL URLWithString:e ? [NSString stringWithFormat:@"%s", e] : kUpdateURL]; NSMutableURLRequest *q = [NSMutableURLRequest requestWithURL:u]; [q setValue:@"PetCursor" forHTTPHeaderField:@"User-Agent"]; [q setTimeoutInterval:20];
  NSURLSession *s = [NSURLSession sessionWithConfiguration:[NSURLSessionConfiguration ephemeralSessionConfiguration]]; // no cookies, nothing kept
  [[s dataTaskWithRequest:q completionHandler:^(NSData *d, NSURLResponse *r, NSError *x) {
    char v[17] = ""; NSUInteger n = [d length]; if (!d || x || [(NSHTTPURLResponse *)r statusCode] != 200 || !n || n > 16) return; [d getBytes:v length:n]; v[strcspn(v, "\r\n")] = 0;
    if (v[0] < '0' || v[0] > '9' || !strchr(v, '.') || v[strspn(v, "0123456789.")]) return; NSString *t = [[NSString stringWithFormat:@"%s", v] retain];
    dispatch_async(dispatch_get_main_queue(), ^{ NSUserDefaults *k = [NSUserDefaults standardUserDefaults]; [k setObject:t forKey:kNewest]; [k setObject:[NSString stringWithFormat:@"%ld", (long)time(NULL)] forKey:kChecked]; [t release]; [self showUpdate]; });
  }] resume];
  [s finishTasksAndInvalidate];
}

- (void)showUpdate { // a dot next to the paw, a line in its menu and a button in the settings
  NSString *v = [self latest]; BOOL any = ![v isEqualToString:@""];
  if (any) [updateItem setTitle:[NSString stringWithFormat:@"Get version %@…", v]]; [updateItem setHidden:!any];
  static BOOL dot; if (any != dot) { dot = any; [[item button] setImagePosition:any ? 2 : 1]; [[item button] setTitle:any ? @"•" : @""]; }
  if (settings) [settings evaluateJavaScript:[NSString stringWithFormat:@"window.latest&&latest('%@')", v] completionHandler:nil];
}
- (void)getUpdate:(id)m { [[NSWorkspace sharedWorkspace] openURL:[NSURL URLWithString:kUpdatePage]]; }

- (void)settle {
  BOOL p = resting || (away && !ignored); if (p == paused) return;
  paused = p;
  [self arrow];
  if (paused) [cape orderOut:nil]; else { lastPt.x = -99999; [cape orderFrontRegardless]; }
  [pauseItem setTitle:paused ? @"Bring it back" : @"Send it to rest"]; [napItem setHidden:paused];
  [[item button] setAppearsDisabled:paused];
  if (settings) [settings evaluateJavaScript:[NSString stringWithFormat:@"window.paused&&paused(%d)", paused] completionHandler:nil];
}

- (NSMenuItem *)option:(NSString *)title perform:(SEL)a keypress:(NSString *)k en:(NSMenu *)m {
  NSMenuItem *i = [[NSMenuItem alloc] initWithTitle:title action:a keyEquivalent:k]; [i setTarget:self]; [m addItem:i]; return i;
}

- (void)createMenu {
  item = [[[NSStatusBar systemStatusBar] statusItemWithLength:-1] retain];
  NSImage *im = [NSImage imageWithSystemSymbolName:@"pawprint.fill" accessibilityDescription:@"Pet Cursor"];
  if (im) { [im setTemplate:YES]; [[item button] setImage:im]; } else [[item button] setTitle:@"Pet"];
  NSMenu *m = [[NSMenu alloc] initWithTitle:@""], *sub = [[NSMenu alloc] initWithTitle:@""];
  NSArray *k = [NSArray arrayWithObjects:@"capybara", @"dog", @"axolotl", @"cat", @"rabbit", @"fox", @"panda", @"raccoon", @"sheep", @"dragon", @"penguin", @"duck", @"koala", @"hedgehog", @"turtle", @"alpaca", @"tiger", @"unicorn", @"frog", @"hamster", @"kangaroo", @"otter", @"sloth", @"toucan", @"anteater", @"marmoset", @"armadillo", @"jaguar", @"chameleon", @"octopus", @"dino", nil];
  NSArray *n = [NSArray arrayWithObjects:@"Capybara", @"Caramel dog", @"Axolotl", @"Cat", @"Rabbit", @"Fox", @"Panda", @"Raccoon", @"Sheep", @"Dragon", @"Penguin", @"Duck", @"Koala", @"Hedgehog", @"Turtle", @"Alpaca", @"Tiger", @"Unicorn", @"Frog", @"Hamster", @"Kangaroo", @"Otter", @"Sloth", @"Toucan", @"Anteater", @"Marmoset", @"Armadillo", @"Jaguar", @"Chameleon", @"Octopus", @"Dinosaur", nil];
  for (NSUInteger i = 0; i < [k count]; i++) [[self option:[n objectAtIndex:i] perform:@selector(choose:) keypress:@"" en:sub] setRepresentedObject:[k objectAtIndex:i]];
  titleItem = [self option:@"Pet Cursor" perform:nil keypress:@"" en:m]; updateItem = [self option:@"" perform:@selector(getUpdate:) keypress:@"" en:m]; [updateItem setHidden:YES]; [m addItem:[NSMenuItem separatorItem]];
  [[self option:@"Change pet" perform:nil keypress:@"" en:m] setSubmenu:sub];
  [self option:@"Do its quirk" perform:@selector(quirk:) keypress:@"" en:m];
  [self option:@"Do a trick" perform:@selector(trick:) keypress:@"" en:m];
  [m addItem:[NSMenuItem separatorItem]];
  [self option:@"Throw the ball" perform:@selector(ball:) keypress:@"" en:m];
  [self option:@"Give it a treat" perform:@selector(eat:) keypress:@"" en:m];
  [self option:@"Cuddle it" perform:@selector(petIt:) keypress:@"" en:m];
  [m addItem:[NSMenuItem separatorItem]];
  [self option:@"Customize…" perform:@selector(seePanel:) keypress:@"," en:m];
  [m addItem:[NSMenuItem separatorItem]];
  quietItem = [self option:@"Quiet mode" perform:@selector(quiet:) keypress:@"" en:m];
  pauseItem = [self option:@"Send it to rest" perform:@selector(restBreak:) keypress:@"m" en:m];
  [pauseItem setKeyEquivalentModifierMask:(1 << 18) | (1 << 19) | (1 << 20)];
  napItem = [self option:@"Nap for 1 hour" perform:@selector(nap:) keypress:@"" en:m];
  [m addItem:[NSMenuItem separatorItem]];
  [self option:@"Quit" perform:@selector(quit:) keypress:@"q" en:m];
  [item setMenu:m];

  // minimal main menu, so ⌘W, ⌘Q and copy and paste work in the window
  NSMenu *bar = [[NSMenu alloc] initWithTitle:@""], *app = [[NSMenu alloc] initWithTitle:@""], *ed = [[NSMenu alloc] initWithTitle:@"Edit"];
  NSMenuItem *a = [[NSMenuItem alloc] initWithTitle:@"" action:nil keyEquivalent:@""], *b = [[NSMenuItem alloc] initWithTitle:@"Edit" action:nil keyEquivalent:@""];
  [app addItem:[[NSMenuItem alloc] initWithTitle:@"Close Window" action:@selector(performClose:) keyEquivalent:@"w"]];
  [app addItem:[[NSMenuItem alloc] initWithTitle:@"Quit" action:@selector(terminate:) keyEquivalent:@"q"]];
  [ed addItem:[[NSMenuItem alloc] initWithTitle:@"Copy" action:@selector(copy:) keyEquivalent:@"c"]];
  [ed addItem:[[NSMenuItem alloc] initWithTitle:@"Paste" action:@selector(paste:) keyEquivalent:@"v"]];
  [ed addItem:[[NSMenuItem alloc] initWithTitle:@"Select All" action:@selector(selectAll:) keyEquivalent:@"a"]];
  [a setSubmenu:app]; [b setSubmenu:ed]; [bar addItem:a]; [bar addItem:b]; [NSApp setMainMenu:bar];
}

// ───── ⌃⌥⌘M shortcut: the emergency exit ─────
static OSStatus shortcut(EventHandlerCallRef h, EventRef e, void *yo) { [(Pet *)yo toggleRestPause]; return 0; }
- (void)registerShortcut {
  EventTypeSpec t; t.eventClass = 'keyb'; t.eventKind = 5;
  InstallEventHandler(GetApplicationEventTarget(), shortcut, 1, &t, self, NULL);
  EventHotKeyID id_; id_.signature = 'pcur'; id_.id = 1; EventHotKeyRef ref = NULL;
  RegisterEventHotKey(46, 256 | 2048 | 4096, id_, GetApplicationEventTarget(), 0, &ref);
}

// ───── game mode ─────
/* On a Mac many people work in full screen, so that alone isn't enough: it also has to be a game, or something keeping
 * the display awake, like a movie or some slides. Only the position of the windows is read, never what they show. */
- (BOOL)displayKeptAwake {
  static int (*status)(CFDictionaryRef *); static int finished; if (!finished) { finished = 1; void *k = dlopen("/System/Library/Frameworks/IOKit.framework/IOKit", RTLD_LAZY); if (k) status = dlsym(k, "IOPMCopyAssertionsStatus"); }
  CFDictionaryRef c = NULL; if (!status || status(&c) || !c) return NO; NSDictionary *s = (NSDictionary *)c;
  BOOL v = [[s objectForKey:@"PreventUserIdleDisplaySleep"] intValue] > 0 || [[s objectForKey:@"NoDisplaySleepAssertion"] intValue] > 0; [s release]; return v;
}

- (BOOL)fullScreen {
  NSRunningApplication *a = [[NSWorkspace sharedWorkspace] frontmostApplication]; if (!a || [a processIdentifier] == [[NSProcessInfo processInfo] processIdentifier]) return NO;
  NSString *kind = [[[NSBundle bundleWithURL:[a bundleURL]] infoDictionary] objectForKey:@"LSApplicationCategoryType"]; BOOL game = [kind isKindOfClass:[NSString class]] && [kind hasSuffix:@"games"];
  if (!game && ![self displayKeptAwake]) return NO;
  NSRect s = [self screenOf:[NSEvent mouseLocation]], one = [(NSScreen *)[[NSScreen screens] objectAtIndex:0] frame]; double top = one.size.height - s.origin.y - s.size.height; // windows are measured from the top
  BOOL bar = ([NSApp currentSystemPresentationOptions] & ((1 << 2) | (1 << 3) | (1 << 10))) == 0, found = NO; // is the menu bar there?
  NSArray *l = (NSArray *)CGWindowListCopyWindowInfo(1 | 16, 0); // on screen, without the desktop
  for (NSUInteger i = 0; i < [l count] && !found; i++) {
    NSDictionary *w = [l objectAtIndex:i], *b = [w objectForKey:@"kCGWindowBounds"]; if ([[w objectForKey:@"kCGWindowOwnerPID"] intValue] != [a processIdentifier]) continue;
    double x = [[b objectForKey:@"X"] doubleValue], y = [[b objectForKey:@"Y"] doubleValue], an = [[b objectForKey:@"Width"] doubleValue], al = [[b objectForKey:@"Height"] doubleValue];
    double notch = bar ? 0 : 50; // in full screen, a window stays below the camera
    found = x <= s.origin.x && x + an >= s.origin.x + s.size.width && y <= top + notch && y + al >= top + s.size.height;
  }
  [l release]; return found;
}

// ───── volume changes ─────
- (void)watchVolume {
  AudioObjectID disp = 0; UInt32 tam = sizeof disp;
  AudioObjectPropertyAddress a = { 'dOut', 'glob', 0 };
  if (AudioObjectGetPropertyData(1, &a, 0, NULL, &tam, &disp) || !disp) return;
  AudioObjectPropertyAddress v = { 'vmvc', 'outp', 0 };
  if (!AudioObjectHasProperty(disp, &v)) return;
  AudioObjectAddPropertyListenerBlock(disp, &v, dispatch_get_main_queue(), ^(UInt32 n, const AudioObjectPropertyAddress *x) { if (self->list && !self->paused) [self js:@"app.volume()"]; });
}

// ───── what happens on the computer ─────
- (void)event:(NSString *)q { if (list && !paused) [self js:[NSString stringWithFormat:@"app.event('%@')", q]]; }

static double nowMs(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec + t.tv_nsec / 1e9; }

/* macOS keeps count of how many keys were pressed, without saying which: that's enough to keep someone company as they type.
 * We also check whether delete, the arrows and, along with ⌘, the keys of a few shortcuts are held down. */
- (void)keyboard {
  uint32_t n = CGEventSourceCounterForEventType(0, 10), d = n - keystrokes; BOOL firstOne = keystrokes == 0; keystrokes = n; if (firstOne || !d || d > 40) return; if (d > 4) d = 4;
  uint64_t m = CGEventSourceFlagsState(0); BOOL cmd = (m & 0x100000) != 0, shift = (m & 0x20000) != 0, erases = CGEventSourceKeyState(0, 51) || CGEventSourceKeyState(0, 117);
  if (cmd) {
    BOOL finder = [[[[NSWorkspace sharedWorkspace] frontmostApplication] bundleIdentifier] isEqualToString:@"com.apple.finder"];
    if (erases && finder) [self event:shift ? @"emptyTrash" : @"delete"];
    else if (CGEventSourceKeyState(0, 45) && shift && finder) [self event:@"folder"];
    else if (CGEventSourceKeyState(0, 1)) [self event:@"save"]; else if (CGEventSourceKeyState(0, 3)) [self event:@"search"];
    else if (CGEventSourceKeyState(0, 6)) [self event:@"undo"]; else if (CGEventSourceKeyState(0, 9)) [self event:@"paste"];
    else if (CGEventSourceKeyState(0, 7)) tShort = nowMs();
    return;
  }
  if (m & 0x40000) return; // with control
  for (uint16_t k = 123; k <= 126; k++) if (CGEventSourceKeyState(0, k)) return; // arrows
  if (CGEventSourceKeyState(0, 53)) return; // escape
  [self js:[NSString stringWithFormat:@"app.keystrokes(%d,%d)", erases ? 0 : (int)d, erases ? (int)d : 0]];
}

- (UInt32)audio:(OSType)which { // is the speaker ('dOut') or the microphone ('dIn ') in use?
  AudioObjectID o = 0; UInt32 tam = sizeof o, v = 0; AudioObjectPropertyAddress a = { which, 'glob', 0 }, b = { 'gone', 'glob', 0 };
  if (AudioObjectGetPropertyData(1, &a, 0, NULL, &tam, &o) || !o) return 0; tam = sizeof v; return AudioObjectGetPropertyData(o, &b, 0, NULL, &tam, &v) ? 0 : v;
}

/* Is any app using a microphone? macOS 14 and later say which apps are; before that, whether the microphone is on. Nothing is listened to, so no permission is needed. */
- (BOOL)recording {
  AudioObjectID l[512], in = 0, out = 0; UInt32 tam = sizeof l; AudioObjectPropertyAddress a = { 'prs#', 'glob', 0 }, r = { 'piri', 'glob', 0 };
  if (!AudioObjectGetPropertyData(1, &a, 0, NULL, &tam, l)) { for (UInt32 i = 0; i < tam / sizeof *l; i++) { UInt32 v = 0, t = sizeof v; if (!AudioObjectGetPropertyData(l[i], &r, 0, NULL, &t, &v) && v) return YES; } return NO; }
  a.mSelector = 'dIn '; tam = sizeof in; if (AudioObjectGetPropertyData(1, &a, 0, NULL, &tam, &in)) return NO; a.mSelector = 'dOut'; tam = sizeof out; AudioObjectGetPropertyData(1, &a, 0, NULL, &tam, &out);
  return in != out && [self audio:'dIn ']; // on a headset that is both things, there's no telling a call from music
}

- (void)energy {
  static CFTypeRef (*entire)(void); static CFTypeRef (*list_)(CFTypeRef); static CFTypeRef (*de)(CFTypeRef, CFTypeRef); static int finished; static int onPower = -1, few, full = 1;
  if (!finished) { finished = 1; void *k = dlopen("/System/Library/Frameworks/IOKit.framework/IOKit", RTLD_LAZY); if (k) { entire = dlsym(k, "IOPSCopyPowerSourcesInfo"); list_ = dlsym(k, "IOPSCopyPowerSourcesList"); de = dlsym(k, "IOPSGetPowerSourceDescription"); } }
  if (!entire || !list_ || !de) return; CFTypeRef i = entire(); if (!i) return; NSArray *l = (NSArray *)list_(i);
  if (l && [l count]) {
    NSDictionary *d = (NSDictionary *)de(i, (CFTypeRef)[l objectAtIndex:0]); NSNumber *q = [d objectForKey:@"Current Capacity"]; NSString *e = [d objectForKey:@"Power Source State"];
    if (q && e) { int by = [q intValue], c = [e isEqualToString:@"AC Power"]; if (c && onPower == 0) [self event:@"power"]; onPower = c; if (!c && by <= 20 && !few) { few = 1; [self event:@"battery"]; } else if (c || by > 25) few = 0; if (c && by >= 99 && !full) { full = 1; [self event:@"done"]; } else if (by < 95) full = 0; }
  }
  [(id)l release]; [(id)i release];
}

- (void)pollTick { // eight times a second: whether something was copied; every second, music; every three, power
  static int n, seg, exists; NSInteger c = [[NSPasteboard generalPasteboard] changeCount];
  if (copyCount && c != copyCount) { [self event:nowMs() - tShort < .9 ? @"cut" : @"copy"]; tShort = 0; } copyCount = c;
  if (n % 8 == 4) { static int mic, k; k = [self recording] ? k < 2 ? k + 1 : 2 : k ? k - 1 : 0; int v = k == 2 || (mic && k); if (v != mic) { mic = v; [self js:[NSString stringWithFormat:@"app.mic(%d)", v]]; } } // twice in a row, so a blip doesn't count
  if (++n % 8 == 0) { BOOL m = [self audio:'dOut'] && ![self audio:'dIn ']; seg = m ? seg + 1 : 0; int h = seg >= 5 || (exists && m); if (h != exists) { exists = h; [self js:[NSString stringWithFormat:@"app.music(%d)", h]]; } }
  if (n % 25 == 0) [self energy];
}

- (void)openedApp:(NSNotification *)n { if ([(NSRunningApplication *)[[n userInfo] objectForKey:@"NSWorkspaceApplicationKey"] activationPolicy] == 0) [self event:@"open"]; }
- (void)closedApp:(NSNotification *)n { if ([(NSRunningApplication *)[[n userInfo] objectForKey:@"NSWorkspaceApplicationKey"] activationPolicy] == 0) [self event:@"close"]; }
- (void)connected:(NSNotification *)n { [self event:@"usb"]; }

/* Desktop, Documents, Downloads and the Trash: top level only, and only names and dates. */
- (void)files:(NSArray *)routes flags:(const UInt32 *)f count:(size_t)n {
  int before = -1; BOOL beforeTemp = NO; // in a rename, the old name arrives right before the new one
  for (size_t i = 0; i < n; i++) {
    NSString *r = [routes objectAtIndex:i], *dir = [r stringByDeletingLastPathComponent]; int L = 0; while (L < 4 && ![dir isEqualToString:spots[L]]) L++; if (L == 4) continue;
    const char *nom = [[r lastPathComponent] UTF8String]; struct stat s; BOOL thisOne = lstat([r UTF8String], &s) == 0; time_t t = time(NULL); UInt32 b = f[i]; const char *q = NULL; int kind = L == 3 ? L_TRASH : L == 2 ? L_DOWNLOADS : L_WORK;
    if (L == 3) { if (*nom != '.') { if (thisOne && b & (0x100 | 0x800) && t - s.st_ctimespec.tv_sec < 5) q = "delete"; else if (!thisOne && b & 0x200) q = "emptyTrash"; } }
    else if (!thisOne) { if (b & 0x800) { before = L; beforeTemp = ar_temp(nom); continue; } if (b & 0x200 && !ar_temp(nom) && !(b & 0x100)) q = "delete"; }
    else {
      BOOL car = S_ISDIR(s.st_mode), isNew = t - s.st_birthtimespec.tv_sec < 6, moved = b & 0x800 && t - s.st_ctimespec.tv_sec < 5;
      BOOL va = moved ? (before == L ? beforeTemp && (L == 2 || isNew) : YES) : (b & 0x100) && isNew;
      if (va && !(L == 2 && !car && !s.st_size)) q = ar_event(kind, nom, car);
    }
    before = -1; if (q) [self event:[NSString stringWithFormat:@"%s", q]];
  }
}
static void changes(ConstFSEventStreamRef s, void *yo, size_t n, void *routes, const UInt32 *f, const uint64_t *ids) { [(Pet *)yo files:(NSArray *)routes flags:f count:n]; }

/* The chameleon picks up the color of the frontmost app: its icon is drawn at 16 × 16 and averaged, with more weight for vivid colors. */
- (void)step:(NSNotification *)n {
  NSImage *ic = [[[NSWorkspace sharedWorkspace] frontmostApplication] icon]; Class bitmap = NSClassFromString(@"NSBitmapImageRep"), slate = NSClassFromString(@"NSGraphicsContext"); if (!ic || !bitmap || !slate) return;
  id r = [[bitmap alloc] initWithBitmapDataPlanes:NULL pixelsWide:16 pixelsHigh:16 bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO colorSpaceName:@"NSDeviceRGBColorSpace" bytesPerRow:64 bitsPerPixel:32]; if (!r) return;
  id g = [slate graphicsContextWithBitmapImageRep:r]; if (g) { [slate saveGraphicsState]; [slate setCurrentContext:g]; NSRect q = { { 0, 0 }, { 16, 16 } }; [ic drawInRect:q]; [slate restoreGraphicsState]; }
  unsigned char *p = [r bitmapData]; double s[3] = { 0, 0, 0 }, t = 0; if (g && p) for (int i = 0; i < 256; i++) { unsigned char *c = p + i * 4; if (c[3] < 128) continue; int a = c[0] > c[1] ? c[0] : c[1], b = c[0] < c[1] ? c[0] : c[1]; if (c[2] > a) a = c[2]; if (c[2] < b) b = c[2]; double w = a - b + 12; for (int j = 0; j < 3; j++) s[j] += w * c[j] * 255. / c[3]; t += w; }
  [r release]; if (t > 0) [self js:[NSString stringWithFormat:@"app.tone('#%02x%02x%02x')", (int)(s[0] / t) & 255, (int)(s[1] / t) & 255, (int)(s[2] / t) & 255]];
}

- (void)watchActions {
  NSString *home = NSHomeDirectory(); NSArray *c = [NSArray arrayWithObjects:@"Desktop", @"Documents", @"Downloads", @".Trash", nil];
  for (int i = 0; i < 4; i++) spots[i] = [[NSString stringWithFormat:@"%@/%@", home, [c objectAtIndex:i]] retain];
  FSEventStreamContext x = { 0, self, NULL, NULL, NULL }; NSArray *r = [NSArray arrayWithObjects:spots[0], spots[1], spots[2], spots[3], nil];
  FSEventStreamRef s = FSEventStreamCreate(NULL, (FSEventStreamCallback)changes, &x, (CFArrayRef)r, 0xFFFFFFFFFFFFFFFFull, .2, 0x1 | 0x2 | 0x10);
  if (s) { FSEventStreamSetDispatchQueue(s, dispatch_get_main_queue()); FSEventStreamStart(s); }
  NSNotificationCenter *k = [[NSWorkspace sharedWorkspace] notificationCenter];
  [k addObserver:self selector:@selector(step:) name:@"NSWorkspaceDidActivateApplicationNotification" object:nil];
  [k addObserver:self selector:@selector(openedApp:) name:@"NSWorkspaceDidLaunchApplicationNotification" object:nil];
  [k addObserver:self selector:@selector(closedApp:) name:@"NSWorkspaceDidTerminateApplicationNotification" object:nil];
  [k addObserver:self selector:@selector(connected:) name:@"NSWorkspaceDidMountNotification" object:nil];
  AudioObjectID disp = 0; UInt32 tam = sizeof disp; AudioObjectPropertyAddress a = { 'dOut', 'glob', 0 }, v = { 'mute', 'outp', 0 };
  if (!AudioObjectGetPropertyData(1, &a, 0, NULL, &tam, &disp) && disp && AudioObjectHasProperty(disp, &v)) AudioObjectAddPropertyListenerBlock(disp, &v, dispatch_get_main_queue(), ^(UInt32 n, const AudioObjectPropertyAddress *y) { UInt32 si = 0, t2 = sizeof si; AudioObjectPropertyAddress w = { 'mute', 'outp', 0 }; if (!AudioObjectGetPropertyData(disp, &w, 0, NULL, &t2, &si) && si) [self event:@"silence"]; });
}

// ───── app life cycle ─────
- (void)applicationDidFinishLaunching:(NSNotification *)n {
  mode = @""; lastPt.x = -99999; askAt = time(NULL) + (getenv("PET_UPDATE_URL") ? 3 : 60);
  activity = [[[NSProcessInfo processInfo] beginActivityWithOptions:0x00EFFFFFull reason:@"Following the mouse"] retain]; // so macOS doesn't put it to sleep
  BOOL firstOne = [[NSUserDefaults standardUserDefaults] stringForKey:kSettings] == nil;
  [self createMenu]; [self createLayer]; [self watchMouse]; [self registerShortcut]; [self watchVolume]; [self watchActions];
  if (firstOne) [self showPanel];
}
- (void)applicationDidChangeScreenParameters:(NSNotification *)n { [self adjustScreen:[NSEvent mouseLocation]]; }
- (BOOL)applicationShouldHandleReopen:(NSApplication *)a hasVisibleWindows:(BOOL)v { [self showPanel]; return NO; }
- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)a { return NO; }
- (void)applicationWillTerminate:(NSNotification *)n { list = NO; [self arrow]; }
@end

int main(int argc, const char **argv) {
  @autoreleasepool {
    NSApplication *app = [NSApplication sharedApplication];
    [app setActivationPolicy:1];
    Pet *m = [[Pet alloc] init];
    [app setDelegate:m];
    [app run];
  }
  return 0;
}
