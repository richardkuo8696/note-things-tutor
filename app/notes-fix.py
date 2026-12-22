# 筆記頁修正（12/22 整夜抓 bug，清單在 night/BUGS.md）。app/build.py 產生 app-notes.html 時呼叫 fix(n, rep)。
# 每一項都寫根本原因；rep 的錨點只要不是剛好一處，建置就會停下來，不會默默漏修。
import re


def fix(n, rep):
    # B16 深色時淺金底配白字看不清楚（對比 2.2）。根因：主色（--acc、--nqA）會跟風格變亮，字色卻寫死白色。
    # 改成跟主色成對的 --v5on（外框每次換風格都會一起送來；沒收到時維持白色）。
    rx = re.compile(r'(?<=\{)([^{}]*background(?:-color)?:\s*var\(--(?:acc|nqA)(?:,[^)]*)?\)[^{}]*)(?=\})')
    k = [0]

    def on(m):
        t, c = re.subn(r'(^|[;\s])color:\s*(?:#fff(?:fff)?|white)\b', r'\1color:var(--v5on,#fff)', m.group(1))
        k[0] += c
        return t
    n = rx.sub(on, n)
    if k[0] < 25:
        raise SystemExit('app/notes-fix.py: 主色底白字的規則只找到 %d 條，樣式寫法改過了' % k[0])
    # B14 新增頁面→復原，畫面整片空白。根因：頁數變少後只重算頁面位置，鏡頭沒有跟著夾回範圍內。
    n = rep(n, 'P.clear());this.onDocChange(e)})', 'P.clear());this.onDocChange(e),e.kind===`pages`&&this.cameraChanged()})', 'app 頁數改變後夾回鏡頭')
    # B15 文字方塊的「完成」壓在字上。根因：用 getBoundingClientRect 量，輸入框正在放大動畫，量到的是縮小中的位置。改用不受動畫影響的版面尺寸。
    n = rep(n, 'const r = ta.getBoundingClientRect(); bt.style.left = clamp(r.right - 80',
            'const r = { top: ta.offsetTop, right: ta.offsetLeft + ta.offsetWidth, bottom: ta.offsetTop + ta.offsetHeight }; bt.style.left = clamp(r.right - 80', 'app 文字方塊完成鍵')
    # B17 深色直尺、量角器看不到刻度。根因：底色跟系統深淺（Canvas），刻度顏色寫死近黑。
    n = rep(n, 'html.nq-smooth #nqRuler{background-color:color-mix(in srgb,Canvas 94%,transparent)!important}',
            'html.nq-smooth :is(#nqRuler,#nqProt){color:CanvasText}html.nq-smooth #nqRuler{background-color:color-mix(in srgb,Canvas 94%,transparent)!important}', 'app 直尺刻度')
    # B18 印章空的時候告訴他怎麼做一個
    n = rep(n, 'children:`還沒有印章`', 'children:`還沒有印章。用套索圈起自己寫的字或圖，選「存成印章」，之後點一下就能蓋。`', 'app 印章空狀態')
    # B19 手勢小卡被 AI 對話的建議卡疊住
    n = rep(n, '#nqGest{position:fixed;inset:0;z-index:2147483000;', '#nqGest{position:fixed;inset:0;z-index:2147483600;', 'app 手勢小卡疊放')
    # B20 每次問 AI 都跳「這次用 Sonnet 5.6（手動）」，蓋在回答上。模型已固定，不需要再報（介面也不顯示模型名）
    n = rep(n, 'if (o.modelTier === "quick" || !o.onText) return;', 'if (1) return;', 'app 不報模型')
    # B21 金鑰早就搬到伺服器，設定裡的入口和說明還在講金鑰
    n = rep(n, "<h2>Claude API 與安裝版</h2>", "<h2>寫字手感與備份</h2>", 'app 安裝版標題')
    n = rep(n, 'W.setAttribute("aria-label", "Claude API 與安裝版")', 'W.setAttribute("aria-label", "寫字手感與備份")', 'app 安裝版標籤')
    n = rep(n, "<p>這是手寫筆記的「安裝版」。筆記存在這台平板上；AI 功能用你自己的 Claude API 金鑰。</p>", "<p>筆記存在這台裝置上。</p>", 'app 安裝版說明')
    n = rep(n, "'<span><b>Claude API 與安裝版</b><small></small></span>'", "'<span><b>寫字手感與備份</b><small></small></span>'", 'app 安裝版入口')
    n = rep(n, '(C.key() ? "金鑰已設定" : "還沒設定金鑰") + "・" + (C.relayS() ? "中轉已設定" : "中轉未設定")', '"低延遲筆跡、S Pen 側鍵、安裝、搬筆記"', 'app 安裝版入口說明')
    n = rep(n, '（設定 → Claude API 與安裝版）', '（設定 → 寫字手感與備份）', 'app 中轉說明')
    n = rep(n, 'border:0;background:light-dark(rgba(10,132,255,.08),rgba(10,132,255,.16));color:inherit;font:inherit;cursor:pointer}",', 'border:0;background:var(--acc-soft,rgba(127,127,127,.12));color:inherit;font:inherit;cursor:pointer}",', 'app 安裝版入口顏色')
    return n
