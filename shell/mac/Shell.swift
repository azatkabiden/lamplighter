// The Lamplighter shell: a window with the system WebKit, game:// addresses and saves.
// From a terminal: Lamplighter [--bot LINE] [--selftest]
import AppKit
import WebKit

// Newer SDKs are stricter about this type. build.sh tries the first form, then the second.
#if REPLY_PLAIN
typealias Answer = (Any?, String?) -> Void
#else
typealias Answer = @MainActor @Sendable (Any?, String?) -> Void
#endif

func argument(after name: String) -> String? {
    let a = CommandLine.arguments
    guard let i = a.firstIndex(of: name), i + 1 < a.count else { return nil }
    return a[i + 1]
}

let bot = argument(after: "--bot")

/// Messages of the shell itself follow the system language: the page and its settings may not have loaded yet.
let russian = Locale.preferredLanguages.first?.hasPrefix("ru") == true
func say(_ en: String, _ ru: String) -> String { russian ? ru : en }

func savesFolder() -> String {
    if let dir = ProcessInfo.processInfo.environment["FONAR_SAVES"], !dir.isEmpty {
        return URL(fileURLWithPath: dir).path
    }
    // The bot must not touch the player's progress.
    if bot != nil { return NSTemporaryDirectory() + "lamplighter-bot" }
    let base = NSHomeDirectory() + "/Library/Application Support/"
    // Version 1.0 kept saves under the Russian name. Whoever has them goes on playing there. Same rule in serve.py.
    let old = base + "Фонарщик", new = base + "Lamplighter"
    let disk = FileManager.default
    return disk.fileExists(atPath: old) && !disk.fileExists(atPath: new) ? old : new
}

// MARK: - Window and page

final class GameWindow: NSWindow {
    // The bot plays in a window behind the others, and WebKit sends keys only to the key window.
    override var isKeyWindow: Bool { bot != nil || super.isKeyWindow }
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { true }

    // Keys the page did not take arrive here: without this Tab moves the focus away,
    // Esc leaves full screen and the rest beep.
    override func keyDown(with event: NSEvent) {}
    override func cancelOperation(_ sender: Any?) {}
    override func noResponder(for eventSelector: Selector) {}
}

final class GameView: WKWebView {
    // The menu goes first: the page swallows its own keys, Q is the flash there, and Cmd+Q would not work otherwise.
    override func performKeyEquivalent(with event: NSEvent) -> Bool {
        if event.modifierFlags.contains(.command), let menu = NSApp.mainMenu, menu.performKeyEquivalent(with: event) {
            return true
        }
        return super.performKeyEquivalent(with: event)
    }

    override func willOpenMenu(_ menu: NSMenu, with event: NSEvent) { menu.removeAllItems() }
}

@MainActor
final class GameFiles: NSObject, WKURLSchemeHandler {
    let site: Site
    init(site: Site) { self.site = site }

    // All in one call: an answer after stop would crash the app.
    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }
        let found = url.host == "app" ? site.file(url.path) : nil
        let data = found?.data ?? Data()
        let headers = [
            "Content-Type": found?.type ?? "text/plain",
            "Content-Length": String(data.count),
            "Cache-Control": "no-store",
        ]
        guard let response = HTTPURLResponse(url: url, statusCode: found == nil ? 404 : 200,
                                             httpVersion: "HTTP/1.1", headerFields: headers) else {
            urlSchemeTask.didFailWithError(URLError(.cannotParseResponse))
            return
        }
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}
}

/// Private WebKit switches. If this version of the system lacks one, returns false and the game works without it.
@MainActor
enum Hidden {
    /// By default WebKit keeps a page near 60 fps even on a 120 Hz screen.
    static func unlockFrameRate(_ prefs: WKPreferences) -> Bool {
        typealias List = @convention(c) (AnyObject, Selector) -> Unmanaged<AnyObject>?
        typealias Switch = @convention(c) (AnyObject, Selector, Bool, AnyObject) -> Void
        for (list, set) in [("_features", "_setEnabled:forFeature:"),
                            ("_internalDebugFeatures", "_setEnabled:forInternalDebugFeature:")] {
            let listName = NSSelectorFromString(list), setName = NSSelectorFromString(set)
            guard let listMethod = class_getClassMethod(WKPreferences.self, listName),
                  let setMethod = class_getInstanceMethod(WKPreferences.self, setName) else { continue }
            let call = unsafeBitCast(method_getImplementation(listMethod), to: List.self)
            guard let features = call(WKPreferences.self as AnyObject, listName)?.takeUnretainedValue() as? [NSObject] else { continue }
            for feature in features where feature.responds(to: NSSelectorFromString("key")) {
                guard feature.value(forKey: "key") as? String == "PreferPageRenderingUpdatesNear60FPSEnabled" else { continue }
                unsafeBitCast(method_getImplementation(setMethod), to: Switch.self)(prefs, setName, false, feature)
                return true
            }
        }
        return false
    }

