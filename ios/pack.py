"""把 ios/Web/ 包成 iPad App 自動更新用的檔案。用法：python3 ios/pack.py 輸出資料夾 [來源資料夾]
產出 web.json（版本、大小、SHA-256）和 web.pack（格式見 ios/App/WebUpdate.swift 的 unpack）。"""
import hashlib, json, os, sys, zlib

NEED = 1   # 這版網頁至少要哪一版外殼（WebUpdate.shell）。網頁用到新的外殼功能、舊 App 會壞掉時才加 1

out = sys.argv[1]
web = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'Web')
files = sorted(os.path.relpath(os.path.join(d, f), web).replace(os.sep, '/') for d, _, fs in os.walk(web) for f in fs)
body = [open(os.path.join(web, f), 'rb').read() for f in files]
head = json.dumps([[f, len(b)] for f, b in zip(files, body)], ensure_ascii=True).encode() + b'\n'
z = zlib.compressobj(9, zlib.DEFLATED, -15)   # Apple 的 .zlib 是不含檔頭的 DEFLATE
pack = z.compress(head + b''.join(body)) + z.flush()
os.makedirs(out, exist_ok=True)
open(os.path.join(out, 'web.pack'), 'wb').write(pack)
t = json.load(open(os.path.join(web, 'webver.json')))['t']
json.dump({'t': t, 'need': NEED, 'size': len(pack), 'sha256': hashlib.sha256(pack).hexdigest()}, open(os.path.join(out, 'web.json'), 'w'))
print('版本 %d，%d 個檔案，%.1f MB' % (t, len(files), len(pack) / 1e6))
