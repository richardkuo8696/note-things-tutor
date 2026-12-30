"""sheet.py 出圖資料夾 開頭 → 把每個角度的幾段拼成一張 開頭-sheet-N.jpg，印出路徑"""
import sys,glob,os,re
from PIL import Image
d,p=sys.argv[1:3];G={}
for f in sorted(glob.glob(f'{d}/{p}*.jpg')):
    m=re.match(r'(.+)-\d+\.jpg$',os.path.basename(f))
    if m and '-sheet' not in f: G.setdefault(m[1],[]).append(f)
for k,L in G.items():
    I=[Image.open(f) for f in L];I=[i.resize((800,int(i.height*800/i.width))) for i in I];R=[I[j:j+2] for j in range(0,len(I),2)]
    o=Image.new('RGB',(1600,sum(max(a.height for a in r) for r in R)),'white');y=0
    for r in R:
        for q,a in enumerate(r):o.paste(a,(q*800,y))
        y+=max(a.height for a in r)
    f=f'{d}/{k}-sheet.jpg';o.save(f,quality=82);print(f)
