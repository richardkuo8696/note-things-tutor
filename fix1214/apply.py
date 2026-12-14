#!/usr/bin/env python3
"""fix1214_snip：12/14 雲端 30 分鐘全面測試找到的 bug。直接套在已建置好的 index.html 上（最後一步）。
用法：python3 apply.py in.html out.html
每個修改都用錨點字串替換，錨點找不到或不只一個就報錯。"""
import sys, re, datetime

src, dst = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf8').read()

def rep(old, new, n=1):
    global s
    c = s.count(old)
    if c != n:
        raise SystemExit(f'anchor count {c} != {n}: {old[:80]!r}')
    s = s.replace(old, new)

# 1. 「請稍等…規劃課程」重複講：判讀那邊又叫一次 planTool 並轉達同一句；規劃中再被叫時改成「不要再講」
rep("if(planning)return '課程已經在規劃中。只跟學生說一句「請稍等，我正在為你規劃課程，大約十到十五秒就好」，說完就安靜等。';",
    "if(planning)return '課程已經在規劃中，「請稍等」你已經說過了，不要再說一次，也不要說任何話，安靜等（系統：課程規劃完成…）。';")
rep("const r0=Flow.planTool({goal:u.slice(-300)});say('（系統：學生說：「'+u.slice(-120)+'」。他要學一整個主題。'+r0+'）');return;}",
    "const was=!!planning;const r0=Flow.planTool({goal:u.slice(-300)});if(!was)say('（系統：學生說：「'+u.slice(-120)+'」。他要學一整個主題。'+r0+'）');return;}")
rep("return '已經請 Claude 規劃課程（大約十秒）。現在只跟學生說一句「請稍等，我正在為你規劃課程，大約十到十五秒就好」，說完就安靜等",
    "return '已經請 Claude 規劃課程（大約十秒）。現在只跟學生說一句「請稍等，我正在為你規劃課程，大約十到十五秒就好」（這句只說一次，之後就算再收到規劃相關的訊息也不要重說），說完就安靜等")

# 2. 規劃好了卻被丟掉（大綱沒出現、老師沉默）：開始規劃那一刻，同一句話的判讀／換科目會讓 REDIR.n、__topic、cur 跟著變。
#    改成開始後 4 秒才記下比對基準，之後真的換主題才丟。
rep("planTool(a){if(!key())return '沒有設定 Claude 金鑰，請你自己用 roadmap 列出重點再教';",
    "planTool(a){if(!key())return '沒有設定 Claude 金鑰，請你自己用 roadmap 列出重點再教';let ep,id,tp;")
rep("const ep=REDIR.n,id=cur?cur.id:'_',tp=(window.__topic&&window.__topic.t)||0;try{const r=rec(id);if(r.plan){delete r.plan;saveRec(id,r);}}catch(e){}",
    "ep=REDIR.n;id=cur?cur.id:'_';tp=(window.__topic&&window.__topic.t)||0;setTimeout(()=>{ep=REDIR.n;id=cur?cur.id:'_';tp=(window.__topic&&window.__topic.t)||0;},4000);try{const r=rec(id);if(r.plan){delete r.plan;saveRec(id,r);}}catch(e){}")
rep("if(((window.__topic&&window.__topic.t)||0)!==tp||(cur?cur.id:'_')!==id){try{const r=rec(id);",
    "if(((window.__topic&&window.__topic.t)||0)!==tp||(cur?cur.id:'_')!==id){try{Ev.add('程式','規劃結果作廢（主題已換）');}catch(e){}try{const r=rec(id);")

# 3. 沒有大綱時不會自己往下教：學生回答完收尾問題、或說「繼續／跳過／下一個」，老師回應完 5 秒沒動靜就接下一個新重點
rep("if(s&&!s.endSent){s.endSent=true;st.close=(st.close||0)+1;",
    "if(s&&!s.endSent){s.endSent=true;s.endT=Date.now();st.close=(st.close||0)+1;")
