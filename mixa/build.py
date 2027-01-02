#!/usr/bin/env python3
"""MIX A 引擎測試頁（Richard 12/19 要的：Kinema 元件的精準精緻＋分鏡引擎的流暢與什麼都能畫，合成一個新引擎）。

產生：
  mixa.html          正式主線（index.html）＋三段式語音（跟 vs.html 一樣），畫圖換成 MIX A（mixa/mix-voice.js）
  mixa/engine.html   分鏡引擎畫面（sbe/engine.html 改路徑）＋Kinema（engine/dist/kinema.js）＋kin 面板（mixa/kin-host.js）
index.html、vk.html、vs.html 都不動。正式版或 sbe/ 更新後重跑一次就跟上。

用法（在 repo 根目錄）：python3 mixa/build.py
"""
import hashlib, importlib.util, json, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
D = ROOT / 'mixa'
spec = importlib.util.spec_from_file_location('vcmp_build', ROOT / 'vcmp' / 'build.py')
vb = importlib.util.module_from_spec(spec); spec.loader.exec_module(vb)
sub1 = vb.sub1


def versioned(src, name, fix=None):
    """App 的離線快取（sw.js）對同網域的 js 先給舊的、而且忽略 ?v=，所以 MIX A 用的程式一律複製成「內容雜湊」檔名（mixa/v/），
    內容一變檔名就變，不會拿到 vs.html 存下的舊版（12/19 實測「undefined」的根因）。"""
    b = src.read_bytes()
    if fix: b = fix(b)
    h = hashlib.sha1(b).hexdigest()[:10]
    V = D / 'v'; V.mkdir(exist_ok=True)
    for old in V.glob(name + '.*.js'):
        if old.name != f'{name}.{h}.js':
            old.unlink()
    (V / f'{name}.{h}.js').write_bytes(b)
    return f'v/{name}.{h}.js'


def sb_fix(b):
    """sb.js 執行時才載入的 lib 檔（地圖 world.js）是相對 engine.html 的路徑；MIX A 的 engine.html 在 mixa/ 底下，
    靜態 <script src="lib/"> 有改成 ../sbe/lib/，動態載入的沒改 → MIX A 的地圖面板一直載不到（12/20 回歸測試發現）。"""
    t = b.decode('utf8'); n = t.count("'lib/world.js'")
    assert n == 1, 'sb.js world.js 路徑變了'
    return t.replace("'lib/world.js'", "'../sbe/lib/world.js'").encode('utf8')


def engine_html():
    s = (ROOT / 'sbe' / 'engine.html').read_text(encoding='utf8')
    n = s.count('src="lib/')
    s = s.replace('src="lib/', 'src="../sbe/lib/')
    s = sub1(s, '<script src="sb.js"></script>',
             f'<script src="{versioned(ROOT / "engine/dist/kinema.js", "kinema")}"></script><script src="{versioned(ROOT / "sbe/sb.js", "sb", sb_fix)}"></script><script src="{versioned(D / "kin-host.js", "kin-host")}"></script><script src="{versioned(D / "gen.js", "gen")}"></script><script src="{versioned(D / "dark.js", "dark")}"></script><script src="{versioned(D / "look.js", "look")}"></script><script src="{versioned(D / "art.js", "art")}"></script><script src="{versioned(D / "styles.js", "styles")}"></script><script src="{versioned(D / "geo.js", "geo")}"></script><script src="{versioned(D / "gen2.js", "gen2")}"></script><script src="{versioned(D / "lab.js", "lab")}"></script><script src="{versioned(D / "cube.js", "cube")}"></script><script src="{versioned(D / "solid.js", "solid")}"></script><script src="{versioned(D / "tools.js", "tools")}"></script><script src="{versioned(D / "figs.js", "figs")}"></script><script src="{versioned(D / "figs2.js", "figs2")}"></script><script src="{versioned(D / "figs3.js", "figs3")}"></script><script src="{versioned(D / "mathin.js", "mathin")}"></script><script src="{versioned(D / "surf.js", "surf")}"></script><script src="{versioned(D / "calcs.js", "calcs")}"></script><script src="{versioned(D / "calcpics.js", "calcpics")}"></script><script src="{versioned(D / "figs4.js", "figs4")}"></script><script src="{versioned(D / "figs5.js", "figs5")}"></script><script src="{versioned(D / "figs6.js", "figs6")}"></script><script src="{versioned(D / "figs7.js", "figs7")}"></script><script src="{versioned(D / "figs8.js", "figs8")}"></script><script src="{versioned(D / "figs9.js", "figs9")}"></script><script src="{versioned(D / "figs10.js", "figs10")}"></script><script src="{versioned(D / "figs11.js", "figs11")}"></script><script src="{versioned(D / "figs12.js", "figs12")}"></script><script src="{versioned(D / "figs13.js", "figs13")}"></script><script src="{versioned(D / "figs14.js", "figs14")}"></script><script src="{versioned(D / "figs15.js", "figs15")}"></script><script src="{versioned(D / "figs16.js", "figs16")}"></script><script src="{versioned(D / "figs17.js", "figs17")}"></script><script src="{versioned(D / "figs18.js", "figs18")}"></script><script src="{versioned(D / "figs19.js", "figs19")}"></script><script src="{versioned(D / "figs20.js", "figs20")}"></script><script src="{versioned(D / "chem.js", "chem")}"></script><script src="{versioned(D / "names.js", "names")}"></script><script src="{versioned(D / "ee.js", "ee")}"></script><script src="{versioned(D / "ee2.js", "ee2")}"></script><script src="{versioned(D / "sch.js", "sch")}"></script><script src="{versioned(D / "cs.js", "cs")}"></script><script src="{versioned(D / "calx.js", "calx")}"></script><script src="{versioned(D / "phy.js", "phy")}"></script><script src="{versioned(D / "lin.js", "lin")}"></script><script src="{versioned(D / "stat.js", "stat")}"></script><script src="{versioned(D / "namein.js", "namein")}"></script><script src="{versioned(D / "topics.js", "topics")}"></script><script src="{versioned(D / "asked.js", "asked")}"></script><script src="{versioned(D / "samples.js", "samples")}"></script><script src="{versioned(D / "bigtext.js", "bigtext")}"></script><script src="{versioned(D / "units.js", "units")}"></script><script src="{versioned(D / "ckt.js", "ckt")}"></script><script src="{versioned(D / "marks.js", "marks")}"></script><script src="{versioned(D / "move.js", "move")}"></script><script src="{versioned(D / "figs21.js", "figs21")}"></script><script src="{versioned(D / "figs22.js", "figs22")}"></script><script src="{versioned(D / "figs23.js", "figs23")}"></script><script src="{versioned(D / "figs24.js", "figs24")}"></script><script src="{versioned(D / "figs25.js", "figs25")}"></script><script src="{versioned(D / "draw.js", "draw")}"></script><script src="{versioned(D / "natural.js", "natural")}"></script><script src="{versioned(D / "live.js", "live")}"></script><script src="{versioned(D / "act.js", "act")}"></script><script src="{versioned(D / "mathtext.js", "mathtext")}"></script>', 'sb.js')
    s = sub1(s, '<title>分鏡引擎畫面</title>', '<title>MIX A 引擎畫面</title>', '標題')
    # 畫面大小跟著外層畫板（?w=&h=）：舞台 CSS 也要跟著變
    s = sub1(s, '<div id="stage"', '<script>{const q=new URLSearchParams(location.search),w=+q.get("w")||1280,h=+q.get("h")||800;document.write("<style>#stage{width:"+Math.max(560,Math.min(2600,w))+"px!important;height:"+Math.max(400,Math.min(2000,h))+"px!important}#hl{width:100%!important;height:100%!important}</style>");}</script><div id="stage"', '舞台大小')
    # 重點框圖層 #hl 原本固定 1280×800：舞台比 1280 寬時（MIX A 跟著畫板放大），x 超過 1280 的重點框被剪掉（12/20 截圖「中序」框右邊斷掉）。改成跟舞台一樣大
    if 'src="lib/' in s or n < 5:
        sys.exit('[mixa] engine.html 路徑沒改乾淨')
    s = engine_csp(s)
    (D / 'engine.html').write_text(s, encoding='utf8')
    print('mixa/engine.html', len(s))


def engine_csp(s):
    """12/20 稽核（模型輸出能變成程式偷通行證）：動畫畫面 iframe 跟 App 同網域，所以加內容安全政策：
    只准跑本網站的 js 檔和這頁本身兩段內嵌程式（用雜湊認），不准 onerror=…、javascript: 這類模型可能寫進圖裡的程式。
    'unsafe-eval' 留著：引擎算式要 new Function（算式另外有白名單，sb.js exprOk）。"""
    import base64, re
    hs = ["'sha256-" + base64.b64encode(hashlib.sha256(m.encode('utf8')).digest()).decode() + "'" for m in re.findall(r'<script>(.*?)</script>', s, re.S)]
    assert len(hs) >= 2, 'engine.html 內嵌程式數量變了'
    csp = ("default-src 'self'; script-src 'self' 'unsafe-eval' " + ' '.join(hs) + "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; "
           "font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'")
    i = s.index('<head>') + len('<head>') if '<head>' in s else s.index('>', s.index('<html')) + 1
    return s[:i] + '<meta http-equiv="Content-Security-Policy" content="' + csp + '">' + s[i:]


TEACH = '【引入新概念的順序】（Richard 12/20）預設先讓學生觀察、再命名：先擺出具體的東西或現象（例如「這是一顆球，從這裡放手…」），帶他看到發生什麼、鋪陳出規律，最後才說「這個就叫做…」「這就是…定理」，名詞和符號是對已經看懂的東西取名字。不要一開始就先定義符號或丟名詞。這是彈性的原則，不是死規定：學生直接問定義、複習、或內容本來就該先給定義時，照最自然的方式教。'


# Google 雲端硬碟同步（mixa/drive.js）的網頁用戶端 ID：公開資訊，不是密碼。Google Cloud 專案 note-things-drive（測試模式、drive.file）。
# Picker 用的 API 金鑰：只能呼叫 Google Picker API、只接受 richardkuo8696.github.io 與 note-things-tutor.pages.dev 來的請求（Google 文件就是放在網頁裡用）。APPID＝專案編號。
GDRIVE_PKEY = 'AIzaSyDExMsEP9GvQFi51Dy_LQfL36vQhYelsJk'
GDRIVE_APPID = '728866418475'
GDRIVE_CID = '728866418475-m7dno0bq9hv88nf3kot4150eru8gsl8h.apps.googleusercontent.com'
J = lambda t: json.dumps(t, ensure_ascii=False)
MB = 'window.__mixBrute()'
BRUTE = '【教法：暴力破解模式（學生在設定選的）】這位學生要快：引入新概念時直接先給定理、公式或結論（一句話說它在講什麼），接著直接拆解（每個符號、每一項代表什麼、為什麼長這樣），馬上下結論；過程只留關鍵的一兩步，不鋪陳情境、不慢慢引導觀察。重點是幫他快速建立思路：點出看這類問題的觀點（從哪裡下手、抓哪個量），並主動連到他可能學過的相似觀念（例如講萬有引力時說它和庫侖定律長得一樣，都和距離平方成反比，差在質量換成電荷），再用一題例題快速解給他看。仍然要正確、關鍵步驟不能跳；名詞第一次出現時一句話說它是什麼。這是彈性原則：他說聽不懂或要慢一點，就放慢、補直覺。'
SIMPLE_ORDER = '新名詞第一次出現時，要用一句白話說清楚它是什麼（通常在他看過現象之後才取名）。教一個新觀念時，分幾小段照這個順序教完（每段仍然簡短）：先擺出具體的東西或現象讓他觀察 → 鋪陳出規律 → 這時才命名、給定義（「這就叫做…」「這就是…定理」） → 公式（把式子念出來，說每個符號是什麼、為什麼長這樣）→ 一題具體數字的例題，一步一步算給他看 → 問他一個小問題確認。只講幾何意義或直覺、不講公式和算法，不算教完。'
BRUTE_ORDER = '教一個新觀念時，分幾小段照這個順序教完（每段仍然簡短）：直接給定理或公式（把式子念出來，一句話說它在講什麼）→ 拆解每個符號、每一項、為什麼長這樣 → 直接下結論、點出看這類題目的觀點 → 連到相似的觀念（兩者哪裡一樣、哪裡不同）→ 一題具體數字的例題，快速算給他看，只留關鍵步驟 → 問他一個小問題確認。'



