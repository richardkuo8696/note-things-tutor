/* node mixa/shelf/tool/pack.js 輸出資料夾 [每包幾個=40] → 把教案合成大包＋帶 k 的索引，給檔案數有上限的地方（Cloudflare Pages 免費 2 萬個檔）或 R2 用。原檔不動 */
const fs=require('fs'),path=require('path'),crypto=require('crypto'),D=path.resolve(__dirname,'..'),out=process.argv[2],N=+process.argv[3]||40,I=JSON.parse(fs.readFileSync(D+'/index.json','utf8')),S={};
for(const u of I)(S[u.i.split('/')[0]]=S[u.i.split('/')[0]]||[]).push(u);fs.mkdirSync(out+'/p',{recursive:true});let n=0;
for(const s in S)for(let i=0;i<S[s].length;i+=N){const L=S[s].slice(i,i+N),t=JSON.stringify(L.map(u=>JSON.parse(fs.readFileSync(D+'/'+u.i+'.json','utf8')))),k='p/'+s+'-'+i/N+'-'+crypto.createHash('sha1').update(t).digest('hex').slice(0,8)+'.json';fs.writeFileSync(out+'/'+k,t);L.forEach(u=>u.k=k);n++;}
fs.writeFileSync(out+'/index.json',JSON.stringify(I));console.log(I.length+' 個重點合成 '+n+' 包');
