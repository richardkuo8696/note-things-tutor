"""讀 cuts.js 拍的畫面，找出突然跳切的地方。python3 app/test/cuts.py 資料夾 [最小面積]
一小格（4×4 像素）算「跳」：這一步就走完它全部變化的七成以上。同一塊地方整片同時跳、而且前後一步都沒有在動，才算跳切；
正在移動的東西每一步都有一條邊在變，前後面積差不多，不會被算進來。"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
out = sys.argv[1]; MIN = int(sys.argv[2]) if len(sys.argv) > 2 else 2600
total = 0; cards = []
for g in sorted(os.listdir(out)):
    rj = os.path.join(out, g, 'rec.json')
    if not os.path.exists(rj): continue
    for n, r in enumerate(json.load(open(rj))):
        A = []
        for i in range(len(r['F'])):
            im = Image.open(f'{out}/{g}/{n}_{i}.jpg').convert('RGB'); A.append(np.asarray(im.resize((im.width // 4, im.height // 4), Image.BOX), dtype=np.int16))
        A = np.stack(A); rng = (A.max(0) - A.min(0)).max(-1); d = np.abs(np.diff(A, axis=0)).max(-1); hot = (d >= 9) & (d >= .7 * rng)
        hits = []; K = 40; H, W = hot.shape[1:]; reg = {}   # 分成 160×160 像素的方塊各自判斷：別的地方正在動，不會蓋掉這一塊的跳切
        for y in range(0, H, K):
            for x in range(0, W, K):
                h = hot[:, y:y + K, x:x + K].sum((1, 2)) * 16; m = (d[:, y:y + K, x:x + K] >= 9).sum((1, 2)) * 16
                for i in np.nonzero(h >= 1600)[0]:
                    nb = max([m[j] for j in (i - 1, i + 1) if 0 <= j < len(m)] or [0])
                    if h[i] >= 2.2 * nb: reg.setdefault(int(i), []).append((x, y))
        for i, L in reg.items():
            k = np.zeros((H, W), bool)
            for x, y in L: k[y:y + K, x:x + K] = True
            k &= hot[i]; ar = int(k.sum()) * 16
            if ar < MIN: continue
            ys, xs = np.nonzero(k); x0, x1 = (np.percentile(xs, [2, 98]) * 4).astype(int); y0, y1 = (np.percentile(ys, [2, 98]) * 4).astype(int); hits.append((ar, i, x0, y0, x1, y1))
        for ar, i, x0, y0, x1, y1 in sorted(hits, reverse=True)[:4]:
            t0, t1 = r['F'][i], r['F'][i + 1]; who = {}
            for t, e, w, x, y, W, H in r['log']:
                if t0 - 40 <= t <= t1 + 10 and W * H > 0:
                    ix = max(0, min(x1, x + W) - max(x0, x)) * max(0, min(y1, y + H) - max(y0, y)); u = W * H + (x1 - x0) * (y1 - y0) - ix; s = ix / max(1, u)
                    if s > .15: who[f'{e} {w}'] = max(who.get(f'{e} {w}', 0), s)
            top = ' / '.join(k for k, _ in sorted(who.items(), key=lambda q: -q[1])[:4]); total += 1
            print(f"{g:7} {r['name']:12} 第 {t0 - r['F'][0]:4} 毫秒（這一步 {t1 - t0} 毫秒） 面積 {ar:7} 位置 {x0},{y0}-{x1},{y1}  {top}")
            L = [Image.open(f'{out}/{g}/{n}_{k}.jpg').convert('RGB') for k in (i, i + 1)]; c = Image.new('RGB', (L[0].width + 6, L[0].height // 2 + 4), 'red')
            for k, im in enumerate(L):
                ImageDraw.Draw(im).rectangle((x0, y0, x1, y1), outline='red', width=3); c.paste(im.resize((im.width // 2, im.height // 2)), (k * (im.width // 2 + 6), 0))
            cards.append((f"{len(cards) + 1}", c))
print('合計', total, '處')
if cards:
    w, h = cards[0][1].size; w //= 2; h //= 2; k = 3
    for pg in range(0, len(cards), 24):
        P = cards[pg:pg + 24]; s = Image.new('RGB', (w * k, h * ((len(P) + k - 1) // k)), 'white')
        for i, (t, c) in enumerate(P): s.paste(c.resize((w, h)), (i % k * w, i // k * h)); ImageDraw.Draw(s).text((i % k * w + 4, i // k * h + 4), t, fill='red')
        s.save(f'{out}/cuts{pg // 24}.png')
