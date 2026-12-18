#!/usr/bin/env python3
"""每次改 cine/ 後跑一次：python3 cine/stamp.py
把 index.html 的版本號換新，所有程式檔都帶 ?v=版本 載入。
這樣網頁更新後，瀏覽器不會拿舊快取的程式配新的頁面（新舊混用會卡在首頁）。"""
import os, re, time

D = os.path.dirname(os.path.abspath(__file__))
FILES = ['cine-app.js', 'cine3d.js', 'cine-prompt.js', 'cine-water.js', 'cine-expr.js', 'cine-physics.js',
         'cine-board.js', 'cine-assets.js', 'vendor/three-cine.min.js', 'vendor/rapier.mjs', 'cine-lib.js', 'cine-kit.js', 'cine-speak.js', 'cine-t2s.js', 'cine-kitcat.js']
v = time.strftime('%Y%m%d%H%M')
imap = '{"imports":{' + ','.join(f'"./{f}":"./{f}?v={v}"' for f in FILES) + '}}'
p = os.path.join(D, 'index.html')
s = open(p, encoding='utf-8').read()
tag = f'<script type="importmap" id="ver">{imap}</script>'
if 'id="ver"' in s:
    s = re.sub(r'<script type="importmap" id="ver">.*?</script>', tag, s)
else:
    s = s.replace('<script type="module" src="./cine-app.js', tag + '\n<script type="module" src="./cine-app.js', 1)
s = re.sub(r'<script type="module" src="\./cine-app\.js[^"]*">', f'<script type="module" src="./cine-app.js?v={v}">', s)
open(p, 'w', encoding='utf-8').write(s)
print('version', v)
