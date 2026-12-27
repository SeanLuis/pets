// Minimal declarations to build without the Apple SDK. Written by hand from the public API.
#import <objc/objc.h>
#import <objc/NSObject.h>
#import <math.h>
#import <stdint.h>
#import <stdbool.h>
#import <dispatch/dispatch.h>
typedef double CGFloat; typedef struct { CGFloat x, y; } NSPoint; typedef struct { CGFloat width, height; } NSSize; typedef struct { NSPoint origin; NSSize size; } NSRect;
typedef double NSTimeInterval; typedef const void *CFTypeRef; typedef const struct __CFString *CFStringRef;
typedef uint32_t UInt32; typedef int32_t OSStatus; typedef uint32_t OSType; typedef uint32_t CGDirectDisplayID; typedef int32_t CGError;
@class NSURL, NSString, NSArray, NSDictionary, NSMenu, NSImage, NSNotification, NSError, NSApplication, WKUserContentController, WKScriptMessage, WKWebView, NSEvent;
@interface NSString : NSObject
+ (instancetype)stringWithFormat:(NSString *)f, ... __attribute__((format(__NSString__, 1, 2)));
- (BOOL)isEqualToString:(NSString *)s; - (NSInteger)compare:(NSString *)s options:(NSUInteger)o; - (double)doubleValue; - (BOOL)hasSuffix:(NSString *)s; - (NSString *)stringByDeletingLastPathComponent; - (NSString *)lastPathComponent; - (const char *)UTF8String;
@end
NSString *NSHomeDirectory(void);
@interface NSSimpleCString : NSString { char *bytes; int numBytes; } @end
@interface NSConstantString : NSSimpleCString @end
@interface NSNumber : NSObject
+ (NSNumber *)numberWithBool:(BOOL)b;
- (BOOL)boolValue; - (int)intValue; - (double)doubleValue;
@end
@interface NSArray : NSObject
+ (instancetype)arrayWithObjects:(id)o, ... __attribute__((sentinel(0, 1)));
- (NSUInteger)count; - (id)objectAtIndex:(NSUInteger)i;
@end
@interface NSDictionary : NSObject
- (id)objectForKey:(id)k;
@end
@interface NSURL : NSObject
+ (NSURL *)URLWithString:(NSString *)s; - (NSURL *)URLByDeletingLastPathComponent;
@end
@interface NSBundle : NSObject
+ (NSBundle *)mainBundle; + (NSBundle *)bundleWithURL:(NSURL *)u; - (NSDictionary *)infoDictionary; - (NSURL *)URLForResource:(NSString *)n withExtension:(NSString *)e;
@end
@interface NSUserDefaults : NSObject
+ (NSUserDefaults *)standardUserDefaults; - (NSString *)stringForKey:(NSString *)k; - (void)setObject:(id)o forKey:(NSString *)k;
@end
@interface NSProcessInfo : NSObject
+ (NSProcessInfo *)processInfo; - (int)processIdentifier; - (id)beginActivityWithOptions:(uint64_t)o reason:(NSString *)r;
@end
@interface NSTimer : NSObject
+ (NSTimer *)timerWithTimeInterval:(NSTimeInterval)t target:(id)o selector:(SEL)s userInfo:(id)u repeats:(BOOL)r;
@end
@interface NSRunLoop : NSObject
+ (NSRunLoop *)mainRunLoop; - (void)addTimer:(NSTimer *)t forMode:(NSString *)m;
@end
@interface NSObject (KVC)
- (void)setValue:(id)v forKey:(NSString *)k;
@end
@interface NSData : NSObject
- (NSUInteger)length; - (void)getBytes:(void *)b length:(NSUInteger)n;
@end
@interface NSMutableURLRequest : NSObject
+ (instancetype)requestWithURL:(NSURL *)u; - (void)setValue:(NSString *)v forHTTPHeaderField:(NSString *)k; - (void)setTimeoutInterval:(NSTimeInterval)t;
@end
@interface NSURLResponse : NSObject @end
@interface NSHTTPURLResponse : NSURLResponse
- (NSInteger)statusCode;
@end
@interface NSURLSessionConfiguration : NSObject
+ (NSURLSessionConfiguration *)ephemeralSessionConfiguration;
@end
@interface NSURLSessionDataTask : NSObject
- (void)resume;
@end
@interface NSURLSession : NSObject
+ (NSURLSession *)sessionWithConfiguration:(NSURLSessionConfiguration *)c; - (NSURLSessionDataTask *)dataTaskWithRequest:(NSMutableURLRequest *)r completionHandler:(void (^)(NSData *, NSURLResponse *, NSError *))h; - (void)finishTasksAndInvalidate;
@end
Class NSClassFromString(NSString *n);
@interface NSColor : NSObject
+ (NSColor *)clearColor;
@end
@interface NSImage : NSObject
+ (NSImage *)imageWithSystemSymbolName:(NSString *)n accessibilityDescription:(NSString *)d; - (void)setTemplate:(BOOL)b; - (NSSize)size;
@end
@interface NSCursor : NSObject
+ (NSCursor *)currentSystemCursor; + (NSCursor *)IBeamCursor; + (NSCursor *)pointingHandCursor; - (NSPoint)hotSpot; - (NSImage *)image;
@end
@interface NSScreen : NSObject
+ (NSArray *)screens; + (NSScreen *)mainScreen; - (NSRect)frame;
@end
@interface NSView : NSObject
- (void)setAutoresizingMask:(NSUInteger)m;
@end
@interface NSNotification : NSObject
- (NSDictionary *)userInfo;
@end
@interface NSNotificationCenter : NSObject
- (void)addObserver:(id)o selector:(SEL)s name:(NSString *)n object:(id)x;
@end
@interface NSRunningApplication : NSObject
- (NSInteger)activationPolicy; - (int)processIdentifier; - (NSURL *)bundleURL; - (NSString *)bundleIdentifier; - (NSImage *)icon;
@end
@interface NSImage (Drawing)
- (void)drawInRect:(NSRect)r;
@end
@interface NSObject (MapaDeBits)
- (id)initWithBitmapDataPlanes:(unsigned char **)p pixelsWide:(NSInteger)w pixelsHigh:(NSInteger)h bitsPerSample:(NSInteger)b samplesPerPixel:(NSInteger)s hasAlpha:(BOOL)a isPlanar:(BOOL)i colorSpaceName:(NSString *)n bytesPerRow:(NSInteger)f bitsPerPixel:(NSInteger)x;
- (unsigned char *)bitmapData;
+ (id)graphicsContextWithBitmapImageRep:(id)r; + (void)saveGraphicsState; + (void)restoreGraphicsState; + (void)setCurrentContext:(id)c;
@end
@interface NSWorkspace : NSObject
+ (NSWorkspace *)sharedWorkspace; - (NSNotificationCenter *)notificationCenter; - (NSRunningApplication *)frontmostApplication; - (BOOL)openURL:(NSURL *)u;
@end
@interface NSPasteboard : NSObject
+ (NSPasteboard *)generalPasteboard; - (NSInteger)changeCount;
@end
@interface NSButton : NSView
- (void)setImage:(NSImage *)i; - (void)setTitle:(NSString *)t; - (void)setImagePosition:(NSUInteger)p;
@end
@interface NSStatusBarButton : NSButton
- (void)setAppearsDisabled:(BOOL)b;
@end
@interface NSWindow : NSObject
- (instancetype)initWithContentRect:(NSRect)r styleMask:(NSUInteger)s backing:(NSUInteger)b defer:(BOOL)d;
- (void)setReleasedWhenClosed:(BOOL)b; - (void)setOpaque:(BOOL)b; - (void)setBackgroundColor:(NSColor *)c; - (void)setHasShadow:(BOOL)b; - (void)setIgnoresMouseEvents:(BOOL)b;
- (void)setLevel:(NSInteger)l; - (void)setCollectionBehavior:(NSUInteger)c; - (void)setContentView:(NSView *)v; - (void)setFrame:(NSRect)r display:(BOOL)d;
- (void)orderFrontRegardless; - (void)orderOut:(id)s; - (void)makeKeyAndOrderFront:(id)s; - (void)center; - (void)setTitle:(NSString *)t; - (void)setTitlebarAppearsTransparent:(BOOL)b; - (void)setTitleVisibility:(NSInteger)v;
- (void)performClose:(id)s;
@end
@interface NSEvent : NSObject
+ (NSPoint)mouseLocation; + (id)addGlobalMonitorForEventsMatchingMask:(uint64_t)m handler:(void (^)(NSEvent *))b; + (id)addLocalMonitorForEventsMatchingMask:(uint64_t)m handler:(NSEvent *(^)(NSEvent *))b;
- (NSUInteger)type; - (CGFloat)scrollingDeltaX; - (CGFloat)scrollingDeltaY; - (BOOL)hasPreciseScrollingDeltas;
@end
@interface NSMenuItem : NSObject
+ (NSMenuItem *)separatorItem; - (instancetype)initWithTitle:(NSString *)t action:(SEL)a keyEquivalent:(NSString *)k; - (void)setTarget:(id)t; - (void)setTitle:(NSString *)t; - (void)setState:(NSInteger)s; - (void)setHidden:(BOOL)b; - (void)setSubmenu:(NSMenu *)m; - (void)setRepresentedObject:(id)o; - (id)representedObject; - (void)setKeyEquivalentModifierMask:(NSUInteger)m;
@end
@interface NSMenu : NSObject
- (instancetype)initWithTitle:(NSString *)t; - (void)addItem:(NSMenuItem *)i;
@end
@interface NSStatusItem : NSObject
- (NSStatusBarButton *)button; - (void)setMenu:(NSMenu *)m;
@end
@interface NSStatusBar : NSObject
+ (NSStatusBar *)systemStatusBar; - (NSStatusItem *)statusItemWithLength:(CGFloat)l;
@end
@protocol NSApplicationDelegate <NSObject> @end
@interface NSApplication : NSObject
+ (NSApplication *)sharedApplication; - (BOOL)setActivationPolicy:(NSInteger)p; - (void)setDelegate:(id)d; - (void)run; - (void)terminate:(id)s; - (void)activateIgnoringOtherApps:(BOOL)b; - (void)setMainMenu:(NSMenu *)m; - (NSUInteger)currentSystemPresentationOptions;
@end
@interface NSText : NSObject
- (void)copy:(id)s; - (void)paste:(id)s; - (void)selectAll:(id)s;
@end
extern NSApplication *NSApp;
@protocol WKNavigationDelegate <NSObject> @end
@protocol WKScriptMessageHandler <NSObject> @end
@interface WKUserScript : NSObject
- (instancetype)initWithSource:(NSString *)s injectionTime:(NSInteger)t forMainFrameOnly:(BOOL)b;
@end
@interface WKUserContentController : NSObject
- (void)addScriptMessageHandler:(id)h name:(NSString *)n; - (void)addUserScript:(WKUserScript *)s;
@end
@interface WKWebViewConfiguration : NSObject
- (WKUserContentController *)userContentController; - (void)setMediaTypesRequiringUserActionForPlayback:(NSUInteger)m;
@end
@interface WKWebView : NSView
- (instancetype)initWithFrame:(NSRect)r configuration:(WKWebViewConfiguration *)c; - (void)setNavigationDelegate:(id)d; - (id)loadFileURL:(NSURL *)u allowingReadAccessToURL:(NSURL *)d; - (void)evaluateJavaScript:(NSString *)s completionHandler:(void (^)(id, NSError *))h;
@end
@interface WKScriptMessage : NSObject
- (id)body;
@end
@interface SMAppService : NSObject
+ (SMAppService *)mainAppService; - (NSInteger)status; - (BOOL)registerAndReturnError:(NSError **)e; - (BOOL)unregisterAndReturnError:(NSError **)e;
@end
CGDirectDisplayID CGMainDisplayID(void); CGError CGDisplayHideCursor(CGDirectDisplayID d); CGError CGDisplayShowCursor(CGDirectDisplayID d); int CGCursorIsVisible(void);
typedef struct OpaqueEventRef *EventRef; typedef struct OpaqueEventHandlerCallRef *EventHandlerCallRef; typedef struct OpaqueEventTargetRef *EventTargetRef; typedef struct OpaqueEventHandlerRef *EventHandlerRef; typedef struct OpaqueEventHotKeyRef *EventHotKeyRef;
typedef struct { OSType eventClass; UInt32 eventKind; } EventTypeSpec; typedef struct { OSType signature; UInt32 id; } EventHotKeyID; typedef OSStatus (*EventHandlerUPP)(EventHandlerCallRef, EventRef, void *);
EventTargetRef GetApplicationEventTarget(void); OSStatus InstallEventHandler(EventTargetRef t, EventHandlerUPP h, unsigned long n, const EventTypeSpec *l, void *u, EventHandlerRef *r); OSStatus RegisterEventHotKey(UInt32 k, UInt32 m, EventHotKeyID i, EventTargetRef t, UInt32 o, EventHotKeyRef *r);
typedef UInt32 AudioObjectID; typedef struct { UInt32 mSelector, mScope, mElement; } AudioObjectPropertyAddress; typedef void (^AudioObjectPropertyListenerBlock)(UInt32, const AudioObjectPropertyAddress *);
OSStatus AudioObjectGetPropertyData(AudioObjectID o, const AudioObjectPropertyAddress *a, UInt32 qs, const void *q, UInt32 *s, void *d); unsigned char AudioObjectHasProperty(AudioObjectID o, const AudioObjectPropertyAddress *a); OSStatus AudioObjectAddPropertyListenerBlock(AudioObjectID o, const AudioObjectPropertyAddress *a, dispatch_queue_t q, AudioObjectPropertyListenerBlock b);
uint32_t CGEventSourceCounterForEventType(int32_t state, uint32_t kind); bool CGEventSourceKeyState(int32_t state, uint16_t keypress); uint64_t CGEventSourceFlagsState(int32_t state);
typedef const struct __CFArray *CFArrayRef; typedef const struct __CFDictionary *CFDictionaryRef; CFArrayRef CGWindowListCopyWindowInfo(uint32_t options, uint32_t relative); typedef struct __FSEventStream *FSEventStreamRef; typedef const struct __FSEventStream *ConstFSEventStreamRef; typedef struct { long version; void *info; const void *(*retain)(const void *); void (*release)(const void *); CFStringRef (*copyDescription)(const void *); } FSEventStreamContext;
typedef void (*FSEventStreamCallback)(ConstFSEventStreamRef, void *, size_t, void *, const UInt32 *, const uint64_t *);
FSEventStreamRef FSEventStreamCreate(const void *a, FSEventStreamCallback c, FSEventStreamContext *x, CFArrayRef routes, uint64_t since, double delay, UInt32 flags); void FSEventStreamSetDispatchQueue(FSEventStreamRef s, dispatch_queue_t q); unsigned char FSEventStreamStart(FSEventStreamRef s);
