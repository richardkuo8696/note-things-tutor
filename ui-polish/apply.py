# usage: python3 apply.py <in html> <out html>
# 把 style.css 接在第一個 </style> 前。純 CSS、不動任何 JS／HTML；重複套用會先移除舊的那一段。
import sys,os,re
D=os.path.dirname(os.path.abspath(__file__))
s=open(sys.argv[1],encoding='utf-8').read()
css=open(os.path.join(D,'style.css'),encoding='utf-8').read().rstrip('\n')
s=re.sub(r'/\* ===== UI polish layer.*?/\* ===== end UI polish layer ===== \*/\n?','',s,flags=re.S)
i=s.index('</style>')
s=s[:i]+css+'\n'+s[i:]
# 光暈著色器 v2（唯一動到 JS 的地方）：把片段著色器從 `float F=rev*exp(-de/w);` 到結尾換成 glow.glsl。找不到錨點（已套用或主線改過）就跳過。
A="  float F=rev*exp(-de/w);";Z="gl_FragColor=vec4(c*a,a);}`;"
if s.count(A)==1 and s.count(Z)==1 and s.index(A)<s.index(Z):
  g=open(os.path.join(D,'glow.glsl'),encoding='utf-8').read().rstrip('\n')
  s=s[:s.index(A)]+g+s[s.index(Z)+len(Z):];print('glow shader v2 applied')
else:print('glow shader: anchor not found (already applied or changed) - skipped')
# ---------- 主題包：themes.css（樣式）＋ themes.json（註冊：名稱、色票、語音別名、光暈參數） ----------
import json
TH=json.load(open(os.path.join(D,'themes.json'),encoding='utf-8'))
tcss=open(os.path.join(D,'themes.css'),encoding='utf-8').read().rstrip('\n')
s=re.sub(r'/\* ===== UI themes pack.*?/\* ===== end UI themes pack ===== \*/\n?','',s,flags=re.S)
i=s.index('</style>');s=s[:i]+tcss+'\n'+s[i:]
warn=[]
def patch(label,pat,fn):
  global s
  m=re.search(pat,s,flags=re.S)
  if not m:warn.append(label);return
  s=s[:m.start()]+fn(m)+s[m.end():]
js=lambda v:json.dumps(v,ensure_ascii=False)
# 1 主題清單（選單）
def f1(m):
  body=m.group(1)
  for t in TH:
    if "['%s',"%t['id'] not in body:body+=",['%s','%s','%s']"%(t['id'],t['name'],t['swatch'])
  return 'const THEMES=['+body+'];'
patch('THEMES',r"const THEMES=\[(.*?)\];",f1)
# 2 瀏覽器標題列顏色
def f2(m):
  body=m.group(1)
  for t in TH:
    if t['id']+':' not in body:body+=",%s:'%s'"%(t['id'],t['swatch'])
  return 'const TC={'+body+'};'
patch('TC',r"const TC=\{(.*?)\};",f2)
# 3 光暈參數
def f3(m):
  body=m.group(2)
  for t in TH:
    if '\n    '+t['id']+':{' not in body and ' '+t['id']+':{' not in body:
      g=t['glow'];body+=",\n    %s:{c3:%s,k:%s,d:%s}"%(t['id'],js(g['c3']),js(g['k']),js(g['d']))
  return m.group(1)+body+'};'
patch('Glow TH',r"(const SC=0\.5,TH=\{[^\n]*\n)(.*?)\};",f3)
# 4 語音換主題的別名
def f4(m):
  body=m.group(1)
  for t in TH:
    for a in [t['id'],t['name']]+t['aliases']:
      k=a.lower()
      if "'%s':"%k not in body and (k+':') not in body.replace("'",''):body+=",'%s':'%s'"%(k,t['id'])
  return "const TH={deep:'deep'"+body+'};'
patch('voice aliases',r"const TH=\{deep:'deep'(.*?)\};",f4)
# 5 給語音模型看的主題清單與錯誤訊息
ALL=[('deep','深空'),('paper','方格紙'),('blueprint','藍圖'),('soft','柔光')]+[(t['id'],t['name']) for t in TH]
patch('tool description',r"theme 主題[^；]*；voice",lambda m:'theme 主題有：'+'、'.join(a+' '+b for a,b in ALL)+'；voice')
patch('error message',r"這個主題（現有：[^；]*；",lambda m:'這個主題（現有：'+'、'.join(b for a,b in ALL)+'；')
# 6 畫板筆畫粗細比例
def f6(m):
  body=m.group(1)
  for t in TH:
    if t['id']+':' not in body:body+=",%s:%s"%(t['id'],t.get('stroke',1))
  return '(()=>{const K={deep:1'+body+'};let th=null'
patch('stroke scale',r"\(\(\)=>\{const K=\{deep:1(.*?)\};let th=null",f6)
# 7 字型（黑板用的手寫楷體）
if 'LXGW+WenKai+TC' not in s:
  if s.count('&family=Huninn&display=swap')==1:s=s.replace('&family=Huninn&display=swap','&family=Huninn&family=LXGW+WenKai+TC&display=swap')
  else:warn.append('font link')
