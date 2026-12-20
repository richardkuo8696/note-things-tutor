# Note Things 正式版（12/20 Richard：MIX A 當正式版，平板裝新版就蓋過舊版、筆記保留，之前的版本都留著）
# 產生：
#   app.html        正式版外框（v5 外框改：學習＝MIX A、右上工具列拿掉（MIX A 自己有）、左上加「並排」「版本」）
#   app-phone.html  手機正式版＝mixa.html＋老師聲音走媒體音量（手機 APK 的首頁）
#   app-learn.html  學習＝mixa.html 套上 App 接線（android/bundle.py 的 build_tutor：題目送進筆記、並排、代理人）
# 筆記／出題沿用 v5-notes.html（v5/build.py 產生），所以先跑 python3 mixa/build.py、python3 v5/build.py 再跑這支。
# 舊版都不動：v5.html（上一版平板介面）、index.html、classic.html、mixa.html、mixa-v1.html、versions/。
# 用法（repo 根目錄）：python3 app/build.py
import os, sys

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

# 學習頁：MIX A＋App 接線。BRIDGE 放 <head> 最前面（標成 App、接上外框的 NativeMode），伺服器登入程式（mixa/server.js）緊接在後
t = g['build_tutor']()
t = vg['no_manifest'](t)
i = t.find('<head>')
if i < 0:
    sys.exit('app/build.py: mixa.html 找不到 <head>')
i += len('<head>')
# 老師聲音走媒體音量（12/20 Richard：要像看影片一樣用一般音量，不要通話音量）。
# 根本原因：網頁開麥克風時要了回音消除（echoCancellation），Android 版 Chromium 就把整個 App 切成「通話模式」，
# 所有聲音改走通話聲道（音量鍵調的是通話音量）。這裡在 App 裡把回音消除關掉（MIX A 自己會判斷回音／插話）；
# localStorage nt_media_audio=0（外框「⋯」選單可切）＝回到原本的通話模式＋系統回音消除。
MEDIA = ('<script>(function(){try{var md=navigator.mediaDevices;if(!md||!md.getUserMedia)return;var g=md.getUserMedia.bind(md);'
         'md.getUserMedia=function(c){try{if(localStorage.getItem("nt_media_audio")!=="0"&&c&&c.audio){var a=c.audio===true?{}:Object.assign({},c.audio);'
         'a.echoCancellation=false;c=Object.assign({},c,{audio:a});}}catch(e){}return g(c);};}catch(e){}})();</script>')
# App 裡不顯示測試用的黑色資訊框（12/20 Richard）：左下「MIX A · 模型 · 開口 N 秒」(#btPill) 和上方「開口／第一格秒數＋聽到：逐字稿」(#cmpHud/#cmpList)
HIDE = '<style id="appHide">#btPill,#cmpHud,#cmpList{display:none!important}</style>'
MEDIA = MEDIA + HIDE
t = t[:i] + vg['BRIDGE'] + MEDIA + t[i:]
# 外框左上已有「並排」：學習頁左側欄裡 App 加的「主畫面」「並排」藏起來（「交辦 Claude」留著）
# 學習頁變窄（並排或直拿，MIX A 換成手機版面 body.v15m）時，它最上面一排開關會跑到左上角、被外框的膠囊蓋住 → 往下移一排
css = ('<style id="appCss">#ntGoNotes,#ntGoSplit{display:none!important}'
       'html body.v15m.v15m #v15depth,html body.v15m.v15m #qTog,html body.v15m.v15m #v15mute,html body.v15m.v15m #ntq{top:66px!important}html body.v15m.v15m #cmpHud{top:112px!important}</style>')
t = t.replace('</head>', css + '</head>', 1)
open(os.path.join(ROOT, 'app-learn.html'), 'w', encoding='utf-8').write(t)

# 手機正式版（tw.richard.v15，android-v15 外殼的 assets/index.html）：MIX A 原樣＋老師聲音走媒體音量
m = R('mixa.html')
j = m.find('<head>') + len('<head>')
m = m[:j] + MEDIA + m[j:]
# 快問要把「照片＋問題」一次交給老師（跟上傳同一條 feed），feed 在 App 主程式的閉包裡 → 開一個出口
A = 'window.__board=Board;window.__tablet=Tablet;window.__up=Up;'
if m.count(A) != 1:
    sys.exit('app/build.py: 找不到 window.__up=Up（快問的 feed 出口）')
m = m.replace(A, A + 'window.__feed=x=>feed(x);')
# 手機桌面小工具＋一鍵快問（12/20 Richard，只在手機）：app/phone-widgets.js，外殼 android-v15 的 W.java／QuickWidget 等配合
k = m.rfind('</body>')
if k < 0:
    sys.exit('app/build.py: mixa.html 找不到 </body>')
m = m[:k] + '<script id="mxWidgets">\n' + R('app/phone-widgets.js') + '\n</script>' + m[k:]
open(os.path.join(ROOT, 'app-phone.html'), 'w', encoding='utf-8').write(m)

# 外框
sh = vg['icons'](R('v5/shell.html'))
sh = rep(sh, '<title>Note Things（新版介面測試）</title>', '<title>Note Things</title>', 'app 標題')
sh = rep(sh, "F.T.src='v5-learn.html';", "F.T.src='app-learn.html';", 'app 學習頁')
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
         '<button id="bAudio">老師聲音：<span id="audN"></span><small id="audS"></small></button>'
         '<button data-go="v5.html">上一版介面<small>12/15 的平板介面，筆記資料共用；重開 App 回到正式版</small></button></div>', 'app 左上按鈕')
