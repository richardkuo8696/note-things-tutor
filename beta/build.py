#!/usr/bin/env python3
"""Note Things Beta（三段式語音）：把 bridge.js 內嵌進 beta/v5-learn.html。
beta/ 是 biz/（平板網頁版）在 12/15 整份複製的獨立副本；biz 和 tri 原版都不動。
bridge.js 插在商業版轉接程式之後（它改寫了 WebSocket），可重跑：舊的那段會被換掉。"""
import pathlib, time, json, re
D = pathlib.Path(__file__).parent
s = (D.parent / 'm/s2t.js').read_text(encoding='utf8')
i = s.find('const D=') + len('const D='); j = s.find('};const M=', i) + 1
ms = list(json.loads(s[i:j])['M']); R = {}
for k in range(0, len(ms) - 1, 2):
    a, b = ms[k], ms[k + 1]
    if a != b and b not in R: R[b] = a
t2s = ''.join(k + v for k, v in R.items())
# 念稿字表與念法前處理跟 3D 版共用（cine/mk-t2s.py 產生的表含手動補的常用字）
t2s = json.loads(re.search(r'T2S_PAIRS = (".*");', D.parent.joinpath('cine/cine-t2s.js').read_text(encoding='utf8')).group(1))
speak = re.sub(r'^export ', '', D.parent.joinpath('cine/cine-speak.js').read_text(encoding='utf8'), flags=re.M)
js = (D / 'bridge.js').read_text(encoding='utf8').replace('@@BUILD@@', time.strftime('%m%d.%H%M')).replace('@@T2S@@', t2s).replace('/*@@SPEAK@@*/', speak).replace('/*@@READ@@*/', (D / 'say-read.js').read_text(encoding='utf8')).replace('/*@@GAP@@*/', (D / 'say-gap.js').read_text(encoding='utf8'))
assert '</script' not in js
blk = '<!--tri-bridge--><script>\n' + js + '\n</script><!--/tri-bridge-->'
p = D / 'v5-learn.html'; h = p.read_text(encoding='utf8')
h = re.sub(r'<!--tri-bridge-->.*?<!--/tri-bridge-->', '', h, flags=re.S)
anchor = '<style id="ntHide">'
assert h.count(anchor) == 1
h = h.replace(anchor, blk + anchor)
# 12/16 測試發現：新裝的 APK 沒有 nt_dev（文字 AI 連線設定），畫圖走 nt:text 會「AI 服務尚未設定」。
# 在轉接程式（nt shim）之前補一份預設：文字直連 Anthropic（金鑰由 App 自己帶），語音由 bridge 接手。已經有設定就不動。
pre = ('<!--beta-cfg--><script>try{var L=localStorage,C=JSON.parse(L.getItem("nt_dev")||"null")||{};var ch=0;'
  'if(!C.text||!C.text.url){C.text={url:"https://api.anthropic.com/v1/messages",hp:"anthropic-",key:"",map:[["nbrain-","claude-"],["kfast","haiku"],["ksmart","sonnet"],["kbest","opus"]]};ch=1;}'
  'if(!C.voice||!C.voice.url){C.voice={url:"wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent",key:"",map:[["nvoice-","gemini-"]]};ch=1;}'
  'if(ch)L.setItem("nt_dev",JSON.stringify(C));}catch(e){}</script><!--/beta-cfg-->')
h = re.sub(r'<!--beta-cfg-->.*?<!--/beta-cfg-->', '', h, flags=re.S)
sh = '<script>/* nt shim */'
assert h.count(sh) == 1
h = h.replace(sh, pre + sh)
# 12/16 Richard：標題卡一出現就消失（佔位卡，實驗 12）太短太突然 → beta 拿掉，畫圖直接等正圖
h = h.replace('window.__labOnly=[1,3,4,10,12,22]', 'window.__labOnly=[1,3,4,10,22]')
# 12/16 介面更簡潔：首頁三個膠囊（ui-learn.html），工具列收進「更多」（ui-shell.html）
h = re.sub(r'<!--beta-ui-->.*?<!--/beta-ui-->', '', h, flags=re.S)
k = h.rfind('</body>'); assert k > 0
h = h[:k] + (D / 'ui-learn.html').read_text(encoding='utf8') + h[k:]
p.write_text(h, encoding='utf8')
v = D / 'v5.html'; t = v.read_text(encoding='utf8')
t = re.sub(r'<!--beta-cfg-->.*?<!--/beta-cfg-->', '', t, flags=re.S); assert t.count(sh) == 1; t = t.replace(sh, pre + sh)
t = re.sub(r'\n*<!--beta-ui-->.*?<!--/beta-ui-->', '', t, flags=re.S)
assert t.count('</head>') == 1
t = t.replace('</head>', (D / 'ui-shell.html').read_text(encoding='utf8') + '</head>', 1)
t = re.sub(r'<title>[^<]*</title>', '<title>Note Things Beta</title>', t, count=1)
v.write_text(t, encoding='utf8')
nf = D / 'v5-notes.html'; u = nf.read_text(encoding='utf8')
u = re.sub(r'<!--beta-cfg-->.*?<!--/beta-cfg-->', '', u, flags=re.S); assert u.count(sh) == 1; nf.write_text(u.replace(sh, pre + sh), encoding='utf8')
print('beta/v5-learn.html', len(h), 't2s', len(R))
