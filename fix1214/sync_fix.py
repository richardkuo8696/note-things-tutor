# 文不對圖（他 12/14 13:16「刪除舊機制，我希望系統簡單，讓講到哪裡就出現甚麼」「要及時有畫面」）
# 1. 刪掉自動補卡片（Auto：老師講超過 70 字就叫 Haiku 補一張卡，會蓋掉老師正在講的圖、畫面跟著捲走）
# 2. 動畫放慢、先有圖再講（Sync）：每一步演完停 2.5 秒才演下一步（他 14:24「可以先有圖再講，不用一一對應，但圖不要太快」）；第 1 步演完就把結果交給老師（12/14 14:22 他回報 Haiku 畫好的圖卡住不出現：原本要等老師拿到圖後講話才放，Haiku 太快時老師先講完就永遠不放）
# 3. 畫圖前先對一次內容：老師的要求裡有算錯的，照正確的畫並說明，不照抄
# 4. 及時有畫面：下一步判斷要講新東西、畫板上沒有對應的圖時，建議老師先呼叫 claude_draw
# 用法：python3 sync_fix.py in.html out.html（套在 normal_ai.py 之後）
import sys
s = open(sys.argv[1], encoding='utf-8').read()
if 'window.__sync=Sync' in s: raise SystemExit('already applied')
SYNC = r"""
  /* 動畫跟著老師講的話一步一步出現：只有老師叫的 scene 才會；第 1 步先演，之後每一步停住，等老師講了 STEP 個字才演下一步；老師講完一輪就全部放出來 */
  const Sync=(()=>{let P=null,waitI=-1,base=0,lastL=0,at=0,tk=0;const STEP=18,MAXW=2500;
    const len=t=>String(t||'').replace(/[\s，。、！？!?,.：:；;「」『』（）()]/g,'').length;
    const pend=()=>{if(!P||P.dead||!P.canvas||!P.canvas.isConnected)return null;return P.scene.steps.find(s=>s.cue&&!P.released.has(s.i))||null;};
    const all=()=>{try{if(!pend())return;P.scene.steps.forEach(s=>P.released.add(s.i));P.play();}catch(e){}};
    const atCue=st=>st&&!P.playing&&Math.abs(P.t-st.t0)<=0.08;
    const go=(st,why)=>{waitI=-1;try{P.next();Ev.add('畫面','第 '+(st.i+1)+' 步（'+why+'）');}catch(e){}};
    /* 停在某一步前面：記下這時老師講到第幾個字、幾點開始等；老師再講 STEP 個字，或等滿 MAXW 毫秒，就放下一步 */
    const tick=()=>{const st=pend();if(!st){clearInterval(tk);tk=0;return;}if(!atCue(st))return;if(waitI!==st.i){waitI=st.i;base=lastL;at=Date.now();return;}if(Date.now()-at>=MAXW)go(st,'時間到');};
    return {
      got(p){try{if(window.__flow&&__flow.on&&__flow.on())return;}catch(e){}if(P&&P!==p)all();P=p;waitI=-1;lastL=len(capM);try{p.scene.steps.forEach(s=>{if(s.i>0)s.cue=true;});}catch(e){}clearInterval(tk);tk=setInterval(tick,250);},
      owns(p){return !!p&&p===P;},
      told(){return '';},
      talk(m){const L=len(m);if(L<lastL){lastL=0;base=0;}lastL=L;},
      turn(sc){lastL=0;base=0;}
    };})();window.__sync=Sync;
"""
R = [
 # 1 Auto 不再補卡片
 ("try{window.__auto&&__auto.tick(false);}catch(e){}",
  "try{window.__sync&&__sync.talk(capM);}catch(e){}"),
 ("try{if(window.__auto){if(sc.turnComplete&&!sc.interrupted)__auto.tick(true);__auto.turn();}}catch(e){}",
  "try{window.__sync&&__sync.turn(sc);}catch(e){}"),
 ("window.__auto=Auto;", "window.__auto=Auto;" + SYNC),
 # 2 scene 交給 Sync
 ("KIN.push(p);g.__kin=p;", "KIN.push(p);g.__kin=p;try{window.__sync&&__sync.got(p);}catch(e){}"),
 ("\\n現在看著圖講解，用 highlight／annotate 指出你在講的部分。';}",
  "\\n現在看著圖講解，用 highlight／annotate 指出你在講的部分。畫面已經出現了，後面的步驟會每隔幾秒一步一步演出來，你看著畫面照順序講。'+(window.__sync?__sync.told():'');}"),
 # 有 Sync 時不用等整段動畫演完才告訴老師，第 1 步演完就交給老師講
 ("setTimeout(wait,120);lastWait=Math.max(lastWait,dur*1000+900);",
  "setTimeout(wait,120);lastWait=Math.max(lastWait,((window.__sync&&__sync.owns(p)&&p.scene.steps[1])?p.scene.steps[1].t0:dur)*1000+900);"),
 # 3 畫圖先對內容
 ("# 速度（很重要",
  "# 正確性\n- 老師的描述可能算錯或說錯（例如最小項編號、座標、數值）。先自己算一次，照正確的畫；有更正就在 _say 第一句講清楚哪裡更正了。\n- 畫面上的文字一定要和圖本身一致（標的格子、箭頭、數字要對得上）。\n\n# 速度（很重要"),
 # 4 及時有畫面
 ("如果不是在等，再給老師一句下一步的建議（next）：",
  "如果不是在等，再給老師一句下一步的建議（next）：要講的是新的東西、而畫板上還沒有對應的圖時，next 開頭寫「先呼叫 claude_draw 畫：（要畫什麼）」；畫板上已經有能用的圖（看下面的畫板現況）就不要建議重畫，改成建議指著現有的圖講；"),
 ("'學生最近說的話：「'+rq+'」\\n老師剛講完的話：「'",
  "(window.__boardSnap?'畫板現況：'+String(window.__boardSnap(400)||'（空白）')+'\\n':'')+'學生最近說的話：「'+rq+'」\\n老師剛講完的話：「'"),
 ("或學生最近說的話是要老師停、先別講、等他（這時一定要等，直到學生再開口）。",
  "或學生最近說的話是明確要老師停下來、先別講（例如「停」「先不要講」「暫停」「讓我想一下」），這時一定要等到學生再開口；「等一下，可以畫…」「等等，再講一次」這種是在提新要求，不算叫停。"),
 ("try{const u0=Echo.is(capU)?'':capU.trim();if(u0)REDIR.lastU=u0;}catch(e){}",
  "try{const u0=Echo.is(capU)?'':capU.trim();if(u0){REDIR.lastU=u0;window.__asked=0;}}catch(e){}"),
]
for a, b in R:
    n = s.count(a)
    if n != 1: raise SystemExit('anchor count %d: %s' % (n, a[:80]))
    s = s.replace(a, b, 1)
open(sys.argv[2], 'w', encoding='utf-8').write(s); print('ok')
