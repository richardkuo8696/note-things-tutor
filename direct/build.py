#!/usr/bin/env python3
"""測試版「老師直接畫圖」：從主線 index.html 產生 direct.html（主線不動）。

用法（在 repo 根目錄）：python3 direct/build.py
主線 index.html 更新後重跑一次、一起 commit，測試版就會跟上主線。

和主線的差別：
1. 老師（Gemini）除了交辦工具，再拿到常用畫板工具自己直接畫，不用等 Claude：
   通用 write／math／step／highlight／annotate／roadmap／clear，加上該科常用 4～6 種。
   一開始就給各科常用的全部畫圖工具，上課中途不重連。
   管線畫圖：圖不排隊、第一部分出現就回覆老師邊講邊畫；畫圖輸出格式壞掉會修或重畫、只有標題不算畫好、原始輸出記在 ntut_drawraw。
2. 大綱由老師自己規劃：開場口頭講 3～5 點並用 roadmap 寫在畫板上，講完直接開始教，
   不用等確認；學生說要改就當場改。不給老師 plan_lesson（不再等 Claude 規劃）。
3. 背景大腦：老師用 roadmap 列出大綱後，Sonnet 在背景補每一點的例子、易錯處、接法、畫面，
   只附在老師講完一段後的「下一步建議」裡，不另外插訊息。
4. 每個重點先畫再講，同一張圖一路沿用；講觀念優先用圖和動畫；畫不出來的複雜圖才交給 claude_draw。
5. 設定頁版本號前面標「測試版・老師直接畫」，網頁標題也標出來，避免和主線搞混。
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'classic.html'   # 12/14 起 index.html 是 1.5 正式版；這個測試版改從升級前的主線產生
OUT = ROOT / 'direct.html'

# 各科常用的直接畫工具（名稱必須是主線 TOOLS 裡有的）
DIRECT_JS = r"""
/* ===== 測試版：老師直接畫（direct/build.py 產生；主線沒有這段） ===== */
window.__direct=1;
const DGEN=['write','math','step','highlight','annotate','roadmap','clear'];
const DGRP=[[/微積分|數學|代數|幾何|統計|機率|函數|calculus|math/i,['graph','animate','numberline','unit_circle','concept_eq']],
  [/線性|矩陣|向量|linear/i,['vectors','animate','graph','concept_eq']],
  [/物理|力學|電磁|動力|熱學|光學|physics/i,['forces','vectors','graph','animate','concept_eq']],
  [/電路|電子|邏輯|數位|訊號|微處理|circuit|logic|digital|electronic/i,['truthtable','kmap','circuit','waveform','bits','graph']],
  [/計概|計算機|程式|資料結構|演算法|網路|computer|program|python|java|c語言/i,['array','stack','tree','steps','bits']]];
/* 還不知道科目、或科目不屬於上面任何一類時：各科最常用的 */
const DANY=['graph','animate','kmap','truthtable','circuit','forces','vectors','tree','plot3d','model3d','table','flow','versus','steps','stack','array','mindmap'];
/* 依目前科目挑工具；科目換了就重挑（工具組改變會讓 Lean 在老師講完一段的空檔重連一次） */
/* 背景大腦：老師用 roadmap 寫出大綱後，Sonnet 在背景替每一點補細節（例子、容易錯的地方、怎麼接、畫什麼）。
   不另外插訊息給老師：只附在老師講完一段後本來就有的「下一步建議」（Haiku 判斷）裡。 */
