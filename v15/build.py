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


KIN = ROOT / 'engine' / 'dist' / 'kinema.js'
KIN_HEAD = '<script>/* Kinema 動畫引擎 */\n'
KIN_TAIL = "try{if(/^https?:/.test(location.protocol))Kinema.threeUrl="


def kinema_beta(s):
    k = KIN.read_text(encoding='utf-8')
    if '</script' in k:
        sys.exit('[v15] kinema.js 不可含 </script')
    if s.count(KIN_HEAD) != 1 or s.count(KIN_TAIL) != 1:
        sys.exit('[v15] 找不到內嵌 Kinema 的位置')
    a = s.index(KIN_HEAD) + len(KIN_HEAD)
    b = s.index(KIN_TAIL)
    if b <= a:
        sys.exit('[v15] 內嵌 Kinema 位置順序不對')
    return s[:a] + k.rstrip('\n') + '\n' + s[b:]


def main():
    s = SRC.read_text(encoding='utf-8')
    js = ENGINE.read_text(encoding='utf-8')
    if '</script' in js:
        sys.exit('[v15] engine.js 不可含 </script')
    # 12/15 Richard：AI 用量限制（60 點、按實際用量扣、右上角圓圈、用完擋住）。放在 <head> 最前面，先包住 WebSocket 與 fetch
    q = (ROOT / 'quota' / 'quota.js').read_text(encoding='utf-8')
    if '</script' in q:
        sys.exit('[v15] quota.js 不可含 </script')
    s = sub1(s, '<title>Note Things</title>', '<title>Note Things</title><script id="ntQuota">' + q + '</script>', 'AI 用量限制')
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
    # 總整理（12/15 他在手機上說：不要這麼多文字；按鈕只要存成 PDF，其他不用）：手機只留「存成 PDF」（關閉用右上 ×）；整理內容變短
    s = sub1(s, "btn(F,'下載 .md',()=>dl(fname(n),n.md),true);btn(F,'下載講義',()=>CVX.html(n));",
             "if(window.__v15&&window.__v15.mob){btn(F,'存成 PDF',()=>CVX.pdf(n),true);return;}btn(F,'下載 .md',()=>dl(fname(n),n.md),true);btn(F,'下載講義',()=>CVX.html(n));", '手機總整理按鈕')
    s = sub1(s, "- 用 Markdown，固定這幾個段落：# 標題（科目＋主題）、## 重點、## 公式、## 易錯、## 下一步要練的。每段 2～6 條，條列、每條一句話。",
             "- 用 Markdown，固定這幾個段落：# 標題（科目＋主題，10 字內）、## 重點、## 公式、## 易錯。每段 2～4 條，條列、每條一句短句（20 字內），沒有的段落就省略。", '總整理精簡')
    # 存成 PDF：App 裡的 WebView 不支援 print()，改交給外殼（NativePocket.printHtml → Android 列印「另存為 PDF」）
    s = sub1(s, "f.onload=()=>{setTimeout(()=>{try{f.contentWindow.focus();f.contentWindow.print();}catch(e){html(n);}},200);",
             "const __np=[window.NativeNotes,window.NativePocket].find(x=>x&&x.printHtml);if(__np&&__np.printHtml){f.remove();try{__np.printHtml(h,((n.subject||'筆記')+'重點整理').replace(/[\\/:*?\"<>|\\s]+/g,'_'));}catch(e){html(n);}return;}f.onload=()=>{setTimeout(()=>{try{f.contentWindow.focus();f.contentWindow.print();}catch(e){html(n);}},200);", '存 PDF 走外殼')
    # 12/15 他說不要用 Opus 5.5、畫面不要出現模型名稱：自動模式最高只到 Sonnet；手動選過 Opus 的也改成 Sonnet；精細版改 Sonnet；狀態膠囊拿掉模型名與「Claude」
    s = sub1(s, "const LADDER=['claude-haiku-5-5','claude-sonnet-5-5','claude-opus-5-5'];", "const LADDER=['claude-haiku-5-5','claude-sonnet-5-5','claude-sonnet-5-5'];", '不用 Opus（自動）')
    s = sub1(s, "function route(o){o=o||{};const set=localStorage.getItem('ntut_claude_model')||'';", "function route(o){o=o||{};let set=localStorage.getItem('ntut_claude_model')||'';if(set==='claude-opus-5-5')set='claude-sonnet-5-5';", '不用 Opus（手動）')
    s = sub1(s, "task:'draw',m:fine?'claude-opus-5-5':undefined,", "task:'draw',m:fine?'claude-sonnet-5-5':undefined,", '精細版不用 Opus')
    s = sub1(s, '<option value="claude-opus-5-5">Opus 5.5（總結；畫圖一律 Haiku）</option>', '', '設定拿掉 Opus')
    # 12/15：Kinema 預熱原本做兩次（3.5 秒、4 秒），手機每次約 100ms 長任務，剛好撞到第一次點按鈕就卡。
    # 跟平板（android/bundle.py）一樣：只留一次，等主執行緒空閒才做。bundle.py 看到已經改過就跳過
    s = sub1(s, "setTimeout(()=>{try{Kinema.warm&&Kinema.warm();}catch(e){}},3500);}catch(e){}", "}catch(e){}", 'Kinema 預熱 1')
    s = sub1(s, "try{setTimeout(()=>{try{window.Kinema&&Kinema.warm&&Kinema.warm();}catch(e){}},4000);}catch(e){}",
             "try{setTimeout(()=>{const w=()=>{try{window.Kinema&&Kinema.warm&&Kinema.warm();}catch(e){}};window.requestIdleCallback?requestIdleCallback(w,{timeout:4000}):w();},3500);}catch(e){}", 'Kinema 預熱 2')
    s = sub1(s, "if(typeof Claude!=='undefined'&&Claude&&Claude.tag)t=Claude.tag(t);const p=$('upPill');", "t=String(t||'').replace(/[・•]\\s*(Opus|Sonnet|Haiku)\\s*[\\d.]+/g,'').replace(/Claude\\s*/g,'');const p=$('upPill');", '膠囊不顯示模型名')
    s = sub1(s, 'Claude 正在讀整面畫布和對話，整理中…', '正在讀整面畫布和對話，整理中…', '總整理等待字')
    s = sub1(s, 'Claude 正在看你寫的…', '正在看你寫的…', '看筆記等待字')
    # 日常助理＋無語音模式（agent/）：正式版與測試版都帶
    import importlib.util
    spec = importlib.util.spec_from_file_location('agent_build', ROOT / 'agent' / 'build.py')
    agent_build = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(agent_build)
    s = agent_build.apply(s)
    # 拍照解題模式（solve/）：題目照片 → 情境動畫、提示、等他回答、放慢一步一步解
    spec = importlib.util.spec_from_file_location('solve_build', ROOT / 'solve' / 'build.py')
    solve_build = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(solve_build)
    s = solve_build.apply(s)
    # 12/15 01:58 Richard：「目前所有的改動都算是正式版本」→ 正式版也開測試版的功能（十輪實測修正、轉場、檢查）
    s = sub1(s, '<title>Note Things</title>', '<title>Note Things</title><script>window.__v15beta=1</script>', '正式版也開新功能')
    # 12/15 學科元件包：正式版與測試版都用 engine/dist/kinema.js（含 packs）
    s = kinema_beta(s)
    official = s
    # 12/15 他：設定頁版本一直寫 12/14 17:35（那是 classic.html 封存的時間），看不出有沒有更新 → 改成這次產生的時間（台北）
    import datetime as _dt
    BV = (_dt.datetime.now(_dt.timezone(_dt.timedelta(hours=8)))).strftime('%-m/%-d %H:%M')
    s = sub1(s, '<title>Note Things</title><script>window.__v15beta=1</script>', '<title>Note Things・測試版 1.5</title><script>window.__v15beta=1</script>', 'title')
    s, n = re.subn(r'(<small id="buildV"[^>]*>)版本 [^<]*', lambda m: m.group(1) + '測試版・1.5 引擎・版本 ' + BV, s, count=1)
    if n != 1:
        sys.exit('[v15] 找不到設定頁版本號')
    OUT.write_text(s, encoding='utf-8')
    print(f'[v15] 已產生 {OUT.name}（{len(s):,} 字元）')
    # 正式版（12/14 Richard：1.5 直接升級成正式版）：同一份內容，標題與版本字樣不寫「測試版」
    o, n = re.subn(r'(<small id="buildV"[^>]*>)版本 [^<]*', lambda m: m.group(1) + 'Note Things 1.5・版本 ' + BV, official, count=1)
    if n != 1:
        sys.exit('[v15] 正式版找不到設定頁版本號')
    OFFICIAL.write_text(o, encoding='utf-8')
    print(f'[v15] 已產生 {OFFICIAL.name}（正式版，{len(o):,} 字元）')


if __name__ == '__main__':
    main()
