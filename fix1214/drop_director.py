# usage: python3 fix1214/drop_director.py <in html> <out html>
# 他 12/14 11:52：「導演直接刪」。移除 director.js 區塊與 6 個掛鉤（剪貼簿複製整個面板的改動保留）。可重複套用。
import sys, re, importlib.util, os
s = open(sys.argv[1], encoding='utf-8').read()
s = re.sub(r'<script id="directorJs">.*?</script>\n?', '', s, flags=re.S)
P = [
 ('function __evWS(w){const snd=w.send.bind(w);w.send=d=>{if(window.__dir&&!w.__dp){let h=false;try{h=__dir.out(d,x=>{w.__dp=1;try{w.send(x);}finally{w.__dp=0;}});}catch(e){}if(h)return;}', 'function __evWS(w){const snd=w.send.bind(w);w.send=d=>{'),
 ('function sendText(t){try{GT.userText();}catch(e){}window.__dirU=t;', 'function sendText(t){try{GT.userText();}catch(e){}'),
 ('const sc=m.serverContent;if(!sc)return;GT.content(sc);try{window.__dir&&__dir.sc(sc);}catch(e){}', 'const sc=m.serverContent;if(!sc)return;GT.content(sc);'),
 ("if(m.toolCall&&m.toolCall.functionCalls){Player.end();try{window.__dir&&__dir.tool(m.toolCall.functionCalls.map(f=>f.name).join(','));}catch(e){}", 'if(m.toolCall&&m.toolCall.functionCalls){Player.end();'),
 ('if(m.setupComplete){try{window.__commAudio&&__commAudio(true);}catch(e){}try{window.__dir&&__dir.ready();}catch(e){}', 'if(m.setupComplete){try{window.__commAudio&&__commAudio(true);}catch(e){}'),
 ("__ev.text():'')+(window.__dir?'\\n\\n'+__dir.text():'');};", "__ev.text():'');};"),
]
for a, b in P:
    n = s.count(a)
    if n == 0: print('gone'); continue
    if n != 1: raise SystemExit('count %d %s' % (n, a[:60]))
    s = s.replace(a, b, 1)
assert '__dir' not in s.replace('__dirU','').replace('__dirty','') or print('note: __dir refs remain', s.count('__dir'))
open(sys.argv[2], 'w', encoding='utf-8').write(s); print('ok')
