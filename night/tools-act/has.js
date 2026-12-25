const {chromium}=require('playwright');(async()=>{const b=await chromium.launch(),p=await b.newPage();await p.goto('file:///tmp/wt/mixa/engine.html?nosub=1&w=1280&h=800');await p.waitForFunction(()=>window.SB&&SB.R&&SB.R.solid);
const r=await p.evaluate(L=>{const h=L.filter(k=>SB.R[k]),ks=Object.keys(SB.R);return {have:h.join(' '),no:L.filter(k=>!SB.R[k]).join(' ')}},process.argv[2].split(' '));console.log(r);
const g=await p.evaluate(L=>L.map(k=>{const x=SB.guessKind({kind:k});return k+'→'+(x?x.kind:'-')}).join(' '),process.argv[3].split(' '));console.log(g);await b.close()})()