rep("function ENDQ(x){x.endSent=true;", "function ENDQ(x){x.endSent=true;x.endT=Date.now();")
rep("        return false;}catch(e){console.warn('[flow idle]',e);return false;}},",
    "        try{if(w&&!(P&&P.stage==='go')&&window.__contH!==heardT&&heardT>0&&Date.now()-(window.__tturnAt||0)>5000){const lu=String(REDIR.lastU||'');const stopW=/停|暫停|等一下|等等|先不要|不要講|今天先到|先到這|結束|下課|謝謝老師/.test(lu);const go=/繼續|跳過|下一個|下一節|往下|接著|然後呢|再來呢/.test(lu)&&lu.length<20;const ans=!!(s&&s.endSent&&heardT>(s.endT||0));if(!stopW&&(go||ans)){window.__contH=heardT;st.cont=(st.cont||0)+1;try{Ev.add('程式','自動往下教')}catch(e){}say('（系統：'+(go?'他要你往下。':'他回答了、你也回應了，他沒有要停。')+'接著教這個主題的下一個新重點（剛剛講過的不要重講）：先呼叫 claude_draw（mode lesson）帶出新畫面，畫面出現後才講。）');return true;}}}catch(e){console.warn('[flow cont]',e);}\n        return false;}catch(e){console.warn('[flow idle]',e);return false;}},")

# 4. 出題被當成畫圖（老師還先講了解法）：學生要題目時，claude_draw 退回並改走 delegate
rep("else if(Claude.has(fc.name)){if(fc.name==='claude_draw'&&Relay.on())Relay.draw(a);",
    "else if(Claude.has(fc.name)&&fc.name==='claude_draw'&&!(a.edit===true||a.edit==='true')&&Relay.on()&&/出.{0,8}題|考我|考考我|練習題|測驗/.test(S2T.conv(String(capU||''))+' '+String(a.request||'').slice(0,20))){result='沒有畫：學生要的是練習題，不是圖。改呼叫 delegate 交辦出題（task 照他的原話），不要自己出題、不要先講解法或提示；交辦後只說一句「請稍等，正在幫你出題目」。';try{Ev.add('程式','出題改走交辦');}catch(e){}}else if(Claude.has(fc.name)){if(fc.name==='claude_draw'&&Relay.on())Relay.draw(a);")

# 5. 「改紅色」後圖不見：改圖完成時鏡頭仍停在最新一塊（別的卡片），改過的那張在畫面外。改完把鏡頭移到被改的那一塊
rep("const ep=REDIR.n,id=Jobs.peek();\n      draw(a).then(r=>{if(ep!==REDIR.n)return;const ok=/^【已確認畫好】/.test(String(r));",
    "const ep=REDIR.n,id=Jobs.peek();const kids0=new Map([...$('stage').children].map(x=>[x,x.innerHTML.length]));\n      draw(a).then(r=>{if(ep!==REDIR.n)return;const ok=/^【已確認畫好】/.test(String(r));if(ok)try{const ch=[...$('stage').children].filter(x=>!x.__gone&&(!kids0.has(x)||kids0.get(x)!==x.innerHTML.length));const b=ch.find(x=>kids0.has(x))||ch.pop();if(b&&window.__focusBlk)setTimeout(()=>window.__focusBlk(b),120);}catch(e){}")

# 6. 給老師的講稿被當成學生說的話（老師自問自答、評一個學生沒講的答案）：
#    記下程式最近送給老師的文字；學生逐字稿跟它幾乎一樣就當成不是學生說的
rep("function __evWS(w){const snd=w.send.bind(w);w.send=d=>{try{if(typeof d==='string'&&d.startsWith('{\"realtimeInput\":{\"text\"'))Ev.add('程式→老師',JSON.parse(d).realtimeInput.text.replace(/^（系統：/,'').slice(0,34));}catch(e){}return snd(d);};return w;}",
    "function __evWS(w){const snd=w.send.bind(w);w.send=d=>{try{if(typeof d==='string'&&d.startsWith('{\"realtimeInput\":{\"text\"')){const tx=JSON.parse(d).realtimeInput.text;Ev.add('程式→老師',tx.replace(/^（系統：/,'').slice(0,34));try{const L=window.__sentTx||(window.__sentTx=[]);L.push({t:Date.now(),x:tx});while(L.length>8)L.shift();}catch(e){}}}catch(e){}return snd(d);};return w;}")
rep("is(u){const t=nm(u);if(t.length<5)return false;const ref=refU;",
    "sent(u){try{const t=nm(u);if(t.length<12)return false;const tb=big(t);const L=(window.__sentTx||[]).filter(x=>Date.now()-x.t<120000);for(const x of L){const B=big(nm(x.x));let k=0,n=0;tb.forEach(y=>{n++;if(B.has(y))k++;});if(n&&k/n>=0.75)return true;}}catch(e){}return false;},\n    is(u){const t=nm(u);if(t.length<5)return false;if(X.sent(u))return true;const ref=refU;")
