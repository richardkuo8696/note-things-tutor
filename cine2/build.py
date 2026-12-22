#!/usr/bin/env python3
"""python3 cine2/build.py：從 2D 引擎（mixa/、vcmp/）抽出提示詞和登入程式，並換新版本號。只讀那些檔案，不改它們。"""
import importlib.util, json, pathlib, re, sys, time
D = pathlib.Path(__file__).resolve().parent; R = D.parent
sp = importlib.util.spec_from_file_location('vb', R / 'vcmp' / 'build.py'); vb = importlib.util.module_from_spec(sp); sp.loader.exec_module(vb)
AP = json.loads(vb.sb_prompts()['AP'])
AP = AP.replace('10. map：世界地圖。', '10. map：地圖（世界或區域）。國名、地名直接寫中文，座標由引擎內建。').replace('- 4～6 格。', '- ')
mv = (R / 'mixa' / 'mix-voice.js').read_text(encoding='utf8')
a, b = mv.index('const GEN='), mv.index('function genx(')
src = mv[a:b].rstrip()
if '__SB_' in src: sys.exit('抽出範圍不對')
kinds = sorted(set(re.findall(r'"kind":"([a-zA-Z0-9]+)"', AP + src.replace('\\"', '"'))))
(D / 'prompt2d.js').write_text('/* 由 build.py 從 2D 引擎產生，不要手改 */\nexport const AP = ' + json.dumps(AP, ensure_ascii=False) + ';\n' + src + '\nexport { GEN, GX };\nexport const KINDS2D = ' + json.dumps(kinds) + ';\n', encoding='utf8')
# 地名座標跟 2D 地圖用同一份
gz = re.search(r'const PL = `([^`]+)`', (R / 'mixa' / 'geo.js').read_text(encoding='utf8')).group(1).replace('\n', ''); pl = {}
for r in gz.split('|'):
    if '=' not in r: continue
    ns, ll = r.rsplit('=', 1); lon, lat = map(float, ll.split(','))
    for n in ns.split(','):
        if n: pl.setdefault(n, [lat, lon])
if len(pl) < 100: sys.exit('地名表抽取失敗')
(D / 'places.js').write_text('/* 由 build.py 從 mixa/geo.js 產生 */\nexport const PLACES = ' + json.dumps(pl, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf8')
cid = re.search(r"GDRIVE_CID\s*=\s*'([^']+)'", (R / 'mixa' / 'build.py').read_text(encoding='utf8')).group(1)
(D / 'srv.js').write_text((R / 'mixa' / 'server.js').read_text(encoding='utf8').replace('@@GDRIVE_CID@@', cid), encoding='utf8')
v = time.strftime('%Y%m%d%H%M%S')
own = ['app.js', 'lesson.js', 'stage.js', 'kit.js', 'rigs.js', 'rigs-mech.js', 'rigs-em.js', 'rigs-chem.js', 'rigs-earth.js', 'rigs-math.js', 'screen.js', 'places.js', 'prompt.js', 'prompt2d.js']
dep = ['cine-assets.js', 'cine-expr.js', 'cine-lib.js', 'cine-kit.js', 'vendor/three-cine.min.js']
imap = {'imports': {**{'./' + f: './' + f + '?v=' + v for f in own}, **{'../cine/' + f: '../cine/' + f + '?v=' + v for f in dep}}}
p = D / 'index.html'; s = p.read_text(encoding='utf8')
s = re.sub(r'(<script type="importmap" id="ver">).*?(</script>)', lambda m: m[1] + json.dumps(imap) + m[2], s, flags=re.S)
s = re.sub(r'src="\./(app|srv)\.js[^"]*"', lambda m: f'src="./{m[1]}.js?v={v}"', s)
p.write_text(s, encoding='utf8'); print('version', v, '2D kinds', len(kinds), 'prompt2d', len(AP) + len(src))
