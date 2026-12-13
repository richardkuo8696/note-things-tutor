# 部署前執行：python3 m/stamp.py  → 依 m/ 內檔案內容算出版本寫進 sw.js（內容有變，手機才會自動換新版）
import hashlib,os,re
d=os.path.dirname(os.path.abspath(__file__));h=hashlib.sha256()
for f in ['index.html','app.js','kinema.js','s2t.js','worklet.js','manifest.webmanifest','db.enc']:h.update(open(os.path.join(d,f),'rb').read())
p=os.path.join(d,'sw.js');s=open(p,encoding='utf-8').read();s=re.sub(r"const VERSION='[^']*'","const VERSION='"+h.hexdigest()[:12]+"'",s,1);open(p,'w',encoding='utf-8').write(s);print(h.hexdigest()[:12])
