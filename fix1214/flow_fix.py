# usage: python3 fix1214/flow_fix.py <in html> <out html>   （teach_fix.py 之後、director/apply.py 之前跑）
# 他 12/14 10:33：「除了老師問我問題才會停，否則就不會停」沒做到；不連貫是規劃的問題，每一節被當成獨立部分教。
# 1) 老師不停：
#    a. 原本「目前沒有待教的段落」時（沒有大綱、或大綱教完）根本不啟動往下教 → 一律啟動
#    b. 原本句尾是「嗎／呢／？」就當作在問學生 → 改成最後一句是問句且是對學生說的（你、換你、試試看…）才等
#    c. 原本流程卡著（規劃中、剛把關完…）時直接放棄 → 每秒重試，卡太久才用通用的「往下教」
#    d. 拿掉「連續五次後停下來出題」
# 2) 大綱連貫：每一節生成卡片／主畫面時，帶上整份大綱、現在第幾節、上一節實際教了什麼、怎麼接、貫穿的例子（規劃多一個 ex 欄位）
# 3) 規劃判斷統一：判讀（Haiku）多一個 plan 欄位；他說「不用規劃／直接講」→ 20 分鐘內不規劃（含 Gemini 自己叫 plan_lesson），進行中的規劃作廢
import sys
s = open(sys.argv[1], encoding='utf-8').read()
NOPL = r"/不用(先)?(規劃|排|列)(大綱|課程)?|不要(先)?(規劃|排|列)?(大綱|課程規劃)|(不用|不要|別)(先)?(大綱)|跳過(規劃|大綱)|直接(講|教|說|開始|進入|切入)(重點|內容|吧|就好)?|先不用規劃/"
R = [
 # ---- 1 老師不停 ----
 ("if(!fp){try{window.__lean&&__lean.gap();}catch(e){}return;}",
  "if(!fp){try{if(window.__lean&&__lean.gap())return;}catch(e){}}"),
 ("if(window.__asked)return;if(!fp)if(/[?？]$/.test(s.replace(/[\\s」』）)\"'。.!！]+$/,''))||/(嗎|呢|對不對|好不好|試試看|換你|你來)[。.!！～~]*$/.test(s))return;",
  "if(window.__asked)return;if(R.asks(s))return;"),
 ("  const R={get row(){return row;},get armed(){return !!t;},wait:5,",
  "  const R={get row(){return row;},get armed(){return !!t;},wait:5,\n    asks(s){try{const x=String(s||'').trim().replace(/[\\s」』）)\"'～~。！!]+$/,'');const ls=x.split(/[。！!\\n]+/).map(y=>y.trim()).filter(Boolean);const L=ls[ls.length-1]||'';if(!L)return false;if(/(換你|你來|你試|試試看|算算看|想想看|你算|你寫|你猜|你覺得|你認為|說說看|回答我|告訴我)/.test(L))return true;const q=/[?？]$/.test(L)||/(嗎|呢|對不對|好不好|是不是|要不要|對吧)$/.test(L);if(!q)return false;if(/(你|妳|同學)/.test(L))return true;if(/(對吧|是吧)[?？]?$/.test(L))return false;return !/(為什麼|為何|怎麼|什麼|哪)/.test(L);}catch(e){return false;}},"),
 ("if(++q<((window.__flow&&__flow.fast())||R.wait))return;stop();try{if(window.__flow&&(__flow.fire()||(__flow.idle&&__flow.idle())))return;}catch(e){console.warn('[flow]',e);}try{if(window.__lean&&__lean.gap())return;}catch(e){console.warn('[lean]',e);}row++;if(window.__flow)return;",
  "const W=(window.__flow&&__flow.fast())||R.wait;if(++q<W)return;let ok=false;try{ok=!!(window.__flow&&(__flow.fire()||(__flow.idle&&__flow.idle())));}catch(e){console.warn('[flow]',e);}if(ok){stop();return;}try{if(window.__lean&&__lean.gap()){stop();return;}}catch(e){console.warn('[lean]',e);}if(window.__flow&&(__flow.planning||(__flow.stage&&__flow.stage())||q<W+3))return;stop();row++;try{Ev.add('程式','往下教（通用）');}catch(e){}"),
 ("畫面出現後才講。'+(row>=5?'這一段講完之後停下來，出一個小問題確認他有跟上，然後等他回答。':'')+'）');},1000);}};",
  "畫面出現後才講。一個重點講完直接接下一個，不要停下來等他，除非你要他回答問題。'+'）');},1000);}};"),
 # ---- 2 大綱連貫 ----
 ("const s=begin({req:reqOf(g),title:g.t,",
  "const ctxOf=i=>{try{const g=P.segs[i];const pn=i>0?P.segs[i-1]:null;const pv=pn?(r.notes||[]).filter(n=>n.t===String(pn.t).slice(0,20)).pop():null;return '\\n【這是同一堂課的第 '+(i+1)+'/'+P.segs.length+' 節，不是獨立的一課】整份大綱「'+(P.title||'')+'」'+(P.goal?'（目標：'+P.goal+'）':'')+'：'+P.segs.map((x,k)=>(k+1)+'.'+x.t+(k===i?'（現在這一節）':'')).join(' ')+(P.ex?'\\n貫穿整份大綱的例子（這一節也要用它）：'+P.ex:'')+(pn?'\\n上一節「'+pn.t+'」實際教了：'+String(pv?pv.x:(pn.pts||[]).join('；')).slice(0,260)+(g.link?'\\n怎麼從上一節接過來：'+g.link:''):'')+'\\n規則：沿用前面已經定義過的名詞和同一個例子往下推一步；不要重新開場、不要換例子、不要把已經教過的再定義一次；這一節新出現的名詞，第一次出現時先用白話說它是什麼。';}catch(e){return '';}};\n      const s=begin({req:reqOf(g)+ctxOf(i),title:g.t,"),
 ("nextReq:P.segs[i+1]?reqOf(P.segs[i+1]):''});",
  "nextReq:P.segs[i+1]?reqOf(P.segs[i+1])+ctxOf(i+1):''});"),
 ("'這一段要教的內容：'+String(o.req).slice(0,500)+'\\n'",
  "'這一段要教的內容：'+String(o.req).slice(0,1500)+'\\n'"),
 ('{"title":"整份規劃的標題（≤12 字）","goal":"一句話：學完能做到什麼","segs":',
  '{"title":"整份規劃的標題（≤12 字）","goal":"一句話：學完能做到什麼","ex":"貫穿每一段的同一個具體例子或同一組數字（一句話，例如：一台 1 kg 的推車、一個 2×2 的矩陣）","segs":'),
 ("rr.plan={title:String(j.title||'').slice(0,20),goal:String(j.goal||goal||'').slice(0,120),segs,",
  "rr.plan={title:String(j.title||'').slice(0,20),goal:String(j.goal||goal||'').slice(0,120),ex:String(j.ex||'').slice(0,120),segs,"),
 # ---- 3 規劃判斷 ----
 ('"inPlan":true 或 false}。',
  '"inPlan":true 或 false,"plan":true 或 false}。'),
 ('inPlan＝他要的東西是否屬於「目前的學習大綱」涵蓋的範圍（沒有大綱就寫 false）。',
  'inPlan＝他要的東西是否屬於「目前的學習大綱」涵蓋的範圍（沒有大綱就寫 false）。plan＝intent 是 new，而且他要有系統地學一整個主題、一章或一個科目（需要先排一份分好幾段的學習大綱），例如「我想學…」「教我…這章」「帶我準備…考試」「從頭講…」；只問一個觀念、一題、要看一張圖、要你改畫面，或他說不用規劃、不要大綱、直接講，都寫 false。'),
 ("routeK=k;const ep=REDIR.n;st.route=(st.route||0)+1;",
  "routeK=k;const ep=REDIR.n;st.route=(st.route||0)+1;try{if(" + NOPL + ".test(u)){window.__noPlan=Date.now();Ev.add('程式','學生說不用規劃');}}catch(e){}"
  + "try{window.__specA=null;const sd=u.trim().slice(-240);if(on()&&!planning&&sd.replace(/[\\s，。！？,.!?]/g,'').length>=6&&!/想.{0,3}學|要.{0,3}學|從頭|入門|教我|帶我/.test(sd)&&!(this.stage&&this.stage())){const lr=(()=>{try{return window.__learn?__learn.text(cur?cur.name:''):'';}catch(e){return '';}})();const C=lr+(cur?'科目：'+cur.name+'\\n':'')+'學生的原話：「'+sd+'」\\n'+'這一段要教的內容：'+u.slice(-300)+'\\n'+(typeof Relay!=='undefined'?Relay.known():'')+(Date.now()-askedAt<120000?'（主題已經確認過，不要填 ask）':'');window.__specA={u:sd,t:Date.now(),p:call({system:ISYS,messages:[{role:'user',content:C}],max_tokens:700,effort:'low',m:'claude-haiku-5-5',task:'auto',tag:'第一張卡（先做）',timeout:9000})};window.__specA.p.catch(()=>{});}}catch(e){}"),
 ("let S=null,tk=0,planning=null,kick=false;",
  "let S=null,tk=0,planning=null,kick=false;const SPA=(o,said,mk)=>{try{const X=window.__specA;if(X&&o.src==='want'&&!o.whole&&X.u===said&&Date.now()-X.t<25000){window.__specA=null;try{Ev.add('程式','第一張卡用先做好的');}catch(e){}return X.p;}}catch(e){}return mk();};"),
 ("const pA=call({system:ISYS,messages:[{role:'user',content:uc+(noAsk?",
  "const pA=SPA(o,said,()=>call({system:ISYS,messages:[{role:'user',content:uc+(noAsk?"),
 ("max_tokens:700,effort:'low',m:'claude-haiku-5-5',task:'auto',tag:'第一張卡',timeout:9000}).then(r=>pj(r.text))",
  "max_tokens:700,effort:'low',m:'claude-haiku-5-5',task:'auto',tag:'第一張卡',timeout:9000})).then(r=>pj(r.text))"),
 ("const whole=/想學|要學|學習|從頭|入門|複習|教我|帶我/.test(u)&&!/什麼是|為什麼|怎麼|是什麼|哪/.test(u);if(whole){",
  "const noPl=" + NOPL + ".test(u);const whole=!noPl&&(j.plan===true||(/想學|要學|從頭|入門|教我|帶我/.test(u)&&!/什麼是|為什麼|怎麼|是什麼|哪/.test(u)));try{Ev.add('判讀','規劃：'+(whole?'要':'不要')+(noPl?'（他說不用）':''));}catch(e){}if(whole){window.__noPlan=0;"),
 ("planTool(a){if(!key())return '沒有設定 Claude 金鑰，請你自己用 roadmap 列出重點再教';let ep,id,tp;",
  "planTool(a){if(!key())return '沒有設定 Claude 金鑰，請你自己用 roadmap 列出重點再教';if(window.__noPlan&&Date.now()-window.__noPlan<1200000)return '學生說過不用規劃大綱：不要規劃、不要說請稍等，直接用白話教他要的東西，一個重點接一個重點講下去。';const pt0=Date.now();let ep,id,tp;"),
 (".then(P=>{if(ep!==REDIR.n||!live)return;if(((window.__topic&&window.__topic.t)||0)!==tp",
  ".then(P=>{if(ep!==REDIR.n||!live)return;if((window.__noPlan||0)>pt0){try{Ev.add('程式','規劃結果作廢（學生說不用規劃）');window.__planLock&&__planLock(0);}catch(e){}return;}if(((window.__topic&&window.__topic.t)||0)!==tp"),
 # Flow.after 有自己一套「問句」判斷（句尾嗎／呢就算），會把反問句當成在等學生 → 統一用 Cont.asks
 ("let q=t.length>3&&(/[?？]$/.test(t)||/(嗎|呢|對不對|好不好|是不是|試試看|換你|你來|你覺得)$/.test(t)||/[?？]/.test(t.slice(-14)));",
  "let q=t.length>3&&(window.__cont&&__cont.asks?__cont.asks(t):/[?？]$/.test(t));"),
 # 「我想從頭學矩陣乘法」原本被當成「從頭開始」的控制詞、沒有判讀
 ("&&!/什麼|為什麼|怎麼|想學|要學/.test(u);if(!ctl)routeT=",
  "&&!/什麼|為什麼|怎麼|想.{0,3}學|要.{0,3}學|教我|帶我/.test(u);if(!ctl)routeT="),
]
for a, b in R:
    if a not in s and b in s: print('already'); continue
    n = s.count(a)
    if n != 1: raise SystemExit('anchor count %d: %s' % (n, a[:80]))
    s = s.replace(a, b, 1)
open(sys.argv[2], 'w', encoding='utf-8').write(s); print('ok')
