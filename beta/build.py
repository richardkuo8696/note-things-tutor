#!/usr/bin/env python3
"""Note Things Beta（三段式語音）：把 bridge.js 內嵌進 beta/v5-learn.html。
beta/ 是 biz/（平板網頁版）在 12/15 整份複製的獨立副本；biz 和 tri 原版都不動。
bridge.js 插在商業版轉接程式之後（它改寫了 WebSocket），可重跑：舊的那段會被換掉。"""
import pathlib, time, json, re
D = pathlib.Path(__file__).parent
s = (D.parent / 'm/s2t.js').read_text(encoding='utf8')
i = s.find('const D=') + len('const D='); j = s.find('};const M=', i) + 1
ms = list(json.loads(s[i:j])['M']); R = {}
for k in range(0, len(ms) - 1, 2):
    a, b = ms[k], ms[k + 1]
    if a != b and b not in R: R[b] = a
t2s = ''.join(k + v for k, v in R.items())
js = (D / 'bridge.js').read_text(encoding='utf8').replace('@@BUILD@@', time.strftime('%m%d.%H%M')).replace('@@T2S@@', t2s)
assert '</script' not in js
blk = '<!--tri-bridge--><script>\n' + js + '\n</script><!--/tri-bridge-->'
p = D / 'v5-learn.html'; h = p.read_text(encoding='utf8')
h = re.sub(r'<!--tri-bridge-->.*?<!--/tri-bridge-->', '', h, flags=re.S)
anchor = '<style id="ntHide">'
assert h.count(anchor) == 1
h = h.replace(anchor, blk + anchor)
# 12/16 Richard：標題卡一出現就消失（佔位卡，實驗 12）太短太突然 → beta 拿掉，畫圖直接等正圖
h = h.replace('window.__labOnly=[1,3,4,10,12,22]', 'window.__labOnly=[1,3,4,10,22]')
# 12/16 介面更簡潔：首頁三個膠囊（ui-learn.html），工具列收進「更多」（ui-shell.html）
h = re.sub(r'<!--beta-ui-->.*?<!--/beta-ui-->', '', h, flags=re.S)
k = h.rfind('</body>'); assert k > 0
h = h[:k] + (D / 'ui-learn.html').read_text(encoding='utf8') + h[k:]
p.write_text(h, encoding='utf8')
v = D / 'v5.html'; t = v.read_text(encoding='utf8')
t = re.sub(r'<!--beta-ui-->.*?<!--/beta-ui-->', '', t, flags=re.S)
assert t.count('</head>') == 1
t = t.replace('</head>', (D / 'ui-shell.html').read_text(encoding='utf8') + '</head>', 1)
t = re.sub(r'<title>[^<]*</title>', '<title>Note Things Beta</title>', t, count=1)
v.write_text(t, encoding='utf8')
print('beta/v5-learn.html', len(h), 't2s', len(R))
