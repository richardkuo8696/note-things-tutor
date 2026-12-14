#!/usr/bin/env python3
"""插話更靈敏（他 12/14 17:05 同意三點）：
1. Gate 門檻加成最多 2 倍，30 秒半衰自動降回（原本每次回音打斷 ×1.5、最多 ×4、整堂不降）。
2. Gate 判定他開口（連續 0.2 秒，原 0.3）時，播放端先把老師音量壓到 15%；1.5 秒內 Google 沒說被打斷就恢復。
3. Gemini startOfSpeechSensitivity 改 HIGH。套在 speed_buf 之後。"""
import sys
p=sys.argv[1] if len(sys.argv)>1 else 'index.html'
s=open(p,encoding='utf-8').read()
if '__duck' in s: sys.exit('已套用')
def rep(a,b):
    global s
    assert s.count(a)==1,('錨點',a[:70],s.count(a))
    s=s.replace(a,b)
# 1 門檻加成：上限 2、會衰減
rep("boost(){boost=Math.min(4,boost*1.5);return boost;},get b(){return boost;}};",
    "boost(){boost=Math.min(2,bst()*1.5);bT=performance.now();return boost;},get b(){return bst();}};\n  function bst(){return 1+(boost-1)*Math.pow(0.5,(performance.now()-bT)/30000);}")
rep("let echo=0.004,hot=0,openUntil=0,ring=[],pre=null,boost=1,spk=false,spkT=0;",
    "let echo=0.004,hot=0,openUntil=0,ring=[],pre=null,boost=1,bT=0,spk=false,spkT=0;")
rep("function thr(){return Math.max(+store.get('bargein','0.035'),echo*3.2)*boost;}",
    "function thr(){return Math.max(+store.get('bargein','0.035'),echo*3.2)*bst();}")
# 2 開口先壓低音量
rep("if(hot>=300){openUntil=now+1200;hot=0;pre=ring.slice(0,-1);ring=[];",
    "if(hot>=200){openUntil=now+1200;hot=0;pre=ring.slice(0,-1);ring=[];try{window.__duck(true);}catch(e){}")
rep("else if(m.t==='cfg'){if(m.pr)this.pr=m.pr;}",
    "else if(m.t==='cfg'){if(m.pr)this.pr=m.pr;}\n      else if(m.t==='duck'){this.dk=m.g;}")
rep("    this.r=r;const bf=(w-r)/this.sr;",
    "    if(this.dg===undefined){this.dg=1;this.dk=1;}if(this.dk!==1||this.dg!==1){for(let i=0;i<o.length;i++){this.dg+=(this.dk-this.dg)*0.004;o[i]*=this.dg;}if(Math.abs(this.dg-this.dk)<0.002)this.dg=this.dk;}\n    this.r=r;const bf=(w-r)/this.sr;")
rep("speed(){if(node)node.port.postMessage({t:'cfg',pr:pr()});},",
    "speed(){if(node)node.port.postMessage({t:'cfg',pr:pr()});},\n    duck(g){if(node)node.port.postMessage({t:'duck',g});},")
rep("window.__player=Player;",
    "window.__player=Player;\n/* 插話：一聽到學生開口先把老師壓小聲，Google 1.5 秒內沒說被打斷（多半是雜音）就恢復 */\nwindow.__duck=(()=>{let tm=0;return on=>{clearTimeout(tm);try{Player.duck(on?0.15:1);}catch(e){}if(on)tm=setTimeout(()=>{try{Player.duck(1);}catch(e){}},1500);};})();")
rep("function stopPlay(){Player.flush();",
    "function stopPlay(){Player.flush();try{window.__duck(false);}catch(e){}")
# 3 Google 靈敏度
rep("startOfSpeechSensitivity:'START_SENSITIVITY_LOW'","startOfSpeechSensitivity:'START_SENSITIVITY_HIGH'")
open(p,'w',encoding='utf-8').write(s)
print('ok')
