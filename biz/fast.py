#!/usr/bin/env python3
"""平板商業版（biz）加快出圖：從實驗沙盒挑 5 項接進 biz/v5-learn.html（原地修改，重跑不會重複插）。
  12 佔位卡：老師叫畫圖的瞬間先出標題卡
  3  模板：函數圖、真值表、二進位直接在本機畫（不用等 AI）
  1  主角先出場：第一步只畫主角，細節後面才出來
  10 邊收邊畫：演員收到兩個就先上畫板
  4  有防呆的圖庫：同一張圖再要一次直接拿出來（數字、串並聯、正負等不同就不算同一張）
  22 本機修正取代重畫（A）；擦舊圖提早並加快（B）；老師先叫畫圖再開口（C）
程式在 sandbox/lab.js（window.__labOnly 只開這 5 項、不顯示實驗室面板）。
關掉：localStorage lab_all=0。用法（repo 根目錄）：python3 biz/fast.py"""
import pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
F = ROOT / 'biz' / 'v5-learn.html'
LAB = ROOT / 'sandbox' / 'lab.js'
MARK = '<script id="fastdraw">'


def patches():
    """(舊字串, 新字串, 名稱)。新字串已經在檔案裡就跳過，所以可以重跑。"""
    P = []
    P.append(("draw15({req,edit:a.edit===true||a.edit==='true'});",
              "(window.LAB&&LAB.enabled?(LAB.showT(),LAB.show):draw15)({req,edit:a.edit===true||a.edit==='true'});", 'show 分流'))
    P.append(("V15.drawDoneT=Date.now();", "V15.drawDoneT=Date.now();try{window.LAB&&LAB.done(job,spec,first,t0);}catch(e){}", '畫完存圖庫'))
    old = ("const spec=partial(text);if(!spec||!Array.isArray(spec.actors)||!spec.actors.length||!Array.isArray(spec.steps))return;\n"
           "    let full=false;try{JSON.parse(text.slice(text.indexOf('{')));full=true;}catch(e){}if(!full)spec.steps=spec.steps.slice(0,-1);\n"
           "    if(!spec.steps.length||spec.steps.length<=st.n)return;if(check(spec))return;\n"
           "    if(mount(st,spec)){st.n=spec.steps.length;")
    new = ("const spec=partial(text);if(!spec||!Array.isArray(spec.actors)||!spec.actors.length)return;let syn=false;\n"
           "    if(!Array.isArray(spec.steps)){if(!(window.LAB&&LAB.on(10)))return;const A=spec.actors.slice(0,-1).filter(a=>a&&a.type&&a.type!=='title');if(A.length<2||A.length<=(st.na||0))return;spec.actors=spec.actors.slice(0,-1);spec.steps=[{do:[]}];syn=true;}\n"
           "    let full=false;try{JSON.parse(text.slice(text.indexOf('{')));full=true;}catch(e){}if(!full&&!syn)spec.steps=spec.steps.slice(0,-1);\n"
           "    if(!spec.steps.length||(!syn&&spec.steps.length<=(st.syn?0:st.n)))return;if(check(spec))return;\n"
           "    if(mount(st,spec)){st.n=spec.steps.length;st.syn=syn;if(syn)st.na=spec.actors.length;")
    P.append((old, new, '邊收邊畫', 'st.syn=syn;if(syn)st.na='))
    P.append(("V15.draw=draw15;", "V15.draw=draw15;window.__labX={claude:o=>Claude.call(o),lastKin:()=>lastKin(),ws:()=>ws,check:(a,b,c)=>check(a,b,c)};", '入口'))
    # B：舊圖的倒退擦除不等「步驟」寫出來，第一個演員寫完就開始擦（跟 AI 寫字同時進行）；擦除 1 秒 → 0.55 秒
    P.append(("const sp=partial(text);if(!sp||!Array.isArray(sp.actors)||!sp.actors.length||!Array.isArray(sp.steps)||!sp.steps.length)return;",
              "const sp=partial(text);if(!(window.LAB&&LAB.on(10)&&sp&&Array.isArray(sp.actors)&&sp.actors.length>=1)&&(!sp||!Array.isArray(sp.actors)||!sp.actors.length||!Array.isArray(sp.steps)||!sp.steps.length))return;", 'B 早點擦舊圖'))
    P.append(("const t0=p.t||0;if(t0<=0.05){res();return;}const D=1000,", "const t0=p.t||0;if(t0<=0.05){res();return;}const D=(window.LAB&&LAB.on(10))?550:1000,", 'B 擦除變快'))
    # B：邊收邊畫時，算式長度等「排版建議」不要擋住先上畫板（畫完再一起修）
    P.append(("if(!spec.steps.length||(!syn&&spec.steps.length<=(st.syn?0:st.n)))return;if(check(spec))return;",
              "if(!spec.steps.length||(!syn&&spec.steps.length<=(st.syn?0:st.n)))return;if(check(spec,false,!!(window.LAB&&LAB.on(22))))return;", 'B 串流不被排版建議擋'))
    # B：第一個真正的演員（不算標題）寫完就先上畫板
    P.append(("if(A.length<2||A.length<=(st.na||0))return;", "if(A.length<(window.LAB&&LAB.on(22)?1:2)||A.length<=(st.na||0))return;", 'B 一個演員就上板'))
    # A：沒過檢查先本機修，修得好就不重畫
    P.append(("if(err){console.warn('[v15] retry',err);",
              "if(err&&window.LAB&&LAB.on(22)){const __f=LAB.quick(spec,err,check);if(__f){spec=__f;err='';}}if(err){console.warn('[v15] retry',err);", 'A 本機修正'))
    # C：老師先叫畫圖再開口
    P.append(("3. 每次回答都要有畫面：一開始就呼叫 show，然後照常講解",
              "3. 每次回答都要有畫面：回答的第一個動作就是呼叫 show（在你開口講第一個字之前，不要先講一段再畫），然後照常講解", 'C 先畫再講'))
    return P


def main():
    s = F.read_text(encoding='utf-8')
    lab = LAB.read_text(encoding='utf-8')
    if '</script' in lab:
        sys.exit('[biz/fast] lab.js 不可含 </script')
    head = MARK + 'window.__labOnly=[1,3,4,10,12,22];window.__labGKey="nqt_key";' + lab + '</script>'
    if MARK in s:
        a = s.index(MARK); b = s.index('</script>', a) + len('</script>')
        s = s[:a] + head + s[b:]
    else:
        if s.count('<title>Note Things</title>') != 1:
            sys.exit('[biz/fast] 找不到 <title>')
        s = s.replace('<title>Note Things</title>', '<title>Note Things</title>' + head)
    for p in patches():
        old, new, label = p[:3]
        if new in s or (len(p) > 3 and p[3] in s):
            continue
        c = s.count(old)
        if c != 1:
            sys.exit(f'[biz/fast] 錨點（{label}）出現 {c} 次，預期 1 次')
        s = s.replace(old, new)
        print('[biz/fast] 套用', label)
    F.write_text(s, encoding='utf-8')
    print('[biz/fast] 完成', len(s), '字元')


if __name__ == '__main__':
    main()
