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
open(sys.argv[2],'w',encoding='utf-8').write(s);print('ui-polish applied',len(css))
