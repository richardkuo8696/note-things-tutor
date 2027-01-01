# Note Things 正式版（12/20 Richard：MIX A 當正式版，平板裝新版就蓋過舊版、筆記保留，之前的版本都留著）
# 產生：
#   app.html        正式版外框（v5 外框改：學習＝MIX A、右上工具列拿掉（MIX A 自己有）、左上加「並排」「版本」）
#   app-phone.html  手機正式版＝mixa.html＋老師聲音走媒體音量（手機 APK 的首頁）
#   app-learn.html  學習＝mixa.html 套上 App 接線（android/bundle.py 的 build_tutor：題目送進筆記、並排、代理人）
# 筆記／出題沿用 v5-notes.html（v5/build.py 產生），所以先跑 python3 mixa/build.py、python3 v5/build.py 再跑這支。
# 舊版都不動：v5.html（上一版平板介面）、index.html、classic.html、mixa.html、mixa-v1.html、versions/。
# 用法（repo 根目錄）：python3 app/build.py
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
R = lambda p: open(os.path.join(ROOT, p), encoding='utf-8').read()

src = R('android/bundle.py')
if '\nmain()\n' not in src:
    sys.exit('app/build.py: android/bundle.py 結尾不是 main()')
g = {'__file__': os.path.join(ROOT, 'android', 'bundle.py'), '__name__': 'bundle'}
exec(compile(src.replace('\nmain()\n', '\n'), 'android/bundle.py', 'exec'), g)
rd0 = g['rd']
g['rd'] = lambda p: rd0('mixa.html' if p == 'index.html' else p)   # build_tutor 讀的「學習頁」換成 MIX A
rep = g['rep']

vsrc = R('v5/build.py')
vg = {'__file__': os.path.join(ROOT, 'v5', 'build.py'), '__name__': 'v5b'}
exec(compile(vsrc.replace('\nmain()\n', '\n'), 'v5/build.py', 'exec'), vg)

# 家教模式（12/22 Richard：主畫面旁一顆按鈕，按了才像老師排課、上課；沒按跟原本一樣）。說明見 app/tutor-mode.md
# 整段寫進頁面（App 的 APK 只包 app-*.html，不包外部小檔），平板、手機都放在最後面，不改 MIX A 核心。
TUTOR = ''.join('<script id="%s">\n%s\n</script>' % (k, R('app/' + f)) for k, f in (('ntTutorPlan', 'tutor-plan.js'), ('ntTutorMode', 'tutor-mode.js')))
if TUTOR.count('</script') != 2:
    sys.exit('app/build.py: 家教模式的程式不可含 </script')
if '【開課先給路線】' not in R('mixa.html') or '"no_plan":true）。' not in R('mixa.html'):
    sys.exit('app/build.py: 開課給路線的提示改過，app/tutor-mode.js 的 NOPLAN 要一起改')


# 「一條線」介面（12/22 Richard：把新的 UI 介面直接加到正式版）。說明見 app/line-ui.md
# 只在最後加一層，MIX A 核心不改；思考中的動畫換成優先用 line-glow.js。nt_dev_line=0 就整層不跑＝原本的介面。
# 塗一塗擦掉（app/scratch.js），有專利疑慮，要能整個拿掉：這裡改成 SCRATCH = ''，或在做好的頁面刪掉 /*NT_RUB*/ 到 /*NT_RUB_END*/ 之間，功能和設定的開關就都沒有了
OPS = R('app/opstyle.js') + '\n'   # 操作風格的名稱和小動畫（畫面上不寫別家 App 名稱），gest.js、move.js 共用
SCRATCH = '/*NT_RUB*/\n' + R('app/scratch.js') + '\n/*NT_RUB_END*/\n'
LINE = '<script id="ntLineUi">\n%s\n</script>' % (R('app/line-ui.js') + '\n' + R('app/voice-ui.js') + '\n' + R('app/flow.js') + '\n' + R('app/more.js') + '\n' + R('app/settings-ui.js') + '\n' + R('app/type-ui.js') + '\n' + R('app/subs.js') + '\n' + R('app/tell.js') + '\n' + SCRATCH + OPS + R('app/gest.js'))
WATER = '<script id="ntWaterJs">\n%s\n</script>' % R('app/water.js')   # 水流導覽（12/25），說明在 app/water.md
# 是不是第一次用：要在別的程式寫東西進 localStorage 之前看，所以放在 <head> 最前面。說明在 app/first.js
FIRST0 = "<script>try{const L=localStorage;if(L.getItem('nt_first')===null)L.setItem('nt_first',['nt_srv_sess','nt_flow','nt_told','nt_tutor','v5_mode'].some(k=>L.getItem(k)!==null)?'old':'new');if(L.getItem('nt_first')==='new')document.documentElement.classList.add('ntFirst','ntFirstW');}catch(e){}</script>"
MERGE = '<script id="ntMerge">\n%s\n</script>' % R('app/merge.js')   # 12/25 合併筆記重複功能，說明在 app/merge.md
# 從其他筆記 App 搬過來（12/27），說明在 app/move.md。三星筆記的讀檔程式是 vendor/samsung-notes 的原檔，這裡只拿掉 import／export 接成一段
def sdocx():
    s = '\n'.join(re.sub(r'^export (?=class|function|const|let)', '', re.sub(r'^import .*\n', '', R('vendor/samsung-notes/%s.js' % f), flags=re.M), flags=re.M) for f in ('reader', 'parse', 'scene'))
    s = rep(s, 'export function parseSdocx(zipBytes) {\n    let files;\n    try {\n        files = unzipSync(zipBytes);\n    }\n    catch {\n        throw new FormatError("This file is not a Samsung Notes .sdocx (it is not a ZIP archive).");\n    }'.replace('export ', ''), 'function parseSdocx(files) {', '三星筆記 解壓縮')
    if re.search(r'^(import|export)\b', s, re.M) or 'unzipSync' in s:
        sys.exit('app/build.py: vendor/samsung-notes 還有沒接好的 import／export')
    return '/*! samsung-notes 0.2.0\n%s*/\n(() => {\n%s\nwindow.__ntSdocx = { parseSdocx, buildScenes, placePdf, fontCss };\n})();' % (R('vendor/samsung-notes/LICENSE'), s)
# 讀三星原始檔（筆跡能再改）：12/27 22:50 Richard 試過測試版後說可以上線，所以他自己用的正式版有。
# 上架版一定要用 MOVE_RAW=0 python3 app/build.py 建：格式是反向工程來的，三星條款不准，只收匯出的 PDF。理由見 app/move.md
RAW = os.environ.get('MOVE_RAW') != '0'
MOVE = ('<script id="ntSdocx">\n%s\n</script>' % sdocx() if RAW else '') + '<script id="ntMove">\n%s\n</script>' % R('app/move.js')
if MOVE.count('</script') != 1 + RAW:
    sys.exit('app/build.py: move.js 不可含 </script')
# 讀 Word／PPT 的程式 1.7 MB，用到才載；檔名帶內容雜湊，跟其他程式一起進 mixa/v/（APK、iPad、離線快取都會帶上）
def office():
    import hashlib, pathlib
    b = R('vendor/office/office.js').encode('utf-8'); f = 'office.%s.js' % hashlib.sha1(b).hexdigest()[:10]; v = pathlib.Path(ROOT) / 'mixa' / 'v'
    for old in v.glob('office.*.js'):
        if old.name != f:
            old.unlink()
    (v / f).write_bytes(b)
    return '<script id="ntOffice">\n%s\n</script>' % rep(R('app/office.js'), '@@OFFICE@@', 'mixa/v/' + f, 'app office 檔名')
OFFICE = office()
if OFFICE.count('</script') != 1 or '</head>' in OFFICE or '</body>' in OFFICE:
    sys.exit('app/build.py: office.js 不可含 </script、</head>、</body>（下面會用它們找插入點）')
# 高畫質匯出 PDF：pdf-lib（MIT）用到才載，做法同上
def pdf_out():
    import hashlib, pathlib
    b = R('vendor/pdf-lib/pdf-lib.min.js').replace('//# sourceMappingURL=pdf-lib.min.js.map', '').encode('utf-8'); f = 'pdflib.%s.js' % hashlib.sha1(b).hexdigest()[:10]; v = pathlib.Path(ROOT) / 'mixa' / 'v'
    for old in v.glob('pdflib.*.js'):
        if old.name != f:
            old.unlink()
    (v / f).write_bytes(b)
    return '<script id="ntPdfOut">\n%s\n</script>' % rep(R('app/pdf-out.js'), '@@PDFLIB@@', 'mixa/v/' + f, 'app pdf-lib 檔名')
PDFOUT = pdf_out()
if PDFOUT.count('</script') != 1 or '</head>' in PDFOUT or '</body>' in PDFOUT:
    sys.exit('app/build.py: pdf-out.js 不可含 </script、</head>、</body>')
MERGEL = '<script id="ntMergeL">\n%s\n</script>' % R('app/merge-learn.js')
GLOW = '<script id="ntLineGlow">\n%s\n</script>' % R('app/line-glow.js')
# 白金／黑金配色（gold.js）外框、學習、筆記三頁共用；LINE_PAGE 告訴它在哪一頁。筆記頁介面在 notes-ui.js
# 手機外觀：色票取自外框，只有一份
def lookpal(s):   # 三種外觀各自的點綴色（12/25：不要都用金色）；其餘在 app/looks.js。外框和手機共用
    s = rep(s, "paper:{d:'#e7dfcf',s:'#fbf7ee',i:'#2b261f',sub:'#7b705f'}", "paper:{d:'#e3d5b8',s:'#faf3e2',i:'#2a2520',sub:'#6b5c45',a:'#2b5490',on:'#fdf7e8'}", '外觀 紙本')
    s = rep(s, "midnight:{d:'#0a0f1f',s:'#161d35',i:'#e8ecff',sub:'#9aa6c9'},chalk:{d:'#1b2a22',s:'#26392f',i:'#eef4ec',sub:'#a7bba8'}",
            "midnight:{d:'#070c1a',s:'#111a34',i:'#e8f2ff',sub:'#b0c2e3',a:'#4fb9ff',on:'#04142a'},chalk:{d:'#1b2a22',s:'#26392f',i:'#f1f5ec',sub:'#b2c4b4',a:'#f2aa9e',on:'#3b1814'}", '外觀 深夜藍 黑板')
    return rep(s, "g1,g2,on:lum(g2)>.32", "g1,g2,on:b.on||(lum(g2)>.32", '外觀 字色').replace("?'#2a2216':'#ffffff',", "?'#2a2216':'#ffffff'),", 1)


_sh = lookpal(R('v5/shell.html'))
PLOOK = R('app/phone-look.js').replace('/*PALETTE*/', _sh[_sh.index('const STY=['):_sh.index('let P=null;')])
if 'function palOf' not in PLOOK:
    sys.exit('app/build.py: 手機外觀找不到外框的色票')
# 面板、選單的進出（fluid.js）三頁都要有：tap.js、筆記面板、檔案頁的視窗共用同一種淡入淡出
import hashlib as _hl
GLASSJS = R('app/glass.js').replace('@@GEN@@', _hl.sha1(''.join(R('app/' + f) for f in ('glass.js', 'lens.js', 'edge-veil.js', 'thin.js')).encode()).hexdigest()[:8])   # 玻璃程式改了，平板「跟不上」的舊判定就作廢
GOLD = lambda page: ('' if page == 'phone' else '<script id="ntTuck">\n%s\n</script>' % ('window.LINE_PAGE="%s";' % page + R('app/tuck.js'))) + '<script id="ntGold">window.LINE_PAGE="%s";\n%s\n%s\n%s\n%s\n%s\n</script>' % (page, R('app/hush.js'), R('app/looks.js'), R('app/kit.js'), R('app/fluid.js'), R('app/gold.js')) + '<script id="ntFeel">\n%s\n</script>' % R('app/feel.js') + '<script id="ntGlass">\n%s\n</script>' % (GLASSJS + '\n' + R('app/lens.js'))   # 每種外觀自己的手感；時間是一種一種調的，spring.py 不動它
NOTESUI = '<script id="ntNotesUi">\n%s\n</script>' % (R('app/notes-ui.js') + '\n' + R('app/pen-width.js') + '\n' + R('app/files-ui.js') + '\n' + R('app/stick.js') + '\n' + SCRATCH + OPS + R('app/gest.js') + '\n' + R('app/page-slide.js') + '\n' + R('app/edge-veil.js') + '\n' + R('app/heal.js') + '\n' + R('app/thin.js') + '\n' + R('app/side.js'))   # stick.js：膠帶、便利貼、放大書寫； gest.js：熟悉的手勢（12/27），說明在 app/gest.md
if (LINE + GLOW + GOLD('learn') + NOTESUI).count('</script') != 7:
    sys.exit('app/build.py: 一條線的程式不可含 </script')
WAIT0 = 'const WAIT=(()=>{'
WAIT1 = ("const WAIT=window.__lnGlow?window.__lnGlow({dark:()=>dkNow().dark,off:()=>LSG('mixa_wait')==='0',"
         "hideIdle:()=>Idle.hide(),log:(a,b)=>log(a,b)}):(()=>{")


# 說明「剛才做了什麼」的提示不跳（app/hush.js 有名單）。這兩個小標籤常常是接在「…中」後面，不能只跳過，要把前一句也收掉
def hush(t):
    t = rep(t, "function status(t,kind){", "function status(t,kind){if(window.__ntHush&&__ntHush(t))t='';", 'app 提示 上課狀態')
    t = rep(t, "function pill(t,k){", "function pill(t,k){if(k!=='err'&&window.__ntHush&&__ntHush(t)){clearTimeout(pT);$('upPill').className='';return;}", 'app 提示 小標籤')
    t = rep(t, "function toast(m) { if (!R) { log('雲端', m); return; }", "function toast(m) { if (window.__ntHush && __ntHush(m)) return; if (!R) { log('雲端', m); return; }", 'app 提示 雲端空間')
    t = rep(t, "const toast = t => { try { if (window.__ntNotice)", "const toast = t => { try { if (window.__ntHush && __ntHush(t)) return; if (window.__ntNotice)", 'app 提示 文字輸入')
    t = rep(t, "V15.toast&&V15.toast(v?", "V15.toast&&!(window.__ntHush&&__ntHush('已靜音'))&&V15.toast(v?", 'app 提示 靜音')
    return t

