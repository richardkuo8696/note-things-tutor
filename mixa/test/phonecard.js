/* 手機直拿的小卡（12/26）：二十種橫向或寬的元件，旁邊再放長條圖、步驟、實驗圖、名詞卡，量每張卡最小的字
   手機整個畫面會再縮成六成四：這裡的 14＝手機上 9px、20＝手機上 13px
   node mixa/test/phonecard.js [engine.html] ；V=1 逐格列出 */
const { chromium } = require('playwright'), path = require('path'), eng = path.resolve(process.argv[2] || path.join(__dirname, '../engine.html'));
const bars={kind:'bars',title:'西瓜產量（公噸）',items:[{label:'雲林',value:420},{label:'花蓮',value:260},{label:'台南',value:180}]},
 st={kind:'steps',items:['颱風','產量減少','供給左移','價錢上升']}, cir={kind:'projectile',v:20,angle:45}, card={kind:'card',title:'均衡點',text:'數量 4 顆、價錢 6 元'};
const W={ timeline:{kind:'timeline',title:'價錢怎麼變',items:[{t:'六月',label:'豐收，6 元'},{t:'七月',label:'颱風'},{t:'八月',label:'歉收，9 元'}]},
 timeline6:{kind:'timeline',items:[{t:'1914',label:'一戰爆發'},{t:'1919',label:'凡爾賽條約'},{t:'1929',label:'經濟大恐慌'},{t:'1933',label:'希特勒上台'},{t:'1939',label:'二戰爆發'},{t:'1945',label:'戰爭結束'}]},
 numline:{kind:'numline',min:-5,max:5,points:[{x:-3,label:'A'},{x:2,label:'B'}]}, number_line:{kind:'number_line',from:0,to:10,points:[{x:3,label:'起點'},{x:8,label:'終點'}]},
 steps5:{kind:'steps',items:['觀察現象','提出假設','設計實驗','分析數據','得到結論']}, flow:{kind:'flow',items:['原料','預熱','反應爐','冷凝','產品']}, process:{kind:'process',steps:['點火','升空','分離','入軌']},
 compare3:{kind:'compare',cols:[{title:'固體',items:['形狀固定','體積固定']},{title:'液體',items:['形狀不定','體積固定']},{title:'氣體',items:['形狀不定','體積不定']}]},
 compare4:{kind:'compare',cols:[{title:'春',items:['播種']},{title:'夏',items:['生長']},{title:'秋',items:['收成']},{title:'冬',items:['休耕']}]},
 table4:{kind:'table',head:['元素','符號','原子序','質量'],rows:[['碳','C','6','12.0'],['氮','N','7','14.0'],['氧','O','8','16.0']]},
 graphLR:{kind:'graph',src:'graph LR\nA[輸入]-->B[處理]-->C[輸出]-->D[回饋]'}, cycle:{kind:'cycle',items:['蒸發','凝結','降水','逕流']},
 cells:{kind:'cells',items:[2,5,8,12,16,23,38]}, stats:{kind:'stats',items:[{label:'人口',value:'2300 萬'},{label:'面積',value:'3.6 萬 km²'},{label:'密度',value:'640'}]},
 checklist:{kind:'checklist',items:['帶水','帶傘','帶地圖']}, bars7:{kind:'bars',items:['一','二','三','四','五','六','日'].map((l,i)=>({label:'週'+l,value:20+i*7%30}))}, spectrum:{kind:'spectrum'}, gantt:{kind:'gantt',items:[{label:'設計',start:0,end:3},{label:'開發',start:2,end:7},{label:'測試',start:6,end:9}]}, sentence:{kind:'sentence',words:[{t:'The cat',role:'S'},{t:'chased',role:'V'},{t:'the mouse',role:'O'}]},derive:{kind:'derive',steps:['v = v_0 + at','v^2 = v_0^2 + 2as','s = \\frac{v^2 - v_0^2}{2a}']} };
const L = Object.entries(W).map(([n, p]) => ({ title: n, frames: [{ say: '先看這個圖', show: { a: p } }, { say: '旁邊放長條圖比較看看', show: { b: bars } }, { say: '再把步驟列出來', show: { c: st } }, { say: '換一個角度看', hide: ['b'], show: { d: cir } }, { say: '重點整理', hide: ['c'], show: { e: card } }] }));
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 613, height: 1000 } }); await p.goto(`file://${eng}?nosub=1&w=613&h=1000`); await p.waitForFunction(() => window.SB && SB.R && SB.R.solid); let bad = 0, n = 0;
  for (const l of L) { const r = await p.evaluate(async l => { await SB.load(l); return SB.frames.map((F, fi) => F.vis.map(id => { let r; for (let k = fi; k >= 0 && !r; k--) r = SB.frames[k].rendered[id]; const y = F.lay[id]; return [id, +(y.s * r.minF).toFixed(1), y.cell.w | 0]; })); }, l);
    if (process.env.V) console.log(l.title.padEnd(12), r.map(f => f.map(q => q[0] + q[1]).join(' ')).join(' | '));
    r.forEach((f, i) => f.forEach(([id, s]) => { n++; const min = id === 'd' ? 12.5 /* 拋體圖上的小標註 */ : /^(timeline|compare|steps|flow|process)/.test(l.title) && id === 'a' && f.length > 2 ? 17 : 13.5; if (s < min) { bad++; console.log(`${l.title} 第 ${i + 1} 格 ${id} 的字只有 ${s}`); } })); }
  await b.close(); console.log(bad ? `${bad} 張太小` : `全部看得清楚（${n} 張）`); process.exit(bad ? 1 : 0); })();
