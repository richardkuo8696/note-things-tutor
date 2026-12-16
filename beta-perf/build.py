#!/usr/bin/env python3
"""Note Things 省效能測試版（12/16 Richard：UI 要最有效能、最省記憶體和顯卡；和 3D 動畫分開做）。
從已建好的 beta/ 複製一份到 beta-perf/ 再套改動，beta/ 原封不動。beta 有更新時先跑 beta/build.py，再跑這支。
改了什麼（都不刪功能、不碰教學動畫）：
  1. 筆記頁延後載入：只用學習時不開筆記（第一次點筆記、出題、並排、檔案，或學習頁要送題目過去時才開）；
     筆記收起來 1.5 秒後放掉三張全螢幕畫布，再打開時重畫。
  2. 計時器：外殼 0.5 秒的狀態輪詢改成有變化才更新；兩個頁面的輪詢併成共用節拍，看不到的那一頁不在上課時暫停（perf-head.js）。
  3. 筆記頁內嵌的數學公式套件（約 900 KB）搬成獨立檔 mj-notes.bin，第一次要顯示公式才下載。
  4. 毛玻璃、模糊過場、大陰影換成不透明底＋細線框（perf-tail.js）。"""
import pathlib, re, shutil, base64
D = pathlib.Path(__file__).parent; S = D.parent / 'beta'
for n in ['index.html', 'icon-192.png']: shutil.copy(S / n, D / n)
shutil.copytree(S / 'vendor', D / 'vendor', dirs_exist_ok=True)
head = '<!--perf-head--><script>\n' + (D / 'perf-head.js').read_text(encoding='utf8') + '\n</script><!--/perf-head-->'
tail = '<!--perf-tail--><script>\n' + (D / 'perf-tail.js').read_text(encoding='utf8') + '\n</script><!--/perf-tail-->'
for js in (head, tail): assert js.count('</script') == 1

def frame(name, extra=None):
    h = (S / name).read_text(encoding='utf8')
    i = h.find('<head>'); assert i >= 0
    h = h[:i + 6] + head + h[i + 6:]
    k = h.rfind('</body>'); assert k > 0
    h = h[:k] + tail + h[k:]
    if extra: h = extra(h)
    (D / name).write_text(h, encoding='utf8')

def notes(h):
    a = h.find('<script type="text/x-nq-mathjax-gz" id="nqMJsrc">'); assert a > 0
    b = h.find('</script>', a); c = a + len('<script type="text/x-nq-mathjax-gz" id="nqMJsrc">')
    (D / 'mj-notes.bin').write_bytes(base64.b64decode(h[c:b].strip()))
    h = h[:a] + '<script type="text/x-nq-mathjax-gz" id="nqMJsrc" data-src="mj-notes.bin">' + h[b:]
    old = 'if (/-gz$/.test(srcEl.type || "")) { try { const bin'
    assert h.count(old) == 1
    h = h.replace(old, 'if (srcEl.dataset.src) { fetch(srcEl.dataset.src).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then((buf) => new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).text()).then(run, () => res(null)); }\n    else ' + old)
    return h

def learn(h):
    # Beta 的程式用網址判斷「是不是 Beta」（例如語音金鑰佔位值）；測試版網址是 /beta-perf/，也要算
    old = '/\\/beta\\//.test(location.pathname)'
    assert h.count(old) == 3, h.count(old)
    return h.replace(old, '/\\/beta(-perf)?\\//.test(location.pathname)')

frame('v5-learn.html', learn); frame('v5-notes.html', notes)

# ---- 外殼 v5.html ----
t = (S / 'v5.html').read_text(encoding='utf8')
def rep(a, b, n=1):
    global t
    assert t.count(a) == n, (a, t.count(a)); t = t.replace(a, b)
# 1. 筆記延後載入＋收起來放掉畫布
rep("let mode='L',split=false,shown=false;const ready={T:false,N:false};",
    "let mode='L',split=false,shown=false;const ready={T:false,N:false};\n"
    "/* 省效能：筆記頁第一次用到才載入 */\nlet nLoaded=false,nBoot=false,qN=[],qT=0,slT=0;/* 開 App 就在筆記：照舊先顯示檔案頁；從學習切過去才載入：直接回到上次的筆記本（和原本背景已開好的行為一樣） */\nconst loadN=land=>{if(nLoaded)return;nLoaded=true;F.N.src='v5-notes.html'+(land||!nBoot?'':'?nl=1');};\n"
    "const nOK=()=>{try{return !!(nLoaded&&F.N.contentWindow.__ntMsg);}catch(e){return false;}};\n"
    "const flushN=()=>{if(!qN.length)return;if(!nOK()){if(!qT)qT=setTimeout(()=>{qT=0;flushN();},250);return;}const w=win('N');qN.splice(0).forEach(s=>{try{w.__ntMsg(s);}catch(e){}});};\n"
    "/* 看得到哪半邊：告訴兩頁（看不到的那頁暫停輪詢），筆記收起來 1.5 秒後放掉畫布 */\n"
    "const vis=()=>{const tOn=mode==='L'||split,nOn=mode!=='L'||split;F.T.__ntOff=!tOn;F.N.__ntOff=!nOn;\n"
    "  clearTimeout(slT);const n=win('N');\n"
    "  if(nOn){try{n&&n.__ntSleep&&n.__ntSleep(false);n&&n.__ntWake&&n.__ntWake();}catch(e){}}else slT=setTimeout(()=>{try{const w=win('N');w&&w.__ntSleep&&w.__ntSleep(true);}catch(e){}},1500);\n"
    "  if(tOn){try{const w=win('T');w&&w.__ntWake&&w.__ntWake();}catch(e){}}};")
