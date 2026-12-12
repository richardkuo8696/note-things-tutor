# usage: python3 apply.py <in html> <out html>
# 把 style.css 接在第一個 </style> 前。純 CSS、不動任何 JS／HTML；重複套用會先移除舊的那一段。
import sys,os,re
D=os.path.dirname(os.path.abspath(__file__))
s=open(sys.argv[1],encoding='utf-8').read()
css=open(os.path.join(D,'style.css'),encoding='utf-8').read().rstrip('\n')
s=re.sub(r'/\* ===== UI polish layer.*?/\* ===== end UI polish layer ===== \*/\n?','',s,flags=re.S)
i=s.index('</style>')
s=s[:i]+css+'\n'+s[i:]
open(sys.argv[2],'w',encoding='utf-8').write(s);print('ui-polish applied',len(css))
