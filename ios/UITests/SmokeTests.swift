import XCTest

/// 雲端 Mac 上的檢查：App 開得起來、網頁功能在 WKWebView 裡可用、各畫面截圖（存到 /tmp/nt-shots）。
final class SmokeTests: XCTestCase {
    /// 每台模擬器各放一個資料夾，例如 /tmp/nt-shots/iPad-mini-A17-Pro
    let out = "/tmp/nt-shots/" + (ProcessInfo.processInfo.environment["SIMULATOR_DEVICE_NAME"] ?? "iPad")
        .components(separatedBy: CharacterSet.alphanumerics.inverted).filter { !$0.isEmpty }.joined(separator: "-")

    override func setUp() {
        continueAfterFailure = true
        try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
    }

    func shot(_ name: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(out)/\(name).png")) }

    /// 開 App、執行 js、等結果；回傳 JSON
    func run(_ name: String, _ side: UIDeviceOrientation, js: String, after: Int = 15, update: String? = nil) throws -> [String: Any] {
        XCUIDevice.shared.orientation = side
        let file = "\(out)/\(name).json"
        try? FileManager.default.removeItem(atPath: file)
        let app = XCUIApplication()
        app.launchEnvironment = ["NT_PROBE_JS": js, "NT_PROBE_OUT": file, "NT_PROBE_AFTER": String(after), "NT_UPDATE_URL": update ?? "file:///tmp/nt-upd/none/"]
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
        XCTAssertEqual(r["server"] as? String, "HTTP 401", "連不上伺服器，會不能登入（沒登入時應該回 401）")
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

    /// 模擬器沒有真的 Apple Pencil：用網頁事件假裝一支沒有壓力的筆寫一劃，再用外殼的入口打開工具盤。
    func test4Pencil() throws {
        let r = try run("pencil-landscape", .landscapeLeft, js: """
        window.__v5Bridge(window).go('notes');
        await new Promise(r => setTimeout(r, 12000));
        const N = document.getElementById('fN').contentWindow, P = N.PointerEvent.prototype, o = { size: innerWidth + 'x' + innerHeight };
        o.coalesced = 'getCoalescedEvents' in P; o.predicted = 'getPredictedEvents' in P; o.altitude = 'altitudeAngle' in P;
        const x = N.innerWidth / 2, y = N.innerHeight / 2, c = N.document.elementFromPoint(x, y); c.setPointerCapture = () => {};
        const f = (t, i, b) => c.dispatchEvent(new N.PointerEvent(t, { bubbles: true, cancelable: true, pointerType: 'pen', pointerId: 7, isPrimary: true, clientX: x + i * 8, clientY: y + Math.sin(i / 2) * 12, pressure: 0, buttons: b }));
        f('pointerdown', 0, 1); for (let i = 1; i < 20; i++) { f('pointermove', i, 1); await new Promise(r => setTimeout(r, 12)); } f('pointerup', 20, 0);
        await new Promise(r => setTimeout(r, 300));
        const s = N.__hnqEditor().doc.pages.flatMap(p => p.strokes).pop(); o.points = s ? s.points.length : 0; o.p = s ? s.points[Math.floor(s.points.length / 2)].p : null;
        window.__ntPencil('tap', { pref: 'switchEraser' }); o.tap = N.__hnqUI.get().tool; window.__ntPencil('tap', { pref: 'switchEraser' });
        window.__ntPencil('squeeze', { pref: 'showContextualPalette', x: innerWidth / 2, y: innerHeight / 2 }); await new Promise(r => setTimeout(r, 900));
        const q = N.document.getElementById('ntPcl'), b = q && q.getBoundingClientRect(); o.palette = !!b && b.width > 300 && b.left >= 0 && b.right <= N.innerWidth;
        return JSON.stringify(o);
        """)
        XCTAssertGreaterThan(r["points"] as? Int ?? 0, 5, "筆寫不出筆跡")
        XCTAssertEqual(r["p"] as? Double ?? 0, 0.5, accuracy: 0.01, "沒有壓力的筆應該用固定粗細")
        XCTAssertEqual(r["tap"] as? String, "eraser")
        XCTAssertEqual(r["palette"] as? Bool, true, "工具盤沒有完整顯示")
    }

    func test5Split() throws {
        _ = try run("split-landscape", .landscapeLeft, js: "window.__v5Bridge(window).go('split'); await new Promise(r => setTimeout(r, 12000)); return JSON.stringify({ size: innerWidth + 'x' + innerHeight });")
    }

    func test6NotesPortrait() throws {
        _ = try run("notes-portrait", .portrait, js: "window.__v5Bridge(window).go('notes'); await new Promise(r => setTimeout(r, 12000)); return JSON.stringify({ size: innerWidth + 'x' + innerHeight });")
    }

    /// 自動更新。更新檔由 ios.yml 放在 /tmp/nt-upd：good 正常、bad 開不起來、torn 內容和 SHA-256 不符，版本一個比一個新。
    func test7Update() throws {
        let look = "return JSON.stringify({ t: (await fetch('webver.json').then(r => r.json())).t, mark: localStorage.getItem('nt_upd') });"
        func at(_ d: String) -> String { "file:///tmp/nt-upd/\(d)/" }
        let a = try run("update-1-download", .landscapeLeft, js: "localStorage.setItem('nt_upd', 'kept'); " + look, update: at("good"))
        XCTAssertNotEqual(a["t"] as? Int, 4_000_000_001, "下載當下不應該換掉正在用的頁面")
        let b = try run("update-2-good", .landscapeLeft, js: look, update: at("bad"))
        XCTAssertEqual(b["t"] as? Int, 4_000_000_001, "重開後沒有換上新版")
        XCTAssertEqual(b["mark"] as? String, "kept", "更新後資料不見了")
        let c = try run("update-3-bad", .landscapeLeft, js: look, after: 50, update: at("torn"))
        XCTAssertEqual(c["t"] as? Int, 4_000_000_001, "新版壞掉時沒有退回上一個能用的版本")
        let d = try run("update-4-torn", .landscapeLeft, js: look)
        XCTAssertEqual(d["t"] as? Int, 4_000_000_001, "核對不符的更新不可以用")
        XCTAssertEqual(d["mark"] as? String, "kept")
    }
}