def add_tutor(h, page):
    h = hush(h)
    h = rep(h, "open('筆記',notes().length+' 份')", "open('課堂重點',notes().length+' 份')", 'app 課堂重點標題')   # 選單叫「課堂重點」，打開也要叫同一個名字
    h = rep(h, '還沒有筆記。上完課跟老師說「幫我整理重點」，或結束語音時會自動整理。', '還沒有重點。下課時會自動整理，也可以跟老師說「幫我整理重點」。', 'app 課堂重點空的')
    # 課堂重點以前只留最後 60 份，第 61 份起最舊的會不見
    h = rep(h, "store.setJ('notes',v.slice(-60))", "store.setJ('notes',v.slice(-300))", 'app 課堂重點份數')
    h = rep(h, "store.setJ('notes',L.slice(-60))", "store.setJ('notes',L.slice(-300))", 'app 課堂重點份數 2')
    h = h.replace('「上課影片」', '「上課紀錄」')
    if page == 'learn':
        h = rep(h, "renderMd(B,n.md);\n    if(window.__v15&&window.__v15.mob)", "renderMd(B,n.md);\n    if(parent!==window&&!/^## 第 \\d+ 頁/m.test(n.md))btn(F,'到筆記看',()=>window.__ntToNotes(n));if(window.__v15&&window.__v15.mob)", 'app 到筆記看')
        # 筆記頁匯入的講義：老師也查得到。只拆頁、抽文字、存進同一個講義庫，不叫 AI、不顯示、不打斷上課
        h = rep(h, "return {take,tool,prompt,load,docs:()=>docs,_db:db};",
                "async function quiet(f,sj){if(!docs.length)await load();const k=Up.kind(f);if(!k)return;const r=await filePages(f,k,()=>{});if(!r.pages.length)return;const id='h'+Date.now().toString(36)+(seq++),"
                "d={id,name:f.name,kind:k,subj:'_',subjName:sj||'未分類',nt:1,t:Date.now(),N:Math.max(r.N,r.pages.length),status:'local',summary:'',topics:[],pages:r.pages.map((p,i)=>({p:i+1,img:!!p.img,w:p.w||0,h:p.h||0,text:p.text||'',title:firstLine(p.text)}))};"
                "for(let i=0;i<r.pages.length;i++)if(r.pages[i].img)await putImg(id+':'+(i+1),r.pages[i].img);docs.push(d);await putDoc(d);return d;}return {take,tool,prompt,load,quiet,docs:()=>docs,_db:db};", 'app 筆記講義給老師')
        h = rep(h, "m=docs.filter(d=>d.subj===s);return", "m=docs.filter(d=>d.subj===s||d.nt);return", 'app 筆記講義給老師 科目')
        h = h.replace('打開雲端空間</button>', '備份與同步</button>')
    if page == 'phone':   # 手機「科目與設定」裡的鍵也叫「課堂重點」。title 不能改：「⋯」選單、圖示、語音指令都用它找鍵
        h = rep(h, "b.setAttribute('aria-label','筆記');b.title='筆記（Claude 整理的重點）';", "b.setAttribute('aria-label','課堂重點');b.title='筆記';", 'app 手機課堂重點鍵')
        h = rep(h, '<path d="M9 13h7M9 17h5"/></svg></span><span class="nm">筆記</span>', '<path d="M9 13h7M9 17h5"/></svg></span><span class="nm">課堂重點</span>', 'app 手機課堂重點字')
        h = rep(h, "t.setAttribute('aria-label','主題');t.title='主題';", "t.setAttribute('aria-label','外觀');t.title='主題';", 'app 手機外觀鍵')
        h = rep(h, '<span class="nm">主題</span>\';t.onclick', '<span class="nm">外觀</span>\';t.onclick', 'app 手機外觀字')   # 按了是選深色、淺色，和「⋯」選單同一個名字
    # 課上到一半才切成打字：老師前面講過的話要算數，選項直接接著現在這段；老師第一段還沒講完就先等他講完，不能跳回「想學哪一科」。
    h = rep(h, "stage=lastM?'live':'subj';}draw();if(stage==='live'&&lastM)make(false);",
            "try{const e=(window.__log?__log.since(Date.now()-20*60000):[]).filter(x=>x.m).pop();if(e)lastM=e.m;}catch(e){}"
            "stage=lastM||(window.__triLive||{}).turn?'live':'subj';}draw();if(stage==='live'&&lastM)make(false);", 'app 上課中切成打字')
    if h.count(WAIT0) != 1:
        sys.exit('app/build.py: 思考中動畫 WAIT 不是一個（mixa/mix-voice.js 改過，一條線的光暈要跟著改）')
    h = h.replace(WAIT0, WAIT1).replace('<head>', '<head>' + GLOW, 1)
    k = h.rfind('</body>')
    if k < 0:
        sys.exit('app/build.py: 找不到 </body>')
    return h[:k] + TUTOR + GOLD(page) + LINE + (MERGEL if page == 'learn' else '') + ('<script>\n' + PLOOK + '\n' + R('app/back.js') + '\n</script>' + WATER if page == 'phone' else '') + h[k:]   # 平板的返回由外框管


# 滿版（12/27 Richard：畫面要鋪到螢幕四邊，不可有邊界）。App 外殼把網頁鋪滿整塊螢幕；有鏡頭缺口的平板，外殼用 __ntSafe(上,右,下,左) 告訴網頁缺口多大。
# 瀏覽器只把 env(safe-area-inset-*) 給最外層頁面，學習、筆記在內頁裡永遠是 0，所以三頁都改讀 --nts*，外殼沒給就照舊用 env。
# Android 外殼只信 __ntSafe：舊外殼（2.0.5004 以前）已經把網頁縮在狀態列下面，瀏覽器卻還是把狀態列高度給最外層頁面，
# 左上切換列就多讓了一次，比右上工具列低一截（12/27 Richard 的平板照片）。
SAFE = ('<script id="ntSafeJs">(()=>{const K=["t","r","b","l"],E=document.documentElement;'
        'const A=/NotesApp[/]/.test(navigator.userAgent),S=(k,n)=>n>0||A?E.style.setProperty("--nts"+k,(n>0?n:0)+"px"):E.style.removeProperty("--nts"+k);if(A)K.forEach(k=>S(k,0));'
        'window.__ntSafe=(...v)=>{window.__ntSafeV=v;K.forEach((k,i)=>S(k,v[i]));'
        'for(const f of document.querySelectorAll("iframe.fr"))try{f.contentWindow.__ntSafe(...v)}catch(e){}dispatchEvent(new Event("resize"))};'
        'try{const v=parent!==window&&parent.__ntSafeV;if(v)window.__ntSafe(...v)}catch(e){}})();</script>')
def safe(h):
    h = re.sub(r'env\(\s*safe-area-inset-(top|right|bottom|left)\s*(?:,\s*0(?:px)?\s*)?\)', lambda m: 'var(--nts%s,env(safe-area-inset-%s,0px))' % (m.group(1)[0], m.group(1)), h)
    return h.replace('<head>', '<head>' + SAFE, 1)


# 開啟速度（12/22 夜）：學習頁一打開就解壓並執行 0.9 MB 的 MathJax，但首頁一個數學式都沒有（動畫裡的數學走分鏡引擎自己的排版）。
# 改成畫面淡入、閒下來才載；等不及的（await mjReady）會立刻叫它載。還沒載好時 MJ 是 false，原本就有純文字退路。
def late_mathjax(h):
    h = rep(h, "const mjReady=(async()=>{try{\n", "let mjGo;const mjNow=()=>{if(mjGo){mjGo();mjGo=null;}};const mjReady=(async()=>{try{\n  await new Promise(ok=>{mjGo=ok;const t0=Date.now(),"
            "f=()=>{if(!mjGo)return;const boot=document.documentElement.classList.contains('ntBoot')||document.readyState==='loading';"
            "if(boot&&Date.now()-t0<9000)return setTimeout(f,250);(window.requestIdleCallback||(g=>setTimeout(g,1)))(mjNow,{timeout:4000});};setTimeout(f,1500);});\n", 'app MathJax 晚點載')
    # 拍照少按一下：「＋」原本要先點「拍照或上傳」才看得到拍照、相簿、檔案 → 三個直接列出來，不用再進第二層
    h = rep(h, "const cam=bar('拍照或上傳');if(cam)it.push(['cam',cam.innerHTML,'拍照或上傳']);", "if(bar('拍照或上傳'))document.querySelectorAll('#v15sheet button[data-u]').forEach(b=>{const sv=b.querySelector('svg');it.push(['u:'+b.dataset.u,sv?sv.outerHTML:'',b.textContent.trim()]);});", 'app 手機選單 拍照少一層')
    h = rep(h, "try{await mjReady;}catch(e){}box.querySelectorAll('.mjs')", "try{mjNow();await mjReady;}catch(e){}box.querySelectorAll('.mjs')", 'app MathJax 等不及就載')
    return h


# 學習頁：MIX A＋App 接線。BRIDGE 放 <head> 最前面（標成 App、接上外框的 NativeMode），伺服器登入程式（mixa/server.js）緊接在後
t = g['build_tutor']()
t = late_mathjax(vg['no_manifest'](t))
i = t.find('<head>')
if i < 0:
    sys.exit('app/build.py: mixa.html 找不到 <head>')
i += len('<head>')
# 老師聲音走媒體音量（12/20 Richard：要像看影片一樣用一般音量，不要通話音量）。
# 根本原因：網頁開麥克風時要了回音消除（echoCancellation），Android 版 Chromium 就把整個 App 切成「通話模式」，
# 所有聲音改走通話聲道（音量鍵調的是通話音量）。這裡在 App 裡把回音消除關掉（MIX A 自己會判斷回音／插話）；
# localStorage nt_media_audio=0（外框「⋯」選單可切）＝回到原本的通話模式＋系統回音消除。
# 12/21 Richard：電腦版外放老師一直自己打斷自己。根因：這段以前所有平台都關回音消除，電腦瀏覽器開 app.html 也被關掉
# （電腦沒有通話模式的問題，本來靠 Chrome 回音消除＋播放迴路扣掉老師的聲音）。現在只在 Android App 裡（appassets 網址或 WebView）才關。
MEDIA = ('<script>(function(){try{var md=navigator.mediaDevices;if(!md||!md.getUserMedia)return;'
         'if(!(location.hostname==="appassets.androidplatform.net"||/; wv\\)/.test(navigator.userAgent)))return;var g=md.getUserMedia.bind(md);'
         'md.getUserMedia=function(c){try{if(localStorage.getItem("nt_media_audio")!=="0"&&c&&c.audio){var a=c.audio===true?{}:Object.assign({},c.audio);'
         'a.echoCancellation=false;c=Object.assign({},c,{audio:a});}}catch(e){}return g(c);};}catch(e){}})();</script>')
# App 裡不顯示測試用的黑色資訊框（12/20 Richard）：左下「MIX A · 模型 · 開口 N 秒」(#btPill) 和上方「開口／第一格秒數＋聽到：逐字稿」(#cmpHud/#cmpList)
HIDE = '<style id="appHide">#btPill,#cmpHud,#cmpList{display:none!important}</style>'
MEDIA = MEDIA + HIDE
t = t[:i] + vg['BRIDGE'] + MEDIA + t[i:]
# 外框左上已有「並排」：學習頁左側欄裡 App 加的「主畫面」「並排」藏起來（「交辦 Claude」留著）
# 學習頁變窄（並排或直拿，MIX A 換成手機版面 body.v15m）時，它最上面一排開關會跑到左上角、被外框的膠囊蓋住 → 往下移一排
css = ('<style id="appCss">#ntGoNotes,#ntGoSplit,.mxDrv{display:none!important}'
       'html body.v15m.v15m #v15depth,html body.v15m.v15m #qTog,html body.v15m.v15m #v15mute,html body.v15m.v15m #ntq{top:66px!important}html body.v15m.v15m #cmpHud{top:112px!important}html body.v15m.v15m #nttBtn{top:66px!important}</style>')
t = t.replace('</head>', css + '</head>', 1)
# 平板橫拿時打字鍵盤彈出來，視窗高度剩 450 左右，會被當成「橫拿的手機」而整個換成手機版面、輸入框被換掉 → 手機橫拿最寬約 960，超過 1000 就不換
MQ = "matchMedia('(max-width:760px),(max-height:560px)')"
if t.count(MQ) != 1:
    sys.exit('app/build.py: 找不到手機版面的判斷式')
t = t.replace(MQ, "matchMedia('(max-width:760px),(max-height:560px) and (max-width:1000px)')")
sys.path.insert(0, os.path.join(ROOT, 'app'))
import root_vars
from split import split
from spring import one as one_spring, page as page_cut, SHORT, CUT   # 全 App 同一條彈簧，說明在 app/spring.py
# 進出並排時，學習頁換手機／平板版面原本要等瀏覽器下一次畫面更新才換 → 整頁排兩次。外框改完寬度就先叫它換（V15.fit），只排一次
t = rep(t, "mq.addEventListener('change',apply);", "V15.fit=sp=>{V15.fitQ=1;try{B.classList.toggle('nt-split',!!sp);apply();}finally{V15.fitQ=0;}};mq.addEventListener('change',apply);", 'app 版面先換')
t = rep(t, "function apply(){readEnv();const m=", "function apply(){const fq=V15.fitQ;if(!fq)readEnv();const m=", 'app 版面先換 3')
t = rep(t, "try{document.documentElement.style.setProperty('--v15tr',(m?V15.topRes():0)+'px');}catch(e){}", "const tr=()=>{try{document.documentElement.style.setProperty('--v15tr',(m?V15.topRes():0)+'px');}catch(e){}};if(!fq)tr();", 'app 版面先換 4')
t = rep(t, "B.classList.toggle('v15land',m&&land);", "B.classList.toggle('v15land',m&&land);if(fq)tr();", 'app 版面先換 5')
t = rep(t, "if(k!==lastKey){lastKey=k;try{dispatchEvent(new Event('resize'));}catch(e){}}}", "if(k!==lastKey){lastKey=k;if(!V15.fitQ)try{dispatchEvent(new Event('resize'));}catch(e){}}}", 'app 版面先換 2')
open(os.path.join(ROOT, 'app-learn.html'), 'w', encoding='utf-8').write(split(safe(root_vars.hold(root_vars.size_media(root_vars.early_keyframes(root_vars.body_has(root_vars.apply(one_spring(add_tutor(t, 'learn')), root_vars.LEARN)))))), 'learn'))

# 筆記頁（12/20 Richard：右下角 AI 球點一下就開下方對話框直接問；不要長按選單（搜尋、框選）；走學習頁同一台伺服器、模型用 Sonnet 5.6）
# 根本原因：筆記的 AI（window.claude.use("sample")）只在 localStorage 有 nqp:key 時才存在，網頁版又不能再有金鑰 → 對話框根本不會出現。
# 做法：v5-notes.html 再接上和學習頁同一份 mixa/server.js（從 mixa.html 取出），金鑰判斷回答「有」、請求改走伺服器、帶登入通行證。
# 筆記頁不一進來就擋登入畫面（__ntSrvLazy）：要問 AI 時才請登入；同一個網站和學習頁共用登入。
m0 = R('mixa.html')
a = m0.find('<script id="ntSrv">'); b = m0.find('</script>', a)
if a < 0 or b < 0:
    sys.exit('app/build.py: mixa.html 找不到 ntSrv（先跑 python3 mixa/build.py）')
srv = m0[a:b + len('</script>')]
srv = rep(srv, "if (!sess() || LOGIN) Gate.show(); else Gate.build();", "if ((!sess() && !window.__ntSrvLazy) || LOGIN) Gate.show(); else Gate.build();", 'app 筆記登入不擋')
n = R('v5-notes.html')
if n.count(vg['BRIDGE']) != 1:
    sys.exit('app/build.py: v5-notes.html 的 BRIDGE 不是一個')
NMODEL = ('<script>(function(){var S=window.localStorage,g=Storage.prototype.getItem,s=Storage.prototype.setItem;'
          'var O={"nqp:model":"claude-sonnet-5-6","nqp:quick":"same"};'
          'Storage.prototype.getItem=function(k){if(this===S&&O.hasOwnProperty(k))return O[k];return g.call(this,k);};'
          'Storage.prototype.setItem=function(k,v){if(this===S&&O.hasOwnProperty(k))return;return s.call(this,k,v);};})();</script>')
