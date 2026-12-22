"""把頁面裡的大段程式搬到分開的檔案（mixa/v/，內容雜湊檔名，跟 MIX A 其他程式同一套）。
為什麼：3.5 MB 全寫在 HTML 裡，瀏覽器只能邊讀邊編譯，全擠在主執行緒上；分成檔案後會同時下載、在背景先編譯。
12/22 量（慢 4 倍、沒有快取）：首頁出現 3.77 → 3.07 秒。放 mixa/v/ 是因為平板的打包和自動更新本來就會帶上這個資料夾。
執行順序不變：都是一般的 <script src>，照原本的位置一支一支跑。"""
import hashlib, pathlib, re, sys

MIN = 20000
V = pathlib.Path(__file__).resolve().parent.parent / 'mixa' / 'v'
# open/boot.js（打開就上課）要在 HTML 裡改這一句，所以那一段留在原地
KEEP = ('const G = { hist: [], sid:',)


def split(h, name):
    used = set()

    def one(m):
        attrs, body = m.group(1), m.group(2)
        if re.search(r'\bsrc\s*=|\btype\s*=\s*"(?!module")', attrs) or len(body) < MIN or any(k in body for k in KEEP):
            return m.group(0)
        b = body.encode('utf8')
        f = f'{name}{len(used)}.{hashlib.sha1(b).hexdigest()[:10]}.js'
        V.mkdir(exist_ok=True)
        (V / f).write_bytes(b)
        used.add(f)
        return f'<script{attrs} charset="utf-8" src="mixa/v/{f}"></script>'

    h = re.sub(r'<script\b([^>]*)>([\s\S]*?)</script>', one, h)
    if not used:
        sys.exit(f'app/split.py: {name} 沒有搬出任何程式')
    for old in V.glob(f'{name}[0-9]*.*.js'):
        if old.name not in used:
            old.unlink()
    print(f'app: {name} 搬出 {len(used)} 支程式，頁面剩 {len(h)} 字')
    return h
