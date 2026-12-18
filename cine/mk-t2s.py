#!/usr/bin/env python3
"""產生 cine/cine-t2s.js：念稿前繁轉簡的字表（從 m/s2t.js 反推，跟 beta/build.py 同一個做法）。
簡體念起來比較不會被念稿模型讀錯（例如「電」念成「點」）。改 m/s2t.js 後重跑：python3 cine/mk-t2s.py"""
import pathlib, json
D = pathlib.Path(__file__).parent
s = (D.parent / 'm/s2t.js').read_text(encoding='utf8')
i = s.find('const D=') + len('const D='); j = s.find('};const M=', i) + 1
ms = list(json.loads(s[i:j])['M']); R = {}
for k in range(0, len(ms) - 1, 2):
    a, b = ms[k], ms[k + 1]
    if a != b and b not in R: R[b] = a
R.update({'裡': '里', '臺': '台', '髮': '发', '於': '于', '乾': '干'})  # 反推表沒有或推成異體字的常用字
pairs = ''.join(k + v for k, v in R.items())
(D / 'cine-t2s.js').write_text('/* 自動產生（cine/mk-t2s.py），不要手改：念稿前繁轉簡字表，每兩個字一組（繁、簡） */\nexport const T2S_PAIRS = ' + json.dumps(pairs, ensure_ascii=False) + ';\n', encoding='utf8')
print(len(R), 'pairs')