def compute_lock(s):
    """12/20 資安實測（thread「全面審查 App 資安漏洞」）：「計算」工具在 Worker 裡跑模型寫的程式，原本只把 self.fetch 等設成 undefined，
    但 fetch 還在 Worker 的原型鏈上、indexedDB 是唯讀屬性設不掉 → 程式用 (0,eval)('this') 拿到全域、再從原型拿 fetch，就能讀 IndexedDB 並外傳（本機實測成功）。
    改成沿整條原型鏈把網路、儲存、開新 Worker 的入口全部鎖成 undefined（不可再改）。"""
    old = "for(const k of ['fetch','XMLHttpRequest','WebSocket','EventSource','importScripts','indexedDB','caches','BroadcastChannel','Worker','SharedWorker'])try{self[k]=undefined;}catch(e){}"
    new = ("{const K=['fetch','XMLHttpRequest','WebSocket','WebSocketStream','WebTransport','EventSource','importScripts','indexedDB','caches','BroadcastChannel','Worker','SharedWorker','navigator','FileReaderSync','requestFileSystem','webkitRequestFileSystem'];"
           "const L=(o,k)=>{try{Object.defineProperty(o,k,{value:undefined,writable:false,configurable:false});}catch(e){}};"
           "for(let o=self;o;o=Object.getPrototypeOf(o))for(const k of K)if(Object.prototype.hasOwnProperty.call(o,k))L(o,k);for(const k of K)if(self[k]!==undefined)L(self,k);}")
    return sub1(s, old, new, '計算工具封鎖網路與儲存')


def mishear_fix(s):
    """12/20 Richard：老師很常說「沒聽清楚」。學生的話是千問語音辨識的文字，常有同音字、半句、語助詞；
    主線提示詞寫「只聽到半句就問、不要猜」「聽不清楚就請他再說一次」→ 老師一看不懂就問。改成先照上下文推原意，推不出來才問、而且說出猜測。"""
    s = sub1(s, '3. 只有真的聽不清楚、只聽到半句時，才簡短問一句「你是說…還是…？」，不要猜。',
             '3. 學生的話是語音辨識的文字，常有同音錯字、斷成半句或夾雜語助詞：先照上下文推出最可能的意思直接回答，不要說「沒聽清楚」；真的推不出來才問一句，而且要說出你猜的意思（「你是說…嗎？」）。', '聽錯：先推原意')
    s = sub1(s, '聽不清楚他的答案就請他再說一次。', '他的答案看起來像辨識錯字時，先照最可能的意思判斷；推不出來才說出你猜的答案問他對不對。', '聽錯：答案')
    return s


ASR_NOTE = '學生的話是語音辨識的文字，專有名詞常被聽成同音或近音的詞（例如「相移」變「香依」、「拉普拉斯」變「拉不拉斯」）：照科目和上下文推回最可能的正確詞再處理，不要照字面當成別的東西。'


def asr_aware(s):
    """12/20 Richard：專有名詞辨識不準時老師就答錯或卡住，像不知道學生的話是語音辨識來的。
    根因（PR 369 只修了開口說話的那一層）：
    1. 主線老師規則「主題照他的原話……轉達時一個字都不要換」、工具說明「request／question／goal 寫學生的原話」，
       逼前台老師把辨識錯的字原封不動交給後面的大腦、畫圖、教學規劃，蓋過「先推原意」那條。
    2. 後面的大腦（ask_brain／做事的 agent）系統提示完全沒提到語音辨識，還寫「篇名、題目、主題照他的原話」→ 照錯字去查、去教。
    3. 驗算（check_answer）只拿到題目和原話，不知道這堂課在講哪些專有名詞，無從把同音字對回去。"""
    s = sub1(s, '- 主題照他的原話：他說的篇名、題目、東西，轉達時一個字都不要換；聽不清楚就只問一次「你是說…嗎？」。',
             '- 主題照他的原話：他說的篇名、題目、東西，轉達時不要自己換成別的主題；但他的話是語音辨識的文字，明顯是辨識錯的專有名詞（同音、近音）要照科目和上下文改回正確的詞再轉達；真的推不出來才只問一次「你是說…嗎？」，而且說出你猜的詞。', '辨識：轉達改正確詞')
    n = s.count('request 寫學生的原話')
    if n != 2:
        sys.exit('[mixa] request 寫學生的原話 出現 %d 次' % n)
    s = s.replace('request 寫學生的原話', 'request 寫學生的原話（辨識錯的專有名詞先改回正確的詞）')
    s = sub1(s, 'question 寫他的原話；', 'question 寫他的原話（辨識錯的專有名詞先改回正確的詞）；', '辨識：ask_brain')
    s = sub1(s, 'goal 寫他的原話；', 'goal 寫他的原話（辨識錯的專有名詞先改回正確的詞）；', '辨識：plan_lesson')
    s = sub1(s, 'student_answer 寫他的原話（不要幫他修正）',
             'student_answer 寫他的原話（數字、正負號、單位照他說的，不要幫他改；看起來是語音辨識錯字的詞，在後面括號寫你猜的正確詞）', '辨識：check_answer')
    s = sub1(s, "'\\n規則：學生先前說過的偏好和限制一定要遵守。他指定的篇名、題目、主題照他的原話；",
             "'\\n'+" + json.dumps(ASR_NOTE, ensure_ascii=False).replace('"', "'") + "+((window.__asrTerms&&window.__asrTerms())?'這堂課的專有名詞：'+window.__asrTerms()+'。':'')+"
             "'\\n規則：學生先前說過的偏好和限制一定要遵守。他指定的篇名、題目、主題照他的原話（像辨識錯字的名稱，先推回最接近的真實名稱，並在回報裡說你理解成什麼）；", '辨識：大腦')
    s = sub1(s, "content:(cur?'科目：'+cur.name+'\\n':'')+'題目：'",
             "content:(cur?'科目：'+cur.name+'\\n':'')+((window.__asrTerms&&window.__asrTerms())?'這堂課的專有名詞（學生的答案若有同音或近音字，照這些詞判斷）：'+window.__asrTerms()+'\\n':'')+'題目：'", '辨識：驗算帶專有名詞')
    return s


def mic_sv(s):
    """12/20 Richard：麥克風太靈敏（一點點外界聲音就收進去、打斷老師），要小聲講也聽得到、插話立刻停、他有最大控制權。
    根因：App 的閘門和語音轉接層都只看音量，分不出人聲。這裡把原始麥克風（閘門歸零之前）送給轉接層的人聲偵測（SV），
    閘門的門檻在人聲偵測開著時放低（小聲也能插話），但要人聲偵測說「是你在講話」才開始算（雜音不會讓老師變小聲）；暫停收音時一律擋掉。"""
    s = sub1(s, "Gate.feed=function(acc,raw,ms){const now=performance.now(),r=rms(raw),d=ms||100;",
             "Gate.feed=function(acc,raw,ms){try{window.__sv&&window.__sv.feed(acc instanceof Float32Array?acc:Float32Array.from(acc));}catch(e){}if(window.__micPaused&&window.__micPaused())return true;const now=performance.now(),r=rms(raw),d=ms||100;", '人聲偵測：原始麥克風')
    s = sub1(s, "const base=()=>{try{return +store.get('bargein','0.035')||0.035;}catch(e){return 0.035;}};",
             "const svOn=()=>{try{return !!(window.__sv&&window.__sv.on());}catch(e){return false;}};const base=()=>{try{return svOn()?(+store.get('bargein_sv','0.006')||0.006):(+store.get('bargein','0.035')||0.035);}catch(e){return 0.035;}};", '人聲偵測：閘門門檻')
    s = sub1(s, "if(r>thr){G.hot+=d;if(G.hot>=200)",
             "if(r>thr){if(svOn()){if(performance.now()-window.__sv.lastMine()>=300)return true;G.open=now+1200;Gate.pre=G.ring.slice(0);G.ring=[];G.hot=0;G.chk=null;try{Ev.add('麥克風開啟','人聲偵測：你在說話，直接停老師');}catch(e){}return false;}G.hot+=d;if(G.hot>=200)", '人聲偵測：閘門只認人聲')
    # 12/28 Richard：「我太早說，他就沒有辨識到」。根因：老師停下的前 0.45 秒，麥克風的聲音整段丟掉（擋喇叭尾音），畫面卻已經是「換你說」→「負二減四 i」只剩「減四 i」。
    # 混合測試版：這段先留著，人聲偵測確認是他在講就從他開口前 0.3 秒補送、馬上開閘；不是他的聲音才丟。正式版照舊。
    s = sub1(s, "if(spk)G.lastSpk=now;else if(G.lastSpk&&now-G.lastSpk<450&&!(now<G.open)){return true;}",
             "if(spk){G.lastSpk=now;G.tail=null;}else if(G.lastSpk&&(G.tail||now-G.lastSpk<450)&&!(now<G.open)){if(!tailOn())return true;const L=G.tail||(G.tail=[]),el=now-G.lastSpk,t0=G.lastSpk+40,M=t=>window.__sv.mineMs(t0,t),me=M(now+99);L.push([now,acc.slice()]);"
             "if(me<96&&(el<450||el<650&&(me>0||r>base())))return true;const k=me>=96?Math.max(0,L.findIndex(x=>M(x[0])>0)-3):L.findIndex(x=>x[0]-G.lastSpk>=350),pre=L.slice(Math.max(0,k),-1).map(x=>x[1]);G.tail=null;G.lastSpk=0;if(pre.length)Gate.pre=pre;"
             "if(me>=96)try{Ev.add('麥克風開啟','老師一停你就開口，前面 '+pre.length+' 小段補送');}catch(e){}}", '老師剛停就開口：先留著再補送')
    s = sub1(s, "const svOn=()=>{try{return !!(window.__sv&&window.__sv.on());}catch(e){return false;}};",
             "const svOn=()=>{try{return !!(window.__sv&&window.__sv.on());}catch(e){return false;}},tailOn=()=>{try{return sessionStorage.getItem('mixa_mix2')==='1'&&svOn();}catch(e){return false;}};", '補送只在混合測試版')
    # 12/20 18:05 Richard：不要先壓低老師音量，偵測到他說話就直接停 → 人聲偵測開著時，超過回音門檻＋確認是人聲就直接開閘（不壓低、不做 0.5 秒回音檢查），轉接層收到聲音就停老師。
    # 12/20 19:00 Richard：「我一說話老師完全不停」。根因：上面那行原本寫成 r>thr 且「人聲偵測已確認」才累計，否則落到下一行的 else，
    # 那裡會把這一格的音量當成回音學起來（eco＝音量×1.5）。人聲偵測要約 0.1～0.3 秒才確認，你一開口的那幾格就被當回音，
    # 門檻立刻被墊到比你的聲音還高，之後怎麼講都過不了 → 老師永遠不停。現在：人聲偵測還沒確認時先等（不累計、也不學成回音）。
    # 外框切到筆記／檔案時要能結束語音（mic-ui.js 用）：主程式都在 window.__main 裡面，外面拿不到 wantLive、stopAll、Player，所以從裡面開三個出口
    s = sub1(s, "$('vbtn').onclick=()=>{if(wantLive){stopAll();hint('按一下開始，問什麼都可以');}else start();};",
             "$('vbtn').onclick=()=>{if(wantLive){stopAll();hint('按一下開始，問什麼都可以');}else start();};"
             "window.__voiceOn=()=>wantLive;window.__voiceStop=msg=>{if(!wantLive)return false;stopAll();hint(msg||'按一下開始，問什麼都可以');return true;};window.__voiceGain=g=>{try{Player.duck(g);}catch(e){}};", '外框切頁結束語音的出口')
    ui = (D / 'mic-ui.js').read_text(encoding='utf8')
    s = sub1(s, '<script id="ntQuota">', '<script id="mxMicUi">\n' + ui + '\n</script><script id="ntQuota">', '麥克風設定')
    return s

