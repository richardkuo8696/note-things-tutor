#!/usr/bin/env python3
"""三段式即時語音家教測試網頁：把 src/app.js 內嵌進 src/index.html → index.html。
（根目錄的 service worker 會用舊的 app.js，內嵌才能保證每次打開都是新版）
另外從 m/s2t.js 的簡→繁字表反推「繁→簡」字表（念稿前轉簡體，發音較準）。"""
import pathlib, time, json
D = pathlib.Path(__file__).parent
s = (D.parent / 'm/s2t.js').read_text(encoding='utf8')
i = s.find('const D=') + len('const D='); j = s.find('};const M=', i) + 1
ms = list(json.loads(s[i:j])['M']); R = {}
for k in range(0, len(ms) - 1, 2):
    a, b = ms[k], ms[k + 1]
    if a != b and b not in R: R[b] = a
t2s = ''.join(k + v for k, v in R.items())
html = (D / 'src/index.html').read_text(encoding='utf8')
js = (D / 'src/app.js').read_text(encoding='utf8').replace('@@BUILD@@', time.strftime('%m%d.%H%M')).replace('@@T2S@@', t2s)
assert '</script' not in js
html = html.replace('<script src="app.js"></script>', '<script>\n' + js + '\n</script>')
(D / 'index.html').write_text(html, encoding='utf8')
print('tri/index.html', len(html), 't2s', len(R))
