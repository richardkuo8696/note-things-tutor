const vf=(on,x)=>({kind:'vector_field',F:['-y','x'],path:{pts:[[0,0],[1,0],[1,1],[0,1]],closed:true,names:['下邊','右邊','上邊','左邊'],label:'C',on},...x});
module.exports={
sq:{kind:'vector_field',F:['-y','x'],path:{square:[[0,0],[1,0],[1,1],[0,1]],label:'C（逆時針）'}},
on:vf('右邊'),
circ:{kind:'vector_field',F:['-y','x'],path:{circle:{c:[0,0],r:2},label:'C'}},
par:{kind:'vector_field',F:['1','x'],path:{r:['t','t^2'],t:[0,1],label:'拋物線'},note:'沿著拋物線走'},
tri:{kind:'vector_field',F:['y','0'],path:{pts:[[0,0],[2,0],[2,3]],names:['第一段','第二段'],on:2}},
geo:{kind:'geo',points:{A:[0,0],B:[3,0],C:[3,2],D:[0,2]},segs:[{from:'A',to:'B',label:'下邊'},{from:'B',to:'C',label:'右邊'},{from:'C',to:'D',label:'上邊'},{from:'D',to:'A',label:'左邊'}],on:'右邊'},
txt:{kind:'text',src:['下邊：∫_0^1 0 dx = 0','右邊：∫_0^1 1 dy','上邊：∫_1^0 (−1) dx = 1','左邊：∮_C F·dr','0 + 1 + 1 + 0 = 2']},
txt2:{kind:'text',src:['Σ_(i=1)^n a_i','lim_(x→0) sin x / x','∫_a^b f(x) dx = [F(x)]_a^b','∫_0^2π dθ，∫_{0}^{∞} e^(-x) dx','x_1^2 + v_0']},
tab:{kind:'table',head:['邊','算式'],rows:[['下','∫_0^1 0 dx'],['右','∮_C F·dr'],['和','Σ_{i=1}^{10} a_i']]},
steps:{kind:'steps',items:['∫_0^1 x dx','Σ_(i=1)^n i','lim_(x→0) f(x)']}};
