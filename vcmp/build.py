#!/usr/bin/env python3
"""語音對照版：正式主線（index.html，1.5 引擎）＋三段式語音（聽寫 → Claude → 念稿，beta/bridge.js），
只差畫圖引擎，讓 Richard 自己對照比較。12/19 他在通話裡要的。

產生兩個檔案（repo 根目錄，跟 index.html 同一層，相對路徑的資源才找得到）：
  vk.html  畫圖用 Kinema（跟正式版一樣：v15 的 Haiku 串流寫 Kinema；照 Beta 規則第一張 Haiku、後面 Sonnet）
  vs.html  畫圖用分鏡引擎即時 v3（sbe/＝engine-lab v3 web8；Sonnet effort low 串流寫分鏡、邊寫邊播）
index.html、beta/ 和其他版本都不動。正式版更新後重跑一次就跟上。

用法（在 repo 根目錄）：python3 vcmp/build.py
"""
import json, pathlib, re, sys, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
D = ROOT / 'vcmp'


def sub1(s, old, new, label):
    n = s.count(old)
    if n != 1:
        sys.exit(f'[vcmp] 找不到唯一的錨點（{label}）：出現 {n} 次')
    return s.replace(old, new)


def bridge_js(engine='kinema'):
    """跟 beta/build.py 一樣把念稿字表、念法前處理放進 bridge.js，再加兩個對照版要用的掛鉤"""
    t2s = json.loads(re.search(r'T2S_PAIRS = (".*");', (ROOT / 'cine/cine-t2s.js').read_text(encoding='utf8')).group(1))
    speak = re.sub(r'^export ', '', (ROOT / 'cine/cine-speak.js').read_text(encoding='utf8'), flags=re.M)
    js = (ROOT / 'beta/bridge.js').read_text(encoding='utf8')
    js = js.replace('@@BUILD@@', time.strftime('%m%d.%H%M')).replace('@@T2S@@', t2s).replace('/*@@SPEAK@@*/', speak).replace('/*@@READ@@*/', (ROOT / 'beta' / 'say-read.js').read_text(encoding='utf8')).replace('/*@@GAP@@*/', (ROOT / 'beta' / 'say-gap.js').read_text(encoding='utf8'))
    # 秒數標籤要知道「這回合從什麼時候開始、什麼時候出聲」
    js = sub1(js, 'firstAudio: false };', "firstAudio: false }; T.why = o.why || ''; window.__triT = T;", '回合掛鉤')
    # 分鏡版的圖畫在 iframe 裡，看 #stage 的 canvas 看不到 → 分鏡第一格上板時直接放出老師的聲音
    js = sub1(js, 'T.gate.release = open;', "T.gate.release = open; window.__triGateOpen = () => open('第一個圖形上板');", '話等圖掛鉤')
    # 標籤文字：這裡不叫 Beta
    js = js.replace("'Beta 三段式 · '", "'語音實驗 · '" if engine == 'vlab' else "'語音對照 · '").replace("'Beta：點這裡填語音金鑰'", "'點這裡填語音金鑰'")
    if engine == 'sb':   # 分鏡版的第一張圖是 Haiku 決定要畫什麼、分鏡引擎（Sonnet）畫，標籤不寫「Haiku 畫」
        js = sub1(js, "(FIRSTDRAW() ? 'Haiku 畫→' : '')", "(FIRSTDRAW() ? '分鏡引擎＋' : '')", '標籤')
    if '</script' in js:
        sys.exit('[vcmp] bridge.js 不可含 </script')
    return js


def sb_prompts():
    """分鏡提示詞直接從 engine-lab 試玩頁（vcmp/sb-demo-src.html＝web8 index.html）抽出來，跟試玩 v3 完全一樣"""
    s = (D / 'sb-demo-src.html').read_text(encoding='utf8')
    out = {}
    for name, pat in (('AP', r'\nlet AP=("(?:[^"\\]|\\.)*")'), ('FIRST', r'FIRST=("(?:[^"\\]|\\.)*")'), ('RP', r'\bRP=("(?:[^"\\]|\\.)*")')):
        m = re.search(pat, s)
        if not m:
            sys.exit(f'[vcmp] 抽不到分鏡提示詞 {name}')
        json.loads(m.group(1))   # 確認是合法字串
        out[name] = m.group(1)
    return out


def build(engine):
    s = (ROOT / 'index.html').read_text(encoding='utf8')
    name = {'kinema': 'Kinema 版', 'sb': '分鏡引擎版', 'vlab': '語音實驗版'}[engine]
    s = sub1(s, '<title>Note Things</title>', f'<title>Note Things 語音對照：{name}</title>', '標題')
    hud = (D / 'hud.js').read_text(encoding='utf8').replace('@@ENGINE@@', name)
    blk = ('<script>window.__vlab=1;</script>' if engine == 'vlab' else '') + '<script id="vcBridge">\n' + bridge_js(engine) + '\n</script><script id="vcHud">\n' + hud + '\n</script>'
    s = sub1(s, '<script id="ntQuota">', blk + '<script id="ntQuota">', '插入語音轉接')
    # 這兩頁不用 Gemini 金鑰：沒填時當作有（App 才不會一直跳設定、不讓按語音鍵）；不寫進 localStorage，正式版不受影響
    s = sub1(s, "const store={get(k,d){try{const v=localStorage.getItem('ntut_'+k);return v===null?d:v}catch(e){return d}}",
             "const store={get(k,d){try{const v=localStorage.getItem('ntut_'+k);if(k==='key'&&!v)return 'tri-bridge';return v===null?d:v}catch(e){return d}}", 'Gemini 金鑰')
    # 第一格計時：Kinema 第一步上畫板（串流沒上板、寫完才上板的情況也算）
    s = sub1(s, "log('畫圖','第一步上畫板 '+(first/1000).toFixed(1)+' 秒');",
             "log('畫圖','第一步上畫板 '+(first/1000).toFixed(1)+' 秒');try{window.__cmpFirst&&window.__cmpFirst();}catch(e){}", 'Kinema 第一格')
    s = sub1(s, "    V15.drawDoneT=Date.now();\n    if(id===V15.n)try{V15.board=V15.sumSpec(spec);}catch(e){}",
             "    V15.drawDoneT=Date.now();try{window.__cmpFirst&&window.__cmpFirst();}catch(e){}\n    if(id===V15.n)try{V15.board=V15.sumSpec(spec);}catch(e){}", 'Kinema 畫完')
    if engine == 'sb':
        js = (D / 'sb-voice.js').read_text(encoding='utf8')
        p = sb_prompts()
        js = js.replace('__SB_AP__', p['AP']).replace('__SB_FIRST__', p['FIRST']).replace('__SB_RP__', p['RP'])
        if '</script' in js:
            sys.exit('[vcmp] sb-voice.js 不可含 </script')
        s = sub1(s, 'async function draw15(job){const id=++V15.n;', js + '\nasync function draw15(job){if(window.__sbv)return window.__sbv.draw(job);const id=++V15.n;', '換畫圖引擎')
    out = ROOT / {'kinema': 'vk.html', 'sb': 'vs.html', 'vlab': 'vlab.html'}[engine]
    out.write_text(s, encoding='utf8')
    print(out.name, len(s))


if __name__ == '__main__':
    which = sys.argv[1:] or ['kinema', 'sb', 'vlab']
    for e in which:
        build(e)
