#!/usr/bin/env python3
"""MIX A 引擎測試頁（Richard 12/19 要的：Kinema 元件的精準精緻＋分鏡引擎的流暢與什麼都能畫，合成一個新引擎）。

產生：
  mixa.html          正式主線（index.html）＋三段式語音（跟 vs.html 一樣），畫圖換成 MIX A（mixa/mix-voice.js）
  mixa/engine.html   分鏡引擎畫面（sbe/engine.html 改路徑）＋Kinema（engine/dist/kinema.js）＋kin 面板（mixa/kin-host.js）
index.html、vk.html、vs.html 都不動。正式版或 sbe/ 更新後重跑一次就跟上。

用法（在 repo 根目錄）：python3 mixa/build.py
"""
import importlib.util, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
D = ROOT / 'mixa'
spec = importlib.util.spec_from_file_location('vcmp_build', ROOT / 'vcmp' / 'build.py')
vb = importlib.util.module_from_spec(spec); spec.loader.exec_module(vb)
sub1 = vb.sub1


def engine_html():
    s = (ROOT / 'sbe' / 'engine.html').read_text(encoding='utf8')
    n = s.count('src="lib/')
    s = s.replace('src="lib/', 'src="../sbe/lib/')
    s = sub1(s, '<script src="sb.js"></script>',
             '<script src="../engine/dist/kinema.js"></script><script src="../sbe/sb.js"></script><script src="kin-host.js"></script>', 'sb.js')
    s = sub1(s, '<title>分鏡引擎畫面</title>', '<title>MIX A 引擎畫面</title>', '標題')
    if 'src="lib/' in s or n < 5:
        sys.exit('[mixa] engine.html 路徑沒改乾淨')
    (D / 'engine.html').write_text(s, encoding='utf8')
    print('mixa/engine.html', len(s))


def page():
    s = (ROOT / 'index.html').read_text(encoding='utf8')
    s = sub1(s, '<title>Note Things</title>', '<title>Note Things：MIX A 引擎</title>', '標題')
    hud = (ROOT / 'vcmp' / 'hud.js').read_text(encoding='utf8').replace('@@ENGINE@@', 'MIX A')
    br = vb.bridge_js('sb').replace("'語音對照 · '", "'MIX A · '").replace("'分鏡引擎＋'", "'MIX A＋'")
    # Beta 規則會把「後面的 Kinema 畫圖」改成 Sonnet；MIX A 的 kin 面板照計畫用 Haiku 填（Sonnet 已經在分鏡裡規劃好了），不要被改
    br = sub1(br, "if (b && /haiku|kfast/.test(b.model || '') && /actors/.test(JSON.stringify(b.system || ''))) {",
              "if (b && /haiku|kfast/.test(b.model || '') && /actors/.test(JSON.stringify(b.system || '')) && !/一段講解裡的一塊面板/.test(JSON.stringify(b.messages || ''))) {", 'kin 用 Haiku')
    blk = '<script id="vcBridge">\n' + br + '\n</script><script id="vcHud">\n' + hud + '\n</script>'
    s = sub1(s, '<script id="ntQuota">', blk + '<script id="ntQuota">', '插入語音轉接')
    s = sub1(s, "const store={get(k,d){try{const v=localStorage.getItem('ntut_'+k);return v===null?d:v}catch(e){return d}}",
             "const store={get(k,d){try{const v=localStorage.getItem('ntut_'+k);if(k==='key'&&!v)return 'tri-bridge';return v===null?d:v}catch(e){return d}}", 'Gemini 金鑰')
    js = (D / 'mix-voice.js').read_text(encoding='utf8')
    p = vb.sb_prompts()
    js = js.replace('__SB_AP__', p['AP']).replace('__SB_FIRST__', p['FIRST']).replace('__SB_RP__', p['RP'])
    if '</script' in js:
        sys.exit('[mixa] mix-voice.js 不可含 </script')
    s = sub1(s, 'async function draw15(job){const id=++V15.n;', js + '\nasync function draw15(job){if(window.__sbv)return window.__sbv.draw(job);const id=++V15.n;', '換畫圖引擎')
    (ROOT / 'mixa.html').write_text(s, encoding='utf8')
    print('mixa.html', len(s))


if __name__ == '__main__':
    engine_html()
    page()
