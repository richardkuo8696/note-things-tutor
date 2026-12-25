/* 手機外觀來回換、重開後還在、切回自動 */
const {open,sleep}=require('./h.js');(async()=>{const a=await open({page:'app-phone.html',w:390,h:844,mob:true,dark:false}),pg=a.pg;await sleep(3000);
const st=()=>pg.evaluate(()=>[__ntPLook.now(),document.body.dataset.theme,document.documentElement.classList.contains('gd'),document.documentElement.classList.contains('gdK'),getComputedStyle(document.body).backgroundColor,document.querySelector('meta[name=theme-color]')?.content].join(' '));console.log('初始',await st(),await pg.evaluate(()=>localStorage.getItem('nq:look')));
for(const k of ['midnight','light','chalk','dark','paper','system','custom','system','midnight']){await pg.evaluate(k=>__ntPLook.set(k),k);await sleep(500);console.log(k,await st())}
await pg.reload();await sleep(3500);console.log('重開',await st());await pg.evaluate(()=>__ntPLook.set('system'));await pg.emulateMedia({colorScheme:'dark'});await sleep(500);console.log('自動轉深',await st());console.log(a.errs);process.exit()})()
