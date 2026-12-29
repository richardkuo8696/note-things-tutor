# v5 新版介面測試版：從主線產生 v5.html（外框）、v5-learn.html（學習）、v5-notes.html（筆記／出題）。
# 用法：python3 v5/build.py   （在 repo 根目錄或任何地方執行都可以）
# 不改 index.html、notes/、android/ 任何檔案；主線更新後重跑一次再 commit。
# 筆記與學習的程式和 App 一樣來自 android/bundle.py（build_notes／build_tutor），再加上 v5/ 的外框樣式。
import os, sys, re

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
rd = lambda p: open(os.path.join(HERE, p), encoding='utf-8').read()

src = open(os.path.join(ROOT, 'android', 'bundle.py'), encoding='utf-8').read()
if '\nmain()\n' not in src:
    sys.exit('v5/build.py: android/bundle.py 結尾不是 main()，請更新 v5/build.py')
g = {'__file__': os.path.join(ROOT, 'android', 'bundle.py'), '__name__': 'bundle'}
exec(compile(src.replace('\nmain()\n', '\n'), 'android/bundle.py', 'exec'), g)

ICON = {
    'folder': '<path d="M3.5 7.5a2 2 0 012-2h4l2 2h7a2 2 0 012 2v8a2 2 0 01-2 2h-13a2 2 0 01-2-2z"/>',
    'more': '<circle cx="5.5" cy="12" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="18.5" cy="12" r=".9"/>',
    'pen': '<path d="M4 20l3.6-.8L19 7.8a1.9 1.9 0 000-2.7l-.1-.1a1.9 1.9 0 00-2.7 0L4.8 16.4z"/>',
    'list': '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r=".9"/><circle cx="4.8" cy="12" r=".9"/><circle cx="4.8" cy="17.5" r=".9"/>',
    'head': '<path d="M4.5 15v-3a7.5 7.5 0 0115 0v3"/><rect x="3.5" y="14" width="4" height="6" rx="1.5"/><rect x="16.5" y="14" width="4" height="6" rx="1.5"/>',
    'mute': '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
    'chat': '<path d="M5 5.5h14a1.5 1.5 0 011.5 1.5v8a1.5 1.5 0 01-1.5 1.5H10l-4.5 3.5V16.5H5A1.5 1.5 0 013.5 15V7A1.5 1.5 0 015 5.5z"/>',
    'split': '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M12 5v14"/>',
    'gear': '<circle cx="12" cy="12" r="2.8"/><path d="M10.3 3.5h3.4l.5 2.4 1.7.9 2.3-.9 1.7 2.9-1.8 1.6v2l1.8 1.6-1.7 2.9-2.3-.9-1.7.9-.5 2.4h-3.4l-.5-2.4-1.7-.9-2.3.9-1.7-2.9 1.8-1.6v-2L3.8 8.8l1.7-2.9 2.3.9 1.7-.9z"/>',
    'x': '<path d="M6 6l12 12M18 6L6 18"/>',
    'sun': '<circle cx="12" cy="12" r="3.5"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M6 18l1.4-1.4M16.6 7.4L18 6"/>',
    'moon': '<path d="M19 14.5A7.5 7.5 0 019.5 5a7.5 7.5 0 109.5 9.5z"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'doc': '<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4M10 13h5M10 16.5h3.5"/>',
    'img': '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M4.5 17.5l4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5"/>',
    'note': '<rect x="5.5" y="3.5" width="13" height="17" rx="2"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/>',
    'layers': '<path d="M12 3.5l8 4-8 4-8-4z"/><path d="M4 11.5l8 4 8-4"/><path d="M4 15.5l8 4 8-4"/>',
    'box': '<path d="M4.5 8L12 4l7.5 4v8.5L12 20.5l-7.5-4z"/><path d="M4.5 8L12 12l7.5-4M12 12v8.5"/>',
}