# 12/25 合併筆記重複功能（app/merge.md）：出題模式開關、第二套生成、寫死的考試日期
n = rep(n, '<button data-mode="1" class="wMode">${MODE === "quiz" ? "出題模式 開" : "出題模式 關"}</button>', '', 'app 出題模式開關')
n = rep(n, '["切換出題模式／筆記模式", () => window.__nqSetMode?.(root.classList.contains("nq-quiz") ? "note" : "quiz", true)], ', '', 'app 出題模式指令')
n = rep(n, '"有新題目，開出題模式看"', '"有新題目，在檔案的「出題」裡"', 'app 出題提示')
n = rep(n, 'function Pc(e=new Date){', 'function Pc(e=new Date){return window.__ntMerge.exam();', 'app 考試日期')
n = rep(n, 'function Mo(e){return bo.get()', 'window.__ntFormulas=()=>Mo();function Mo(e){return bo.get()', 'app 公式庫給講義')
n = rep(n, '(0,A.useState)(e?`mistakes`:`tools`)', '(0,A.useState)(`mistakes`)', 'app 複習分頁')
n = rep(n, '(0,R.jsx)(G0,{}),(0,R.jsx)(fd,{label:`分頁`,value:t,onChange:n,options:[{value:`tools`,label:`複習工具`},', '(0,R.jsx)(G0,{}),(0,R.jsx)(`button`,{type:`button`,className:`nqBtn mgGen`,onClick:()=>{Fe.set(e=>({...e,panel:null}));window.__ntMerge.gen()},children:`生成講義、考題、小抄`}),(0,R.jsx)(fd,{label:`分頁`,value:t,onChange:n,options:[', 'app 複習生成入口')
n = rep(n, 't===`tools`&&(0,R.jsx)(W0,{}),', '', 'app 複習工具拿掉')
n = n.replace('<head>', '<head>' + OFFICE + PDFOUT + MERGE, 1)
# 12/27 匯入 Word、PPT：先在裝置上排成 PDF，後面跟 PDF 走同一條路，所以檔案頁、搬過來、學習頁加的檔案都一起支援。說明在 app/office.md
n = rep(n, 'if(L1({file:n.name}),K1(n)&&n.size<=20971520)', 'if(L1({file:n.name}),window.__ntOffice&&__ntOffice.is(n)){let e=I1.get(),t;try{t=await __ntOffice.toPdf(n,(t,n)=>L1({done:e.done+t,total:e.total+n}),()=>z1)}catch(e){throw new jd(e.message)}if(L1({done:e.done,total:e.total}),!t)break;n=t}if(K1(n)&&n.size<=20971520)', 'app 匯入 Word PPT')
n = rep(n, 'else throw new jd(`「${n.name}」不是 PDF 或圖片`)', 'else throw new jd(`「${n.name}」不是 PDF、Word、PPT 或圖片`)', 'app 匯入 不認得')
n = rep(n, 'let i=await Pd()?``:`（講義圖片只存在這台裝置）`;', 'let i=(await Pd()?``:`（講義圖片只存在這台裝置）`)+(window.__ntOffice?__ntOffice.note():``);', 'app 匯入 沒畫出來的')
n = rep(n, 'R1=`application/pdf,.pdf,image/*`', 'R1=window.__ntOffice?__ntOffice.accept():`application/pdf,.pdf,image/*`', 'app 匯入 選檔')
n = n.replace(vg['BRIDGE'], vg['BRIDGE'] + '<script>window.__ntSrvLazy=1;</script>' + srv + NMODEL, 1)
# AI 球只剩點一下：長按不再展開選單（搜尋、框選截圖、題目卡入口拿掉），開場教學也拿掉那一步
n = rep(n, 'aiBtn.addEventListener("pointerdown", (e) => { if (open) return; startP =', 'aiBtn.addEventListener("pointerdown", (e) => { if (open || 1) return; startP =', 'app 筆記 AI 球不長按')
n = rep(n, '["長按右下角的 AI 球", "打開選單：搜尋、框選截圖"], ', '', 'app 筆記開場教學')
# 12/22 Richard：思考模型換 Sonnet 5.6（問 AI、自動整理、模型名稱）。一鍵講義（handout.js 的 SONNET）留 5.5：
# 每份有 NT$5 硬上限，輸出上限照這個算好，5.6 不能關思考、思考也算輸出，會吃掉講義內容的額度
HOS = "var SONNET = 'claude-sonnet-5-5';"
if n.count(HOS) != 1:
    sys.exit('app/build.py: 筆記頁的講義模型不是一個')
n = n.replace(HOS, '@@HOS@@').replace('claude-sonnet-5-5', 'claude-sonnet-5-6').replace('Claude Sonnet 5.5', 'Claude Sonnet 5.6').replace('"Sonnet 5.5"', '"Sonnet 5.6"').replace('@@HOS@@', HOS)
if "model: 'claude-sonnet-5-6' });" in n:   # server.js 的退路（伺服器還沒放行 5.6 時先用 5.5）不能被換掉
    n = n.replace("return go({ ...noTh(b), model: 'claude-sonnet-5-6' });", "return go({ ...noTh(b), model: 'claude-sonnet-5-5' });")
# 12/22 Richard：AI 回答的數學要排成真正的數學式（次方縮小在右上），不要露出 ^。根因與做法寫在 app/notes-math.js
n = rep(n, '數學式用一般文字寫法（例如 x^2、sqrt(x)、∫、Σ、→），不要使用 LaTeX。',
        '數學式與帶上下標的符號一律用 LaTeX 包在 $...$ 裡（例如 $x^2$、$\\\\frac{1}{2}mv^2$、$\\\\sqrt{2gh}$、$V_{CE}$），重要的算式獨立一行用 $$...$$，App 會排成真正的數學式；不要用 x^2、sqrt(x) 這種純文字寫法，$ 裡不要放中文。'
        '唯一例外是呼叫工具時填的內容（筆記本名稱、課程內容、版面文字、算式），那裡只用一般文字，不放 LaTeX。', 'app 筆記數學提示詞')
n = rep(n, 'escH(maths[+k][1] ? "$$" + maths[+k][0] + "$$" : "$" + maths[+k][0] + "$")', 'escH(window.__nqMx ? window.__nqMx.plain(maths[+k][0]) : maths[+k][0])', 'app 筆記數學還沒排好時')
n = rep(n, 'onClick:()=>void Gu(e.text)', 'onClick:()=>void Gu(window.__nqMx?window.__nqMx.copy(e.text):e.text)', 'app 筆記複製')
# 12/22 Richard（「改」）：公式庫與複習材料也排成真正的數學式。根因與做法寫在 app/notes-math-page.js
n = rep(n, '用一行純文字寫出公式，使用 Unicode 數學符號（² ³ √ ∫ ∑ π θ ∂ ≤ ≥ ≠ → ′ ·），不要用 LaTeX。',
        '用一行 LaTeX 寫出公式，前後各加一個 $，例如 "$F = \\\\\\\\frac{mv^2}{r}$"（JSON 字串裡每個反斜線都要寫兩個）。name 和 note 用一般文字，note 裡的符號也包在 $ 裡。', 'app 公式庫提示詞')
n = rep(n, '數學式用 Unicode 符號（² ³ √ ∫ ∑ π θ ∂ ≤ ≥ → ′ ·）寫成純文字，不要用 LaTeX 或 $。',
        '數學式與帶上下標的符號一律用 LaTeX 包在 $...$ 裡，例如 $x^2$、$\\\\\\\\frac{1}{2}mv^2$、$V_{CE}$（JSON 字串裡每個反斜線都要寫兩個）；一個 $...$ 不可跨行，$ 裡不要放中文，金額不要用 $。title 不放數學式。', 'app 複習材料提示詞')
n = rep(n, 'text:yo(r,`text`,300),note:yo(r,`note`,120)', 'text:yo(r,`text`,600),note:yo(r,`note`,240)', 'app 公式庫長度')
n = rep(n, 'Gc(e.q,1200),a:Gc(e.answer,800)', 'Gc(e.q,2400),a:Gc(e.answer,1600)', 'app 練習題長度')
n = rep(n, 't.slice(0,1200),!1,n)', 't.slice(0,2400),!1,n)', 'app 練習題長度 2')
n = rep(n, 'Gc(t.body,9e3)', 'Gc(t.body,15e3)', 'app 複習材料長度')
n = rep(n, 'Mn=3e3,Nn=', 'Mn=9e3,Nn=', 'app 紙張文字長度')
n = rep(n, 'pages:Kc(e,i,a)', 'pages:(await window.__nqPx?.load(),Kc(e,i,a))', 'app 分頁前先載入數學排版')
n = rep(n, 'function En(e,t,n){let r=bn(),i=[],a=0;', 'window.__nqTxtH=(e,t,n)=>/[$^_√∫∑]|sqrt/.test(e)?Tn(e,n,t).height:0;function En(e,t,n){let q=window.__nqPx?.layout(e,t,n,{ctx:bn,font:vn,words:xn});if(q)return q;let r=bn(),i=[],a=0;r.textBaseline=`alphabetic`;', 'app 紙張數學排版')
n = rep(n, 'e.fillText(i.text,n+i.indent,r+i.y);e.restore()}', 'i.runs?window.__nqPx.draw(e,i,n+i.indent,r+i.y,vn):e.fillText(i.text,n+i.indent,r+i.y);e.restore()}', 'app 紙張數學畫圖')
# 寫字時周圍的按鈕不隱藏、不變淡（12/28 10:11 Richard）：拿掉舊的「專注模式」樣式。防手掌在 notes-ui.js
n = rep(n, 'html.nq-inking :is(#nqAI,#nqLBtn,#nqExam,.nqTbMore):not(.tuck){opacity:.15!important}', '', 'app 寫字不變淡 圓鍵')
n = rep(n, 'html.nq-inking [class*="_bar_a0upv"],html.nq-inking :where(.glass)[aria-label^="切換到"]:is(button,.nq-none){opacity:.15;', ':where(.glass)[aria-label^="切換到"]:is(button,.nq-none){', 'app 寫字不變淡 頁碼列')
n = rep(n, 'html.nq-inking ._dock_l4mik_1{opacity:.16;', 'html.nq-inking ._dock_l4mik_1{', 'app 寫字不變淡 輸入列')
n = rep(n, 'async function fn(e){await Promise.all(', 'async function fn(e){await window.__nqPx?.ready(e);await Promise.all(', 'app 縮圖與匯出等數學')
n = rep(n, 'function ln(e){return sn.add(e),', 'function ln(e){window.__nqPx?.onReady(()=>{Cn.clear();for(let e of sn)e()});return sn.add(e),', 'app 數學載好重畫')
n = rep(n, 'const estTxtH = (text, size, wpx) => {', 'const estTxtH = (text, size, wpx) => { const mh = window.__nqTxtH?.(String(text), size, wpx); if (mh) return mh + 12;', 'app 貼題目高度')
n = rep(n, 'const texSVG = (tex, display)', 'window.__nqMJ = nqMath; const texSVG = (tex, display)', 'app 共用 MathJax')
n = rep(n, 'e.text&&(0,R.jsx)(`code`,{children:e.text}),e.note&&(0,R.jsx)(`small`,{children:e.note})',
        'e.text&&(0,R.jsx)(`code`,{className:`nqFx`,ref:t=>window.__nqFx?.(t,e.text,!0)}),e.note&&(0,R.jsx)(`small`,{ref:t=>window.__nqFx?.(t,e.note)})', 'app 公式庫顯示')
n = rep(n, '[e.name,e.text,e.note,e.subject].join(` `)', '[e.name,e.text,window.__nqFx?.find(e.text),e.note,e.subject].join(` `)', 'app 公式庫搜尋')
n = rep(n, 'var t = whole.trim(), v, ok = false;', 'var t = whole.trim(), v, ok = false; if (window.__nqMx && window.__nqMx.json) t = window.__nqMx.json(t);', 'app JSON 反斜線')
# 12/22 整夜抓 bug 的筆記修正，每一項的根因寫在 app/notes-fix.py
nf = {}; exec(compile(R('app/notes-fix.py'), 'app/notes-fix.py', 'exec'), nf); n = nf['fix'](n, rep)
NMATH = ('<style id="ntMathCss">.nqFmt .nqM:not(.ok){font:inherit;opacity:1}.nqFmt :not(.nqDisp)>.nqM.ok{vertical-align:baseline;overflow:visible}code.nqFx.nqFx.nqFx{color:inherit}html.gd.gd.gd.gd button[class*="_primary_"]:disabled{background:var(--gdF,rgba(120,100,60,.1))!important;color:inherit!important;box-shadow:none!important;opacity:.6}code.nqFx{font-family:inherit;font-size:14px;word-break:normal;overflow-wrap:anywhere}.nqFxM svg{max-width:100%;height:auto;overflow:visible}</style>'
         '<script>window.SB=window.SB||{};</script><script>\n' + R('mixa/mathtext.js') + '\n</script><script>\n' + R('app/notes-math.js') + '\n</script><script>\n' + R('app/notes-math-page.js') + '\n</script><script>\n' + R('app/ask-route.js') + '\n</script>')
# 設定裡的金鑰與模型欄位藏起來（金鑰在伺服器、模型固定 Sonnet 5.6）
NCSS = ('<style id="appNotesCss">h3:has(+#nqpKey),#nqpKey,#nqpKey+small,.row:has(#nqpSave),#nqpKs,h3:has(+#nqpModel),#nqpModel,#nqpQuickL,'
        '#nqpModel+small{display:none!important}</style>')
n = n.replace('</head>', NCSS + '<script id="ntView">\n' + R('app/view-keep.js') + '\n' + R('app/page-look.js') + '\n</script></head>', 1)   # 視角：要比筆記引擎先載入
# 筆記的紙跟著外觀（黑板、深夜藍、紙本），只換畫在螢幕上的顏色，存檔、匯出、給 AI 看的都不變。說明在 app/page-look.js
def page_look(n):
    n = rep(n, 'window.__nqPaperView=__pv;', 'let __pv0=__pv;__pv=e=>window.__ntPage?__ntPage.view(__pv0(e)):__pv0(e);window.__nqPaperView=__pv;function __pk(e){return window.__ntPage?__ntPage.ink(e):e.paper.color}', 'app 紙跟外觀')
    n = rep(n, 'if(!(n?r<.18:r>.75))return e;let i=se(e);return ce({...i,l:ne(1-i.l,.12,.92)})}', 'let q=window.__ntPage?.col||(e=>e);if(!(n?r<.18:r>.75))return q(e,t);let i=se(e);return q(ce({...i,l:ne(1-i.l,.12,.92)}),t)}', 'app 紙跟外觀 墨色看得清楚')
    # 筆跡的粗細、邊緣、壓力每種外觀都一樣，只有顏色可以不同（12/28 20:26 Richard：不像平常的筆會變難用）。不要再把粉筆或其他質感加在他寫的字上
    n = rep(n, 'e.fillStyle=r.color,e.fillRect(0,0,t,n),e.restore();', 'e.fillStyle=r.color,e.fillRect(0,0,t,n),e.restore();window.__ntPage?.tex(e,t,n,r);', 'app 紙跟外觀 板面')
    n = rep(n, 'Pn(e,t.width,t.height,t.paper,r),Un(e,t)}', 'Pn(e,t.width,t.height,t.background?t.paper:__pv(t.paper),r),Un(e,t)}', 'app 紙跟外觀 文字')
    n = rep(n, 'let I=q.image;e.drawImage(I,', 'let I=q.image;window.__ntPage?.pad(e,r,a,l,u,d);e.drawImage(I,', 'app 紙跟外觀 圖墊底')
    n = rep(n, '=re(t.paper.lineColor);e.save(),e.font=`500 12px', '=re((t.background?t.paper:__pv(t.paper)).lineColor);e.save(),e.font=`500 12px', 'app 紙跟外觀 頁碼')
    # 匯出、縮圖、給 AI 的圖：照原本的紙畫。這三段從畫底到畫完筆跡中間沒有 await，所以一個開關就夠
    for a, b, w in (('Wn(c,e,{x:0,y:0,w:e.width,h:e.height},i);for(let n of nqL(e))en(c,n,e.paper.color);return new', 'return new', '匯出'),
                    ('Wn(i,e,{x:0,y:0,w:e.width,h:e.height},n);for(let n of nqL(e))en(i,n,e.paper.color);return r', 'return r', '縮圖'),
                    ('Wn(u,e,{x:i,y:a,w:o,h:s},c);for(let r of n===e.strokes?nqL(e):nqO(n))en(u,r,e.paper.color);return new', 'return new', '給 AI')):
        n = rep(n, a, '__ntPage.raw++;try{' + a[:-len(b)] + '}finally{__ntPage.raw--}' + b, 'app 紙跟外觀 ' + w)
    for a in ('en(x,t,pg.paper.color)', 'en(r,t,o.paper.color)', 'en(this.ictx,t,e.paper.color)', 'en(r,e,a.page.paper.color)', 'c=E.pg.paper.color', 'J.L.push([S,q,o.paper.color])', '?nqC[n.c]:e.paper.color}'):
        assert a in n, a
        n = n.replace(a, re.sub(r'([\w.]+)\.paper\.color', r'__pk(\1)', a))
    # 頁面總覽的小圖、文字編輯框、雷射筆：看現在畫面上的紙
    n = rep(n, 'g.fillStyle = pg.paper?.color || "#fff"; g.fillRect(0, 0, c.width, c.height); g.scale(k, k);', 'const pv = pg.background || !pg.paper ? pg.paper : window.__nqPaperView(pg.paper); g.fillStyle = pv?.color || "#fff"; g.fillRect(0, 0, c.width, c.height); g.scale(k, k);', 'app 紙跟外觀 總覽')
    n = rep(n, 'const pp = pg.paper || {}, u = pp.spacing', 'const pp = pv || {}, u = pp.spacing', 'app 紙跟外觀 總覽格線')
    n = rep(n, 'g.strokeStyle = sty.color || "#1d1d1f"; g.globalAlpha = st.kind', 'g.strokeStyle = window.__ntInk && pv?.skin ? window.__ntInk(sty.color || "#1d1d1f", pv.color) : sty.color || "#1d1d1f"; g.globalAlpha = st.kind', 'app 紙跟外觀 總覽筆跡')
    n = rep(n, 'h = e.doc.pages[s ? s.index : 0].paper.color, n = parseInt', 'h = window.__ntPage.ink(e.doc.pages[s ? s.index : 0]), n = parseInt', 'app 紙跟外觀 雷射筆')
    return rep(n, 'var xe=[`pen`,`highlighter`', 'window.__ntInk=le;var xe=[`pen`,`highlighter`', 'app 紙跟外觀 墨色')