const DPL={items:'',cur:0,res:null,busy:0,sub:''};
window.__dplanOn=function(name,a){if(name!=='roadmap'||!a)return;try{if(typeof a.current==='number'||/^\d+$/.test(String(a.current??'')))DPL.cur=+a.current;
    const it=Array.isArray(a.items)?a.items.map(x=>String(x&&x.text||x)).filter(Boolean):[];const k=it.join('｜');if(!it.length||k===DPL.items)return;
    DPL.items=k;DPL.res=null;DPL.sub=(typeof cur!=='undefined'&&cur&&cur.name)||'';const my=k;DPL.busy=1;
    Claude.tool('_ask',{m:'claude-sonnet-5-5',effort:'low',max_tokens:1500,
      system:'你是一對一家教團隊的大腦，在背景幫語音老師準備。老師已經自己列好一條學習路線，照它的順序，替每一點補細節，給老師當參考（不要改路線、不要加點）。每一點寫：ex 一個具體、能沿用到下一點的例子或數字（≤40 字）；trap 初學者最容易錯或卡住的地方（≤30 字）；link 這一點怎麼從上一點接過來（≤30 字）；draw 建議畫什麼圖或動畫（≤30 字）。繁體中文（台灣用語）。只輸出 JSON：{"pts":[{"ex":"…","trap":"…","link":"…","draw":"…"}]}，順序和路線一樣。',
      messages:[{role:'user',content:(DPL.sub?'科目：'+DPL.sub+'\n':'')+'老師的學習路線：\n'+it.map((x,i)=>(i+1)+'. '+x).join('\n')}]})
      .then(t=>{if(DPL.items!==my)return;const m=/\{[\s\S]*\}/.exec(String(t||''));const j=m?JSON.parse(m[0]):null;if(j&&Array.isArray(j.pts)){DPL.res={it,pts:j.pts};try{Ev.add('程式','背景大腦補好大綱細節（'+j.pts.length+' 點）');}catch(e){}}})
      .catch(e=>{try{Ev.add('程式','背景大腦失敗：'+String(e&&e.message||e).slice(0,40));}catch(x){}}).finally(()=>{if(DPL.items===my)DPL.busy=0;});}catch(e){console.warn('[dplan]',e);}};
/* 給下一步判斷看的：目前這一點和下一點的背景細節 */
window.__dplanTxt=function(){try{const R=DPL.res;if(!R)return '';const nm=(typeof cur!=='undefined'&&cur&&cur.name)||'';if(DPL.sub&&nm&&nm!==DPL.sub)return '';
    const f=i=>{const p=R.pts[i];if(!p)return '';return (i+1)+'.'+R.it[i]+'：例子 '+(p.ex||'')+'；容易錯 '+(p.trap||'')+'；接法 '+(p.link||'')+'；畫 '+(p.draw||'');};
    const i=Math.max(0,Math.min(DPL.cur|0,R.it.length-1));return '背景大腦對老師路線的補充（參考，可以融進 next 的建議，但不要改路線）：\n'+[f(i),f(i+1)].filter(Boolean).join('\n').slice(0,420)+'\n';}catch(e){return '';}};

/* 自動配圖（系統保證講解都有圖）：老師在講話，但畫面 12 秒沒有新東西、而且老師 25 秒內沒有自己畫，
   程式直接請 Claude 照他正在講的話接著畫一張（不清板、不重畫老師的圖），學生不會一直只聽到聲音。 */