rep("post:s=>{const t=win(other(w));setTimeout(()=>{try{t&&t.__ntMsg&&t.__ntMsg(s);}catch(e){}},0);},",
    "post:s=>{const k=other(w);if(k==='N'&&!nOK()){loadN();qN.push(s);flushN();return;}const t=win(k);setTimeout(()=>{try{t&&t.__ntMsg&&t.__ntMsg(s);}catch(e){}},0);},")
rep("ready:k=>{ready[k==='tutor'?'T':'N']=true;",
    "ready:k=>{ready[k==='tutor'?'T':'N']=true;if(k!=='tutor')setTimeout(flushN,0);")
rep("function set(m,sp){close();const prev=mode;mode=m;if(sp!==undefined)split=sp;",
    "function set(m,sp){close();const prev=mode;mode=m;if(sp!==undefined)split=sp;if(m!=='L'||split)loadN();")
rep("geo();setTimeout(geo,500);state();", "geo();setTimeout(geo,500);state();vis();")
# 檔案鍵：筆記還沒載入就先載入，好了再打開檔案頁
rep("$('bFolder').onclick=()=>{close();const w=win('N');if(mode==='L')set(nMode(),false);",
    "$('bFolder').onclick=()=>{close();if(!nOK()){if(mode==='L')set('N',false);loadN();let n=0;const wt=setInterval(()=>{let f=null;try{f=win('N').__ntFiles;}catch(e){}if(f||++n>80){clearInterval(wt);if(f&&f.show){f.show();$('bFolder').classList.add('on');}}},250);return;}const w=win('N');if(mode==='L')set(nMode(),false);")
# 2. 狀態輪詢（每 0.5 秒）改成學習頁有變化才更新
rep("setInterval(state,500);",
    "/* 省效能：不再每 0.5 秒查一次，學習頁的 class 或對話鍵一變就更新 */\n"
    "const watchT=()=>{try{const d=win('T').document;const mo=new MutationObserver(()=>state());mo.observe(d.body,{attributes:true,attributeFilter:['class']});\n"
    "  let n=0;const cv=()=>{const b=d.getElementById('cvBtn');if(b){mo.observe(b,{attributes:true,attributeFilter:['aria-expanded']});state();}else if(++n<30)setTimeout(cv,1000);};cv();}catch(e){}};")
rep("F.T.onload=()=>{hookClose('T');", "F.T.onload=()=>{hookClose('T');watchT();vis();")
rep("F.N.onload=()=>{hookClose('N');", "F.N.onload=()=>{hookClose('N');vis();flushN();")
# 筆記自己切模式的輪詢：筆記沒載入或 App 在背景就不跑
rep("setInterval(()=>{const w=win('N');if(!w)return;try{const fs=",
    "setInterval(()=>{if(!nLoaded||document.hidden)return;const w=win('N');if(!w)return;try{const fs=")
# 載入：學習一定開；筆記只有開在筆記／出題時才一起開
rep("F.T.src='v5-learn.html';F.N.src='v5-notes.html';", "F.T.src='v5-learn.html';if(mode!=='L'||split)loadN(true);nBoot=true;")
# 4. 外殼的大陰影變數改淡（兩頁也會拿到同一組顏色）
rep("sh:dark?'0 1px 0 rgba(255,255,255,.05) inset,0 10px 30px rgba(0,0,0,.38),0 2px 6px rgba(0,0,0,.25)':(mono?'0 4px 16px rgba(0,0,0,.06),0 1px 2px rgba(0,0,0,.04)':'0 1px 0 rgba(255,255,255,.7) inset,0 10px 30px rgba(0,0,0,.08),0 2px 6px rgba(0,0,0,.05)')",
    "sh:dark?'0 0 0 1px rgba(255,255,255,.06),0 2px 6px rgba(0,0,0,.25)':(mono?'0 0 0 1px rgba(0,0,0,.06),0 1px 3px rgba(0,0,0,.05)':'0 0 0 1px rgba(0,0,0,.06),0 2px 6px rgba(0,0,0,.06)')")
# 外殼自己的靜態樣式陰影、標題
t = re.sub(r'(<style[^>]*>)', r'\1', t, count=1)
t = t.replace('<title>', '<title>省效能 ', 1) if '<title>' in t else t
(D / 'v5.html').write_text(t, encoding='utf8')
print('built', [(p.name, p.stat().st_size // 1024) for p in sorted(D.iterdir()) if p.is_file()])
