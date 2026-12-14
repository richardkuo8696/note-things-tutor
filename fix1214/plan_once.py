# usage: python3 fix1214/plan_once.py <in html> <out html>
# 他實測（12/14 09:30）：規劃很久、一直問可不可以、說可以了還在問。
# 1) 大綱只確認一次：同意大綱就直接開始教（拿掉「細節再確認一次」那一關）
# 2) 同意的判斷放寬：「可以，先從第一節開始」「這樣很好，開始吧」都算同意（原本開頭不是「好／可以」或含「先」就被當成要改）
# 3) 修改大綱時判斷不是要改（same）→ 不再重問，直接照現在的大綱開始
# 5) 學生自己打的字（安靜模式）不記進「送給老師的稿子」，否則會被當成系統稿、老師被叫去忽略他
# 4) 規劃與修改大綱改回 effort low、max_tokens 3000（medium 讓規劃多花十幾秒）
import sys
s = open(sys.argv[1], encoding='utf-8').read()
R = [
 ("const yes=/^(好|可以|沒問題|OK|ok|嗯|對|行|同意|就這樣|沒有問題|不用改|沒有要改|接受)/.test(u)&&u.length<16&&!/但|可是|不過|改|換|加|刪|不要|多一|少一|先/.test(u);",
  "const yes=(/^(好|可以|沒問題|OK|ok|嗯|對|行|同意|就這樣|沒有問題|不用改|沒有要改|接受|開始|來吧|走吧|讚|很好|不錯)/.test(u)||/(可以|沒問題|就這樣|照這樣|照這個|開始吧|開始上|開始教|直接開始|很好|不錯|同意)/.test(u))&&u.length<40&&!/但|可是|不過|不过|改成|改一|改掉|換成|換掉|換一|换成|换掉|换一|加上|加一|加入|再加|刪|删|拿掉|不要(?!一直|再問|再问|問了|问了)|多一|少一|換順序|换顺序|順序改|顺序改|順序換|顺序换|調換|调换|對調|对调|調整|调整|太多|太少|為什麼|为什么|什麼是|什么是|怎麼|怎么/.test(u);"),
 ("if(P.stage==='outline'){P.stage='detail';saveRec(id,r);me.showPlan(true);say('（系統：他同意大綱了。畫面上現在是每一節展開後的小點。\\n畫面現況：\\n'+SNAP(700)+'\\n照畫面一節一節簡短說會講哪些小點，然後問他：「這樣的編排可以嗎？有沒有哪裡想調整？」問完就停下來等他回答，不要開始教。）');}\n          else{",
  "{"),
 ("if(j.same){say('（系統：他剛剛那句不是要改安排。先正面回答他，再問一次畫面上的安排可不可以，等他回答。）');return;}",
  "if(j.same){const r3=rec(id),P3=r3.plan;if(P3&&P3.stage&&P3.stage!=='go'){const gw=!!P3.wasGo;P3.stage='go';if(!gw)P3.i=0;delete P3.wasGo;saveRec(id,r3);kick=true;}say('（系統：他剛剛那句不是要改安排。先用一兩句正面回答他，然後說「那我們就照這個安排開始」，說完就停；畫面會帶入下一節。不要再問他安排可不可以。）');return;}"),
 ("max_tokens:4500,effort:goal?'medium':'low'", "max_tokens:3000,effort:'low'"),
 ("max_tokens:4500,effort:'medium',m:DRAWM,task:'plan',tag:'修改大綱',timeout:50000", "max_tokens:3000,effort:'low',m:DRAWM,task:'plan',tag:'修改大綱',timeout:30000"),
 ("__planLock(1,'正在依你的意見調整大綱',15,50)", "__planLock(1,'正在依你的意見調整大綱',10,30)"),
  ("try{const L=window.__sentTx||(window.__sentTx=[]);L.push({t:Date.now(),x:tx});",
   "try{const L=window.__sentTx||(window.__sentTx=[]);if(tx!==window.__stuTx)L.push({t:Date.now(),x:tx});"),
  ("function sendText(t){try{GT.userText();}catch(e){}", "function sendText(t){try{GT.userText();}catch(e){}window.__stuTx=t;"),
]
for a, b in R:
    if a not in s and b in s: print('already'); continue
    n = s.count(a)
    if n != 1: raise SystemExit('anchor count %d: %s' % (n, a[:60]))
    s = s.replace(a, b, 1)
open(sys.argv[2], 'w', encoding='utf-8').write(s); print('ok')
