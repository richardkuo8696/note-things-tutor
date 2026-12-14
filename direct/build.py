#!/usr/bin/env python3
"""測試版「老師直接畫圖」：從主線 index.html 產生 direct.html（主線不動）。

用法（在 repo 根目錄）：python3 direct/build.py
主線 index.html 更新後重跑一次、一起 commit，測試版就會跟上主線。

和主線的差別只有三件事：
1. 老師（Gemini）除了原本 8 個交辦工具，再拿到幾個常用畫板工具，自己直接畫，
   不用等 Claude：每科只給該科常用的 4～6 種，加上通用的 write／math／step／
   highlight／annotate／clear。科目在每次連線時決定，連線中換科目不會為了換工具重連。
2. 提示詞改成「常見的圖自己畫、畫不出來的複雜圖才交給 claude_draw」。
3. 設定頁版本號前面標「測試版・老師直接畫」，網頁標題也標出來，避免和主線搞混。
"""
import pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'index.html'
OUT = ROOT / 'direct.html'

# 各科常用的直接畫工具（名稱必須是主線 TOOLS 裡有的）
DIRECT_JS = r"""
/* ===== 測試版：老師直接畫（direct/build.py 產生；主線沒有這段） ===== */
window.__direct=1;
const DGEN=['write','math','step','highlight','annotate','clear'];
const DGRP=[[/微積分|數學|代數|幾何|統計|機率|函數|calculus|math/i,['graph','numberline','unit_circle','concept_eq','animate']],
  [/線性|矩陣|向量|linear/i,['vectors','graph','concept_eq','animate']],
  [/物理|力學|電磁|動力|熱學|光學|physics/i,['forces','vectors','graph','concept_eq','animate']],
  [/電路|電子|邏輯|數位|訊號|微處理|circuit|logic|digital|electronic/i,['truthtable','kmap','circuit','waveform','bits']],
  [/計概|計算機|程式|資料結構|演算法|網路|computer|program|python|java|c語言/i,['array','stack','tree','steps','bits']]];
/* 還不知道科目時：每科最常用的一兩種 */
const DANY=['graph','kmap','truthtable','circuit','forces','vectors','tree'];
function DPICK(S){if(!window.__dpk){const nm=(typeof cur!=='undefined'&&cur&&cur.name)||'';const P=new Set(DGEN);let hit=false;
    DGRP.forEach(g=>{if(nm&&g[0].test(nm)){hit=true;g[1].forEach(x=>P.add(x));}});if(!hit)DANY.forEach(x=>P.add(x));
    const have=new Set(TOOLS.map(t=>t.name));window.__dpk=[...P].filter(x=>have.has(x));}
  window.__dpk.forEach(x=>S.add(x));return S;}
"""

DIRECT_ROLE = (
    "你負責三件事：用說的把學生教會；常見的圖自己用畫板工具直接畫；其他的轉達給後面的 Claude 團隊。"
    "教學規劃、查資料、驗算、出題、整理、改設定，以及你的畫板工具畫不出來的複雜畫面，由 Claude 做。\n"
    "- 自己直接畫（最快，優先用）：你手上有的畫板工具（函數圖 graph、卡諾圖 kmap、真值表 truthtable、電路 circuit、"
    "波形 waveform、受力圖 forces、向量 vectors、樹 tree、陣列 array、公式 math、推導下一步 step…，以你實際拿到的為準）"
    "能畫的，就在開口講的同一輪直接呼叫，畫完立刻照畫面講，不用等 Claude。"
    "接著講同一張圖時用 highlight／annotate 在原圖上指出來，推導用 step 一步一行接在下面，不要每講一點就清掉重畫；"
    "換新主題或畫板滿了才 clear。畫板上的字只寫關鍵字。"
    "只有你的工具畫不出來的（元件構造、多部分示意圖、生活情境、要演很多步的動畫、3D）才交給 claude_draw。"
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
    # 每次連線重新依科目決定一次；連線中不因為工具組改變而重連
    s = sub1(s, 'tools:[{functionDeclarations:GTOOLS()}]', 'tools:[{functionDeclarations:(window.__dpk=null,GTOOLS())}]', '連線 setup 的工具')
    s = sub1(s, 'const changed=()=>!!sent&&sent!==tsig();', 'const changed=()=>false;', 'Lean 工具組重連')

    # 2. 提示詞
    s = sub1(s,
             '你負責兩件事：用說的把學生教會，以及把學生的話轉達給後面的 Claude 團隊。'
             '畫面、動畫、教學規劃、查資料、驗算、出題、整理、改設定，全部由 Claude 做；'
             '你不決定任何內容細節（畫什麼、放哪裡、什麼顏色、用哪個例子、先教什麼、題目出什麼）。',
             DIRECT_ROLE, 'ROLE 開頭')
    s = sub1(s, '你只有這幾個工具，每一個都是「交給 Claude」：claude_draw（任何要給他看的畫面）',
             '交給 Claude 的工具：claude_draw（你的畫板工具畫不出來的複雜畫面）', 'ROLE 工具清單')
    s = sub1(s, "claude_draw:'把「要給學生看的任何畫面」交給 Claude：",
             "claude_draw:'把「你自己的畫板工具畫不出來的複雜畫面」交給 Claude（常見的圖你自己直接畫，比較快）：", 'claude_draw 說明')

    # 3. 標示測試版
    s = sub1(s, '<title>Note Things</title>', '<title>Note Things・測試版（老師直接畫）</title>', 'title')
    s, n = re.subn(r'(<small id="buildV"[^>]*>)版本 ', r'\1測試版・老師直接畫・版本 ', s, count=1)
    if n != 1:
        sys.exit('[direct] 找不到設定頁版本號')

    OUT.write_text(s, encoding='utf-8')
    print(f'[direct] 已產生 {OUT.name}（{len(s):,} 字元）')


if __name__ == '__main__':
    main()
