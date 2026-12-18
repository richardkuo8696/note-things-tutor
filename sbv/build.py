#!/usr/bin/env python3
"""手機 2D 分鏡＋語音（sbv/）：產生 speak.js（念稿前處理＋繁轉簡字表，跟 Beta／3D 版共用 cine/ 的來源）。可重跑。"""
import pathlib, re, json
D = pathlib.Path(__file__).parent
t2s = json.loads(re.search(r'T2S_PAIRS = (".*");', (D.parent / 'cine/cine-t2s.js').read_text(encoding='utf8')).group(1))
speak = re.sub(r'^export ', '', (D.parent / 'cine/cine-speak.js').read_text(encoding='utf8'), flags=re.M)
js = ('/* build.py 產生，不要手改：念稿前處理 speakZH 與繁轉簡字表 */\n(function(){\n' + speak +
      '\nconst T2S=new Map(),a=Array.from(' + json.dumps(t2s, ensure_ascii=False) + ');for(let i=0;i+1<a.length;i+=2)T2S.set(a[i],a[i+1]);\n'
      'window.SPK={speakZH,t2s:t=>Array.from(t,c=>T2S.get(c)||c).join("")};\n})();\n')
(D / 'speak.js').write_text(js, encoding='utf8')
print('sbv/speak.js', len(js))
