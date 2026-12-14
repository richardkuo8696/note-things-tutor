# usage: python3 fix1214/flow_fix2.py <in html> <out html>   （flow_fix.py 之後、director/apply.py 之前；可重複套用）
# 12/14 11:33 真實測試（安靜模式）抓到：
# 1) 有大綱時，這一節的主動畫還在做，通用「往下教」就催老師 → 老師叫畫圖 → 被告知照大綱走 → 直接換下一節，每節約 30 秒、主動畫沒出現
#    → 只要流程還有待教的段落（pending）就只等，不送通用催促
# 3) 語音 25 分鐘測試：重新連線時續接代碼過期（1008 session not found or expired），用同一個代碼重試 3 次都失敗 → 老師整個斷線
#    → 這種錯誤先丟掉續接代碼、開新連線（上下文由 Lean 的摘要補回）
# 2) 「換個主題，不用先規劃大綱」被當成「上課中修改大綱」
import sys
s = open(sys.argv[1], encoding='utf-8').read()
R = [
 ("if(window.__flow&&(__flow.planning||(__flow.stage&&__flow.stage())||q<W+3))return;",
  "if(window.__flow&&(__flow.planning||(__flow.stage&&__flow.stage())||__flow.pending()||q<W+3))return;"),
 ("    if(wantLive&&ev.code!==1000&&retries<3&&!/key|API key|permission/i.test(ev.reason||'')){retries++;",
  "    if(wantLive&&/session not found|expired|resum/i.test(ev.reason||'')){handle=null;try{Ev.add('連線','續接代碼過期，開新連線');}catch(e){}}\n    if(wantLive&&ev.code!==1000&&retries<3&&!/key|API key|permission/i.test(ev.reason||'')){retries++;"),
 ("if(P9&&P9.stage==='go'&&on()&&live&&((/大綱|規劃|課程|安排|順序|這堂課|這門課/.test(u)",
  "if(P9&&P9.stage==='go'&&on()&&live&&!/不用(先)?(規劃|排|列)|不要(先)?規劃|跳過(規劃|大綱)|換個主題|換主題|換一個主題/.test(u)&&((/大綱|規劃|課程|安排|順序|這堂課|這門課/.test(u)"),
]
for a, b in R:
    if a not in s and b in s: print('already'); continue
    n = s.count(a)
    if n != 1: raise SystemExit('anchor count %d: %s' % (n, a[:80]))
    s = s.replace(a, b, 1)
open(sys.argv[2], 'w', encoding='utf-8').write(s); print('ok')
