# 畫圖全部改用 Haiku（他 12/14 14:06：「画图的模型先全部都改用 Haiku，以后都不要用到 Sonnet，Sonnet 顶多当大脑或大纲规划」）
# 只換繪圖（drawSystem 的呼叫：claude_draw、總複習畫面）；規劃大綱、大腦（ask_brain／交辦）、驗算維持原本的模型。
# 「精緻重畫」按鈕（Opus）不變。用法：python3 haiku_draw.py in.html out.html（套在 sync_fix.py 之後）
import sys
s = open(sys.argv[1], encoding='utf-8').read()
R = [
 ("Opus 5.5（總結；畫圖仍用 Sonnet）", "Opus 5.5（總結；畫圖一律 Haiku）"),
 ("if(task==='draw'){lv=1;}", "if(task==='draw'){lv=0;}"),
 ("lv+=o.level||0;if(task==='draw')lv=Math.min(lv,1);", "lv+=o.level||0;if(task==='draw')lv=0;"),
 ("if(m==='claude-opus-5-5'&&(task==='draw'||system===drawSys)&&!window.__fineDraw)m=DRAWM;",
  "if((task==='draw'||system===drawSys)&&!window.__fineDraw)m='claude-haiku-5-5';"),
]
for a, b in R:
    n = s.count(a)
    if n != 1: raise SystemExit('anchor count %d: %s' % (n, a[:80]))
    s = s.replace(a, b, 1)
open(sys.argv[2], 'w', encoding='utf-8').write(s); print('ok')
