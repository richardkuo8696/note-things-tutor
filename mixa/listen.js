/* 念法試聽清單（12/25 Richard：希臘字母、英文字一定要念對）。開 listen.html；按一個念一個，「不對」的可以聽別種念法，最後複製給我們改。
   念的內容走跟上課一樣的念稿規則（bridge __sayTry）。標記存 localStorage mixa_listen。 */
(function () {
  if (!/#listen/.test(location.hash)) return;
  const NEW = ['γ', '5 μF', '10 kΩ', '2.2 kΩ', '4.7 MΩ', '3 mA', '100 mV', '20 pF', '10 mH', '2 kHz', '2 MHz', '5 kW', '101 kPa', '6 kJ/mol', 'Z = X + Y', 'x + y = z', 'F = ma', 'V = I × R', 'a² + b² = c²', 'y = 2x + 3'];
  const G = [
    ['這次改的', NEW],
    ['希臘字母', ['α', 'β', 'δ', 'ε', 'ζ', 'η', 'θ', 'ι', 'κ', 'λ', 'μ', 'ν', 'ξ', 'ο', 'π', 'ρ', 'σ', 'τ', 'υ', 'φ', 'χ', 'ψ', 'ω']],
    ['句子裡的希臘字母', ['對所有 ε > 0，都找得到 δ > 0', '角速度 ω = 2πf', '電阻率 ρ 和電導率 σ', '磁通量 Φ 的變化', '波長 λ 是 500 nm', 'Σ 是把每一項加起來', 'ΔV 是電壓差', '時間常數 τ = RC']],
    ['英文字母', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')],
    ['變數和下標', ['aₙ 靠近 L', 'V_CE 和 V_BE', 'h_FE', 'I_B 和 I_C', 'V_th', 'V_out 除以 V_in', 'f(x) = ax + b']],
    ['函數和微積分', ['sin θ', 'cos θ', 'tan θ', 'ln x', 'log 100', 'e^x', '$\\frac{dy}{dx}$', '$\\frac{\\partial f}{\\partial x}$', '$\\int_0^1 x^2 dx$', '$\\lim_{x \\to 0} \\frac{\\sin x}{x}$', '√2', 'x³']],
    ['縮寫', ['BJT', 'MOSFET', 'CMOS', 'NMOS', 'PMOS', 'RC', 'RLC', 'PID', 'ADC', 'DC', 'AC', 'LED', 'CPU', 'RAM', 'ALU', 'TCP/IP', 'AND', 'OR', 'NAND', 'XOR', 'DNA', 'pH 值', 'PN 接面']],
    ['單位', ['9.8 m/s²', '20 dB', '50 Hz', '25 °C', '0.5 T', '5 km', '3 kg', '10 ms', '500 nm']],
    ['英文名詞', ['Epsilon', 'Fourier', 'Laplace', 'Taylor', 'Thevenin', 'Norton', 'Kirchhoff', 'Bode', 'Nyquist', 'Python', 'matrix', 'vector', 'derivative', 'integral', 'capacitor', 'transistor']]];
  /* 不對時可以比較的其他寫法（直接送給念稿） */
  const ALT = { 'ε': ['epsilon', 'Epsilon.', 'ep-si-lon'], 'π': ['pie', 'pi', '派'], 'χ': ['kai', 'chi', 'ky'], 'μ': ['mew', 'mu', 'myoo'], 'ν': ['new', 'nu', 'nyoo'], 'ξ': ['ksai', 'xi', 'zai'], 'υ': ['upsilon', 'up-si-lon'], 'ψ': ['psi', 'sai', 'psai'], 'φ': ['phi', 'fai', 'fie'], 'η': ['eta', 'ayta'], 'ζ': ['zeta', 'zayta'], 'θ': ['theta', 'thayta'], 'τ': ['tau', 'tao'], 'ι': ['iota', 'eye-oh-ta'], 'ο': ['omicron'], 'γ': ['Gamma', 'gam-ma', 'gama', 'gammah', '伽瑪', '嘎瑪', '嘎馬'], 'σ': ['sigma'], 'ω': ['omega'] };
  let M = {}; try { M = JSON.parse(localStorage.getItem('mixa_listen') || '{}') || {}; } catch (e) {}
  /* 改過念法的，舊的「不對」先清掉，重新聽一次；γ 還沒定，直接把幾種念法列出來 */
  try { if (localStorage.getItem('mixa_listen_v') !== '2') { NEW.forEach(k => { delete M[k]; }); M['γ'] = {}; localStorage.setItem('mixa_listen', JSON.stringify(M)); localStorage.setItem('mixa_listen_v', '2'); } } catch (e) {}
  const save = () => { try { localStorage.setItem('mixa_listen', JSON.stringify(M)); } catch (e) {} }, show = t => { const m = t.match(/^\$(.*)\$$/); if (m && window.katex) try { return window.katex.renderToString(m[1], { throwOnError: false }); } catch (e) {} return t.replace(/[&<]/g, c => c === '&' ? '&amp;' : '&lt;').replace(/_([A-Za-z]+)/g, '<sub>$1</sub>'); };
  const css = `#mxL{position:fixed;inset:0;z-index:2147483000;overflow:auto;background:#fff;color:#111;font:16px/1.5 system-ui,"Noto Sans TC",sans-serif;-webkit-overflow-scrolling:touch}
#mxL .w{max-width:760px;margin:0 auto;padding:20px 16px 110px}#mxL h1{font-size:22px;margin:6px 0 4px}#mxL h2{font-size:15px;margin:26px 0 8px;color:#6b5a26}
#mxL .g{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;align-items:start}#mxL .g.s{grid-template-columns:1fr}
#mxL .i{border:1px solid #e2ddcd;border-radius:12px;display:flex;flex-wrap:wrap;align-items:stretch;overflow:hidden}#mxL .i.on{border-color:#a8862a;box-shadow:0 0 0 1px #a8862a}#mxL .i.no{background:#fbf6e6}
#mxL button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;min-height:48px;padding:6px 12px}#mxL .p{flex:1;text-align:left;font-size:18px;overflow-wrap:anywhere}#mxL .p sub{font-size:.7em}
#mxL .x{font-size:14px;color:#777;border-left:1px solid #eee8d8}#mxL .no .x{color:#8a5a00;font-weight:600}#mxL .a{flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px;padding:0 8px 8px}#mxL .a button{border:1px solid #d8cfb2;border-radius:10px;min-height:44px;font-size:15px}#mxL .a button.k{background:#111;color:#fff}
#mxL .b{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid #e2ddcd;padding:10px 16px calc(10px + env(safe-area-inset-bottom));display:flex;gap:10px;justify-content:center;align-items:center}#mxL .b button{border:1px solid #111;border-radius:12px;padding:8px 18px}#mxL .b button.f{background:#111;color:#fff}#mxL .m{font-size:14px;color:#8a1f11;min-height:20px}
@media(prefers-color-scheme:dark){#mxL,#mxL .b{background:#141414;color:#f2efe6}#mxL h2{color:#d8bf78}#mxL .i{border-color:#3a3628}#mxL .i.no{background:#2a2414}#mxL .x{color:#aaa;border-color:#3a3628}#mxL .no .x{color:#e6c869}#mxL .b{border-color:#3a3628}#mxL .b button{border-color:#f2efe6}#mxL .b button.f,#mxL .a button.k{background:#f2efe6;color:#111}#mxL .a button{border-color:#4a4430}#mxL .m{color:#ff9d8a}}`;
  let R = null, run = 0, busy = 0;
  const msg = t => { const m = R.querySelector('.m'); m.textContent = t || ''; };
  async function play(el, t, raw) { while (busy) await new Promise(r => setTimeout(r, 50)); busy = 1; R.querySelectorAll('.i.on').forEach(x => x.classList.remove('on')); el.classList.add('on'); msg('');
    try { await window.__sayTry(t, raw); return true; } catch (e) { msg(e && e.message === '還沒登入' ? '請先回 App 登入' : '沒有聲音，再按一次'); return false; } finally { busy = 0; el.classList.remove('on'); } }
  function draw(el, t) { const m = M[t]; el.className = 'i' + (m ? ' no' : ''); el.querySelector('.x').setAttribute('aria-pressed', m ? 'true' : 'false'); const a = el.querySelector('.a'); if (a) a.remove(); if (!m || !ALT[t]) return;
    const d = document.createElement('div'); d.className = 'a'; ALT[t].forEach(w => { const b = document.createElement('button'); b.textContent = w; if (m.pick === w) b.className = 'k'; b.onclick = () => { run++; M[t] = { pick: w }; save(); d.querySelectorAll('button').forEach(z => z.className = z === b ? 'k' : ''); play(el, w, true); }; d.append(b); }); el.append(d); }
  async function all(btn) { if (btn.dataset.on) { run++; return; } const my = ++run; btn.dataset.on = 1; btn.textContent = '停'; for (const el of R.querySelectorAll('.i')) { if (my !== run) break; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (!await play(el, el.dataset.t)) break; await new Promise(r => setTimeout(r, 350)); } delete btn.dataset.on; btn.textContent = '全部念一遍'; }
  function open() { if (R) return; const st = document.createElement('style'); st.textContent = css; document.head.append(st); R = document.createElement('div'); R.id = 'mxL'; const w = document.createElement('div'); w.className = 'w'; w.innerHTML = '<h1>念法試聽</h1><div class="m" role="status"></div>';
    G.forEach(([n, L]) => { const h = document.createElement('h2'); h.textContent = n; const g = document.createElement('div'); g.className = 'g' + (/句子/.test(n) ? ' s' : ''); L.forEach(t => { const el = document.createElement('div'); el.dataset.t = t; el.innerHTML = '<button class="p"></button><button class="x">不對</button>'; el.querySelector('.p').innerHTML = show(t); el.querySelector('.p').onclick = () => { run++; play(el, t); }; el.querySelector('.x').onclick = () => { if (M[t]) delete M[t]; else M[t] = {}; save(); draw(el, t); }; draw(el, t); g.append(el); }); w.append(h, g); });
    const b = document.createElement('div'); b.className = 'b'; b.innerHTML = '<button class="f">全部念一遍</button><button>複製不對的</button>'; const [p, c] = b.children; p.onclick = () => all(p);
    c.onclick = async () => { const L = Object.keys(M), x = L.length ? '念錯的：\n' + L.map(t => t + '（現在送：' + (window.__sayAs ? window.__sayAs(t) : '') + (M[t].pick ? '；比較好：' + M[t].pick : '') + '）').join('\n') : '都念對'; try { await navigator.clipboard.writeText(x); } catch (e) { const a = document.createElement('textarea'); a.value = x; R.append(a); a.select(); document.execCommand('copy'); a.remove(); } c.textContent = '已複製 ' + L.length + ' 個'; setTimeout(() => { c.textContent = '複製不對的'; }, 1800); };
    R.append(w, b); document.body.append(R); }
  if (document.body) open(); else addEventListener('DOMContentLoaded', open);
})();
