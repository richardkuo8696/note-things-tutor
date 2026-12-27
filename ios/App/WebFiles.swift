import WebKit

/// 把網頁（App 內建的 Web 資料夾，或 WebUpdate 下載的新版）用 notethings://localhost/ 提供給 WKWebView。
/// 筆記、設定（IndexedDB、localStorage）都綁在這個來源上，上線後網址不可以再改，不然使用者的筆記會看不到。
final class WebFiles: NSObject, WKURLSchemeHandler {
    static let scheme = "notethings"
    static let origin = "notethings://localhost"
    static let home = URL(string: origin + "/app.html")!

    var root: URL { didSet { root = root.standardizedFileURL } }   // 只在重新載入整頁前換，同一頁不會混到兩個版本
    let move = MoveFolder()
    private let queue = DispatchQueue(label: "web-files", qos: .userInitiated, attributes: .concurrent)
    private var live = Set<ObjectIdentifier>()   // 只在主執行緒用：被取消的請求不可以再回覆，否則會當掉

    init(root: URL) { self.root = root.standardizedFileURL }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let id = ObjectIdentifier(task)
        live.insert(id)
        let url = task.request.url!
        let root = self.root
        let file = root.appendingPathComponent(url.path).standardizedFileURL
        let inside = file.path.hasPrefix(root.path + "/")
        queue.async {
            let data = url.path.hasPrefix("/__move/") ? self.move.answer(url) : inside ? try? Data(contentsOf: file, options: .mappedIfSafe) : nil
            DispatchQueue.main.async {
                guard self.live.remove(id) != nil else { return }
                let head = ["Content-Type": data == nil ? "text/plain" : Self.mime(file.pathExtension),
                            "Content-Length": String(data?.count ?? 0), "Cache-Control": "no-cache"]
                task.didReceive(HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: head)!)
                task.didReceive(data ?? Data())
                task.didFinish()
            }
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) { live.remove(ObjectIdentifier(task)) }

    private static func mime(_ ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "mp3": return "audio/mpeg"
        case "wasm": return "application/wasm"
        case "woff2": return "font/woff2"
        default: return "application/octet-stream"
        }
    }
}