def teach_modes(s):
    # 執行時判斷：設定裡選暴力破解 → true
    s = sub1(s, '<script id="vcBridge">', "<script>window.__mixBrute=()=>{try{return localStorage.getItem('mixa_teach')==='brute';}catch(e){return false;}};</script><script id=\"vcBridge\">", '教法開關')
    # 1. 老師提示詞第 2 條（反引號字串）
    s = sub1(s, '先直覺、後公式，不跳步。', '${' + MB + '?' + J(BRUTE) + ':' + J('先直覺、後公式，不跳步。' + TEACH) + '}', '教法：老師提示詞')
    # 2. Beta 教學順序（單引號字串）
    s = sub1(s, "新名詞第一次出現時，先用一句話說它是什麼。教一個新觀念時，分幾小段照這個順序教完（每段仍然簡短）：直覺一兩句 → 定義 → 公式（把式子念出來，說每個符號是什麼、為什麼長這樣）→ 一題具體數字的例題，一步一步算給他看 → 問他一個小問題確認。只講幾何意義或直覺、不講公式和算法，不算教完。",
             "'+(" + MB + '?' + J(BRUTE_ORDER) + ':' + J(SIMPLE_ORDER) + ")+'", '教法：Beta 教學順序')
    # 3. 教學路線（Sonnet 排大綱）
    s = sub1(s, '新名詞先定義再使用；', "'+(" + MB + '?' + J('每節直接先給這節的定理或公式，再拆解與例題，並標出可以連到的相似觀念；') + ':' + J('每節先用具體例子或現象鋪陳、再命名新名詞，名詞在拿來用之前一定已經講清楚；') + ")+'", '教法：教學路線')
    # 4. 深度模式的順序
    s = sub1(s, '每個新觀念照這個順序：為什麼需要它（它解決什麼問題）→ 定義 →', "每個新觀念照這個順序：'+(" + MB + '?' + J('先給定理或定義，一句話說它解決什麼問題 → 連到相似的觀念 →') + ':' + J('為什麼需要它（它解決什麼問題）→ 先觀察一個具體例子或現象 → 命名、定義 →') + ")+'", '教法：深度模式')
    s = sub1(s, '照「為什麼需要它→定義→完整推導', "照「'+(" + MB + '?' + J('定理→相似觀念') + ':' + J('為什麼需要它→觀察具體例子→命名定義') + ")+'→完整推導", '教法：深度模式2')
    # 5. 設定頁加「教法」切換（電腦的設定分頁、手機的設定抽屜都放）
    ui = (D / 'teach-ui.js').read_text(encoding='utf8')
    s = sub1(s, '<script id="ntQuota">', '<script id="mxTeach">\n' + ui + '\n</script><script id="ntQuota">', '教法設定')
    return s


def learner_hooks(br):
    """學生學習檔案（mixa/learner.js，Richard 12/20）：上課時把檔案放進老師的系統提示詞、每回合結束記一筆、下課時整理。"""
    br = sub1(br, "const G = { hist: [], sid: '', img: null };",
              "const G = { hist: [], sid: '', img: null }; window.__mixBr = { claude: o => claude(o), HAIKU, log: (a, b) => Log.add(a, b) };", '學習檔案：給 learner 用的 claude')
    br = sub1(br, "{ type: 'text', text: BRIDGE_SYS + (MSYNC() ? SYNC_SYS : '') }].concat(",
              "{ type: 'text', text: BRIDGE_SYS + (MSYNC() ? SYNC_SYS : '') + (window.__mixLearner ? window.__mixLearner.block() : ''), cache_control: { type: 'ephemeral' } }].concat(", '學習檔案：放進老師提示詞')
    br = sub1(br, "maybeEnd(T) { if (T !== this.turn || T.over || !T.llmDone || !T.ttsDone) return; T.over = true;",
              "maybeEnd(T) { if (T !== this.turn || T.over || !T.llmDone || !T.ttsDone) return; T.over = true; try { window.__mixLearner && window.__mixLearner.turn(T, G.hist); } catch (e) {}", '學習檔案：每回合記一筆')
    br = sub1(br, "callTool(T, b) { if (b.name === 'topic') T.topicCalled = true;",
              "callTool(T, b) { if (b.name === 'topic') T.topicCalled = true; if (b.name === 'show') try { window.__mixLearner && window.__mixLearner.show(b.input); } catch (e) {}", '學習檔案：記畫了什麼')
    br = sub1(br, "const t = toTools(s); this.tools = t.tools; this.beh = t.beh;",
              "const t = toTools(s); this.tools = t.tools; this.beh = t.beh; if (window.__mixLearner) this.tools = this.tools.concat(window.__mixLearner.tools());", '學習檔案：老師的 save_skill 工具')
    br = sub1(br, "if (b.name === 'show') try { window.__mixLearner && window.__mixLearner.show(b.input); } catch (e) {}",
              "if (b.name === 'show') try { window.__mixLearner && window.__mixLearner.show(b.input); } catch (e) {} if (window.__mixLearner && window.__mixLearner.own(b.name)) { T.curTools.push({ id: b.id, name: b.name, input: b.input || {}, p: window.__mixLearner.call(b.name, b.input || {}, G.hist, T) }); Log.add('工具', b.name + '（學習檔案）'); return; }", '學習檔案：save_skill 在這裡處理')
    br = sub1(br, "close(code, reason) { if (this.readyState >= 2) return;",
              "close(code, reason) { if (this.readyState >= 2) return; try { window.__mixLearner && window.__mixLearner.flush('下課'); } catch (e) {}", '學習檔案：下課整理')
    return br


def route_fix(s):
    """排教學路線失敗「Unexpected end of JSON input」（12/20 Richard 的紀錄）：Sonnet 的思考把 800 token 用完，回來沒有文字，JSON.parse('') 就炸。
    給足 token；還是沒有 JSON 就記下原因（被截斷／空白），不要丟看不懂的錯。"""
    s = sub1(s, "max_tokens:dp?1400:800,timeout:40000,task:'v15route'}).then(x=>{\n    if(V15.route!==r)return;const t=String(x&&x.text||'');const j=JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1));",
             "max_tokens:dp?5000:4000,timeout:60000,task:'v15route'}).then(x=>{\n    if(V15.route!==r)return;const t=String(x&&x.text||'');if(t.indexOf('{')<0){log('程式','排路線沒拿到內容（'+(x&&x.truncated?'思考用完 token':'回應空白')+'），先不用路線');return;}const j=JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1));", '排路線：token 不夠時不炸')
    return s


def cloud_hooks(br):
    """雲端空間（mixa/cloud.js）：老師看得到學生雲端裡有哪些檔案（提示詞只放清單），要內容用 cloud_read 讀（md、txt、PDF 文字、Word…）。
    根因（12/20 Richard 截圖）：老師沒有讀雲端的工具、也不知道有哪些檔案，只能說「我連不到你的檔案」。要在 lesson_hooks 之後跑。"""
    br = sub1(br, "(window.__mixLearner ? window.__mixLearner.block() : '')",
              "(window.__mixLearner ? window.__mixLearner.block() : '') + (window.__mixCloud ? window.__mixCloud.block() : '')", '雲端：檔案清單放進提示詞')
    br = sub1(br, "if (window.__mixLesson) this.tools = this.tools.concat(window.__mixLesson.tools());",
              "if (window.__mixLesson) this.tools = this.tools.concat(window.__mixLesson.tools()); if (window.__mixCloud) this.tools = this.tools.concat(window.__mixCloud.tools());", '雲端：老師的讀檔工具')
    br = sub1(br, "Log.add('學生', t); this.emit", "try { window.__mixCloud && window.__mixCloud.heard(t); } catch (e) {} Log.add('學生', t); this.emit", '雲端：學生提到雲端就檢查')
    br = sub1(br, "this.emit({ serverContent: { inputTranscription: { text: t } } }); Log.add('學生', t); this.specOk(", "this.emit({ serverContent: { inputTranscription: { text: t } } }); Log.add('學生', t); try { window.__mixCloud && window.__mixCloud.heard(t); } catch (e) {} this.specOk(", '雲端：學生提到雲端就檢查（搶先回答路徑）')
    br = sub1(br, "Log.add('工具', b.name + '（上課紀錄）'); return; }",
              "Log.add('工具', b.name + '（上課紀錄）'); return; } if (window.__mixCloud && window.__mixCloud.own(b.name)) { T.curTools.push({ id: b.id, name: b.name, input: b.input || {}, p: window.__mixCloud.call(b.name, b.input || {}) }); Log.add('工具', b.name + '（雲端）'); return; }", '雲端：讀檔在這裡處理')
    # cloud_look 回傳「文字＋圖」陣列（老師看講義那一頁的原圖），工具結果不能一律轉成字串
    br = sub1(br, "content: String(outs[i] || 'ok').slice(0, 9000) })));",
              "content: Array.isArray(outs[i]) ? outs[i] : String(outs[i] || 'ok').slice(0, 9000) })));", '雲端：看圖工具回傳圖片')
    return br


def lesson_hooks(br):
    """上課紀錄＋精華影片（mixa/lessons.js，Richard 12/20）：記學生說的話、老師判斷下課的 end_lesson 工具、關語音只存檔（暫停不算下課）；
    精華版配音要用 bridge 裡的千問念稿（QTTS），所以把它借給 lessons.js。要在 learner_hooks 之後跑（錨點是它插的字）。"""
    br = sub1(br, "window.__mixBr = { claude: o => claude(o), HAIKU, log: (a, b) => Log.add(a, b) };",
              "window.__mixBr = { claude: o => claude(o), HAIKU, log: (a, b) => Log.add(a, b), qtts: () => QTTS, qwReady: () => QW.ready() };", '上課紀錄：借千問念稿')
    br = sub1(br, "try { window.__mixLearner && window.__mixLearner.turn(T, G.hist); } catch (e) {}",
              "try { window.__mixLearner && window.__mixLearner.turn(T, G.hist); } catch (e) {} try { window.__mixLesson && window.__mixLesson.turn(T, G.hist); } catch (e) {}", '上課紀錄：記學生的話')
    br = sub1(br, "if (window.__mixLearner) this.tools = this.tools.concat(window.__mixLearner.tools());",
              "if (window.__mixLearner) this.tools = this.tools.concat(window.__mixLearner.tools()); if (window.__mixLesson) this.tools = this.tools.concat(window.__mixLesson.tools());", '上課紀錄：end_lesson 工具')
    br = sub1(br, "Log.add('工具', b.name + '（學習檔案）'); return; }",
              "Log.add('工具', b.name + '（學習檔案）'); return; } if (window.__mixLesson && window.__mixLesson.own(b.name)) { T.curTools.push({ id: b.id, name: b.name, input: b.input || {}, p: window.__mixLesson.call(b.name, b.input || {}) }); Log.add('工具', b.name + '（上課紀錄）'); return; }", '上課紀錄：end_lesson 在這裡處理')
    br = sub1(br, "try { window.__mixLearner && window.__mixLearner.flush('下課'); } catch (e) {}",
              "try { window.__mixLearner && window.__mixLearner.flush('下課'); } catch (e) {} try { window.__mixLesson && window.__mixLesson.end('下課'); } catch (e) {}", '上課紀錄：下課')
    return br


