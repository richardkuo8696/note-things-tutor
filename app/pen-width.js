/* 筆、螢光筆、橡皮擦的粗細滑桿（12/28 Richard：常用的細度全擠在最左邊，很難調，中間反而用不到）。
   根因：滑桿是等距的。鋼筆 0.5～24，平常用的 1～5 只佔左邊兩成，手指動 1.6px 就差 0.1。
   做法：每種筆有五個常用粗細，放在滑桿的一、三、五、七、九成，預設值在正中間；兩格之間照比例變粗。
   五個點畫在滑桿正下方、對齊各自的位置，點一下直接跳過去。只改滑桿怎麼對應，存的值、範圍、舊筆畫都不變。
   元件本身在 notes/index.html 的 dd，由 app/build.py 接上（「app 粗細滑桿」）。測試 app/test/penwidth.js */
(() => {
  const AT = [0, .1, .3, .5, .7, .9, 1], T = {   /* 最細、五個常用、最粗；頭尾要和 dd 的 min、max 一樣 */
    fountain: [.5, 1, 1.8, 2.6, 4.5, 9, 24], ballpoint: [.5, .8, 1.4, 2, 3.2, 6, 16], pencil: [.5, 1, 1.6, 2.4, 4.5, 9, 24],
    marker: [.5, 2, 4, 7, 12, 22, 40], brush: [.5, 3, 5.5, 9, 16, 28, 48], highlighter: [6, 8, 12, 18, 25, 36, 48], eraser: [4, 6, 9, 14, 24, 40, 60] };
  window.__ntW = k => { const v = T[k]; if (!v) return null; const st = k === 'eraser' ? 1 : .1, lo = v[0], hi = v[6], fix = x => Math.min(hi, Math.max(lo, +(Math.round(x / st) * st).toFixed(1)));
    return { st, picks: v.slice(1, 6).map((w, i) => ({ w, at: AT[i + 1] })), fix,
      pos: x => { x = Math.min(hi, Math.max(lo, +x || lo)); let i = 0; while (i < 5 && x > v[i + 1]) i++; return AT[i] + (AT[i + 1] - AT[i]) * Math.log(x / v[i]) / Math.log(v[i + 1] / v[i]); },
      val: p => { p = Math.min(1, Math.max(0, p)); let i = 0; while (i < 5 && p > AT[i + 1]) i++; return fix(v[i] * Math.pow(v[i + 1] / v[i], (p - AT[i]) / (AT[i + 1] - AT[i]))); } }; };
  const s = document.createElement('style'); s.id = 'ntPenW'; s.textContent = `
  .ntW{width:100%}
  .ntWd{position:relative;height:34px;margin:-8px 10px 6px}   /* 10＝滑桿圓鈕的一半，點和圓鈕才會對齊 */
  .ntWd button{all:unset;box-sizing:border-box;position:absolute;top:0;width:20%;height:34px;translate:-50% 0;display:grid;place-items:center;cursor:pointer;color:inherit;-webkit-tap-highlight-color:transparent}
  .ntWd i{display:block;width:var(--d);height:var(--d);border-radius:50%;background:currentColor;opacity:.34;transition:opacity .2s,background-color .2s}
  .ntWd button[aria-pressed=true] i{opacity:1;background:var(--gdLn,var(--acc));outline:1.5px solid var(--gdLn,var(--acc));outline-offset:3px}
  .ntWd button:focus-visible{outline:2px solid var(--gdLn,var(--acc));outline-offset:-2px;border-radius:12px}
  .ntW input[type=range]{height:36px!important}.ntW>label{padding-bottom:0!important;margin-bottom:0!important}
  [data-nq-pen] [data-nq-k="筆觸"]>header{display:none!important}   /* 「筆觸」下面第一行就是「粗細」，標題多餘，空間讓給五個點 */`;
  document.head.appendChild(s);
})();