rep("if(Date.now()-told>6000&&live&&ws&&ws.readyState===1){told=Date.now();ws.send(JSON.stringify({realtimeInput:{text:'（系統：剛剛打斷你的聲音不是學生，是你自己的聲音從喇叭被麥克風收到。學生沒有說話。不要回應那一句、不要道歉、已經講過的不要再講一遍，直接接著講還沒講的新內容。）'}}));}",
    "const sx=X.sent(capU);if((sx||Date.now()-told>6000)&&live&&ws&&ws.readyState===1){told=Date.now();ws.send(JSON.stringify({realtimeInput:{text:sx?'（系統：剛剛那段「學生的話」其實是系統給你的講稿，不是學生說的。學生沒有開口、也沒有回答任何問題：不要評論那段、不要替他回答、不要說他答對或答錯。照講稿講完就停，等他真的開口。）':'（系統：剛剛打斷你的聲音不是學生，是你自己的聲音從喇叭被麥克風收到。學生沒有說話。不要回應那一句、不要道歉、已經講過的不要再講一遍，直接接著講還沒講的新內容。）'}}));}")
rep("capU+=sc.inputTranscription.text;try{Echo.frag();}catch(e){}",
    "capU+=sc.inputTranscription.text;try{Echo.frag();}catch(e){}try{if(capU&&Echo.sent(capU))Echo.check();}catch(e){}")

# 7. 回頭問上一科的東西（例：在物理時說「剛剛那個卡諾圖再複習」）科目沒切回去
rep("subject＝intent 是 new 時這個主題所屬的科目名稱（2～6 字，例如 微積分、西班牙文、計算機概論）；",
    "subject＝這句話談的內容所屬的科目名稱（intent 是 new 或 follow 都要填；他回頭問之前另一科的東西，就填那一科；2～6 字，例如 微積分、西班牙文、計算機概論）；")
rep("if(j.intent==='stop'){if(S&&!S.done&&!S.opened)this.cancel('學生叫停');return;}",
    "if(j.intent==='stop'){if(S&&!S.done&&!S.opened)this.cancel('學生叫停');return;}if(j.intent==='follow'){try{const sj=String(j.subject||'').trim();if(sj&&cur&&sj!==cur.name&&cats.some(c=>c.name===sj)&&typeof topicTool==='function'){topicTool({subject:sj});Ev.add('程式','科目切回 '+sj);}}catch(e){}}")

# 8. 受力圖方向錯、箭頭壓到物體上的字：畫圖規則
rep("_say 的每一行也要寫出那一步新出現的名詞或符號和它的白話定義。",
    "_say 的每一行也要寫出那一步新出現的名詞或符號和它的白話定義。受力圖：每一支力的方向都要物理正確（重力朝正下方；正向力垂直接觸面、朝離開接觸面的方向；摩擦力沿著接觸面、和滑動或滑動趨勢相反，例如木塊在斜面上靜止或往下滑時，摩擦力沿斜面朝上坡）；物體本身的名字標在物體外側，不要讓箭頭或線條壓到任何文字。")

# 9. 規劃大綱不照他的修改做、像沒記憶（他 12/14 07:36 回報）。原因（程式確認）：
#    a) 確認階段每句話只等 1.5 秒，計時器會被下一段話重設，只把「最後一段」交出去，前面幾秒講的要求被丟掉；
#    b) 修改大綱用的是 Haiku（effort low），而且只給它目前大綱＋這一句，沒有他先前提過的要求；
#    c) 開始上課（stage go）後說「大綱再加上…」會被判讀成新主題，整份規劃直接作廢。
#    修法：確認階段的話累積起來一起交（2.2 秒沒講話才送）；修改改用 Sonnet（effort medium），
#    帶上他對這份課程提過的所有要求（P.reqs，最多 8 條）並要求全部做到；上課中說要改大綱／課程，
#    暫停並進入修改，已教過的段落保留、改完確認後從目前進度接著教。初次規劃 effort low→medium。
rep("if(this.stage()&&on()&&live){clearTimeout(stgT);const u1=u,me=this;stgT=setTimeout(()=>{try{me.planReply(u1);}catch(e){console.warn('[flow planReply]',e);}},1500);return;}",
    "try{const id9=cur?cur.id:'_',r9=rec(id9),P9=r9.plan;if(P9&&P9.stage==='go'&&on()&&live&&((/大綱|規劃|課程|安排|順序|這堂課|這門課/.test(u)&&/加|增加|多|刪|拿掉|去掉|不要|換|改|先|後|調整|再/.test(u))||/^(再|也|還)?(加上|加入|增加|多加|也要|還要|順便加)/.test(u))){P9.stage='detail';P9.wasGo=true;saveRec(id9,r9);try{this.cancel('修改大綱');}catch(e){}try{Ev.add('程式','上課中修改大綱');}catch(e){}}}catch(e){}"
    "if(this.stage()&&on()&&live){clearTimeout(stgT);const B=window.__stgU||(window.__stgU=[]);if(B.length&&u.indexOf(B[B.length-1])===0)B[B.length-1]=u;else B.push(u);const me=this;stgT=setTimeout(()=>{const all=B.splice(0).join('，');try{me.planReply(all);}catch(e){console.warn('[flow planReply]',e);}},2200);return;}")