def resume_hooks(br):
    """左側課程標籤接著上次上（mixa/resume.js，Richard 12/20）：老師的提示詞多一段「目前標籤＋上次上到哪」，每回合記進度。要在 cloud_hooks 之後跑。"""
    br = sub1(br, "(window.__mixCloud ? window.__mixCloud.block() : '')",
              "(window.__mixCloud ? window.__mixCloud.block() : '') + (window.__mixResume ? window.__mixResume.block() : '')", '接續：目前標籤與進度放進提示詞')
    br = sub1(br, "try { window.__mixLearner && window.__mixLearner.turn(T, G.hist); } catch (e) {}",
              "try { window.__mixLearner && window.__mixLearner.turn(T, G.hist); } catch (e) {} try { window.__mixResume && window.__mixResume.turn(T, G.hist); } catch (e) {}", '接續：每回合記進度')
    br = sub1(br, "if (b.name === 'show') try { window.__mixLearner && window.__mixLearner.show(b.input); } catch (e) {}",
              "if (b.name === 'show') try { window.__mixLearner && window.__mixLearner.show(b.input); window.__mixResume && window.__mixResume.show(b.input); } catch (e) {}", '接續：記畫了什麼')
    br = sub1(br, "try { window.__mixLearner && window.__mixLearner.flush('下課'); } catch (e) {}",
              "try { window.__mixLearner && window.__mixLearner.flush('下課'); } catch (e) {} try { window.__mixResume && window.__mixResume.reset(); } catch (e) {}", '接續：下課換新快照')
    return br


def resume_app(s):
    """App 端的根因修正（mixa/resume.js 開頭有完整說明）：
    1. 打開 App 時左側停在上次的標籤（以前 cur 只存不讀）；但不當成這堂課的科目（12/20 晚：會蓋過學生新說的主題），點標籤或說接著上次才算。
    2. 點標籤：V15 切到這一科；上課中請老師說上次學到哪再接著教；還沒上課就排好這句，按麥克風（或打字）時第一個送出。
    3. topic 換標籤時，回給老師的不再只是 'ok'，而是這個標籤上次的進度。"""
    s = sub1(s, "const V15={on:true,n:0,busy:0,conns:0,beta:!!window.__v15beta};window.__v15=V15;",
             "const V15={on:true,n:0,busy:0,conns:0,beta:!!window.__v15beta};window.__v15=V15;try{const ci=localStorage.getItem('ntut_cur')||'';if(!cur&&ci&&localStorage.getItem('mixa_resume_off')!=='1'){cur=cats.find(c=>c.id===ci)||null;if(cur)setTimeout(()=>{try{renderRail();}catch(e){}},0);}}catch(e){}", '接續：打開 App 停在上次的標籤（不當成這堂課的科目，V15.subj 等學生說或點標籤才設）')
    s = sub1(s, "function pickCat(id){const c=cats.find(x=>x.id===id);if(!c)return;if(cur&&cur.id===id)return;cur=c;store.set('cur',id);renderRail();const r=rec(id);Board.load(r.ops);\n  if(live)sendText('（我點了左側的「'+c.name+'」）請用 topic 切到「'+c.name+'」，簡短說我們上次學到哪，然後接著帶我。');}",
             "function pickCat(id){const c=cats.find(x=>x.id===id);if(!c)return;if(cur&&cur.id===id)return;/* 點之前正在講的那句先記到原本的標籤（以前等插話才記，會記到新標籤）*/if(live&&cur)try{pushHist();capU='';capM='';capMr='';}catch(e){}cur=c;store.set('cur',id);renderRail();const r=rec(id);Board.load(r.ops);\n  try{const V15=window.__v15||{};if(V15.subj!==c.name){V15.cov=[];V15.packs=[];V15.lastImg=null;V15.route=null;}V15.subj=c.name;V15.tpName=c.name;V15.stuSince=false;window.__mixResume&&__mixResume.picked(c);}catch(e){}\n  const ask='（我點了左側的「'+c.name+'」標籤，要接著上次繼續上）先用一兩句說我們上次學到哪，然後直接接著教下一步。';if(live)sendText(ask);else{pending=ask;try{hint('按麥克風或打字，從上次接著上「'+c.name+'」');}catch(e){}}}",
             '接續：點標籤接著上')
    s = sub1(s, "function sendText(t){try{GT.userText();}catch(e){}window.__stuTx=t;if(!wantLive){pending=t;start();return;}",
             "function sendText(t){try{GT.userText();}catch(e){}window.__stuTx=t;if(!wantLive){pending=(pending&&pending!==t&&/^（我點了左側/.test(pending)?pending+'\\n':'')+t;start();return;}", '接續：點標籤後第一句一起送')
    s = sub1(s, "if(sj)topicTool(a);try{V15.plan(V15.tpName||sj,(V15.stu||{}).x);}catch(e){}}catch(e){console.warn('[v15] topic',e);}return {id:fc.id,name:fc.name,response:LSG('v15_nb_off')?{result:'ok'}:{result:'ok',scheduling:'SILENT'}};}",
             "if(sj){const pc=cur&&cur.id;topicTool(a);try{if(window.__mixResume&&cur&&(cur.id!==pc||!__mixResume.armed())){__mixResume.picked(cur,1);tres=__mixResume.ctx();}}catch(e){}}try{V15.plan(V15.tpName||sj,(V15.stu||{}).x);}catch(e){}}catch(e){console.warn('[v15] topic',e);}const tr=tres?'ok。'+tres:'ok';return {id:fc.id,name:fc.name,response:LSG('v15_nb_off')?{result:tr}:{result:tr,scheduling:'SILENT'}};}",
             '接續：換標籤時告訴老師上次的進度')
    # 12/20 晚：tres 原本宣告在 try 裡、在外面用 → ReferenceError，整批工具回覆丟掉，老師呼叫 topic 的那回合卡住
    s = sub1(s, "if(fc.name==='topic'){try{const sj=String(a.subject||'').trim();",
             "if(fc.name==='topic'){let tres='';try{const sj=String(a.subject||'').trim();", '接續：tres 宣告在 try 外')
    # 12/20 晚：上課中換標籤，新標籤的空白畫板會跳出首頁（今天想搞懂什麼），分鏡看到首頁就收起 → 上課到一半回首頁。分鏡正在播時換標籤不顯示首頁
    s = sub1(s, "if(changed){Board.load(rec(c.id).ops);Board.run('clear');}",
             "if(changed){const mxS=!!(window.__mixShowing&&window.__mixShowing());Board.load(rec(c.id).ops);Board.run('clear');if(mxS){try{Idle.hide();}catch(e){}setTimeout(()=>{try{if(window.__mixShowing&&window.__mixShowing())Idle.hide();}catch(e){}},450);}}", '換標籤時分鏡在播就不回首頁')
    # 雲端同步（mixa/resume.js 跟著學習檔案同步）：別台有、這台沒有的標籤補進左側；這台刪掉的標籤記下來，別台不再補回
    # 擋換科目的規則（學生上次換主題後沒開口就不准換）是防老師自己亂換；程式依學生的話判斷的科目（autotopic-）不受它擋。
    # 12/20 晚紀錄：學生說「教我竹枝詞」的搶先回答回合還沒送出聽寫，判斷出的新科目被擋，留在上次的資料結構
    s = sub1(s, "if(V15.beta&&sj&&V15.subj&&sj!==V15.subj&&!V15.stuSince&&LSG('v15_topicgate')!=='0'){",
             "if(V15.beta&&sj&&V15.subj&&sj!==V15.subj&&!V15.stuSince&&!/^autotopic-/.test(String(fc.id||''))&&LSG('v15_topicgate')!=='0'){", '接續：程式判斷的科目不被擋')
    s = sub1(s, "window.__qpick=function(id){pickCat(id);};",
             "window.__qpick=function(id){pickCat(id);};window.__qaddCat=function(n,g){n=String(n||'').trim();if(!n||cats.some(c=>c.name===n))return;cats.push({id:'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),name:n,glyph:g||Array.from(n)[0],kb:null});saveCats();try{renderRail();}catch(e){}};", '接續：雲端補回標籤')
    s = sub1(s, "const go=()=>{cats=cats.filter(x=>x!==c);saveCats();", "const go=()=>{cats=cats.filter(x=>x!==c);saveCats();try{window.__mixResume&&__mixResume.gone(c.name);}catch(e){}", '接續：刪標籤記下來')
    return s


def report_fix(s):
    """檢測報告（12/20 Richard 貼的報告「你說了 0 句」、看不到開口秒數）：MIX A 的對話走語音橋（bridge），App 那邊的計數沒被叫到；
    對話事件只留 80 筆（約 2 分鐘），出問題的時段早就被洗掉。報告加上語音橋自己的統計與紀錄，事件改留 300 筆。"""
    s = sub1(s, "+'）：\\n'+__ev.text():'');};",
             "+'）：\\n'+__ev.text():'')+(window.__triReport?'\\n\\n'+__triReport():'');};", '報告：加語音橋紀錄')
    s = sub1(s, "const E={add(k,t){a.push([Date.now(),k,String(t||'').slice(0,70)]);if(a.length>80)a=a.slice(-80);save();},",
             "const E={add(k,t){a.push([Date.now(),k,String(t||'').slice(0,70)]);if(a.length>300)a=a.slice(-300);save();},", '報告：事件留 300 筆')
    s = sub1(s, "localStorage.setItem('ntut_ev',JSON.stringify(a.slice(-80)))", "localStorage.setItem('ntut_ev',JSON.stringify(a.slice(-300)))", '報告：事件存 300 筆')
    # 12/28：自己取消的（他還在說、用不到了）不算逾時；開頭「你說了 2 句」是舊路線的計數，走語音橋時不寫
    s = sub1(s, "l:lab(o),ok:ok?1:0,", "l:lab(o),ok:ok===2?2:ok?1:0,", '報告：取消另外記')
    s = sub1(s, "e.l+(ok?' 成功 ':' 失敗 ')", "e.l+(ok===2?' 取消 ':ok?' 成功 ':' 失敗 ')", '報告：取消的字')
    s = sub1(s, "const ok=L.filter(e=>e.ok),av=", "const ok=L.filter(e=>e.ok===1),cn=L.filter(e=>e.ok===2).length,av=", '報告：成功不含取消')
    s = sub1(s, "+ok.length+' 次、成功的平均 '", "+ok.length+' 次、'+(cn?'不用了先取消 '+cn+' 次、':'')+'成功的平均 '", '報告：取消次數')
    s = sub1(s, "+(e.ok?'成功':'失敗')+'｜'+e.s", "+(e.ok===2?'取消':e.ok?'成功':'失敗')+'｜'+e.s", '報告：清單的字')
    s = sub1(s, "const r=await call0(o);if(/haiku/.test(String(r&&r.model||'')))HK.add(o,t0,true,r.truncated?'內容被截斷':'');return r;}catch(e){if(/haiku/.test(String(o&&o.m||'')))HK.add(o,t0,false,String(e&&e.message||e));throw e;}",
             "const r=await call0(o);if(/haiku/.test(String(r&&r.model||'')))HK.add(o,t0,o.meta&&o.meta.aborted?2:true,o.meta&&o.meta.aborted?'他還在說，或用不到了':r.truncated?'內容被截斷':'');return r;}catch(e){if(/haiku/.test(String(o&&o.m||'')))HK.add(o,t0,o.meta&&o.meta.aborted?2:false,o.meta&&o.meta.aborted?'他還在說，或用不到了':String(e&&e.message||e));throw e;}", '報告：取消不寫逾時')
    s = sub1(s, "return '本堂課檢測報告（開啟網頁後 '+mins+' 分鐘）\\n・你說了 '", "if(window.__triReport&&/\\[學生\\]/.test(((window.__triLog||{}).lines||[]).join('\\n')))return '本堂課檢測報告（開啟網頁後 '+mins+' 分鐘）\\n'+(window.__mixSrc?window.__mixSrc():'')+'・說了幾句、等多久、被打斷幾次，看下面「語音橋」那一段';return '本堂課檢測報告（開啟網頁後 '+mins+' 分鐘）\\n・你說了 '", '報告：開頭句數')
    s = sub1(s, "text(){return a.slice(-60).map(", "text(){return a.slice(-300).map(", '報告：事件顯示 300 筆')
    return s


