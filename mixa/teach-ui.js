/* MIX A 教法切換（Richard 12/20）：設定裡選「化繁為簡」（預設，先觀察再命名）或「暴力破解」（先給定理、直接拆解、快速解題、連到相似觀念）。
   存 localStorage mixa_teach（simple｜brute）；老師提示詞、分鏡、教學路線每次呼叫時才讀，切換後下一句就生效。 */
(()=>{
  const K='mixa_teach',get=()=>{try{return localStorage.getItem(K)==='brute'?'brute':'simple';}catch(e){return 'simple';}};
  const css=document.createElement('style');
  /* App 的設定頁對 label、input 有自己的大樣式（整行、很高），這裡用 !important 蓋掉 */
  css.textContent='.mxTeachBlk{margin:6px 0 12px;padding:10px 12px;border:1px solid rgba(127,127,127,.35);border-radius:12px}'+
    '.mxTeachBlk b{display:block;font-size:14px;font-weight:700!important;margin-bottom:4px}'+
    '.mxTeachBlk label{display:flex!important;gap:10px;align-items:flex-start;font-size:14px!important;margin:8px 0!important;padding:0!important;cursor:pointer;text-align:left}'+
    '.mxTeachBlk input[type=radio]{width:18px!important;height:18px!important;min-height:0!important;margin:2px 0 0!important;padding:0!important;flex:none;accent-color:currentColor;box-shadow:none!important}'+
    '.mxTeachBlk small{display:block;font-size:12px;opacity:.65;margin-top:2px}';
  const mk=n=>{const d=document.createElement('div');d.className='mxTeachBlk';
    d.innerHTML='<b>教法</b>'+
      '<label><input type="radio" name="'+n+'" value="simple"><span>化繁為簡（預設）<small>先看具體的例子和現象，再帶出名詞和定理</small></span></label>'+
      '<label><input type="radio" name="'+n+'" value="brute"><span>暴力破解<small>先給定理，直接拆解、下結論、快速解題，並連到相似的觀念</small></span></label>';
    d.querySelectorAll('input').forEach(r=>{r.onchange=()=>{if(!r.checked)return;try{localStorage.setItem(K,r.value);}catch(e){}sync();};});
    return d;};
  const sync=()=>document.querySelectorAll('.mxTeachBlk input').forEach(r=>{r.checked=r.value===get();});
  const inject=()=>{if(!document.body)return;if(!css.parentNode)document.head.appendChild(css);
    ['settings','shSet'].forEach(id=>{const host=document.getElementById(id);if(!host||host.querySelector('.mxTeachBlk'))return;
      const d=mk('mxTeach_'+id),after=host.querySelector('#btSetBlk')||host.querySelector(id==='settings'?'h2':'h3');
      after?after.insertAdjacentElement('afterend',d):host.prepend(d);});
    sync();};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',inject);else inject();
  setInterval(inject,1500);
})();
