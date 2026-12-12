# 北科語音家教 App 設計底層（ui-polish）

給之後接手的模型（Opus／Sonnet）：**做新畫面時不要再寫各主題的顏色、圓角、陰影**，只要用這裡的變數和 `ui-*` class，四個主題會自動有各自的個性。

## 檔案
- `style.css`：整個底層（純 CSS，不動 JS／HTML）。分五段：全域變數 → 主題個性變數 → 可重複使用元件 → 對應現有畫面 → 語音鍵。
- `glow.glsl`：對話時外框與語音鍵光暈的著色器尾段（三層光：貼邊細亮線、中層柔光、外層霧；顏色沿外框流動；語音鍵周圍呼吸柔光）。這是唯一動到 JS 的地方，由 apply.py 以錨點替換，找不到錨點會自動跳過。各主題的光暈粗細與亮度在主程式 `Glow` 的 `TH` 表（`k:[寬, 細線亮度, 柔光亮度, 提白]`）。
- `apply.py`：`python3 ui-polish/apply.py <in.html> <out.html>`，把 `style.css` 接在主樣式表最後。可重複執行（會先移除舊的那一段）。
- 之後主線重新建置 `index.html`（build2.py）後，**再跑一次 apply.py**，然後跑 `stamp_sw.py`。也可以把 apply 加進建置流程最後一步。
- 注意：`style.css` 裡不能出現 `</style` 這串字（連註解也不行），否則樣式表會被提早關閉。

## 四個主題的個性（只改 `style.css` 第 2 段的變數）
| 主題 | 面板 | 控制項 | 互動 |
|---|---|---|---|
| 深空 deep | 霧面玻璃、髮絲細邊、深陰影 | 圓角 12、半透明 | 按下縮小 |
| 方格紙 paper | 白紙、1.5px 墨線、硬邊位移陰影 | 圓角 6、墨線 | 按下像蓋章（往右下位移） |
| 藍圖 blueprint | 線框、直角、雙線外框 | 圓角 3、細白線 | 強調色是黃 |
| 柔光 soft | 無邊框、大圓角、帶紫色的柔軟陰影 | 圓角 14 | 強調色是紫 |

要加第五個主題：複製第 2 段任一主題那幾行，改值即可；再加主線原本的顏色變數（`--bg --ink --mut --glow --aiglow --pane --line --sel --c-*`）和一段語音鍵樣式。

## 變數
- 動態：`--ez`（出現）、`--ez-spring`（回彈）、`--ez-io`（移動／交叉淡化）、`--ez-out`（離開）；時間 `--t-fast .16s`、`--t-base .3s`、`--t-slow .55s`、`--t-scene .9s`。**不要再手寫 cubic-bezier。**
- 表面：`--surf --surf-blur --surf-bd --surf-r --surf-sh`（面板）；`--pill-r --pill-sh`（膠囊／通知）。
- 控制項：`--ctl-bd --ctl-r --ctl-bg --ctl-bg-h`；`--focus`（focus 光圈）；`--press`（按下）；`--lift`（滑過）。
- 顏色：`--accent`（主強調）、`--accent-ai`（老師講話）、`--accent-soft`、`--on-accent`（強調色上的字）。
- 間距 `--s1…--s6`（4/8/12/16/24/32）；字級 `--fz-xs…--fz-xl`（12/13/15/18/21）；介面字型 `--ui-font`。
- 層級 `--z-board 1 < --z-label 4 < --z-glow 5 < --z-dock 6 < --z-rail 7 < --z-float 9 < --z-pop 20 < --z-toast 60`。

## 元件樣板（直接貼）
```html
<!-- 面板／彈窗 -->
<div class="ui-panel" style="padding:var(--s5)">
  <h2 class="ui-title">標題</h2>
  <p class="ui-muted">說明文字</p>
  <input class="ui-input" placeholder="輸入…">
  <hr class="ui-divider">
  <div style="display:flex;gap:var(--s2)">
    <button class="ui-btn">取消</button>
    <button class="ui-btn pri">確定</button>
    <button class="ui-btn danger">刪除</button>
    <button class="ui-btn ghost sm">次要</button>
  </div>
</div>
<!-- 浮動膠囊／通知 -->
<div class="ui-pill">已儲存</div>
<!-- 建議小卡，依序進場 -->
<div class="ui-stagger"><button class="ui-chip">選項一</button><button class="ui-chip">選項二</button></div>
<!-- 單一元素進場 -->
<div class="ui-panel ui-in">…</div>
```
SVG 的 3Blue1Brown 筆畫感：
```html
<text class="ui-write" style="--len:400;--i:0">先描邊再填色</text>
<path class="ui-write" pathLength="1" d="…"/>      <!-- path 加 pathLength="1" 就不用量長度 -->
<path class="ui-draw" pathLength="1" d="…" style="--i:2;--dur:.8s"/>  <!-- 只畫線；--i 是第幾個（每個晚 90ms） -->
```

## 規則（他的偏好，必守）
1. **任何東西都不能重疊。** 新的浮動元件要放進既有位置系統：左欄（左中）、標籤（左上）、通知（上中／右上）、語音列（下中）、對話鈕（右下）。語音鍵不要改高度（64px）和 `#dock` 間距，`#gst` 是照這個算位置的；語音鍵外圈裝飾不要超出 8px。
2. 彈窗置中時後面會自動霧化（`body:has(#settings.show,#clov.show)::after`）；新的置中彈窗把 id 加進那個選擇器。
3. 動畫只動 `transform`／`opacity`／`filter`，用上面的曲線；出現慢（.5s 左右）、離開快（.2–.3s）。
4. 極簡：字少、一個畫面一個重點；語音鍵各主題各有特色，不要統一成同一種。
5. 改完用無頭 Chrome 四個主題都截圖檢查（待機、對話中、左欄展開、設定開啟），並比對元件外框有沒有相交。