def variant_fix(s):
    """12/20 晚兩個測試版（mixa-s.html／mixa-h.html，window.__mixVar）要的 call0 小改；正式版沒有 __mixVar，行為不變。
    A 版：先接話的請求（task sback）不思考（Sonnet 5.5 只能用 between_tools 關），寫完一句就停（meta.abort）。
    （B 版全部 Haiku 12/20 試過後放棄）"""
    s = sub1(s, "const ac=timeout?new AbortController():null,tmo=ac?setTimeout(()=>ac.abort(),timeout):0;",
             "const ac=timeout?new AbortController():null,tmo=ac?setTimeout(()=>ac.abort(),timeout):0;if(meta&&ac)meta.abort=()=>{try{ac.abort();}catch(e){}};", '測試版 A：接話寫完就停')
    s = sub1(s, "else if(/sonnet-5-5/.test(m)&&task==='draw'&&", "else if(/sonnet-5-5/.test(m)&&(task==='sback'||task==='sbdraw'||task==='sbwarm'))body.thinking={type:'between_tools'};else if(/sonnet-5-5/.test(m)&&task==='draw'&&", '測試版 A：接話不思考')
    return s


def soft_stop(s):
    """12/30 Richard：講到一半硬切掉。停下（插話、暫停）時以前直接跳到新的位置、只留千分之三秒的尾巴，聽起來像被剪斷，還會喀一聲。
    現在：停的那一刻，舊的聲音照常往下播，60 毫秒內平滑變小；位置和計時當場就停，不影響插話速度和換圖。"""
    s = sub1(s, "registerProcessor('tutor-play',TutorPlay);", "registerProcessor('tutor-play',TutorPlay);", '柔停：播放器在')
    s = sub1(s, "  note(on){if(on===this.on)return;this.on=on;", "  soft(){if(this.st===2&&this.g>0&&!this.hold){this.fr=this.r;this.fw=this.w;this.fk=0;this.fg=this.g;this.last=0;}}\n  fade(o){if(this.fr===undefined)return;const T=sampleRate*0.06,N=this.N,b=this.b,step=this.sr/sampleRate*this.pr;for(let i=0;i<o.length;i++){if(this.fk>=T||this.fr+2>=this.fw){this.fr=undefined;return;}const k=Math.floor(this.fr),f=this.fr-k,x=b[k%N]*(1-f)+b[(k+1)%N]*f;o[i]+=x*this.fg*(0.5+0.5*Math.cos(Math.PI*this.fk/T))*(this.dg===undefined?1:this.dg);this.fr+=step;this.fk++;}}\n  note(on){if(on===this.on)return;this.on=on;", '柔停：函式')
    s = sub1(s, "else if(m.t==='flush'){this.hold=false;", "else if(m.t==='flush'){this.soft();this.hold=false;", '柔停：清空')
    s = sub1(s, "else if(m.t==='hold'){if(m.on&&!this.hold){", "else if(m.t==='hold'){if(m.on&&!this.hold){this.soft();", '柔停：停住')
    s = sub1(s, "this.last*=0.985;o[i]=this.last;}this.g=0;if(!this.hz)", "this.last*=0.985;o[i]=this.last;}this.fade(o);this.g=0;if(!this.hz)", '柔停：停住時')
    s = sub1(s, "    this.r=r;if(currentTime-(this.pt||0)>=0.04", "    this.fade(o);this.r=r;if(currentTime-(this.pt||0)>=0.04", '柔停：清空後')
    return s

def sync_clock(s):
    """12/22 Richard：連續講久了聲音和畫面對不上。換格要跟喇叭真的播到的位置，不能用算的：
    播放器每 40 毫秒回報播到第幾個取樣，換算回「原本聲音」的毫秒數（語速加快時播放器會壓縮，長度不同），給語音橋的 cueFire 用。"""
    s = sub1(s, "this.r=r;const bf=(w-r)/this.sr;", "this.r=r;if(currentTime-(this.pt||0)>=0.04&&(r!==this.pr0||this.mv)){this.mv=r!==this.pr0;this.pt=currentTime;this.pr0=r;this.port.postMessage({t:'pos',r,mv:this.mv,ep:this.ep||0});}const bf=(w-r)/this.sr;", '播放位置：回報')
    s = sub1(s, "else if(m.t==='flush'){this.r=this.w;", "else if(m.t==='flush'){this.ep=m.ep||0;this.r=this.w;", '播放位置：清空')
    s = sub1(s, "const pr=()=>(1);\n", """const pr=()=>(1);
  /* seg：每次送進播放器的一段 [原本聲音累計毫秒, 播放器累計取樣]；pos：播放器回報的位置＋回報時刻（中間用時間補） */
  let inMs=0,outN=0,seg=[[0,0]],pos=0,posT=0,ep=0,moving=false;
  const posNow=()=>{const p=pos+(moving?Math.min(120,performance.now()-posT)*24:0);return Math.min(p,outN);};
  const clkIn=n=>{inMs+=n/24;},clkOut=n=>{outN+=n;seg.push([inMs,outN]);if(seg.length>4000)seg.splice(0,1500);};
  window.__playClk={ok:()=>ok&&!!node,epoch:()=>ep,pushed:()=>inMs,rate:()=>TStretch.rate(),left:()=>Math.max(0,(outN-posNow())/24),
    played:()=>{const p=posNow();let a=0,b=seg.length-1;if(p>=seg[b][1])return seg[b][0];while(b-a>1){const m=(a+b)>>1;if(seg[m][1]<=p)a=m;else b=m;}const A=seg[a],B=seg[b];return A[0]+(B[0]-A[0])*Math.max(0,p-A[1])/Math.max(1,B[1]-A[1]);}};
""", '播放位置：時鐘')
    s = sub1(s, "node.port.onmessage=e=>{const m=e.data;if(m.t==='on')", "inMs=0;outN=0;seg=[[0,0]];pos=0;moving=false;ep++;{const n0=node,e0=ep;n0.port.postMessage({t:'flush',ep:e0});}\n      node.port.onmessage=e=>{const m=e.data;if(m.t==='pos'){if(m.ep===ep){moving=m.mv;pos=m.r;posT=performance.now();}return;}if(m.t==='on')", '播放位置：接收')
    s = sub1(s, "let g=f;try{g=TStretch.run(f);}catch(e){g=f;}if(!g.length){on=true;setAI(true);return;}", "let g=f;try{g=TStretch.run(f);}catch(e){g=f;}clkIn(n);if(!g.length){on=true;setAI(true);return;}clkOut(g.length);", '播放位置：送進')
    s = sub1(s, "if(t&&t.length)node.port.postMessage({t:'push',d:t,", "if(t&&t.length)clkOut(t.length);if(t&&t.length)node.port.postMessage({t:'push',d:t,", '播放位置：尾巴')
    s = sub1(s, "if(node)node.port.postMessage({t:'flush'});on=false;", "ep++;seg.push([inMs,outN]);pos=outN;moving=false;if(node)node.port.postMessage({t:'flush',ep});on=false;", '播放位置：清空')
    # 停住（mixa_hold）：聽到你開口先停住不丟掉；是咳嗽或雜音就從停住前 0.25 秒接著播，不用重新想
    s = sub1(s, "process(_,outs){const o=outs[0][0];if(!o)return true;", "process(_,outs){const o=outs[0][0];if(!o)return true;if(this.hold){for(let i=0;i<o.length;i++){this.last*=0.985;o[i]=this.last;}this.g=0;if(!this.hz){this.hz=true;this.mv=false;this.pr0=this.r;this.port.postMessage({t:'pos',r:this.r,mv:false,ep:this.ep||0});}return true;}", '停住：不往前播')
    s = sub1(s, "else if(m.t==='flush'){this.ep=m.ep||0;", "else if(m.t==='hold'){if(m.on&&!this.hold){const b=Math.min(6000,Math.floor(this.r-(this.fl||0)));if(b>0&&this.w-this.r+b+8<this.N)this.r-=b;this.hz=false;}this.hold=!!m.on;this.lastPush=currentTime;}\n      else if(m.t==='flush'){this.hold=false;this.fl=this.w;this.ep=m.ep||0;", '停住：訊息')
    s = sub1(s, "    duck(g){if(node)node.port.postMessage({t:'duck',g});},", "    duck(g){if(node)node.port.postMessage({t:'duck',g});},\n    hold(on){if(!node||!ok)return false;node.port.postMessage({t:'hold',on:!!on});return true;},", '停住：開關')
    return s


def mic_guard(s):
    """12/22 夜：上課中接上或拔掉耳機、來電、鬧鐘、別的 App 搶走麥克風之後，老師從此聽不到或沒聲音，畫面還顯示聆聽中。
    根因：麥克風只在開始上課時打開一次、播放器也只啟動一次；系統把它們關掉後沒有任何程式在看。這裡每 0.5 秒看一次，斷了自己接回來。
    localStorage mixa_mickeep=0 關。"""
    js = r"""const MicKeep=(()=>{let iv=0,busy=false,n=0,nextT=0,sus=0,susTold=false,mut=0,mutTold=false,lost=0;
  const now=()=>performance.now(),quiet=()=>{try{return !!(window.__quiet&&__quiet.on);}catch(e){return false;}},say=(t,ms)=>{try{window.__triHint&&window.__triHint(t,ms);}catch(e){}},
    log=(t,b)=>{try{Ev.add('麥克風',t);}catch(e){}try{window.__mixBr.log('麥克風',t);}catch(e){}};
  const ask=async()=>{const id=store.get('mic','');try{return await navigator.mediaDevices.getUserMedia({audio:{deviceId:id?{exact:id}:undefined,echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});}
    catch(e){if(e.name==='OverconstrainedError'||e.name==='NotFoundError')return await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});throw e;}};
  async function reopen(){if(busy)return;busy=true;const my=actx;
    try{const st=await ask();if(!wantLive||actx!==my||!my||quiet()){st.getTracks().forEach(t=>t.stop());return;}
      const node=my.createMediaStreamSource(st);try{srcN&&srcN.disconnect();}catch(e){}stream=st;srcN=node;node.connect(proc);log('斷掉 '+((now()-lost)/1000).toFixed(1)+' 秒後接回來了');say('麥克風接回來了，可以繼續說',2500);n=0;lost=0;}
    catch(e){n++;nextT=now()+Math.min(8000,500*Math.pow(2,n));if(n===1||n%5===0)log('接不回來（'+e.name+'），再試',true);if(n>=2)say(e.name==='NotAllowedError'?'麥克風被關掉了，請重新允許':'麥克風被別的程式用走了，正在等它還回來',9000);}
    finally{busy=false;}}
  /* 上課中只聽不碰畫面，平板幾分鐘就自己關螢幕，聲音跟著停（App 殼有擋，網頁版沒有）。上課時請瀏覽器不要關，下課就放掉 */
  let wl=null,wlB=false,wlT=0;const wake=async on=>{if(wlB||!navigator.wakeLock||!!wl===on||(on&&now()<wlT))return;wlB=true;try{if(on){const w=await navigator.wakeLock.request('screen');wl=w;w.addEventListener('release',()=>{if(wl===w)wl=null;});}else{const w=wl;wl=null;await w.release();}}catch(e){wlT=now()+60000;}wlB=false;};
  function tick(){if(!wantLive||!actx){if(wlB)return;if(wl)wake(false);clearInterval(iv);iv=0;return;}if(document.hidden)return;wake(true);
    if(actx.state!=='running'&&actx.state!=='closed'){if(!sus){sus=now();log('聲音被系統暫停（'+actx.state+'）',true);}try{const p=actx.resume();p&&p.catch&&p.catch(()=>{});}catch(e){}if(now()-sus>2000&&!susTold){susTold=true;say('聲音被系統暫停了，點一下畫面就會繼續',20000);}}
    else if(sus){const gap=now()-sus;log('聲音恢復了（停了 '+(gap/1000).toFixed(1)+' 秒）');try{const L=window.__triLive;if(L&&L.playEnd>sus)L.playEnd+=gap;}catch(e){}if(susTold)say('',1);sus=0;susTold=false;}
    if(quiet()||!proc||!stream)return;const t=stream.getAudioTracks()[0];if(!t)return;
    if(t.readyState==='ended'){if(!lost){lost=now();log('麥克風斷了',true);}if(now()>=nextT)reopen();}
    else if(t.muted){if(!mut)mut=now();else if(now()-mut>1500&&!mutTold){mutTold=true;log('系統把麥克風靜音了',true);say('麥克風被別的程式用走了，結束後會自動接回來',20000);}}
    else{if(mutTold){log('麥克風恢復了');say('麥克風接回來了，可以繼續說',2500);}mut=0;mutTold=false;}}
  addEventListener('pointerdown',()=>{if(wantLive&&actx&&actx.state!=='running'&&actx.state!=='closed')try{actx.resume();}catch(e){}},true);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&wantLive)setTimeout(tick,60);});
  /* 打字上課換回用說的：這堂課開過麥克風就由看守接回來 */
  window.__micBack=()=>{if(!iv||!wantLive||!actx||!proc||!stream||proc.context!==actx)return false;nextT=0;setTimeout(tick,30);return true;};
  return {on(){let off=false;try{off=localStorage.getItem('mixa_mickeep')==='0';}catch(e){}if(off)return;clearInterval(iv);n=0;nextT=0;sus=0;susTold=false;mut=0;mutTold=false;lost=0;iv=setInterval(tick,500);}};})();
"""
    # 12/23 根因：按下麥克風到聽寫連上（約 1～2 秒，網路慢更久）之間說的話，程式有先收著（Pre），但 v15 自己的連線流程忘了把它送出去，
    # 整段丟掉；畫面卻寫「可以直接開始說」。現在連上就先補送，再接著送即時的聲音。另外小聲說話以前不會開始收，改成一按下就收（最多 10 秒）。
    s = sub1(s, "try{GT.ready();}catch(e){}live=true;setupOK=true;", "try{GT.ready();}catch(e){}live=true;try{const n=Pre.flush();if(n)Ev.add('麥克風','補送連線前說的 '+(n/10).toFixed(1)+' 秒');}catch(e){}setupOK=true;", '連線前說的話補送')
    s = sub1(s, "if(!on){if(!(peak>0.03)){", "if(!on){if(!(peak>=0)){", '連線前：一按下就開始收')
    s = sub1(s, "async function openMic(){", js + "async function openMic(){", '麥克風看守')
    return sub1(s, "try{Ev.add('語音鍵','麥克風開了');}catch(e){}", "MicKeep.on();try{Ev.add('語音鍵','麥克風開了');}catch(e){}", '麥克風看守：啟動')