n = page_look(n)
# 高畫質 PDF（app/pdf-out.js）：給它引擎的畫圖工具；匯出視窗預設高畫質，「標準」留著當小檔案
def pdf_hook(n):
    n = rep(n, 'window.__hnqDl=(e,t)=>hc(e,t);', 'window.__hnqDl=(e,t)=>hc(e,t);window.__ntCtl={get _(){return{rc,Fd,lc,$c,sc,Ec,Tn}}};window.__ntPdfK={Bn,Pn,Un,en,fn,Xt,Rt,le,oe,Wt,nqL,nqBG,Id,D1,j1};', 'app 高畫質 PDF 工具')
    n = rep(n, '_c({total:r});let i=[],a=[];', '_c({total:r});if(t.quality===`high`){let i=[],a=[];for(let e of n){n.length>1&&a.push({title:e.title,page:i.length});for(let r of e.pages)n.length===1&&r.title&&a.push({title:r.title,page:i.length}),i.push(t.paper===`white`?Ec(r):r)}let o=await window.__ntPdf.build(i,{title:e.title,outline:a,on:e=>_c({done:e}),stop:()=>xc});if(!o)return N(`已取消匯出 PDF`),!1;let s=await hc(`${e.title.replace(/[/\\\\:*?"<>|]/g,`_`).slice(0,60)||`手寫筆記`}.pdf`,o);return s&&(N(`已匯出 PDF（${r} 頁）`),_c({job:null})),s}let i=[],a=[];', 'app 高畫質 PDF 匯出')
    n = rep(n, '[o,s]=(0,A.useState)(`standard`)', '[o,s]=(0,A.useState)(`high`)', 'app 高畫質 PDF 預設')
    return rep(n, 'Ly=[{value:`standard`,label:`標準`},{value:`high`,label:`高畫質`}]', 'Ly=[{value:`high`,label:`高畫質`},{value:`standard`,label:`小檔案`}]', 'app 高畫質 PDF 選項')
n = pdf_hook(n)
# 紙張周圍的桌面可以是透明的，露出後面那層流動的光（深夜藍、黑板、紙本，見 notes-ui.js 的 desk()）；其他外觀照舊塗滿
n = rep(n, 'r.setTransform(1,0,0,1,0,0),r.fillStyle=n,r.fillRect(0,0,this.paper.width,this.paper.height)', 'r.setTransform(1,0,0,1,0,0),n===`transparent`?r.clearRect(0,0,this.paper.width,this.paper.height):(r.fillStyle=n,r.fillRect(0,0,this.paper.width,this.paper.height))', 'app 桌面透明')
n = rep(n, 'P.fillStyle=this.desk,P.fillRect(0,0,R.paper.width,R.paper.height)', 'this.desk===`transparent`?P.clearRect(0,0,R.paper.width,R.paper.height):(P.fillStyle=this.desk,P.fillRect(0,0,R.paper.width,R.paper.height))', 'app 桌面透明 縮放中')
n = rep(n, 'function sv(){let e=j(Fe,e=>e.toast);return e?', 'function sv(){let e=j(Fe,e=>e.toast);return e&&!(window.__ntHush&&__ntHush(e.text))?', 'app 提示 筆記核心')
n = rep(n, 'const toast = (m) => { const t = $("nqToast");', 'const toast = (m) => { if (window.__ntHush && __ntHush(m)) return; const t = $("nqToast");', 'app 提示 筆記')
n = rep(n, 'function toast(m) { var t = document.getElementById("nqToast");', 'function toast(m) { if (window.__ntHush && __ntHush(m)) return; var t = document.getElementById("nqToast");', 'app 提示 筆記設定')
# Claude 遠端切到檔案頁也一樣直接到，不先切筆記
n = rep(n, "if (!filesOn() || c.contains('L')) { if (c.contains('L')) { seg('N'); await wait(500); } if (!filesOn()) window.__ntFiles.show(); }", "D.getElementById('bFolder').click();", 'app 遠端切檔案頁')
# 從學習頁切過去時檔案頁還開著（12/30）：直接收掉，不要淡出，不然會先閃一下檔案頁才到筆記
n = rep(n, "var hide = function () {\n    if (!shown) return; shown = false;", """var hide = function (now) {
    if (!shown) return; shown = false;
    if (now) { clearTimeout(inT); inT = 0; clearTimeout(outT); veil(false); document.documentElement.classList.remove('nt-files', 'nt-org', 'nt-files-in', 'nt-files-hold', 'nt-files-out'); return; }""", 'app 檔案頁直接收')
n = rep(n, "var toast = function (t) { var e = $('nfToast');", "var toast = function (t) { if (window.__ntHush && __ntHush(t)) return; var e = $('nfToast');", 'app 提示 檔案頁')
k = n.rfind('</body>')
if k < 0:
    sys.exit('app/build.py: 筆記頁找不到 </body>')
n = n[:k] + GOLD('notes') + NOTESUI + MOVE + NMATH + n[k:]
# 筆記頁：下筆、放開、開始捲動、停止捲動，每次都整頁重算樣式（12/22 量：<html> 換一個 class 就重算 642 個元素，不降速也要 8～17 ms）。
# 根因：樣式裡有很多 [class*="_bar_"] 這種「class 裡含有某段字」的寫法，瀏覽器沒辦法事先知道誰會中，任何地方的 class 一變就要全部重比一次。
# 這些字其實都對到打包時固定的類別名稱（_bar_f8zd9_1…），直接換成那幾個名稱：選到的東西、優先權都一樣，瀏覽器就只比有關的
def exact_class(h):
    tok = sorted(set(re.findall(r'(?<![\w-])_[a-zA-Z][a-zA-Z0-9]*_[a-z0-9]{5}_\d+(?![\w-])', h)))
    first = {'_dock_', '_answer_', '_threadHead_', '_user_', '_veil_'}   # 「開頭是」：這幾個在元素上一定寫在最前面，換了意思一樣
    def f(m):
        op, v = m.group(1), m.group(3)
        L = [t for t in tok if v in t]
        if not v.startswith('_') or (op == '^' and v not in first):
            return m.group(0)
        if not L:
            return '.nq-none' if v.endswith('_') else m.group(0)   # 新版已經沒有的類別（_dialog_、_on_）：永遠選不到
        return '.' + L[0] if len(L) == 1 else ':is(' + ','.join('.' + t for t in L) + ')'
    return re.sub(r'\[class([*^])=(["\']?)([\w-]+)\2\]', f, h)
n = root_vars.notes_has(root_vars.apply(exact_class(n), root_vars.NOTES))
# 螢光筆的面板跟筆一樣：第一層只留預設組、顏色、粗細、不透明度，其餘收進「進階設定」（原本一長條要捲）
n = rep(n, '!== "筆") continue; const bd = sh.querySelector(', '!== "筆" && sh.querySelector("h2")?.textContent.trim() !== "螢光筆") continue; const bd = sh.querySelector(', 'app 螢光筆面板')
# 檔案頁使用說明：原本「匯入」的圖畫壞了（右邊剩一條窄框）、寫的位置要繞兩層；圖重畫、位置指到「新增」、字變少，點旁邊也能關
n = rep(n, '''<path class="a2" d="M70 44h22M84 36l8 8-8 8"/><rect class="a3" x="96" y="20" width="0" height="0"/><path class="a3" d="M98 18h14v52H98z"/><path class="a3" d="M101 58c3-4 5-4 8 0"/>''', '''<path class="a2" d="M56 45h14M65 39l6 6-6 6"/><rect class="a3" x="78" y="16" width="36" height="58" rx="6"/><path class="a3" d="M86 16v58"/><path class="a3" d="M93 50c3-9 5-9 6-2s3 5 7-3"/>''', 'app 說明圖 匯入')
n = rep(n, '''<rect class="a1" x="18" y="14" width="44" height="58" rx="6"/><path class="a1" d="M28 30h24M28 40h24M28 50h14"/><path class="a2" d="M56''', '''<rect class="a1" x="6" y="16" width="42" height="58" rx="6"/><path class="a1" d="M15 32h24M15 42h24M15 52h14"/><path class="a2" d="M56''', 'app 說明圖 匯入左')
n = rep(n, '''<path class="a3" d="M94 40v-12M88 34l6-6 6 6"/><path class="a3" d="M100 58a10 10 0 10-12 6"/>''', '''<path class="a3" d="M114 49H92M100 41l-8 8 8 8"/>''', 'app 說明圖 資料夾')
n = rep(n, 'PDF、照片放進來就變成筆記本', 'PDF、Word、PPT、照片放進來就變成筆記本', 'app 說明 匯入種類')
n = rep(n, '右上「更多」→「匯入講義」', '右上「新增」', 'app 說明 匯入位置')
n = rep(n, '平板上的資料夾裡放講義、上課紀錄，App 隨時拿來用；講義和筆記備份也存回去。資料都在你自己的裝置上。', '講義和上課紀錄放這裡，老師隨時拿來用。資料都留在你的平板上。', 'app 說明 資料夾')
n = rep(n, '挑你的程度和資料，AI 寫一份從你的程度一階一階往上的講義，有題目、有詳解。', '選你的程度，AI 從簡單寫到難，有題目、有詳解。', 'app 說明 講義')
n = rep(n, "el.onclick = function (e) { var b = e.target.closest('[data-t]'); if (!b) return;", "el.onclick = function (e) { if (e.target === el) return end(); var b = e.target.closest('[data-t]'); if (!b) return;", 'app 說明 點旁邊關')
# 講義「選排版」整個壞掉：預設的「大學課本」沒有示範內容，一打開就報錯，後面九款的預覽不畫、按別款也沒反應。
# 補上示範內容；以後就算哪一款沒有示範，也只有那一款沒預覽，不會拖垮整個畫面
n = rep(n, "    var SAMPLE = {\n      emt:", r"""    var SAMPLE = {
      book: { t: '電子學・二極體', s: ['只讓電流走一邊', '導通電壓', '半波整流', '全波整流'], m:
        '# 二極體\n> 從「電流的單行道」爬到「把交流電變成直流電」\n## 第 1 階　只讓電流走一邊\n[觀察]\n把電池反過來接，燈泡照樣亮；中間串一顆二極體再反接，燈泡就不亮了。\n[/]\n[定義]\n**二極體 (Diode)**：只讓電流從陽極流向陰極的元件。順向時導通，反向時幾乎沒有電流。\n[/]\n[例題] 5 V 電源串一顆矽二極體和 1 kΩ 電阻，電流是多少？\n1. 順向導通，二極體壓降約 $0.7$ V\n2. 電阻上的電壓：$5-0.7=4.3$ V\n3. $I=\\frac{4.3}{1000}=4.3$ mA\n[/]\n[注意]\n先判斷是順向還是反向；反向時電流當作 0，不能再減 0.7 V。\n[/]\n?3 電源改成 12 V，電流變成多少？' },
      emt:""", 'app 講義排版 示範')
n = rep(n, "var S0 = SAMPLE[id], plan =", "var S0 = SAMPLE[id]; if (!S0) return Promise.reject(new Error('no sample')); var plan =", 'app 講義排版 沒示範')
n = rep(n, '看九款預覽', '看預覽', 'app 講義排版 字')
# 筆的筆跡預覽：深色外觀時當成寫在深色紙上，底色跟著面板、黑墨水顯示成淺色（和寫在深色紙上的規則同一個 le）；以前墊一張白紙很突兀
n = rep(n, 'function gd({style:e,kind:t,paper:n,widthScale:r=1,className:i}){let a=', 'function gd({style:e,kind:t,paper:n,widthScale:r=1,className:i}){window.__ntInk=le;document.documentElement.classList.contains(`lnDk`)&&(n=`#171718`);window.__ntPage&&(n=__ntPage.paper());let a=', 'app 筆跡預覽跟著外觀')
n = rep(n, 'return(0,R.jsx)(`canvas`,{ref:a,className:i,"aria-hidden":`true`})}var _d=260', 'return(0,R.jsx)(`canvas`,{ref:a,className:i,"data-pp":window.__ntPage?__ntPage.near(n):``,style:{"--pp":n},"aria-hidden":`true`})}var _d=260', 'app 筆跡預覽墊紙')
n = rep(n, 'P.map((p) => p.style.color + p.style.width)]); if (k === sig)', 'P.map((p) => p.style.color + p.style.width), window.__ntPage && __ntPage.paper()]); if (k === sig)', 'app 色點跟著紙')
n = rep(n, 'style="--c:${p.style.color};--d:${dd}px"><i></i>', 'style="--c:${window.__ntPage ? __ntPage.show(p.style.color) : p.style.color};--d:${dd}px"><i></i>', 'app 色點真正的顏色')
# 粗細滑桿：常用的細度以前全擠在最左邊，改成常用的五個平均排開、預設在正中間（對應表和說明在 app/pen-width.js）
n = rep(n, 'function dd({label:e,value:t,min:n,max:r,step:i=1,format:a=e=>String(e),onChange:o}){let s=',
        'function dd(P){let w=P.w&&window.__ntW?.(P.w);if(!w)return(0,R.jsx)(dd0,{...P});let{label:e,value:t,format:a=e=>String(e),onChange:o}=P,p=w.pos(t),k=e=>{let n={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[e.key];n&&(e.preventDefault(),o(w.fix(t+n*w.st)))};return(0,R.jsxs)(`div`,{className:`ntW`,children:[(0,R.jsxs)(`label`,{className:ud.slider,children:[(0,R.jsxs)(`span`,{className:ud.sliderHead,children:[(0,R.jsx)(`span`,{children:e}),(0,R.jsx)(`b`,{children:a(t)})]}),(0,R.jsx)(`input`,{type:`range`,min:0,max:1e3,step:1,value:Math.round(p*1e3),"aria-valuetext":a(t),style:{"--pct":p*100+`%`},onKeyDown:k,onChange:e=>o(w.val(Number(e.target.value)/1e3))})]}),(0,R.jsx)(`div`,{className:`ntWd`,children:w.picks.map((n,r)=>(0,R.jsx)(`button`,{type:`button`,"aria-label":e+` `+a(n.w),"aria-pressed":Math.abs(n.w-t)<.05,style:{left:n.at*100+`%`,"--d":[4,6,9,13,18][r]+`px`},onClick:()=>o(n.w),children:(0,R.jsx)(`i`,{})},r))})]})}function dd0({label:e,value:t,min:n,max:r,step:i=1,format:a=e=>String(e),onChange:o}){let s=', 'app 粗細滑桿')
