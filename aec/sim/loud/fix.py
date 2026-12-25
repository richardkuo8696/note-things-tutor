import sys; sys.path.insert(0,'/tmp/loud'); from ev import *
import scipy.signal as ss
def teacher(o,L):  # 老師出聲（對齊後參考，含 300 ms 尾巴）
    r=o['ral'][:L//160*160].reshape(-1,160); a=np.sqrt((r**2).mean(1))>1.5e-3; h=0; out=np.zeros(len(a),bool)
    for i,v in enumerate(a):
        h=30 if v else max(0,h-1); out[i]=h>0
    return out
def agc_split(x,t,G):
    n=len(t); X=x[:n*160].reshape(-1,160); out=X*10**(G/20)
    idx=np.where(~t)[0]
    if len(idx): out[idx]=agc(X[idx].ravel())[:len(idx)*160].reshape(-1,160)
    # 5 ms 接縫忽略
    return out.ravel()
if __name__=='__main__':
    n=sys.argv[1]; o=load(n); L=len(o['y']); m=mixcur(o); t=teacher(o,L); R={'now':agc(m)}
    for G in (0,6,10): R[f'g{G}']=agc_split(m,t,G)
    print(n,*[f'{k}:{h}/{N}:{len(fa)}' for k,x in R.items() for h,N,fa,_ in [score(o,x)]])