    static func turnOff(_ setter: String, _ view: WKWebView) {
        typealias Switch = @convention(c) (AnyObject, Selector, Bool) -> Void
        let name = NSSelectorFromString(setter)
        guard let method = class_getInstanceMethod(WKWebView.self, name) else { return }
        unsafeBitCast(method_getImplementation(method), to: Switch.self)(view, name, false)
    }
}

// MARK: - App

@MainActor
final class App: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
    let store = Store(dir: savesFolder())
    let disk = DispatchQueue(label: "saves")
    let files = GameFiles(site: Site(root: (Bundle.main.resourcePath ?? ".") + "/dist"))
    let home = URL(string: "game://app/")!

    var window: GameWindow!
    var view: GameView!
    var hands: Hands!
    var activity: NSObjectProtocol?

    var recovered = false
    var crashes: [Date] = []
    var saved = false       // the page has saved and called quit itself
    var waiting = false     // the system waits to hear whether it may close
    var wantFull = false
    var turning = false     // entering or leaving full screen right now
    var frame = NSRect.zero // place of the ordinary window, not of full screen

    var placeFile: String { store.dir + "/.window" }

    // MARK: Launch

    func applicationDidFinishLaunching(_ notification: Notification) {
        lockSaves()
        UserDefaults.standard.register(defaults: [
            "ApplePressAndHoldEnabled": false,
            // A spare way to the same frame rate switch.
            "WebKitPreferPageRenderingUpdatesNear60FPSEnabled": false,
            "WebKitDebugPreferPageRenderingUpdatesNear60FPSEnabled": false,
        ])
        NSApp.mainMenu = makeMenu()
        makeView()
        makeWindow()
        hands = Hands(view: view)
        view.load(URLRequest(url: home))
        if bot != nil {
            // Other windows cover this one, but frames must go on.
            Hidden.turnOff("_setWindowOcclusionDetectionEnabled:", view)
            activity = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .latencyCritical], reason: "bot")
            window.orderBack(nil)
        } else {
            window.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
        }
        window.makeFirstResponder(view)
        if wantFull && bot == nil { window.toggleFullScreen(nil) }
    }

    /// Two games on one folder would overwrite each other's progress. The lock is shared with serve.py.
    func lockSaves() {
        // The lock file stays open until exit: the lock lives as long as it does.
        switch store.lock() {
        case .mine: return
        case .taken:
            if bot != nil { exit(1) }
            tell(say("Lamplighter is already open", "Фонарщик уже открыт"),
                 say("Close the other game window and start it again.", "Закрой другое окно игры и запусти её снова."))
        case .shut(let why):
            // Without the lock a second copy would overwrite progress, and there is nowhere to save it anyway.
            if bot != nil { FileHandle.standardError.write(Data("The saves folder is not available: \(why)\n".utf8)); exit(1) }
            tell(say("The saves folder won't open", "Не открывается папка сохранений"),
                 say("The game did not start, so that no progress is lost. Check that this folder can be written to and the disk has space, then start the game again.",
                     "Игра не запустилась, чтобы не потерять прогресс. Проверь, что в эту папку можно записывать и на диске есть место, затем запусти игру снова.") + "\n\n\(store.dir)\n\(why)")
        }
        exit(0)
    }

    func makeView() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.setURLSchemeHandler(files, forURLScheme: "game")
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "host")
        // WebKit's own actions for these keys are off; the page still gets the presses.
        config.userContentController.addUserScript(WKUserScript(source: """
            addEventListener('keydown', e => { if (e.code === 'Tab' || e.code === 'Escape') e.preventDefault(); }, true);
            addEventListener('contextmenu', e => e.preventDefault(), true);
            """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if !Hidden.unlockFrameRate(config.preferences) {
            NSLog("Lamplighter: the frame rate switch was not found, expect 60 fps")
        }
        view = GameView(frame: NSRect(x: 0, y: 0, width: 1440, height: 810), configuration: config)
        view.navigationDelegate = self
        view.allowsMagnification = false
        view.allowsLinkPreview = false
        view.underPageBackgroundColor = .black
        Hidden.turnOff("_setDrawsBackground:", view)  // no white flash before the first frame
    }

    func makeWindow() {
        window = GameWindow(contentRect: view.frame, styleMask: [.titled, .closable, .miniaturizable, .resizable],
                            backing: .buffered, defer: false)
        window.title = say("Lamplighter", "Фонарщик")
        window.backgroundColor = .black
        window.isReleasedWhenClosed = false
        window.isRestorable = false
        window.collectionBehavior = [.fullScreenPrimary]
        window.contentMinSize = NSSize(width: 1280, height: 720)
        window.contentView = view
        window.delegate = self
        window.center()
        window.setFrame(fitted(window.frame), display: false)
        if let text = try? String(contentsOfFile: placeFile, encoding: .utf8) {
            let lines = text.components(separatedBy: "\n")
            let old = NSRectFromString(lines[0])
            if old.width >= 400 && old.height >= 300 { window.setFrame(fitted(old), display: false) }
            wantFull = lines.count > 1 && lines[1] == "full"
        }
        frame = window.frame
    }

    /// Brings the window back on screen if a display was unplugged or got smaller.
    func fitted(_ r: NSRect) -> NSRect {
        func area(_ s: NSScreen) -> CGFloat {
            let i = s.visibleFrame.intersection(r)
            return i.width * i.height
        }
        let best = NSScreen.screens.max { area($0) < area($1) }
        guard let screen = (best.map(area) ?? 0) > 0 ? best : NSScreen.main ?? best else { return r }
        let v = screen.visibleFrame
        var out = r
        out.size.width = min(r.width, v.width)
        out.size.height = min(r.height, v.height)
        if area(screen) == 0 {
            out.origin = NSPoint(x: v.midX - out.width / 2, y: v.midY - out.height / 2)
        } else {
            out.origin.x = min(max(r.minX, v.minX), v.maxX - out.width)
            out.origin.y = min(max(r.minY, v.minY), v.maxY - out.height)
        }
        return out
    }

    func rememberPlace() {
        guard window != nil, bot == nil else { return }
        try? "\(NSStringFromRect(frame))\n\(wantFull ? "full" : "window")".write(toFile: placeFile, atomically: true, encoding: .utf8)
    }

    func makeMenu() -> NSMenu {
        let bar = NSMenu()
        func add(_ title: String) -> NSMenu {
            let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
            let menu = NSMenu(title: title)
            item.submenu = menu
            bar.addItem(item)
            return menu
        }
        let app = add(say("Lamplighter", "Фонарщик"))
        app.addItem(withTitle: say("Hide Lamplighter", "Скрыть Фонарщик"), action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        let others = app.addItem(withTitle: say("Hide Others", "Скрыть остальные"), action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
        others.keyEquivalentModifierMask = [.command, .option]
        app.addItem(NSMenuItem.separator())
        app.addItem(withTitle: say("Quit Lamplighter", "Завершить Фонарщик"), action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let win = add(say("Window", "Окно"))
        win.addItem(withTitle: say("Minimize", "Свернуть"), action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        let full = win.addItem(withTitle: say("Full Screen", "Полный экран"), action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        full.keyEquivalentModifierMask = [.command, .control]
        NSApp.windowsMenu = win
        return bar
    }

    func tell(_ title: String, _ text: String) {
        let alert = NSAlert()
        alert.messageText = title
        alert.informativeText = text
        alert.runModal()
    }

    // MARK: Window

    var isFull: Bool { window.styleMask.contains(.fullScreen) }

    func setFull(_ on: Bool) {
        wantFull = on
        if !turning && isFull != on { window.toggleFullScreen(nil) }
    }

    func turned() {
        turning = false
        if isFull != wantFull {
            // During the transition we were asked to go back.
            DispatchQueue.main.async { self.setFull(self.wantFull) }
            return
        }
        rememberPlace()
        emit("{type:'fullscreen',on:\(isFull)}")
    }

    func keepFrame() {
        if !turning && !isFull && !window.isMiniaturized { frame = window.frame }
    }

    func windowDidMove(_ notification: Notification) { keepFrame() }
    func windowDidResize(_ notification: Notification) { keepFrame() }
    func windowWillEnterFullScreen(_ notification: Notification) { turning = true; wantFull = true }
    func windowWillExitFullScreen(_ notification: Notification) { turning = true; wantFull = false }
    func windowDidEnterFullScreen(_ notification: Notification) { turned() }
    func windowDidExitFullScreen(_ notification: Notification) { turned() }
    // No retry after a refusal: the request would go round in circles.
    func windowDidFailToEnterFullScreen(_ window: NSWindow) { wantFull = false; turned() }
    func windowDidFailToExitFullScreen(_ window: NSWindow) { wantFull = true; turned() }
    func windowDidBecomeKey(_ notification: Notification) { emit("{type:'focus'}") }

    func windowDidMiniaturize(_ notification: Notification) { emit("{type:'hidden',on:true}") }
    func windowDidDeminiaturize(_ notification: Notification) { emit("{type:'hidden',on:false}") }

    func windowDidResignKey(_ notification: Notification) {
        rememberPlace()
        if bot == nil { emit("{type:'blur'}") }
    }

    func applicationDidChangeScreenParameters(_ notification: Notification) {
        guard window != nil, !turning, !isFull else { return }
        let place = fitted(window.frame)
        if place != window.frame { window.setFrame(place, display: true) }
    }

    func applicationSupportsSecureRestorableState(_ app: NSApplication) -> Bool { true }

    // MARK: Quit

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        NSApp.terminate(nil)
        return false
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        rememberPlace()
        if saved || view == nil {
            disk.sync {}
            return .terminateNow
        }
        if !waiting {
            waiting = true
            emit("{type:'before-quit'}")
            // While the system waits for the answer the event loop runs in a special mode where an ordinary timer is silent.
            // The page writes for up to 2.5 s and closes the sound for up to 0.6 s more.
            let timer = Timer(timeInterval: 3.5, repeats: false) { _ in
                DispatchQueue.main.async { self.finish() }
            }
            RunLoop.main.add(timer, forMode: .common)
            RunLoop.main.add(timer, forMode: .modalPanel)
        }
        return .terminateLater
    }

    func finish() {
        saved = true
        if waiting {
            waiting = false
            disk.sync {}
            NSApp.reply(toApplicationShouldTerminate: true)
        } else {
            NSApp.terminate(nil)
        }
    }

    // MARK: Page

    func emit(_ detail: String) {
        view?.evaluateJavaScript("window.dispatchEvent(new CustomEvent('host',{detail:\(detail)}))", completionHandler: nil)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        if waiting {
            finish()
            return
        }
        hands.release()
        crashes = crashes.filter { $0.timeIntervalSinceNow > -60 } + [Date()]
        if crashes.count > 3 {
            tell(say("The picture won't start", "Картинка не запускается"),
                 say("The game stopped several times in a row. Your saves are safe: ", "Игра несколько раз подряд остановилась. Сохранения целы: ") + store.dir)
            saved = true
            NSApp.terminate(nil)
            return
        }
        recovered = true
        webView.load(URLRequest(url: home))
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async -> WKNavigationActionPolicy {
        // A file or link dropped on the window must not replace the game.
        navigationAction.request.url?.scheme == "game" ? .allow : .cancel
    }

    // A closure on purpose, not async: async does not promise the order of two messages sent in a row.
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping Answer) {
        guard let body = message.body as? [String: Any], let op = body["op"] as? String else {
            replyHandler(nil, "badop")
            return
        }
        let key = body["key"] as? String ?? ""
        let store = self.store
        switch op {
        case "load":
            let n = body["backup"] as? Int ?? 0
            onDisk(replyHandler) { orNull(try store.load(key, backup: n)) }
        case "save":
            guard let text = body["text"] as? String else {
                replyHandler(nil, "io")
                return
            }
            onDisk(replyHandler) {
                try store.save(key, text)
                return true
            }
        case "remove":
            onDisk(replyHandler) {
                try store.remove(key)
                return true
            }
        case "backups":
            onDisk(replyHandler) { try store.backups(key) }
        case "info":
            let info: [String: Any] = ["kind": "mac", "version": 1, "os": "macos", "savesDir": store.dir,
                                       "recovered": recovered, "bot": orNull(bot)]
            replyHandler(info, nil)
        case "fullscreen":
            let on = body["on"] as? Bool ?? false
            setFull(on)
            replyHandler(on, nil)
        case "quit":
            replyHandler(true, nil)
            DispatchQueue.main.async { self.finish() }
        case "press" where bot != nil:
            let done = hands.press(body["code"] as? String ?? "", down: body["down"] as? Bool ?? false)
            replyHandler(done ? true : nil, done ? nil : "badop")
        case "mouse" where bot != nil:
            hands.mouse(x: body["x"] as? Double ?? 0, y: body["y"] as? Double ?? 0,
                        button: body["button"] as? Int, down: body["down"] as? Bool ?? false)
            replyHandler(true, nil)
        default:
            replyHandler(nil, "badop")
        }
    }

    /// One queue for all writes: the order holds and the window does not wait for the disk.
    func onDisk(_ answer: @escaping Answer, _ work: @escaping @Sendable () throws -> Any) {
        disk.async {
            var value: Any?
            var code: String?
            do { value = try work() } catch { code = (error as? HostError)?.code ?? "io" }
            let result = (value, code)
            DispatchQueue.main.async { answer(result.0, result.1) }
        }
    }
}

/// An empty value for the page: null, not undefined.
func orNull(_ value: Any?) -> Any { value ?? NSNull() }

// MARK: - Bot key presses

@MainActor
final class Hands {
    let view: GameView
    var flags: NSEvent.ModifierFlags = []
    var held: Set<Int> = []
    var keys: Set<String> = []

    init(view: GameView) { self.view = view }

    static let letters: [String: (UInt16, String)] = {
        var map: [String: (UInt16, String)] = [
            "Space": (49, " "), "Tab": (48, "\t"), "Escape": (53, "\u{1b}"), "Enter": (36, "\r"), "Backspace": (51, "\u{7f}"),
            "ArrowLeft": (123, "\u{F702}"), "ArrowRight": (124, "\u{F703}"), "ArrowDown": (125, "\u{F701}"), "ArrowUp": (126, "\u{F700}"),
        ]
        let row: [(String, UInt16)] = [
            ("A", 0), ("S", 1), ("D", 2), ("F", 3), ("H", 4), ("G", 5), ("Z", 6), ("X", 7), ("C", 8), ("V", 9), ("B", 11),
            ("Q", 12), ("W", 13), ("E", 14), ("R", 15), ("Y", 16), ("T", 17), ("O", 31), ("U", 32), ("I", 34), ("P", 35),
            ("L", 37), ("J", 38), ("K", 40), ("N", 45), ("M", 46),
        ]
        for (name, code) in row { map["Key" + name] = (code, name.lowercased()) }
        for (i, code) in [29, 18, 19, 20, 21, 23, 22, 26, 28, 25].enumerated() { map["Digit\(i)"] = (UInt16(code), "\(i)") }
        return map
    }()

    static let modifiers: [String: (UInt16, NSEvent.ModifierFlags)] = [
        "ShiftLeft": (56, .shift), "ShiftRight": (60, .shift), "ControlLeft": (59, .control), "ControlRight": (62, .control),
        "AltLeft": (58, .option), "AltRight": (61, .option),
    ]

    func press(_ code: String, down: Bool) -> Bool {
        if let (key, flag) = Hands.modifiers[code] {
            if down { flags.insert(flag) } else { flags.remove(flag) }
            guard let e = key_(.flagsChanged, key, "", false) else { return false }
            view.flagsChanged(with: e)
            return true
        }
        guard let (key, text) = Hands.letters[code] else { return false }
        let again = down && keys.contains(code)
        if down { keys.insert(code) } else { keys.remove(code) }
        guard let e = key_(down ? .keyDown : .keyUp, key, text, again) else { return false }
        if down { view.keyDown(with: e) } else { view.keyUp(with: e) }
        return true
    }

    private func key_(_ type: NSEvent.EventType, _ key: UInt16, _ text: String, _ again: Bool) -> NSEvent? {
        NSEvent.keyEvent(with: type, location: .zero, modifierFlags: flags, timestamp: ProcessInfo.processInfo.systemUptime,
                         windowNumber: view.window?.windowNumber ?? 0, context: nil, characters: text,
                         charactersIgnoringModifiers: text, isARepeat: again, keyCode: key)
    }

    func mouse(x: Double, y: Double, button: Int?, down: Bool) {
        let type: NSEvent.EventType
        switch (button, down) {
        case (0?, true): type = .leftMouseDown
        case (0?, false): type = .leftMouseUp
        case (1?, true): type = .otherMouseDown
        case (1?, false): type = .otherMouseUp
        case (2?, true): type = .rightMouseDown
        case (2?, false): type = .rightMouseUp
        default: type = held.contains(0) ? .leftMouseDragged : held.contains(2) ? .rightMouseDragged
            : held.contains(1) ? .otherMouseDragged : .mouseMoved
        }
        if let b = button {
            if down { held.insert(b) } else { held.remove(b) }
        }
        let top = view.isFlipped ? y : Double(view.bounds.height) - y
        let point = view.convert(NSPoint(x: x, y: top), to: nil)
        guard let e = NSEvent.mouseEvent(with: type, location: point, modifierFlags: flags,
                                         timestamp: ProcessInfo.processInfo.systemUptime,
                                         windowNumber: view.window?.windowNumber ?? 0, context: nil, eventNumber: 0,
                                         clickCount: button == nil ? 0 : 1, pressure: held.isEmpty ? 0 : 1) else { return }
        switch type {
        case .leftMouseDown: view.mouseDown(with: e)
        case .leftMouseUp: view.mouseUp(with: e)
        case .leftMouseDragged: view.mouseDragged(with: e)
        case .rightMouseDown: view.rightMouseDown(with: e)
        case .rightMouseUp: view.rightMouseUp(with: e)
        case .rightMouseDragged: view.rightMouseDragged(with: e)
        case .otherMouseDown: view.otherMouseDown(with: e)
        case .otherMouseUp: view.otherMouseUp(with: e)
        case .otherMouseDragged: view.otherMouseDragged(with: e)
        default: view.mouseMoved(with: e)
        }
    }

    /// A new page knows nothing of the keys held on the previous one.
    func release() {
        flags = []
        held = []
        keys = []
    }
}

// MARK: - Self-test: build.sh runs it after building

@MainActor
func selftest() -> Int32 {
    var bad: Int32 = 0
    func check(_ name: String, _ ok: Bool) {
        print(ok ? "  ok    " : "  ERROR ", name)
        if !ok { bad = 1 }
    }
    let dir = NSTemporaryDirectory() + "lamplighter-test-\(getpid())"
    let store = Store(dir: dir)
    defer { try? FileManager.default.removeItem(atPath: dir) }
    func count() -> Int {
        do { return try store.backups("slot1").count } catch { return -1 }
    }
    func code(_ work: () throws -> Void) -> String {
        do { try work(); return "" } catch { return (error as? HostError)?.code ?? "?" }
    }
    func text(_ n: Int) -> String {
        do { return try store.load("slot1", backup: n) ?? "none" } catch { return "failed" }
    }
    check("no file", text(0) == "none")
    check("five writes", code { for i in 1...5 { try store.save("slot1", "é \(i)") } } == "")
    check("the current file and three copies", [text(0), text(1), text(2), text(3)]
        == ["é 5", "é 4", "é 3", "é 2"])
    check("list of copies", count() == 3)
    check("foreign key", code { try store.save("../x", "") } == "badkey")
    check("too big", code { try store.save("slot2", String(repeating: "a", count: Store.limit + 1)) } == "toobig")
    check("removal", code { try store.remove("slot1") } == "" && text(0) == "none" && count() == 0)
    check("lock taken", store.lock() == .mine)
    check("a second copy sees the lock", Store(dir: dir).lock() == .taken)
    // A file sits where the folder should be: it can be neither created nor opened.
    let wall = dir + "/wall"
    FileManager.default.createFile(atPath: wall, contents: nil)
    if case .shut(let why) = Store(dir: wall).lock() { check("folder not available, a reason is given", !why.isEmpty) } else { check("folder not available, a reason is given", false) }
    let shut = dir + "/shut"
    try? FileManager.default.createDirectory(atPath: shut, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o500])
    if case .shut = Store(dir: shut).lock() { check("folder without write permission", true) } else { check("folder without write permission", getuid() == 0) }
    // gzip of "lantern"
    let packed = Data(base64Encoded: "H4sIAAAAAAAC/8tJzCtJLcoDABeFkikHAAAA") ?? Data()
    check("gzip unpacking", Site.gunzip(packed) == Data("lantern".utf8))
    let site = Site(root: (Bundle.main.resourcePath ?? ".") + "/dist")
    check("index.html inside", site.file("/")?.type == "text/html; charset=utf-8")
    check("no way out of the folder", site.file("/../../Info.plist") == nil)
    // Not an error: the game runs without it too, but at 60 fps.
    print(Hidden.unlockFrameRate(WKPreferences()) ? "  ok     120 fps switch" : "  NOTE   120 fps switch not found")
    return bad
}

@main
@MainActor
enum Main {
    static let app = App()  // NSApplication holds its delegate weakly

    static func main() {
        if CommandLine.arguments.contains("--selftest") { exit(selftest()) }
        let application = NSApplication.shared
        application.setActivationPolicy(bot == nil ? .regular : .accessory)
        application.delegate = app
        application.run()
    }
}