n = rep(n, '(dd,{label:`粗細`,', '(dd,{w:u?d:`highlighter`,label:`粗細`,', 'app 粗細滑桿 筆')
n = rep(n, '(dd,{label:`半徑`,', '(dd,{w:`eraser`,label:`半徑`,', 'app 粗細滑桿 橡皮擦')
# 文字方塊打字時看不到字：字色跟著 App 深淺走，但紙不會跟著變深（深色 App＋白紙＝白字）。改成看這一頁的紙色，跟畫到紙上的規則一樣
n = rep(n, 'ta.id = "nqTxEd"; ta.value = fresh ? "" : b.text;', 'ta.id = "nqTxEd"; { const m = /^#?([\\da-f]{2})([\\da-f]{2})([\\da-f]{2})/i.exec((pg.background ? pg.paper : window.__nqPaperView(pg.paper))?.color || "#fff"), dk = m && 0.3 * parseInt(m[1], 16) + 0.59 * parseInt(m[2], 16) + 0.11 * parseInt(m[3], 16) < 128; ta.style.color = dk ? "#ececf0" : "#26262b"; } const tx = fresh ? null : window.__lnTx?.(b.text); ta.value = fresh ? "" : tx ? tx.show : b.text;', 'app 文字方塊字色')
# 手寫轉文字：對話框一打開就看得到「把手寫的轉成文字」和進度，上面不用再跳一句（答案出來了還寫著「轉文字中」）
n = rep(n, 'if (ok !== false) toast(sel.length ? "轉文字中：選取的筆跡" : "轉文字中：這一頁"); };', '};', 'app 轉文字提示')
# 筆記 AI 出錯：不露出 upstream_error 這種技術字，寫發生什麼事；可以重送的給一顆「再送一次」，連當時附的圖一起重送（文字在 notes-ui.js 的 __nqErr）
n = rep(n, 'xu({error:Eu[t]??`連線中斷，請再試一次。（${t}${e&&e.message?`：`+String(e.message).slice(0,90):``}）`})', '(()=>{let w=window.__nqErr?.(t,String(e&&e.message||``),Eu[t])||[Eu[t]||`連線中斷，請再試一次。`,1];window.__nqRe=w[1]?()=>{window.__nqRe=null;u&&(u.blob.__k=u.kind,__snipB=u.blob);bu.set(e=>({...e,error:null,turns:e.turns.filter(e=>e.id!==d.id&&e.id!==f.id)}));zu(d.text,null)}:null;xu({error:w[0]})})()', 'app 筆記 AI 錯誤文字')
n = rep(n, 'u=__sb?{blob:__sb,kind:`snip`}', 'u=__sb?{blob:__sb,kind:__sb.__k||`snip`}', 'app 筆記 AI 重送圖種類')
n = rep(n, 'xu({busy:!0,open:!0,error:null});let __sb', 'window.__nqRe=null;xu({busy:!0,open:!0,error:null});let __sb', 'app 筆記 AI 重送清掉')
# 筆記問 AI：以前送出後那句話還留在輸入列，要等回答才清掉，看起來像沒送出 → 一按就清；沒送成才放回去
n = rep(n, 'd=async()=>{await zu(c)&&l(``)}', 'd=async()=>{let q=c;n||l(``);await zu(q)||n||l(e=>e||q)}', 'app 筆記 AI 送出就清空')
n = rep(n, 'r&&(0,R.jsx)(`p`,{className:Ey.error,children:r})', 'r&&(0,R.jsxs)(`p`,{className:Ey.error,children:[(0,R.jsx)(`span`,{children:r}),window.__nqRe&&(0,R.jsx)(`button`,{type:`button`,className:`lnRe`,onClick:()=>window.__nqRe?.(),children:`再送一次`})]})', 'app 筆記 AI 再送一次')
# 12/28 AI 筆只讓模型讀手寫、數值由 App 算；問問題簡單的走 Haiku、難的走 Sonnet，切換由程式判斷。說明在 app/ask-route.md
n = rep(n, 'let e=await n(Fu(g,p),{images:u?[u.blob]:void 0,signal:o.signal,cache:!1,modelTier:`default`,tools:l||s?r.tools?[Ql(m)]:void 0:p?',
        'let __k=u?.kind,__up=e=>Iu(f.id,{text:e}),__full=()=>n(Fu(g,p),{images:u?[u.blob]:void 0,signal:o.signal,cache:!1,modelTier:`default`,tools:__k===`region`||__k===`circle`?r.tools?[Ql(m)]:void 0:p?', 'app 筆記 AI 分流 1')
n = rep(n, 'onText:({text:e})=>Iu(f.id,{text:e})});Iu(f.id,{text:e.text,cut:e.truncated}),c&&l',
        'onText:({text:e})=>__up(e)}),e=await(window.__ntAsk?window.__ntAsk.run({sample:n,full:__full,msgs:e=>{let t=Fu(g,!1);return[{role:`user`,content:e},...t.slice(1)]},base:Su,kind:__k,img:u?.blob,q:d.text,solve:i,tools:r.tools,quiz:!!window.__hnqQ?.(),calcTool:Ql(m),calc:e=>wl(e,`rad`,jl()),vars:M.get().constants.map(e=>`${e.name}=${Tl(e.value)}${e.unit||``}`).join(`、`),signal:o.signal,show:__up}):__full());Iu(f.id,{text:e.text,cut:e.truncated}),c&&l', 'app 筆記 AI 分流 2')
# 按「停止」會多送一題：停止和送出是同一顆 DOM 按鍵，點下去當場從 button 變成 submit，瀏覽器接著就把空的輸入列送出（解這一頁）→ 停止時擋掉預設動作
n = rep(n, '"aria-label":`停止`,onClick:Bu,', '"aria-label":`停止`,onClick:e=>{e.preventDefault(),Bu()},', 'app 筆記 AI 停止不重送')
# 編輯有數學式的文字方塊：框裡放看得懂的寫法（½、√、x²），存回去時沒改到的式子換回原本的（notes-ui.js 的 __lnTx）
n = rep(n, 'const txt = ta.value.replace(/\\s+$/, "");', 'const txt = (tx ? tx.back(ta.value) : ta.value).replace(/\\s+$/, "");', 'app 文字方塊數學存回')
# 輸入列只寫你要做的事，不寫模型名
n = rep(n, '`問 Claude（直接送出：解圈選的題目）`:`問 Claude（直接送出：解這一頁）`:`問 Claude`', '`問圈起來的這題`:`問這一頁`:`問老師`', 'app 筆記輸入列')
n = rep(n, 'name:`sparkle`,size:18}),`Claude`]', 'name:`sparkle`,size:18}),`老師`]', 'app 筆記對話標題')
# AI 筆的小卡：以前答案不是數字時只寫「沒有數字，按完整看回答」，要多按一下才看得到。改成沒有數字就直接放回答，那顆切換鍵也不用出現
n = rep(n, 'glow.classList.toggle("busy", busy && !t); glow.classList.toggle("full", glowFull);\n    const n = numOf(t); gNum.textContent = busy && !t ? "Claude 正在算…" : glowFull ? (n ? "答案：" + n : "") : (n || "（沒有數字，按「完整」看回答）");',
        'glow.classList.toggle("busy", busy && !t);\n    const n = numOf(t), full = glowFull || !!t && !n; glow.classList.toggle("full", full); $("ngMode").hidden = !n; $("ngMode").style.display = n ? "" : "none"; gNum.textContent = busy && !t ? "老師在看…" : full ? (n ? "答案：" + n : "") : n;', 'app AI 筆沒有數字')
# 形狀：打開先看到五個形狀，點了就收起來可以直接畫；「停住自動變形狀」「對齊」這些不常改的放下面
def shape_first(t):
    i = t.index('(0,R.jsxs)(H,{title:`畫完停住自動變形狀`'); j = t.index('(0,R.jsx)(H,{title:`形狀工具`', i); k = t.index('(0,R.jsx)(H,{title:`對齊`', j)
    assert j - i < 900 and k - j < 700
    return t[:i] + t[j:k] + t[i:j] + t[k:]
n = shape_first(n)
n = rep(n, 'i=e=>M.set(t=>({...t,shape:e}));return(0,R.jsxs)(R.Fragment', 'i=e=>M.set(t=>({...t,shape:e,panel:null}));return(0,R.jsxs)(R.Fragment', 'app 形狀點了就收')
n = rep(n, 'button[aria-label="${l}"][aria-pressed="true"]`)).find(Boolean), k = a', 'button[aria-label="${l}"][aria-pressed="true"]`)).find(x => x && !x.getClientRects().length), k = a', 'app 工具列已經看得到就不重複標')
# 手寫轉文字：結果可以直接放回紙上（notes-ui.js 的「放到筆記」）
n = rep(n, 'function newTextBox() { if (!ed) return;', 'function newTextBox(put) { if (!ed) return; put = typeof put === "string" ? put.slice(0, 3000) : "";', 'app 文字方塊帶字')
n = rep(n, 'const bh = estTxtH("文字", size, w * W) / Hh, pad', 'const bh = estTxtH(put || "文字", size, w * W) / Hh, pad', 'app 文字方塊帶字 找空位')
n = rep(n, 'h: estTxtH("文字", size, w * W) / Hh, text: "文字", size, dark: true }', 'h: estTxtH(put || "文字", size, w * W) / Hh, text: put || "文字", size, dark: true }', 'app 文字方塊帶字 內容')
n = rep(n, 'setTimeout(() => editTextBox(pid, blocksOf(ed.doc.page(pid)).length - 1, key, true), 40); }', 'if (put) return toast("已放到筆記"); setTimeout(() => editTextBox(pid, blocksOf(ed.doc.page(pid)).length - 1, key, true), 40); }', 'app 文字方塊帶字 直接放好')   # 不進編輯框：裡面有數學式時，編輯框看到的是原始碼
# 圖片很高時上下都放不下編輯列，以前就疊在工具列上 → 改放進圖片裡、工具列下面
n = rep(n, 'imgBar.style.top = (okT ?? cands[0] ?? Math.min(innerHeight - 52, Y + h + 12)) + "px"', '{ const v = rectOf(q(\'nav[aria-label="工具列"]\')), nb = v && v.r - v.l > v.b - v.t && v.t < innerHeight / 2 ? v.b : 0; imgBar.style.top = (okT ?? clamp(Math.max(Y, nb) + 14, 8, innerHeight - 60)) + "px"; }', 'app 圖片編輯列')
# 套索圈起來的選單：以前是九個沒有字的圖示，看不懂哪顆是印章、公式、錯題。每顆底下放兩三個字，多一顆「轉文字」（只轉圈起來的）
n = rep(n, '{icon:`palette`,label:`改顏色`,run:()=>r(e=>!e)},', '{icon:`palette`,label:`改顏色`,run:()=>r(e=>!e)},{icon:`totext`,label:`轉文字`,run:c(()=>window.__nqToolbox?.(`text`))},', 'app 套索 轉文字')
n = rep(n, '"aria-label":e.label,onClick:e.run,children:(0,R.jsx)(z,{name:e.icon,size:20})},e.icon))',
        '"aria-label":e.label,"data-s":{存成印章:`印章`,存成公式:`公式`,加入錯題本:`錯題`}[e.label]||e.label,onClick:e.run,children:e.icon===`totext`?(0,R.jsx)(`svg`,{viewBox:`0 0 24 24`,width:20,height:20,fill:`none`,stroke:`currentColor`,strokeWidth:1.8,strokeLinecap:`round`,"aria-hidden":!0,children:(0,R.jsx)(`path`,{d:`M5 7.5V5h14v2.5M12 5v14M9 19h6`})}):(0,R.jsx)(z,{name:e.icon,size:20})},e.icon))', 'app 套索 字')
n = rep(n, '$0=52,ev=12;function tv()', '$0=68,ev=12;function tv()', 'app 套索 高度')
n = rep(n, 's=Math.min(Math.max(i.x+i.w/2,150),window.innerWidth-150)', 's=Math.max(Math.min(i.x+i.w/2,window.innerWidth-Math.min(300,window.innerWidth/2)),Math.min(300,window.innerWidth/2))', 'app 套索 不出界')
# 放圖片：以前一律放在畫面正中間，會把下面的字和筆跡整塊蓋住 → 先找沒有東西的位置（往下，再往上），放不下就縮小一點（最多一半）再找，還是不行才照舊
n = rep(n, 'LOOK.font === "style" ? (st.font || "")', 'LOOK.font === "style" ? ""', '紙本外觀用一般字體')   # 原本筆記面板一半明體一半黑體；自己選了字體的不受影響
n = rep(n, 'const x = clamp(ctr[0] - w / 2, 0, W - w), y = clamp(ctr[1] - h / 2, 0, Hh - h);', '''let x = clamp(ctr[0] - w / 2, 0, W - w); let y = clamp(ctr[1] - h / 2, 0, Hh - h);
      if (!opt?.sr) { const B = blocksOf(G.page).map((b) => [b.x * W, b.y * Hh, (b.x + b.w) * W, (b.y + (b.h || 0)) * Hh]); for (const s of G.page.strokes || []) { let a = 1e9, t = 1e9, r = -1e9, b = -1e9; for (const q of s.points || []) { a = Math.min(a, q.x); r = Math.max(r, q.x); t = Math.min(t, q.y); b = Math.max(b, q.y); } if (r > -1e9) B.push([a, t, r, b]); }
        const bad = (Y) => B.some((b) => b[0] < x + w && b[2] > x && b[1] < Y + h + 8 && b[3] > Y - 8);
        if (bad(y)) { let ok = null; const w0 = w, h0 = h, y0 = y; for (const k of [1, 0.8, 0.65, 0.5]) { w = w0 * k; h = h0 * k; x = clamp(ctr[0] - w / 2, 0, W - w); for (let d = 0; d < Hh && ok == null; d += 12) ok = [y0 + d, y0 - d].find((Y) => Y >= 8 && Y + h <= Hh - 8 && !bad(Y)) ?? null; if (ok != null) break; } if (ok == null) { w = w0; h = h0; x = clamp(ctr[0] - w / 2, 0, W - w); } if (ok != null) { y = ok; const sy = G.toS(0, y)[1]; if (sy < 90 || sy + h * G.s > innerHeight - 90) try { ed.panBy(0, Math.max(90, (innerHeight - h * G.s) / 2) - sy); } catch (_) {} } } }''', 'app 圖片找空位')
# 選了別的 App 的手勢（gest.js）時，橡皮擦設定不要被拉回「按住筆尖」，不然一打開就失效
n = rep(n, 'if (s.eraserSwitch !== "hold" || s.weekly?.enabled || s.weekly?.summary) S.set((x) => ({ ...x, eraserSwitch: "hold",', 'let own = true; try { own = (localStorage.getItem("nt_gest") || "own") === "own"; } catch (e) {} if ((own && s.eraserSwitch !== "hold") || s.weekly?.enabled || s.weekly?.summary) S.set((x) => ({ ...x, eraserSwitch: own ? "hold" : x.eraserSwitch,', '手勢 橡皮擦')
# 檔案頁整頁淡入淡出收早一點（1/1，說明在 app/spring.py 最後）
def files_cut(h):
    for _n in ('nfIn2', 'nfOut2', 'nfSdIn', 'nfMnIn', 'nfHdIn'):
        h = page_cut(h, _n, .55)
    return h
open(os.path.join(ROOT, 'app-notes.html'), 'w', encoding='utf-8').write(split(safe(root_vars.hold(root_vars.size_media(root_vars.early_keyframes(files_cut(one_spring(n)))))), 'notes'))

# 手機正式版（tw.richard.v15，android-v15 外殼的 assets/index.html）：MIX A 原樣＋老師聲音走媒體音量
m = late_mathjax(R('mixa.html'))
j = m.find('<head>') + len('<head>')
open(os.path.join(ROOT, 'app-phone.html'), 'w', encoding='utf-8').write(root_vars.hold(root_vars.size_media(root_vars.early_keyframes(root_vars.body_has(root_vars.apply(one_spring(add_tutor(m[:j] + MEDIA + m[j:], 'phone')), root_vars.LEARN))))))

