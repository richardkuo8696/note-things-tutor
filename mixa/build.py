#!/usr/bin/env python3
"""MIX A 引擎測試頁（Richard 12/19 要的：Kinema 元件的精準精緻＋分鏡引擎的流暢與什麼都能畫，合成一個新引擎）。

產生：
  mixa.html          正式主線（index.html）＋三段式語音（跟 vs.html 一樣），畫圖換成 MIX A（mixa/mix-voice.js）
  mixa/engine.html   分鏡引擎畫面（sbe/engine.html 改路徑）＋Kinema（engine/dist/kinema.js）＋kin 面板（mixa/kin-host.js）
index.html、vk.html、vs.html 都不動。正式版或 sbe/ 更新後重跑一次就跟上。

用法（在 repo 根目錄）：python3 mixa/build.py
"""
import hashlib, importlib.util, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
D = ROOT / 'mixa'
spec = importlib.util.spec_from_file_location('vcmp_build', ROOT / 'vcmp' / 'build.py')
vb = importlib.util.module_from_spec(spec); spec.loader.exec_module(vb)
sub1 = vb.sub1


def versioned(src, name):
    """App 的離線快取（sw.js）對同網域的 js 先給舊的、而且忽略 ?v=，所以 MIX A 用的程式一律複製成「內容雜湊」檔名（mixa/v/），
    內容一變檔名就變，不會拿到 vs.html 存下的舊版（12/19 實測「undefined」的根因）。"""
    b = src.read_bytes(); h = hashlib.sha1(b).hexdigest()[:10]
    V = D / 'v'; V.mkdir(exist_ok=True)
    for old in V.glob(name + '.*.js'):
        if old.name != f'{name}.{h}.js':
            old.unlink()
    (V / f'{name}.{h}.js').write_bytes(b)
    return f'v/{name}.{h}.js'


def engine_html():
    s = (ROOT / 'sbe' / 'engine.html').read_text(encoding='utf8')
    n = s.count('src="lib/')
    s = s.replace('src="lib/', 'src="../sbe/lib/')
    s = sub1(s, '<script src="sb.js"></script>',
             f'<script src="{versioned(ROOT / "engine/dist/kinema.js", "kinema")}"></script><script src="{versioned(ROOT / "sbe/sb.js", "sb")}"></script><script src="{versioned(D / "kin-host.js", "kin-host")}"></script><script src="{versioned(D / "gen.js", "gen")}"></script><script src="{versioned(D / "ckt.js", "ckt")}"></script>', 'sb.js')
    s = sub1(s, '<title>分鏡引擎畫面</title>', '<title>MIX A 引擎畫面</title>', '標題')
    # 畫面大小跟著外層畫板（?w=&h=）：舞台 CSS 也要跟著變
    s = sub1(s, '<div id="stage"', '<script>{const q=new URLSearchParams(location.search),w=+q.get("w")||1280,h=+q.get("h")||800;document.write("<style>#stage{width:"+Math.max(560,Math.min(2600,w))+"px!important;height:"+Math.max(400,Math.min(2000,h))+"px!important}</style>");}</script><div id="stage"', '舞台大小')
    if 'src="lib/' in s or n < 5:
        sys.exit('[mixa] engine.html 路徑沒改乾淨')
    (D / 'engine.html').write_text(s, encoding='utf8')
    print('mixa/engine.html', len(s))


TEACH = '【引入新概念的順序】（Richard 12/20）預設先讓學生觀察、再命名：先擺出具體的東西或現象（例如「這是一顆球，從這裡放手…」），帶他看到發生什麼、鋪陳出規律，最後才說「這個就叫做…」「這就是…定理」，名詞和符號是對已經看懂的東西取名字。不要一開始就先定義符號或丟名詞。這是彈性的原則，不是死規定：學生直接問定義、複習、或內容本來就該先給定義時，照最自然的方式教。'


