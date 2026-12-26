# Generates minimal .tbd files: they only name the libraries to load. Symbols are resolved by name
# when the app opens (-undefined dynamic_lookup), without assuming which library each one lives in.
import os
F={
'Foundation':('/System/Library/Frameworks/Foundation.framework/Versions/C/Foundation',['_NSClassFromString'],['NSBundle','NSProcessInfo','NSUserDefaults','NSString','NSTimer','NSNumber','NSRunLoop'],[]),
'CoreFoundation':('/System/Library/Frameworks/CoreFoundation.framework/Versions/A/CoreFoundation',['___CFConstantStringClassReference'],['NSArray','NSDictionary'],[]),
'AppKit':('/System/Library/Frameworks/AppKit.framework/Versions/C/AppKit',['_NSApp'],['NSApplication','NSColor','NSCursor','NSEvent','NSImage','NSMenu','NSMenuItem','NSScreen','NSStatusBar','NSWindow'],[]),
'WebKit':('/System/Library/Frameworks/WebKit.framework/Versions/A/WebKit',[],['WKUserScript','WKWebView','WKWebViewConfiguration'],[]),
'CoreGraphics':('/System/Library/Frameworks/CoreGraphics.framework/Versions/A/CoreGraphics',['_CGCursorIsVisible','_CGDisplayHideCursor','_CGDisplayShowCursor','_CGMainDisplayID'],[],[]),
'CoreAudio':('/System/Library/Frameworks/CoreAudio.framework/Versions/A/CoreAudio',['_AudioObjectAddPropertyListenerBlock','_AudioObjectGetPropertyData','_AudioObjectHasProperty'],[],[]),
'CoreServices':('/System/Library/Frameworks/CoreServices.framework/Versions/A/CoreServices',['_FSEventStreamCreate'],[],[]),
'Carbon':('/System/Library/Frameworks/Carbon.framework/Versions/A/Carbon',['_GetApplicationEventTarget','_InstallEventHandler','_RegisterEventHotKey'],[],[]),
}
def tbd(name,sims,cls,eh):
    t='[ x86_64-macos, arm64-macos ]'; s=f"--- !tapi-tbd\ntbd-version: 4\ntargets: {t}\ninstall-name: '{name}'\ncurrent-version: 1\nexports:\n  - targets: {t}\n"
    if sims: s+='    symbols: [ '+', '.join("'"+x+"'" for x in sims)+' ]\n'
    if cls: s+='    objc-classes: [ '+', '.join(cls)+' ]\n'
    if eh: s+='    objc-eh-types: [ '+', '.join(eh)+' ]\n'
    return s+'...\n'
for n,(p,a,b,c) in F.items():
    a,b,c=[],[],[]; d=f'stubs/{n}.framework'; os.makedirs(d,exist_ok=True); open(f'{d}/{n}.tbd','w').write(tbd(p,a,b,c))
open('stubs/libobjc.tbd','w').write(tbd('/usr/lib/libobjc.A.dylib',[] and ['__objc_empty_cache','___objc_personality_v0','_objc_alloc','_objc_alloc_init','_objc_autoreleasePoolPop','_objc_autoreleasePoolPush','_objc_begin_catch','_objc_end_catch','_objc_msgSend','_objc_msgSend_stret','_objc_retain','_objc_release','_OBJC_EHTYPE_id'],[],[]))