window.__af=(()=>{let tooled=false,fired=0,tm=0,ended=true,last=0,bT=0,obs=null,busy=false,tdT=0;const STALE=12000,TOWN=25000;
  const NOFIG=/^(topic|roadmap|look_up|ask_brain|delegate|check_answer|cancel_draw|clear|title|write|push_question|set_preference|manage_subject|recall|board_view|board_elements|lesson_summary)$/;
  const watch=()=>{if(obs)return;const st=document.getElementById('stage');if(!st)return;obs=new MutationObserver(ms=>{if(ms.some(m=>[...m.addedNodes].some(x=>x.classList&&x.classList.contains('blk'))))bT=Date.now();});obs.observe(st,{childList:true});bT=Date.now()-STALE;};
  const ok=()=>{try{return live&&!!(localStorage.getItem('ntut_claude_key')||'').trim()&&localStorage.getItem('ntut_af')!=='0';}catch(e){return false;}};
  const fire=()=>{tm=0;if(ended||tooled||busy||!ok())return;const age=Date.now()-bT,ta=Date.now()-tdT;if(age<STALE||ta<TOWN){tm=setTimeout(fire,Math.max(STALE-age,TOWN-ta)+100);return;}
    const said=String(capM||'').trim();if(Array.from(said).length<16)return;
    fired++;last=Date.now();busy=true;bT=Date.now();try{drewThisTurn=true;}catch(e){}let snap='';try{snap=window.__boardSnap?String(__boardSnap(400)||''):'';}catch(e){}
    const req='老師正在講下面這段話，畫面上還沒有對應的圖。畫一張一眼看懂、能配合這段話的新圖或動畫（不要只寫字、不要 clear、不要重畫畫面上已有的圖；沿用畫面上已有的例子和名稱）：「'+said.slice(-180)+'」'+(snap?'\n畫面現況（參考）：\n'+snap:'');
    try{Ev.add('程式','老師講了一陣子都沒有新畫面→自動配圖');}catch(e){}
    Claude.tool('claude_draw',{request:req,keep:true,mode:'lesson',_sync:1}).then(r=>{try{Ev.add('程式','自動配圖：'+String(r).slice(0,46));}catch(e){}}).catch(e=>{try{Ev.add('程式','自動配圖失敗');}catch(x){}}).finally(()=>{busy=false;});};
  return {talk(m){watch();if(ended){ended=false;tooled=false;}if(tooled||tm||busy)return;if(Array.from(String(m||'')).length<16)return;tm=setTimeout(fire,700);},
    tool(n){watch();if(ended){ended=false;tooled=false;}if(NOFIG.test(String(n||'')))return;tooled=true;tdT=Date.now();if(tm){clearTimeout(tm);tm=0;}},
    end(){ended=true;if(tm){clearTimeout(tm);tm=0;}},firedTurn(){return Date.now()-last<40000;},get n(){return fired;}};})();
