#!/usr/bin/env python3
"""手機 Beta（三段式語音）：lite-beta/ 是 lite/（手機極簡版）在 12/16 整份複製的獨立副本；lite 原版不動。
把 beta/bridge.js（跟平板 beta 共用）內嵌進 lite-beta/index.html，可重跑。
bridge 會把 App 開的 Gemini Live 連線換成 聽寫 → Claude（Haiku 第一句＋Sonnet 接手）→ ElevenLabs 念稿。"""
import pathlib, time, json, re
D = pathlib.Path(__file__).parent; R0 = D.parent
s = (R0 / 'm/s2t.js').read_text(encoding='utf8')
i = s.find('const D=') + len('const D='); j = s.find('};const M=', i) + 1
ms = list(json.loads(s[i:j])['M']); R = {}
for k in range(0, len(ms) - 1, 2):
    a, b = ms[k], ms[k + 1]
    if a != b and b not in R: R[b] = a
t2s = ''.join(k + v for k, v in R.items())
# 念稿字表與念法前處理跟 3D 版共用（cine/mk-t2s.py 產生的表含手動補的常用字）
t2s = json.loads(re.search(r'T2S_PAIRS = (".*");', D.parent.joinpath('cine/cine-t2s.js').read_text(encoding='utf8')).group(1))
speak = re.sub(r'^export ', '', D.parent.joinpath('cine/cine-speak.js').read_text(encoding='utf8'), flags=re.M)
js = (R0 / 'beta/bridge.js').read_text(encoding='utf8').replace('@@BUILD@@', time.strftime('%m%d.%H%M')).replace('@@T2S@@', t2s).replace('/*@@SPEAK@@*/', speak).replace('/*@@READ@@*/', (R0 / 'beta' / 'say-read.js').read_text(encoding='utf8')).replace('/*@@GAP@@*/', (R0 / 'beta' / 'say-gap.js').read_text(encoding='utf8'))
assert '</script' not in js
blk = '<!--tri-bridge--><script>\n' + js + '\n</script><!--/tri-bridge-->'
p = D / 'index.html'; h = p.read_text(encoding='utf8')
h = re.sub(r'<!--tri-bridge-->.*?<!--/tri-bridge-->', '', h, flags=re.S)
anchor = '<script src="../m/s2t.js"></script>'
assert h.count(anchor) == 1
h = h.replace(anchor, anchor + blk)
# 三段式不需要 Gemini 金鑰：沒填也能開麥克風（不寫假金鑰進 localStorage，避免弄壞原本的 lite）
old = "if (!LS.get('ntut_key').trim()) {"
if old in h: h = h.replace(old, "if (!(window.__triBridge && __triBridge.on()) && !LS.get('ntut_key').trim()) {", 1)
assert "__triBridge && __triBridge.on()" in h
# 手機頂端放 Beta 標籤，原本的標題字讓位（不重疊）
h = h.replace('</head>', '<style>#btPill{white-space:nowrap;max-width:62vw;overflow:hidden;text-overflow:ellipsis;left:50%!important;transform:translateX(-50%);bottom:auto!important;top:calc(14px + env(safe-area-inset-top,0px))!important}</style></head>', 1)
h = re.sub(r'<title>[^<]*</title>', '<title>Note Things 手機 Beta</title>', h, count=1)
# 12/16 介面更簡潔流暢（首頁三個膠囊、底部＋／麥克風膠囊、＋選單），放在 App 程式之後
h = re.sub(r'<!--beta-ui-->.*?<!--/beta-ui-js-->\n?', '', h, flags=re.S)
ui = (D / 'ui.html').read_text(encoding='utf8')
assert h.count('</body>') == 1
h = h.replace('</body>', ui + '</body>', 1)
p.write_text(h, encoding='utf8')
print('lite-beta/index.html', len(h))
