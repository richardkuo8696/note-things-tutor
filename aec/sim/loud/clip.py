import sys; sys.path.insert(0,'/tmp/loud'); from fix import *
n=sys.argv[1]; o=load(n); t=teacher(o,len(o['y'])); m=mixcur(o)
mic=np.abs(o['mic'][:len(t)*160]).reshape(-1,160); top=mic.max(); cl=(mic>=top*.995).sum(1)>=3  # 連續貼頂＝爆音
r=ss.lfilter([.01],[1,-.99],cl.astype(float)); R={}
for G,Gc in [(6,-6),(6,-12),(8,-6)]:
    g=np.where(r>.03,Gc,G) if '爆音' in n else np.full(len(t),G)
    g=ss.lfilter([.05],[1,-.95],g.astype(float)-G)+G
    X=m[:len(t)*160].reshape(-1,160)*10**(g[:,None]/20); R[f'g{G}c{Gc}']=agc_split(X.ravel(),t,0)
print(n,*[f'{k}:{h}/{N}:{len(fa)}' for k,x in R.items() for h,N,fa,_ in [score(o,x)]])
