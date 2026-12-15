#!/usr/bin/env python3
"""三段式即時語音家教測試網頁：把 src/app.js 內嵌進 src/index.html → index.html。
（根目錄的 service worker 會用舊的 app.js，內嵌才能保證每次打開都是新版）"""
import pathlib, time
D = pathlib.Path(__file__).parent
html = (D / 'src/index.html').read_text(encoding='utf8')
js = (D / 'src/app.js').read_text(encoding='utf8').replace('@@BUILD@@', time.strftime('%m%d.%H%M'))
assert '</script' not in js
html = html.replace('<script src="app.js"></script>', '<script>\n' + js + '\n</script>')
(D / 'index.html').write_text(html, encoding='utf8')
print('tri/index.html', len(html))