def page():
    s = (ROOT / 'index.html').read_text(encoding='utf8')
    # 外層頁面內嵌的 Kinema 換成最新的 engine/dist/kinema.js（Haiku 的元件說明、K.validate 要跟 iframe 裡畫圖的同一版；正式主線不動）
    spec2 = importlib.util.spec_from_file_location('v15_build', ROOT / 'v15' / 'build.py')
    v15b = importlib.util.module_from_spec(spec2); spec2.loader.exec_module(v15b)
    s = v15b.kinema_beta(s)
    s = sub1(s, '<title>Note Things</title>', '<title>Note Things：MIX A 引擎</title>', '標題')
    hud = (ROOT / 'vcmp' / 'hud.js').read_text(encoding='utf8').replace('@@ENGINE@@', 'MIX A')
    br = vb.bridge_js('sb').replace("'語音對照 · '", "'MIX A · '").replace("'分鏡引擎＋'", "'MIX A＋'")
    # Beta 規則會把「後面的 Kinema 畫圖」改成 Sonnet；MIX A 的 kin 面板照計畫用 Haiku 填（Sonnet 已經在分鏡裡規劃好了），不要被改
    br = sub1(br, "if (b && /haiku|kfast/.test(b.model || '') && /actors/.test(JSON.stringify(b.system || ''))) {",
              "if (b && /haiku|kfast/.test(b.model || '') && /actors/.test(JSON.stringify(b.system || '')) && !/一段講解裡的一塊面板/.test(JSON.stringify(b.messages || ''))) {", 'kin 用 Haiku')
    # 語音靈敏版（vlab.html 那套：0.25 秒人聲即停、搶先回答、專有名詞提示、不轉簡＋念法修正、即時顯示聽到的字）也開在 MIX A（Richard 12/19 10:38）
    blk = '<script>window.__vlab=1;window.__mixSync=1;</script><script id="vcBridge">\n' + br + '\n</script><script id="vcHud">\n' + hud + '\n</script>'
    s = sub1(s, '<script id="ntQuota">', blk + '<script id="ntQuota">', '插入語音轉接')
    s = sub1(s, "const store={get(k,d){try{const v=localStorage.getItem('ntut_'+k);return v===null?d:v}catch(e){return d}}",
             "const store={get(k,d){try{const v=localStorage.getItem('ntut_'+k);if(k==='key'&&!v)return 'tri-bridge';return v===null?d:v}catch(e){return d}}", 'Gemini 金鑰')
    # 「沒問問題就接著教」改由 bridge 依分鏡的 ask 欄位與人聲偵測判斷（mixa_cont=0 才用回 App 原本那套）
    s = sub1(s, "setInterval(()=>{try{const now=Date.now();if((typeof aiOn!=='undefined'&&aiOn)||Player.busy()){C.busyT=now;return;}",
             "setInterval(()=>{try{const now=Date.now();if(window.__mixCont&&window.__mixCont())return;if((typeof aiOn!=='undefined'&&aiOn)||Player.busy()){C.busyT=now;return;}", '接著教交給 bridge')
    # 工具回覆後幾秒沒出聲，App 會送「動畫已經在播放了，直接回答」：同步時旁白在念、bridge 自己會接著教，這句會讓老師把同一段再講一次
    s = sub1(s, "if(!LSG('v15_nb_off')){const n0=spoke,", "if(!LSG('v15_nb_off')&&!(window.__mixCont&&window.__mixCont())){const n0=spoke,", '同步時不催回答')
    # 教法（Richard 12/20）：先觀察與鋪陳，再命名與定義；只改 MIX A 的老師提示詞
    s = sub1(s, '先直覺、後公式，不跳步。', '先直覺、後公式，不跳步。'+TEACH, '先觀察再命名')
    # 同一份提示詞後面還有三處「先定義」的順序（Beta 教學順序、教學路線、深度模式），會蓋過上面那條 → 一起改成先觀察後命名
    s = sub1(s, '新名詞第一次出現時，先用一句話說它是什麼。教一個新觀念時，分幾小段照這個順序教完（每段仍然簡短）：直覺一兩句 → 定義 → 公式',
             '新名詞第一次出現時，要用一句白話說清楚它是什麼（通常在他看過現象之後才取名）。教一個新觀念時，分幾小段照這個順序教完（每段仍然簡短）：先擺出具體的東西或現象讓他觀察 → 鋪陳出規律 → 這時才命名、給定義（「這就叫做…」「這就是…定理」） → 公式', 'Beta 教學順序')
    s = sub1(s, '新名詞先定義再使用；', '每節先用具體例子或現象鋪陳、再命名新名詞，名詞在拿來用之前一定已經講清楚；', '教學路線')
    s = sub1(s, '每個新觀念照這個順序：為什麼需要它（它解決什麼問題）→ 定義 →', '每個新觀念照這個順序：為什麼需要它（它解決什麼問題）→ 先觀察一個具體例子或現象 → 命名、定義 →', '深度模式順序')
    s = sub1(s, '照「為什麼需要它→定義→完整推導', '照「為什麼需要它→觀察具體例子→命名定義→完整推導', '深度模式順序2')
    js = (D / 'mix-voice.js').read_text(encoding='utf8')
    p = vb.sb_prompts()
    js = js.replace('__SB_AP__', p['AP']).replace('__SB_FIRST__', p['FIRST']).replace('__SB_RP__', p['RP'])
    if '</script' in js:
        sys.exit('[mixa] mix-voice.js 不可含 </script')
    s = sub1(s, 'async function draw15(job){const id=++V15.n;', js + '\nasync function draw15(job){if(window.__sbv)return window.__sbv.draw(job);const id=++V15.n;', '換畫圖引擎')
    # 精細版（深度模式時老師會問要不要換精細版）也走 MIX A，不另外把 Kinema 畫在底下的畫板上
    s = sub1(s, "c.querySelector('.go').onclick=()=>{clearTimeout(t);close();fine15(job);};}",
             "c.querySelector('.go').onclick=()=>{clearTimeout(t);close();if(window.__sbv)window.__sbv.draw({req:job.req,fine:1});else fine15(job);};}", '精細版走 MIX A')
    (ROOT / 'mixa.html').write_text(s, encoding='utf8')
    print('mixa.html', len(s))


if __name__ == '__main__':
    engine_html()
    page()
