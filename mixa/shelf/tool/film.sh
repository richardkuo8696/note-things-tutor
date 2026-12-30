#!/bin/bash
# film.sh 出圖資料夾 科-重點-角度 [每句幾張=3] → 把那個角度的各段接起來拍成一張：角度.film.jpg（有字）和 角度.notext.film.jpg（沒字）
T=$(dirname "$(readlink -f "$0")"); D=$1; A=$2; N=${3:-3}
python3 - "$D" "$A" <<'P' || exit 1
import json,glob,sys,re
d,a=sys.argv[1:];F=[];t=''
for f in sorted(q for q in glob.glob(f'{d}/{a}-*.json') if re.search(r'-\d+\.json$',q) and '-quiz-' not in q):
    s=json.load(open(f));F+=s['frames'];t=t or s.get('title','')
if not F:sys.exit('找不到 '+a)
for n in(a,a+'.notext'):json.dump({"title":t,"frames":F},open(f'{d}/film-{n}.json','w'),ensure_ascii=False)
P
node "$T/../../test/live.js" "$D/film-$A.json" || exit 1
node "$T/film.js" "$D/film-$A.json" $N & NOTEXT=1 node "$T/film.js" "$D/film-$A.notext.json" $N; wait
rm -f "$D/film-$A.json" "$D/film-$A.notext.json"; ls "$D"/film-$A*.jpg
