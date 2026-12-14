# usage: python3 fix1214/normal_ai.py <in html> <out html>   （flow_fix2.py 之後跑；可重複套用）
# 他 12/14 11:49–11:51：「修體系」「規則不要太多，要有自我判斷能力而不是被綁死」「工具要能調用，他是自由的」「他就是一個正常的 AI」「所以不用導演了」
# 體系原因：決定權分散在程式各處、用關鍵字猜意思、程式的指示蓋過學生的話。
# 改法（讓老師當一個正常的 AI，程式不在背後操控）：
#  1. 程式主導的上課流程（Flow：自動換節、卡片、照稿、擋工具、規劃確認流程）預設關（localStorage ntut_flow='1' 才開）
#  2. 導演整個刪掉（fix1214/drop_director.py）
#  3. 規劃（plan_lesson）照實執行：結果整份交給老師，大綱顯示在畫板上；不鎖畫面與麥克風、不規定老師怎麼說
#  4. 老師講完、學生沒開口：由模型（Haiku）判斷老師是不是在等學生回應（不用關鍵字）；在等就不打擾，
#     不是在等就只送一句「學生沒有說話，你接著往下教」，內容由老師自己決定；學生一直沒開口時最多連續 12 次
import sys
s = open(sys.argv[1], encoding='utf-8').read()
if 'tj(said){' in s: raise SystemExit('already applied: run on a build without normal_ai')
R = [
 # 1 上課流程預設關
 ("const on=()=>!!key()&&localStorage.getItem('ntut_flow')!=='0'",
  "const on=()=>!!key()&&localStorage.getItem('ntut_flow')==='1'"),
 # 3 規劃照實交給老師
 ("if(goal)try{window.__planLock(1,'正在規劃課程大綱',13,50);}catch(e){}",
  "if(goal&&on())try{window.__planLock(1,'正在規劃課程大綱',13,50);}catch(e){}"),
 ("if(!P){say('（系統：這次沒有拿到規劃。",
  "if(!on()){if(!P){say('（系統：課程規劃這次沒有成功，你自己判斷怎麼教。）');return;}try{Flow.showPlan(false);}catch(e){}say('（系統：課程規劃好了，大綱已經顯示在畫板上。下面是規劃內容，給你參考，怎麼教由你自己決定：\\n'+(P.title||'')+(P.goal?'（目標：'+P.goal+'）':'')+(P.ex?'\\n貫穿的例子：'+P.ex:'')+'\\n'+P.segs.map((x,k)=>(k+1)+'. '+x.t+(x.q?'：'+x.q:'')+(x.pts&&x.pts.length?'\\n   重點：'+x.pts.join('；'):'')+(x.link?'\\n   怎麼接上一節：'+x.link:'')+(x.draw?'\\n   畫面建議：'+x.draw:'')).join('\\n')+'）');return;}if(!P){say('（系統：這次沒有拿到規劃。"),
 ("return '已經請 Claude 規劃課程（大約十秒）。",
  "if(!on())return '已經請 Claude 規劃，大約十到二十秒，好了會把整份規劃給你。等的時候你自己決定要跟學生聊什麼。';return '已經請 Claude 規劃課程（大約十秒）。"),
 # 4 等不等學生：模型判斷
 ("planTool(a){if(!key())",
  "tj(said){if(!key())return Promise.resolve(null);let rq='';try{rq=String(REDIR.lastU||'').slice(-160);}catch(e){}return call({system:'你在旁邊看一對一語音家教上課。老師剛講完一段話，學生還沒開口。判斷老師這段話最後是不是在等學生回應（問他問題、請他想、請他說、請他算、請他寫、請他確認或選擇），或學生最近說的話是要老師停、先別講、等他（這時一定要等，直到學生再開口）。只是自問自答、修辭性的問句、或講完一段準備往下講，都不算在等。\\n如果不是在等，再給老師一句下一步的建議（next）：好的家教會把剛剛那一點講透再往下（還沒舉具體例子就先舉例、還沒說為什麼就先說為什麼），內容要從剛剛那句自然接下去、沿用同一個例子和名詞，不要急著跳到新主題；規劃只是參考。next 寫具體要講什麼（20～50 字），不要套話。\\n只輸出 JSON：{\"wait\":true 或 false,\"next\":\"…\"}',messages:[{role:'user',content:(()=>{try{const r=rec(cur?cur.id:'_');const P=r.plan;return (cur?'科目：'+cur.name+'\\n':'')+(P&&P.segs?'這堂課的規劃（參考）：'+P.segs.map((x,k)=>(k+1)+'.'+x.t).join(' ')+(P.ex?'；貫穿的例子：'+P.ex:'')+'\\n':'')+'前面幾輪老師講的：'+(r.hist||[]).slice(-4).map(h=>String(h.m||'').slice(-200)).join('／')+'\\n';}catch(e){return '';}})()+'學生最近說的話：「'+rq+'」\\n老師剛講完的話：「'+String(said||'').slice(-500)+'」'}],max_tokens:200,effort:'low',m:'claude-haiku-5-5',task:'auto',tag:'下一步判斷',timeout:6000}).then(r=>{const m=/\\{[\\s\\S]*\\}/.exec(r.text||'');return m?JSON.parse(m[0]):null;}).catch(()=>null);},\n      planTool(a){if(!key())"),
 ("if(window.__asked)return;if(R.asks(s))return;",
  "if(window.__asked)return;const jid=R.jid=(R.jid||0)+1;R.jv=null;const P0=(s&&window.__flow&&__flow.tj)?__flow.tj(s):null;if(P0)P0.then(v=>{if(R.jid!==jid)return;R.jv=(v&&typeof v.wait==='boolean')?v:{wait:R.asks(s)};try{Ev.add('判讀',R.jv.wait?'老師在等學生回應':'老師沒在等，可以往下');}catch(e){}if(R.jv.wait){window.__asked=Date.now();stop();}});else R.jv={wait:!!s&&R.asks(s)};if(R.jv&&R.jv.wait)return;"),
 ("const W=(window.__flow&&__flow.fast())||R.wait;if(++q<W)return;",
  "const W=(window.__flow&&__flow.fast())||R.wait;if(++q<W)return;if(R.jv===null&&q<W+6)return;if(R.jv&&R.jv.wait){stop();return;}if(row>=12){stop();return;}"),
 ("Jobs.tell('（系統：學生沒有開口，代表他聽懂了、沒有問題。不要等他，也不要問「有沒有問題」。直接往下教下一個「新的」重點（照學習地圖的順序往下），已經講過的內容不要重講；先把下一個重點畫上畫板（複雜的用 claude_draw），畫面出現後才講。一個重點講完直接接下一個，不要停下來等他，除非你要他回答問題。'+'）');",
  "Jobs.tell('（系統：學生沒有說話，你接著往下教。'+(R.jv&&R.jv.next?'建議（參考，你自己判斷）：'+String(R.jv.next).slice(0,120):'')+'）');"),
 # 規劃結果不因為畫面或對話的變動作廢（只在換主題時作廢）
 (".then(P=>{if(ep!==REDIR.n||!live)return;if((window.__noPlan||0)>pt0)",
  ".then(P=>{if((on()&&ep!==REDIR.n)||!live)return;if((window.__noPlan||0)>pt0)"),
 # 學生說「等一下，可以畫…」被關鍵字當成要暫停，老師講完就沉默 2 分鐘 → 拿掉關鍵字；要不要等由下一步判斷看老師的回應決定
 ("held=/等一下|等等|先停|暫停|讓我想|我想一下|想一想|先不要講|安靜|不要講話|我自己(看|算|寫|想)/.test(String(u||''));",
  "held=false;"),
 # 學生剛說的話要在判讀前記好（原本 turnComplete 先判讀才更新 lastU，判讀看到的是上一句，叫停後照樣被催著往下）
 ("const said=capM.trim();try{Cont.arm(said);}catch(e){}",
  "const said=capM.trim();try{const u0=Echo.is(capU)?'':capU.trim();if(u0)REDIR.lastU=u0;}catch(e){}try{Cont.arm(said);}catch(e){}"),
 # 5 連貫＋大綱只是參考（他 11:52「務必改體系讓它上課連貫」、11:53「大綱也只是參考，依照使用者情況而定」）
 ("背景執行，呼叫後先和學生聊他的程度與目標；規劃完成會通知你，之後照規劃一段一段教。",
  "背景執行，規劃完成會把整份規劃給你。規劃只是參考：照學生的反應自己調整（他卡住就放慢或補基礎，他會了就跳過，他想換就換）。上課要連貫：每一段都從上一段自然接過來，用同一個例子往下推，名詞先定義再用，一段講完自己接下一段。"),
 ("規劃好之後系統會一段一段帶你走。",
  "規劃好會把整份規劃給你，只是參考，照學生的反應自己調整；每一段都從上一段接過來、同一個例子往下推，講完自己接下一段。"),
 ("學生沒有說要往下之前不要自己開始新的內容。",
  "從摘要最後教到的地方自然接下去。"),
 ("if(r.plan&&r.plan.segs)pl='\\n規劃進度：'",
  "if(r.plan&&r.plan.segs&&!(window.__flow&&__flow.on&&__flow.on()))pl='\\n這堂課的規劃（參考）：'+r.plan.segs.map((x,k)=>(k+1)+'.'+x.t).join('、')+(r.plan.ex?'；貫穿的例子：'+r.plan.ex:'');else if(r.plan&&r.plan.segs)pl='\\n規劃進度：'"),
 ("const sys=drawSystem();const ctx=(cur?'科目：'+cur.name+'\\n':'')+",
  "const sys=drawSystem();const ctx=(cur?'科目：'+cur.name+'\\n':'')+(()=>{try{const P=rec(cur?cur.id:'_').plan;return P&&P.segs?'這堂課的規劃（參考）：'+(P.title||'')+'：'+P.segs.map((x,k)=>(k+1)+'.'+x.t).join(' ')+(P.ex?'；貫穿的例子（畫面盡量沿用）：'+P.ex:'')+'\\n畫面要接著最近的對話往下推一步，沿用老師已經用過的名詞和例子。\\n':'';}catch(e){return '';}})()+"),
]
for a, b in R:
    if a not in s and b in s: print('already'); continue
    n = s.count(a)
    if n != 1: raise SystemExit('anchor count %d: %s' % (n, a[:80]))
    s = s.replace(a, b, 1)
open(sys.argv[2], 'w', encoding='utf-8').write(s); print('ok')
