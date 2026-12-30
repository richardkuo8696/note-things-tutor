#!/usr/bin/env python3
"""quote.py 句子 句子 …  或  quote.py gchi/xuzi gchi/libai …
古文原文核對：句子（或教案裡所有四個字以上、用「」框起來的字）去掉標點、轉成同一種字以後，在原文庫裡找。
原文庫：古文觀止、四書五經、論語、詩經、楚辭、全唐詩、宋詞、元曲、蒙學（npm chinese-poetry 2.0.1，民間整理，不是官方版本）。
「沒有」不等於錯：史記、莊子、六朝散文等多半不在庫裡，要另外上網查；「有」只代表用字和這個庫相同，異體字以課本用字為準。"""
import sys,re,json,gzip,os
from opencc import OpenCC
C=OpenCC('t2s');K='/mnt/project-files/shelf/corpus/corpus.txt.gz';R=os.path.join(os.path.dirname(os.path.realpath(__file__)),'..')
V=str.maketrans('馀於閒沈箇迴裏喫峯羣牀','余于闲沉个回里吃峰群床')
nm=lambda s:re.sub(r'[^\u4e00-\u9fff]','',C.convert(s)).translate(V)
if __name__=='__main__':
    T=[l.split('\t',1) for l in gzip.open(K,'rt',encoding='utf8')]
    def find(q):
        n=nm(q)
        return next((t for t,b in T if n in b),None) if len(n)>=3 else ''
    for a in sys.argv[1:]:
        p=os.path.join(R,a+'.json')
        if os.path.exists(p):
            s=open(p,encoding='utf8').read();Q=[]
            for q in re.findall(r'「([^「」]{4,60})」',s):
                q=re.sub(r'\\n','',q)
                if q not in Q:Q.append(q)
            no=[q for q in Q if find(q) is None]
            print(a,f'框起來 {len(Q)} 句，庫裡沒有 {len(no)} 句：','｜'.join(no))
        else:print(a,'→',find(a) or '沒有')