# 外框
sh = lookpal(vg['icons'](R('v5/shell.html')))
sh = rep(sh, '--top:clamp(6px,1.2vmin,12px);', '--top:calc(10px + env(safe-area-inset-top,0px));', 'app 滿版 頂列讓開缺口')
sh = rep(sh, '--side:clamp(10px,1.8vmin,24px)', '--side:calc(14px + max(env(safe-area-inset-left,0px),env(safe-area-inset-right,0px)))', 'app 滿版 兩側讓開缺口')
sh = rep(sh, '<title>Note Things（新版介面測試）</title>', '<title>Note Things</title>', 'app 標題')
sh = rep(sh, "F.T.src='v5-learn.html';", "F.T.src='app-learn.html';", 'app 學習頁')
sh = rep(sh, "F.N.src='v5-notes.html';", "F.N.src='app-notes.html';", 'app 筆記頁')
# MIX A 右上角有自己的開關（深度、點數、無語音），外框的右上工具列整條拿掉，免得疊在一起
APPCSS = ('#more,#menu{display:none!important}'
          '#vmenu{position:fixed;top:calc(var(--top) + 56px);left:var(--side);min-width:230px;background:var(--s1);border:1px solid var(--hair);border-radius:16px;padding:6px;'
          'box-shadow:0 1px 0 var(--hi) inset,0 20px 50px rgba(0,0,0,.5);z-index:60;opacity:0;transform:translateY(-6px) scale(.97);transform-origin:top left;pointer-events:none;transition:opacity .22s var(--ez),transform .22s var(--ez)}'
          '#vmenu.open{opacity:1;transform:none;pointer-events:auto}'
          '#vmenu button{display:block;width:100%;text-align:left;padding:10px 12px;border-radius:10px;font-size:14px;letter-spacing:.01em}'
          '#vmenu button:hover{background:var(--s2)}#vmenu small{display:block;color:var(--mut);font-size:12px;margin-top:2px}'
          '#vmenu .hd{padding:8px 12px 4px;font-size:12px;color:var(--mut);letter-spacing:.06em}'
          '#bSplit.on{color:var(--ink);background:var(--s2)}#bSplit.on svg{color:var(--g2)}\n</style>')
sh = rep(sh, '@media(prefers-reduced-motion:reduce){*{transition:none!important}}\n</style>',
         '@media(prefers-reduced-motion:reduce){*{transition:none!important}}\n' + APPCSS, 'app 樣式')
sh = rep(sh, '<button data-m="Q">出題</button></div></div>',
         '<button data-m="Q">出題</button></div><div class="div"></div>'
         '<button class="ic" id="bSplit" aria-label="並排筆記">' + vg['icons']('@@split@@') + '</button>'
         '<button class="ic" id="bVer" aria-label="版本">' + vg['icons']('@@more@@') + '</button></div>'
         '<div id="vmenu"><div class="hd">正式版（MIX A）</div>'
         '<button id="bAudio">老師聲音：<span id="audN"></span><small id="audS"></small></button></div>', 'app 左上按鈕')
APPJS = '''
/* 正式版：左上「並排」「版本」 */
$('bSplit').onclick=e=>{e.stopPropagation();set('L',!split);};
setInterval(()=>$('bSplit').classList.toggle('on',split),500);
$('bVer').onclick=e=>{e.stopPropagation();$('vmenu').classList.toggle('open');};
addEventListener('click',()=>$('vmenu').classList.remove('open'));
addEventListener('pointerdown',e=>{if(!(e.target.closest&&e.target.closest('#vmenu,#bVer')))$('vmenu').classList.remove('open');},true);
/* 效能（12/20 夜）：寫筆記時學習頁只是藏起來（visibility），裡面的常駐動畫照跑、照重畫，閒置 CPU 多三分之一。藏起來時告訴學習頁暫停動畫（不影響上課中） */
/* 1/1 Richard 平板切換掉格：以前用 class 讓整頁一千多個元件「暫停動畫」，每次進出學習頁都要把整頁樣式重算一遍，剛好卡在切換列滑到一半。
   現在直接叫正在跑的那幾個動畫停、動，樣式完全不用重算。要看學習頁時馬上動；離開等看不見才停 */
function hush(){try{const see=mode==='L'||split,w=win('T'),h=w.document.documentElement,off=!see&&getComputedStyle($('fT')).visibility==='hidden';if(h.classList.contains('u2off')!==off)h.classList.toggle('u2off',off);
  const pz=off&&!w.document.body.classList.contains('live'),L=hush.L||(hush.L=new Set());if(pz){const n=performance.now();if(!hush.t||n-hush.t>1500){hush.t=n;for(const a of w.document.getAnimations())if(w.CSSAnimation&&a instanceof w.CSSAnimation&&a.playState==='running'){a.pause();L.add(a);}}}else if(L.size||hush.t){hush.t=0;for(const a of L)if(a.playState==='paused')a.play();L.clear();}}catch(e){}}
setInterval(()=>{hush();
  try{const s=getComputedStyle($('fN'));win('N').__ntAway(mode==='L'&&!split&&(s.visibility==='hidden'||+s.opacity<.05));}catch(e){}},400);   /* 反過來也一樣：看不到筆記時，筆記頁的檢查放慢 */
['T','N'].forEach(k=>{try{F[k].addEventListener('load',()=>{try{win(k).addEventListener('pointerdown',()=>$('vmenu').classList.remove('open'),true);}catch(e){}});}catch(e){}});
const audOn=()=>{try{return localStorage.getItem('nt_media_audio')!=='0';}catch(e){return true;}};
const audDraw=()=>{$('audN').textContent=audOn()?'媒體音量':'通話音量';$('audS').textContent=audOn()?'像看影片一樣用一般音量；外放被自己聲音打斷時改通話音量':'系統回音消除最穩；音量鍵調通話音量';};audDraw();
$('bAudio').onclick=e=>{e.stopPropagation();try{localStorage.setItem('nt_media_audio',audOn()?'0':'1');}catch(x){}audDraw();
  $('vmenu').classList.remove('open');
  /* 12/21：切換聲音要重載學習頁，原本直接 reload → 整片閃成外框灰底再跳回來。改成先淡出、重載、學習頁排好後再淡入 */
  const f=F.T;let fo=null;try{fo=f.animate([{opacity:1},{opacity:0}],{duration:200,easing:'ease-in',fill:'forwards'});}catch(x){}
  setTimeout(()=>{f.addEventListener('load',()=>setTimeout(()=>{try{fo&&fo.cancel();f.animate([{opacity:0},{opacity:1}],{duration:320,easing:'ease-out'});}catch(x){}},450),{once:true});
    try{f.contentWindow.location.reload();}catch(x){try{fo&&fo.cancel();}catch(y){}}},210);};
'''
sh = rep(sh, "F.T.src='app-learn.html';", APPJS + "F.T.src='app-learn.html';", 'app 程式')
# 介面 2（12/20 Richard：0.3 秒看懂、不識字也能用、少說明字、所有互動有動畫）：學習／筆記／出題加圖示、點擊光圈、「⋯」選單拿掉說明小字、加新版介面開關
SEGI = {'L': '<path d="M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6L4.5 11l5.6-1.9z"/>',
        'N': vg['ICON']['pen'],
        'Q': '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/>'}
for k, nm in (('L', '學習'), ('N', '筆記'), ('Q', '出題')):
    sh = rep(sh, '<button data-m="%s">%s</button>' % (k, nm),
             '<button data-m="%s"><svg class="sgi" viewBox="0 0 24 24" aria-hidden="true">%s</svg>%s</button>' % (k, SEGI[k], nm), 'app 分頁圖示 ' + k)
# 選取框也能移到「檔案」鍵（12/20 Richard）：位置與寬度一律量按鈕本身（不寫死 62／80），檔案頁開著就停在檔案鍵上
sh = rep(sh, "function set(m,sp){", "function set(m,sp,keep){", 'app set keep')
sh = rep(sh, "if((m==='N'||m==='Q')&&w){try{if(w.__ntFiles&&w.__ntFiles.hide)w.__ntFiles.hide();}catch(e){}",
         "if((m==='N'||m==='Q')&&w){if(!keep)try{if(w.__ntFiles&&w.__ntFiles.hide)w.__ntFiles.hide(prev==='L'&&!sp0);}catch(e){}", 'app 換模式不關檔案頁')
sh = rep(sh, "  const i={L:0,N:1,Q:2}[m];$('segi').style.transform='translateX('+(i*62)+'px)';\n  document.querySelectorAll('#seg button').forEach((b,k)=>b.classList.toggle('on',k===i));\n", "", 'app 分頁選取框')
sh = rep(sh, "  $('bFolder').classList.remove('on');\n  try{localStorage.setItem('v5_mode',m);}", "  if(!keep)$('bFolder').classList.remove('on');segPos();\n  try{localStorage.setItem('v5_mode',m);}", 'app 選取框跟模式')
sh = rep(sh, "if(m!==mode)set(m);}}catch(e){}fuse();},600);", "if(m!==mode)set(m,undefined,1);}segPos();}catch(e){}fuse();},600);", 'app 檔案頁時換模式')
sh = rep(sh, "$('bFolder').classList.add('on');}}}catch(e){}};", "$('bFolder').classList.add('on');}}}catch(e){}segPos();};", 'app 檔案鍵選取框')
UI2CSS = ('@media(min-width:560px){html:not(.noui2) #seg button{width:80px;display:inline-flex;align-items:center;justify-content:center;gap:6px}}'
          '#seg i{transition:transform var(--T) var(--ez),width var(--T) var(--ez)!important}html.lqS #nav #seg #segi{transition:none!important}'
          # ↑ 電腦的玻璃自己算滑動（app/lens.js）。以前這裡的 width 過渡還在跑，寬度還是舊的 80、縮放已照新的 38 算 → 從學習按檔案時先往筆記鼓出去再折回
          '#bFolder{position:relative;z-index:2}#bFolder.on{background:transparent!important;box-shadow:none!important}'
          '#seg .sgi{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none;transition:transform .35s cubic-bezier(.34,1.56,.64,1)}'
          '#seg button.on .sgi{transform:scale(1.15)}@media(max-width:559px){#seg .sgi{display:none}}html.noui2 #seg .sgi{display:none}'
          '#vmenu small{display:none}#vmenu button{transition:background .2s,transform .2s}#vmenu.open button{animation:u2In .3s cubic-bezier(.2,.8,.2,1) both}'
          '#vmenu.open button:nth-of-type(2){animation-delay:.04s}#vmenu.open button:nth-of-type(3){animation-delay:.08s}'
          '@keyframes u2In{from{opacity:0;transform:translateX(-8px)}to{opacity:1;transform:none}}html.noui2 #vmenu.open button{animation:none}\n</style>')
sh = rep(sh, '#bSplit.on svg{color:var(--g2)}\n</style>', '#bSplit.on svg{color:var(--g2)}' + UI2CSS, 'app 介面 2 樣式')
# 12/28 19:58 Richard：「不要手動調整上一版跟下一版，以後都不要有這個選項了」→ 畫面上不可以再放切換新舊介面的入口（⋯、設定都算）。
# 起因：他的瀏覽器存了 nt_line=0，怎麼重新整理都是舊畫面。現在不再讀 nt_line、nt_ui2，存過「關」的裝置自動回到最新介面；
# 測試要看原本介面用 nt_dev_line=0、nt_dev_ui2=0（畫面上沒有任何地方會寫入這兩格）。
UI2JS = """
function segPos(){const g=$('segi');if(!g)return;const fo=$('bFolder').classList.contains('on'),k={L:0,N:1,Q:1}[mode],bs=document.querySelectorAll('#seg button');
  if(fo){const a=$('seg').getBoundingClientRect(),f=$('bFolder').getBoundingClientRect();g.style.width=f.width+'px';g.style.transform='translateX('+Math.round(f.left-a.left)+'px)';}
  else if(bs[k]){g.style.width=bs[k].offsetWidth+'px';g.style.transform='translateX('+bs[k].offsetLeft+'px)';}
  bs.forEach((b,i)=>b.classList.toggle('on',!fo&&i===k));
  /* 黑板、紙本：記號在新的位置原地淡進來，不是整塊滑過去 */
  const F=window.__ntFeel,t=g.style.transform,moved=segPos.t&&segPos.t!==t,own=F&&/^(chalk|paper)$/.test(F.kind());segPos.t=t;
  if(own)g.style.setProperty('transition','none','important');else g.style.removeProperty('transition');if(own&&moved)F.mark(g);}
addEventListener('resize',()=>segPos());
const ui2On=()=>{try{return localStorage.getItem('nt_dev_ui2')!=='0';}catch(e){return true;}};
document.documentElement.classList.toggle('noui2',!ui2On());
"""
sh = rep(sh, "F.T.src='app-learn.html';", UI2JS + "F.T.src='app-learn.html';", 'app 介面 2 程式')
# 風格（12/20 Richard 第二次）：所有風格只在筆記頁的設定（外觀）調，學習模式跟著同步；學習頁不再有自己的主題鍵。
# 外框 applyLook 算出整個 App 的配色 P 後交給學習頁 __ntLook（深淺色＋自訂風格的底色、光暈、強調色）。
sh = rep(sh, "['T','N'].forEach(k=>{try{const w=win(k);w&&w.__v5Pal&&w.__v5Pal(P);}catch(e){}});",
         "['T','N'].forEach(k=>{try{const w=win(k);w&&w.__v5Pal&&w.__v5Pal(P);}catch(e){}});try{const w=win('T');w&&w.__ntLook&&w.__ntLook(P);}catch(e){}", 'app 學習跟筆記風格')
# 並排（12/20 Richard）：拿掉「結束並排」鈕；分隔軸拖到最左／最右就吸附收起那一側（結束並排）。
# 拖過門檻時那一側先變淡、分隔軸亮起，放手才收；沒過門檻照舊只調寬度。學習那邊的比例 x：x<12 收學習（只留筆記），x>88 收筆記（只留學習）。
sh = rep(sh, "d.addEventListener('pointermove',e=>{if(!on)return;let x=e.clientX/innerWidth*100;if(B.classList.contains('left'))x=100-x;spv=SP(Math.round(x*10)/10);geo();});",
         "d.addEventListener('pointermove',e=>{if(!on)return;let x=e.clientX/innerWidth*100;if(B.classList.contains('left'))x=100-x;window.__spRaw=x;B.classList.toggle('snapT',x<12);B.classList.toggle('snapN',x>88);spv=SP(Math.round(x*10)/10);geo();});", 'app 並排吸附 move')
sh = rep(sh, "const up=()=>{if(!on)return;on=false;B.classList.remove('drag');",
         "const up=()=>{if(!on)return;on=false;B.classList.remove('drag');const sT=B.classList.contains('snapT'),sN=B.classList.contains('snapN');B.classList.remove('snapT','snapN');window.__spRaw=null;"
         "if(sT||sN){spv=SP(+localStorage.getItem('v5_split')||50);set(sT?nMode():'L',false);return;}", 'app 並排吸附 up')
SNAPCSS = ('#sx{display:none!important}'
           'body.S .fr{transition:opacity .25s ease,filter .25s ease,transform var(--T) var(--ez),visibility 0s}'
           'body.snapT #fT,body.snapN #fN{opacity:.28!important;filter:saturate(.4)}'
           '#sdiv i{transition:background .2s,height .25s cubic-bezier(.34,1.56,.64,1),width .2s}'
           'body.snapT #sdiv i,body.snapN #sdiv i{background:var(--g1)!important;height:96px!important;width:6px!important}\n</style>')
