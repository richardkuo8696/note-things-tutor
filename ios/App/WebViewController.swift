import UIKit
import WebKit

/// iPad 外殼：一個 WKWebView 開正式版 app.html（學習、筆記、並排都在同一頁裡切換）。
final class WebViewController: UIViewController, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler, UIDocumentPickerDelegate, UIPencilInteractionDelegate {
    private(set) var web: WKWebView!
    private let update = WebUpdate()
    private lazy var files = WebFiles(root: update.dir)
    private var leftAt = Date()
    private var loads = 0
    private var scribble: (UIView, UIInteraction)?
    private var printWeb: WKWebView?
    private var printName = ""
    private var saving: URL?
    private var edge = UIColor.systemBackground

    /// 滿版：網頁鋪到螢幕四邊，狀態列藏起來、底下那條橫線沒在碰時自己消失。
    /// 只有整個螢幕都給這個 App 時才這樣；分割畫面或縮成視窗時，上方有系統的視窗按鍵，照安全範圍讓開
    private var full = false
    private var fullEdges: [NSLayoutConstraint] = []
    private var safeEdges: [NSLayoutConstraint] = []
    override var prefersStatusBarHidden: Bool { full }
    override var prefersHomeIndicatorAutoHidden: Bool { full }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        guard let w = view.window else { return }
        let s = w.screen.bounds.size, on = abs(w.bounds.width - s.width) < 1 && abs(w.bounds.height - s.height) < 1
        guard on != full else { return }
        full = on
        NSLayoutConstraint.deactivate(on ? safeEdges : fullEdges)
        NSLayoutConstraint.activate(on ? fullEdges : safeEdges)
        view.keyboardLayoutGuide.usesBottomSafeArea = !on
        setNeedsStatusBarAppearanceUpdate()
        setNeedsUpdateOfHomeIndicatorAutoHidden()
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { edge.isLight(in: traitCollection) ? .darkContent : .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        if let hex = UserDefaults.standard.string(forKey: "edgeHex"), let c = UIColor(hex: hex) { edge = c }

        let conf = WKWebViewConfiguration()
        conf.setURLSchemeHandler(files, forURLScheme: WebFiles.scheme)
        conf.allowsInlineMediaPlayback = true
        conf.mediaTypesRequiringUserActionForPlayback = []          // 老師的聲音不用先點畫面
        conf.defaultWebpagePreferences.preferredContentMode = .mobile   // 不然 iPad 會自稱 Mac，網頁的平板省效能設定不會開
        conf.applicationNameForUserAgent = "NotesApp/1 NoteThings/2 NoteThingsIOS/1"
        for name in ["shell", "pencil"] {
            let js = try! String(contentsOf: Bundle.main.url(forResource: name, withExtension: "js")!, encoding: .utf8)
            conf.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        }
        #if DEBUG
        if ProcessInfo.processInfo.environment["NT_PROBE_JS"] != nil {   // 自動檢查時不要跳開場引導
            conf.userContentController.addUserScript(WKUserScript(source: "try { localStorage.setItem('nt_flow', '1') } catch (e) {}", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        #endif
        conf.userContentController.add(self, name: "shell")

        web = WKWebView(frame: .zero, configuration: conf)
        web.uiDelegate = self
        web.navigationDelegate = self
        web.isOpaque = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        web.isInspectable = true
        #endif
        web.translatesAutoresizingMaskIntoConstraints = false
        setScribble(false)
        view.addSubview(web)
        let safe = view.safeAreaLayoutGuide
        safeEdges = [
            web.topAnchor.constraint(equalTo: safe.topAnchor),
            web.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: safe.trailingAnchor)
        ]
        fullEdges = [
            web.topAnchor.constraint(equalTo: view.topAnchor),
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ]
        // 底部：鍵盤出來時整頁讓開；沒鍵盤＝螢幕底（滿版）或安全範圍底部（視窗）
        NSLayoutConstraint.activate(safeEdges + [web.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor)])
        let pencil = UIPencilInteraction()
        pencil.delegate = self
        view.addInteraction(pencil)
        paintEdge()
        start()
        lookForUpdate()
        let nc = NotificationCenter.default
        nc.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in self?.leftAt = Date() }
        nc.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { [weak self] _ in self?.back() }
        #if DEBUG
        probe()
        #endif
    }

