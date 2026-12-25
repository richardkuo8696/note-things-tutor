#!/usr/bin/env python3
"""展示頁：打開就能玩、不用登入的 App。python3 demo/build.py 輸出資料夾
外面一層是 demo/index.html（重看引導、換外觀、學習／筆記／檔案），裡面就是這個分支建好的同一份 App；
只在每頁最前面放 demo/shim.js（把往外連的路換成假的），並拿掉伺服器網址、Google 用戶端編號和金鑰。換一個分支重跑一次，就是那個分支的展示頁。"""
import pathlib, re, shutil, sys
R = pathlib.Path(__file__).resolve().parent.parent; O = pathlib.Path(sys.argv[1]).resolve()
if O.exists(): shutil.rmtree(O)
O.mkdir(parents=True); shim = '<script>' + (R / 'demo/shim.js').read_text() + '</script>'
PAGES = ['app.html', 'app-learn.html', 'app-notes.html', 'app-phone.html', 'mixa/engine.html']
SUB = [(r'AIza[\w-]{30,}', ''), (r'\d{10,}-[a-z0-9]{20,}\.apps\.googleusercontent\.com', 'demo'), (r'728866418475', ''),
       (r'qwen-relay\.richardkuo8696(\\?)\.workers(\\?)\.dev', r'demo\1.invalid'), (r'richardkuo8696', 'demo'), (r'\bwindow\.claude\b', 'window.__ntHost'), (r'Richard', '使用者'), (r'北科大電子系大一', '大'), (r'北科大?', '大學')]
# window.claude 要改名：展示頁所在的地方自己有一個同名、不能改寫的，撞名的話筆記和檔案會停在「載入中」
def clean(t):
    for a, b in SUB: t = re.sub(a, b, t)
    return t
need = set()
def put(rel, t=None):
    p = O / rel; p.parent.mkdir(parents=True, exist_ok=True)
    if t is None: t = clean((R / rel).read_text())
    p.write_text(t)
def refs(t): return set(re.findall(r'(?:mixa/v|\bv)/[\w.-]+\.[0-9a-f]{10}\.js', t))
for f in PAGES:
    if f == 'mixa/engine.html': t = (R / f).read_text(); put(f, t); need |= {'mixa/v/' + x.split('/')[-1] for x in refs(t)}; continue   # 引擎自己有安全規定（鎖住內嵌程式的指紋、不准往外連），一個字都不能動
    t = clean((R / f).read_text()); i = t.index('<head>') + 6 if '<head>' in t else t.index('>', t.index('<html')) + 1
    put(f, t[:i] + shim + t[i:]); need |= {'mixa/v/' + x.split('/')[-1] for x in refs(t)}
for f in sorted(need): put(f)
for f in sorted((R / 'sbe/lib').rglob('*')):
    if f.is_file() and f.name != 'world.js' and 'icons' not in f.relative_to(R / 'sbe/lib').parts[:-1]:   # 圖示庫、世界地圖用到才載，展示的那段課用不到
        (O / f.relative_to(R)).parent.mkdir(parents=True, exist_ok=True); shutil.copy(f, O / f.relative_to(R))
for f in ['index.html', 'seed.json']: shutil.copy(R / 'demo' / f, O / f)
L = [p for p in O.rglob('*') if p.is_file()]; print(len(L), 'files', round(sum(p.stat().st_size for p in L) / 1e6, 1), 'MB')
bad = [str(p.relative_to(O)) for p in L if p.suffix in ('.html', '.js', '.json') and re.search(r'AIza[\w-]{30}|sk-ant-\w{8}|richardkuo', p.read_text(errors='ignore'))]; print('殘留', bad)
sys.exit(bool(bad))
