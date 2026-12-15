#!/usr/bin/env python3
"""平板商業版（biz）加快出圖：從實驗沙盒挑 5 項接進 biz/v5-learn.html（原地修改，重跑不會重複插）。
  12 佔位卡：老師叫畫圖的瞬間先出標題卡
  3  模板：函數圖、真值表、二進位直接在本機畫（不用等 AI）
  1  主角先出場：第一步只畫主角，細節後面才出來
  10 邊收邊畫：演員收到兩個就先上畫板
  4  有防呆的圖庫：同一張圖再要一次直接拿出來（數字、串並聯、正負等不同就不算同一張）
程式在 sandbox/lab.js（window.__labOnly 只開這 5 項、不顯示實驗室面板）。
關掉：localStorage lab_all=0。用法（repo 根目錄）：python3 biz/fast.py"""
import pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
F = ROOT / 'biz' / 'v5-learn.html'
LAB = ROOT / 'sandbox' / 'lab.js'
MARK = '<script id="fastdraw">'


def sub(s, old, new, label):
    c = s.count(old)
    if c != 1:
        sys.exit(f'[biz/fast] 錨點（{label}）出現 {c} 次，預期 1 次')
    return s.replace(old, new)


def main():
    s = F.read_text(encoding='utf-8')
    lab = LAB.read_text(encoding='utf-8')
    if '</script' in lab:
        sys.exit('[biz/fast] lab.js 不可含 </script')
    head = MARK + 'window.__labOnly=[1,3,4,10,12];window.__labGKey="nqt_key";' + lab + '</script>'
    if MARK in s:  # 已經插過：只換掉 lab.js 本體
        a = s.index(MARK); b = s.index('</script>', a) + len('</script>')
        s = s[:a] + head + s[b:]
        F.write_text(s, encoding='utf-8'); print('[biz/fast] 更新 lab.js'); return
    s = sub(s, '<title>Note Things</title>', '<title>Note Things</title>' + head, '插入')
    s = sub(s, "draw15({req,edit:a.edit===true||a.edit==='true'});",
            "(window.LAB&&LAB.enabled?(LAB.showT(),LAB.show):draw15)({req,edit:a.edit===true||a.edit==='true'});", 'show 分流')
    s = sub(s, "V15.drawDoneT=Date.now();", "V15.drawDoneT=Date.now();try{window.LAB&&LAB.done(job,spec,first,t0);}catch(e){}", '畫完存圖庫')
    old = ("const spec=partial(text);if(!spec||!Array.isArray(spec.actors)||!spec.actors.length||!Array.isArray(spec.steps))return;\n"
           "    let full=false;try{JSON.parse(text.slice(text.indexOf('{')));full=true;}catch(e){}if(!full)spec.steps=spec.steps.slice(0,-1);\n"
           "    if(!spec.steps.length||spec.steps.length<=st.n)return;if(check(spec))return;\n"
           "    if(mount(st,spec)){st.n=spec.steps.length;")
    new = ("const spec=partial(text);if(!spec||!Array.isArray(spec.actors)||!spec.actors.length)return;let syn=false;\n"
           "    if(!Array.isArray(spec.steps)){if(!(window.LAB&&LAB.on(10)))return;const A=spec.actors.slice(0,-1).filter(a=>a&&a.type&&a.type!=='title');if(A.length<2||A.length<=(st.na||0))return;spec.actors=spec.actors.slice(0,-1);spec.steps=[{do:[]}];syn=true;}\n"
           "    let full=false;try{JSON.parse(text.slice(text.indexOf('{')));full=true;}catch(e){}if(!full&&!syn)spec.steps=spec.steps.slice(0,-1);\n"
           "    if(!spec.steps.length||(!syn&&spec.steps.length<=(st.syn?0:st.n)))return;if(check(spec))return;\n"
           "    if(mount(st,spec)){st.n=spec.steps.length;st.syn=syn;if(syn)st.na=spec.actors.length;")
    s = sub(s, old, new, '邊收邊畫')
    s = sub(s, "V15.draw=draw15;", "V15.draw=draw15;window.__labX={claude:o=>Claude.call(o),lastKin:()=>lastKin(),ws:()=>ws,check:(a,b,c)=>check(a,b,c)};", '入口')
    F.write_text(s, encoding='utf-8')
    print('[biz/fast] 完成', len(s), '字元')


if __name__ == '__main__':
    main()
