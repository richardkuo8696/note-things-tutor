# usage: python3 director/apply.py <in html> <out html>
# 導演（單一出口＋訊息來源記錄）。可重複套用：先移除舊的 JS 區塊；主程式掛鉤已存在就跳過。
# 主程式只加 7 個小掛鉤（都是加東西，不改原有邏輯）。錨點找不到會直接報錯停下來。
import sys, os, re, datetime
D = os.path.dirname(os.path.abspath(__file__))
s = open(sys.argv[1], encoding='utf-8').read()
js = open(os.path.join(D, 'director.js'), encoding='utf-8').read().rstrip('\n')
assert '</script' not in js
s = re.sub(r'<script id="directorJs">.*?</script>\n?', '', s, flags=re.S)
i = s.rindex('</body>')
s = s[:i] + '<script id="directorJs">\n' + js + '\n</script>\n' + s[i:]
P = [
    ('ws', 'function __evWS(w){const snd=w.send.bind(w);w.send=d=>{',
     'function __evWS(w){const snd=w.send.bind(w);w.send=d=>{if(window.__dir&&!w.__dp){let h=false;try{h=__dir.out(d,x=>{w.__dp=1;try{w.send(x);}finally{w.__dp=0;}});}catch(e){}if(h)return;}'),
    ('student', 'function sendText(t){try{GT.userText();}catch(e){}',
     'function sendText(t){try{GT.userText();}catch(e){}window.__dirU=t;'),
    ('sc', 'const sc=m.serverContent;if(!sc)return;GT.content(sc);',
     'const sc=m.serverContent;if(!sc)return;GT.content(sc);try{window.__dir&&__dir.sc(sc);}catch(e){}'),
    ('tool', 'if(m.toolCall&&m.toolCall.functionCalls){Player.end();',
     "if(m.toolCall&&m.toolCall.functionCalls){Player.end();try{window.__dir&&__dir.tool(m.toolCall.functionCalls.map(f=>f.name).join(','));}catch(e){}"),
    ('ready', 'if(m.setupComplete){try{window.__commAudio&&__commAudio(true);}catch(e){}',
     'if(m.setupComplete){try{window.__commAudio&&__commAudio(true);}catch(e){}try{window.__dir&&__dir.ready();}catch(e){}'),
    ('panel', "__ev.text():'');};",
     "__ev.text():'')+(window.__dir?'\\n\\n'+__dir.text():'');};"),
    ('copy', 'navigator.clipboard.writeText(Jobs.text())',
     "navigator.clipboard.writeText($('perfOut').textContent||Jobs.text())"),
]
for lab, a, b in P:
    if b in s or (lab == 'student' and 'window.__dirU=t;' in s):
        print('hook', lab, 'already'); continue
    n = s.count(a)
    if n != 1:
        raise SystemExit('!! anchor %s count %d' % (lab, n))
    s = s.replace(a, b, 1); print('hook', lab, 'ok')
now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8)))
s, k = re.subn(r'(<small id="buildV"[^>]*>)版本 [^<]*(</small>)', lambda m: m.group(1) + '版本 %d/%d %02d:%02d' % (now.month, now.day, now.hour, now.minute) + m.group(2), s, count=1)
if not k:
    raise SystemExit('!! buildV not found')
open(sys.argv[2], 'w', encoding='utf-8').write(s)
print('ok', now.strftime('%m/%d %H:%M'))
