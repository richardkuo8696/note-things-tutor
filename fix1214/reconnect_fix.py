# 斷線後老師不講話（12/14 14:28 計概第八課真實測試：第 10 分鐘 ws 1006 斷線，自動接回但沒人叫老師繼續；
# 安靜模式不送任何聲音，Google 每 2 分鐘以 1008「Session closed due to client inactivity」切斷）。他 15:31 說修。
# 1. 意外斷線又接回時，老師沒有在等學生回答，就叫他從最後講到的地方接著教。
# 2. 超過 30 秒沒送過聲音（安靜模式、或麥克風閘門關著）就送 0.1 秒靜音保持連線。
# 用法：python3 reconnect_fix.py in.html out.html（套在 speed_fix.py 之後）
import sys
s = open(sys.argv[1], encoding='utf-8').read()
if '__dropT' in s: raise SystemExit('already applied')
KEEP = r"""
/* 保持連線：超過 30 秒沒送過聲音就送 0.1 秒靜音（安靜模式不開麥克風時，Google 約 2 分鐘就當成閒置切斷） */
setInterval(()=>{try{if(!live||!ws||ws.readyState!==1)return;if(Date.now()-(window.__lastAudT||0)<30000)return;window.__lastAudT=Date.now();ws.send(JSON.stringify({realtimeInput:{audio:{data:b64(new Int16Array(1600).buffer),mimeType:'audio/pcm;rate=16000'}}}));}catch(e){}},5000);
"""
R = [
 ("ws.send(JSON.stringify({realtimeInput:{audio:{data:b64(o.buffer),mimeType:'audio/pcm;rate=16000'}}}));}",
  "ws.send(JSON.stringify({realtimeInput:{audio:{data:b64(o.buffer),mimeType:'audio/pcm;rate=16000'}}}));window.__lastAudT=Date.now();}" + KEEP),
 ("GT.lost();setTimeout(connect,800);return;}",
  "GT.lost();window.__dropT=Date.now();try{Ev.add('連線','意外中斷（'+ev.code+(ev.reason?' '+String(ev.reason).slice(0,40):'')+'），自動接回');}catch(e){}setTimeout(connect,800);return;}"),
 ("if(m.setupComplete){try{window.__commAudio&&__commAudio(true);}catch(e){}",
  "if(m.setupComplete){try{const d0=window.__dropT||0;window.__dropT=0;if(d0&&Date.now()-d0<90000)setTimeout(()=>{try{if(!live||window.__asked||(typeof aiOn!=='undefined'&&aiOn))return;Ev.add('連線','接回後請老師接著教');Jobs.tell('（系統：剛剛連線中斷了一下，現在接回來了。學生沒有說話。從你最後講到的地方自然接著往下教，不要重講已經講過的，也不要提到連線或系統。）',true);}catch(e){}},1500);}catch(e){}try{window.__commAudio&&__commAudio(true);}catch(e){}"),
]
for a, b in R:
    n = s.count(a)
    if n != 1: raise SystemExit('anchor count %d: %s' % (n, a[:80]))
    s = s.replace(a, b, 1)
open(sys.argv[2], 'w', encoding='utf-8').write(s); print('ok')