def icons(s):
    for k, v in ICON.items():
        s = s.replace('@@' + k + '@@', '<svg viewBox="0 0 24 24" aria-hidden="true">' + v + '</svg>')
    if '@@' in re.sub(r'@@ICON_[A-Z]+@@', '', s) and re.search(r'@@[a-z]+@@', s):
        sys.exit('v5/build.py: 有圖示名稱沒有定義：' + ', '.join(sorted(set(re.findall(r'@@([a-z]+)@@', s)))))
    return s


FONT = '<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&display=swap" rel="stylesheet">'
# 頁面一開始就接上外框（NativeMode），並標成 App 模式（不註冊 service worker、題目直接送進筆記）
BRIDGE = '<script>window.__ntApk=1;try{if(parent!==window&&parent.__v5Bridge)window.NativeMode=parent.__v5Bridge(window);}catch(e){}</script>'


def head_inject(s, extra, what):
    i = s.find('<head>')
    if i < 0:
        sys.exit('v5/build.py: %s 找不到 <head>' % what)
    i += len('<head>')
    return s[:i] + BRIDGE + s[i:].replace('</head>', FONT + extra + '</head>', 1)


def no_manifest(s):
    return s.replace('<link rel="manifest" href="manifest.webmanifest">', '')


def adopted(css, sid):
    # 筆記程式會改寫 document.styleSheets 裡的規則，所以樣式放進 adoptedStyleSheets（見 android/bundle.py 的說明）
    return ('<style id="%s">\n%s</style><script>(function(){var e=document.getElementById("%s");try{var s=new CSSStyleSheet();s.replaceSync(e.textContent);'
            'document.adoptedStyleSheets=document.adoptedStyleSheets.concat([s]);e.remove();}catch(x){}})();</script>\n') % (sid, css, sid)


