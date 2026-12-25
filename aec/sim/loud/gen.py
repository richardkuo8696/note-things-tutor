# 大音量外放情境：echo＝網頁聲音→音量→平板音效(壓縮)→喇叭失真→房間→麥克風；學生固定音量、不同距離
import sys,os,json,subprocess,numpy as np,soundfile as sf,scipy.signal as ss
import pyroomacoustics as pra
sys.path.insert(0,'/tmp/aecrepo/aec/sim'); import evalaec as E
SR=16000; O='/tmp/loud/s'; rms=lambda x:np.sqrt(np.mean(x**2)+1e-20)
SRC={'a':'/tmp/sim/dt_s0_n1','b':'/tmp/sim/dt_s5_n25'}
def rir(rt=.35,dy=0.,seed=0):
    d=[4.2,3.6,2.7]; e,m=pra.inverse_sabine(rt,d); r=pra.ShoeBox(d,fs=SR,materials=pra.Material(e),max_order=min(m,12)); mic=np.array([2.,1.6,.85])
    r.add_source(mic+[.12,.03+dy,-.01+dy]); r.add_microphone(mic); r.compute_rir(); return r.rir[0][0]
def make(name,src='a',echo_db=-24,near_db=-36,comp=0,dist=0,clip=False,vol=None,move=False,jump=0,ppm=0,far_only=False,noise=-68):
    d=f'{O}/{name}'; os.makedirs(d,exist_ok=True); b=SRC[src]
    ref=sf.read(b+'/ref.wav',dtype='float32')[0]; near=sf.read(b+'/near.wav',dtype='float32')[0]; mask=np.load(b+'/near_mask.npy').copy(); n=len(ref)
    x=ss.sosfilt(ss.butter(2,280,'hp',fs=SR,output='sos'),ref); g=np.ones(n)
    if vol:
        for t,v in vol: g[int(t*SR):]=10**(v/20)
        g=ss.lfilter([1/800],[1,-(1-1/800)],g)
    x=x*g; act=np.abs(ref)>2e-3
    if comp:
        env=np.sqrt(ss.lfilter([1/800],[1,-(1-1/800)],x**2))+1e-6; c=np.clip((env/np.percentile(env,95))**(-comp),.3,4); x=x*c
    if dist: k=np.max(np.abs(x)); x=np.tanh(dist*x/k); x=x+.25*x**2; x-=x.mean()
    if ppm: x=np.interp(np.arange(n)*(1+ppm*1e-6),np.arange(n),x)
    if jump:
        k=int(30*SR); x=np.concatenate([x[:k],np.zeros(int(jump*SR/1000)),x[k:]])[:n]
    r0=rir(); e=ss.fftconvolve(x,r0)[:n]
    if move:
        e2=ss.fftconvolve(x,rir(dy=.10))[:n]; w=(np.sin(2*np.pi*np.arange(n)/SR/9)>.3).astype(float); w=ss.lfilter([1/1600],[1,-(1-1/1600)],w); e=e*(1-w)+e2*w
    e=e*10**(echo_db/20)/rms(e[act]); near=near*10**(near_db/20)/rms(near[mask])
    if far_only: near=near*0; mask[:]=False
    mic=e+near+np.random.default_rng(3).standard_normal(n)*10**(noise/20)
    if clip: mic=np.clip(mic*1.0,-.12,.12)
    sf.write(d+'/mic.wav',np.clip(mic,-1,1),SR,subtype='PCM_16'); sf.write(d+'/ref.wav',ref,SR,subtype='PCM_16')
    subprocess.run(['/tmp/sim/aecsim',d+'/mic.wav',d+'/ref.wav',d+'/aec.wav',d+'/refal.wav','0','1','0','0','0','800'],capture_output=True)
    R=lambda f: sf.read(f'{d}/{f}.wav',dtype='float32')[0]
    aec,lin,ral=R('aec'),R('aec_lin'),R('refal'); y,_=E.DTLN(256).run(lin,ral); cv=np.fromfile(d+'/aec_conv.bin',np.uint8)
    np.savez(d+'/o.npz',mic=mic.astype('f4'),near=near.astype('f4'),aec=aec,lin=lin,ral=ral,y=y,cv=cv,mask=mask,ref=ref)
import re
SRC.update(c='/tmp/loud/src_c',d='/tmp/loud/src_d')
S={}
for s in 'acd':
    S.update({f'{s}_1正常音量':dict(src=s,echo_db=-34),f'{s}_2大聲不失真':dict(src=s,echo_db=-18),f'{s}_3大聲音效':dict(src=s,echo_db=-18,comp=.5),
    f'{s}_4大聲音效失真':dict(src=s,echo_db=-18,comp=.5,dist=3),f'{s}_5爆音':dict(src=s,echo_db=-14,comp=.5,dist=3,clip=True),
    f'{s}_6途中調音量':dict(src=s,echo_db=-20,comp=.5,dist=3,vol=[(12,-14),(20,0),(32,-10),(41,4)]),f'{s}_7平板移動':dict(src=s,echo_db=-18,comp=.5,dist=3,move=True),
    f'{s}_8延遲跳動':dict(src=s,echo_db=-18,comp=.5,dist=3,jump=45),f'{s}_9時鐘飄':dict(src=s,echo_db=-18,comp=.5,dist=3,ppm=80)})
for s in 'acd':
    for k in list(S):
        if k[0]==s: S[k+'_只有老師']=dict(S[k],far_only=True)
for s in 'acd':
    for k in list(S):
        if k[0]==s and k[2] in '1457' and '只有' not in k: S[k+'_小聲']=dict(S[k],near_db=-46)
if __name__=='__main__':
    if len(sys.argv)>1: make(sys.argv[1],**S[sys.argv[1]])
    else: print('\n'.join(S))
