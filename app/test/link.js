// 備份與同步：平板資料夾、雲端硬碟按了有沒有連上、失敗有沒有說、舊備份會不會被小很多的蓋掉（12/27）。外殼是假的：old＝要自己選資料夾，new＝有 NTFolder.auto()。node app/test/link.js old|new
const {open,sleep}=require('./h.js');const NEW=process.argv[2]==='new';const D=(process.env.SHOT||'/tmp/')+'link-'+(NEW?'new':'old');
(async()=>{const a=await open({wait:5500,ls:{__new:NEW?'1':''},init:()=>{if(window!==top)return;const L=top.__calls=[];const st={name:'',mode:'cancel',files:{}};top.__st=st;
 const F={ok:()=>true,name:()=>st.name,clear(){st.name=''},list:()=>JSON.stringify(Object.keys(st.files).map(n=>({id:n,name:n,path:n,size:atob(st.files[n]).length,t:1,mime:''}))),read:n=>st.files[n]||'',write(n,m,b){L.push('write '+n+' '+b.length);if(st.nowrite)return false;st.files[n]=b;return true},pick(){L.push('pick');setTimeout(()=>{if(st.mode==='never')return;if(st.mode==='ok'){st.name='學校';top.__ntFolderResult(true,'學校')}else top.__ntFolderResult(false,'沒有選資料夾')},st.fast?50:1100)}};
 if(localStorage.__new)F.auto=()=>{L.push('auto');return st.name='Note Things'};
 window.NTFolder=F;window.NTAuth={ok:()=>true,google(){},drive(i){L.push('drive '+i);setTimeout(()=>top.__ntDriveResult(st.drive==='ok',st.drive==='ok'?'tok':st.drive),400)}};}});
await a.pg.evaluate(()=>Object.defineProperty(navigator,'userAgent',{get:()=>'Android'})).catch(()=>{});
const up=[];await a.ctx.route(/googleapis\.com/,r=>{if(/upload/.test(r.request().url()))up.push(r.request().method()+(r.request().postData()||'').length);return r.fulfill({contentType:'application/json',body:'{"files":[],"id":"X"}'})});
const T=a.pg.mainFrame(),N=a.N();await N.evaluate(()=>Object.defineProperty(navigator,'userAgent',{get:()=>'Android'}));
await T.click('#bFolder');await sleep(1200);await N.evaluate(()=>__ntFilesApi.go('sync'));await sleep(900);
const S=()=>N.evaluate(()=>[...document.querySelectorAll('.mgCup')].map(c=>c.className+'|'+c.innerText.replace(/\n+/g,'/')).join('  ')+' ## '+document.querySelector('.mgSt').innerText);
const tap=async k=>{const b=await (await N.$(`.mgCup[data-s=${k}]`)).boundingBox();await a.pg.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)};
const step=async(t,k,o)=>{await T.evaluate(o=>Object.assign(__st,o),o||{});await tap(k);await sleep(2800);console.log(t,'→',await S(),JSON.stringify(await T.evaluate(()=>__calls.splice(0))),up.splice(0).length);await a.sh(D+'-'+t+'.png')};
console.log(await S());await a.sh(D+'-0.png');
if(!NEW){await step('打不開','dev',{mode:'cancel',fast:1});await step('取消','dev',{mode:'cancel',fast:0});await step('沒回話','dev',{mode:'never'});await sleep(500);await step('再按','dev',{mode:'ok'});}else await step('一按','dev');
await step('雲端沒同意','cloud',{drive:'沒有授權雲端硬碟'});await step('雲端沒登記','cloud',{drive:'雲端硬碟授權失敗（10）'});await step('雲端好','cloud',{drive:'ok'});
const now=async(t,o)=>{await T.evaluate(o=>Object.assign(__st,o),o||{});await N.evaluate(()=>document.querySelector('[data-s=now]').click());await sleep(2500);console.log(t,'→',await S(),JSON.stringify(await T.evaluate(()=>__calls.splice(0))));await a.sh(D+'-'+t+'.png')};
await now('寫不進',{nowrite:1});await step('再試','dev',{nowrite:0});
// 變小保護
await T.evaluate(()=>{const k=Object.keys(__st.files)[0];__st.keep=__st.files[k];__st.files[k]=btoa('x'.repeat(200000))});await now('變小');console.log(await T.evaluate(()=>Object.entries(__st.files).map(([k,v])=>k+' '+v.length)));
// 還原：同一份檔拿去全新的 App
const f=await T.evaluate(()=>__st.keep);require('fs').writeFileSync('/tmp/link-bak.json',Buffer.from(f,'base64'));const j=JSON.parse(require('fs').readFileSync('/tmp/link-bak.json','utf8'));console.log('備份檔',Object.keys(j),j.notebooks.length);
console.log('errs',a.errs);process.exit()})().catch(e=>{console.log(e);process.exit(1)})
