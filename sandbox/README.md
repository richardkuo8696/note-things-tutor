# 實驗沙盒（只拿來測試）

`sandbox/index.html` 是把 100 個引擎點子一次接到正式版上的實驗頁，不會影響正式版（index.html）和商業版。

- 重建：`python3 sandbox/build.py`（讀最新的 index.html，接上 `sandbox/lab.js`）。
- 開法：GitHub Pages `/note-things-tutor/sandbox/`，金鑰在設定裡輸入（跟正式版分開存）。
- 左下「實驗室」：儀表（每張圖幾秒、花多少錢）、100 個點子（可逐項開關）、歷史、記憶。
- `lab_all=0`（localStorage）＝全部關掉，等於原版；`lab_off_<編號>=1` 關單一項。
- 實測後預設關掉：2（邊講邊預畫）、39（字最小 13）、83（自動加定義小字），原因見測試報告。
