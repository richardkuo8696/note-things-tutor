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

    /// 有筆記本時，筆記頁一開會先停在檔案頁：關掉它，等到紙真的在最上面（雲端機器慢，連續三次都看得到才算）
    let paper = """
    for (let i = 0, ok = 0; i < 120 && ok < 3; i++) {
      N.__ntNoLanding = true; const F = N.__ntFiles;
      if (F && F.shown()) { ok = 0; document.getElementById('bFolder').click(); await new Promise(r => setTimeout(r, 1500)); }
      ok = N.__hnqEditor && N.document.elementFromPoint(N.innerWidth / 2, N.innerHeight / 2)?.tagName === 'CANVAS' ? ok + 1 : 0;
      await new Promise(r => setTimeout(r, 500));
    }
    """

    func shot(_ name: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(out)/\(name).png")) }

    /// 開 App、執行 js、等結果；回傳 JSON
    func run(_ name: String, _ side: UIDeviceOrientation, js: String, after: Int = 15, update: String? = nil, wait: Double = 300) throws -> [String: Any] {
        XCUIDevice.shared.orientation = side
        let file = "\(out)/\(name).json"
        try? FileManager.default.removeItem(atPath: file)
        let app = XCUIApplication()
        app.launchEnvironment = ["NT_PROBE_JS": js, "NT_PROBE_OUT": file, "NT_PROBE_AFTER": String(after), "NT_UPDATE_URL": update ?? "file:///tmp/nt-upd/none/", "NT_PEN_FINGER": "1", "NT_MOVE_DIR": move]
        app.launch()
        let end = Date().addingTimeInterval(wait)
        while !FileManager.default.fileExists(atPath: file), Date() < end { Thread.sleep(forTimeInterval: 0.5) }
        Thread.sleep(forTimeInterval: 1.5)
        shot(name)
        XCTAssertEqual(app.state, .runningForeground, "App 沒有在前景（可能當掉）")
        let s = try String(contentsOfFile: file, encoding: .utf8)
        print("PROBE \(name): \(s)")
        return try XCTUnwrap(JSONSerialization.jsonObject(with: Data(s.utf8)) as? [String: Any], s)
    }

    /// 從其他 App 搬過來：假裝已經選好的資料夾（系統的選資料夾畫面測不到）
    var move: String { out + "/move" }

    /// 清單、讀檔、整批匯入，再同步一次不可以多出來
    func test10Move() throws {
        let fm = FileManager.default
        try? fm.removeItem(atPath: move)
        try fm.createDirectory(atPath: move + "/物理/力學", withIntermediateDirectories: true)
        for (name, pages) in [("微積分 筆記.pdf", 2), ("物理/力學/牛頓定律.pdf", 3)] {
            try UIGraphicsPDFRenderer(bounds: CGRect(x: 0, y: 0, width: 595, height: 842)).pdfData { c in
                for i in 1...pages { c.beginPage(); ("第 \(i) 頁" as NSString).draw(at: CGPoint(x: 60, y: 60), withAttributes: [.font: UIFont.systemFont(ofSize: 40)]) }
            }.write(to: URL(fileURLWithPath: move + "/" + name))
        }
        try Data("x".utf8).write(to: URL(fileURLWithPath: move + "/不要.txt"))
        let r = try run("move", .landscapeLeft, js: """
        const b = window.__v5Bridge(window); b.go('notes'); await new Promise(r => setTimeout(r, 12000));
        const N = document.getElementById('fN').contentWindow, o = {}, t0 = Date.now(), at = k => { o.step = k + ' ' + (Date.now() - t0) + 'ms'; };
        const work = (async () => {
        at('load'); while (!(N.__ntMove && N.NTMove && N.__hnqLib)) await new Promise(r => setTimeout(r, 300));
        at('list'); o.list = JSON.parse(await N.NTMove.list()).map(f => f.path).sort();
        at('outside'); o.outside = await N.fetch('/__move/file?id=' + encodeURIComponent('../move.json')).then(r => r.status);
        const s = { k: 'native', app: 'gn', name: 'move' }, n = r => r && [r.neu, r.upd, r.same, r.bad.length];
        at('first'); o.first = n(await N.__ntMove._sync(s, true)); at('second'); o.second = n(await N.__ntMove._sync(s, true));
        o.books = N.__hnqLib().get().index.notebooks.map(x => x.title); at('done');
        })();
        // 雲端機器冷的時候整段要兩分多鐘；真的卡住時也回報停在哪一步
        await Promise.race([work, new Promise(r => setTimeout(r, 240000))]);
        return JSON.stringify(o);
        """, wait: 420)
        XCTAssertEqual((r["list"] as? [String])?.count, 2, "清單不對")
        XCTAssertEqual(r["outside"] as? Int, 404, "讀得到資料夾外面的檔案")
        XCTAssertEqual(r["first"] as? [Int], [2, 0, 0, 0], "沒有全部搬進來")
        XCTAssertEqual(r["second"] as? [Int], [0, 0, 2, 0], "同步第二次不該有變動")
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
        \(paper)   // 雲端機器慢，等紙出來
        const x = N.innerWidth / 2, y = N.innerHeight / 2, c = N.document.elementFromPoint(x, y); c.setPointerCapture = () => {};
        const f = (t, i, b) => c.dispatchEvent(new N.PointerEvent(t, { bubbles: true, cancelable: true, pointerType: 'pen', pointerId: 7, isPrimary: true, clientX: x + i * 8, clientY: y + Math.sin(i / 2) * 12, pressure: 0, buttons: b }));
        f('pointerdown', 0, 1); for (let i = 1; i < 20; i++) { f('pointermove', i, 1); await new Promise(r => setTimeout(r, 12)); } f('pointerup', 20, 0);
        await new Promise(r => setTimeout(r, 300));
        const s = N.__hnqEditor().doc.pages.flatMap(p => p.strokes).pop(); o.points = s ? s.points.length : 0; o.p = s ? s.points[Math.floor(s.points.length / 2)].p : null; o.ends = s ? [s.points[0].p, s.points[s.points.length - 1].p] : [];
        window.__ntPencil('tap', { pref: 'switchEraser' }); o.tap = N.__hnqUI.get().tool; window.__ntPencil('tap', { pref: 'switchEraser' });
        window.__ntPencil('squeeze', { pref: 'showContextualPalette', x: innerWidth / 2, y: innerHeight / 2 });
        for (let i = 0; i < 20 && !o.palette; i++) { await new Promise(r => setTimeout(r, 300)); const q = N.document.getElementById('ntPcl'), b = q && q.getBoundingClientRect(); o.palette = !!b && b.width > 300 && b.left >= 0 && b.right <= N.innerWidth; }
        return JSON.stringify(o);
        """)
        // 第 31 次紙的四周全黑、第 33 次整張空白，各出現一次，原因還不知道：過幾秒再拍一張，並讀畫布真正的顏色，分得出是畫布黑了還是還沒送上螢幕
        Thread.sleep(forTimeInterval: 6)
        shot("pencil-landscape-later")
        let look = try more("pencil-landscape", js: """
        const E = document.getElementById('fN').contentWindow.__hnqEditor(), R = E.r, c = R.paper, rd = (x, y) => [...R.pctx.getImageData(x, y, 1, 1).data], px = (x, y) => { const d = rd(x, y); return d[3] < 8 ? [0, 0, 0] : d.slice(0, 3); };
        const first = rd(2, c.height >> 1); if (!(px(2, c.height >> 1)[0] > 100)) await new Promise(r => setTimeout(r, 6000));   // 畫布被系統弄丟時 app/heal.js 會補畫，給它時間；補了幾次記在 healed
        return JSON.stringify({ first, healed: document.getElementById('fN').contentWindow.__ntHeal?.fixed ?? -1, desk: String(E.desk), side: px(2, c.height >> 1), mid: px(c.width >> 1, c.height >> 1), canvas: c.width + 'x' + c.height, view: R.w + 'x' + R.h, fast: E.__glOn || 0, layer: E.__gl ? E.__gl.style.display : null });
        """)
        XCTAssertGreaterThan((look["side"] as? [Int] ?? []).reduce(0, +), 300, "紙的四周是黑的：\(look)")
        XCTAssertGreaterThan(r["points"] as? Int ?? 0, 5, "筆寫不出筆跡")
        // 沒有壓力的筆：粗細由速度算（.34～.62），頭尾漸細
        let mid = r["p"] as? Double ?? 0, ends = r["ends"] as? [Double] ?? []
        XCTAssertTrue((0.33...0.63).contains(mid), "沒有壓力的筆，中間的粗細不對：\(mid)")
        XCTAssertEqual(ends.count, 2)
        XCTAssertTrue(ends.allSatisfy { $0 < mid - 0.05 }, "沒有壓力的筆，頭尾沒有漸細：\(ends)，中間 \(mid)")
        XCTAssertEqual(r["tap"] as? String, "eraser")
        XCTAssertEqual(r["palette"] as? Bool, true, "工具盤沒有完整顯示")
    }

    func test5Split() throws {
        let r = try run("split-landscape", .landscapeLeft, js: """
        const b = window.__v5Bridge(window), wait = ms => new Promise(r => setTimeout(r, ms)), o = { size: innerWidth + 'x' + innerHeight };
        const at = () => ['fT', 'fN'].map(i => { const e = document.getElementById(i), r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width), Math.round(getComputedStyle(e).opacity * 100)] });
        const settle = async m => { const t0 = performance.now(); let same = 0, last = ''; while (performance.now() - t0 < 40000 && same < 6) { await wait(250); const s = JSON.stringify(at()) + b.current() + /vtS/.test(document.documentElement.className); same = s === last && b.current() === m && !/true$/.test(s) ? same + 1 : 0; last = s } return { ms: Math.round(performance.now() - t0), mode: b.current(), end: at() } };   // 沒有顯示卡的雲端機器，系統轉場要好幾秒
        await wait(6000); b.go('tutor'); await settle('tutor');
        b.go('split'); o.open = await settle('split'); b.go('tutor'); o.close = await settle('tutor');
        b.go('split'); await wait(160); b.go('tutor'); o.undo = await settle('tutor');
        b.go('split'); await wait(160); b.go('tutor'); await wait(160); b.go('split'); o.again = await settle('split');
        return JSON.stringify(o);
        """, wait: 330)
        func end(_ k: String) -> [[Double]] { (r[k] as? [String: Any])?["end"] as? [[Double]] ?? [] }
        XCTAssertEqual(end("again"), end("open"), "並排開到一半反悔再打開，位置和直接打開不一樣")
        XCTAssertEqual(end("undo"), end("close"), "並排開到一半反悔，沒有回到原來的位置")
        XCTAssertEqual(end("open").map { $0[2] }, [100, 100], "並排沒有兩頁都出現")
    }

    func test6NotesPortrait() throws {
        _ = try run("notes-portrait", .portrait, js: "window.__v5Bridge(window).go('notes'); await new Promise(r => setTimeout(r, 12000)); return JSON.stringify({ size: innerWidth + 'x' + innerHeight });")
    }

    /// 等這次的更新檢查做完，回傳結果（雲端機器慢，下載和解開可能要一陣子）
    func checked(_ name: String) throws -> String {
        for _ in 0..<40 {
            if let s = try more(name, js: "return JSON.stringify({ update });")["update"] as? String, !s.isEmpty { return s }
            Thread.sleep(forTimeInterval: 2)
        }
        return "沒有等到"
    }

    /// 自動更新。更新檔由 ios.yml 放在 /tmp/nt-upd：good 正常、bad 開不起來、torn 內容和 SHA-256 不符，版本一個比一個新。
    func test7Update() throws {
        let look = "return JSON.stringify({ t: (await fetch('webver.json').then(r => r.json())).t, mark: localStorage.getItem('nt_upd') });"
        func at(_ d: String) -> String { "file:///tmp/nt-upd/\(d)/" }
        let a = try run("update-1-download", .landscapeLeft, js: "localStorage.setItem('nt_upd', 'kept'); " + look, update: at("good"))
        XCTAssertNotEqual(a["t"] as? Int, 4_000_000_001, "下載當下不應該換掉正在用的頁面")
        XCTAssertEqual(try checked("update-1-download"), "下載好 4000000001")
        let b = try run("update-2-good", .landscapeLeft, js: look, update: at("bad"))
        XCTAssertEqual(try checked("update-2-good"), "下載好 4000000002")
        XCTAssertEqual(b["t"] as? Int, 4_000_000_001, "重開後沒有換上新版")
        XCTAssertEqual(b["mark"] as? String, "kept", "更新後資料不見了")
        let c = try run("update-3-bad", .landscapeLeft, js: look, after: 50, update: at("torn"))
        XCTAssertTrue(try checked("update-3-bad").contains("broken"), "核對不符的更新不應該收下")
        XCTAssertEqual(c["t"] as? Int, 4_000_000_001, "新版壞掉時沒有退回上一個能用的版本")
        let d = try run("update-4-torn", .landscapeLeft, js: look)
        XCTAssertEqual(d["t"] as? Int, 4_000_000_001, "核對不符的更新不可以用")
        XCTAssertEqual(d["mark"] as? String, "kept")
    }

    /// 送一段 js 給已經開著的 App，等結果
    func more(_ name: String, js: String, wait: Double = 150) throws -> [String: Any] {
        let file = "\(out)/\(name).json"
        try FileManager.default.removeItem(atPath: file)
        try js.write(toFile: file + ".next", atomically: true, encoding: .utf8)
        let end = Date().addingTimeInterval(wait)
        while !FileManager.default.fileExists(atPath: file), Date() < end { Thread.sleep(forTimeInterval: 0.3) }
        let s = try String(contentsOfFile: file, encoding: .utf8)
        print("PROBE \(name): \(s)")
        return try XCTUnwrap(JSONSerialization.jsonObject(with: Data(s.utf8)) as? [String: Any], s)
    }

    func play(_ paths: [[[Double]]]) {
        XCTAssertNil(NTTouch.play(paths.map { $0.map { $0.map { NSNumber(value: $0) } } }, orientation: 1))
        Thread.sleep(forTimeInterval: 1)
    }

    /// 走 iPadOS 真的觸控流程：兩指縮放、單指滑動、連續快寫、寫很久、檔案頁動畫。
    /// 模擬器沒有 Pencil，寫字用手指事件、在網頁裡改稱是筆；「隨手寫」只看得到有沒有拿掉，攔不攔筆要實機才知道。
    func test8Touch() throws {
        let n = "touch-portrait", N = "const N = document.getElementById('fN').contentWindow, E = N.__hnqEditor();"
        let cam = N + "return JSON.stringify({ s: E.cam.scale, x: E.cam.x, y: E.cam.y, w: N.__w });"
        let a = try run(n, .portrait, js: "window.__v5Bridge(window).go('notes'); await new Promise(r => setTimeout(r, 12000)); { const N = document.getElementById('fN').contentWindow; \(paper) }" + N + """
        N.__w = []; N.addEventListener('pointerdown', e => N.__w.push(Math.round(e.width * 10) / 10), true);
        return JSON.stringify({ s: E.cam.scale, y: E.cam.y, w: innerWidth, h: innerHeight, sheetsMixed: Array.isArray(N.document.styleSheets) });
        """)
        let a2 = try more(n, js: "return JSON.stringify({ off: !interactions.some(i => i.includes('Scribble')) });")
        XCTAssertEqual(a2["off"] as? Bool, true, "隨手寫沒有關掉")
        let w = try XCTUnwrap(a["w"] as? Double), cx = w / 2, cy = 560.0
        func line(_ t0: Double, _ dur: Double, _ x0: Double, _ y0: Double, _ x1: Double, _ y1: Double) -> [[Double]] {
            (0...20).map { let k = Double($0) / 20; return [t0 + dur * k, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k] }
        }
        play([line(0, 0.5, cx - 60, cy, cx - 200, cy), line(0, 0.5, cx + 60, cy, cx + 200, cy)])
        var b = try more(n, js: cam)
        for _ in 0..<10 where (b["w"] as? [Any] ?? []).isEmpty { Thread.sleep(forTimeInterval: 1); b = try more(n, js: cam) }   // 機器忙時觸控會晚幾秒才送到
        XCTAssertGreaterThan(b["s"] as? Double ?? 0, (a["s"] as? Double ?? 9) * 1.5, "兩指不能縮放")
        play([line(0, 0.4, cx, cy + 150, cx, cy - 100)])
        let c = try more(n, js: cam)
        XCTAssertLessThan(c["y"] as? Double ?? 0, (b["y"] as? Double ?? 0) - 100, "單指不能滑動")

        _ = try more(n, js: N + """
        E.fitWidth(); await new Promise(r => setTimeout(r, 600));
        Object.defineProperty(N.PointerEvent.prototype, 'pointerType', { configurable: true, get: () => 'pen' }); N.__ntPenAny = true;
        N.__n = E.doc.pages.flatMap(p => p.strokes).length; N.__down = 0; N.addEventListener('pointerdown', () => N.__down++, true);
        return JSON.stringify({ n: N.__n });
        """)
        // 外殼記到的每一筆，從頭到尾在紙上都要有墨水。got＝網頁自己收到幾筆，fix＝核對後補了幾筆
        let count = N + """
        const L = E.doc.pages.flatMap(p => p.strokes).slice(N.__n), S = N.__ntPenStat, B = E.host.getBoundingClientRect(), k = E.r.dpr;
        const ink = q => { const d = E.r.ictx.getImageData(Math.round((q[0] - B.left) * k) - 6, Math.round((q[1] - B.top) * k) - 6, 13, 13).data; let m = 0; for (let i = 3; i < d.length; i += 4) m = Math.max(m, d[i]); return m; };
        const holes = (S.log || []).map(s => s.filter(q => ink(q) < 100).length);
        return JSON.stringify({ got: N.__down, saved: L.length, native: S.native, cancelled: S.cancelled, missing: S.missing, head: S.head, tail: S.tail, real: N.__down - (S.sent || 0), dup: S.missing - Math.max(0, S.native - (N.__down - (S.sent || 0))), holes, bad: holes.filter(h => h > 2).length });
        """
        // 每筆 0.07 秒、間隔 0.05 秒，連續 24 筆，做兩輪
        for round in 0..<2 {
            play((0..<24).map { let x = 120 + Double($0 % 12) * 48, y = 300 + Double($0 / 12 + round * 2) * 60; return line(Double($0) * 0.12, 0.07, x, y, x + 24, y + 40) })
            Thread.sleep(forTimeInterval: 3)
            let d = try more(n, js: count)
            // 機器太忙時模擬器自己會少送幾筆（外殼和網頁都收不到），所以和外殼記到的比，不和 24 比
            XCTAssertGreaterThan(d["native"] as? Int ?? 0, 12 * (round + 1), "外殼沒有記到筆畫")
            XCTAssertEqual(d["dup"] as? Int, 0, "網頁有收到的筆又重複補畫")
            XCTAssertEqual(d["bad"] as? Int, 0, "有幾筆沒有畫出來，或少一段")
        }
        play([(0...1200).map { let i = Double($0); return [i / 120, 120 + i * 0.45, 620 + sin(i / 9) * 26] }])
        Thread.sleep(forTimeInterval: 4)
        let e = try more(n, js: count)
        XCTAssertEqual(e["dup"] as? Int, 0, "網頁有收到的筆又重複補畫")
        shot("touch-written")

        let f = try more(n, js: N + """
        document.getElementById('bFolder').click();
        await new Promise(r => setTimeout(r, 1500));
        const q = N.document.getElementById('ntFiles'), g = q ? q.getAnimations().flatMap(a => a.effect.getKeyframes()).map(k => [k.opacity, k.transform]) : null;
        return JSON.stringify({ frames: g, open: N.document.documentElement.className });
        """)
        XCTAssertFalse((f["frames"] as? [Any] ?? []).isEmpty, "檔案頁沒有打開")
        XCTAssertFalse(String(describing: f["frames"]).contains("scale(0.02)"), "檔案頁還是從小點長出來")
        shot("touch-files")
        let g = try more(n, js: "return JSON.stringify({ off: !interactions.some(i => i.includes('Scribble')) });")
        XCTAssertEqual(g["off"] as? Bool, false, "檔案頁的打字欄位應該可以用隨手寫")
        let h = try more(n, js: "document.getElementById('bFolder').click(); await new Promise(r => setTimeout(r, 1500)); return '{}';")
        XCTAssertNotNil(h)
        let k = try more(n, js: "return JSON.stringify({ off: !interactions.some(i => i.includes('Scribble')) });")
        XCTAssertEqual(k["off"] as? Bool, true, "回到紙上後隨手寫沒有關掉")
    }

    /// 語音上課的手勢，用真的觸控：點線停、再點接同一句、左滑再講一次、右滑往下、按住。
    /// 特別看放開手指時系統補的那一下 click 會不會按到剛冒出來的字。聲音和麥克風是假的，回音要實機才知道。
    func test9Voice() throws {
        let n = "voice-portrait", T = "const T = document.getElementById('fT').contentWindow;"
        let mock = try String(contentsOf: URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("voice-mock.js"), encoding: .utf8)
        let quoted = String(decoding: try JSONEncoder().encode(mock), as: UTF8.self)
        let state = T + """
        const s = T.__ntVoice.st(), t = T.__triLive, o = { held: s.held, frozen: !!(t && t.held), ux: T.document.body.dataset.ux, live: T.document.body.classList.contains('live'), said: T.__said, tts: T.__tts, gum: T.__gum, mic: !T.__micPaused(), sel: String(T.getSelection()), ev: T.__ev.splice(0) };
        o.word = o.ev.some(e => /^click:lnK/.test(e)); return JSON.stringify(o);
        """
        let speaking = T + "for (let i = 0; i < 240 && !(T.document.body.dataset.ux === 'speak' && T.__ntVoice.st().hit); i++) await new Promise(r => setTimeout(r, 250)); await new Promise(r => setTimeout(r, 800));"

        let a = try run(n, .portrait, js: """
        window.__v5Bridge(window).go('tutor');   // 上一個測試可能停在檔案頁
        localStorage.setItem('nt_srv_sess', JSON.stringify({ token: 'x', exp: Date.now() + 9e9 })); localStorage.setItem('mic_sv', '0');
        localStorage.setItem('nt_srv', 'https://qwen-relay-test.richardkuo8696.workers.dev');   // 不存在的位址：假登入碼不可以送到真的伺服器，不然會跳出登入畫面
        const F = document.getElementById('fT'); let late = true;
        for (let n = 0; late && n < 8; n++) {   // 假後端要比網頁自己的程式早裝好；晚了就重新載入
          const old = F.contentWindow.document; F.contentWindow.location.reload();
          await new Promise(r => { const k = setInterval(() => { const W = F.contentWindow; if (W.document === old || !W.document.head) return; clearInterval(k); late = !!W.__ntSrv; if (!late) W.eval(\(quoted)); r(); }, 5); });
        }
        if (late) return JSON.stringify({ stuck: '假後端一直裝得太晚' });
        \(T)
        const mic = () => { const b = T.document.getElementById('vbtn'), r = b && b.getBoundingClientRect(), h = r && T.document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!(T.__ntVoice && h && b.contains(h) && b.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !T.document.documentElement.classList.contains('ntBoot')) };
        const t0 = performance.now(); while (!mic() && performance.now() - t0 < 200000) await new Promise(r => setTimeout(r, 500));   // 雲端機器剛開機時很慢，等語音鍵真的看得到
        if (!mic()) return JSON.stringify({ stuck: T.document.readyState + ' ' + T.document.documentElement.className + ' ' + !!T.__ntVoice });
        const ready = Math.round(performance.now() - t0); await new Promise(r => setTimeout(r, 5000));
        T.__ev = []; for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'touchend', 'click', 'contextmenu']) T.addEventListener(t, e => { const L = T.__triLive; T.__ev.push(t + ':' + (e.target.id || e.target.tagName) + '@' + T.document.body.dataset.ux + (t === 'pointerup' && L ? ' 還有聲音 ' + Math.round(L.playEnd - T.performance.now()) + 'ms，這段' + (L.turn && !L.turn.over ? '還沒完' : '完了') + '，時鐘' + !!(T.__playClk && T.__playClk.ok()) : '')); }, true);   // 停不住時看得出當下有沒有聲音
        T.__said = []; let last = ''; T.setInterval(() => { const s = T.document.getElementById('cap').textContent; if (s !== last) { last = s; T.__said.push(s.slice(0, 24)); } }, 60);
        const r = T.document.getElementById('vbtn').getBoundingClientRect(); return JSON.stringify({ x: r.x + r.width / 2, y: r.y + r.height / 2, top, ready });
        """, wait: 330)
        XCTAssertNil(a["stuck"], "語音鍵一直沒出來")
        if a["stuck"] != nil { return }
        let top = try XCTUnwrap(a["top"] as? Double)   // 網頁從狀態列下面開始，觸控用的是整個螢幕的座標
        let x = try XCTUnwrap(a["x"] as? Double), y = try XCTUnwrap(a["y"] as? Double) + top
        func swipe(_ dx: Double) -> [[Double]] { (0...10).map { [Double($0) * 0.025, x + dx * Double($0) / 10, y] } }
        play([[[0, x, y], [0.08, x, y]]])
        // 聽寫的連線還沒接上時，說的話沒有人聽到：說到有人聽到為止
        let b = try more(n, js: T + "for (const t0 = performance.now(); performance.now() - t0 < 60000 && !T.document.body.classList.contains('live');) await new Promise(r => setTimeout(r, 250)); let heard = false; for (const t0 = performance.now(); performance.now() - t0 < 60000 && !(heard = T.__say('我想學導數'));) await new Promise(r => setTimeout(r, 250)); " + speaking.replacingOccurrences(of: T, with: "") + "return JSON.stringify({ heard, ux: T.document.body.dataset.ux, live: T.document.body.classList.contains('live'), gum: T.__gum, ev: T.__ev.slice(0, 8), hint: (T.document.getElementById('hint') || {}).textContent, y: T.__ntLine.st().LY, free: (() => { const Y = T.__ntLine.st().LY, on = x => (T.document.elementFromPoint(x, Y) || {}).id === 'lnHit'; for (let x = 40; x < T.innerWidth - 40; x += 4) if ([-28, -14, 0, 14, 28].every(d => on(x + d))) return x; return -1; })() });", wait: 260)   // 三段各等一分鐘左右，加起來會超過原本的 170 秒，超過時只看得到「檔案不存在」，不知道卡在哪一段
        XCTAssertEqual(b["live"] as? Bool, true, "按語音鍵沒有開始上課")
        let ly = try XCTUnwrap(b["y"] as? Double) + top, lx = try XCTUnwrap(b["free"] as? Double)   // 線上沒有按鍵的地方：按鍵的位置會跟著版面改
        XCTAssertGreaterThan(lx, 0, "線上找不到可以點的地方")
        let tap = [[0, lx, ly], [0.08, lx, ly]]

        play([tap])
        let c = try more(n, js: state)
        shot("voice-stopped")
        XCTAssertEqual(c["held"] as? Bool, true, "點線沒有停")
        XCTAssertEqual(c["mic"] as? Bool, false, "停了麥克風還開著")
        XCTAssertEqual(c["word"] as? Bool, false, "點線時按到剛冒出來的字")
        play([tap])
        let d = try more(n, js: state)
        XCTAssertEqual(d["held"] as? Bool, false, "再點一下沒有繼續")
        XCTAssertEqual(d["mic"] as? Bool, true, "繼續後麥克風沒有打開")
        XCTAssertEqual(d["ux"] as? String, "speak", "繼續後老師沒有接著講")
        XCTAssertEqual((d["said"] as? [String])?.contains { $0.hasPrefix("你：") && !$0.contains("導數") }, false, "停和繼續不應該變成說話")

        play([swipe(-100)])
        let e = try more(n, js: state)
        XCTAssertEqual((e["said"] as? [String])?.contains { $0.contains("再說一次") }, true, "左滑沒有再講一次")
        XCTAssertEqual(e["live"] as? Bool, true, "左滑變成下課")
        _ = try more(n, js: speaking + "return '{}';")
        play([swipe(100)])
        let f = try more(n, js: state)
        XCTAssertEqual((f["said"] as? [String])?.contains { $0.contains("跳過") }, true, "右滑沒有往下")
        // 前一段可能快講完了：再問一句，等老師重新開口才按
        _ = try more(n, js: T + "T.__say('那下一段呢'); for (let i = 0; i < 40 && T.document.body.dataset.ux === 'speak'; i++) await new Promise(r => setTimeout(r, 100)); " + speaking.replacingOccurrences(of: T, with: "") + "return '{}';")
        // 手掌靠在線上（按很久）不算點；語音鍵按多久都算點一下
        play([[[0, lx, ly], [1.6, lx, ly]]])
        let palm = try more(n, js: state)
        XCTAssertEqual(palm["held"] as? Bool, false, "手掌靠在線上，老師停了")
        XCTAssertEqual(palm["mic"] as? Bool, true, "手掌靠在線上，麥克風關了")
        XCTAssertEqual(palm["sel"] as? String, "", "按住變成選字")
        play([[[0, x, y], [0.9, x, y]]])
        let g = try more(n, js: state)
        XCTAssertEqual(g["held"] as? Bool, true, "按久一點語音鍵，老師沒有停")
        XCTAssertEqual(g["mic"] as? Bool, false, "停住時麥克風還開著")
        XCTAssertEqual(g["sel"] as? String, "", "按住變成選字")
        XCTAssertEqual(g["gum"] as? Int, 1, "上課中又重新要了麥克風")
        shot("voice-stopped-long")
        // 停久了只剩小顆「繼續」：點一下要接著講，補的那下 click 不可以又停住
        let i = try more(n, js: T + "for (let i = 0; i < 80 && !T.document.documentElement.classList.contains('lnS'); i++) await new Promise(r => setTimeout(r, 250)); await new Promise(r => setTimeout(r, 1500)); const h = T.document.elementFromPoint(\(x), \(y - top)); return JSON.stringify({ small: !!(h && h.closest('#lnGoB')) });")
        XCTAssertEqual(i["small"] as? Bool, true, "停久了沒有剩下小顆繼續")
        play([[[0, x, y], [0.08, x, y]]])
        let j = try more(n, js: state)
        XCTAssertEqual(j["held"] as? Bool, false, "點小顆繼續沒有接著講")
        _ = try more(n, js: "['nt_srv_sess', 'nt_srv'].forEach(k => localStorage.removeItem(k)); return '{}';")
    }
}