print('themes pack applied:',', '.join(t['id'] for t in TH))
# ---------- 8 統一風格（unify.css）：深色 ntd／淺色 ntl 和筆記模式同一套，設為預設；舊主題收進「舊版風格」 ----------
ucss=open(os.path.join(D,'unify.css'),encoding='utf-8').read().rstrip('\n')
s=re.sub(r'/\* ===== UI unify layer.*?/\* ===== end UI unify layer ===== \*/\n?','',s,flags=re.S)
i=s.index('</style>');s=s[:i]+ucss+'\n'+s[i:]
UNI="/*uni1*/"
if UNI not in s:
  # 8a 第一次開新版：記住舊主題（ntut_theme_old），改成跟 App／系統深淺色一致的統一主題
  A="let theme=store.get('theme','deep');"
  if s.count(A)==1:
    s=s.replace(A,UNI+"const ntSys=()=>{try{if(window.NativeMode&&NativeMode.themeNow)return NativeMode.themeNow()==='light'?'ntl':'ntd';}catch(e){}const v=localStorage.getItem('nt_theme');if(v)return v==='light'?'ntl':'ntd';return matchMedia('(prefers-color-scheme: light)').matches?'ntl':'ntd';};\nif(store.get('uni1','')!=='1'){store.set('uni1','1');store.set('theme_old',store.get('theme','deep'));store.set('theme',ntSys());}\nlet theme=store.get('theme','ntd');")
  else:warn.append('unify: theme default')
  # 8b 主題選單：先列統一的深色／淺色，舊的十個收在「舊版風格」
  m=re.search(r"function renderThemes\(\)\{\n.*?\n\}\n",s,flags=re.S)
  if m:
    s=s[:m.start()]+r"""function renderThemes(){
  const p=$('themes');p.innerHTML='';const isNt=id=>/^nt/.test(id);const open=!!renderThemes.old||!isNt(theme);
  const item=([id,n,c])=>{const b=document.createElement('button');b.setAttribute('role','menuitem');if(id===theme)b.className='on';b.innerHTML='<span class="sw"></span><span></span>';b.firstChild.style.background=c;b.lastChild.textContent=n;b.onclick=()=>{p.classList.remove('show');pickTheme(id);};p.append(b);};
  THEMES.filter(t=>isNt(t[0])).forEach(item);
  const sep=document.createElement('div');sep.className='ntSep';p.append(sep);
  const o=document.createElement('button');o.type='button';o.className='ntOld'+(open?' open':'');o.setAttribute('aria-expanded',open?'true':'false');o.innerHTML='<span>舊版風格</span><i>›</i>';o.onclick=e=>{e.stopPropagation();renderThemes.old=!open;renderThemes();};p.append(o);
  if(open)THEMES.filter(t=>!isNt(t[0])).forEach(item);
}
function pickTheme(id,fromApp){theme=id;store.set('theme',id);const sw=()=>{document.body.dataset.theme=id;renderThemes();};if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.startViewTransition(sw);else sw();setTimeout(()=>{Board.load(null);Idle.draw(false);},300);
  if(!fromApp&&/^nt/.test(id)){try{if(window.NativeMode&&NativeMode.theme)NativeMode.theme(id==='ntl'?'light':'dark');}catch(e){}try{localStorage.setItem('nt_theme',id==='ntl'?'light':'dark');}catch(e){}}}
/* App 外殼切深色／淺色時會呼叫 __ntTheme：學習模式用統一主題就跟著換（舊版風格不動） */
window.__ntTheme=v=>{if(!/^nt/.test(theme))return;const id=v==='light'?'ntl':'ntd';if(id!==theme)pickTheme(id,true);};
"""+s[m.end():]
  else:warn.append('unify: renderThemes')
  # 8c 用說的換主題：選單順序變了，不再用位置點按鈕
  B="{const b=$('themes').children[i];if(b)b.click();}"
  if s.count(B)==1:s=s.replace(B,"pickTheme(id);")
  else:warn.append('unify: voice theme')
  # 8d 統一主題不建 WebGL 光暈（效能；對話中改用 CSS 靜態細線）
  C="const tgt=()=>(wantLive||document.body.classList.contains('live'))?1:0;"
  if s.count(C)==1:s=s.replace(C,"const tgt=()=>/^nt/.test(document.body.dataset.theme||'')?0:((wantLive||document.body.classList.contains('live'))?1:0);")
  else:warn.append('unify: glow')
  # 8e 解鎖畫面與第一次繪製也用統一主題
  s=s.replace("document.body.dataset.theme=localStorage.getItem('ntut_theme')||'deep';","document.body.dataset.theme=localStorage.getItem('ntut_theme')||'ntd';")
  s=s.replace('<body data-theme="deep">','<body data-theme="ntd">',1)
  print('unify applied')
else:print('unify: already applied (css refreshed)')
if warn:print('!! WARN anchors not found (those parts were skipped):',warn)
open(sys.argv[2],'w',encoding='utf-8').write(s);print('ui-polish applied',len(css))