def sonnet56(s):
    """12/22 Richard：思考用的 Sonnet 換 5.6（正式版 mixa.html 與 app-*.html；主線 index.html、舊版頁面不動）。
    5.5 只留在價目表裡，給 A 測試版的「接話」用（5.6 不能關思考，接話要不思考才夠快）。設定裡以前選 5.5 的自動當成 5.6。"""
    s = s.replace('claude-sonnet-5-5', 'claude-sonnet-5-6').replace('Sonnet 5.5', 'Sonnet 5.6')
    s = sub1(s, "'claude-sonnet-5-6':{n:'Sonnet 5.6',i:2,o:10,cr:0.20},", "'claude-sonnet-5-6':{n:'Sonnet 5.6',i:2,o:10,cr:0.20},'claude-sonnet-5-5':{n:'Sonnet 5.5',i:2,o:10,cr:0.20},", 'Sonnet 5.6：價目表')
    s = sub1(s, "if(set==='claude-opus-5-5')set=", "if(set==='claude-opus-5-5'||set==='claude-sonnet-5-5')set=", 'Sonnet 5.6：舊設定')
    s = sub1(s, "else if(/sonnet/.test(m)&&task==='draw'&&", "else if(/sonnet-5-5/.test(m)&&task==='draw'&&", 'Sonnet 5.6：畫圖不送 between_tools')
    # 無語音文字老師：同一句話來回呼叫工具時系統提示要固定（裡面有現在時間、待辦），不然 5.6 會拒收前面的思考；思考也算輸出，上限放寬
    s = sub1(s, "const m=MODEL(t,img);let say='';", "const m=MODEL(t,img),sys0=TSYS()+'\\n'+ctx();let say='';", 'Sonnet 5.6：文字老師系統提示')
    s = sub1(s, "max_tokens:900,output_config:{effort:'low'},system:[{type:'text',text:TSYS()+'\\n'+ctx(),", "max_tokens:2500,output_config:{effort:'low'},system:[{type:'text',text:sys0,", 'Sonnet 5.6：文字老師固定提示')
    return s


def usage_fix(s):
    """12/20 降費用：Claude.call 接受分段的系統提示詞（分鏡把不變的部分單獨快取）；每次呼叫按用途記下用量（輸出、估計思考），給檢測報告看。"""
    s = sub1(s, "system:[{type:'text',text:system,cache_control:{type:'ephemeral'}}],messages,output_config:{effort:effort||'low'}};",
             "system:Array.isArray(system)?system:[{type:'text',text:system,cache_control:{type:'ephemeral'}}],messages,output_config:{effort:effort||'low'}};", '用量：分段系統提示詞')
    s = sub1(s, "if(r.ok&&onText&&r.body&&/event-stream/.test(r.headers.get('content-type')||'')){try{return await sse(r,onText,m);}finally{clearTimeout(tmo);}}",
             "if(r.ok&&onText&&r.body&&/event-stream/.test(r.headers.get('content-type')||'')){try{const sr=await sse(r,onText,m);try{window.__useTap&&__useTap(task,m,sr&&sr.usage,sr&&sr.text);}catch(e){}return sr;}finally{clearTimeout(tmo);}}", '用量：串流記一筆')
    s = sub1(s, "addUsage(m,j&&j.usage);\n      if(j.stop_reason==='refusal')", "addUsage(m,j&&j.usage);try{window.__useTap&&__useTap(task,m,j&&j.usage,(j.content||[]).filter(b=>b.type==='text').map(b=>b.text).join(''));}catch(e){}\n      if(j.stop_reason==='refusal')", '用量：一般記一筆')
    s = sub1(s, "return {text,truncated:stop==='max_tokens'||!!err,model:m};}", "return {text,truncated:stop==='max_tokens'||!!err,model:m,usage};}", '用量：串流回傳 usage')
    # 12/20 第一格速度量測：每次呼叫可帶 meta，記送出、伺服器開始回應、思考開始／結束、第一個字的時間，給分鏡記「第一格」花在哪
    s = sub1(s, "async function call0({system,messages,max_tokens,effort,k,m,task,level,hint,timeout,onText}){",
             "async function call0({system,messages,max_tokens,effort,k,m,task,level,hint,timeout,onText,meta}){if(meta)meta.t0=performance.now();", '速度：call0 帶 meta')
    s = sub1(s, "max_tokens:max_tokens||6000", "max_tokens:max_tokens===0?0:(max_tokens||6000)", '速度：max_tokens 0 預熱快取')
    s = sub1(s, "try{const sr=await sse(r,onText,m);", "try{const sr=await sse(r,onText,m,meta);", '速度：sse 帶 meta')
    s = sub1(s, "async function sse(r,onText,m){", "async function sse(r,onText,m,meta){meta=meta||{};", '速度：sse 收 meta')
    s = sub1(s, "      if(j.type==='message_start'&&j.message&&j.message.usage)Object.assign(usage,j.message.usage);\n      else if(j.type==='content_block_delta'&&j.delta&&j.delta.type==='text_delta'&&j.delta.text){text+=j.delta.text;",
             "      if(j.type==='message_start'){meta.start=performance.now();if(j.message&&j.message.usage){Object.assign(usage,j.message.usage);meta.cr=usage.cache_read_input_tokens||0;meta.cw=usage.cache_creation_input_tokens||0;}}\n      else if(j.type==='content_block_start'&&j.content_block&&/thinking/.test(j.content_block.type||'')){if(!meta.th0)meta.th0=performance.now();meta.thIdx=j.index;}\n      else if(j.type==='content_block_stop'&&meta.thIdx===j.index&&!meta.th1)meta.th1=performance.now();\n      else if(j.type==='content_block_delta'&&j.delta&&j.delta.type==='text_delta'&&j.delta.text){if(!meta.tx0)meta.tx0=performance.now();text+=j.delta.text;", '速度：sse 記時間')
    return s


def haiku_think(s):
    s = sub1(s, 'const P=MODELS[m]||MODELS[', "const P=MODELS[window.__ntHS&&/sonnet/.test(m)?'claude-haiku-5-5':m]||MODELS[", 'Haiku 對照版：花費照 Haiku 算')
    s = sub1(s, "if(/haiku/.test(m)&&!window.__hkThink)body.thinking={type:'disabled'};", "if(/haiku/.test(m)&&(!window.__hkThink||task==='mxtalk')&&!(window.__hkOn&&/^(sbdraw|sbredo|sbwarm|figlist|mixkin|hkprep)$/.test(task||'')))body.thinking={type:'disabled'};", 'Haiku 上課要先想')
    # 混合上課開口那次被退（400）就改現寫；不要因此把整頁的 Haiku 都改成先想（開口會慢好幾秒）
    return sub1(s, "if(/haiku/.test(m)){if(!window.__hkThink){", "if(/haiku/.test(m)){if(task!=='mxtalk'&&!window.__hkThink){", '混合開口的 400 不影響整頁')


MIXON = """\n<script id="ntMixOn">try{if(sessionStorage.getItem('mixa_mix2')===null)sessionStorage.setItem('mixa_mix2',localStorage.getItem('nt_dev_mix')==='0'?'0':'1')}catch(e){}</script>"""


