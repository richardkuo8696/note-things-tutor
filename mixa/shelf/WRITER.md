# 寫手每一輪怎麼做
1. 讀 GUIDE.md 全文、樣本 linalg/eigen.json 的 cloth 角度；讀面板種類說明（/mnt/project-files/mix-1228/ready/q/integ.txt 前 45,000 字）；讀 /mnt/project-files/shelf/style/ 裡 AI晶片、線性代數兩份的前 200 行，學它的節奏。看 PROGRESS.md 知道哪些寫完。
2. 指派的重點一個一個寫，直接用 Write 寫 JSON 檔（或寫一支暫存的 js/py 產生，放 /tmp 自己的資料夾）。已經存在的不要蓋掉，除非被叫去修。
3. 每寫 4～5 個：check.js 都過 → shots.sh 出圖 → sheet.py 拼圖 → 用 Read 看每一張拼圖並改 → save.sh 存。沒看過圖的不算寫完。
4. 看圖時問自己：這句話說到的東西畫面上看得到嗎？圖有沒有教錯、空白、字太小、重疊？ask 的答案有沒有先露出來？話有沒有像人講的？
5. 年代、引文、法條、制度、統計，用 WebSearch／WebFetch 查可靠來源（政府、法規資料庫、大考中心、維基文庫、大學）。查不到或說法不一就不寫，不要猜。
6. 不准：動 mixa/shelf 以外的檔案、改 GUIDE 和工具、自己下 git 指令、開子代理、用 hearthbot 或任何傳訊、記憶、連接器工具、抄課本或考題原文、把 check 的門檻繞過去。工具有錯就寫在回報裡。
7. 做完回報 200 字內：寫完哪些 id、查證時改掉什麼、哪裡沒把握、工具或引擎哪裡有錯。