    /// 「隨手寫」：系統會先攔下筆的觸控，判斷是不是要寫成文字，連續快寫時有幾筆就到不了筆記頁。
    /// 看得到筆記的紙時關掉，其他畫面（學習、檔案）照常可以用筆寫進打字欄位；要不要關由 pencil.js 通知，一開始先關。
    /// WebKit 沒有給開關，只能把它裝在內容畫面上的互動拿下來、放回去。網頁程序重開時它會再裝一個新的，所以每次載入都重做
    private func setScribble(_ on: Bool) {
        for v in web.scrollView.subviews {
            for i in v.interactions where String(describing: type(of: i)).contains("Scribble") {
                scribble = (v, i)
                if !on { v.removeInteraction(i) }
            }
        }
        if on, let (v, i) = scribble, i.view == nil { v.addInteraction(i) }
    }

    func webView(_ w: WKWebView, didCommit navigation: WKNavigation!) {
        guard w === web else { return }
        scribble = nil
        setScribble(false)
        (view.window as? PenWindow)?.paper = false
    }

    // MARK: 開啟網頁與自動更新（WebUpdate）

    private func start() {
        files.root = update.dir
        loads += 1
        web.load(URLRequest(url: WebFiles.home))
        if update.unproven { prove(loads, left: 15) }
    }