def page():
    s = mic_guard(sync_clock(sonnet56((ROOT / 'index.html').read_text(encoding='utf8'))))
    # 1/1 Richard：高等微積分被併進「微積分」標籤，標籤沒變、白板就不清。程度不同（高等…）不是同一科
    s = sub1(s, "function kbOf(name){const a=", "const catAdv=t=>/^(高等|高微)/.test(String(t||'').trim());\nfunction kbOf(name){if(catAdv(name))return null;const a=", '高等科目不併進一般科目')
    s = sub1(s, "pool.find(p=>{const q=catNorm(p);const a=", "pool.find(p=>{const q=catNorm(p);if(catAdv(n)!==catAdv(q))return false;const a=", '高等科目不併進一般科目（名稱比對）')
    # 外層頁面內嵌的 Kinema 換成最新的 engine/dist/kinema.js（Haiku 的元件說明、K.validate 要跟 iframe 裡畫圖的同一版；正式主線不動）
    spec2 = importlib.util.spec_from_file_location('v15_build', ROOT / 'v15' / 'build.py')
    v15b = importlib.util.module_from_spec(spec2); spec2.loader.exec_module(v15b)
    s = v15b.kinema_beta(s)
    # Haiku 上課測試版：講課、排階梯、備課、填圖要先想（adaptive），其他小工作照舊不想
    s = haiku_think(s)
    s = sub1(s, '<title>Note Things</title>', '<title>Note Things：MIX A 引擎</title>', '標題')
    hud = (ROOT / 'vcmp' / 'hud.js').read_text(encoding='utf8').replace('@@ENGINE@@', 'MIX A')
    br = vb.bridge_js('sb').replace("'語音對照 · '", "'MIX A · '").replace("'分鏡引擎＋'", "'MIX A＋'")
    # Beta 規則會把「後面的 Kinema 畫圖」改成 Sonnet；MIX A 的 kin 面板照計畫用 Haiku 填（Sonnet 已經在分鏡裡規劃好了），不要被改
    br = sub1(br, "if (b && !HKON() && /haiku|kfast/.test(b.model || '') && /actors/.test(JSON.stringify(b.system || ''))) {",
              "if (b && !HKON() && /haiku|kfast/.test(b.model || '') && /actors/.test(JSON.stringify(b.system || '')) && !/一段講解裡的一塊面板/.test(JSON.stringify(b.messages || ''))) {", 'kin 用 Haiku')
    # 語音靈敏版（vlab.html 那套：0.25 秒人聲即停、搶先回答、專有名詞提示、不轉簡＋念法修正、即時顯示聽到的字）也開在 MIX A（Richard 12/19 10:38）
    br = learner_hooks(br)
    br = lesson_hooks(br)
    br = cloud_hooks(br)
    br = resume_hooks(br)
    blk = '<script>window.__vlab=1;window.__mixFixed=1;window.__mixOnly=1;window.__mixSync=1;</script><script id="vcBridge">\n' + br + '\n</script><script id="vcHud">\n' + hud + '\n</script>'
    s = sub1(s, '<script id="ntQuota">', blk + '<script id="ntQuota">', '插入語音轉接')
    s = sub1(s, "const store={get(k,d){try{const v=localStorage.getItem('ntut_'+k);return v===null?d:v}catch(e){return d}}",
             "const store={get(k,d){try{const v=localStorage.getItem('ntut_'+k);if(k==='key'&&!v)return 'tri-bridge';return v===null?d:v}catch(e){return d}}", 'Gemini 金鑰')
    # 「沒問問題就接著教」改由 bridge 依分鏡的 ask 欄位與人聲偵測判斷（mixa_cont=0 才用回 App 原本那套）
    s = sub1(s, "setInterval(()=>{try{const now=Date.now();if((typeof aiOn!=='undefined'&&aiOn)||Player.busy()){C.busyT=now;return;}",
             "setInterval(()=>{try{const now=Date.now();if(window.__mixCont&&window.__mixCont())return;if((typeof aiOn!=='undefined'&&aiOn)||Player.busy()){C.busyT=now;return;}", '接著教交給 bridge')
    # 工具回覆後幾秒沒出聲，App 會送「動畫已經在播放了，直接回答」：同步時旁白在念、bridge 自己會接著教，這句會讓老師把同一段再講一次
    s = sub1(s, "if(!LSG('v15_nb_off')){const n0=spoke,", "if(!LSG('v15_nb_off')&&!(window.__mixCont&&window.__mixCont())){const n0=spoke,", '同步時不催回答')
    # 教法兩種（Richard 12/20，設定裡切換，localStorage mixa_teach）：化繁為簡（預設：先觀察與鋪陳，再命名與定義）／暴力破解（先給定理、直接拆解、直接結論、快速解題、連到相似觀念）
    # 老師提示詞、教學路線、深度模式每次呼叫都重算，所以用執行時的三元式，切換後下一句就生效。主線 index.html 不動。
    # 換深色／淺色：App 會重建畫板（Board.load(null)），畫板沒有 App 自己的圖就顯示待機畫面，MIX A 看到待機畫面就把分鏡收起來＝動畫被重置（12/20 Richard）。
    # 分鏡顯示中只換顏色（分鏡引擎自己收主題訊息換色），不重建畫板。
    s = sub1(s, "setTimeout(()=>{Board.load(null);Idle.draw(false);},300);",
             "setTimeout(()=>{if(window.__mixShowing&&window.__mixShowing())return;Board.load(null);Idle.draw(false);},300);", '換主題不重置分鏡')
    # 固定視角（12/20 Richard：拿掉「回到現在」，畫板不能拖動）：MIX A 的畫面是分鏡舞台蓋在畫板上，底下還留著舊的無限白板平移／縮放，
    # 手指一拖，底下的白板（和老師自己的圖、字）就被移走、看起來像文字消失，還跑出「回到現在」。現在使用者的拖曳、滾輪、雙指縮放都不動鏡頭，自動跟隨照舊。
    s = sub1(s, "function panBy(dx,dy){stop();", "function panBy(dx,dy){if(window.__mixFixed)return;stop();", '固定視角：不能拖')
    s = sub1(s, "function zoomAt(f,px,py){stop();", "function zoomAt(f,px,py){if(window.__mixFixed)return;stop();", '固定視角：不能縮放')
    s = sub1(s, "#cvNow{opacity:0;transform:translateX(8px);pointer-events:none}", "#cvNow{opacity:0;transform:translateX(8px);pointer-events:none}#cvNow,#cvNow.show,body #cvNow{display:none!important}", '拿掉回到現在')
    # 教學路線：同一科、3 分鐘內不重排；但上次排完之後學生說了要改方向（直接看例題、跳過、換另一個…）就一定重排
    # 12/20 稽核：以前的判斷字太寬（我想、我要、直接、例題、聽不懂…幾乎每句都中），每句話都觸發一次 Sonnet 重排、路線一直變。
    # 現在只認「換主題、改講別的、跳過、從頭、回到…」這種明確改方向；聽不懂、要例題、快慢由老師當場調整，不重排整條路線。（12/20 上課紀錄：老師每次 show 都順手呼叫 topic、章節名字每次都改一點，一分鐘重排四次，每次一個 Sonnet 呼叫）
    s = sub1(s, "if(V15.route&&V15.route.topic===topic&&!!V15.route.deep===dp)return;",
             "const rdir=!!(V15.route&&V15.stu&&V15.stu.t>V15.route.t&&/換(個|一個)?(主題|單元|章節?|題目|方向|內容|科目?)|改(講|教|成|學)|跳過|先(講|教|學)|不要(講|教)|回到|回去(講|教)|重新(講|教|開始)|從頭|(講|教|學)(別的|另一|其他)|換別的|下一(章|節|個主題|單元)/.test(String(V15.stu.x||'')));if(!rdir&&V15.route&&V15.route.topic===topic&&!!V15.route.deep===dp)return;if(!rdir&&V15.route&&!!V15.route.deep===dp&&String(V15.route.topic).split('：')[0]===String(topic).split('：')[0]&&Date.now()-V15.route.t<180000)return;if(rdir)log('程式','學生要求改方向，重排教學路線');", '教學路線不重複排；學生要求改方向時一定重排')
    # 12/22：有大綱就不另外排教學路線（mix-voice.js __mixPlanHold）
    s = sub1(s, "V15.plan=(topic,why)=>{if(!V15.beta||LSG('v15_route')==='0'||!ckey()||!topic)return;",
             "V15.plan=(topic,why)=>{if(!V15.beta||LSG('v15_route')==='0'||!ckey()||!topic)return;try{if(window.__mixPlanHold&&window.__mixPlanHold(topic,why))return;}catch(e){}", '有大綱不排路線')
    # 12/22：防重畫守門是擋「老師自己又叫一次畫圖」。學生開口的第一張圖（bridge firstDraw，id 以 fd 開頭）每回合只有一張、是程式送的，
    # 不能被當成重複丟掉（丟掉就要等 8 秒逾時、再叫大腦重畫）
    s = sub1(s, "const req=conv(a.request).slice(0,400);if(!req)", "const req=conv(a.request).slice(0,/^fd/.test(String(fc.id||''))?2600:400);if(!req)", '學生貼的題目不截斷')
    s = sub1(s, "if(V15.lastReq===req&&Date.now()-showT<8000)return", "const fd1=/^fd/.test(String(fc.id||''));if(!fd1&&V15.lastReq===req&&Date.now()-showT<8000)return", '第一張圖不擋：同一句')
    s = sub1(s, "if(V15.beta&&Date.now()-showT<2500&&!(((V15.stu||{}).t||0)>showT))", "if(!fd1&&V15.beta&&Date.now()-showT<2500&&!(((V15.stu||{}).t||0)>showT)&&!(LSG('mixa_sync')!=='0'&&window.__mixHub&&!V15.reqSame(req,V15.lastReq)))", '第一張圖不擋：太快')
    s = sub1(s, "if(V15.beta&&RG.on&&((RG.hold&&RG.hold.drop)||(!RG.prompted&&", "if(!fd1&&V15.beta&&RG.on&&((RG.hold&&RG.hold.drop)||(!RG.prompted&&", '第一張圖不擋：沒人問')
    # 12/22 夜：自動接著教（沒人開口）時，下一段的要求常跟上一段很像（「講黃河的上游」「講黃河的下游」）。舊規則只看較短那句有沒有一半相同，
    # 就當成重複丟掉，還回報 ok → 老師以為教過了，那段既沒畫也沒聲音。語音同步時一段圖＝一段講解，所以改成兩句幾乎一樣（兩邊都 85% 以上相同）才擋
    s = sub1(s, "&&V15.reqSim(req,V15.lastReq)>=0.5))", "&&(LSG('mixa_sync')!=='0'&&window.__mixHub?V15.reqSame(req,V15.lastReq):V15.reqSim(req,V15.lastReq)>=0.5)))", '接著教不誤擋')
    s = sub1(s, "setTimeout(()=>rej(new Error('aec timeout')),2500);});", "setTimeout(()=>rej(new Error('aec timeout')),2500);});got.catch(()=>{});", '取消到一半時不要留下未處理的錯誤')
    # 12/22 夜：開課時科目判斷（約 1 秒）會重建底下的舊畫板，畫板是空的就叫出「今天想搞懂什麼？」；它晚 0.2 秒才出現，第一格剛好已經上來 → 首頁標題疊在後面，
    # 4 秒後分鏡以為回到首頁就把自己收掉，圖整個不見。上課中只要分鏡還在畫面上，就不准叫出首頁
    s = sub1(s, "show(){if(shown)return;try{if(window.__mixWaitOn&&window.__mixWaitOn())return;}catch(e){}", "show(){if(shown)return;try{if(window.__mixWaitOn&&window.__mixWaitOn())return;if(document.body.classList.contains('live')&&window.__mixShowing&&window.__mixShowing())return;}catch(e){}", '上課中不跳回首頁標題')
    s = sub1(s, "V15.reqSim=(a,b)=>{", "V15.reqSame=(a,b)=>{const f=t=>String(t||'').replace(/[\\s，。；：、,.;:]/g,'');a=f(a);b=f(b);if(!a||!b)return false;if(a===b)return true;if((a.match(/\\d+|[一二三四五六七八九十上中下左右正負]/g)||[]).join()!==(b.match(/\\d+|[一二三四五六七八九十上中下左右正負]/g)||[]).join())return false;const g=t=>{const o=new Set();for(let i=0;i+1<t.length;i++)o.add(t.slice(i,i+2));return o;};const A=g(a),B=g(b);let k=0;A.forEach(x=>{if(B.has(x))k++;});return k/Math.max(1,A.size,B.size)>=0.85;};\nV15.reqSim=(a,b)=>{", '幾乎一樣才算重複')
    # 簡轉繁表 S2T 宣告在 App 的 __main 函式裡面，語音 bridge 的 s2t() 找 window.S2T 找不到，就原樣放行 → 千問聽寫的簡體字直接顯示、送給老師（12/20 截圖「档案之类」）
    s = sub1(s, "let cats=store.getJ('cats',[]),cur=null;", "window.S2T=S2T;let cats=store.getJ('cats',[]),cur=null;", '簡轉繁表給語音 bridge 用')
    # 主題只留統一的淺色／深色：拿掉「舊版風格」收合與舊主題；存過舊主題的人退回深色
    s = sub1(s, "let theme=store.get('theme','ntd');",
             "let theme=store.get('theme','ntd');if(!/^nt/.test(theme))theme='ntd';", '舊主題退回深色')
    s = sub1(s, "  const sep=document.createElement('div');sep.className='ntSep';p.append(sep);\n", '', '拿掉舊版風格分隔線')
    s = sub1(s, "  const o=document.createElement('button');o.type='button';o.className='ntOld'", "  if(0){const o=document.createElement('button');o.type='button';o.className='ntOld'", '拿掉舊版風格按鈕')
    s = sub1(s, "renderThemes();};p.append(o);\n  if(open)THEMES.filter(t=>!isNt(t[0])).forEach(item);", "renderThemes();};p.append(o);}", '拿掉舊主題清單')
    s = teach_modes(s)
    s = mishear_fix(s)
    s = asr_aware(s)
    s = compute_lock(s)
    s = mic_sv(s)
    s = resume_app(s)
    s = report_fix(s)
    s = usage_fix(s)
    s = variant_fix(s)
    lp = (D / 'learner.js').read_text(encoding='utf8')
    if '</script' in lp:
        sys.exit('[mixa] learner.js 不可含 </script')
    dv = (D / 'drive.js').read_text(encoding='utf8').replace('@@GDRIVE_CID@@', GDRIVE_CID).replace('@@GDRIVE_PKEY@@', GDRIVE_PKEY).replace('@@GDRIVE_APPID@@', GDRIVE_APPID)
    if '</script' in lp or '</script' in dv:
        sys.exit('[mixa] learner.js／drive.js 不可含 </script')
    rs = (D / 'resume.js').read_text(encoding='utf8')
    if '</script' in rs:
        sys.exit('[mixa] resume.js 不可含 </script')
    s = sub1(s, '<script id="ntQuota">', '<script id="mxResume">\n' + rs + '\n</script><script id="ntQuota">', '課程標籤接續')
    s = sub1(s, '<script id="ntQuota">', '<script id="mxLearner">\n' + lp + '\n</script><script id="mxDrive">\n' + dv + '\n</script><script id="ntQuota">', '學習檔案')
    # 上課紀錄＋精華影片重播（mixa/lessons.js，Richard 12/20）
    ls = (D / 'lessons.js').read_text(encoding='utf8').replace('@@MP4MUX@@', 'mixa/' + versioned(D / 'lib' / 'mp4-muxer.js', 'mp4-muxer'))   # 存成影片才載入
    if '</script' in ls:
        sys.exit('[mixa] lessons.js 不可含 </script')
    s = sub1(s, '<script id="ntQuota">', '<script id="mxLessons">\n' + ls + '\n</script><script id="ntQuota">', '上課紀錄')
    s = route_fix(s)
    # 雲端空間（mixa/cloud.js，Richard 12/20）：每個帳號在伺服器 R2 一個資料夾；講義、文件、照片上傳，學習檔案和上課紀錄自動同步
    cl = (D / 'cloud.js').read_text(encoding='utf8')
    if '</script' in cl:
        sys.exit('[mixa] cloud.js 不可含 </script')
    s = sub1(s, '<script id="ntQuota">', '<script id="mxCloudJs">\n' + cl + '\n</script><script id="ntQuota">', '雲端空間')
    # 文字辨識（mixa/ocr.js，Richard 12/20）：雲端的照片、掃描版 PDF 上傳後辨識一次（伺服器 /ocr，千問），老師只讀文字、需要才看那一頁的圖
    oc = (D / 'ocr.js').read_text(encoding='utf8')
    if '</script' in oc:
        sys.exit('[mixa] ocr.js 不可含 </script')
    s = sub1(s, '<script id="ntQuota">', '<script id="mxOcr">\n' + oc + '\n</script><script id="ntQuota">', '文字辨識')
    # 平板 App 上傳講義時，原檔一起存到雲端（設定可關）
    s = sub1(s, "return {take,pill,kind,pdfLib,office};})();", "return {take,pill,kind,pdfLib,office};})();window.__Up=Up;", '雲端讀 PDF／Office 文字用')
    s = sub1(s, "return {take,tool,prompt,load,docs:()=>docs,_db:db};})();", "return {take,tool,prompt,load,docs:()=>docs,_db:db};})();window.Handout=Handout;", '講義給雲端頁用')
    s = sub1(s, "docs.push(d);await putDoc(d);", "docs.push(d);await putDoc(d);try{window.__mixCloud&&window.__mixCloud.handout(J.files,d);}catch(e){}", '講義存雲端')
    # 連線預熱＋看圖就會用的介面層（Richard 12/20：更即時、更流暢；看不懂字也 0.3 秒知道怎麼按）。只加在 mixa.html，功能與流程不變。
    # 文字輸入模式（Richard 12/20 14:2x）：老師不出聲的根因＝agent.js 在手機安靜模式時 NV() 為真 →
    # 打字改走不連語音的文字老師、play() 丟掉老師聲音、還主動關掉語音連線。MIX A 拿掉這三處（手機版面 agnv 照舊），
    # 手機和平板都走同一個語音老師，只是不開麥克風；切換、靜音鍵、預設設定在 mixa/textmode.js。
    s = sub1(s, "const NV=()=>!!(window.__quiet&&__quiet.on)&&PHONE_NV();window.__agMute=NV;",
             "const NVL=()=>!!(window.__quiet&&__quiet.on)&&PHONE_NV();const NV=()=>false;window.__agMute=NV;", '文字輸入模式老師照樣出聲')
    s = sub1(s, "setInterval(()=>{const nv=NV();if(nv&&!A._nv){try{const L=window.__qlive?__qlive():{};if(L.want&&window.__qstop)__qstop();}catch(e){}}A._nv=nv;",
             "setInterval(()=>{const nv=NVL();A._nv=nv;", '文字輸入模式不關語音連線')
    for nm in ('speed', 'ux', 'motion', 'textmode', 'mobile', 'ui2', 'skin'):
        code = (D / (nm + '.js')).read_text(encoding='utf8')
        if '</script' in code:
            sys.exit('[mixa] ' + nm + '.js 不可含 </script')
        i = s.rindex('</body>')   # 頁面裡有兩個 </body>（一個在字串裡），放在真正的最後一個前面
        s = s[:i] + '<script id="mixa' + nm.capitalize() + '">\n' + code + '\n</script>\n' + s[i:]
    # 點擊回饋（外框、學習、筆記共用，app/tap.js）
    tap = (ROOT / 'app' / 'tap.js').read_text(encoding='utf8')
    i = s.rindex('</body>')
    s = s[:i] + '<script id="ntTap">\n' + tap + '\n</script>\n' + s[i:]
    js = (D / 'mix-voice.js').read_text(encoding='utf8')
    p = vb.sb_prompts()
    # 地圖（Richard 12/20 19:32）：舊說明要模型給英文國名、自己給經緯度（常錯）→ 改成寫中文名字、座標由引擎內建（mixa/geo.js）
    import json as _j
    for _o, _n in [('10. map：世界地圖。', '10. map：地圖（世界或區域；國文詩人行跡、歷史、地理都用）。國名、地名直接寫中文，古今地名（長安、汴京、黃州、赤壁…）座標由引擎內建，不用給經緯度；路線用 {"path":[地名…]} 依序列出。'),
                   ('（國名用英文 Natural Earth 名稱）', '（國名中英文都可；內建查不到的地名才給 lon、lat）')]:
        assert p['AP'].count(_o) == 1, '地圖說明錨點變了：' + _o
        p['AP'] = p['AP'].replace(_o, _j.dumps(_n, ensure_ascii=False)[1:-1])
    # Haiku 上課測試版的手冊（haiku.html 才載入）：圖的說明書 kinds.txt 塞進去，單獨一支檔案
    import json as _jk
    _kt = _jk.dumps((D / 'kinds.txt').read_text(encoding='utf8'), ensure_ascii=False).encode('utf8')
    js = sub1(js, '@@HAIKU@@', versioned(D / 'haiku.js', 'haiku', lambda b: b.replace(b'__KINDS__', _kt, 1)), 'Haiku 手冊')
    # 混合上課（mix.html 才載入）
    js = sub1(js, '@@MIXER@@', versioned(D / 'mixer.js', 'mixer'), '混合層')
    # 課前備好的教案：mixa/ready/主題.json 合成一支（混合上課才載入）
    _rd = b','.join(json.dumps(json.loads(f.read_text(encoding='utf8')), ensure_ascii=False, separators=(',', ':')).encode('utf8') for f in sorted((D / 'ready').glob('*.json')))
    js = sub1(js, '@@READY@@', versioned(D / 'ready.js', 'ready', lambda b: b.replace(b'__READY__', b'[' + _rd + b']', 1)), '備好的教案')
    # 教案庫的挑選程式（內容在 mixa/shelf/，用到哪一份才抓）
    js = sub1(js, '@@SHELF@@', versioned(D / 'shelf.js', 'shelf'), '教案庫')
    js = js.replace('__SB_AP__', p['AP']).replace('__SB_FIRST__', p['FIRST']).replace('__SB_RP__', p['RP'])
    # 分鏡老師（語音同步時它寫的 say 就是老師念的話）也要知道目前標籤與上次進度（mixa/resume.js）；放在使用者訊息，不動系統提示快取
    js = sub1(js, "const user='要畫的內容（老師的要求）：\\n'+a.q+ctx+", "const user='要畫的內容（老師的要求）：\\n'+a.q+ctx+(window.__mixResume?window.__mixResume.sbNote(DRY):'')+", '接續：分鏡老師知道目前標籤')
    if '</script' in js:
        sys.exit('[mixa] mix-voice.js 不可含 </script')
    s = sub1(s, 'async function draw15(job){const id=++V15.n;', js + '\nasync function draw15(job){if(window.__sbv)return window.__sbv.draw(job);const id=++V15.n;', '換畫圖引擎')
    # 精細版（深度模式時老師會問要不要換精細版）也走 MIX A，不另外把 Kinema 畫在底下的畫板上
    s = sub1(s, "c.querySelector('.go').onclick=()=>{clearTimeout(t);close();fine15(job);};}",
             "c.querySelector('.go').onclick=()=>{clearTimeout(t);close();if(window.__sbv)window.__sbv.draw({req:job.req,fine:1});else fine15(job);};}", '精細版走 MIX A')
    # 金鑰只放伺服器、網頁先登入（mixa/server.js，Richard 12/20）：放在 <head> 最前面，App 和 bridge 讀金鑰、發請求之前就接手
    sv = (D / 'server.js').read_text(encoding='utf8').replace('@@GDRIVE_CID@@', GDRIVE_CID)
    if '</script' in sv:
        sys.exit('[mixa] server.js 不可含 </script')
    i = s.index('<head>') + len('<head>')
    # 開啟畫面（mixa/boot.js，Richard 12/21）：版面排好前用主題底色蓋住，排好才一次淡入
    bt = (D / 'boot.js').read_text(encoding='utf8')
    if '</script' in bt:
        sys.exit('[mixa] boot.js 不可含 </script')
    # 12/30 Richard：「把目前的合作測試版列為正式版」→ 上課預設走合作上課（mixa/mixer.js）。要整個退回：把 '1' 改成 '0' 重建，或還原那次合併。
    # 單一分頁看之前的上課方式：prev.html；測試用：localStorage nt_dev_mix=0（畫面上沒有入口）
    s = s[:i] + MIXON + s[i:]
    s = s[:i] + '\n<script id="ntSrv">\n' + sv + '\n</script>\n<script id="ntBootJs">\n' + bt + '\n</script>' + s[i:]
    if 'ntSrv' not in s[:20000]:
        sys.exit('[mixa] server.js 沒放在最前面')
    s = soft_stop(s)
    (ROOT / 'mixa.html').write_text(s, encoding='utf8')
    print('mixa.html', len(s))
    # 兩個測試版（Richard 12/20 晚）：跟 mixa.html 完全同一份，只多一個 window.__mixVar；正式版不受影響
    for var, fn, ttl in (('s', 'mixa-s.html', 'A 測試版（Sonnet＋先接話）'),):
        v = sub1(s, 'window.__vlab=1;', "window.__vlab=1;window.__mixVar='" + var + "';", '測試版旗標 ' + var)
        v = sub1(v, MIXON, '', '這個測試版不走合作上課')
        v = sub1(v, '<title>Note Things：MIX A 引擎</title>', '<title>Note Things：' + ttl + '</title>', '測試版標題 ' + var)
        (ROOT / fn).write_text(v, encoding='utf8')
        print(fn, len(v))
    # Cloudflare 網站的登入頁（functions/_middleware.js 沒登入一律轉到這裡）：只有登入畫面，沒有 App 內容
    (ROOT / 'login.html').write_text('<!DOCTYPE html>\n<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
        '<meta name="robots" content="noindex"><title>登入 Note Things</title><link rel="icon" href="icon-192.png">\n<script>\n' + sv + '\n</script></head><body></body></html>\n', encoding='utf8')


if __name__ == '__main__':
    engine_html()
    page()
