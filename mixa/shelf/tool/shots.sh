#!/bin/bash
# shots.sh 出圖資料夾 [檔名開頭] → 只重出改過的；每段一張圖（.jpg）和檢查文字（.txt），有問題的會印出來。同時最多兩批
T=$(dirname "$(readlink -f "$0")"); export APP_ROOT=$(cd "$T/../../.." && pwd); L=()
for f in "$1/$2"*.json; do n=${f%.json}; [ "$n.jpg" -nt "$f" ] || L+=("$f"); done
[ ${#L[@]} = 0 ] && { echo 都是新的; exit 0; }
while :; do for s in 1 2; do exec 9>/tmp/shelf-shot$s.lock; if flock -n 9; then node "$T/shot.js" "${L[@]}"; exit $?; fi; done; sleep 1; done
