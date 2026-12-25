import sys,re,collections
D=collections.defaultdict(lambda:[0,0,0]);W=collections.defaultdict(list)
for l in open(sys.argv[1]):
    p=l.split(); g='只有老師' if '只有老師' in p[0] else '小聲學生' if '小聲' in p[0] else '一般學生'
    for q in p[1:]:
        k,h,f=q.split(':'); a,b=h.split('/'); d=D[(k,g)]; d[0]+=int(a);d[1]+=int(b);d[2]+=int(f)
        if int(f): W[k].append(p[0]+'×'+f)
ks=list(dict.fromkeys(k for k,_ in D))
for k in ks: print(k,{g:f'{D[k,g][0]}/{D[k,g][1]} 誤{D[k,g][2]}' for g in('一般學生','小聲學生','只有老師')},' '.join(W[k]) if len(W[k])<15 else '')
