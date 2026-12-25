module.exports={shot:{kind:'numline',from:1,to:2,marks:[{x:1,label:'1'},{x:1.4,label:'1.4'},{x:1.41,label:'1.41'},{x:1.414,label:'1.414'},{x:'√2',label:'√2'}],arrows:[{from:1,to:1.4,label:'14/10'},{from:1.4,to:1.41,label:'141/100'},{from:1.41,to:1.414,label:'1414/1000'}]},
pi:{kind:'numline',from:3,to:4,marks:[{x:3.14,label:'3.14'},{x:3.142857,label:'22/7'},{x:'π',label:'π'}]},
nine:{kind:'numline',from:0,to:2,marks:[{x:.9,label:'0.9'},{x:.99,label:'0.99'},{x:.999,label:'0.999'},{x:1,label:'1'}]},
year:{kind:'numline',from:1800,to:2000,marks:[{x:1911,label:'辛亥革命'},{x:1912,label:'民國成立'},{x:1945,label:'終戰'}]},
hop:{kind:'numline',from:0,to:1,marks:[1,.5,.333333,.25,.2]},plain:{kind:'numline',from:-5,to:5,marks:[{x:-2,label:'−2'},{x:3,label:'3'}],arrows:[{from:-2,to:3,label:'+5'}]},
rad:{kind:'text',title:'√(x²+1) 和 √2',src:['√(x²+1) 和 √2、√12.5','斜邊 $\\sqrt{a^2+b^2}$，1/√2，√2a']},tb:{kind:'table',head:['數','√n'],rows:[['2','√2'],['12','2√3'],['式','√(x²+1)/2'],['分數','√(1/2)']]},
geo:{kind:'geo',points:{A:[0,0],B:[1,0],C:[1,1]},polys:[{pts:['A','B','C']}],segs:[{from:'A',to:'C',label:'√2'},{from:'A',to:'B',label:'√(x^2+1)'},{from:'B',to:'C',label:'x_1√3'}]},fl:{kind:'flow',nodes:[{id:'a',label:'√(2gh)'},{id:'b',label:'v = √2gh'}],edges:[['a','b']]},
card:{kind:'define',term:'√2',def:'平方等於 2 的正數，√(1+√2) 也是'},shm:{kind:'shm',m:1,k:4}}
