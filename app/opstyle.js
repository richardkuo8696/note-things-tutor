/* 操作風格的名稱和小動畫（12/27 Richard：正式版畫面不出現任何別家 App 名稱，但要看得懂是哪一種）
   設定（gest.js）和匯入（move.js）共用，畫面上的字只在這裡改。鍵是內部代號（nt_gest、nt_from），不可以顯示出來。
   n＝名稱，g＝最好認的動作，look＝那種 App 長什麼樣子，art＝自己畫的手勢小動畫。說明在 app/gest.md */
(() => {
  if (window.__ntStyle) return;
  const f = (x, y, c) => '<circle class="osF ' + c + '" cx="' + x + '" cy="' + y + '" r="5.500"/>', INK = 'M13 21c5-9 9-9 11-1s6 8 10-1 8-8 11 0 7 6 13-3';
  const PEN = (c, b) => '<g class="' + c + '"><path class="osW" d="m24 22 3-7.500 11-11 5 5-11 11z"/><path d="m24 22 3-7.500 11-11 5 5-11 11zM27 14.500l5 5"/>' + (b ? '<path class="osB" d="m33.500 13.500 3.500-3.500"/>' : '') + '</g>';
  const art = (k, s) => '<svg class="osA os-' + k + '" aria-hidden="true" viewBox="0 0 72 48" width="72" height="48" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"><rect class="osP" x="1.500" y="1.500" width="69" height="45" rx="9"/><path class="osI" pathLength="1" d="' + INK + '"/>' + s + '</svg>';
  const S = {
    own: { n: 'Note Things', g: '筆尖按住不動，擦掉', look: '原本的操作', art: art('own', '<circle class="osR" cx="24" cy="21" r="8"/>' + PEN('osN')) },
    goodnotes: { n: '雙點', g: '兩指點兩下，復原', look: '上方一排工具，有分頁標籤', art: art('two', f(29, 36, 'osT2') + f(44, 34, 'osT2')) },
    samsung: { n: '側鍵', g: '按住筆的側鍵，擦掉', look: '平板內建的筆記（安卓）', art: art('side', PEN('osM', 1)) },
    notability: { n: '單點', g: '兩指點一下，復原', look: '一條長長往下捲的紙', art: art('one', f(29, 36, 'osT1') + f(44, 34, 'osT1')) },
    apple: { n: '三指滑', g: '三指往左滑，復原', look: '平板內建的筆記（iPad）', art: art('swipe', '<g class="osS">' + f(34, 37, '') + f(47, 34, '') + f(60, 37, '') + '</g>') },
    onenote: { n: '塗抹', g: '筆來回塗，擦掉', look: '左邊一排分頁，紙沒有邊界', art: art('rub', '<path class="osZ" pathLength="1" d="m13 27 7-15 4 17 7-18 5 18 6-18 5 17 6-16 4 13"/>') }
  };
  /* 只播三次就停在原本的樣子，不會一直耗電；不用 opacity（筆記頁的省效能程式會改寫它） */
  const css = document.createElement('style'); css.id = 'ntOpCss';
  css.textContent = `.osA{display:block;flex:none;overflow:hidden}.osP{stroke-opacity:.28}.osI{stroke-width:2.4}.osF{fill:currentColor;fill-opacity:.32;stroke:none}.osW{fill:var(--osBg,#fff);stroke:none}.osB{stroke-width:4.500}.osZ{stroke-opacity:.5;stroke-width:3.400}.osR{stroke-opacity:.4}
  .osA :is(.osF,.osR){transform-box:fill-box;transform-origin:center}.osI,.osZ{stroke-dasharray:1 2}
  @media(prefers-reduced-motion:no-preference){.osA *{animation:0s cubic-bezier(.3,.7,.3,1) .5s 3}
  .osA .osI{animation-name:osGone;animation-duration:3s}.osA .osT1{animation-name:osTap1;animation-duration:3s}.osA .osT2{animation-name:osTap2;animation-duration:3s}.osA .osS{animation-name:osSwipe;animation-duration:3s}.osA .osM{animation-name:osRun;animation-duration:3s}.osA .osR{animation-name:osRing;animation-duration:3s}.osA .osZ{animation-name:osRub;animation-duration:3s;animation-timing-function:linear}}
  @keyframes osGone{0%,42%{stroke-dashoffset:0}58%,84%{stroke-dashoffset:-1.050}85%{stroke-dashoffset:1.050}100%{stroke-dashoffset:0}}
  @keyframes osTap1{0%,20%{transform:scale(1.500)}30%,36%{transform:scale(.82)}46%,100%{transform:scale(1)}}
  @keyframes osTap2{0%,12%{transform:scale(1.500)}19%{transform:scale(.82)}27%{transform:scale(1.500)}35%{transform:scale(.82)}46%,100%{transform:scale(1)}}
  @keyframes osSwipe{0%,18%{transform:none}46%,70%{transform:translateX(-24px)}90%,100%{transform:none}}
  @keyframes osRun{0%{transform:translate(-11px,0)}42%{transform:translate(-11px,0)}58%,80%{transform:translate(23px,0)}100%{transform:none}}
  @keyframes osRing{0%{transform:scale(.2)}40%,80%{transform:scale(1.250)}100%{transform:scale(1)}}
  @keyframes osRub{0%{stroke-dashoffset:1.050}40%{stroke-dashoffset:0}58%,99%{stroke-dashoffset:-1.050}100%{stroke-dashoffset:0}}`;
  (document.head || document.documentElement).append(css);
  window.__ntStyle = k => S[k] || S.own; window.__ntStyle.keys = Object.keys(S);
})();