rep("else{P.stage='go';P.i=0;saveRec(id,r);kick=true;say('（系統：他同意整份編排了，之後就照這條路線教。現在只說一句「好，我們從第一節開始」，說完就停；畫面會帶入第一節。）');}",
    "else{const gw=!!P.wasGo;P.stage='go';if(!gw)P.i=0;delete P.wasGo;saveRec(id,r);kick=true;say(gw?'（系統：他同意新的安排了。現在只說一句「好，我們照新的安排接著往下」，說完就停；畫面會帶入下一節。）':'（系統：他同意整份編排了，之後就照這條路線教。現在只說一句「好，我們從第一節開始」，說完就停；畫面會帶入第一節。）');}")
rep("const ep=REDIR.n;say('（系統：他對目前的安排有意見。",
    "P.reqs=(P.reqs||[]).concat([u.slice(-300)]).slice(-8);saveRec(id,r);const ep=REDIR.n;say('（系統：他對目前的安排有意見。")
rep("window.__planLock(1,'正在依你的意見調整大綱',10,27)", "window.__planLock(1,'正在依你的意見調整大綱',15,50)")
rep("'\\n學生說：「'+u.slice(-300)+'」'}],max_tokens:3200,effort:'low',m:'claude-haiku-5-5',task:'plan',tag:'修改大綱',timeout:25000}",
    "((P.reqs||[]).length>1?'\\n他先前對這份課程提過的要求（仍然有效，都要保留做到；和這次衝突時以這次為準）：\\n'+P.reqs.slice(0,-1).map((x,k)=>(k+1)+'. '+x).join('\\n'):'')+(P.wasGo&&P.i?'\\n前 '+P.i+' 段已經教完：原樣保留在最前面、不要改動，只改後面的段落。':'')+'\\n學生這次說（可能分成好幾段講，全部都算）：「'+u.slice(-600)+'」\\n規則：他要求加的內容一定要真的出現在 segs 裡（新增一段，或加進某一段的 subs 與 pts）；要求刪的一定要刪；要求的順序一定要照做；每一項要求都要做到，不能只做一部分。另外輸出 \"changed\":\"一句話說明這次改了哪裡\"。'}],max_tokens:4500,effort:'medium',m:DRAWM,task:'plan',tag:'修改大綱',timeout:50000}")
rep("r2.plan.i=0;saveRec(id,r2);me.showPlan(r2.plan.stage==='detail');",
    "if(!r2.plan.wasGo)r2.plan.i=0;saveRec(id,r2);me.showPlan(r2.plan.stage==='detail');")
rep("say('（系統：已經照他的意見改好，畫面更新了。",
    "say('（系統：已經照他的意見改好，畫面更新了。'+(j.changed?'這次改了：'+String(j.changed).slice(0,160)+'。':'')+'")
rep("max_tokens:3500,effort:'low',m:goal?DRAWM:'claude-haiku-5-5',task:'plan'",
    "max_tokens:4500,effort:goal?'medium':'low',m:goal?DRAWM:'claude-haiku-5-5',task:'plan'")

# 版本標示
now = datetime.datetime.utcnow() + datetime.timedelta(hours=8)
s, n = re.subn(r'(<small id="buildV"[^>]*>)版本 [0-9/: ]+(</small>)', lambda m: m.group(1) + now.strftime('版本 %m/%d %H:%M') + m.group(2), s)
if n != 1:
    raise SystemExit('buildV not found')

open(dst, 'w', encoding='utf8').write(s)
print('ok', now.strftime('%m/%d %H:%M'))
