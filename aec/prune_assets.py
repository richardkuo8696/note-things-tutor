#!/usr/bin/env python3
"""手機 APK 瘦身：mixa/v 裡的 learn*／notes* 是平板外框（app-learn.html、筆記頁）拆出來的程式。
手機包進去的頁面沒有任何一頁提到它，就從 assets 拿掉；有提到的一律留著。用法：prune_assets.py assets資料夾"""
import glob, os, re, sys
A = sys.argv[1]
text = ''.join(open(os.path.join(d, f), encoding='utf-8', errors='ignore').read()
               for d, _, F in os.walk(A) for f in F if f.endswith(('.html', '.js', '.mjs', '.json', '.webmanifest')))
gone = 0
for f in sorted(glob.glob(A + '/mixa/v/*.js')):
    n = os.path.basename(f)
    if re.match(r'(learn|notes)\d+\.', n) and n not in text:
        gone += os.path.getsize(f); os.remove(f); print('拿掉', n)
print('共', gone, 'bytes')
