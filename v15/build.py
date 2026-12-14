#!/usr/bin/env python3
"""Note Things 1.5：介面沿用電腦版（classic.html＝升級前的主線），AI 引擎換成手機版 1.5.0 的架構。
產生 v15.html（測試版）與 index.html（正式版，12/14 升級）。index.html 不要直接手改，改 engine.js／這支再重跑。

用法（在 repo 根目錄）：python3 v15/build.py
主線 index.html 更新後重跑一次、一起 commit，測試版就會跟上主線的介面。

換掉的只有「老師怎麼想、怎麼畫」（細節見 v15/engine.js 開頭）：
1. 老師只有一個背景工具 show（NON_BLOCKING＋SILENT），提示詞約 600 字，上下文 8k→4k。
2. 程式不再送催促、規劃、判讀、自動配圖等訊息給老師。
3. 畫圖用 Haiku 串流寫 Kinema 場景，寫完第一步就上畫板，後面邊寫邊接。
介面、麥克風、播放、插話、畫板、設定全部沿用電腦版。安靜模式這一版先不支援。
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'classic.html'   # 12/14 升正式版前的主線（原封不動保存，也是產生用的來源）
OUT = ROOT / 'v15.html'
OFFICIAL = ROOT / 'index.html'
ENGINE = pathlib.Path(__file__).resolve().parent / 'engine.js'


def sub1(s, old, new, label):
    n = s.count(old)
    if n != 1:
        sys.exit(f'[v15] 找不到唯一的錨點（{label}）：出現 {n} 次')
    return s.replace(old, new)


def main():
    s = SRC.read_text(encoding='utf-8')
    js = ENGINE.read_text(encoding='utf-8')
    if '</script' in js:
        sys.exit('[v15] engine.js 不可含 </script')
    # 換掉 connect：放在主程式同一個作用域裡（連線、播放、畫板都在 window.__main 裡面）
    s = sub1(s, 'function reconnect(){if(!ws)return;', js + '\nfunction reconnect(){if(!ws)return;', '換引擎的位置')
    # 動畫一律佔滿整個畫板（原本最寬 900、高寬比 0.56，東西擠在一起容易重疊；3D 拖曳縮放也很擠）
    s = sub1(s, "const g=G();const w=Math.round(Math.min(W-40,900)),h=Math.round(Math.max(260,Math.min(H-24,w*0.56)));",
             "const g=G();const is3=JSON.stringify((spec&&spec.actors)||[]).includes('\"space3d\"');const __vb=window.__v15box&&window.__v15box(W,H);const w=__vb?__vb.w:Math.round(Math.max(320,W-40)),h=__vb?__vb.h:Math.round(Math.max(300,H-24));void is3;", '3D 圖尺寸')
    # 手機版面：畫板鋪滿整個螢幕（扣掉系統列與底部按鈕列），由 engine.js 的 __v15bs 決定；電腦照舊
    s = sub1(s, "function size(){W=Math.max(320,innerWidth-110-60);H=Math.max(240,innerHeight-64-170);",
             "function size(){const __s=window.__v15bs&&window.__v15bs();if(__s){W=__s.W;H=__s.H;}else{W=Math.max(320,innerWidth-110-60);H=Math.max(240,innerHeight-64-170);}", '畫板尺寸')
    # 手機：動畫用較小的邏輯尺寸排版再放大，字和圖在手機上才不會太小
    s = sub1(s, "p=Kinema.play(d,spec,{theme:'auto',width:w,height:h,autoplay:false,pauseOffscreen:false,print:false});",
             "const __z=(window.__v15zoom&&window.__v15zoom())||1;if(__z!==1){d.style.width=Math.round(w/__z)+'px';d.style.height=Math.round(h/__z)+'px';d.style.transform='scale('+__z+')';d.style.transformOrigin='0 0';}p=Kinema.play(d,spec,{theme:'auto',width:Math.round(w/__z),height:Math.round(h/__z),autoplay:false,pauseOffscreen:false,print:false});", '手機動畫放大')
    # 上傳的照片／講義全文抄錄（12/14 Richard：傳單字表，複習完前五個再要後五個，老師不記得）：
    # 單字表、清單、題目逐項照抄不截 500 字，老師用 handout 回頭查時才拿得到完整內容
    s = sub1(s, '"text":"這頁的主要文字內容（照抄重要句子、例題題目、數值，≤500 字）"',
             '"text":"這頁的主要文字內容（照抄重要句子、例題題目、數值，≤500 字；如果是單字表、清單、題目列表，每一項都依原本順序編號、逐項照抄，不可省略，可到 2500 字）"', '講義整理全文')
    s = sub1(s, "note:clip(S2T.conv(String(x.text||'')),700)", "note:clip(S2T.conv(String(x.text||'')),3000)", '講義整理保留長度')
    s = sub1(s, "max_tokens:Math.min(8000,1200*pgs.length+600)", "max_tokens:Math.min(8000,2400*pgs.length+800)", '講義整理輸出上限')
    s = sub1(s, "clip(p.note||p.text,full?1200:260)", "clip(p.note||p.text,full?3000:260)", 'handout 回傳長度')
    official = s
    s = sub1(s, '<title>Note Things</title>', '<title>Note Things・測試版 1.5</title>', 'title')
    s, n = re.subn(r'(<small id="buildV"[^>]*>)版本 ', r'\1測試版・1.5 引擎・版本 ', s, count=1)
    if n != 1:
        sys.exit('[v15] 找不到設定頁版本號')
    OUT.write_text(s, encoding='utf-8')
    print(f'[v15] 已產生 {OUT.name}（{len(s):,} 字元）')
    # 正式版（12/14 Richard：1.5 直接升級成正式版）：同一份內容，標題與版本字樣不寫「測試版」
    o, n = re.subn(r'(<small id="buildV"[^>]*>)版本 ', r'\1Note Things 1.5・版本 ', official, count=1)
    if n != 1:
        sys.exit('[v15] 正式版找不到設定頁版本號')
    OFFICIAL.write_text(o, encoding='utf-8')
    print(f'[v15] 已產生 {OFFICIAL.name}（正式版，{len(o):,} 字元）')


if __name__ == '__main__':
    main()
