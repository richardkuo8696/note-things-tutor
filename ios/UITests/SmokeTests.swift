import XCTest

/// 雲端 Mac 上的檢查：App 開得起來、網頁功能在 WKWebView 裡可用、各畫面截圖（存到 NT_OUT，預設 /tmp/nt-shots）。
final class SmokeTests: XCTestCase {
    let out = "/tmp/nt-shots"

    override func setUp() {
        continueAfterFailure = true
        try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
    }

    func shot(_ name: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(out)/\(name).png")) }

    /// 開 App、執行 js、等結果；回傳 JSON
    func run(_ name: String, _ side: UIDeviceOrientation, js: String) throws -> [String: Any] {
        XCUIDevice.shared.orientation = side
        let file = "\(out)/\(name).json"
        try? FileManager.default.removeItem(atPath: file)
        let app = XCUIApplication()
        app.launchEnvironment = ["NT_PROBE_JS": js, "NT_PROBE_OUT": file, "NT_PROBE_AFTER": "15"]
        app.launch()
        let end = Date().addingTimeInterval(90)
        while !FileManager.default.fileExists(atPath: file), Date() < end { Thread.sleep(forTimeInterval: 0.5) }
        Thread.sleep(forTimeInterval: 1.5)
        shot(name)
        XCTAssertEqual(app.state, .runningForeground, "App 沒有在前景（可能當掉）")
        let s = try String(contentsOfFile: file, encoding: .utf8)
        print("PROBE \(name): \(s)")
        return try XCTUnwrap(JSONSerialization.jsonObject(with: Data(s.utf8)) as? [String: Any], s)
    }

    func test1Learn() throws {
        let r = try run("learn-landscape", .landscapeLeft, js: """
        const o = { origin: location.origin, secure: isSecureContext, ua: navigator.userAgent, size: innerWidth + 'x' + innerHeight };
        o.mic = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
        o.worklet = typeof AudioWorkletNode === 'function';
        o.shell = !!(window.NativeDL && NativeDL.save && window.NativeEdge && window.NativeNotes);
        const T = document.getElementById('fT').contentWindow;
        o.learn = T.document.readyState + ' ' + T.document.title;
        o.learnShell = !!T.NativeDL; o.learnMic = !!(T.navigator.mediaDevices);
        localStorage.setItem('nt_probe', '1'); o.ls = localStorage.getItem('nt_probe') === '1'; localStorage.removeItem('nt_probe');
        o.idb = await new Promise(r => { const q = indexedDB.open('nt_probe', 1); q.onsuccess = () => { q.result.close(); indexedDB.deleteDatabase('nt_probe'); r(true); }; q.onerror = () => r(String(q.error)); });
        o.persisted = await navigator.storage.persisted().catch(e => String(e));
        o.wasm = await fetch('vendor/silero/ort-wasm-simd-threaded.wasm').then(r => r.status + ' ' + r.headers.get('content-type')).catch(e => String(e));
        o.server = await fetch('https://qwen-relay.richardkuo8696.workers.dev/me').then(r => 'HTTP ' + r.status).catch(e => String(e));
        return JSON.stringify(o);
        """)
        XCTAssertEqual(r["secure"] as? Bool, true, "不是安全來源，麥克風會不能用")
        XCTAssertEqual(r["learnMic"] as? Bool, true, "學習頁拿不到麥克風介面")
        XCTAssertEqual(r["learnShell"] as? Bool, true, "外殼物件沒有接到學習頁")
        XCTAssertEqual(r["ls"] as? Bool, true)
        XCTAssertEqual(r["idb"] as? Bool, true, "筆記資料庫不能用")
        XCTAssertEqual(r["wasm"] as? String, "200 application/wasm")
    }

    func test2Notes() throws {
        let r = try run("notes-landscape", .landscapeLeft, js: """
        const b = window.__v5Bridge(window); b.go('notes');
        await new Promise(r => setTimeout(r, 12000));
        const N = document.getElementById('fN').contentWindow;
        return JSON.stringify({ notes: N.document.readyState + ' ' + N.document.title, text: N.document.body.innerText.slice(0, 300), mode: b.current() });
        """)
        XCTAssertEqual(r["mode"] as? String, "notes")
    }

    func test3Portrait() throws {
        _ = try run("learn-portrait", .portrait, js: "return JSON.stringify({ size: innerWidth + 'x' + innerHeight });")
    }
}
