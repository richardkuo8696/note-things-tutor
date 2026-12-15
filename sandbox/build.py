#!/usr/bin/env python3
"""實驗沙盒：從正式版 index.html 產生 sandbox/index.html，插入 sandbox/lab.js 與幾個掛勾。
正式版、商業版都不動。用法（repo 根目錄）：python3 sandbox/build.py
網址：/note-things-tutor/sandbox/   （lab_all=0 等於原版，可以拿來對照）"""
import pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'index.html'
OUT = ROOT / 'sandbox' / 'index.html'
LAB = ROOT / 'sandbox' / 'lab.js'


def sub(s, old, new, label, n=1):
    c = s.count(old)
    if c != n:
        sys.exit(f'[sandbox] 錨點（{label}）出現 {c} 次，預期 {n} 次')
    return s.replace(old, new)


def main():
    s = SRC.read_text(encoding='utf-8')
    lab = LAB.read_text(encoding='utf-8')
    if '</script' in lab:
        sys.exit('[sandbox] lab.js 不可含 </script')
    # 相對路徑資源（kinema、packs、vendor…）在 sandbox/ 底下要往上一層找：<base href="../">
    s = sub(s, '<title>Note Things</title>', '<base href="../"><title>Note Things 實驗沙盒</title><script id="lab">' + lab + '</script>', '插入 lab.js')
    # 老師叫 show：先走沙盒的流程（圖庫、預畫、模板、佔位卡），再交給原本的 draw15
    s = sub(s, "draw15({req,edit:a.edit===true||a.edit==='true'});",
            "(window.LAB&&LAB.enabled?(LAB.showT(),LAB.show):draw15)({req,edit:a.edit===true||a.edit==='true'});", 'show 分流')
    s = sub(s, "capMr+=sc.outputTranscription.text;capM=conv(capMr);",
            "try{window.LAB&&LAB.said(sc.outputTranscription.text);}catch(e){}capMr+=sc.outputTranscription.text;capM=conv(capMr);", '老師的話')
    s = sub(s, "RG.prompted=true;capU+=sc.inputTranscription.text;",
            "RG.prompted=true;try{window.LAB&&LAB.heard(sc.inputTranscription.text);}catch(e){}capU+=sc.inputTranscription.text;", '學生的話')
    s = sub(s, "if(sc.turnComplete||sc.interrupted){if(RG.hold)",
            "if(sc.turnComplete||sc.interrupted){try{window.LAB&&LAB.turn(capM,capU,sc);}catch(e){}if(RG.hold)", '回合結束')
    s = sub(s, "if(m.usageMetadata){try{Usage.add(m.usageMetadata);}catch(e){}}",
            "if(m.usageMetadata){try{Usage.add(m.usageMetadata);}catch(e){}try{window.LAB&&LAB.usage(m.usageMetadata);}catch(e){}}", '語音用量', n=s.count("if(m.usageMetadata){try{Usage.add(m.usageMetadata);}catch(e){}}"))
    s = sub(s, "my.gm=gmUsed;V15.setup=setup;", "try{window.LAB&&LAB.setup(setup);}catch(e){}my.gm=gmUsed;V15.setup=setup;", '連線設定')
    s = sub(s, "const call=messages=>Claude.call({", "const call=messages=>LAB.race(Claude,{", '雙抽')
    s = sub(s, "function mount(st,spec){const s=JSON.parse(JSON.stringify(spec));",
            "function mount(st,spec){const s=JSON.parse(JSON.stringify(spec));try{window.LAB&&LAB.post(s);}catch(e){}", '後處理')
    s = sub(s, "V15.drawDoneT=Date.now();", "V15.drawDoneT=Date.now();try{window.LAB&&LAB.done(job,spec,first,t0);}catch(e){}", '畫完')
    s = sub(s, "}catch(e){console.warn('[v15] draw',e);", "}catch(e){console.warn('[v15] draw',e);if(window.LAB&&LAB.fail(job,e))return;", '畫失敗')
    s = sub(s, "if(err){console.warn('[v15] retry',err);",
            "if(err&&window.LAB){const __f=LAB.localFix(spec,err,check);if(__f){spec=__f;text='';err='';}}if(err){console.warn('[v15] retry',err);", '本機修碰撞')
    # 10：場景還沒寫到 steps，演員已經有 2 個就先上畫板
    old = ("const spec=partial(text);if(!spec||!Array.isArray(spec.actors)||!spec.actors.length||!Array.isArray(spec.steps))return;\n"
           "    let full=false;try{JSON.parse(text.slice(text.indexOf('{')));full=true;}catch(e){}if(!full)spec.steps=spec.steps.slice(0,-1);\n"
           "    if(!spec.steps.length||spec.steps.length<=st.n)return;if(check(spec))return;\n"
           "    if(mount(st,spec)){st.n=spec.steps.length;")
    new = ("const spec=partial(text);if(!spec||!Array.isArray(spec.actors)||!spec.actors.length)return;let syn=false;\n"
           "    if(!Array.isArray(spec.steps)){if(!(window.LAB&&LAB.on(10)))return;const A=spec.actors.slice(0,-1).filter(a=>a&&a.type&&a.type!=='title');if(A.length<2||A.length<=(st.na||0))return;spec.actors=spec.actors.slice(0,-1);spec.steps=[{do:[]}];syn=true;}\n"
           "    let full=false;try{JSON.parse(text.slice(text.indexOf('{')));full=true;}catch(e){}if(!full&&!syn)spec.steps=spec.steps.slice(0,-1);\n"
           "    if(!spec.steps.length||(!syn&&spec.steps.length<=(st.syn?0:st.n)))return;if(check(spec))return;\n"
           "    if(mount(st,spec)){st.n=spec.steps.length;st.syn=syn;if(syn)st.na=spec.actors.length;")
    s = sub(s, old, new, '逐演員串流')
    s = sub(s, "V15.draw=draw15;", "V15.draw=draw15;window.__labX={claude:o=>Claude.call(o),lastKin:()=>lastKin(),ws:()=>ws,check:(a,b,c)=>check(a,b,c)};", '給沙盒用的入口')
    s = sub(s, "ws.onclose=ev=>{if(ws!==my)return;live=false;", "ws.onclose=ev=>{if(ws!==my)return;try{if(ev.code===1000&&window.LAB)LAB.closed();}catch(e){}live=false;", '下課整理', n=2)
    OUT.write_text(s, encoding='utf-8')
    print('[sandbox] 產生', OUT.relative_to(ROOT), len(s), '字元')


if __name__ == '__main__':
    main()
