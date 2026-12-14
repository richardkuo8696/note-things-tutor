# usage: python3 quiet/apply.py <in html> <out html>
# 安靜模式（不開麥克風，點選或打字回答老師）。可重複套用：先移除舊的 CSS/JS 區塊；主程式掛鉤已存在就跳過。
# 主程式只動 6 個小錨點（都是加東西，不改原有邏輯）。印出 !! WARN 代表主線錨點變了，要人工看。
import sys,os,re,datetime
D=os.path.dirname(os.path.abspath(__file__))
s=open(sys.argv[1],encoding='utf-8').read()
css=open(os.path.join(D,'quiet.css'),encoding='utf-8').read().rstrip('\n')
js=open(os.path.join(D,'quiet.js'),encoding='utf-8').read().rstrip('\n')
assert '</style' not in css and '</script' not in js
s=re.sub(r'/\* ===== quiet mode \(安靜模式\) =====.*?/\* ===== end quiet mode ===== \*/\n?','',s,flags=re.S)
s=re.sub(r'<script id="quietJs">.*?</script>\n?','',s,flags=re.S)
i=s.index('</style>');s=s[:i]+css+'\n'+s[i:]
i=s.rindex('</body>');s=s[:i]+'<script id="quietJs">\n'+js+'\n</script>\n'+s[i:]
P=[
 ('kb','window.__main=function(KB){','window.__main=function(KB){window.__qkb=KB;'),
 ('openMic','async function openMic(){',"async function openMic(){if(window.__quiet&&__quiet.on){stream=null;try{actx=new AudioContext({latencyHint:'balanced'});}catch(e){actx=new AudioContext();}pctx=actx;try{await actx.resume();}catch(e){}outNode=null;await Player.init(actx);try{Ev.add('語音鍵','安靜模式：只開播放')}catch(e){}return;}"),
 ('hint',"hint('開啟麥克風…')","hint(window.__quiet&&__quiet.on?'連線中…':'開啟麥克風…')"),
 ('sys',"+(window.__learn?window.__learn.sys():'')}]}","+(window.__learn?window.__learn.sys():'')+(window.__quiet&&__quiet.on?__quiet.sys():'')}]}"),
 ('turn','Rep.done(capM,sc);pushHist();','try{window.__quiet&&__quiet.turn(capM,capU,sc);}catch(e){}Rep.done(capM,sc);pushHist();'),
 ('api','\nfunction GM(){',"\nwindow.__qsend=function(t){t=String(t||'').trim();if(!t)return;try{if(document.body.classList.contains('ai'))stopPlay();}catch(e){}try{Cont.user(t);}catch(e){}try{Ev.add('學生(安靜)',t.slice(0,60));}catch(e){}sendText(t);try{$('cap').textContent='你：'+t;}catch(e){}};\nwindow.__qtell=function(t){if(live&&ws&&ws.readyState===1)ws.send(JSON.stringify({realtimeInput:{text:t}}));};\nwindow.__qlive=function(){return {want:!!wantLive,live:!!(live&&ws&&ws.readyState===1)};};\nwindow.__qstop=function(){if(wantLive){stopAll();hint('按一下開始，問什麼都可以');}};\nwindow.__qmicOff=function(){try{stream&&stream.getTracks().forEach(t=>t.stop());}catch(e){}};\nwindow.__qcur=function(){return cur;};\nfunction GM(){"),
 ('cats',"\nwindow.__qcur=function(){return cur;};","\nwindow.__qcur=function(){return cur;};\nwindow.__qcats=function(){return cats;};\nwindow.__qrec=function(id){return rec(id);};\nwindow.__qpick=function(id){pickCat(id);};"),
]
for lab,a,b in P:
  if b in s or (lab=='api' and 'window.__qsend=function' in s):print('hook',lab,'already');continue
  n=s.count(a)
  if n!=1:print('!! WARN anchor',lab,'count',n);continue
  s=s.replace(a,b,1);print('hook',lab,'ok')
# 版本標示（設定標題旁）
now=datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8)))
s,k=re.subn(r'(<small id="buildV"[^>]*>)版本 [^<]*(</small>)',lambda m:m.group(1)+'版本 %d/%d %02d:%02d'%(now.month,now.day,now.hour,now.minute)+m.group(2),s,count=1)
if not k:print('!! WARN buildV not found')
open(sys.argv[2],'w',encoding='utf-8').write(s)
