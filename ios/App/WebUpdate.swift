import CryptoKit
import Foundation

/// 網頁自動更新：開 App 時到 GitHub Release「ipad-web」看有沒有新的網頁，下載好、核對過，下次開啟就換上，不用重裝 App。
///
/// - 檔案由 `.github/workflows/ipad-web.yml` 在 main 上線時用 `ios/pack.py` 包好：web.json（版本、大小、SHA-256）＋ web.pack。
/// - 網址一直是 notethings://localhost，只換檔案的來源資料夾，所以筆記和設定不受影響。
/// - 沒網路、下載不完整、核對不符：繼續用現在的版本。
/// - 新版打不開（或連續兩次還沒開好就關掉）：記成壞的，退回上一個能用的版本；都沒有就用 App 內建的。
final class WebUpdate {
    /// 外殼的能力版本。網頁需要更新的外殼時（pack.py 的 NEED 比較大），舊的 App 不會去抓，要重裝。
    static let shell = 1

    private(set) var dir: URL        // 使用中的網頁資料夾
    private(set) var current: Int    // 使用中的版本（commit 時間，秒）
    private let builtinDir = Bundle.main.resourceURL!.appendingPathComponent("Web")
    private let builtin: Int
    private var root: URL
    private let store = UserDefaults.standard
    private var busy = false
    /// 最近一次檢查的結果，自動檢查用
    private(set) var last = ""
    private var lastCheck = Date.distantPast
    private lazy var net: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 20
        c.allowsConstrainedNetworkAccess = false   // 低數據模式不下載
        return URLSession(configuration: c)
    }()

    private var base: URL {
        #if DEBUG
        if let s = ProcessInfo.processInfo.environment["NT_UPDATE_URL"], let u = URL(string: s) { return u }
        #endif
        return URL(string: "https://github.com/richardkuo8696/note-things-tutor/releases/download/ipad-web/")!
    }

    private var ready: Int { get { store.integer(forKey: "webReady") } set { store.set(newValue, forKey: "webReady") } }
    private var good: Int { get { store.integer(forKey: "webGood") } set { store.set(newValue, forKey: "webGood") } }
    private var bad: Int { get { store.integer(forKey: "webBad") } set { store.set(newValue, forKey: "webBad") } }
    private var tries: Int { get { store.integer(forKey: "webTries") } set { store.set(newValue, forKey: "webTries") } }

    private struct Info: Decodable { let t: Int; let need: Int; let size: Int; let sha256: String }
    private struct Version: Decodable { let t: Int }

    init() {
        root = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("web")
        try? FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        var v = URLResourceValues()
        v.isExcludedFromBackup = true
        try? root.setResourceValues(v)
        let own = try? JSONDecoder().decode(Version.self, from: Data(contentsOf: builtinDir.appendingPathComponent("webver.json")))
        builtin = own?.t ?? 0
        dir = builtinDir
        current = builtin
        choose()
    }

    private func folder(_ t: Int) -> URL { root.appendingPathComponent(String(t)) }
    private func usable(_ t: Int) -> Bool { t > builtin && t != bad && Self.complete(folder(t)) }

    /// 主要的三頁都在而且不是空殼
    private static func complete(_ d: URL) -> Bool {
        ["app.html", "app-learn.html", "app-notes.html"].allSatisfy {
            ((try? d.appendingPathComponent($0).resourceValues(forKeys: [.fileSizeKey]))?.fileSize ?? 0) > 20_000
        }
    }

    /// 選這次要用的版本：新的 → 上一個確定能用的 → 內建
    func choose() {
        if usable(ready), ready != good {
            if tries < 2 { tries += 1 } else { bad = ready }
        }
        let t = [ready, good].first(where: usable)
        dir = t.map(folder) ?? builtinDir
        current = t ?? builtin
    }

    /// 使用中的版本還沒確認過能用
    var unproven: Bool { current != builtin && current != good }
    var hasNewer: Bool { usable(ready) && ready > current }
    func markGood() { guard unproven else { return }; good = current; tries = 0 }
    func markBad() { guard unproven else { return }; bad = current; choose() }

    /// 背景檢查，10 分鐘內不重複。下載好新版時在主執行緒呼叫 done。
    func check(_ done: @escaping () -> Void) {
        guard !busy, Date().timeIntervalSince(lastCheck) > 600 else { return }
        busy = true
        lastCheck = Date()
        let have = max(current, usable(ready) ? ready : 0), broken = bad, keep = Set([current, good, ready].map(String.init))
        Task.detached(priority: .utility) { [self] in
            let r = await fetch(newerThan: have, except: broken, keep: keep)
            await MainActor.run {
                busy = false
                guard case .success(let t) = r else { last = "沒有換：\(r)"; return }
                last = "下載好 \(t)"
                tries = 0
                ready = t
                done()
            }
        }
    }

    private func get(_ name: String) async throws -> Data {
        let r = URLRequest(url: base.appendingPathComponent(name), cachePolicy: .reloadIgnoringLocalCacheData)
        let (d, res) = try await net.data(for: r)
        if let h = res as? HTTPURLResponse, h.statusCode != 200 { throw URLError(.badServerResponse) }
        return d
    }

    private enum No: Error { case notNewer, broken }

    private func fetch(newerThan have: Int, except broken: Int, keep: Set<String>) async -> Result<Int, Error> {
        let fm = FileManager.default
        for old in (try? fm.contentsOfDirectory(atPath: root.path)) ?? [] where !keep.contains(old) {
            try? fm.removeItem(at: root.appendingPathComponent(old))
        }
        do {
            let info = try JSONDecoder().decode(Info.self, from: await get("web.json"))
            guard info.t > have, info.t != broken, info.need <= Self.shell else { return .failure(No.notNewer) }
            let pack = try await get("web.pack")
            guard pack.count == info.size,
                  SHA256.hash(data: pack).map({ String(format: "%02x", $0) }).joined() == info.sha256 else { return .failure(No.broken) }
            let tmp = root.appendingPathComponent("tmp")
            defer { try? fm.removeItem(at: tmp) }
            guard try Self.unpack(pack, to: tmp), Self.complete(tmp) else { return .failure(No.broken) }
            try? fm.removeItem(at: folder(info.t))
            try fm.moveItem(at: tmp, to: folder(info.t))
            return .success(info.t)
        } catch { return .failure(error) }
    }

    /// web.pack＝壓縮過的「一行 JSON 檔案清單 [[路徑, 大小], …]」＋所有檔案內容接在一起（ios/pack.py）
    private static func unpack(_ pack: Data, to dir: URL) throws -> Bool {
        let all = try (pack as NSData).decompressed(using: .zlib) as Data
        guard let nl = all.firstIndex(of: 10),
              let list = try JSONSerialization.jsonObject(with: all[..<nl]) as? [[Any]] else { return false }
        var at = nl + 1
        for item in list {
            guard item.count == 2, let path = item[0] as? String, let size = item[1] as? Int, size >= 0, at + size <= all.endIndex,
                  !path.hasPrefix("/"), !path.split(separator: "/").contains("..") else { return false }
            let file = dir.appendingPathComponent(path)
            try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
            try all[at..<(at + size)].write(to: file)
            at += size
        }
        return at == all.endIndex
    }
}