APPJS = '''
/* 正式版：左上「並排」「版本」 */
$('bSplit').onclick=e=>{e.stopPropagation();set('L',!split);};
setInterval(()=>$('bSplit').classList.toggle('on',split),500);
$('bVer').onclick=e=>{e.stopPropagation();$('vmenu').classList.toggle('open');};
addEventListener('click',()=>$('vmenu').classList.remove('open'));
['T','N'].forEach(k=>{try{F[k].addEventListener('load',()=>{try{win(k).addEventListener('pointerdown',()=>$('vmenu').classList.remove('open'),true);}catch(e){}});}catch(e){}});
const audOn=()=>{try{return localStorage.getItem('nt_media_audio')!=='0';}catch(e){return true;}};
const audDraw=()=>{$('audN').textContent=audOn()?'媒體音量':'通話音量';$('audS').textContent=audOn()?'像看影片一樣用一般音量；外放被自己聲音打斷時改通話音量':'系統回音消除最穩；音量鍵調通話音量';};audDraw();
$('bAudio').onclick=e=>{e.stopPropagation();try{localStorage.setItem('nt_media_audio',audOn()?'0':'1');}catch(x){}audDraw();
  try{F.T.contentWindow.location.reload();}catch(x){}$('vmenu').classList.remove('open');};
document.querySelectorAll('#vmenu [data-go]').forEach(b=>b.onclick=()=>{location.href=b.dataset.go;});
'''
sh = rep(sh, "F.T.src='app-learn.html';", APPJS + "F.T.src='app-learn.html';", 'app 程式')
# 介面 2（12/20 Richard：0.3 秒看懂、不識字也能用、少說明字、所有互動有動畫）：學習／筆記／出題加圖示、點擊光圈、「⋯」選單拿掉說明小字、加新版介面開關
SEGI = {'L': '<path d="M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6L4.5 11l5.6-1.9z"/>',
        'N': vg['ICON']['pen'],
        'Q': '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/>'}
for k, nm in (('L', '學習'), ('N', '筆記'), ('Q', '出題')):
    sh = rep(sh, '<button data-m="%s">%s</button>' % (k, nm),
             '<button data-m="%s"><svg class="sgi" viewBox="0 0 24 24" aria-hidden="true">%s</svg>%s</button>' % (k, SEGI[k], nm), 'app 分頁圖示 ' + k)
sh = rep(sh, "$('segi').style.transform='translateX('+(i*62)+'px)';", "$('segi').style.transform='translateX('+(i*(innerWidth<560?62:80))+'px)';", 'app 分頁寬')
UI2CSS = ('@media(min-width:560px){html:not(.noui2) #seg button{width:80px;display:inline-flex;align-items:center;justify-content:center;gap:6px}html:not(.noui2) #seg i{width:80px}}'
          '#seg .sgi{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex:none;transition:transform .35s cubic-bezier(.34,1.56,.64,1)}'
          '#seg button.on .sgi{transform:scale(1.15)}@media(max-width:559px){#seg .sgi{display:none}}html.noui2 #seg .sgi{display:none}'
          '#vmenu small{display:none}#vmenu button{transition:background .2s,transform .2s}#vmenu.open button{animation:u2In .3s cubic-bezier(.2,.8,.2,1) both}'
          '#vmenu.open button:nth-of-type(2){animation-delay:.04s}#vmenu.open button:nth-of-type(3){animation-delay:.08s}'
          '@keyframes u2In{from{opacity:0;transform:translateX(-8px)}to{opacity:1;transform:none}}html.noui2 #vmenu.open button{animation:none}\n</style>')
sh = rep(sh, '#bSplit.on svg{color:var(--g2)}\n</style>', '#bSplit.on svg{color:var(--g2)}' + UI2CSS, 'app 介面 2 樣式')
sh = rep(sh, '<small>12/15 的平板介面，筆記資料共用；重開 App 回到正式版</small></button></div>',
         '<small>12/15 的平板介面，筆記資料共用；重開 App 回到正式版</small></button><button id="bUi2">新版介面動畫：<span id="ui2N"></span></button></div>', 'app 介面 2 開關')
UI2JS = """
const ui2On=()=>{try{return localStorage.getItem('nt_ui2')!=='0';}catch(e){return true;}};
document.documentElement.classList.toggle('noui2',!ui2On());$('ui2N').textContent=ui2On()?'開':'關';
$('bUi2').onclick=e=>{e.stopPropagation();try{localStorage.setItem('nt_ui2',ui2On()?'0':'1');}catch(x){}location.reload();};
"""
sh = rep(sh, "F.T.src='app-learn.html';", UI2JS + "F.T.src='app-learn.html';", 'app 介面 2 程式')
sh = sh.replace('</body>', '<script>\n' + R('app/tap.js') + '\n</script>\n</body>', 1) if sh.count('</body>') == 1 else sys.exit('app/build.py: 外框 </body> 不是一個')
open(os.path.join(ROOT, 'app.html'), 'w', encoding='utf-8').write(sh)
print('app: shell %d, learn %d chars' % (len(sh), len(t)))
