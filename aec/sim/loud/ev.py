import sys,os,subprocess,numpy as np,tempfile
sys.path.insert(0,'/tmp/aecrepo/aec/sim'); import evalaec as E
SR=16000; rms=lambda x:float(np.sqrt(np.mean(x**2)+1e-20)); db=lambda v:20*np.log10(v+1e-9)
def load(n): return dict(np.load(f'/tmp/loud/s/{n}/o.npz'))
def mixcur(o):
    y=o['y'];cv=o['cv'];k=int(np.argmax(cv)) if cv.any() else len(cv); w=np.clip((np.arange(len(y))-(k+100)*160)/3200,0,1)
    a=np.concatenate([np.zeros(320,'f4'),o['aec']])[:len(y)]; return (1-w)*a+w*y
def agc(x):
    d=tempfile.mkdtemp(); (np.clip(x,-1,1)*32767).astype(np.int16).tofile(d+'/a'); subprocess.run(['/tmp/loop/agcsim',d+'/a',d+'/b'],check=True); r=np.fromfile(d+'/b',np.int16)/32768.; subprocess.run(['rm','-r',d]); return r
def segs(m):
    fr=m[:len(m)//1600*1600].reshape(-1,1600).any(1); S=[];i=0
    while i<len(fr):
        if fr[i]:
            j=i
            while j<len(fr) and fr[j:j+8].any(): j+=1
            S.append((i*100,j*100)); i=j
        else: i+=1
    return S
def cuts(x):   # 網頁：Gate＋Silero＋0.25 秒
    p=E.vad_probs(x); F=[(i*32+32,p[i],rms(x[i*512:i*512+512])) for i in range(len(p))]
    fl=.0012;eco=0.;op=0;run=0;last=-1e9;gl=-1e9;fi=0;C=[];bl=0
    for n in range(len(x)//1600):
        now=(n+1)*100;q=rms(x[n*1600:(n+1)*1600])
        while fi<len(F) and F[fi][0]<=now:
            t,pp,rr=F[fi];fi+=1
            if pp>=.6 and rr>=fl: run+=32;last=t
            else: run=max(0,run-64)
        g=True;thr=max(.006,eco)
        if now<450: eco=min(.5,max(eco*.9,q*1.6))
        elif now<op:
            if q>thr*.7: op=now+900
            g=False
        elif q>thr:
            if now-last<300: op=now+1200;g=False
        else: eco=min(.5,max(eco*.985,q*1.5))
        if not g and q>.0005: gl=now
        if now>bl and now>500 and now-gl<=400 and run>=250: C.append(now);run=0;bl=now+1500;op=0
    return C
def score(o,x):
    S=segs(o['mask']);C=cuts(x);hit=[min(c-s[0] for c in C if s[0]<=c<=s[1]+500) for s in S if any(s[0]<=c<=s[1]+500 for c in C)]
    fa=[c/1000 for c in C if not any(s[0]<=c<=s[1]+500 for s in S)]
    return len(hit),len(S),fa,hit
