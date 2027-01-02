/* 中文夾英文時多出來的空隙（12/30 Richard：念中文切到 AND 會斷斷續續）
   根因：千問的複製聲音念完英文、切回中文時自己多停一下（實測「NOT 把」「log 再」0.15～0.28 秒；中文字和字之間平均 0.03 秒）。
   大小寫、空格、language_hints、instruction、直接標英文發音都試過，沒有用 → 聲音回來後，把這種長度的空隙縮成 90 毫秒。
   只縮 110～260 毫秒的：更短的是子音本來就有的；更長的是逗號、句號的停頓，要留著（換圖也靠它對時間）。
   超過 200 毫秒的多留一點（250 → 140）：萬一是念得比較急的逗號，也還聽得出有停。
   GAPCUT() 一段念稿開一個。push(Int16Array) → 可以送去播的 Int16Array（可能是空的）；end() → 還扣著的。只在安靜時扣住聲音，最多 0.27 秒。 */
/* 講快、講慢（12/31 Richard：用原本的聲音，不要慢放快放、腔調也不能變）：不動講話的部分，只動標點的停頓（超過 260 毫秒的安靜）。
   opt.en＝要縮中英交界；opt.add＝每個停頓多幾毫秒（講慢）；opt.cut＝停頓縮短幾成（0～1；講快，最短留 200 毫秒，字幕和換圖還認得出是句子之間） */
const GAPCUT = (opt = { en: 1 }, sr = 24000) => { const F = sr / 100, MIN = 11, MAX = 26, KEEP = 9, LIM = opt.add || opt.cut ? 150 : MAX; let rest = new Int16Array(0), hold = [], over = false, peak = 0, heard = false;
  const cat = L => { const o = new Int16Array(L.reduce((n, x) => n + x.length, 0)); let k = 0; L.forEach(x => { o.set(x, k); k += x.length; }); return o; };
  const db = f => { let s = 0; for (let i = 0; i < f.length; i++) s += f[i] * f[i]; return 10 * Math.log10(s / f.length + 1); };
  /* 拉長：挑停頓裡最安靜的 60 毫秒，正著、倒著接，接縫一定連續，也不會重複到換氣聲 */
  const longer = H => { const W = 6, e = H.map(db); let m = 1, best = 1e9; for (let i = 1; i + W < H.length; i++) { let v = -1e9; for (let k = 0; k < W; k++) v = Math.max(v, e[i + k]); if (v < best) { best = v; m = i; } }
    const S = H.slice(m, m + W), R = S.slice().reverse().map(f => f.slice().reverse()), X = []; for (let n = Math.round(opt.add / 10); n > 0; n -= 2 * W) { const w = Math.min(W, Math.ceil(n / 2)); X.push(...R.slice(0, w), ...S.slice(W - w)); } return H.slice(0, m + W).concat(X, H.slice(m + W)); };
  const cut = H => { const n = H.length; if (n > MAX) return opt.add ? longer(H) : opt.cut ? join(H, Math.max(20, Math.round(n * (1 - opt.cut)))) : H; return n < MIN || !opt.en ? H : join(H, KEEP + Math.max(0, n - 20)); };
  const join = (H, K) => { if (K >= H.length) return H; const a = Math.floor(K / 2), A = H.slice(0, a), B = H.slice(H.length - (K - a)), x = A[a - 1], y = H[H.length - (K - a) - 1], m = new Int16Array(F);
    for (let i = 0; i < F; i++) m[i] = x[i] * (1 - i / F) + y[i] * (i / F); A[a - 1] = m; return A.concat(B); };
  return { push(p) { const all = cat([rest, p]), out = []; let i = 0;
      for (; i + F <= all.length; i += F) { const f = all.slice(i, i + F), v = db(f); peak = Math.max(v, peak - .02);
        if (heard && v < peak - 30) { if (over) { out.push(f); continue; } hold.push(f); if (hold.length > LIM) { out.push(...hold); hold = []; over = true; } }
        else { if (v > 45) heard = true; if (hold.length) { out.push(...cut(hold)); hold = []; } over = false; out.push(f); } }
      rest = all.slice(i); return cat(out); },
    end() { const o = cat(hold.concat([rest])); hold = []; rest = new Int16Array(0); return o; } }; };
/* 有中文又有兩個字母以上的英文才需要；純中文、只有 x、y 這種單一字母的照舊 */
const gapNeed = t => /[\u3400-\u9fff]/.test(t) && /[A-Za-z]{2,}/.test(t);