def main():
    n = g['build_notes']()
    # 出題模式的橘色換成和外框一致的金色
    n = g['rep'](n, 'quiz: ["#f2760c", "242,118,12", "#ffb347", "#a64b08", "#ffa65c"]', 'quiz: ["#c9a96a", "201,169,106", "#dcc08a", "#8a6a3a", "#e3cfa5"]', 'v5 notes quiz accent')
    # 他 12/14 選的精簡：筆記頁右上角的頁首字（檔名・第幾週・日期）拿掉；日期改記在檔案頁每一列
    n = g['rep'](n, 'Hn(Ia);', 'Hn(()=>null);', 'v5 notes no page header')
    # 12/15 他：平板去除安靜批改、講義並排、計時考試、動畫，以及重複入口（問 AI＝點球、頁面總覽＝左下頁碼列、出題模式＝左上膠囊）→ AI 球長按選單不再列出（程式留著，入口拿掉）
    n = g['rep'](n, '() => window.__nqSide?.()]];', '() => window.__nqSide?.()]].filter((x) => !["anim", "exam", "quiet", "side", "ai", "pages", "mode"].includes(x[0]));', 'v5 notes menu trim')
    n = g['rep'](n, '打開選單：動畫、頁面總覽、計時考試、安靜批改、弱點地圖、搜尋', '打開選單：搜尋、框選截圖', 'v5 notes onboard trim')
    # 搜尋指令清單也拿掉同樣的入口；之前開著的講義並排、安靜批改在載入後關掉（入口已拿掉，不然關不了）
    n = g['rep'](n, '["講義並排", () => window.__nqSide?.()], ["計時考試", () => window.__nqExam?.()], ["安靜批改 開／關", () => window.__nqQuiet?.(!window.__nqQuiet?.())], ["安靜批改紀錄", () => window.__nqQuietLog?.()], ', '', 'v5 notes cmds trim')
    n = g['rep'](n, '</body>\n</html>', '<script>setTimeout(function(){try{if(document.documentElement.classList.contains("nq-side")&&window.__nqSide)window.__nqSide(false);if(window.__nqQuiet&&window.__nqQuiet())window.__nqQuiet(false);}catch(e){}},2500);</script>\n</body>\n</html>', 'v5 notes close removed')
    n = g['rep'](n, "(n.pageCount || 1) + ' 頁・' + ago(n.updatedAt)", "(function (x) { var d = new Date(x); return isNaN(d) ? '' : '<em class=\"nfCr\">建立 ' + d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate() + '・</em>'; })(n.createdAt) + (n.pageCount || 1) + ' 頁・最後書寫 ' + ago(n.updatedAt)", 'v5 files row dates')
    # 外框的設定頁用：從外面換風格、讀目前風格的顏色；筆記換色後通知外框一起換
    n = g['rep'](n, 'window.__nqLook = openLook;', 'window.__nqLook = openLook; window.__nqSetLook = (o) => { o = o || {}; const c = o.custom; Object.assign(LOOK, o); if (c) LOOK.custom = { ...DEF.custom, ...LOOK.custom, ...c }; if (LOOK.auto === "daily") LOOK.auto = "off"; saveLook(false); }; window.__nqLookGet = () => ({ ...LOOK }); window.__nqLookNow = () => { const st = curSty(); const dk = st.sc ? st.sc === "dark" : sysDark.matches; const sy = st.id === "system" && dk; return { id: st.id, dark: dk, d: sy ? st.dd : st.d, s: sy ? st.ds : st.s, i: sy ? st.di : st.i, sub: sy ? "" : (st.sub || ""), acc: st.acc || "" }; };', 'v5 notes look api')
    n = g['rep'](n, 'm.content = desk; } catch (e) {}\n      drawBtn(); }', 'm.content = desk; } catch (e) {}\n      drawBtn(); try { if (parent !== window && parent.__v5Look) parent.__v5Look(); } catch (e) {} }', 'v5 notes look notify')
    # 12/14 他要背景單純純色：紙張以外的桌面紋路與介面紋路一律關掉（紙張本身的格線不變）
    n = g['rep'](n, 'const texOn = LOOK.tex !== "off" && d[0]', 'const texOn = false', 'v5 notes plain desk')
    # 題目卡（12/15 他說：縮小種類太多、動畫卡、完全隱藏後變螢幕邊細條難點又跟捲軸打架）：
    # 只留「展開 ↔ 收起成小膠囊」兩段（拿掉半開）；雙擊題目也能貼到筆記（長按照舊）
    n = g['rep'](n, '$("nqMin").onclick = () => setCStage(cStage() === 0 ? 2 : cStage() - 1);', '$("nqMin").onclick = () => setCStage(cStage() === 0 ? 2 : 0);', 'v5 card two stages')
    n = g['rep'](n, '    body.addEventListener("contextmenu", (e) => e.preventDefault()); }',
        '    body.addEventListener("contextmenu", (e) => e.preventDefault());\n    body.addEventListener("dblclick", (e) => { if (e.target.closest("button,a,input,textarea,summary,details")) return; e.preventDefault(); stop(); try { navigator.vibrate?.(12); } catch (e2) {} window.__nqPasteQ?.(items[i], $("nqQ")); }); }', 'v5 card dblclick paste')
    # 左下頁碼列（筆記本、頁碼、加頁、刪頁、總覽、匯出）：他 12/14 23:00 要一直看得到，不要自動收成小圓
    for a, b in (('if (el && !el.dataset.nqc) bbSet(false, false);', 'if (el && !el.dataset.nqc) bbSet(true, false);'),
                 ('if (el && (el.dataset.nqc === "0" || el.dataset.nqc === "3") && !el.contains(e.target)) bbSet(false);', ''),
                 ('e.stopPropagation(); e.preventDefault(); bbSet(false); } else {', '} else {')):
        if a not in n: sys.exit('v5/build.py: 找不到 ' + a[:40])
        n = n.replace(a, b)
    n = n.replace('bbT = setTimeout(() => bbSet(false), 6000)', 'bbT = 0')
    # 預設紙張（12/20 Richard）：不要點點紙，改方格；格距大一點、格線淡一點。「純白」範本仍是原本的白底點點。
    n = g['rep'](n, '{id:`white`,name:`純白`,paper:{...be()}}', '{id:`white`,name:`純白`,paper:{color:`#ffffff`,pattern:`dots`,spacing:28,lineColor:`#8e8e99`,lineOpacity:.35}}', 'v5 notes white preset')
    n = g['rep'](n, 'function be(){return{color:`#ffffff`,pattern:`dots`,spacing:28,lineColor:`#8e8e99`,lineOpacity:.35}}',
                 'function be(){return{color:`#f3f3f1`,pattern:`grid`,spacing:36,lineColor:`#a6a6ad`,lineOpacity:.2}}', 'v5 notes default grid paper')
    # 紙張外圍桌面：跟外框現在的底色一樣。以前先塗深暖灰（12/20），等 notes-ui 的 desk() 再改回來，
    # 慢的平板打開筆記時會先看到一整片黑。網頁自己的底色（notes.css）也一樣，在 <head> 就先換好。單獨開筆記頁（沒有外框）才用深暖灰。
    n = g['rep'](n, 'const desk = custom ? st.d : dark ? "#111113" : "#e8e8ed";', 'const desk = custom ? st.d : window.__v5Desk();', 'v5 notes dark desk')
    n = g['rep'](n, 'n.setDesk(r.matches?`#111113`:`#e8e8ed`)', 'n.setDesk(window.__v5Desk())', 'v5 notes dark desk init')
    n = no_manifest(head_inject(n, '<script>window.__v5Desk=function(){try{var P=parent!==window&&parent.__v5PalNow&&parent.__v5PalNow();if(P&&P.bg)return P.bg}catch(e){}return"#1e1c19"};try{var P=parent!==window&&parent.__v5PalNow&&parent.__v5PalNow();if(P){var m={bg:"bg",bd:"bg",s1:"s1",s2:"s2",ink:"ink",mut:"mut",dim:"dim",hair:"hair",g1:"g1",g2:"g2",on:"on",sh:"sh"};for(var k in m)document.documentElement.style.setProperty("--v5"+k,P[m[k]])}}catch(e){}</script>', 'notes'))
    n = g['rep'](n, '</body>\n</html>', adopted(rd('notes.css'), 'v5Css') + '<script>\n' + icons(rd('notes.js')) + '\n</script>\n</body>\n</html>', 'v5 notes </body>')

    t = g['build_tutor']()
    # 新版外框固定深色：不讀舊版網站存的主題（同網域共用 localStorage，舊版存過淺色會變成深字壓深底）
    t = g['rep'](t, "let theme=store.get('theme','ntd');", "let theme='ntd';", 'v5 tutor fixed dark')
    t = g['rep'](t, "'今天想學哪一科？點左側同樣的書籤，或打字'", "'今天想學哪一科？'", 'v5 quiet subject head')
    t = no_manifest(head_inject(t, '<style id="v5Css">\n' + rd('learn.css') + '</style>', 'tutor'))
    i = t.rfind('</body>')
    t = t[:i] + '<script>\n' + rd('learn.js') + '\n</script>\n' + t[i:]

    sh = icons(rd('shell.html'))
    # 點擊回饋（12/20，app/tap.js；只用 Web Animations，不加樣式表）
    i = n.rindex('</body>')
    n = n[:i] + '<script id="ntTap">\n' + open(os.path.join(ROOT, 'app', 'tap.js'), encoding='utf-8').read() + '\n</script>\n' + n[i:]
    for name, s in (('v5.html', sh), ('v5-learn.html', t), ('v5-notes.html', n)):
        open(os.path.join(ROOT, name), 'w', encoding='utf-8').write(s)
    print('v5: shell %d, learn %d, notes %d chars' % (len(sh), len(t), len(n)))


main()