/* 畫面上的提示不顯示模型或廠商名稱 */
addEventListener('load',()=>{try{const p0=Up.pill;Up.pill=function(t,k){t=String(t||'').replace(/・?(Haiku|Sonnet|Opus|Gemini)[^・]*/g,'').replace(/Claude ?/g,'');return p0.call(this,t,k);};}catch(e){}});
/* 畫板移除記錄：哪一塊、被誰移除（呼叫堆疊），存在 localStorage ntut_blkrm，查「圖不見了」用 */
(()=>{const rec=(el,how)=>{try{if(!el||!el.classList||!el.classList.contains('blk'))return;const st=String(new Error().stack||'').split('\n').slice(2,8).map(x=>x.trim().replace(/https?:\/\/[^ )]*\//,'').slice(0,80)).join(' | ');
    let A=[];try{A=JSON.parse(localStorage.getItem('ntut_blkrm')||'[]');}catch(e){}A.push([Date.now(),how,(el.dataset&&el.dataset.tool||'?')+':'+(el.dataset&&el.dataset.sid||''),st]);localStorage.setItem('ntut_blkrm',JSON.stringify(A.slice(-40)));}catch(e){}};
  const r0=Element.prototype.remove;Element.prototype.remove=function(){rec(this,'remove');return r0.apply(this,arguments);};
  const rc=Node.prototype.removeChild;Node.prototype.removeChild=function(c){rec(c,'removeChild');return rc.apply(this,arguments);};
  const rp=Element.prototype.replaceChildren;Element.prototype.replaceChildren=function(){if(this.id==='stage')[...this.children].forEach(c=>rec(c,'replaceChildren'));return rp.apply(this,arguments);};
  const d=Object.getOwnPropertyDescriptor(Element.prototype,'innerHTML');if(d&&d.set)Object.defineProperty(Element.prototype,'innerHTML',{get:d.get,set(v){if(this.id==='stage')[...this.children].forEach(c=>rec(c,'innerHTML'));return d.set.call(this,v);},configurable:true});})();
/* 一開始就給各科常用的全部畫圖工具：工具組固定，上課中途不會因為換科目重連 */
function DPICK(S){if(!window.__dpk){const P=new Set(DGEN);DANY.forEach(x=>P.add(x));DGRP.forEach(g=>g[1].forEach(x=>P.add(x)));
    const have=new Set(TOOLS.map(t=>t.name));window.__dpk=[...P].filter(x=>have.has(x));}
  S.delete('plan_lesson');window.__dpk.forEach(x=>S.add(x));return S;}
"""

DIRECT_ROLE = (
    "你負責三件事：用說的把學生教會；自己規劃怎麼教、自己用畫板工具直接畫；其他的轉達給後面的 Claude 團隊。"
    "查資料、驗算、出題、整理、改設定，以及你的畫板工具畫不出來的複雜畫面，由 Claude 做。\n"
    "- 大綱你自己規劃（不用等任何人）：學生要學一個主題時，你自己想好一條 3～5 點、由淺到深、一點接一點的學習路線，"
    "用 roadmap 寫在畫板上，口頭用一兩句帶過，然後馬上開始教第 1 點，不要問「這樣可以嗎」。"
    "他說要改（跳過、加一點、換順序、講難一點）就當場照改，用 roadmap 更新路線後接著教，不用重新規劃。"
    "每教完一點就用 roadmap 更新進度（done、current）。\n"
    "- 先畫再講（最快，優先用）：每一個新重點，在開口講的同一輪先用你手上的畫板工具畫出來"
    "（函數圖 graph、動畫 animate、卡諾圖 kmap、真值表 truthtable、電路 circuit、波形 waveform、受力圖 forces、向量 vectors、"
    "樹 tree、陣列 array、公式 math、推導下一步 step…，以你實際拿到的為準），畫完立刻照畫面講，不用等 Claude。"
    "講觀念、講「某個量變了會怎樣」時優先畫圖和動畫（graph、animate），不要只寫算式或文字。"
    "同一張圖一路沿用：接著講時用 highlight／annotate 在原圖上指出來，推導用 step 一步一行接在下面，"
    "要加東西就在原圖上加，不要每講一點就清掉重畫；換新主題或畫板滿了才 clear。畫板上的字只寫關鍵字。"
    "三維的東西（曲面、立體、空間向量、切平面）一律自己用 plot3d，要可以用手轉的立體模型用 model3d，不要畫成平面。只有你的工具畫不出來的（元件構造、多部分示意圖、生活情境）才交給 claude_draw。"
)


def sub1(s, old, new, label):
    n = s.count(old)
    if n != 1:
        sys.exit(f'[direct] 找不到唯一的「{label}」（出現 {n} 次）；主線改過這段，請更新 direct/build.py')
    return s.replace(old, new)


def main():
    s = SRC.read_text(encoding='utf-8')
    if 'window.__direct=1' in s:
        sys.exit('[direct] index.html 已經是測試版？不處理')

    # 1. 工具組：交辦工具＋直接畫工具
    s = sub1(s, 'function GPICK(){', DIRECT_JS + 'function GPICK(){', 'GPICK 定義')
    s = sub1(s, 'if(Relay.on())return new Set(Relay.GSET);', 'if(Relay.on())return DPICK(new Set(Relay.GSET));', 'GPICK 的 Relay 分支')

    # 2. 提示詞
    s = sub1(s,
             '你負責兩件事：用說的把學生教會，以及把學生的話轉達給後面的 Claude 團隊。'
             '畫面、動畫、教學規劃、查資料、驗算、出題、整理、改設定，全部由 Claude 做；'
             '你不決定任何內容細節（畫什麼、放哪裡、什麼顏色、用哪個例子、先教什麼、題目出什麼）。',
             DIRECT_ROLE, 'ROLE 開頭')
    s = sub1(s, '你只有這幾個工具，每一個都是「交給 Claude」：claude_draw（任何要給他看的畫面）',
             '交給 Claude 的工具：claude_draw（你的畫板工具畫不出來的複雜畫面）', 'ROLE 工具清單')
    s = sub1(s, 'plan_lesson（規劃怎麼教）、', '', 'ROLE 的 plan_lesson')
    s = sub1(s, '(c) 學生想學一個主題、要複習、要安排進度時，先聊一兩句了解需求，然後呼叫 plan_lesson；規劃完成後順序和每一段的重點都照系統給你的走，不要自己跳。',
             '(c) 學生想學一個主題、要複習、要安排進度時，你自己規劃 3～5 點的路線（roadmap 寫在畫板上），講一兩句就直接開始教第 1 點；他要改就當場改。',
             '0-7(c) 規劃')
    s = sub1(s, 'next 開頭寫「先呼叫 claude_draw 畫：（要畫什麼）」',
             'next 開頭寫「先用畫板工具畫：（要畫什麼）」（老師自己有 graph、animate 等工具，畫不出來的才用 claude_draw）',
             '下一步判斷的畫圖建議')
    # 背景大腦：roadmap 畫出大綱時觸發；細節附在下一步判斷（Haiku）的輸入裡，不另外插訊息給老師
    s = sub1(s, "result=Board.run(fc.name,a);if(fc.name!=='clear')drewThisTurn=true;",
             "result=Board.run(fc.name,a);try{window.__dplanOn&&__dplanOn(fc.name,a);}catch(e){}if(fc.name!=='clear')drewThisTurn=true;", '畫板工具執行')
    s = sub1(s, "'學生最近說的話：「'+rq+'」", "(window.__dplanTxt?window.__dplanTxt():'')+'學生最近說的話：「'+rq+'」", '下一步判斷的輸入')
    # ---- 管線畫圖（12/14 他同意）----
    # 1. 不排隊：下一塊不等上一塊畫完＋停留，只錯開一點點就開始；整塊動畫上限 3 秒
    s = sub1(s, 'const f=total>8000?8000/total:1;', 'const f=total>3000?3000/total:1;', '動畫總長上限')
    s = sub1(s, 'tq=now+start+total*f+hold;', 'tq=now+start+Math.min(450,total*f*0.3);void hold;', '排隊時間')
    s = sub1(s, 'lastWait=start+total*f;return start;}', 'lastWait=start+total*f;window.__lastStart=start;return start;}', '記下這塊何時開始')
    # 2. 第一部分出現在畫面上才回覆老師（邊講邊畫，不等整張畫完）
    s = sub1(s, "else{result=Board.run(fc.name,a);try{window.__dplanOn",
             "else{window.__lastStart=0;const _sk=v=>Array.isArray(v)?v.map(_sk):(v&&typeof v==='object')?Object.keys(v).sort().reduce((o,k)=>(o[k]=_sk(v[k]),o),{}):v;const _dk=fc.name+JSON.stringify(_sk(a));window.__dupT=window.__dupT||{};if(Date.now()-(window.__dupT[_dk]||0)<(fc.name==='clear'?5000:20000)){result='這張圖剛剛已經畫在畫板上了（同樣的內容不用再畫一次），直接照畫面往下講。';try{Ev.add('程式','擋掉重複的 '+fc.name);}catch(e){}}else{window.__dupT[_dk]=Date.now();result=Board.run(fc.name,a);}try{const _st=+window.__lastStart||0;if(_st>0)await new Promise(z=>setTimeout(z,Math.min(_st+250,1500)));}catch(e){}"
             "if(typeof result==='string')result=result.replace(/（畫板約 [\\d.]+ 秒後畫完這一步；請配合畫面的速度講，一步講完再畫下一步）/,'（圖的第一部分已經出現在畫面上，其餘會邊講邊畫完；照畫面的順序講）');"
             "try{window.__dplanOn", '直接畫的回覆時機')
    # 3. 驗收：格式壞掉的那段先修反斜線再解析，還是壞就算錯（觸發自動重畫），不再默默丟掉；只有標題不算畫好；記錄原始輸出
    s = sub1(s, "try{v=JSON.parse(seg);}catch(e){}if(v&&typeof v==='object')onCall(v);",
             "try{v=JSON.parse(seg);}catch(e){try{v=JSON.parse(seg.replace(/\\\\(?![\"\\\\/bfnrtu])/g,'\\\\\\\\'));}catch(e2){v={__bad:seg.slice(0,200)};}}if(v&&typeof v==='object')onCall(v);",
             '串流解析失敗')
    s = sub1(s, "let v=null;try{v=JSON.parse(s);}catch(e){if(a>=0&&b>a){try{v=JSON.parse(s.slice(a,b+1));}catch(e2){}}}",
             "let v=null;try{v=JSON.parse(s);}catch(e){if(a>=0&&b>a){const t=s.slice(a,b+1);try{v=JSON.parse(t);}catch(e2){try{v=JSON.parse(t.replace(/\\\\(?![\"\\\\/bfnrtu])/g,'\\\\\\\\'));}catch(e3){}}}}",
             '整段解析失敗')
    s = sub1(s, "const take=v=>{const t=String(v.tool||v.name||'');",
             "const take=v=>{if(v&&v.__bad){res.push('格式錯誤：有一段工具呼叫的 JSON 壞掉，沒有畫出來（'+String(v.__bad).slice(0,80)+'）');try{Ev.add('程式','畫圖輸出有一段格式壞掉：'+String(v.__bad).slice(0,60));}catch(e){}return;}const t=String(v.tool||v.name||'');if((t==='clear'||t==='title')&&a.keep){try{Ev.add('程式','擋掉 Claude 的'+(t==='title'?'新標題（換標題會整板擦掉）':'清板')+'，老師的圖保留');}catch(e){}return;}",
             '串流呼叫處理')
    s = sub1(s, "const cnt=()=>(a._edit?(window.__kedit||0):0)+[...$('stage').children].filter(x=>!x.__gone&&",
             "const cnt=()=>(a._edit?(window.__kedit||0):0)+[...$('stage').children].filter(x=>!x.__gone&&!/^(title|write)$/.test(x.dataset.tool||'')&&",
             '畫好的計數（標題不算）')
    s = sub1(s, "job.last=Date.now();",
             "job.last=Date.now();try{const L=JSON.parse(localStorage.getItem('ntut_drawraw')||'[]');L.push({id:job.id,t:Date.now(),req:String(req).slice(0,120),m:r&&r.model,text:String(r&&r.text||'').slice(0,4000)});localStorage.setItem('ntut_drawraw',JSON.stringify(L.slice(-6)));}catch(e){}",
             '記錄原始輸出')
    s = sub1(s, "claude_draw:'把「要給學生看的任何畫面」交給 Claude：",
             "claude_draw:'把「你自己的畫板工具畫不出來的複雜畫面」交給 Claude（常見的圖你自己直接畫，比較快）：", 'claude_draw 說明')

    # 主題選單：點深色／淺色後立刻收起（換主題的轉場動畫讓「點外面才關」失效）；他測過再搬回主線
    s = sub1(s, "b.onclick=()=>pickTheme(id);p.append(b);",
             "b.onclick=()=>{p.classList.remove('show');pickTheme(id);};p.append(b);", '主題選單項目')

    # 3. 標示測試版
    # 自動配圖與畫板移除記錄的掛鉤
    s = sub1(s, "try{window.__spot&&__spot(capM);}catch(e){}", "try{window.__spot&&__spot(capM);}catch(e){}try{window.__af&&__af.talk(capM);}catch(e){}", '老師講話掛鉤')
    s = sub1(s, "try{window.__auto&&__auto.tool(fc.name);}catch(e){}", "try{window.__auto&&__auto.tool(fc.name);}catch(e){}try{window.__af&&__af.tool(fc.name);}catch(e){}", '工具呼叫掛鉤')
    s = sub1(s, "if(sc.generationComplete||sc.turnComplete){Player.end();try{Jobs.turnEnd();}catch(e){}}", "if(sc.generationComplete||sc.turnComplete||sc.interrupted){if(!sc.interrupted||sc.turnComplete||sc.generationComplete){Player.end();try{Jobs.turnEnd();}catch(e){}}if(sc.turnComplete||sc.interrupted)try{window.__af&&__af.end();}catch(e){}}", '回合結束掛鉤')
    s = sub1(s, "&&REDIR.wantSent!==uNow;", "&&REDIR.wantSent!==uNow&&!(window.__af&&__af.firedTurn());", '自動配圖後不重畫')
    # 老師講完、沒在問問題：2 秒沒聲音就接著教（原本 5 秒）
    s = sub1(s, "get armed(){return !!t;},wait:5,", "get armed(){return !!t;},wait:2,", '催促等待秒數')
    # 拿掉「精緻重畫」提議卡（會顯示模型名稱，而且慢）
    s = sub1(s, "try{window.__fineAsk&&window.__fineAsk.offer(req);}catch(e){}", "", '精緻重畫提議')
    # 繪圖提示：三維內容一律用 3D 工具
    s = sub1(s, "通常 1～3 個就夠（例如 title＋一張完整的 svg）。", "通常 1～3 個就夠（例如 title＋一張完整的 svg）。三維的內容（曲面、立體、空間向量、3D 座標、旋轉體）一律用 plot3d 或 model3d，不要用 svg／draw 畫成平面示意。", '繪圖提示 3D 規則')
    # 畫圖中的提示不擋「接著往下教」；畫圖逾時 20 秒（原本 60 秒，卡住時老師會一直沉默）
    s = sub1(s, "'#upPill.show,#gst.show'", "'#gst.show'", '催促不被提示擋住')
    s = sub1(s, "timeout:fine?180000:(a._flow?90000:60000)", "timeout:fine?180000:(a._flow?90000:20000)", '畫圖逾時')
    # Claude 畫圖一律接在畫板後面、不清掉也不整板重建：老師同時用自己的工具畫的圖不會被 Claude 的清板或修正重建蓋掉（圖不見的原因）
    s = sub1(s, "const req=String(a.request||'').trim();if(!req)return '請在 request 寫清楚要畫什麼';busy=REDIR.n+1;", "a.keep=true;const req=String(a.request||'').trim();if(!req)return '請在 request 寫清楚要畫什麼';busy=REDIR.n+1;", 'Claude 畫圖不清板')
    s = sub1(s, "if(issues.length){msgs.push({role:'assistant',content:p.r.text}", "if(issues.length&&!a.keep){msgs.push({role:'assistant',content:p.r.text}", '接著畫時不整板重建修正')
    # 畫圖進度提示移到「安靜模式」開關下面，不再互相蓋住
    s = sub1(s, '#upPill.show{opacity:1;transform:none}', '#upPill.show{opacity:1;transform:none}#upPill{top:62px}', '提示位置')
    # 停下來等的唯一條件：老師真的問了他問題，或他自己說要停／要想。判讀說要等、但兩者都不是，就照常往下教（之前判讀誤判會讓老師沉默 40 幾秒）
    s = sub1(s, "R.jv=(v&&typeof v.wait==='boolean')?v:{wait:R.asks(s)};", "R.jv=(v&&typeof v.wait==='boolean')?v:{wait:R.asks(s)};if(R.jv.wait&&!R.asks(s)&&!/停|等一下|等等|想一想|想想|先不要|暫停|休息|讓我/.test(String(REDIR.lastU||''))){R.jv={wait:false,next:R.jv.next};try{Ev.add('程式','判讀說要等，但老師沒問問題、學生也沒叫停→照常往下教');}catch(e){}}", '只有問問題或叫停才等')
    # 沒問問題就不能停：拿掉「連續催 12 次就放棄」的上限（改成 60 次，約一小時沒任何回應才停）
    s = sub1(s, "if(row>=12){stop();return;}", "if(row>=60){stop();return;}", '連續往下教上限')
    # 學生說「沒看到／畫錯」時，修正版接著畫在下面，不先把原本的圖拿掉（之前會先清掉，修好前畫面一片空白）
    s = sub1(s, "const first=()=>{if(a._repair){try{const o=Board.ops();", "const first=()=>{if(a._repair&&!window.__direct){try{const o=Board.ops();", '修正不先拿掉原圖')
    s = sub1(s, '<title>Note Things</title>', '<title>Note Things・測試版（老師直接畫）</title>', 'title')
    s, n = re.subn(r'(<small id="buildV"[^>]*>)版本 ', r'\1測試版・老師直接畫・版本 ', s, count=1)
    if n != 1:
        sys.exit('[direct] 找不到設定頁版本號')

    OUT.write_text(s, encoding='utf-8')
    print(f'[direct] 已產生 {OUT.name}（{len(s):,} 字元）')


if __name__ == '__main__':
    main()
