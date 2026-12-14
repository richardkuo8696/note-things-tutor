#!/usr/bin/env python3
"""把 src/ 的模組依序合併成 dist/kinema.js（單一檔案，無相依套件）。
用法：python3 engine/build.py   之後主程式只要 <script src="engine/dist/kinema.js"> 或把內容內嵌進 index.html。"""
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
PACKS = ['base', 'legacy', 'concept', 'circuits', 'chart', 'physics2', 'chem', 'bio', 'math', 'stats', 'fluids', 'engmath', 'earth', 'language', 'social', 'arts', 'cs2']
ORDER = ['core', 'text', 'scene', 'player', 'common', 'calculus', 'physics', 'logic', 'cs', 'linalg', 'effects', 'space3d', 'describe', 'inspect'] + ['packs/' + x for x in PACKS]
out = ['/*! Kinema 動畫引擎 — 由 engine/build.py 產生，請改 engine/src/ 後重新建置 */']
for name in ORDER:
    p = os.path.join(HERE, 'src', name + '.js')
    if not os.path.exists(p):
        print('skip (not found):', name); continue
    out.append(open(p, encoding='utf-8').read().rstrip() + '\n')
js = '\n'.join(out)
assert '</script' not in js.lower(), 'dist 內不能出現 </script（內嵌到 HTML 會提早結束）'
os.makedirs(os.path.join(HERE, 'dist'), exist_ok=True)
open(os.path.join(HERE, 'dist', 'kinema.js'), 'w', encoding='utf-8').write(js)
print('dist/kinema.js', len(js.encode('utf-8')), 'bytes')
