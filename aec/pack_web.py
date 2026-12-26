#!/usr/bin/env python3
"""平板 APK 瘦身：網頁檔在幾個資料夾各放一份（assets/vendor 和 assets/tutor/vendor、v5-notes 和 notes/index…），
而 APK（zip）每個檔案各自壓縮，重複的內容就各佔一次。這裡把每個檔切成「片段」，相同的只留一份，再用 xz 壓；
App 要哪個檔案，WebPack.java 就照索引把片段接回去，內容一個 byte 都不差（下面會自己驗一次）。

用法：pack_web.py assets資料夾
產生 pk/index.txt（每行：路徑、長度、片段清單）和 pk/<編號>.x（xz）或 .r（原樣），並刪掉已收進去的原檔。
由 Java 直接讀的檔案（webver.json、tutor/key.txt、aec/）和小檔不動。"""
import collections, hashlib, lzma, os, re, sys, zlib
A = sys.argv[1].rstrip('/')
MIN = 16384         # 比這短的重複不值得切
WORD = 64           # 比這短的小段（括號、常見字）到處都有，不拿來判斷是否重複
KEEP = re.compile(r'^(aec/|pk/|webver\.json$|tutor/key\.txt$|notes/seed/|tutor/music/)')
F = {}
for d, _, fs in os.walk(A):
    for f in fs:
        p = os.path.relpath(os.path.join(d, f), A).replace(os.sep, '/')
        if KEEP.match(p) or os.path.getsize(os.path.join(A, p)) < 4096: continue
        F[p] = open(os.path.join(A, p), 'rb').read()

# 1. 切成小段（換行、分號、大括號結尾；內嵌的字型圖片 base64 自己一段），記下每段出現在哪些檔案
def cut(b):
    for i, s in enumerate(re.split(rb'([A-Za-z0-9+/=]{8192,})', b)):
        if i % 2: yield s
        else: yield from re.findall(rb'[^\n;}]*[\n;}]|[^\n;}]+$', s)

tok, own, same = {}, collections.defaultdict(set), {}
for p in sorted(F): same.setdefault(F[p], p)      # 整個檔案一樣的，只切第一個
for b, p in same.items():
    tok[p] = [(hashlib.blake2b(t, digest_size=8).digest(), t) for t in cut(b)]
    for h, _ in tok[p]: own[h].add(p)

# 2. 連續、出現在同一批檔案裡的小段併成一個片段；太短的併進前後的獨有內容
pieces, index = {}, []
done = {}
for p in sorted(F):
    if same[F[p]] != p: index.append((p, len(F[p]), done[same[F[p]]])); continue
    runs = []
    for h, t in tok[p]:
        o = frozenset(own[h])
        blob = len(t) >= 8192 and not re.search(rb'[^A-Za-z0-9+/=]', t)   # 內嵌檔自成一段，前後文不同也認得出是同一個
        if runs and not blob and not runs[-1][2] and (len(t) < WORD or runs[-1][0] == o): runs[-1][1].append(t)
        else: runs.append([o, [t], blob])
    out = []
    for o, ts, _ in runs:
        b = b''.join(ts); shared = len(o) > 1 and len(b) >= MIN
        if not shared and out and not out[-1][0]: out[-1][1].append(b)
        else: out.append([shared, [b]])
    names = []
    for _, bs in out:
        b = b''.join(bs); n = hashlib.sha256(b).hexdigest()[:16]
        pieces[n] = b; names.append(n)
    done[p] = names
    index.append((p, len(F[p]), names))

# 3. 寫出片段：xz 明顯比較小才用
os.makedirs(A + '/pk', exist_ok=True)
name = {}
for n, b in pieces.items():
    # 字典只開到片段大小、最多 4 MB：解壓時 App 會照這個大小配記憶體（預設的 64 MB 會把平板記憶體吃光）
    size = min(4 << 20, max(4096, 1 << (len(b) - 1).bit_length()))
    x = lzma.compress(b, format=lzma.FORMAT_XZ, check=lzma.CHECK_CRC32, filters=[{'id': lzma.FILTER_LZMA2, 'preset': 9, 'dict_size': size}])
    small = len(x) < 0.97 * len(zlib.compress(b, 9))
    name[n] = n + ('.x' if small else '.r')
    open(f'{A}/pk/{name[n]}', 'wb').write(x if small else b)
with open(A + '/pk/index.txt', 'w', encoding='utf-8') as f:
    for p, size, ns in index: f.write(f'{p}\t{size}\t' + ' '.join(f'{name[n]}:{len(pieces[n])}' for n in ns) + '\n')

# 4. 照索引接回去，和原檔逐 byte 比，全部相同才刪原檔
def load(n): b = open(f'{A}/pk/{n}', 'rb').read(); return lzma.decompress(b) if n.endswith('.x') else b
for line in open(A + '/pk/index.txt', encoding='utf-8'):
    p, size, ns = line.rstrip('\n').split('\t')
    if b''.join(load(s.split(':')[0]) for s in ns.split()) != F[p]: sys.exit('接回來不一樣：' + p)
for p in F: os.remove(os.path.join(A, p))
print(len(F), '個檔案', len(pieces), '個片段', round(sum(map(len, F.values())) / 1e6, 1), 'MB →',
      round(sum(os.path.getsize(f'{A}/pk/{f}') for f in os.listdir(A + '/pk')) / 1e6, 1), 'MB')