sh = rep(sh, '#bSplit.on svg{color:var(--g2)}' + UI2CSS, '#bSplit.on svg{color:var(--g2)}' + UI2CSS.replace('\n</style>', '') + SNAPCSS, 'app 並排吸附樣式')
# 並排進出動畫（12/20 22:50 Richard：「並排模式一點進去其實沒有什麼動畫，就直接跳成並排了」）。
# 根因：並排是直接改兩個 iframe 的 width／left（不能做 transition：每一格都會讓學習頁和筆記頁整頁重排，平板會卡），所以只能瞬間跳。
# 做法：換並排狀態時用 View Transition：瀏覽器先拍下前後兩張畫面，用合成層把學習頁從整頁「收」到半邊、筆記從旁邊滑進來（離開時反過來），
# 動畫期間兩個頁面都不用重排。不支援的瀏覽器或開了「減少動態」就照舊直接切換。
sh = rep(sh, "function set(m,sp,keep){close();const prev=mode;mode=m;if(sp!==undefined)split=sp;",
         "const lnNow=()=>{for(const f of document.querySelectorAll('iframe'))try{if(!split&&f===F[mode==='L'?'N':'T'])continue;f.offsetWidth;const w=f.contentWindow;if(w.__ntLine)w.__ntLine.now();if(w.__ntTell)w.__ntTell.place();}catch(e){}};"
         # 動到一半又按一次：以前底下直接換掉（畫面跳一下）→ 按回原樣就把同一段動畫倒著放，再按一次又往前放；去別的地方就先收掉再換
         "function set(m,sp,keep){const V=set.vt;if(V&&V.t&&!V.in&&sp!==undefined){const back=m===V.m&&!!sp===V.sp,fwd=m===V.to&&!!sp!==V.sp;if(back!==!!V.rv&&(back||fwd)){V.rv=back?[m,sp,keep]:null;for(const a of document.getAnimations())if((a.effect.pseudoElement||'').startsWith('::view-transition'))a.reverse();return;}if(back||fwd)return;V.rv=null;V.go=[m,sp,keep];V.t.skipTransition();return;}"
         "if(!set.vt&&sp!==undefined&&!!sp!==split&&document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches){"
         "const v=set.vt={m:mode,sp:!!split,to:m},H=document.documentElement;H.classList.add('vtS',sp?'vtIn':'vtOut');let t;try{t=document.startViewTransition(()=>{v.in=1;try{set(m,sp,keep);lnNow();}finally{v.in=0;}});}catch(e){set.vt=0;H.classList.remove('vtS','vtIn','vtOut');return set(m,sp,keep);}"
         "v.t=t;t.ready.catch(()=>{});t.finished.finally(()=>{const q=v.rv;if(q)set.vt=1,set(...q),lnNow();set.vt=0;requestAnimationFrame(()=>set.vt||H.classList.remove('vtS'));H.classList.remove('vtIn','vtOut');if(v.go)set(...v.go);});return;}"
         "close();const prev=mode;mode=m;if(sp!==undefined)split=sp;if(m!=='L'||split)try{win('N').__ntAway(false);}catch(e){}", 'app 並排動畫')
VTCSS = ('::view-transition{pointer-events:none}#fT{view-transition-name:ntL}#fN{view-transition-name:ntN}#sdiv{view-transition-name:ntDiv}#nav{view-transition-name:ntNav}'
         '::view-transition-group(ntNav){animation-duration:.52s;animation-timing-function:cubic-bezier(.2,.85,.2,1)}'
         'body.L:not(.S) #fN,body:is(.N,.Q):not(.S) #fT{view-transition-name:none}body:not(.S) #sdiv{view-transition-name:none}'
         'html.vtS .fr{transition:none!important}'
         '::view-transition-group(ntL),::view-transition-group(ntN),::view-transition-group(ntDiv){animation-duration:.52s;animation-timing-function:cubic-bezier(.2,.85,.2,1)}'
         '::view-transition-image-pair(ntL),::view-transition-image-pair(ntN){overflow:clip;border-radius:inherit}'
         '::view-transition-old(ntL),::view-transition-new(ntL),::view-transition-old(ntN),::view-transition-new(ntN){height:100%;width:auto;object-fit:none;animation-duration:.52s}'
         '::view-transition-old(ntL),::view-transition-new(ntL){object-position:left center;left:0;right:auto}'
         '::view-transition-old(ntL){animation:none;opacity:1;mix-blend-mode:normal}::view-transition-new(ntL){mix-blend-mode:normal;animation:vtFade .3s ease-out reverse both}::view-transition-old(ntN){mix-blend-mode:normal;animation:vtFade .12s linear .36s both}::view-transition-new(ntN){mix-blend-mode:normal;animation:vtFade .24s linear reverse both}'
         '@keyframes vtFade{to{opacity:0}}'
         '::view-transition-old(ntN),::view-transition-new(ntN){object-position:left center;left:0;right:auto}'
         '::view-transition-new(ntN):only-child{animation:vtNin .52s cubic-bezier(.2,.85,.2,1) both}'
         '::view-transition-old(ntN):only-child{animation:vtNout .42s cubic-bezier(.4,0,.2,1) both}'
         '::view-transition-new(ntL):only-child{animation:vtLin .52s cubic-bezier(.2,.85,.2,1) both}'
         '::view-transition-old(ntL):only-child{animation:vtLout .42s cubic-bezier(.4,0,.2,1) both}'
         '::view-transition-new(ntDiv):only-child{animation:vtDiv .5s cubic-bezier(.2,.85,.2,1) both}::view-transition-old(ntDiv):only-child{animation:vtDiv .3s ease reverse both}'
         '@keyframes vtNin{from{transform:translateX(42%);opacity:0}60%{opacity:1}to{transform:none;opacity:1}}'
         '@keyframes vtNout{to{transform:translateX(42%);opacity:0}}'
         '@keyframes vtLin{from{transform:translateX(-42%);opacity:0}60%{opacity:1}to{transform:none;opacity:1}}'
         '@keyframes vtLout{to{transform:translateX(-42%);opacity:0}}'
         '@keyframes vtDiv{from{opacity:0;transform:scaleY(.3)}to{opacity:1;transform:none}}'
         '\n</style>')
sh = rep(sh, SNAPCSS.replace('\n</style>', '') + '\n</style>', SNAPCSS.replace('\n</style>', '') + VTCSS, 'app 並排動畫樣式')
# 直向平板並排（12/20 夜）：800 寬左右各 400 太擠，筆記紙只剩中間一小塊 → 直向改上下並排（右撇子學習在上、筆記在下；左撇子相反），
# 分隔軸變橫的、上下拖；進出動畫改從下面滑上來。橫向照舊左右。
PORTCSS = ('@media (orientation:portrait){'
           'body.S #fT{left:0!important;width:100%!important;top:0;height:var(--a)}'
           'body.S #fN{left:0!important;width:100%!important;top:var(--a);height:var(--b)}'
           'body.S.left #fN{top:0}body.S.left #fT{top:var(--b)}'
           '#sdiv{left:0!important;right:0;width:auto!important;top:var(--a);bottom:auto!important;height:28px;margin:-14px 0 0!important;cursor:row-resize}'
           'body.S.left #sdiv{top:var(--b)}'
           '#sdiv i{width:56px!important;height:6px!important}body.snapT #sdiv i,body.snapN #sdiv i{width:96px!important;height:6px!important}'
           '::view-transition-old(ntL),::view-transition-new(ntL),::view-transition-old(ntN),::view-transition-new(ntN){width:100%;height:auto;object-position:center top}'
           '@keyframes vtNin{from{transform:translateY(42%);opacity:0}60%{opacity:1}to{transform:none;opacity:1}}'
           '@keyframes vtNout{to{transform:translateY(42%);opacity:0}}'
           '@keyframes vtLin{from{transform:translateY(-42%);opacity:0}60%{opacity:1}to{transform:none;opacity:1}}'
           '@keyframes vtLout{to{transform:translateY(-42%);opacity:0}}'
           '@keyframes vtDiv{from{opacity:0;transform:scaleX(.3)}to{opacity:1;transform:none}}'
           '}\n</style>')
sh = rep(sh, VTCSS, VTCSS.replace('\n</style>', '') + PORTCSS, 'app 直向上下並排樣式')
sh = rep(sh, "d.addEventListener('pointermove',e=>{if(!on)return;let x=e.clientX/innerWidth*100;",
         "d.addEventListener('pointermove',e=>{if(!on)return;let x=(matchMedia('(orientation:portrait)').matches?e.clientY/innerHeight:e.clientX/innerWidth)*100;", 'app 直向上下拖')
sh = rep(sh, "function geo(){const W=innerWidth*(split?", "function geo(){const W=innerWidth*(split&&!matchMedia('(orientation:portrait)').matches?", 'app 直向並排寬度')
# 淺色預設風格（12/20 Richard：筆記頁桌面調暗後，工具列、面板、檔案頁還是太亮）：不要純白，改淡灰＋半透明（不是黑）
sh = rep(sh, "function applyLook(){const L=look();P=palOf(L);",
         "function applyLook(){const L=look();P=palOf(L);if(window.__ntGold)P=__ntGold.pal(P);else if(!P.dark&&['system','light','dark'].includes(P.id)){P.s1='rgba(234,233,229,.86)';P.s2='rgba(214,213,209,.9)';P.bg='#d5d4d0';P.hair='rgba(0,0,0,.07)';}", 'app 淺色不要純白')
# 筆記、出題合併（12/20 Richard：不要再分筆記跟出題，全部在筆記裡解決；出題變成檔案頁左側的「出題」主資料夾，AI 出的題目也放那裡）。
# 分頁只留「學習」「筆記」；按「筆記」回到目前打開的那本（筆記或出題庫都可以，不再強制切回筆記庫），選取框在出題庫時也停在「筆記」。
import re as _re
_n = len(_re.findall(r'<button data-m="Q">.*?出題</button>', sh))
if _n != 1:
    sys.exit('app/build.py: 找不到出題分頁（%d）' % _n)
sh = _re.sub(r'<button data-m="Q">.*?出題</button>', '', sh)
MERGEJS = "document.querySelectorAll('#seg button').forEach(b=>{if(b.dataset.m==='N')b.onclick=()=>set(nMode());});\n"
# 外觀選單的「跟隨系統／明亮／深色」縮圖也畫成白金、黑金（關掉一條線介面時照舊）
sh = rep(sh, "function drawSet(){", "function drawSet(){if(window.__ntGold)Object.assign(PAL,__ntGold.pics);", 'app 外觀縮圖')
# 12/31 Richard：「這裡的按鈕按下去很卡」。根因：按下去要等整個 App（連藏著的那一頁）換完色，按鍵才亮。
# 改成按鍵先亮、下一格才換看得到的頁；藏著的頁等空檔再換，換頁時還沒換就先補。縮圖只在內容變了才重畫（整塊重畫會把按到一半的鍵換掉）
sh = rep(sh, "['T','N'].forEach(k=>{try{const w=win(k);w&&w.__v5Pal&&w.__v5Pal(P);}catch(e){}});try{const w=win('T');w&&w.__ntLook&&w.__ntLook(P);}catch(e){}\n  drawSet();}",
         "lookTo.w={T:1,N:1};lookTo();clearTimeout(lookTo.t);lookTo.t=setTimeout(()=>window.requestIdleCallback?requestIdleCallback(()=>lookTo(1),{timeout:1500}):lookTo(1),900);\n  drawSet();}\n"
         "function lookTo(all){const g=lookTo.w||{};for(const k of ['N','T']){if(!g[k]||!all&&!split&&(k==='T'?mode==='N'||mode==='Q':mode==='L'))continue;g[k]=0;try{const w=win(k);w&&w.__v5Pal&&w.__v5Pal(P);}catch(e){}if(k==='T')try{const w=win('T');w&&w.__ntLook&&w.__ntLook(P);}catch(e){}}}\n"
         "let lookN=0;const lookAft=f=>{const n=++lookN;requestAnimationFrame(()=>setTimeout(()=>{if(n===lookN)f();}));};", 'app 換外觀先換看得到的')
sh = rep(sh, "mode=m;if(sp!==undefined)split=sp;", "mode=m;if(sp!==undefined)split=sp;lookTo();", 'app 換頁補外觀')
sh = rep(sh, "$('stys').innerHTML=STY.map(", "const sH=STY.map(", 'app 縮圖不重畫')
if sh.count("<button class=\"sty'+(cur===id?' on':'')+'\"") != 2:
    sys.exit('app/build.py: 找不到外觀縮圖')
sh = sh.replace("<button class=\"sty'+(cur===id?' on':'')+'\"", "<button class=\"sty\"")
sh = rep(sh, "'</button>';}).join('');\n  const c=Object", "'</button>';}).join('');if(drawSet.h!==sH){drawSet.h=sH;$('stys').innerHTML=sH;}for(const b of $('stys').children)b.classList.toggle('on',b.dataset.s===cur);\n  const c=Object", 'app 縮圖選取')
sh = rep(sh, "if(b)setLook({style:b.dataset.s,auto:'off'});", "if(b){for(const x of $('stys').children)x.classList.toggle('on',x===b);$('set').classList.remove('dn');lookAft(()=>setLook({style:b.dataset.s,auto:'off'}));}", 'app 外觀先亮')
sh = rep(sh, "$('dnT').onclick=()=>{const L=look();setLook(L.auto==='daynight'?{auto:'off'}:{auto:'daynight',day:L.day||'paper',night:L.night||'midnight'});};", "$('dnT').onclick=()=>{const L=look(),on=!$('set').classList.contains('dn');$('set').classList.toggle('dn',on);lookAft(()=>setLook(on?{auto:'daynight',day:L.day||'paper',night:L.night||'midnight'}:{auto:'off'}));};", 'app 日夜先亮')
# 「跟隨系統」縮圖：兩塊各畫一條斜線，接不起來像斷掉 → 整張只有一條
sh = rep(sh, '<i style="background:linear-gradient(135deg,#fff 50%,#232326 50%)"></i>', '<i style="background:none;box-shadow:none"></i>', 'app 跟隨系統縮圖')
sh = rep(sh, 'linear-gradient(135deg,#0d0d0d 50%,#c9a96a 50%)', "'+(window.__ntGold?'#c9a04c':'linear-gradient(135deg,#0d0d0d 50%,#c9a96a 50%)')+'", 'app 外觀縮圖金點')
# 並排進出（12/22 夜）：以前每頁收到 3～5 次 resize（外框假的、模式切換假的、瀏覽器真的），每次都整頁重排 → 大小真的變了就只等瀏覽器那一次
sh = rep(sh, "tell();try{F.T.contentWindow.dispatchEvent(new Event('resize'));F.N.contentWindow.dispatchEvent(new Event('resize'));}catch(e){}",
         "const nz=['T','N'].map(k=>F[k].offsetWidth+'x'+F[k].offsetHeight),ch=nz.map((z,i)=>z!==set.z?.[i]);set.z=nz;"
         "['T','N'].forEach((k,i)=>{try{win(k).__ntRz=ch[i];}catch(e){}});tell();['T','N'].forEach((k,i)=>{try{if(!ch[i])win(k).dispatchEvent(new Event('resize'));win(k).__ntRz=false;}catch(e){}});", 'app 換模式只重排一次')
sh = sh.replace('<head>', '<head>' + FIRST0 + GOLD('shell'), 1)
# 左上工具列的樣子一開始就寫在外框裡（放 head 最後面，金色樣式再排到它後面）；關掉「一條線介面」時拿掉，和學習頁 line-ui.js 的 LOFF 同一個條件
if sh.count('</head>') != 1:
    sys.exit('app/build.py: 外框 </head> 不是一個')
sh = sh.replace('</head>', '<style id="ntBar">\n' + R('app/shell-bar.css') + """</style><script>(()=>{let off=false;try{off=localStorage.getItem('nt_dev_line')==='0'||localStorage.getItem('nt_dev_ui2')==='0';}catch(e){}
if(off)document.getElementById('ntBar').remove();else if(window.__ntGold)__ntGold.add(document,'');})();</script></head>""", 1)
sh = rep(sh, "F.T.src='app-learn.html';", MERGEJS + "F.T.src='app-learn.html';", 'app 筆記分頁不切庫')
sh = sh.replace('</body>', '<script>\n' + R('app/tap.js') + '\n' + R('app/back.js') + '\n</script>\n</body>', 1) if sh.count('</body>') == 1 else sys.exit('app/build.py: 外框 </body> 不是一個')
# 開啟速度（12/22 夜）：學習頁和筆記頁同一條執行緒，以前一開 App 兩頁一起載，互相搶 → 看得到的那頁慢一倍。說明見 app/lazy-frames.js
LAZY = R('app/first.js') + '\n' + R('app/lazy-frames.js')
if '</script' in LAZY:
    sys.exit('app/build.py: lazy-frames.js 不可含 </script')
