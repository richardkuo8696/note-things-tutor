import UIKit
import UniformTypeIdentifiers

/// 從其他筆記 App 搬過來：使用者選一個放著匯出檔的資料夾，App 只讀、不寫，之後自己看有沒有新的。
/// 和 Android 的 NTMove.java 同一套約定（app/move.js）。清單和檔案內容由 WebFiles 從 /__move/ 給網頁。
final class MoveFolder: NSObject, UIDocumentPickerDelegate {
    private static let key = "moveFolder"
    private static let kinds: Set<String> = ["pdf", "sdocx", "zip", "goodnotes", "note", "ntb", "one", "onepkg"]
    private var done: ((Bool, String) -> Void)?

    func pick(from v: UIViewController, _ done: @escaping (Bool, String) -> Void) {
        self.done = done
        let p = UIDocumentPickerViewController(forOpeningContentTypes: [.folder])
        p.delegate = self
        v.present(p, animated: true)
    }

    func documentPicker(_ c: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let u = urls.first else { return finish(false, "沒有選資料夾") }
        let open = u.startAccessingSecurityScopedResource()
        defer { if open { u.stopAccessingSecurityScopedResource() } }
        do {
            UserDefaults.standard.set(try u.bookmarkData(), forKey: Self.key)
            finish(true, u.lastPathComponent)
        } catch { finish(false, "這個資料夾不能用，換一個") }
    }

    func documentPickerWasCancelled(_ c: UIDocumentPickerViewController) { finish(false, "沒有選資料夾") }
    private func finish(_ ok: Bool, _ text: String) { done?(ok, text); done = nil }

    func clear() { UserDefaults.standard.removeObject(forKey: Self.key) }

    /// 打開記住的資料夾做一件事。沒選過、被刪掉或權限沒了 → nil
    private func with<T>(_ work: (URL) -> T?) -> T? {
        #if DEBUG
        if let d = ProcessInfo.processInfo.environment["NT_MOVE_DIR"] { return work(URL(fileURLWithPath: d, isDirectory: true)) }
        #endif
        var stale = false
        guard let b = UserDefaults.standard.data(forKey: Self.key),
              let u = try? URL(resolvingBookmarkData: b, bookmarkDataIsStale: &stale) else { return nil }
        let open = u.startAccessingSecurityScopedResource()
        defer { if open { u.stopAccessingSecurityScopedResource() } }
        if stale, let n = try? u.bookmarkData() { UserDefaults.standard.set(n, forKey: Self.key) }
        return work(u)
    }

    /// /__move/list → [{id, path, size, t}]；/__move/file?id=… → 檔案內容。在背景執行緒呼叫
    func answer(_ url: URL) -> Data? {
        if url.path == "/__move/list" { return with(list) }
        guard url.path == "/__move/file",
              let id = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: { $0.name == "id" })?.value else { return nil }
        return with { self.read($0, id) }
    }

    private func list(_ dir: URL) -> Data? {
        var out: [[String: Any]] = []
        var failed = false
        coordinate(dir) { d in failed = !self.walk(d, "", 0, &out) }
        return failed ? nil : try? JSONSerialization.data(withJSONObject: out)
    }

    /// 往下八層，最多 5000 個。回傳這一層讀不讀得到
    @discardableResult
    private func walk(_ dir: URL, _ prefix: String, _ depth: Int, _ out: inout [[String: Any]]) -> Bool {
        let keys: [URLResourceKey] = [.isDirectoryKey, .fileSizeKey, .contentModificationDateKey]
        guard let kids = try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: keys) else { return false }
        for f in kids where out.count < 5000 {
            var name = f.lastPathComponent
            if name.hasPrefix("."), name.hasSuffix(".icloud") { name = String(name.dropFirst().dropLast(7)) }   // 還在 iCloud、沒下載的檔案
            if name.hasPrefix(".") { continue }
            let v = try? f.resourceValues(forKeys: Set(keys))
            if Self.kinds.contains((name as NSString).pathExtension.lowercased()), v?.isDirectory != true {
                out.append(["id": prefix + name, "path": prefix + name, "size": v?.fileSize ?? 0,
                            "t": Int((v?.contentModificationDate?.timeIntervalSince1970 ?? 0) * 1000)])
            } else if v?.isDirectory == true, depth < 8 { walk(f, prefix + name + "/", depth + 1, &out) }
        }
        return true
    }

    private func read(_ dir: URL, _ id: String) -> Data? {
        let f = dir.appendingPathComponent(id).standardizedFileURL
        guard f.path.hasPrefix(dir.standardizedFileURL.path + "/") else { return nil }
        var data: Data?
        coordinate(f) { data = try? Data(contentsOf: $0) }
        return data
    }

    /// 經過檔案協調：在 iCloud 上的會先下載好
    private func coordinate(_ u: URL, _ work: (URL) -> Void) {
        var e: NSError?
        NSFileCoordinator().coordinate(readingItemAt: u, options: [], error: &e, byAccessor: work)
    }
}