    /// 剛換上的新版：30 秒內主畫面和學習頁有開起來才算數，不然退回上一版
    private func prove(_ load: Int, left: Int) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
            guard let self, load == self.loads, self.update.unproven else { return }
            let js = "const d = document.getElementById('fT')?.contentDocument; return typeof window.__v5Bridge === 'function' && d?.readyState === 'complete' && d.body.childElementCount > 0"
            self.web.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { [weak self] r in
                guard let self, load == self.loads else { return }
                if case .success(let v) = r, v as? Bool == true { return self.update.markGood() }
                if left > 1 { return self.prove(load, left: left - 1) }
                self.update.markBad()
                self.start()
            }
        }
    }

    private func lookForUpdate() {
        update.check { [weak self] in self?.hint("新版已下載，下次開啟就會換上") }
    }

    /// iPad 的 App 常常一直留在背景，不會重開：離開 15 分鐘以上又沒在上課，回來時直接換上新版
    private func back() {
        if update.hasNewer, Date().timeIntervalSince(leftAt) > 900, web.microphoneCaptureState == .none {
            update.choose()
            start()
        }
        lookForUpdate()
    }

    /// 底部的小字，幾秒後自己消失，不擋操作
    private func hint(_ text: String) {
        let l = UILabel()
        l.text = "　" + text + "　"
        l.font = .preferredFont(forTextStyle: .subheadline)
        l.textColor = .systemBackground
        l.backgroundColor = UIColor.label.withAlphaComponent(0.85)
        l.layer.cornerRadius = 18
        l.clipsToBounds = true
        l.isUserInteractionEnabled = false
        l.alpha = 0
        l.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(l)
        NSLayoutConstraint.activate([
            l.heightAnchor.constraint(equalToConstant: 36),
            l.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            l.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor, constant: -84)
        ])
        UIView.animate(withDuration: 0.25) { l.alpha = 1 }
        UIView.animate(withDuration: 0.25, delay: 3, options: []) { l.alpha = 0 } completion: { _ in l.removeFromSuperview() }
    }

    // MARK: 網頁呼叫外殼

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard m.frameInfo.securityOrigin.protocol == WebFiles.scheme, let o = m.body as? [String: Any] else { return }
        switch o["do"] as? String {
        case "edge":
            guard let hex = o["hex"] as? String, let c = UIColor(hex: hex) else { return }
            UserDefaults.standard.set(hex, forKey: "edgeHex")
            edge = c
            paintEdge()
        case "paper":
            let on = o["on"] as? Bool ?? false
            setScribble(!on)
            (view.window as? PenWindow)?.paper = on
        case "save":
            guard let b64 = o["data"] as? String, let data = Data(base64Encoded: b64, options: .ignoreUnknownCharacters) else { return say("存檔失敗") }
            save(data, name: o["name"] as? String ?? "download")
        case "movePick":
            files.move.pick(from: front) { [weak self] ok, text in
                self?.web.callAsyncJavaScript("window.__ntMoveResult && window.__ntMoveResult(ok, text)", arguments: ["ok": ok, "text": text], in: nil, in: .page)
            }
        case "moveClear": files.move.clear()
        case "print":
            printHTML(o["html"] as? String ?? "", name: o["name"] as? String ?? "Note Things")
        default: break
        }
    }

    private func paintEdge() {
        view.backgroundColor = edge
        web.backgroundColor = edge
        setNeedsStatusBarAppearanceUpdate()
    }

    /// 讓學生選要存到「檔案」App 的哪裡
    private func save(_ data: Data, name: String) {
        let safe = name.components(separatedBy: CharacterSet(charactersIn: "/\\:")).joined(separator: "-")
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        let file = dir.appendingPathComponent(safe.isEmpty ? "download" : safe)
        do {
            try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            try data.write(to: file)
        } catch { return say("存檔失敗：" + error.localizedDescription) }
        saving = dir
        let p = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
        p.delegate = self
        front.present(p, animated: true)
    }

    func documentPicker(_ c: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) { cleanSaving() }
    func documentPickerWasCancelled(_ c: UIDocumentPickerViewController) { cleanSaving() }
    private func cleanSaving() { if let d = saving { try? FileManager.default.removeItem(at: d) }; saving = nil }

    /// 網頁把排好的 HTML 交過來，載入後開系統列印（可以存成 PDF）
    private func printHTML(_ html: String, name: String) {
        let w = WKWebView(frame: CGRect(x: 0, y: 0, width: 794, height: 1123))
        w.navigationDelegate = self
        printWeb = w
        printName = name
        w.loadHTMLString(html, baseURL: nil)
    }

    func webView(_ w: WKWebView, didFinish navigation: WKNavigation!) {
        guard w === printWeb else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in   // 等數學式排好
            guard let self, w === self.printWeb else { return }
            let info = UIPrintInfo(dictionary: nil)
            info.jobName = self.printName
            info.outputType = .general
            let p = UIPrintInteractionController.shared
            p.printInfo = info
            p.printFormatter = w.viewPrintFormatter()
            p.present(from: CGRect(x: self.view.bounds.midX, y: self.view.bounds.midY, width: 1, height: 1), in: self.view, animated: true) { _, _, _ in self.printWeb = nil }
        }
    }

    // MARK: Apple Pencil 點兩下、擠壓（怎麼反應由 pencil.js 決定）

    func pencilInteractionDidTap(_ i: UIPencilInteraction) {   // iPadOS 17.5 以前
        if #available(iOS 17.5, *) { return }
        pencil("tap", UIPencilInteraction.preferredTapAction, nil)
    }

    @available(iOS 17.5, *)
    func pencilInteraction(_ i: UIPencilInteraction, didReceiveTap tap: UIPencilInteraction.Tap) {
        pencil("tap", UIPencilInteraction.preferredTapAction, tap.hoverPose?.location)
    }

    @available(iOS 17.5, *)
    func pencilInteraction(_ i: UIPencilInteraction, didReceiveSqueeze squeeze: UIPencilInteraction.Squeeze) {
        if squeeze.phase == .began { pencil("squeeze", UIPencilInteraction.preferredSqueezeAction, squeeze.hoverPose?.location) }
    }

    private func pencil(_ gesture: String, _ pref: UIPencilPreferredAction, _ at: CGPoint?) {
        var name = "ignore"
        switch pref {
        case .switchEraser: name = "switchEraser"
        case .switchPrevious: name = "switchPrevious"
        case .showColorPalette: name = "showColorPalette"
        case .showInkAttributes: name = "showInkAttributes"
        default: if #available(iOS 17.5, *), pref == .showContextualPalette { name = "showContextualPalette" }
        }
        var d: [String: Any] = ["g": gesture, "d": ["pref": name]]
        if let p = at.map({ view.convert($0, to: web) }) { d["d"] = ["pref": name, "x": p.x, "y": p.y] as [String: Any] }
        web.callAsyncJavaScript("window.__ntPencil && window.__ntPencil(g, d)", arguments: d, in: nil, in: .page)
    }

    // MARK: 網頁導覽與權限

    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard w === web, let u = a.request.url, let s = u.scheme?.lowercased(), a.targetFrame?.isMainFrame != false,
              ["http", "https", "mailto"].contains(s) else { return decisionHandler(.allow) }
        UIApplication.shared.open(u)   // 外部連結開 Safari，App 自己的頁面不會被換掉
        decisionHandler(.cancel)
    }

    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? { nil }

    func webView(_ w: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(origin.protocol == WebFiles.scheme && type == .microphone ? .grant : .deny)   // iPadOS 自己還會問一次麥克風權限
    }

    /// 記憶體不足時系統會關掉網頁程序，畫面會變空白：重新載入（筆記都已存在 IndexedDB）
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { if w === web { start() } }

    // MARK: 網頁的 alert／confirm／prompt（WKWebView 不會自己顯示）

    private var front: UIViewController { var v: UIViewController = self; while let n = v.presentedViewController { v = n }; return v }

    private func say(_ text: String) {
        let a = UIAlertController(title: nil, message: text, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "好", style: .default))
        front.present(a, animated: true)
    }

    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage t: String, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: t, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "好", style: .default) { _ in done() })
        front.present(a, animated: true)
    }

    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage t: String, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: t, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in done(false) })
        a.addAction(UIAlertAction(title: "確定", style: .default) { _ in done(true) })
        front.present(a, animated: true)
    }

    func webView(_ w: WKWebView, runJavaScriptTextInputPanelWithPrompt t: String, defaultText: String?, initiatedByFrame f: WKFrameInfo, completionHandler done: @escaping (String?) -> Void) {
        let a = UIAlertController(title: nil, message: t, preferredStyle: .alert)
        a.addTextField { $0.text = defaultText }
        a.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in done(nil) })
        a.addAction(UIAlertAction(title: "確定", style: .default) { [weak a] _ in done(a?.textFields?.first?.text) })
        front.present(a, animated: true)
    }

    // MARK: 雲端自動檢查（只有 Debug 版有，UITests 用）

    #if DEBUG
    /// NT_PROBE_JS：啟動 NT_PROBE_AFTER 秒後在網頁裡執行的程式，回傳值寫到 NT_PROBE_OUT
    private func probe() {
        let env = ProcessInfo.processInfo.environment
        guard let js = env["NT_PROBE_JS"], let out = env["NT_PROBE_OUT"] else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + (Double(env["NT_PROBE_AFTER"] ?? "") ?? 15)) { [weak self] in self?.whenLoaded(120) { self?.probe(js, out) } }
    }

    /// 雲端機器慢：網頁還沒換好就跑，會跑在空白頁上然後被丟掉
    private func whenLoaded(_ left: Int, _ go: @escaping () -> Void) {
        web.evaluateJavaScript("typeof window.__v5Bridge === 'function'") { [weak self] r, _ in
            if r as? Bool == true || left == 0 { return go() }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self?.whenLoaded(left - 1, go) }
        }
    }

    private func probe(_ js: String, _ out: String) {
        let left = web.scrollView.subviews.flatMap(\.interactions).map { String(describing: type(of: $0)) }
        web.callAsyncJavaScript(js, arguments: ["interactions": left, "update": update.last, "top": web.frame.minY], in: nil, in: .page) { [weak self] r in
            let s: String
            switch r {
            case .success(let v): s = String(describing: v)
            case .failure(let e): s = "ERROR " + String(describing: e)
            }
            try? s.write(toFile: out, atomically: true, encoding: .utf8)
            self?.nextProbe(out)
        }
    }

    /// 測試做完一段真觸控後，把下一段 js 放到 out.next
    private func nextProbe(_ out: String) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in
            guard let js = try? String(contentsOfFile: out + ".next", encoding: .utf8) else { self?.nextProbe(out); return }
            try? FileManager.default.removeItem(atPath: out + ".next")
            self?.probe(js, out)
        }
    }
    #endif
}

private extension UIColor {
    convenience init?(hex: String) {
        guard hex.count == 7, hex.hasPrefix("#"), let n = UInt32(hex.dropFirst(), radix: 16) else { return nil }
        self.init(red: CGFloat(n >> 16 & 255) / 255, green: CGFloat(n >> 8 & 255) / 255, blue: CGFloat(n & 255) / 255, alpha: 1)
    }

    func isLight(in t: UITraitCollection) -> Bool {
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0
        resolvedColor(with: t).getRed(&r, green: &g, blue: &b, alpha: nil)
        return 0.299 * r + 0.587 * g + 0.114 * b >= 0.55
    }
}
