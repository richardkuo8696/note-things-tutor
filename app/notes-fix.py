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
    # 12/27 起由 view-keep.js 處理：夾回範圍，而且正在看的那頁留在原位。
    n = rep(n, 'P.clear());this.onDocChange(e)})', 'P.clear());this.onDocChange(e),e.kind===`pages`&&__ntView.pages(this)})', 'app 頁數改變後夾回鏡頭')
    # 視角一直留在原本的地方（12/27）。根因和做法寫在 app/view-keep.js；鏡頭的「自動移動」只剩那裡一個地方。
    n = rep(n, 'this.fitted?this.cameraChanged():(this.fitted=!0,this.r.setPages(this.doc.pages),this.fitWidth())', 'this.fitted?__ntView.size(this):(this.fitted=!0,this.r.setPages(this.doc.pages),__ntView.load(this))', 'app 視角 換大小')
    n = rep(n, 'this.clearSelection(),this.fitted&&this.fitWidth()', 'this.clearSelection(),this.fitted&&__ntView.load(this)', 'app 視角 打開筆記本')
    n = rep(n, 'this.events.emit(`camera`,{...this.cam}),', 'this.events.emit(`camera`,{...this.cam}),__ntView.cam(this),', 'app 視角 記錄')
    n = rep(n, 'let camAnim = 0;', 'let camAnim = 0, camGo = null; window.__nqCamStop = () => { cancelAnimationFrame(camAnim); const t = camGo; camGo = null; return t; };', 'app 視角 停下滑動')
    n = rep(n, 'if (!done) camAnim = requestAnimationFrame(step); };\n    ed.cam = { ...from };', 'if (done) camGo = null; else camAnim = requestAnimationFrame(step); };\n    camGo = { ...to }; ed.cam = { ...from };', 'app 視角 滑動目的地')
    n = rep(n, 'if (!e.target.closest?.("#nqBar")) cancelAnimationFrame(camAnim); }, true);', 'if (!e.target.closest?.("#nqBar")) { cancelAnimationFrame(camAnim); camGo = null; } }, true);', 'app 視角 碰到就停')
    n = rep(n, 'try { if (ed?.fitWidth && !root.classList.contains("nq-typing")) { const c0 = ed.cam, wy = -c0.y / c0.scale; Object.getPrototypeOf(ed).fitWidth.call(ed); ed.cam = { ...ed.cam, y: -wy * ed.cam.scale }; ed.cameraChanged(); } } catch (e) {} root', 'root', 'app 視角 拿掉舊的換寬度縮放')
    # 翻頁滑桿（12/27）：換算範圍改成鏡頭真的到得了的地方（原本兩端各有一段拖了紙不動），拖曳搬到 app/page-slide.js；總頁數分開，平常只寫第幾頁
    n = rep(n, 'const yMax = Hh * 0.5, yMin = Hh * 0.4 - (last.y + last.h) * s;', 'const yMax = Math.min(Hh * 0.3, window.__nqTopY?.() ?? 28), yMin = Math.min(yMax - 1, Hh * 0.8 - (last.y + last.h) * s);', 'app 滑桿 範圍')
    n = rep(n, 'if (tip.textContent !== tt) tip.textContent = tt; } };', 'if (tip.__t !== tt) { tip.__t = tt; const i = document.createElement("i"); i.textContent = tt.slice(tt.indexOf(" ")); tip.replaceChildren(tt.split(" ")[0], i); } } }; window.__nqRange = () => ed && range();', 'app 滑桿 頁碼')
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
    # B22 刪除這一頁沒有任何回饋。根因：只有一頁時改成清空內容（不能沒有頁），但沒有告訴他；多頁時也不知道可以復原。
    n = rep(n, 'n&&t.doc.removePage(n.id)},children', 'if(!n)return;let r=t.doc.pages,i=r.length<2,a=i&&!r[0].strokes.length;a||t.doc.removePage(n.id),window.__hnqUI?.set?.(e=>({...e,toast:{id:Date.now()+Math.random(),text:a?`只剩這一頁，而且已經是空白的`:i?`這是唯一的一頁，已清空內容。按復原可以找回`:`已刪除這一頁。按復原可以找回`}}))},children', 'app 刪頁回饋')
    # B23 用「更多工具」選了形狀，工具列上看不出現在是什麼工具。根因：形狀收在「更多」裡，「更多」鍵不知道裡面有東西正在用。
    # 改成：收在裡面的工具正在用時，「更多」鍵換成那個工具的圖示並亮起來。
    n = rep(n, 'nav.appendChild(mb); } };\n    setInterval(ensure, 1500);',
            'nav.appendChild(mb); } if (seen !== nav) { seen = nav; new MutationObserver(mark).observe(nav, { attributes: true, attributeFilter: ["aria-pressed"], subtree: true }); mark(); } };\n'
            '    let seen = null; const dots = mb.innerHTML; let cur = ""; const mark = () => { const a = MORE.map((l) => q(`nav[aria-label="工具列"] button[aria-label="${l}"][aria-pressed="true"]`)).find(Boolean), k = a ? a.getAttribute("aria-label") + a.innerHTML : ""; if (k === cur) return; cur = k; mb.innerHTML = a ? a.querySelector("svg").outerHTML : dots; mb.toggleAttribute("data-use", !!a); mb.title = a ? "正在用：" + a.getAttribute("aria-label") : "更多工具"; };\n'
            '    { const st = document.createElement("style"); st.textContent = "#nqMore[data-use]{opacity:1!important;color:var(--gdLn,var(--acc,#0a84ff))!important;background:var(--gdP,var(--acc-soft,rgba(127,127,127,.14)))!important;box-shadow:inset 0 0 0 1.5px var(--gdLn,var(--acc,#0a84ff))!important;border-radius:14px}"; document.head.appendChild(st); }\n'
            '    { let k = 0; const early = () => { ensure(); if (!seen && k++ < 200) setTimeout(early, 50); }; early(); } /* 工具列一出現就放進去；以前要等 0.6～1.5 秒才長出來，整條工具列會跳一下 */\n    setInterval(ensure, 1500);', 'app 更多工具顯示正在用的工具')
    # B44 預設紙張偏冷灰，放在白金底色上很突兀（Richard：不要死白、不要灰）。預設改成暖白；
    # 以前用預設色建立的頁只在畫的時候換成同一個暖白，存的資料不動。#f3f3f1 不在可以選的紙張裡，所以不會動到他自己挑的顏色。
    n = rep(n, 'function be(){return{color:`#f3f3f1`,pattern:`grid`,spacing:36,lineColor:`#a6a6ad`,lineOpacity:.2}}',
            'function be(){return{color:`#fcfaf5`,pattern:`grid`,spacing:36,lineColor:`#b0a48c`,lineOpacity:.26}}function __pv(e){return e&&e.color===`#f3f3f1`?{...e,color:`#fcfaf5`,lineColor:e.lineColor===`#a6a6ad`?`#b0a48c`:e.lineColor,lineOpacity:e.lineOpacity===.2?.26:e.lineOpacity}:e}window.__nqPaperView=__pv;', 'app 預設紙張暖白')
    n = rep(n, 'function Bn(e,t,n,r,i,a){e.save()', 'function Bn(e,t,n,r,i,a){r=__pv(r),e.save()', 'app 舊預設紙張顯示暖白')
    # B47 小抄、練習題、讀書計畫的紙是死白配亮藍標題，跟白金配色不搭：改成同一張暖白紙、金色標題（顏色是畫的時候才套，舊的也一起變）
    n = rep(n, 'var kn=`#0a84ff`,An=40', 'var kn=`#a87b29`,An=40', 'app 範本標題金色')
    n = rep(n, 'function Ro(e,t=`blank`){return{...be(),color:`#ffffff`', 'function Ro(e,t=`blank`){return{...be(),color:`#fcfaf5`', 'app 複習材料暖白紙')
    # B62 空的公式庫、錯題本只寫「還沒有」，看不出要怎麼加
    n = rep(n, 'children:`還沒有公式`', 'children:`還沒有公式。在筆記上用套索圈起一個式子，按「存成公式」就會收進來。`', 'app 公式庫空白說明')
    n = rep(n, 'children:`還沒有錯題`', 'children:`還沒有錯題。在筆記上用套索圈起做錯的題目，按「加入錯題本」就會收進來。`', 'app 錯題本空白說明')
    # B65 空白頁按「解這一頁」「檢查我寫的」「出 3 題」：整張白紙照樣送給 AI，白花錢又答非所問。
    #   原本就有「這一頁還沒有寫任何東西」，但截圖函式連白紙都會回傳一張圖，所以從來沒出現過。題目卡（出題模式）的題目不在紙上，有題目時照送。
    n = rep(n, 'let i=await Gn(r,1600,`image/jpeg`);return i?{blob:i,kind:`page`}:null}',
            'if(!r.strokes.length&&!r.background&&!r.paper.template?.blocks?.length&&!/正在練習的題目/.test(window.__hnqQ?.()||""))return null;let i=await Gn(r,1600,`image/jpeg`);return i?{blob:i,kind:`page`}:null}', 'app 空白頁不送')
    n = rep(n, 'if(i&&!u)return xu({busy:!1,error:`這一頁還沒有寫任何東西。`}),!1;',
            'let __np=window.__nqNeedPg;window.__nqNeedPg=0;if((i||__np)&&!u)return xu({busy:!1,error:`這一頁還是空的。先寫下題目，或插入一張照片，我再幫你看。`}),!i;', 'app 空白頁說明')
    n = rep(n, 'inp.dispatchEvent(new Event("input", { bubbles: true }));\n    if (send) setTimeout(',
            'inp.dispatchEvent(new Event("input", { bubbles: true }));\n    window.__nqNeedPg = send && /這一[頁題]/.test(text) ? 1 : 0;\n    if (send) setTimeout(', 'app 需要頁面內容的快捷鍵')
    return n
