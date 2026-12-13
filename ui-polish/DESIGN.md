# 北科語音家教 App 設計底層（ui-polish）

給之後接手的模型（Opus／Sonnet）：**做新畫面時不要再寫各主題的顏色、圓角、陰影**，只要用這裡的變數和 `ui-*` class，四個主題會自動有各自的個性。

## 檔案
- `style.css`：整個底層（純 CSS，不動 JS／HTML）。分五段：全域變數 → 主題個性變數 → 可重複使用元件 → 對應現有畫面 → 語音鍵。
- `glow.glsl`：對話時外框與語音鍵光暈的著色器尾段（三層光：貼邊細亮線、中層柔光、外層霧；顏色沿外框流動；語音鍵周圍呼吸柔光）。這是唯一動到 JS 的地方，由 apply.py 以錨點替換，找不到錨點會自動跳過。各主題的光暈粗細與亮度在主程式 `Glow` 的 `TH` 表（`k:[寬, 細線亮度, 柔光亮度, 提白]`）。
- `themes.css`、`themes.json`：新增的六個主題與它們的註冊資料（見下面「主題包」）。
- `apply.py`：`python3 ui-polish/apply.py <in.html> <out.html>`，把 `style.css` 接在主樣式表最後。可重複執行（會先移除舊的那一段）。
- 之後主線重新建置 `index.html`（build2.py）後，**再跑一次 apply.py**，然後跑 `stamp_sw.py`。也可以把 apply 加進建置流程最後一步。
- 注意：`style.css` 裡不能出現 `</style` 這串字（連註解也不行），否則樣式表會被提早關閉。

## 主題包（themes.css＋themes.json）
現在共十個主題：原本四個（深空 deep、方格紙 paper、藍圖 blueprint、柔光 soft）加六個新的：

| id | 名稱 | 給誰 | 語音鍵 |
|---|---|---|---|
| chalk | 黑板 | 喜歡教室手寫感 | 粉筆框＋彩色粉筆音條 |
| ink | 水墨 | 喜歡書卷、襯線字 | 朱紅印章，老師講話時變墨色 |
| aurora | 極光 | 喜歡炫一點的深色 | 綠藍紫流動漸層膠囊 |
| terminal | 終端機 | 工程師口味 | 黑底綠框＋取景框四角，老師講話變琥珀色 |
| latte | 暖陽 | 護眼暖色、圓潤 | 立體陶土色按鈕（按下會沉下去） |
| mono | 極簡 | 黑白極簡 | 黑膠囊，滑過反白，老師講話變藍 |

**新增一個主題只要兩步，不用改主程式：**
1. `themes.css` 複製任一段 `body[data-theme=xxx]{…}`，改 id 和值。一段裡有四組：基本色（`--bg --grid --ink --mut --glow --aiglow --font --pane --line --sel --railbg`、畫板調色盤 `--c-ink --c-blue --c-yellow --c-green --c-red --c-teal --c-gold --c-purple --c-grey --c-soft`）、字的節奏（`--tw --gw --trk --gtrk --uitrk --ui`）、個性變數（`--surf-* --ctl-* --pill-* --accent --on-accent --focus`，可選 `--press --lift`）、語音鍵（`#vbtn` 底色、`svg` 線色、`.bar` 顏色、`.ai` 狀態一定要寫）。
2. `themes.json` 加一筆：`id`、`name`、`swatch`（選單色票＝背景色）、`aliases`（用說的換主題時聽得懂的叫法）、`glow`（外框光暈：`c3` 第二色、`k:[寬, 細線亮度, 柔光亮度, 提白]`、`d` 虛線量 0–1）、`stroke`（畫板筆畫粗細比例，淺色底約 0.9）。

然後跑 `apply.py`：它會把主題加進選單、瀏覽器標題列顏色、光暈參數、語音別名、給語音模型看的主題清單。印出 `!! WARN` 表示主線改了某個錨點，那一項沒套到，要看一下。

**變數名稱是穩定介面**（動畫引擎等其他模組會讀）：上面列的名稱不要改名或刪除；要加新變數就加在這份文件，並且十個主題都要給值（或在 `body[data-theme]` 給預設）。`--c-yellow` 的意思是「主要強調色」，淺色主題不一定是黃色。

## 原本四個主題的個性（只改 `style.css` 第 2 段的變數）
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
5. 改完用無頭 Chrome 每個主題都截圖檢查（1280×800、1024×700、800×1180 三種視窗）（待機、對話中、左欄展開、設定開啟），並比對元件外框有沒有相交。

## 統一風格（2026-12-13，unify.css）
- 預設主題改成 **深色 ntd／淺色 ntl**：和 App 主畫面、筆記檔案頁同一組顏色（深 #28282b／面板 #313135／強調白 #f2f2f4；淺 #ececef／#f8f8fa／強調黑 #1c1c1e（他不要青藍色）；老師講話時橘 #f2a23a／#e08a1e），純色、平面，不用玻璃、漸層、星空、格線。
- 第一次開新版會把原本的主題記在 `ntut_theme_old`，改用跟 App／系統深淺色一致的統一主題；舊的十個主題原封不動，在主題選單「舊版風格」裡（點了才展開）。
- 在 App 裡選深色／淺色會呼叫 `NativeMode.theme()` 讓整個 App 一起換；外殼切換時呼叫 `window.__ntTheme(v)`，學習模式若用統一主題就跟著換。
- 效能：統一主題不建 WebGL 光暈（Glow 的 `tgt()` 回傳 0）、全部不 backdrop blur、對話中外框只是靜態細線、只淡入淡出。
- apply.py 第 8 段負責；錨點找不到會印 `!! WARN unify: …`。之前的版本在 git 標籤 `ui-before-unify`。
