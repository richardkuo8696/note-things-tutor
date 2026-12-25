import UIKit
import WebKit

/// 每一筆 Apple Pencil 的完整軌跡，直接從系統送進視窗的觸控記下來。
/// WebKit 的觸控要等手勢判斷結束才會重新開始接收，連續快寫時會整筆漏掉或只收到一段；這裡在手勢判斷之前，不會漏。
/// 寫字照常由網頁即時處理，放開後把這一筆交給 pencil.js 核對，漏的才補上。
final class PenWindow: UIWindow {
    weak var web: WKWebView?
    /// 看得到紙的時候才需要核對
    var paper = false
    private var live: [ObjectIdentifier: [[Double]]] = [:]
    private var began: [ObjectIdentifier: TimeInterval] = [:]
    #if DEBUG
    private let fingers = ProcessInfo.processInfo.environment["NT_PEN_FINGER"] != nil   // 模擬器沒有 Pencil
    #else
    private let fingers = false
    #endif

    override func sendEvent(_ event: UIEvent) {
        if paper, event.type == .touches, let web, let all = event.allTouches {
            for t in all where t.type == .pencil || fingers { note(t, event, web) }
        }
        super.sendEvent(event)
    }

    private func note(_ t: UITouch, _ event: UIEvent, _ web: WKWebView) {
        let id = ObjectIdentifier(t)
        if t.phase == .began {
            guard t.view?.isDescendant(of: web) == true else { return }
            live[id] = []
            began[id] = t.timestamp
        }
        guard live[id] != nil, t.phase != .stationary else { return }
        for q in event.coalescedTouches(for: t) ?? [t] {
            let p = q.preciseLocation(in: web)
            let force = q.maximumPossibleForce > 0 ? q.force / q.maximumPossibleForce : 0
            live[id]?.append([(p.x * 100).rounded() / 100, (p.y * 100).rounded() / 100, (force * 1000).rounded() / 1000])
        }
        guard t.phase == .ended || t.phase == .cancelled else { return }
        let now = ProcessInfo.processInfo.systemUptime
        let stroke: [String: Any] = [
            "pts": live[id] ?? [], "pen": t.type == .pencil, "cancelled": t.phase == .cancelled,
            "from": (now - (began[id] ?? now)) * 1000, "to": (now - t.timestamp) * 1000   // 幾毫秒前下筆、放開
        ]
        live[id] = nil
        began[id] = nil
        guard let d = try? JSONSerialization.data(withJSONObject: stroke), let s = String(data: d, encoding: .utf8) else { return }
        web.evaluateJavaScript("window.__ntStroke&&__ntStroke(\(s))")
    }
}