sh = rep(sh, "F.T.src='app-learn.html';F.N.src='app-notes.html';", LAZY, 'app 先載看得到的那頁')
sh = rep(sh, "const win=k=>{", """const lazy={asked:{},q:{T:[],N:[]},cb:{T:[],N:[]},last:0,calm:0,SRC:{T:'app-learn.html',N:'app-notes.html'},
  touch(){lazy.last=performance.now();lazy.calm=0;},need:()=>mode==='L'?'T':'N',
  load(k){if(lazy.asked[k])return;lazy.asked[k]=1;F[k].src=lazy.SRC[k];try{F[k].contentWindow.addEventListener('pointerdown',lazy.touch,true);}catch(e){}},
  see(){if(split){lazy.load('T');lazy.load('N');}else lazy.load(lazy.need());},
  post(k,s){let t=null;try{t=win(k);if(t&&t.__ntMsg&&!lazy.q[k].length){t.__ntMsg(s);return;}}catch(e){return;}lazy.q[k].push(s);if(lazy.q[k].length>60)lazy.q[k].shift();lazy.load(k);},
  after(k,f){lazy.cb[k].push(f);lazy.load(k);if(ready[k])lazy.ready(k);},
  ready(k){let w=null;try{w=win(k);if(!w.__ntMsg)return;}catch(e){return;}if(k==='N'&&!w.__ntFiles)return;ready[k]=true;
    const q=lazy.q[k].splice(0),c=lazy.cb[k].splice(0);q.forEach(s=>{try{w.__ntMsg(s);}catch(e){}});c.forEach(f=>{try{f();}catch(e){}});}};
const win=k=>{""", 'app 兩頁載入管理')
sh = rep(sh, "post:s=>{const t=win(other(w));setTimeout(()=>{try{t&&t.__ntMsg&&t.__ntMsg(s);}catch(e){}},0);},",
         "post:s=>{const k=other(w);setTimeout(()=>lazy.post(k,s),0);},", 'app 訊息排隊')
sh = rep(sh, "ready:k=>{ready[k==='tutor'?'T':'N']=true;if(ready.T&&ready.N||k==='tutor')reveal();},",
         "ready:k=>{const f=k==='tutor'?'T':'N';ready[f]=true;lazy.ready(f);if(lazy.need()===f||ready.T&&ready.N)reveal();},", 'app 哪頁好了就顯示')
sh = rep(sh, "  if(!keep)$('bFolder').classList.remove('on');segPos();\n", "  lazy.see();hush();if(!ready.N&&prev==='L'&&m!=='L'&&lazy.up)lazy.after('N',()=>{if(mode!=='L'){const w=win('N');w.__ntNoLanding=true;w.__ntFiles.hide(1);}});segPos.p=0;if(!keep){lazy.want=0;$('bFolder').classList.remove('on');}else if(lazy.want&&ready.N&&w.__ntFiles.shown()){lazy.want=0;$('bFolder').classList.add('on');}segPos();\n", 'app 換模式時載入')
# 先亮再換（12/22 量：慢 4 倍時按「檔案」要 0.38～0.52 秒畫面才有第一個反應，因為換頁、畫檔案清單、量版面全擠在同一下點擊裡）。
# 改成按下去那一格先把滑塊移過去，下一格才換頁；檔案頁先畫好再換過去，少量一次版面。連按時只做最後一次
sh = rep(sh, "set.z=nz;['T','N']", "set.z=nz;if(ch[0])try{win('T').__v15.fit(split);}catch(e){}['T','N']", 'app 換寬度先換版面')
sh = rep(sh, "function segPos(){const g=$('segi');if(!g)return;const fo=$('bFolder').classList.contains('on'),k={L:0,N:1,Q:1}[mode],bs=",
         "/* 按下去到真的換頁中間（並排要先拍快照）別人又叫 segPos()，照舊模式算會把玻璃拉去別顆再折回 → 換完頁之前都照剛剛按的那顆（segPos.p，set() 換好才清掉） */\nfunction segPos(to,f1){const g=$('segi');if(!g)return;const T1=performance.now();if(typeof to==='number')segPos.p={to,f1,t:T1};else if(segPos.p&&T1-segPos.p.t<1500){to=segPos.p.to;f1=segPos.p.f1;}const go=typeof to==='number',fo=go?!!f1:!!lazy.want||$('bFolder').classList.contains('on'),k=go?to:{L:0,N:1,Q:1}[mode],bs=", 'app 滑塊先移')
sh = rep(sh, '<div id="dn"><button id="dnT">', '<button id="pgT"><i></i>筆記紙跟著外觀</button><div id="dn"><button id="dnT">', 'app 紙跟外觀開關')
sh = rep(sh, '#dn{display:flex;', '#pgT{margin-top:16px;padding-top:12px;border-top:1px solid var(--hair);width:100%}#pgT[hidden]{display:none!important}#pgT:not([hidden])+#dn{margin-top:0;padding-top:0;border-top:0}#dn{display:flex;', 'app 紙跟外觀開關位置')
for _a in ('#dnT{display:flex;align-items', '#dnT i{width', '#dnT i::after{content'):
    sh = rep(sh, _a, _a.replace('{', ',' + _a.split('{')[0].replace('dnT', 'pgT') + '{', 1), 'app 紙跟外觀開關樣子')
sh = rep(sh, '#set.dn #dnT i{background:var(--g2)}#set.dn #dnT i::after{', '#set.dn #dnT i,#set.pg #pgT i{background:var(--g2)}#set.dn #dnT i::after,#set.pg #pgT i::after{', 'app 紙跟外觀開關打開')
sh = rep(sh, "document.querySelectorAll('#seg button').forEach(b=>{if(b.dataset.m==='N')b.onclick=()=>set(nMode());});",
         """let aftN=0;const aft=f=>{const n=++aftN;requestAnimationFrame(()=>setTimeout(()=>{if(n===aftN)f();}));};
document.querySelectorAll('#seg button').forEach((b,i)=>b.onclick=()=>{segPos(i);aft(()=>set(b.dataset.m==='N'?nMode():b.dataset.m,false));});   /* 並排時按「學習」或「筆記」＝那一頁變全畫面；以前只有標記移動，看起來像沒反應 */
/* 紙跟著外觀（app/page-look.js）：每種外觀各記各的；白金的紙本來就是白的、自訂的紙色他自己挑過，都不出現這個開關 */
const pgK=()=>!P?'':/^(chalk|midnight|paper)$/.test(P.id)?P.id:P.id!=='custom'&&P.dark?'dark':'',pgO=()=>{let o={};try{o=JSON.parse(localStorage.getItem('nt_page')||'{}')||{};}catch(e){}return Object.assign({chalk:1,midnight:1,paper:1,dark:0},o);};
const pgDraw=()=>{const k=pgK();$('pgT').hidden=!k;$('set').classList.toggle('pg',!!(k&&pgO()[k]));$('pgT').setAttribute('aria-pressed',$('set').classList.contains('pg'));};
{const f=drawSet;drawSet=()=>{f();pgDraw();};pgDraw();}
$('pgT').onclick=()=>{const k=pgK(),o=pgO();if(!k)return;o[k]=o[k]?0:1;try{localStorage.setItem('nt_page',JSON.stringify(o));}catch(e){}pgDraw();try{const w=win('N');w.__ntPage&&w.__ntPage.sync(w.__hnqEditor());}catch(e){}};
/* 檔案頁是獨立的一頁（12/30 Richard）：從學習頁按「檔案」直接到檔案頁，中間不經過筆記。
   以前檔案頁疊在筆記上面：離開檔案頁去學習時它還開著，再按「檔案」會先收掉、露出筆記、再打開一次；筆記還沒載好時也是先切到筆記等。
   現在：檔案頁先在背後畫好才換過去；還沒載好就留在原來那頁等（標記先移過去）；已經在檔案頁再按一次不會跳回筆記。lazy.want＝正要去檔案頁，中途按別的就取消 */
{const fl=()=>{try{return win('N').__ntFiles;}catch(e){return null;}},libOK=()=>{try{return win('N').__hnqLib().get().ready;}catch(e){return false;}};let seq=0;
$('bFolder').onclick=()=>{close();navOut(700);const f=fl();if(mode!=='L'&&!split&&ready.N&&f&&f.shown()){lazy.want=0;segPos.p=0;aft(()=>segPos());return;}
  const id=lazy.want=++seq;segPos(1,true);let n=0;
  const run=()=>{if(lazy.want!==id)return;if(!libOK()&&n++<40){setTimeout(run,100);return;}
    const f=fl(),away=mode==='L'||split;if(!f){lazy.want=0;segPos();return;}try{win('N').document.documentElement.classList.toggle('nt-files-now',away);}catch(e){}
    f.show();if(!away){lazy.want=0;segPos.p=0;$('bFolder').classList.add('on');segPos();return;}
    requestAnimationFrame(()=>setTimeout(()=>{if(lazy.want!==id)return;$('bFolder').classList.add('on');set(nMode(),false,true);}));};
  if(ready.N)aft(run);else lazy.after('N',run);};}
$('bSplit').onclick=e=>{e.stopPropagation();aft(()=>{const V=set.vt;set(V&&V.t?V.rv?V.to:V.m:'L',V&&V.t?V.rv?!V.sp:V.sp:!split);});};
/* 並排在動的時候瀏覽器把整頁換成快照，點擊都落在 html 上（像沒反應）→ 依位置交給底下那顆鍵 */
addEventListener('click',e=>{if(!(set.vt&&set.vt.t)||e.target!==document.documentElement)return;for(const b of document.querySelectorAll('#seg button,#bSplit,#bFolder')){const r=b.getBoundingClientRect();if(r.width&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){b.click();return;}}},true);""", 'app 先亮再換')
# 拖並排中間線會卡（1/1 Richard）：以前手指每動一下就改兩頁的寬度，兩整頁每一格都重新排版、重畫紙（慢 4 倍時一格 0.45 秒）。
# 現在手指在動時只平移後面那頁和中間線（不用排版），手指停住或放開才照新的寬度排一次。直拿（上下並排）、左撇子一樣
sh = rep(sh, "spv=SP(Math.round(x*10)/10);geo();});", "slide(Math.round(x*10)/10);});", 'app 拖中線只平移')
sh = rep(sh, "{const d=$('sdiv');let on=false,id=0;", """{const d=$('sdiv');let on=false,id=0,v0=spv,tm=0;
  const put=q=>{for(const e of[F.T,F.N,d]){e.style.transform='';e.style.zIndex='';}if(!q)return;const e=B.classList.contains('left')?F.T:F.N;e.style.transform=q;e.style.zIndex=1;d.style.transform=q;},
    done=()=>{clearTimeout(tm);put('');if(v0!==spv){v0=SP(spv);geo();}},
    slide=v=>{const lo=SPLO(),P=matchMedia('(orientation:portrait)').matches;spv=Math.max(lo,Math.min(100-lo,v));const k=(spv-v0)*(P?innerHeight:innerWidth)/100*(B.classList.contains('left')?-1:1);put(P?`translateY(${k}px)`:`translateX(${k}px)`);clearTimeout(tm);tm=setTimeout(done,180);};""", 'app 拖中線程式')
sh = rep(sh, "on=true;id=e.pointerId;try{d.setPointerCapture(id);}catch(x){}B.classList.add('drag');", "on=true;v0=spv;id=e.pointerId;try{d.setPointerCapture(id);}catch(x){}B.classList.add('drag');", 'app 拖中線起點')
sh = rep(sh, "const up=()=>{if(!on)return;on=false;B.classList.remove('drag');", "const up=()=>{if(!on)return;on=false;done();F.N.offsetWidth;B.classList.remove('drag');", 'app 拖中線放開')
sh = rep(sh, "body.drag .fr{transition:none!important;", "body.drag{background:var(--gdBc,var(--bg))}body.drag .fr{transition:none!important;", 'app 拖中線底色')
# 切換列的玻璃由誰畫（1/1 20:50 Richard：筆記和檔案互切時切換列會消失一下再出現、跳一下）。平板看筆記時由筆記頁的畫布畫，其他時候由外框畫。
# 以前一按就換人，但檔案頁還蓋在筆記上面、筆記頁還半透明，畫布畫的那一條看不到。現在一碰切換列就先交回外框，等滑完、換完頁、檔案頁完全收起來，才在同一格交給畫布
sh = rep(sh, "const prev=mode;mode=m;", "navOut(450);const prev=mode;mode=m;", 'app 切換列先交回外框')
sh = rep(sh, "const win=k=>{", """let navT=0;const navOut=ms=>{navT=Math.max(navT,performance.now()+ms);const H=document.documentElement;if(!H.classList.contains('lqN'))return;H.classList.remove('lqN');try{win('N').__ntVeil.nav();}catch(e){}};
window.__ntNavBusy=()=>performance.now()<navT||document.getElementById('nav').classList.contains('lqMv');document.getElementById('nav').addEventListener('pointerdown',()=>navOut(700),true);
const win=k=>{""", 'app 切換列誰畫')
# 切換卡頓（1/1 Richard）：整頁淡入淡出收早一點
sh = rep(sh, "visibility:hidden;transition:opacity var(--T) var(--ez),transform var(--T) var(--ez),visibility 0s linear var(--T)}",
         "--Tp:%.3gs;--ezp:%s;visibility:hidden;transition:opacity var(--Tp) var(--ezp),transform var(--Tp) var(--ezp),visibility 0s linear var(--Tp)}" % (.45 * CUT, SHORT), 'app 整頁淡入淡出')
# 要離開的那頁不必在動畫中重新排版：以前每按一次，兩頁都收到「換模式」加「大小變了」，離開的那頁整頁重算樣式，剛好卡在淡入淡出那幾格。
# 現在只有要看的那頁馬上通知（檔案收起來回筆記是同一頁、大小沒變，也不重排）；離開的等它看不見、瀏覽器有空再補（連按時只補最後一次）。正在語音上課要馬上停，所以照舊立刻通知
sh = rep(sh, "const tell=()=>{['T','N'].forEach(k=>{const w=win(k);try{w&&w.__ntMode&&w.__ntMode(nativeName());}catch(e){}});};",
         "const tell1=k=>{const w=win(k),m=nativeName();try{if(!w||!w.__ntMode||w.__ntTold===m)return;w.__ntTold=m;w.__ntMode(m);}catch(e){}},tell=()=>{clearTimeout(tell.t);['T','N'].forEach(k=>{let now=split||k===lazy.need();if(!now&&k==='T')try{now=!!(win('T').__voiceOn&&win('T').__voiceOn());}catch(e){}if(now)tell1(k);});"
         "if(!split)tell.t=setTimeout(()=>{const go=()=>{if(!split){tell1('T');tell1('N');}};window.requestIdleCallback?requestIdleCallback(go,{timeout:1200}):go();},700);};", 'app 離開的頁晚點通知')
sh = rep(sh, "['T','N'].forEach((k,i)=>{try{win(k).__ntRz=ch[i];}catch(e){}});tell();['T','N'].forEach((k,i)=>{try{if(!ch[i])win(k).dispatchEvent(new Event('resize'));win(k).__ntRz=false;}catch(e){}});",
         "['T','N'].forEach((k,i)=>{try{win(k).__ntRz=true;}catch(e){}});tell();['T','N'].forEach((k,i)=>{try{if(!ch[i]&&(prev!==m||sp0!==split)&&(split||k===lazy.need()))win(k).dispatchEvent(new Event('resize'));win(k).__ntRz=false;}catch(e){}});", 'app 離開的頁不重排')
sh = rep(sh, "const prev=mode;mode=m;", "const prev=mode,sp0=split;mode=m;", 'app 換模式前的樣子')
k = sh.rfind('</body>')
sh = sh[:k] + WATER + sh[k:]
open(os.path.join(ROOT, 'app.html'), 'w', encoding='utf-8').write(safe(one_spring(sh)))
print('app: shell %d, learn %d chars' % (len(sh), len(t)))
