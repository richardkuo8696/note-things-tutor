
{
  /* 背景輪詢：分頁看不到或正在下筆時暫停，其他時間排在閒置時跑，不搶動畫的影格 */
  /* 所有背景輪詢共用一個排程器（一個計時器），到期的工作一起在閒置時跑；畫面看不到時整個停掉，下筆時只跑慢的 */
  const SCH = { list: [], id: 0, t: 0 }; const ric = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 400 }) : (f) => setTimeout(f, 0);
  window.__nqSchKick = (all) => { if (all) { const n = performance.now(); for (const j of SCH.list) if (j.ms < 1000) j.next = n; } clearTimeout(SCH.t); SCH.t = 0; schTick(); };
  const schTick = () => { SCH.t = 0; if (document.hidden) return schArm(); { const n0 = performance.now(), nb = (window.__nqAnimBusy || 0) - n0; if (nb > 0 && !(n0 < (window.__nqAnimPass || 0))) { SCH.t = setTimeout(schTick, nb + 30); return; } } const now = performance.now(), inking = document.documentElement.classList.contains("nq-inking") && now - (window.__nqPenT || 0) < 2500; const due = SCH.list.filter((j) => now >= j.next && !(inking && j.ms < 2000));
    if (!due.length) return schArm(); ric((dl) => { let n = 0; for (const j of due) { if (n && dl && dl.timeRemaining && dl.timeRemaining() < 4) break; j.next = performance.now() + (window.__nqAway && j.ms < 1000 ? 1000 : j.ms); n++; try { j.fn(...j.a); } catch (e) { console.warn(e); } } schArm(); }); };
  const schArm = () => { if (SCH.t || !SCH.list.length) return; const now = performance.now(); const wait = Math.max(50, Math.min(...SCH.list.map((j) => j.next)) - now); SCH.t = setTimeout(schTick, wait); };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { clearTimeout(SCH.t); SCH.t = 0; schArm(); } });
  const setInterval = (fn, ms, ...a) => { const j = { id: ++SCH.id, fn, ms: Math.max(50, +ms || 0), a, next: performance.now() + Math.max(50, +ms || 0) }; SCH.list.push(j); clearTimeout(SCH.t); SCH.t = 0; schArm(); return -j.id; };
  const clearInterval = (id) => { if (typeof id === "number" && id < 0) { SCH.list = SCH.list.filter((j) => j.id !== -id); return; } window.clearInterval(id); };
  window.__nqSched = () => SCH.list.length;
  /* ══ 一個 App 兩種模式：筆記模式（藍）／出題模式（橘＋題目卡）。題目存在資料庫，不用重建頁面 ══ */
  const MODE_KEY = "nq:mode";
  const MCOL = { note: ["#a8884c", "168,136,76", "#c9a96a", "#7a5e2c", "#d9c29a"], quiz: ["#c9a96a", "201,169,106", "#dcc08a", "#8a6a3a", "#e3cfa5"] };
  let MODE = (() => { try { return localStorage.getItem(MODE_KEY) === "quiz" ? "quiz" : "note"; } catch (e) { return "note"; } })();
  const applyTheme = (m) => { const [a, r, a2, at, atd] = MCOL[m]; const de = document.documentElement; de.classList.toggle("nq-quiz", m === "quiz"); de.style.setProperty("--nqAt", at); de.style.setProperty("--nqAtD", atd);
    de.style.setProperty("--nqA", a); de.style.setProperty("--nqAr", r); de.style.setProperty("--acc", a); de.style.setProperty("--acc-soft", `rgba(${r},.16)`); de.style.setProperty("--nqA2", a2); window.__nqAcc = a; window.__nqAccRGB = r;
    try { document.title = m === "quiz" ? "手寫筆記出題" : "手寫筆記"; } catch (e) {} };
  applyTheme(MODE);
  const DATA = (() => { try { const s = document.getElementById("nqData").textContent; return JSON.parse(s.replace(/\/\*NQ_(START|END)\*\//g, "").trim()); } catch (e) { return { items: [] }; } })();
  const items = (DATA.items || []).slice(), $ = (id) => document.getElementById(id);
  const card = $("nqCard"), root = document.documentElement, body = $("nqBody"), H = $("nqH"); let i = 0;
  let key = "nq:" + (DATA.title || "") + ":" + (DATA.id || "");
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches || (() => { try { return localStorage.getItem("nq:calm") === "1"; } catch (e) { return false; } })();
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  /* ── 彈簧：一組真正的彈簧曲線給 CSS（linear() 取樣），讓所有過場都有自然的回彈 ── */
  const springCurve = (k, c, n = 48) => { let x = 0, v = 0; const dt = 1 / 120, pts = []; let t = 0, last = 0;
    for (; t < 2.5; t += dt) { v += (k * (1 - x) - c * v) * dt; x += v * dt; pts.push([t, x]); if (Math.abs(1 - x) < 0.002 && Math.abs(v) < 0.04) { last = t; break; } }
    last = last || t; const out = []; for (let j = 0; j <= n; j++) { const tt = (last * j) / n; const p = pts.find((q) => q[0] >= tt) || pts.at(-1); out.push(j === n ? 1 : +p[1].toFixed(4)); } return { e: `linear(${out.join(",")})`, d: last }; };
  let SP = { e: "cubic-bezier(.28,.4,.1,1)", d: 0.55 }, SPS = { e: "cubic-bezier(.28,.4,.1,1)", d: 0.5 };
  try { if (CSS.supports("transition-timing-function", "linear(0, 1)")) { SP = SPS = springCurve(224, 30);   /* 和 app/spring.py 同一條，不衝過頭 */ root.style.setProperty("--nqSp", SP.e); root.style.setProperty("--nqSpS", SPS.e); root.style.setProperty("--nqSpD", SP.d.toFixed(2) + "s"); } } catch (e) {}
  const anim = (el, kf, o = {}) => RM || !el.animate ? null : el.animate(kf, { duration: (o.spring === "soft" ? SPS.d : SP.d) * 1000 * (o.k || 1), easing: o.spring === "soft" ? SPS.e : SP.e, ...o.opt });

  /* ── 題目 ── */
  let dir = 0;
  const show = function (from) {
    const it = items[i] || {};
    $("nqPos").textContent = `${i + 1} / ${items.length}`;
    $("nqTag").textContent = it.tag || ""; { const qe = $("nqQ"); qe.textContent = ""; if (/\$/.test(it.q || "") && window.__hnqFmt) { const d = document.createElement("div"); d.className = "nqFmt"; qe.append(d); try { window.__hnqFmt(d, it.q); } catch (e) { qe.textContent = it.q || ""; } } else qe.textContent = it.q || ""; }
    $("nqFig").innerHTML = it.fig || ""; /* fig: inline SVG written by Claude (trusted) */
    /* 答案：有 $...$ 就排成真正的數學式；afig 是答案的圖（例如要畫的函數圖形）。
       cardMode "answer"：題目已經放在紙上，題目卡直接打開答案、不重複顯示題目 */
    { const box = $("nqAnsBox"), AM = DATA.cardMode === "answer"; card.classList.toggle("nq-ansmode", AM); box.textContent = ""; box.classList.toggle("fmt", /\$/.test(it.a || ""));
      if (/\$/.test(it.a || "") && window.__hnqFmt) { const d = document.createElement("div"); d.className = "nqFmt"; box.append(d); window.__hnqFmt(d, it.a); } else box.textContent = it.a || "";
      if (it.afig) { const f = document.createElement("div"); f.className = "nqFig nqAFig"; f.innerHTML = it.afig; box.append(f); } /* afig: SVG written by Claude (trusted) */
      setAns(AM, true); }
    $("nqProg").style.width = items.length ? ((i + 1) / items.length) * 100 + "%" : "0";
    $("nqPrev").disabled = i <= 0; $("nqNext").disabled = i >= items.length - 1;
    body.scrollTop = 0; store.set(key + ":i", i); pinnedUntil = 0;
    if (dir) { const off = from ?? dir * 44;
      anim(body, [{ opacity: 0, transform: `translateX(${off}px)` }, { opacity: 1, transform: "none" }]);
      anim($("nqPos"), [{ transform: `translateY(${dir * 8}px)`, opacity: 0 }, { transform: "none", opacity: 0.78 }], { k: 0.8 }); }
    dir = 0;
  };
  const go = (d, from) => { const n = i + d; if (n < 0 || n >= items.length) { nudge(d); return; } i = n; dir = d; show(from); window.__nqCardGo?.(i); };
  /* 題目已經放在紙上時（題目的 img＝頁面上那張題目圖）：翻到哪一頁，題目卡就跳到那一題；在題目卡換題，頁面也捲到那一題 */
  { let lastY = null, hold = 0, srcMap = null, srcFor = null; /* 題目 item.img＝那一題放在紙上的圖片（asset:…）；一頁可以放好幾題 */
    const anchors = (ed) => { if (srcFor !== items) { srcFor = items; srcMap = new Map(); items.forEach((it, k) => it.img && srcMap.set(it.img, k)); } const out = []; if (!srcMap.size) return out;
      const sl = ed?.r?.slots || []; (ed?.doc?.pages || []).forEach((pg, pi) => { const sv = sl[pi]; if (!sv) return; for (const b of pg?.paper?.template?.blocks || []) if (b.kind === "image" && srcMap.has(b.src)) out.push({ k: srcMap.get(b.src), y: sv.y + b.y * sv.h }); });
      return out.sort((a, b) => a.y - b.y); };
    /* 捲到哪一題（畫面上方三分之一處的那一題），題目卡就跳到那一題 */
    setInterval(() => { if (MODE !== "quiz" || card.hidden || !items.length || document.documentElement.classList.contains("nq-inking")) return; const ed = window.__hnqEditor?.(); if (!ed?.cam) return;
      const cy = Math.round(ed.cam.y * 10) / 10 + ":" + ed.cam.scale.toFixed(3) + ":" + (ed.doc?.pages?.length || 0); if (cy === lastY) return; lastY = cy; if (performance.now() < hold) return;
      const A = anchors(ed); if (!A.length) return; const probe = (innerHeight * 0.36 - ed.cam.y) / ed.cam.scale; let a = A[0]; for (const x of A) { if (x.y <= probe) a = x; else break; }
      if (a.k !== i && a.k < items.length) { dir = a.k > i ? 1 : -1; i = a.k; show(); } }, 300);
    /* 在題目卡換題：頁面平滑捲到那一題的位置 */
    window.__nqCardGo = (k) => { const ed = window.__hnqEditor?.(); if (!ed?.cam) return; const a = anchors(ed).find((x) => x.k === k); if (!a) return;
      hold = performance.now() + 1300; lastY = null; window.__nqCamTo?.({ x: ed.cam.x, y: 96 - a.y * ed.cam.scale, scale: ed.cam.scale }); }; }
  const nudge = (d) => anim(body, [{ transform: "none" }, { transform: `translateX(${-d * 10}px)` }, { transform: "none" }], { k: 0.9 });
  i = clamp(+DATA.start || 0, 0, Math.max(0, items.length - 1));
  { const v = store.get(key + ":i"); if (v !== null) i = clamp(+v || 0, 0, Math.max(0, items.length - 1)); }
  $("nqPrev").onclick = () => go(-1); $("nqNext").onclick = () => go(1);
  function setAns(on, quiet) { const w = $("nqAnsWrap"), b = $("nqAns"); if (quiet) { w.style.transition = "none"; requestAnimationFrame(() => (w.style.transition = "")); }
    w.classList.toggle("on", on); b.classList.toggle("on", on); $("nqAnsT").textContent = on ? "收起答案" : "看答案";
    if (on && !quiet) setTimeout(() => { const bx = w.getBoundingClientRect(), br = body.getBoundingClientRect(); if (bx.bottom > br.bottom) body.scrollTo({ top: body.scrollTop + bx.bottom - br.bottom + 8, behavior: RM ? "auto" : "smooth" }); }, SP.d * 600); }
  $("nqAns").onclick = () => setAns(!$("nqAnsWrap").classList.contains("on"));
  /* the card swallows its own touches so the notes canvas underneath never draws or pans */
  ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "wheel"].forEach((t) => card.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));

  /* ── 位置：彈簧物理（拖曳 1:1 跟手、放開帶慣性滑行、依速度微微傾斜、落下時回彈） ── */
  const S = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, r: 0, vr: 0, tr: 0, s: 1, vs: 0, ts: 1, follow: false, raf: 0, t0: 0, lastMove: 0, onSettle: null };
  const paintCard = () => { card.style.translate = `${S.x.toFixed(1)}px ${S.y.toFixed(1)}px`; card.style.rotate = Math.abs(S.r) < 0.01 ? "" : S.r.toFixed(3) + "deg"; card.style.scale = Math.abs(S.s - 1) < 0.0005 ? "" : S.s.toFixed(4); };
  const tick = (now) => {
    const dt = Math.min(0.033, Math.max(0.001, (now - S.t0) / 1000)); S.t0 = now;
    if (S.follow) { if (now - S.lastMove > 40) { S.vx *= 0.82; S.vy *= 0.82; } S.tr = clamp(S.vx * 0.0024, -3.2, 3.2); }
    else { S.vx += (300 * (S.tx - S.x) - 30 * S.vx) * dt; S.vy += (300 * (S.ty - S.y) - 30 * S.vy) * dt; S.x += S.vx * dt; S.y += S.vy * dt; }
    S.vr += (260 * (S.tr - S.r) - 17 * S.vr) * dt; S.r += S.vr * dt;
    S.vs += (320 * (S.ts - S.s) - 22 * S.vs) * dt; S.s += S.vs * dt;
    paintCard(); light.drag(S.follow ? S.vx : S.vx * 0.5, S.follow ? S.vy : S.vy * 0.5);
    const rest = !S.follow && Math.abs(S.tx - S.x) < 0.25 && Math.abs(S.ty - S.y) < 0.25 && Math.hypot(S.vx, S.vy) < 4 && Math.abs(S.tr - S.r) < 0.01 && Math.abs(S.vr) < 0.08 && Math.abs(S.ts - S.s) < 0.0005 && Math.abs(S.vs) < 0.005;
    if (rest) { S.x = S.tx; S.y = S.ty; S.r = S.tr; S.s = S.ts; S.vx = S.vy = S.vr = S.vs = 0; paintCard(); S.raf = 0; light.drag(0, 0); root.classList.remove("nq-moving"); mvOff(); const f = S.onSettle; S.onSettle = null; f && f(); return; }
    S.raf = requestAnimationFrame(tick); };
  let mvT = 0; const mvOn = () => { clearTimeout(mvT); if (!card.classList.contains("mv")) card.classList.add("mv"); }; const mvOff = () => { clearTimeout(mvT); mvT = setTimeout(() => card.classList.remove("mv"), 220); };
  const kick = () => { mvOn(); if (RM && !S.follow) { S.x = S.tx; S.y = S.ty; S.r = S.tr; S.s = S.ts; paintCard(); mvOff(); return; } if (!S.raf) { S.t0 = performance.now(); S.raf = requestAnimationFrame(tick); } };
  const cardBox = () => ({ w: card.offsetWidth, h: card.offsetHeight });
  const bounds = (w, h) => ({ x0: 8, x1: Math.max(8, innerWidth - 34 - w), y0: 8, y1: Math.max(8, innerHeight - 8 - h) });
  const setPos = (x, y) => { S.x = S.tx = x; S.y = S.ty = y; S.vx = S.vy = 0; paintCard(); };
  const savePos = () => store.set(key + ":pos", JSON.stringify([Math.round(S.tx), Math.round(S.ty)]));
  function placeCard(x, y) { S.tx = Math.round(x); S.ty = Math.round(y); if (!S.follow) { root.classList.add("nq-moving"); kick(); } }
  { const p = (() => { try { return JSON.parse(store.get(key + ":pos") || "null"); } catch (e) { return null; } })(); const { w, h } = cardBox();
    if (p) { const b = bounds(w, h); setPos(clamp(parseFloat(p[0]) || 0, b.x0, b.x1), clamp(parseFloat(p[1]) || 64, b.y0, b.y1)); } else setPos(8, 112); }

  let d = null, pinnedUntil = 0, pinnedPage = -1, habit = (() => { try { return JSON.parse(store.get("nq:habit") || "null"); } catch (e) { return null; } })();
  H.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; d = { id: e.pointerId, gx: e.clientX - S.x, gy: e.clientY - S.y, t: performance.now() };
    H.setPointerCapture(e.pointerId); S.follow = true; S.vx = S.vy = 0; S.ts = 1.025; card.classList.add("lift"); root.classList.add("nq-moving"); kick(); });
  H.addEventListener("pointermove", (e) => { if (!d || e.pointerId !== d.id) return; const now = performance.now(), dt = Math.max(0.004, (now - d.t) / 1000); d.t = now;
    const { w, h } = cardBox(), x = clamp(e.clientX - d.gx, 4 - w * 0.3, innerWidth - 60), y = clamp(e.clientY - d.gy, 4, innerHeight - 50);
    S.vx = S.vx * 0.55 + ((x - S.x) / dt) * 0.45; S.vy = S.vy * 0.55 + ((y - S.y) / dt) * 0.45; S.x = S.tx = x; S.y = S.ty = y; S.lastMove = now; kick(); });
  const drop = () => { if (!d) return; d = null; S.follow = false; const { w, h } = cardBox(), b = bounds(w, h);
    const fl = MANUAL_CARD ? 0 : 0.16; S.tx = clamp(S.x + clamp(S.vx, -2400, 2400) * fl, b.x0, b.x1); S.ty = clamp(S.y + clamp(S.vy, -2400, 2400) * fl, b.y0, b.y1); S.tr = 0; S.ts = 1;
    card.classList.remove("lift"); pinnedUntil = Infinity; pinnedPage = ed ? ed.pageIndex : -1;
    { const cx2 = (S.tx + w / 2) / innerWidth, cy2 = (S.ty + h / 2) / innerHeight; habit = habit ? [habit[0] * 0.6 + cx2 * 0.4, habit[1] * 0.6 + cy2 * 0.4] : [cx2, cy2]; store.set("nq:habit", JSON.stringify(habit)); } savePos(); kick(); };
  H.addEventListener("pointerup", drop); H.addEventListener("pointercancel", drop);
  H.addEventListener("dblclick", (e) => { if (!e.target.closest("button")) setMin(!card.classList.contains("min")); });

  /* ── 收起／展開：卡片形變成小膠囊（寬高一起彈），靠右時右邊對齊不動 ── */
  const MANUAL_CARD = true; // 題目卡的位置只聽手：不自動找空位、不自動躲開、不自動縮起、放開就停在放開的地方
  let autoMin = false;
  function setMin(m, auto) {
    if (card.classList.contains("min") === m) return; autoMin = !!auto && m;
    const a = card.getBoundingClientRect(); card.classList.toggle("min", m);
    if (m) { card.style.width = ""; card.style.height = ""; } else applySz();
    $("nqMin").setAttribute("aria-label", m ? "展開" : "收起");
    const bw = card.offsetWidth, bh = card.offsetHeight;
    if (a.right > innerWidth * 0.55) { const b = bounds(bw, bh); placeCard(clamp(S.tx + (a.width - bw), b.x0, b.x1), clamp(S.ty, b.y0, b.y1)); }
    else if (!m) { const b = bounds(bw, bh); placeCard(clamp(S.tx, b.x0, b.x1), clamp(S.ty, b.y0, b.y1)); }
    (window.__nqMorph?.(card, a) !== undefined) || anim(card, [{ width: a.width + "px", height: a.height + "px" }, { width: bw + "px", height: bh + "px" }]); /* run19 */
    if (!m) anim(body, [{ transform: "translateY(-6px)" }, { transform: "none" }], { spring: "soft" }); /* run19：只用位移 */
    setTimeout(layout, SP.d * 1000 + 50);
  }
  /* 題目卡三段式：全開 → 半開（只露題目開頭）→ 只露題號 → 全開 */
  const setHalf = (on) => { if (card.classList.contains("half") === on) return; const a = card.getBoundingClientRect(); card.classList.toggle("half", on); const bh = card.offsetHeight; if (!RM) (window.__nqMorph?.(card, a) !== undefined) || anim(card, [{ height: a.height + "px" }, { height: bh + "px" }]); /* run19 */ };
  const cStage = () => (card.classList.contains("min") ? 0 : card.classList.contains("half") ? 1 : 2);
  const setCStage = (k) => { k = clamp(k, 0, 2); if (k === cStage()) return; if (k === 0) { setHalf(false); setMin(true); } else { if (card.classList.contains("min")) setMin(false); setHalf(k === 1); }
    $("nqMin").setAttribute("aria-label", k === 0 ? "展開" : k === 1 ? "收起" : "半開"); try { navigator.vibrate?.(6); } catch (e) {} };
  window.__nqCardStage = (k) => (k === undefined ? cStage() : setCStage(k));
  $("nqMin").onclick = () => setCStage(cStage() === 0 ? 2 : 0);
  /* 半螢幕：題目卡變成底部面板，在標題列上下滑切換三段 */
  const sheetMode = () => root.classList.toggle("nq-sheetcard", !MANUAL_CARD && innerWidth < 700);
  sheetMode(); addEventListener("resize", sheetMode);
  { let sy = null; H.addEventListener("pointerdown", (e) => { if (root.classList.contains("nq-sheetcard") && !e.target.closest("button")) sy = e.clientY; }, true);
    const up = (e) => { if (sy == null) return; const dy = e.clientY - sy; sy = null; if (Math.abs(dy) > 24) setCStage(cStage() + (dy < 0 ? 1 : -1)); };
    H.addEventListener("pointerup", up, true); H.addEventListener("pointercancel", () => (sy = null), true); }

  /* ── 左右滑題目：手指在題目上左右滑換題，內容跟手，到頭會有阻力 ── */
  let sw = null;
  body.addEventListener("pointerdown", (e) => { if (e.pointerType !== "touch" || pts.size > 1) { sw = null; return; } sw = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, on: false, t: performance.now() }; });
  body.addEventListener("pointermove", (e) => { if (!sw || e.pointerId !== sw.id) return; if (pts.size > 1) { body.style.transform = ""; body.style.opacity = ""; sw = null; return; }
    let dx = e.clientX - sw.x; const dy = e.clientY - sw.y;
    if (!sw.on) { if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4) { sw.on = true; sw.x = e.clientX; dx = 0; body.setPointerCapture(e.pointerId); } else return; }
    if ((i === 0 && dx > 0) || (i === items.length - 1 && dx < 0)) dx = Math.sign(dx) * Math.pow(Math.abs(dx), 0.75);
    sw.dx = dx; body.style.transform = `translateX(${dx}px)`; body.style.opacity = String(1 - Math.min(0.5, Math.abs(dx) / 420)); });
  const swEnd = (e) => { if (!sw || e.pointerId !== sw.id) return; const s = sw; sw = null; if (!s.on) return; const v = s.dx / Math.max(1, performance.now() - s.t);
    body.style.transform = ""; body.style.opacity = "";
    const want = Math.abs(s.dx) > 70 || Math.abs(v) > 0.6 ? (s.dx < 0 ? 1 : -1) : 0;
    if (want && i + want >= 0 && i + want < items.length) go(want, want * 60);
    else anim(body, [{ transform: `translateX(${s.dx}px)`, opacity: 1 - Math.min(0.5, Math.abs(s.dx) / 420) }, { transform: "none", opacity: 1 }]); };
  body.addEventListener("pointerup", swEnd); body.addEventListener("pointercancel", swEnd);
  /* 手指長按題目：把題目文字貼到筆記頁上（頁面上方空著就貼在上方，不然貼在筆跡下面，放不下就開新的一頁）。
     只有手指長按這一種手勢；筆點兩下、滑鼠雙擊都不再貼上。按住時題目慢慢縮一點、變淡，到時間輕震一下再飛到紙上；手指移動就取消（照常左右滑換題）。 */
  { const HOLD = 480; let lp = null;
    const stop = () => { if (!lp) return; clearTimeout(lp.tm); hold(false); lp = null; };
    const hold = (on) => ["nqQ", "nqFig"].forEach((k) => $(k).classList.toggle("nq-hold", on));
    body.addEventListener("pointerdown", (e) => { stop(); if (e.pointerType !== "touch" || e.target.closest("button,a,input,textarea,summary,details")) return;
      const id = e.pointerId; lp = { id, x: e.clientX, y: e.clientY, tm: setTimeout(() => { if (!lp || lp.id !== id) return; lp = null; hold(false);
        try { navigator.vibrate?.(12); } catch (e2) {} window.__nqPasteQ?.(items[i], $("nqQ")); }, HOLD) };
      if (!RM) hold(true); });
    body.addEventListener("pointermove", (e) => { if (lp && e.pointerId === lp.id && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) stop(); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) => body.addEventListener(t, (e) => { if (lp && e.pointerId === lp.id) stop(); }));
    body.addEventListener("contextmenu", (e) => e.preventDefault());
    body.addEventListener("dblclick", (e) => { if (e.target.closest("button,a,input,textarea,summary,details")) return; e.preventDefault(); stop(); try { navigator.vibrate?.(12); } catch (e2) {} window.__nqPasteQ?.(items[i], $("nqQ")); }); }
  window.__nqAfterPaste = () => { for (const k of ["nqQ", "nqFig"]) { $(k).style.opacity = ""; $(k).style.transition = ""; } };
  window.__nqHideQ = () => { for (const k of ["nqQ", "nqFig"]) { $(k).style.transition = "opacity .18s"; $(k).style.opacity = "0"; } };

  /* ── 光：反光位置跟著平板傾斜、手指和拖曳速度流動；光邊角度一起轉 ── */
  const lit = [card, $("nqGlow"), $("nqAI"), $("nqLesson")];
  const light = (() => { const L = { bx: 28, by: -10, ox: 0, oy: 0, x: 28, y: -10, raf: 0, px: null, py: null };
    const step = () => { const tx = clamp(L.bx + L.ox, -20, 120), ty = clamp(L.by + L.oy, -40, 90); L.x += (tx - L.x) * 0.14; L.y += (ty - L.y) * 0.14;
      const la = 150 + (L.x - 28) * 0.9 + S.r * 6;
      for (const el of lit) { el.style.setProperty("--mx", L.x.toFixed(1) + "%"); el.style.setProperty("--my", L.y.toFixed(1) + "%"); el.style.setProperty("--la", la.toFixed(1) + "deg"); }
      if (Math.abs(tx - L.x) < 0.15 && Math.abs(ty - L.y) < 0.15) { L.raf = 0; return; } L.raf = requestAnimationFrame(step); };
    const go = () => { if (!L.raf && !root.classList.contains("nq-inking")) L.raf = requestAnimationFrame(step); };
    return { base(x, y) { if (Math.abs(x - L.bx) < 1.2 && Math.abs(y - L.by) < 1.2) return; L.bx = x; L.by = y; go(); },
      drag(vx, vy) { const ox = clamp(-vx * 0.012, -30, 30), oy = clamp(-vy * 0.012, -30, 30); if (Math.abs(ox - L.ox) < 0.3 && Math.abs(oy - L.oy) < 0.3) return; L.ox = ox; L.oy = oy; go(); } }; })();
  if (!RM) {
    addEventListener("deviceorientation", (e) => { if (e.gamma == null || root.classList.contains("nq-inking") || root.classList.contains("nq-moving")) return; light.base(clamp(28 + e.gamma * 1.3, -10, 100), clamp(-10 + ((e.beta ?? 45) - 45) * 0.8, -35, 60)); }, { passive: true });
    card.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || d) return; const r = card.getBoundingClientRect(); light.base(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100 - 30); }, { passive: true });
    card.addEventListener("pointerleave", () => light.base(28, -10));
  }

  /* ── 邊緣折射：依卡片大小畫一張位移圖，讓玻璃邊緣把後面的紙和字微微彎折（Chromium 支援；拖曳、寫字時暫停） ── */
  const lensOK = (() => { try { return !RM && CSS.supports("backdrop-filter", "url(#nqLens)") && /Chrom/.test(navigator.userAgent); } catch (e) { return false; } })();
  let lensKey = "";
  const makeLens = () => { if (!lensOK) return; const w = card.offsetWidth, h = card.offsetHeight; if (!w || !h) return; const k = w + "x" + h + (card.classList.contains("min") ? "m" : ""); if (k === lensKey) return; lensKey = k;
    const f = 0.5, cw = Math.max(2, Math.round(w * f)), ch = Math.max(2, Math.round(h * f)), R = Math.min(24, h / 2) * f, band = 16 * f;
    const c = document.createElement("canvas"); c.width = cw; c.height = ch; const g = c.getContext("2d"), im = g.createImageData(cw, ch), D = im.data;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const qx = Math.max(R - x, 0, x - (cw - 1 - R)), qy = Math.max(R - y, 0, y - (ch - 1 - R)); let dist, nx, ny;
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); dist = R - l; nx = (x < cw / 2 ? -1 : 1) * qx / (l || 1); ny = (y < ch / 2 ? -1 : 1) * qy / (l || 1); }
      else { const dl = x, dr = cw - 1 - x, dt = y, db = ch - 1 - y, m = Math.min(dl, dr, dt, db); dist = m; nx = m === dl ? -1 : m === dr ? 1 : 0; ny = nx ? 0 : m === dt ? -1 : 1; }
      const t = dist < band ? Math.pow(1 - Math.max(0, dist) / band, 2.2) : 0, o = (y * cw + x) * 4;
      D[o] = 128 + nx * t * 127; D[o + 1] = 128 + ny * t * 127; D[o + 2] = 128; D[o + 3] = 255; }
    g.putImageData(im, 0, 0); const fe = $("nqLensMap"); fe.setAttribute("href", c.toDataURL()); fe.setAttribute("width", w); fe.setAttribute("height", h); card.classList.add("lens"); };
  if (lensOK && "ResizeObserver" in window) { let lt = 0; new ResizeObserver(() => { clearTimeout(lt); lt = setTimeout(makeLens, 160); }).observe(card); setTimeout(makeLens, 400); }

  /* 傳到對話：paper + ink layers of what is on screen become one PNG in this artifact's assets ("send-…png"); Claude in the chat reads it with list_assets / read_asset */
  const toast = (m) => { if (window.__ntHush && __ntHush(m)) return; const t = $("nqToast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("on"), 2400); };
  let assets = null;
  setTimeout(async () => { try { window.__nqTutorMcp = window.__nqTutorMcp || await window.claude?.use?.("mcp"); window.__nqTutorLt = window.__nqTutorLt || await window.__nqTutorMcp?.listTools?.(); } catch (e) {} }, 3000);
  (async () => { try { assets = await window.claude?.use?.("assets"); } catch (e) { assets = null; } if (assets) root.classList.add("nq-send"); })();
  $("nqSend").onclick = async () => {
    const btn = $("nqSend"); btn.classList.remove("fly"); void btn.offsetWidth; btn.classList.add("fly");
    if (!assets) { toast("無法傳送，請截圖"); return; }
    const layers = ["paper-layer", "ink-layer", "live-layer"].map((c) => document.querySelector("canvas." + c)).filter(Boolean);
    if (!layers.length) { toast("找不到頁面，請截圖"); return; }
    const W = layers[0].width, Hh = layers[0].height, k = Math.min(1, 2400 / Math.max(W, Hh));
    const c = document.createElement("canvas"); c.width = Math.round(W * k); c.height = Math.round(Hh * k);
    const g = c.getContext("2d"); g.fillStyle = "#ffffff"; g.fillRect(0, 0, c.width, c.height);
    try { layers.forEach((l) => g.drawImage(l, 0, 0, c.width, c.height)); } catch (e) { toast("轉圖失敗，請截圖"); return; }
    btn.disabled = true;
    /* 先（並行）傳給語音家教：縮成 1400px JPEG，檔案小、上傳快 */
    (async () => { try { const k2 = Math.min(1, 1400 / Math.max(c.width, c.height)), c2 = document.createElement("canvas"); c2.width = Math.round(c.width * k2); c2.height = Math.round(c.height * k2);
        const g2 = c2.getContext("2d"); g2.fillStyle = "#ffffff"; g2.fillRect(0, 0, c2.width, c2.height); g2.drawImage(c, 0, 0, c2.width, c2.height);
        if (window.__ntDirect && await window.__ntDirect(c2, i + 1)) { toast("已傳給家教批改"); return; } const jb = await new Promise((r) => c2.toBlob(r, "image/jpeg", 0.8)); const mcp = window.__nqTutorMcp || (window.__nqTutorMcp = await window.claude?.use?.("mcp")); if (!mcp || !jb) return;
        const lt = window.__nqTutorLt || (window.__nqTutorLt = await mcp.listTools().catch(() => null));
        const input = { title: `answer-q${i + 1}-${Date.now()}.jpg`, parentId: "1c7EG8KbNdWZNGuHiCU-wG7w5Un970hjR", contentMimeType: "image/jpeg", disableConversionToGoogleType: true };
        if (lt?.fileArgs) input.base64Content = { $file: { data: jb, name: "answer.jpg", type: "image/jpeg" } };
        else { const buf = new Uint8Array(await jb.arrayBuffer()); let s = ""; for (let k = 0; k < buf.length; k += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(k, k + 0x8000)); input.base64Content = btoa(s); }
        await mcp.callTool("Google Drive", "create_file", input); toast("已傳給語音家教"); } catch (e) { if (window.__hnqPWA) toast("沒傳給家教：" + (e?.message || "中轉失敗")); } })();
    if (window.__hnqPWA) { btn.disabled = false; return; }
    try {
      const blob = await new Promise((r) => c.toBlob(r, "image/png"));
      await assets.upload(new File([blob], `send-q${i + 1}-${Date.now()}.png`, { type: "image/png" }));
      toast("已傳到對話");
    } catch (e) { toast("傳送失敗，請截圖"); }
    btn.disabled = false;
  };

  /* 拉伸：drag the corner to resize the card. 縮放：pinch on the card (or ctrl + wheel) to scale the text. Both are remembered. */
  const sz = (() => { try { return JSON.parse(store.get("nq:size") || "null") || {}; } catch (e) { return {}; } })();
  const saveSz = () => store.set("nq:size", JSON.stringify(sz));
  function applySz() { if (sz.w && !card.classList.contains("min")) { card.style.width = sz.w + "px"; card.style.height = sz.h + "px"; card.classList.add("sized"); } card.style.setProperty("--nqf", sz.f || 1); }
  applySz();
  let rz = null; const RZ = $("nqRz");
  RZ.addEventListener("pointerdown", (e) => { e.stopPropagation(); rz = { id: e.pointerId, x: e.clientX, y: e.clientY, w: card.offsetWidth, h: card.offsetHeight }; RZ.setPointerCapture(e.pointerId); root.classList.add("nq-moving"); mvOn(); });
  RZ.addEventListener("pointermove", (e) => { if (!rz || e.pointerId !== rz.id) return;
    sz.w = Math.round(Math.max(220, Math.min(innerWidth - S.x - 4, rz.w + e.clientX - rz.x))); sz.h = Math.round(Math.max(120, Math.min(innerHeight - S.y - 4, rz.h + e.clientY - rz.y))); applySz(); });
  const rzEnd = () => { if (rz) { rz = null; root.classList.remove("nq-moving"); mvOff(); saveSz(); savePos(); setTimeout(layout, 30); } };
  RZ.addEventListener("pointerup", rzEnd); RZ.addEventListener("pointercancel", rzEnd);
  const pts = new Map(); let pinch = null;
  const spread = () => { const v = [...pts.values()]; return Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y); };
  card.addEventListener("pointerdown", (e) => { if (e.pointerType !== "touch") return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) pinch = { d: spread(), f: sz.f || 1 }; });
  card.addEventListener("pointermove", (e) => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pinch && pts.size === 2) { sz.f = Math.round(clamp(pinch.f * spread() / pinch.d, 0.7, 2) * 100) / 100; applySz(); } });
  const pEnd = (e) => { pts.delete(e.pointerId); if (pinch && pts.size < 2) { pinch = null; saveSz(); } };
  card.addEventListener("pointerup", pEnd); card.addEventListener("pointercancel", pEnd);
  card.addEventListener("wheel", (e) => { if (!e.ctrlKey) return; e.preventDefault(); sz.f = Math.round(clamp((sz.f || 1) * (e.deltaY < 0 ? 1.08 : 0.93), 0.7, 2) * 100) / 100; applySz(); saveSz(); }, { passive: false });
  addEventListener("resize", () => { if (root.classList.contains("nq-typing")) return; if (sz.w) { sz.w = Math.min(sz.w, innerWidth - 8); sz.h = Math.min(sz.h, innerHeight - 8); applySz(); }
    const { w, h } = cardBox(), b = bounds(w, h); if (S.tx > b.x1 || S.ty > b.y1) placeCard(clamp(S.tx, b.x0, b.x1), clamp(S.ty, b.y0, b.y1)); });

  /* 側邊拖動桿: a scrollbar on the right edge. Drag the thumb (pen or finger) to move through the notebook;
     tap the track to jump. Reads the app's camera through window.__hnqEditor (exposed by build.py). */
  const bar = $("nqBar"), thumb = $("nqThumb"), tip = $("nqTip");
  let ed = null, off = null, drag = null;
  const range = () => { const sl = ed.r.slots; if (!sl.length) return null; const s = ed.cam.scale, Hh = ed.r.size.h, last = sl.at(-1);
    const yMax = Math.min(Hh * 0.3, window.__nqTopY?.() ?? 28), yMin = Math.min(yMax - 1, Hh * 0.8 - (last.y + last.h) * s); return { yMax, yMin, span: Math.max(1, yMax - yMin), H: Hh, content: (last.y + last.h) * s }; };
  const paint = () => { if (!ed) return; const g = range(); const onNow = bar.classList.contains("on"); if (!g || g.content <= g.H * (onNow ? 0.8 : 1.0)) { bar.classList.remove("on"); return; } if (!onNow) bar.classList.add("on");
    const T = (bar.__T && bar.__W === innerWidth + 'x' + innerHeight) ? bar.__T : (bar.__W = innerWidth + 'x' + innerHeight, bar.__T = bar.clientHeight), th = Math.max(44, Math.min(T, T * g.H / (g.content + g.H * 0.6))); const f = clamp((g.yMax - ed.cam.y) / g.span, 0, 1);
    thumb.style.height = th + "px"; thumb.style.transform = `translateY(${(f * (T - th)).toFixed(1)}px)`; { const tt = `${ed.pageIndex + 1} / ${ed.r.slots.length}`; if (tip.__t !== tt) { tip.__t = tt; const i = document.createElement("i"); i.textContent = tt.slice(tt.indexOf(" ")); tip.replaceChildren(tt.split(" ")[0], i); } } }; window.__nqRange = () => ed && range();
  /* 相機用彈簧滑過去（不是線性），停下時沒有頓點 */
  let camAnim = 0, camGo = null; window.__nqCamStop = () => { cancelAnimationFrame(camAnim); const t = camGo; camGo = null; return t; };
  const animCam = (from, to) => { cancelAnimationFrame(camAnim); if (RM || !ed) return;
    /* 跳很遠（例如第 1 頁到第 46 頁）：中間幾十頁一閃而過也看不清楚，卻每一頁都要讀圖、重畫。改從目的地前 1.5 個畫面滑進去 */
    { const far = ed.r.size.h * 1.5, d = to.y - from.y; if (Math.abs(d) > far * 2) from = { x: to.x, scale: to.scale, y: to.y - Math.sign(d) * far }; }
    const C = { x: from.x, y: from.y, s: from.scale, vx: 0, vy: 0, vs: 0 }; let t0 = performance.now();
    const step = (now) => { if (!ed) return; let left = Math.min(0.25, Math.max(0, now - t0) / 1000); t0 = now;
      /* 畫面慢的時候照實際經過的時間走，分小步算；不然每格只前進 0.033 秒，越卡滑越久 */
      while (left > 0) { const dt = Math.min(1 / 60, left); left -= dt;
        C.vx += (190 * (to.x - C.x) - 27 * C.vx) * dt; C.vy += (190 * (to.y - C.y) - 27 * C.vy) * dt; C.vs += (190 * (to.scale - C.s) - 27 * C.vs) * dt; C.x += C.vx * dt; C.y += C.vy * dt; C.s += C.vs * dt; }
      const done = Math.abs(to.x - C.x) < 0.3 && Math.abs(to.y - C.y) < 0.3 && Math.abs(to.scale - C.s) < 0.0005 && Math.abs(C.vy) < 3;
      ed.cam = done ? { ...to } : { scale: C.s, x: C.x, y: C.y }; ed.cameraChanged(); if (done) camGo = null; else camAnim = requestAnimationFrame(step); };
    camGo = { ...to }; ed.cam = { ...from }; ed.cameraChanged(); camAnim = requestAnimationFrame(step); };
  window.__nqCamTo = (to) => { if (!ed) return; if (RM) { ed.cam = { ...to }; ed.cameraChanged(); } else animCam({ ...ed.cam }, to); };
  addEventListener("pointerdown", (e) => { if (!e.target.closest?.("#nqBar")) { cancelAnimationFrame(camAnim); camGo = null; } }, true);
  const camTo = (f, smooth) => { const g = range(); if (!g) return; const from = { ...ed.cam }; const y = g.yMax - clamp(f, 0, 1) * g.span; ed.panBy(0, y - ed.cam.y); if (smooth) animCam(from, { ...ed.cam }); };
  const wrapEd = (e) => { if (!e || e.__nqWrapped) return; e.__nqWrapped = true;
    for (const m of ["goToPage", "fitWidth", "addPage"]) { const orig = e[m]; if (typeof orig !== "function") continue;
      e[m] = function (...a) { const from = { ...this.cam }; const r = orig.apply(this, a); const to = { ...this.cam }; if (from.x !== to.x || from.y !== to.y || from.scale !== to.scale) animCam(from, to); return r; }; } };
  const hook = () => { const e = window.__hnqEditor?.(); if (e === ed) return; off?.(); off = null; ed = e || null; wrapEd(ed);
    if (ed?.events?.on) { const a = ed.events.on("camera", paint), b = ed.events.on("page", paint); off = () => { a(); b(); }; } if (!ed) bar.classList.remove("on"); paint(); };
  setInterval(hook, 600); addEventListener("resize", () => setTimeout(paint, 50));
  const thumbTop = () => { const m = /translateY\(([-\d.]+)px\)/.exec(thumb.style.transform); return m ? +m[1] : 0; };
  /* 防手掌：寫字時手心碰到右邊的捲動條不會把頁面拖走。
     手指只有在「筆離開超過 1.5 秒、接觸面積像手指不像手掌、而且是按在握把上」時才能拖；點軌道跳頁只給筆和滑鼠；拖到一半筆碰到螢幕就停 */
  let penNearT = 0; const notePen = (e) => { if (e.pointerType === "pen") { penNearT = performance.now(); if (drag && drag.touch) { drag = null; bar.classList.remove("drag"); } } };
  addEventListener("pointermove", notePen, true); addEventListener("pointerdown", notePen, true); addEventListener("pointerover", notePen, true);
  bar.addEventListener("pointerdown", (e) => { if (!ed) return;
    const r = bar.getBoundingClientRect(), th = thumb.offsetHeight, t0 = thumbTop(); const onThumb = e.clientY >= r.top + t0 && e.clientY <= r.top + t0 + th;
    if (e.pointerType === "touch") { const palm = (e.width || 0) > 32 || (e.height || 0) > 32; if (!onThumb || palm || performance.now() - penNearT < 1500 || !e.isPrimary) { e.preventDefault(); return; } }
    e.preventDefault(); e.stopPropagation(); bar.setPointerCapture?.(e.pointerId); bar.classList.add("drag");
    drag = { id: e.pointerId, touch: e.pointerType === "touch", grab: onThumb ? e.clientY - (r.top + t0) : th / 2 }; if (!onThumb) camTo((e.clientY - r.top - drag.grab) / Math.max(1, r.height - th), true); });
  bar.addEventListener("pointermove", (e) => { if (!drag || e.pointerId !== drag.id) return; e.preventDefault(); e.stopPropagation(); const r = bar.getBoundingClientRect(), th = thumb.offsetHeight;
    cancelAnimationFrame(camAnim); camTo((e.clientY - r.top - drag.grab) / Math.max(1, r.height - th), false); });
  const dEnd = (e) => { if (drag && e.pointerId === drag.id) { drag = null; bar.classList.remove("drag"); } };
  bar.addEventListener("pointerup", dEnd); bar.addEventListener("pointercancel", dEnd);

  /* AI 對話默認隱藏 */
  const aiBtn = $("nqAI");
  const setAI = (on) => { const was = root.classList.contains("nq-ai"), fl = window.__ntFluid, dk = fl && was !== on && document.querySelector('._dock_l4mik_1'), fb = dk && dk.querySelector("form"), fo = { src: aiBtn, body: fb, stay: true };
    if (fb && !on) fl.close(dk, fo);   /* 要在換 class 之前開始，換了就先藏起來了 */
    root.classList.toggle("nq-ai", on); aiBtn.setAttribute("aria-pressed", on); aiBtn.setAttribute("aria-label", on ? "隱藏 AI 對話" : "顯示 AI 對話");
    if (on && !was) { aiBtn.classList.remove("pulse"); void aiBtn.offsetWidth; aiBtn.classList.add("pulse"); } if (fb && on) { dk.style.setProperty("transition", "none", "important"); if (!fl.open(dk, fo)) dk.style.removeProperty("transition"); }
    setTimeout(layout, 30); };
  aiBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
  /* AI 球：點一下＝開關對話；長按＝放射選單（按住滑到選項放開也可以） */
  let rmSup = false;
  aiBtn.addEventListener("click", () => { if (rmSup) { rmSup = false; return; } setAI(!root.classList.contains("nq-ai")); });
  { const RM2 = document.createElement("div"); RM2.id = "nqRad"; RM2.innerHTML = `<div class="vl"></div><div class="ho"></div>`; document.body.appendChild(RM2); const HO = RM2.querySelector(".ho");
    const RING = document.createElement("div"); RING.id = "nqRing"; document.body.appendChild(RING);
    let hold = 0, open = false, hot = null, startP = null, PN = null, HL = null, anims = [], closing = 0;
    const I = (d) => `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    const items = () => [
      ["ai", "問 AI", I('<path d="M12 3.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5z"/>'), () => setAI(true)],
      ["anim", "動畫", I('<rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="m10 9.2 5 2.8-5 2.8z" fill="currentColor"/>'), () => { const p = LS.pair; if (p && p[1].id !== LS.forId) { LS.forId = p[1].id; toast("Claude 正在做動畫…"); makeLesson(p[0], p[1]); } else if (LS.data) LBtn.onclick(); else toast("先問 AI，再按「動畫」"); }],
      ...(MODE === "quiz" ? [["card", "題目卡", I('<rect x="4" y="4.5" width="16" height="15" rx="3"/><path d="M8 9.5h8M8 13h5"/>'), () => setMin(!card.classList.contains("min"))]] : []),
      ["pages", "頁面總覽", I('<rect x="4" y="4" width="7" height="7" rx="1.6"/><rect x="13" y="4" width="7" height="7" rx="1.6"/><rect x="4" y="13" width="7" height="7" rx="1.6"/><rect x="13" y="13" width="7" height="7" rx="1.6"/>'), () => window.__nqPages?.()],
      ["mode", MODE === "quiz" ? "關出題模式" : "出題模式", I('<path d="M5 12.5 9.5 17 19 7.5"/>'), () => window.__nqSetMode?.(MODE === "quiz" ? "note" : "quiz", true)],
      ["exam", root.classList.contains("nq-exam") ? "交卷" : "計時考試", I('<circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.5 1.5M10 3.5h4"/>'), () => window.__nqExam?.()],
      ["quiet", window.__nqQuiet?.() ? "關安靜批改" : "安靜批改", I('<path d="M5 12.5 9.5 17 19 7.5"/><circle cx="19" cy="18" r="2.2" fill="currentColor" stroke="none"/>'), () => window.__nqQuiet?.(!window.__nqQuiet())],
      ["find", "搜尋", I('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>'), () => window.__nqFind?.()],
      ["snip", "框選截圖", I('<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><circle cx="12" cy="12" r="3"/>'), () => window.__nqSnip?.()],
      ["side", "講義並排", I('<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M12 4.5v15M6.5 9h3M6.5 12h3M14.5 9h3.5"/>'), () => window.__nqSide?.()]].filter((x) => !["anim", "exam", "quiet", "side", "ai", "pages", "mode"].includes(x[0]));
    const EASE_OUT = "cubic-bezier(.28,.4,.1,1)", EASE_IN = "cubic-bezier(.28,.4,.1,1)";
    const geom = () => { const r = aiBtn.getBoundingClientRect(); return { r, cx: r.left + r.width / 2, cy: r.top + r.height / 2, rad: r.width / 2 }; };
    /* 蓄力圈：按住時沿著球繞一圈，滿了就展開；中途放開或移動就消失 */
    /* 按住：球慢慢往下壓（像按下去的按鈕），壓到底就展開；中途放開或移動就彈回 */
    const ringOn = () => aiBtn.classList.add("hold");
    const ringOff = () => aiBtn.classList.remove("hold");
    const show = () => { if (open) return; clearTimeout(closing); anims.forEach((a) => a.cancel()); anims = [];
      const { r, cx, cy } = geom(); const L2 = items(); const ask = L2.find((x) => x[0] === "ai"), rest = L2.filter((x) => x[0] !== "ai");
      const nI = rest.length, want = nI % 4 === 0 || nI === 7 ? 4 : 3, pw = Math.min(want === 4 ? 360 : 296, innerWidth - 24), cols = pw < 250 ? 2 : pw < 330 ? Math.min(3, want) : want; const on = (k) => (k === "quiet" && window.__nqQuiet?.()) || (k === "mode" && MODE === "quiz");
      HO.innerHTML = `<div class="pn"><div class="gd"><div class="hl"></div>${rest.map(([k, t, ic]) => `<button type="button" class="it${on(k) ? " on" : ""}" data-k="${k}"><i>${ic}</i><span>${t}</span></button>`).join("")}</div>${ask ? `<button type="button" class="ask" data-k="ai">${ask[2]}<span>問 AI</span></button>` : ""}</div>`;
      PN = HO.querySelector(".pn"); HL = HO.querySelector(".hl"); PN.style.setProperty("--pw", pw + "px"); PN.style.setProperty("--cols", cols);
      /* 選單右緣對齊球、在球的上方；放不下就放下方 */
      /* 尺寸用算的，不去量（量會逼整頁重排一次，開選單時卡一下） */
      const bsz = getComputedStyle(PN).boxSizing === "border-box" ? 0 : 16, rows = Math.ceil(rest.length / cols), cw = (pw + bsz - 16 - (cols - 1) * 4) / cols, gh = rows * 78 + (rows - 1) * 4;
      const W = pw + bsz, H = 16 + gh + (ask ? 56 : 0); const left = clamp(r.right - W, 8, innerWidth - W - 8); const above = r.top - 12 - H >= 8; const top = above ? r.top - 12 - H : Math.min(innerHeight - H - 8, r.bottom + 12);
      Object.assign(PN.style, { left: left + "px", top: top + "px" }); const ox = cx - left, oy = cy - top; PN.style.setProperty("--ox", ox + "px"); PN.style.setProperty("--oy", oy + "px");
      RM2.style.setProperty("--bx", cx + "px"); RM2.style.setProperty("--by", cy + "px");
      RM2.classList.add("on"); open = true; aiBtn.classList.add("rad"); try { navigator.vibrate?.(14); } catch (e) {}
      if (RM) return;
      /* 一個連貫的動作：整張選單從球的位置長出來（內容跟著一起），帶一點點回彈；選項只是最後輕輕浮上來 */
      const bs = Math.max(0.12, r.width / Math.max(W, H));
      anims.push(PN.animate([{ transform: `scale(${bs})`, opacity: 0 }, { opacity: 1, offset: 0.28 }, { transform: "none", opacity: 1 }], { duration: 460, easing: "cubic-bezier(.28,.4,.1,1)" }));
      [...PN.querySelectorAll(".it,.ask")].forEach((b2, k) => { const row = b2.classList.contains("ask") ? rows : Math.floor(k / cols);
        anims.push(b2.animate([{ opacity: 0.15, transform: "translateY(8px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 280, delay: 20 + (rows - row) * 22, easing: "cubic-bezier(.28,.4,.1,1)", fill: "backwards" })); });
      aiBtn.animate([{ transform: "scale(.86)" }, { transform: "scale(1.06)", offset: 0.45 }, { transform: "scale(1)" }], { duration: 420, easing: "cubic-bezier(.28,.4,.1,1)" }); };
    const hide = (then) => { if (!open) return; open = false; const P = PN; hot = null; aiBtn.classList.remove("rad"); RM2.classList.remove("on");
      const done = () => { if (!open && P && HO.contains(P)) HO.innerHTML = ""; };
      if (RM || !P) { done(); then?.(); return; } anims.forEach((x) => x.cancel()); anims = []; const { r } = geom(); const bs = r.width / Math.max(P.offsetWidth, P.offsetHeight);

      /* 收回：整張縮回球裡 */
      const a = P.animate([{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.45 }, { transform: `scale(${bs})`, opacity: 0 }], { duration: 230, easing: "cubic-bezier(.28,.4,.1,1)", fill: "forwards" });
      a.onfinish = () => done();
      clearTimeout(closing); closing = setTimeout(done, 480); if (then) setTimeout(then, 180); };
    const run = (k) => { const it = items().find((x) => x[0] === k); const b2 = PN?.querySelector(`[data-k="${k}"]`); b2?.classList.add("pr"); mark(k); setTimeout(() => hide(() => it && it[3]()), 80); };
    const hitAt = (x, y) => { const el = document.elementFromPoint(x, y)?.closest?.("#nqRad [data-k]"); return el ? el.dataset.k : null; };
    /* 選取色塊在選項之間滑動，不是一格一格跳 */
    const mark = (k) => { if (k === hot || !PN) return; hot = k; const b2 = k && PN.querySelector(`[data-k="${k}"]`); PN.querySelectorAll("[data-k]").forEach((x) => x.classList.toggle("hot", x === b2));
      if (!b2 || !b2.classList.contains("it")) { HL.style.opacity = 0; HL._p = null; } else { const first = HL.style.opacity !== "1"; HL.style.width = b2.offsetWidth + "px"; HL.style.height = b2.offsetHeight + "px"; const to = [b2.offsetLeft, b2.offsetTop], fr = HL._p; HL._p = to; HL.style.transform = `translate(${to[0]}px,${to[1]}px)`;
        if (!first && fr && !RM) { const dx = to[0] - fr[0], dy = to[1] - fr[1]; const sx = 1 + Math.min(0.35, Math.abs(dx) / 260), sy = 1 + Math.min(0.35, Math.abs(dy) / 260); HL._a?.cancel(); HL._a = HL.animate([{ transform: `translate(${fr[0]}px,${fr[1]}px)` }, { transform: `translate(${fr[0] + dx * 0.55}px,${fr[1] + dy * 0.55}px) scale(${sx / Math.sqrt(sy)},${sy / Math.sqrt(sx)})`, offset: 0.4 }, { transform: `translate(${to[0] + dx * 0.04}px,${to[1] + dy * 0.04}px) scale(${1 / Math.sqrt(sx)},${1 / Math.sqrt(sy)})`, offset: 0.75 }, { transform: `translate(${to[0]}px,${to[1]}px)` }], { duration: 380, easing: "cubic-bezier(.28,.4,.1,1)" }); }
        else if (first && !RM) HL.animate([{ transform: `translate(${to[0]}px,${to[1]}px) scale(.6)`, opacity: 0 }, { transform: `translate(${to[0]}px,${to[1]}px) scale(1.06)`, opacity: 1, offset: 0.6 }, { transform: `translate(${to[0]}px,${to[1]}px)`, opacity: 1 }], { duration: 300, easing: "ease-out" }); HL.style.opacity = 1; }
      if (k) try { navigator.vibrate?.(6); } catch (e) {} };
    aiBtn.addEventListener("pointerdown", (e) => { if (open || 1) return; startP = { x: e.clientX, y: e.clientY, id: e.pointerId }; clearTimeout(hold); const ring = setTimeout(ringOn, 110); hold = setTimeout(() => { clearTimeout(ring); ringOff(); rmSup = true; show(); try { aiBtn.setPointerCapture(e.pointerId); } catch (e2) {} }, 380); aiBtn._ringT = ring; });
    const cancelHold = () => { clearTimeout(hold); clearTimeout(aiBtn._ringT); ringOff(); };
    aiBtn.addEventListener("pointermove", (e) => { if (!startP || e.pointerId !== startP.id) return; if (!open && Math.hypot(e.clientX - startP.x, e.clientY - startP.y) > 14) cancelHold(); if (open) mark(hitAt(e.clientX, e.clientY)); });
    const up = (e) => { cancelHold(); if (!startP || e.pointerId !== startP.id) return; startP = null; if (open && hot) run(hot); };
    aiBtn.addEventListener("pointerup", up); aiBtn.addEventListener("pointercancel", () => { cancelHold(); startP = null; });
    aiBtn.addEventListener("contextmenu", (e) => e.preventDefault());
    aiBtn.addEventListener("click", (e) => { if (open && !rmSup) { e.stopImmediatePropagation(); hide(); } }, true);
    RM2.addEventListener("pointerover", (e) => { if (e.pointerType !== "touch") mark(e.target.closest?.("[data-k]")?.dataset.k || null); });
    RM2.addEventListener("pointerdown", (e) => { const b2 = e.target.closest("[data-k]"); if (b2) mark(b2.dataset.k); });
    RM2.addEventListener("click", (e) => { const b2 = e.target.closest("[data-k]"); if (b2) run(b2.dataset.k); else if (!e.target.closest(".pn")) hide(); });
    ["pointerdown", "pointerup", "touchstart"].forEach((t) => RM2.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
    document.addEventListener("pointerdown", (e) => { if (open && !e.target.closest?.("#nqRad,#nqAI")) hide(); }, true);
    addEventListener("resize", () => open && hide());
    window.__nqRadial = (on) => (on === false ? hide() : show()); window.__nqRadialOpen = () => open; }

  /* 發光回答：AI 筆 / 圈起來算 answers show in a glowing bubble near where the pen last lifted, even with the chat hidden;
     by default only the result (the number) is shown, 「完整」 shows the whole answer. A typed question opens the chat as before. */
  const glow = $("nqGlow"), gNum = $("ngNum"), gTxt = $("ngTxt"); let penAt = null, lastSeen = -1, glowFull = false, glowPinned = null;
  addEventListener("pointerup", (e) => { if (e.pointerType === "pen" || e.pointerType === "mouse") penAt = { x: e.clientX, y: e.clientY }; }, true);
  const UNIT = "(?:\\s*(?:[A-Za-zμΩω°%][A-Za-zμΩω°%²³⁻¹·/]*(?:\\^-?\\d)?(?:\\s*[·/]\\s*[A-Za-z²³⁻¹]+(?:\\^-?\\d)?)*))?";
  const NUM = "[-−+]?\\d+(?:[.,]\\d+)?(?:\\s*[×x*]\\s*10\\s*(?:\\^\\s*[-−]?\\d+|[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+))?";
  const supX = (t) => t && t.replace(/\^(-?)(\d)/g, (m, n, d) => (n ? "⁻" : "") + "⁰¹²³⁴⁵⁶⁷⁸⁹"[+d]);
  const numOf = (text) => supX(numOf0(text));
  const numOf0 = (text) => { const lines = String(text || "").split(/\n/).map((l) => l.trim()).filter(Boolean);
    const pick = (l) => { const tail = l.split(/[=≈＝：:]/).pop().trim().replace(/[。．.，,]+$/, ""); if (tail && !/^[-−+]?\d/.test(tail) && tail.length <= 32) return tail; const m = tail.match(new RegExp(NUM + UNIT)) || l.match(new RegExp(NUM + UNIT)); return m ? m[0].trim() : null; };
    const k = [...lines].reverse().find((l) => /答案|結果|所以|≈|=/.test(l) && /\d/.test(l)) || [...lines].reverse().find((l) => /\d/.test(l));
    const got = k ? pick(k) : null; if (got) return got; const al = [...lines].reverse().find((l) => /答案|所以|結論/.test(l)); const tl = al && al.split(/[=≈＝：:]/).pop().trim().replace(/[。．.]+$/, ""); return tl && tl.length <= 32 ? tl : null; };
  const placeGlow = () => { const W = innerWidth, Hh = innerHeight, w = glow.offsetWidth || 320, h = glow.offsetHeight || 90; const p = penAt || { x: W / 2, y: Hh / 3 };
    let x = clamp(p.x + 18, 8, W - 40 - w), y = clamp(p.y - h - 18, 8, Hh - 8 - h); if (y < 70) y = clamp(p.y + 24, 8, Hh - 8 - h);
    glow.style.transformOrigin = `${clamp(p.x - x, 0, w)}px ${clamp(p.y - y, 0, h)}px`; glow.style.left = x + "px"; glow.style.top = y + "px"; };
  const renderGlow = (turn, busy) => { const t = (turn && turn.text) || ""; const wasBusy = glow.classList.contains("busy"); glow.classList.toggle("busy", busy && !t);
    const n = numOf(t), full = glowFull || !!t && !n; glow.classList.toggle("full", full); $("ngMode").hidden = !n; $("ngMode").style.display = n ? "" : "none"; gNum.textContent = busy && !t ? "老師在看…" : full ? (n ? "答案：" + n : "") : n;
    gTxt.textContent = t; $("ngMode").textContent = glowFull ? "只看數字" : "完整";
    if (wasBusy && !(busy && !t)) anim(gNum, [{ opacity: 0, transform: "translateY(6px) scale(.96)" }, { opacity: 1, transform: "none" }]); };
  $("ngMode").onclick = () => { glowFull = !glowFull; const st = window.__hnqAsk?.get(); renderGlow(st?.turns.find((x) => x.id === glowPinned), st?.busy); setTimeout(layout, 30); };
  $("ngX").onclick = () => glow.classList.remove("on");
  ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "wheel"].forEach((t) => glow.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
  const onAsk = () => { const st = window.__hnqAsk.get(), turns = st.turns || []; const lastUser = [...turns].reverse().find((x) => x.role === "user"); if (!lastUser) return;
    const pen = lastUser.attachment === "region" || lastUser.attachment === "circle"; const reply = turns[turns.indexOf(lastUser) + 1];
    if (lastUser.id !== lastSeen) { lastSeen = lastUser.id; if (pen) { glowPinned = reply?.id ?? null; glowFull = false; renderGlow(reply, true); placeGlow(); glow.classList.add("on"); } else setAI(true); }
    else if (pen && reply && reply.id === glowPinned) { renderGlow(reply, st.busy); if (!st.busy) setTimeout(layout, 30); }
    /* 回答完才做動畫：打字提問或整頁解題的回答完整出來後，右邊跑出黑板動畫 */
    if (!pen && reply && !st.busy && !reply.cut && (reply.text || "").trim().length > 40 && reply.id !== LS.forId) { LS.pair = [lastUser, reply]; } };
  /* 題目給 AI：typed questions / page solves (not AI 筆) carry the card's current question; the reference answer is only for checking */
  window.__hnqQ = () => { if (MODE !== "quiz" && card.hidden) return ""; try { const st = window.__hnqAsk?.get(); const lu = st && [...st.turns].reverse().find((x) => x.role === "user");
    if (lu && (lu.attachment === "region" || lu.attachment === "circle")) return "";
    const detail = "\n\n【這次的回答方式】使用者在下方對話框送出的問題（打字或整頁解題），請用最詳細、最完整的方式回答，不受上面「回答精簡」的限制："
      + "先說題目在問什麼、已知與所求；再說要用什麼觀念、為什麼用它；接著一步一步推導，每一步都寫出算式和這一步的原因，數值計算要精確（可用 calculate 工具）；"
      + "最後寫答案（含單位）、驗算、常見錯誤，以及同類題怎麼辨識、怎麼舉一反三。"
      + "\n【排版規則，App 會把它排成彩色區塊】用「## 標題」分段，標題依序用：## 已知與所求、## 觀念、## 解題步驟、## 答案、## 驗算、## 易錯、## 舉一反三（不需要的段落可省略）。"
      + "步驟用 1. 2. 3. 編號，重點用 **粗體**。數學式一律用 LaTeX 包在 $...$ 裡（例如 $\\frac{1}{2}mv^2$、$x^2$、$\\sqrt{2gh}$、$\\mu_k$），重要的算式獨立一行用 $$...$$。"
      + "「## 答案」段第一行寫「答案：$...$」。這條規則優先於上面「不要使用 LaTeX」的說明。回答完後 App 可能會另外做動畫，文字裡不用畫圖。";
    const it = items[i]; if (!it) return detail;
    return detail + `\n\n【使用者正在練習的題目（題目卡第 ${i + 1} 題，${it.tag || ""}）】\n${it.q || ""}` + (it.a ? `\n【參考答案，只用來判斷使用者寫得對不對；除非使用者要求，不要直接說出最終答案】\n${it.a}` : "")
      + "\n使用者的問題或手寫內容多半跟這題有關，請對照這題回答。"; } catch (e) { return ""; } };
  /* tool schemas: Claude refuses an inputSchema nested deeper than 8 or larger than 4 KB; shrink step by step until both hold */
  const clampSchema = (node, depth, lim) => { if (Array.isArray(node)) return depth >= lim ? node.filter((x) => typeof x !== "object") : node.map((x) => clampSchema(x, depth + 1, lim));
    if (!node || typeof node !== "object") return node;
    if (depth >= lim) { const o = {}; for (const k of ["type", "description"]) if (typeof node[k] === "string") o[k] = node[k]; return o; }
    const o = {}; for (const [k, v] of Object.entries(node)) o[k] = clampSchema(v, depth + 1, lim); return o; };
  const noDesc = (node, depth, keepTop) => { if (Array.isArray(node)) return node.map((x) => noDesc(x, depth + 1, keepTop)); if (!node || typeof node !== "object") return node;
    const o = {}; for (const [k, v] of Object.entries(node)) { if (k === "description" && depth > keepTop) continue; o[k] = noDesc(v, depth + 1, keepTop); } return o; };
  const bytes = (x) => new TextEncoder().encode(JSON.stringify(x)).length;
  const fitSchema = (sc) => { for (const lim of [6, 5, 4, 3]) { const a = clampSchema(sc, 1, lim); if (bytes(a) <= 3800) return a; for (const keep of [3, 1]) { const b = noDesc(a, 1, keep); if (bytes(b) <= 3800) return b; } }
    return { type: "object", additionalProperties: true }; };
  window.__hnqTools = (tools) => tools.map((t) => (t && t.inputSchema ? { ...t, inputSchema: fitSchema(t.inputSchema) } : t));
  const hookAsk = () => { if (window.__hnqAsk && !hookAsk.done) { hookAsk.done = true; window.__hnqAsk.subscribe(onAsk); } }; setInterval(hookAsk, 700); hookAsk();


  /* ── 可拖曳的彈簧物件（動畫面板、問 Claude 對話框共用） ── */
  function mover(el, opt) {
    const M = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, r: 0, vr: 0, tr: 0, s: 1, vs: 0, ts: 1, follow: false, raf: 0, t0: 0, lm: 0, g: null };
    const paint = () => { el.style.translate = `${M.x.toFixed(1)}px ${M.y.toFixed(1)}px`; el.style.rotate = Math.abs(M.r) < 0.01 ? "" : M.r.toFixed(3) + "deg"; el.style.scale = Math.abs(M.s - 1) < 0.0005 ? "" : M.s.toFixed(4); };
    const tick = (now) => { const dt = Math.min(0.033, Math.max(0.001, (now - M.t0) / 1000)); M.t0 = now;
      if (M.follow) { if (now - M.lm > 40) { M.vx *= 0.82; M.vy *= 0.82; } M.tr = opt.tilt === false ? 0 : clamp(M.vx * 0.0018, -2.4, 2.4); }
      else { M.vx += (280 * (M.tx - M.x) - 29 * M.vx) * dt; M.vy += (280 * (M.ty - M.y) - 29 * M.vy) * dt; M.x += M.vx * dt; M.y += M.vy * dt; }
      M.vr += (260 * (M.tr - M.r) - 17 * M.vr) * dt; M.r += M.vr * dt; M.vs += (320 * (M.ts - M.s) - 22 * M.vs) * dt; M.s += M.vs * dt; paint();
      if (!M.follow && Math.abs(M.tx - M.x) < 0.25 && Math.abs(M.ty - M.y) < 0.25 && Math.hypot(M.vx, M.vy) < 4 && Math.abs(M.tr - M.r) < 0.01 && Math.abs(M.vr) < 0.08 && Math.abs(M.ts - M.s) < 0.0005 && Math.abs(M.vs) < 0.005) {
        M.x = M.tx; M.y = M.ty; M.r = M.tr; M.s = M.ts; M.vx = M.vy = M.vr = M.vs = 0; paint(); M.raf = 0; opt.settle && opt.settle(); return; }
      M.raf = requestAnimationFrame(tick); };
    const kick = () => { if (RM && !M.follow) { M.x = M.tx; M.y = M.ty; M.r = M.tr; M.s = M.ts; paint(); return; } if (!M.raf) { M.t0 = performance.now(); M.raf = requestAnimationFrame(tick); } };
    M.set = (x, y) => { M.x = M.tx = x; M.y = M.ty = y; M.vx = M.vy = 0; paint(); };
    M.to = (x, y) => { M.tx = x; M.ty = y; if (!M.follow) kick(); };
    M.down = (e, cap) => { M.g = { id: e.pointerId, gx: e.clientX - M.x, gy: e.clientY - M.y, t: performance.now() }; try { cap.setPointerCapture(e.pointerId); } catch (_) {}
      M.follow = true; M.vx = M.vy = 0; M.ts = opt.lift ?? 1.02; opt.start && opt.start(); kick(); };
    M.move = (e) => { if (!M.g || e.pointerId !== M.g.id) return false; const now = performance.now(), dt = Math.max(0.004, (now - M.g.t) / 1000); M.g.t = now;
      const b = opt.bounds(true), x = clamp(e.clientX - M.g.gx, b.x0, b.x1), y = clamp(e.clientY - M.g.gy, b.y0, b.y1);
      M.vx = M.vx * 0.55 + ((x - M.x) / dt) * 0.45; M.vy = M.vy * 0.55 + ((y - M.y) / dt) * 0.45; M.x = M.tx = x; M.y = M.ty = y; M.lm = now; kick(); return true; };
    M.up = (e) => { if (!M.g || (e && e.pointerId !== M.g.id)) return; M.g = null; M.follow = false; const b = opt.bounds(false);
      M.tx = clamp(M.x + clamp(M.vx, -2400, 2400) * 0.11, b.x0, b.x1); M.ty = clamp(M.y + clamp(M.vy, -2400, 2400) * 0.11, b.y0, b.y1); M.tr = 0; M.ts = 1; opt.end && opt.end(); kick(); };
    return M; }

  /* ── 動畫講解：回答完成後，Claude 先判斷這題需不需要動畫；需要時寫出「場景腳本」，在右邊用 3Blue1Brown 風格（黑底、圖形與向量直接動）播放 ── */
  const LP = $("nqLesson"), LBtn = $("nqLBtn"), SVGN = "http://www.w3.org/2000/svg", stage = $("nlSvg");
  const LS = { data: null, si: -1, playing: false, tok: 0, raf: 0, wait: 0, voice: store.get("nq:lvoice") === "1", auto: false, pair: null, forId: null, req: 0, last: null, objs: {} };
  ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "wheel"].forEach((t) => { LP.addEventListener(t, (e) => e.stopPropagation(), { passive: true }); LBtn.addEventListener(t, (e) => e.stopPropagation(), { passive: true }); });
  const lpBounds = (loose) => { const w = LP.offsetWidth, h = LP.offsetHeight; return loose ? { x0: 4 - w * 0.4, x1: innerWidth - 80, y0: 4, y1: innerHeight - 50 } : { x0: 8, x1: Math.max(8, innerWidth - 34 - w), y0: 8, y1: Math.max(8, innerHeight - 8 - h) }; };
  const LM = mover(LP, { bounds: lpBounds, start: () => { LP.classList.add("lift"); root.classList.add("nq-moving"); }, end: () => { LP.classList.remove("lift"); store.set("nq:lpos", JSON.stringify([Math.round(LM.tx), Math.round(LM.ty)])); }, settle: () => { root.classList.remove("nq-moving"); setTimeout(layout, 30); } });
  const lpHome = () => { const p = (() => { try { return JSON.parse(store.get("nq:lpos") || "null"); } catch (e) { return null; } })(), b = lpBounds(false);
    if (p) return [clamp(p[0], b.x0, b.x1), clamp(p[1], b.y0, b.y1)];
    const tool = rectOf(q('nav[aria-label="工具列"]')); return [b.x1, clamp(tool && tool.r > innerWidth - 520 ? tool.b + 10 : 16, b.y0, b.y1)]; };
  const nlH = $("nlH");
  nlH.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; LM.down(e, nlH); });
  nlH.addEventListener("pointermove", (e) => LM.move(e)); nlH.addEventListener("pointerup", (e) => LM.up(e)); nlH.addEventListener("pointercancel", (e) => LM.up(e));
  nlH.addEventListener("dblclick", (e) => { if (!e.target.closest("button")) lpMin(!LP.classList.contains("min")); });
  function lpOpen() { if (!LP.hidden) return; LP.hidden = false; LBtn.hidden = true; const [x, y] = lpHome(); LM.set(x + 48, y); LM.to(x, y);
    anim(LP, [{ opacity: 0, transform: "scale(.92)" }, { opacity: 1, transform: "none" }]); setTimeout(layout, SP.d * 1000); }
  function lpClose() { lStop(); const a = anim(LP, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.92) translateX(24px)" }], { spring: "soft", k: 0.6 });
    const fin = () => { LP.hidden = true; if (LS.data) LBtn.hidden = false; setTimeout(layout, 30); }; a ? (a.onfinish = fin) : fin(); }
  function lpMin(m) { const a = LP.getBoundingClientRect(); LP.classList.toggle("min", m); const bh = LP.offsetHeight; anim(LP, [{ height: a.height + "px" }, { height: bh + "px" }]); $("nlMin").setAttribute("aria-label", m ? "展開" : "收起"); setTimeout(layout, SP.d * 1000); }
  $("nlX").onclick = lpClose; $("nlMin").onclick = () => lpMin(!LP.classList.contains("min"));
  let lbT = 0; function lbReady(on) { clearTimeout(lbT); LBtn.classList.toggle("ready", !!on); if (on) { LBtn.classList.remove("pop"); void LBtn.offsetWidth; LBtn.classList.add("pop"); lbT = setTimeout(() => LBtn.classList.remove("ready"), 10000); } }
  LBtn.onclick = () => { if (!LS.data) return; lbReady(false); lpOpen(); lPlay(true); };
  const autoUI = () => $("nlAuto").setAttribute("aria-pressed", String(LS.auto));
  $("nlAuto").onclick = () => { LS.auto = !LS.auto; store.set("nq:lauto", LS.auto ? "1" : "0"); autoUI(); toast(LS.auto ? "回答完由 Claude 判斷要不要做動畫" : "已關閉自動動畫"); };
  autoUI();
  const PLAY = '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>', PAUSE = '<rect x="6.5" y="5.5" width="3.8" height="13" rx="1.2" fill="currentColor"/><rect x="13.7" y="5.5" width="3.8" height="13" rx="1.2" fill="currentColor"/>';
  const setPlaying = (p) => { LS.playing = p; $("nlPlayIc").innerHTML = p ? PAUSE : PLAY; $("nlPlay").setAttribute("aria-label", p ? "暫停" : "播放"); };
  setPlaying(false);

  const LPROMPT = (qText, qCard, ans) => `你是像 3Blue1Brown 一樣用動畫講觀念的老師。下面這題一定要做成動畫（每一題都要，不可以回 {"animate": false}）：
- 有運動、力、向量、能量轉換、圖形、函數變化、面積、幾何、守恆前後對比時，直接讓圖形動起來講。
- 就算是定義、單純計算或文字說明，也要找一個能「看」的方式：數線、長條比大小、單位換算的方塊、算式一步一步 transform、關鍵字變成符號。

只回覆 JSON（不要其他文字）：
{"animate": true, "title": "最多 14 字", "objects": {...}, "scenes": [...]}

畫布 640×360，黑色背景，座標左上 (0,0)、右下 (640,360)。風格：直觀、乾淨、少字，讓圖形自己動來說明；字只當標籤。

objects：以 id 為鍵，每個物件一開始看不見，要用動作讓它出現。欄位：
- {"type":"axes","at":[x,y],"w":寬,"h":高,"x":[xmin,xmax],"y":[ymin,ymax],"xlabel":"t","ylabel":"v"}
- {"type":"plot","on":"axes的id","expr":"x 的式子，例如 2*x^2 - 3*sin(x)","from":數,"to":數}
- {"type":"area","on":"axes的id","expr":"...","from":數,"to":數}（曲線下面積）
- {"type":"line"或"arrow","from":[x,y],"to":[x,y]}
- {"type":"dot","at":[x,y]}　{"type":"circle","at":[x,y],"r":半徑}
- {"type":"rect","at":[左上x,左上y],"w":寬,"h":高}
- {"type":"polygon","points":[[x,y],...]}
- {"type":"wire","points":[[x,y],...]}：折線（導線、流程線），會沿著路徑畫出來
- {"type":"gate","kind":"and|or|not|nand|nor|xor|xnor|buf","at":[中心x,中心y],"w":60,"inputs":2}：邏輯閘（左邊是輸入腳、右邊是輸出腳，腳長 14）
- {"type":"wave","bits":"0110100","at":[左上x,左上y],"w":寬,"h":高}：數位波形（時序圖），1 在上、0 在下
- {"type":"path","d":"SVG 路徑"}：其他形狀（例如電阻鋸齒、半圓）
- {"type":"text","at":[x,y],"text":"文字","size":22,"anchor":"start|middle|end"}：數學一律用 LaTeX 包在 $...$ 裡，會排成真正的數學式（例如 "$F\\cos\\theta$"、"$W=\\frac{1}{2}mv^2$"、"速率 $v=\\sqrt{2gh}$"；JSON 裡反斜線要寫兩個）；"math":true 表示整段都是 LaTeX（不用加 $）。text 裡可以放 {v} 讓 count 改成數字，或放 {參數名} 顯示參數目前的值。
共通欄位："color"（blue、teal、green、yellow、gold、red、maroon、purple、pink、orange、white、grey）、"fill"（顏色名，填滿用，預設不填）、"opacity"、"width"（線寬，預設 3）。
物件有 "on":"axes的id" 時，at、from、to、points 都用那組座標軸的數學座標（例如 [2, 4.5]）。

scenes：3 到 7 段，每段 {"say":"這段在說什麼（1–2 句口語，繁體中文）","actions":[...]}。動作依序播放；加 "with":true 表示和上一個動作同時開始。"dur" 秒數可省略。動作：
- {"do":"create","id":"..."}：把線條畫出來；文字和數學式會像 3b1b 的 Write 一樣，一筆一筆先描邊再填色
- {"do":"transform","id":"舊式子","to":"新式子"}：舊式子變成新式子（推導下一步時用，新式子要先定義好、不用先 create）
- {"do":"fade_in"|"fade_out","id":"..."}
- {"do":"move","id":"...","to":[x,y]}（把物件中心移到該點）或 "by":[dx,dy]
- {"do":"along","id":"...","path":"plot/line/circle 的 id"}（沿著路徑走）
- {"do":"rotate","id":"...","angle":度數,"about":[x,y]}（可省略 about）
- {"do":"scale","id":"...","s":倍數}
- {"do":"morph","id":"...","to":{"from":[x,y],"to":[x,y],"at":[x,y],"r":數,"w":數,"h":數,"expr":"新式子"}}（改形狀、長度、位置或函數，平滑變過去）
- {"do":"color","id":"...","color":"yellow"}
- {"do":"indicate","id":"..."}（閃一下強調）
- {"do":"count","id":"文字id","from":0,"to":10.4,"digits":1}
- {"do":"wait","dur":1}
最多 24 個物件、每段最多 8 個動作。數值要和解答一致。所有東西盡量放在 640×360 裡面（超出時畫面會自動縮放，使用者也能拖曳、縮放觀看）。
互動參數（可省略，最多 3 個）："params":{"theta":{"min":0,"max":90,"value":37,"step":1,"label":"$\\theta$","digits":0}}。播完後使用者可以拖滑桿改變參數；任何數字欄位都可以寫成用參數的式子字串，例如 "to":["200+120*cos(theta*pi/180)","240-120*sin(theta*pi/180)"]，plot 的 expr 也可以用參數（例如 "a*x^2"），text 可用 {theta}。適合讓學生自己拖拖看的量（角度、質量、初速、係數）才加。
3b1b 風格：一次只出現一個新概念；方程式用 Write 寫出、用 transform 推下一步；同一個量從頭到尾用同一個顏色；用 indicate 點出重點；讓圖形自己動來說明，字越少越好。
不只物理和數學，任何科目都要做：
- 數位邏輯：用 gate 和 wire 畫電路；輸入 0／1 寫在腳邊，訊號流過時把導線 color 成 yellow（1）或 grey（0），閘的輸出用 count 或 transform 顯示；真值表用 rect 格子＋text，一列一列 indicate；卡諾圖用 rect 格子，圈組合時用 rect（fill）fade_in；時序圖用 wave，一個 clock 一段 move 指標線；布林式化簡用 transform 一步一步變。
- 電路：電阻用 path 鋸齒、電流用沿 wire 走的 dot（along）。
- 程式、流程：rect 方塊＋arrow，用 indicate 依序走過。
例：向量分解可以畫 F 箭頭，再同時 create 它的水平、垂直分量虛線箭頭並標 F cosθ、F sinθ；能量轉換可以用兩個長條 rect 互相 morph 高度。

【學生的問題】
${qText || "（空白送出：請 Claude 看整頁解題）"}
${qCard ? "\n【題目卡上的題目】\n" + qCard + "\n" : ""}
【剛才的詳細解答】
${ans}`;

  async function makeLesson(userTurn, reply) {
    const my = ++LS.req; LS.last = { userTurn, reply }; LBtn.classList.add("busy"); edgeOn("lesson", true); setTimeout(() => { if (LS.req === my) edgeOn("lesson", false); }, 90000); LBtn.hidden = false; lbReady(false); LBtn.title = "Claude 正在做動畫…";
    try {
      const smp = await window.claude?.use?.("sample"); if (!smp || typeof smp.json !== "function") throw new Error("這裡不能使用 Claude");
      const it = items[i]; const qc = it ? (it.q || "") + (it.a ? "\n（參考答案：" + it.a + "）" : "") : "";
      const out = await smp.json(LPROMPT((userTurn.text || "").slice(0, 1500), qc.slice(0, 1500), String(reply.text).slice(0, 6000)), {});
      if (my !== LS.req) return; LBtn.classList.remove("busy"); edgeOn("lesson", false);
      if (out && out.animate === false && !out.scenes) throw new Error("沒有回傳動畫");
      const L = cleanScript(out); if (!L) throw new Error("動畫腳本不完整");
      if (needMath(L)) await nqMath(); if (my !== LS.req) return; lStop(); LS.data = L; LP.classList.remove("wait", "err"); lBuild(); LBtn.title = "動畫做好了，點一下播放";
      /* 不自動跳出來：右下角的動畫鈕亮起來等你點；10 秒沒點就慢慢暗下來，之後隨時都能點開 */
      if (!LP.hidden) { if (LP.classList.contains("min")) lpMin(false); setTimeout(() => lPlay(true), RM ? 0 : 350); } else lbReady(true);
    } catch (e) { if (my !== LS.req) return; LBtn.classList.remove("busy"); edgeOn("lesson", false); LBtn.hidden = !LS.data; console.warn("動畫沒有做成功", e); }
  }
  $("nlRetry").onclick = () => LS.last && makeLesson(LS.last.userTurn, LS.last.reply);

  /* 腳本檢查：只收認得的型別、數字、顏色；文字只當純文字 */
  const COL = { blue: "#58C4DD", teal: "#5CD0B3", green: "#83C167", yellow: "#FFFF00", gold: "#F0AC5F", red: "#FC6255", maroon: "#C55F73", purple: "#9A72AC", pink: "#D147BD", orange: "#FF862F", white: "#FFFFFF", grey: "#888888", gray: "#888888", black: "#000000" };
  const col = (c, d) => { if (typeof c !== "string") return d; const k = c.toLowerCase().replace(/_[a-e]$/, ""); return COL[k] || (/^#[0-9a-f]{3,8}$/i.test(c) ? c : d); };
  const ENV = {}, exprCache = new Map();
  const evalS = (v) => { let f = exprCache.get(v); if (f === undefined) { f = compile(v); exprCache.set(v, f); } try { return f ? f(0) : NaN; } catch (e) { return NaN; } };
  const num = (v, d = 0) => { if (typeof v === "number" && isFinite(v)) return v; if (typeof v === "string" && v.trim() !== "") { if (isFinite(+v)) return +v; const r = evalS(v); return isFinite(r) ? r : d; } return d; };
  const pt = (a) => (Array.isArray(a) && a.length >= 2 ? [num(a[0]), num(a[1])] : null);
  const TYPES = new Set(["axes", "plot", "area", "line", "arrow", "dot", "circle", "rect", "polygon", "text", "path", "wire", "gate", "wave"]);
  const DOS = new Set(["create", "fade_in", "fade_out", "move", "along", "rotate", "scale", "morph", "color", "indicate", "count", "wait", "transform"]);
  function cleanScript(o) {
    if (!o || typeof o !== "object" || !o.objects || !Array.isArray(o.scenes)) return null;
    const objs = {}; let n = 0;
    for (const [id, v] of Object.entries(o.objects)) { if (n >= 30 || !v || !TYPES.has(v.type)) continue; objs[String(id).slice(0, 40)] = v; n++; }
    const scenes = o.scenes.filter((s) => s && Array.isArray(s.actions)).slice(0, 9).map((s) => ({ say: String(s.say || "").slice(0, 300),
      actions: s.actions.filter((a) => a && DOS.has(a.do) && (a.do === "wait" || objs[a.id])).slice(0, 12) })).filter((s) => s.actions.length || s.say);
    const params = {}; const RES = new Set(["x", "t", "pi", "e", "sin", "cos", "tan", "asin", "acos", "atan", "sqrt", "exp", "ln", "log", "abs", "floor", "sinh", "cosh", "tanh"]);
    if (o.params && typeof o.params === "object") for (const [k, v] of Object.entries(o.params).slice(0, 4)) { if (!/^[a-zA-Z_]\w{0,15}$/.test(k) || RES.has(k.toLowerCase()) || !v || typeof v !== "object") continue;
      const mn = num(v.min, 0), mx = num(v.max, 1); if (!(mx > mn)) continue; params[k] = { min: mn, max: mx, value: clamp(num(v.value, mn), mn, mx), step: num(v.step, (mx - mn) / 100) || (mx - mn) / 100, label: String(v.label || k).slice(0, 20), digits: clamp(num(v.digits, 1), 0, 4) }; }
    return n && scenes.length ? { title: String(o.title || "動畫").slice(0, 24), objects: objs, scenes, params } : null; }

  /* 安全的數學式：+ − × ÷ ^、括號、sin cos tan asin acos atan sqrt exp ln log abs、pi、e、變數 x */
  function compile(src) {
    const s = String(src || "").replace(/\s+/g, "").replace(/[×·]/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/π/g, "pi").replace(/θ/g, "theta").replace(/α/g, "alpha").replace(/β/g, "beta").replace(/ω/g, "omega").replace(/φ/g, "phi").replace(/²/g, "^2").replace(/³/g, "^3").slice(0, 200); let p = 0;
    const F = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sqrt: Math.sqrt, exp: Math.exp, ln: Math.log, log: Math.log10, abs: Math.abs, floor: Math.floor, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh };
    const peek = () => s[p];
    const expr = () => { let a = term(); while (peek() === "+" || peek() === "-") { const op = s[p++], b = term(), l = a; a = op === "+" ? (x) => l(x) + b(x) : (x) => l(x) - b(x); } return a; };
    const term = () => { let a = unary(); for (;;) { const c = peek(); if (c === "*" || c === "/") { p++; const b = unary(), l = a; a = c === "*" ? (x) => l(x) * b(x) : (x) => l(x) / b(x); } else if (c && /[0-9a-z(.]/i.test(c)) { const b = unary(), l = a; a = (x) => l(x) * b(x); } else return a; } };
    const unary = () => { if (peek() === "-") { p++; const a = unary(); return (x) => -a(x); } if (peek() === "+") { p++; return unary(); } return power(); };
    const power = () => { const a = prim(); if (peek() === "^") { p++; const b = unary(); return (x) => Math.pow(a(x), b(x)); } return a; };
    const prim = () => { const c = peek();
      if (c === "(") { p++; const a = expr(); if (peek() === ")") p++; return a; }
      const m = /^(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i.exec(s.slice(p)); if (m) { p += m[0].length; const v = +m[0]; return () => v; }
      const w = /^[a-z]+/i.exec(s.slice(p)); if (w) { const id = w[0].toLowerCase(); p += id.length;
        if (F[id]) { if (peek() === "(") { p++; const a = expr(); if (peek() === ")") p++; return (x) => F[id](a(x)); } const a = power(); return (x) => F[id](a(x)); }
        if (id in ENV) return () => ENV[id]; if (id === "x" || id === "t") return (x) => x; if (id === "pi") return () => Math.PI; if (id === "e") return () => Math.E; throw new Error("unknown " + id); }
      throw new Error("bad expr"); };
    try { const f = expr(); return p >= s.length ? f : null; } catch (e) { return null; } }

  /* 舞台：建立物件（全部一開始透明），每個物件包在 <g> 裡做位移、旋轉、縮放 */
  const el = (tag, at = {}) => { const e = document.createElementNS(SVGN, tag); for (const [k, v] of Object.entries(at)) if (v != null) e.setAttribute(k, v); return e; };
  const AX = {};
  const mapOn = (o, p2) => { if (!p2) return p2; const ax = o.on && AX[o.on]; return ax ? ax.map(p2[0], p2[1]) : p2; };
  function geom(o, g) { // shape attributes in screen space for the object's current spec
    const t = o.type;
    if (t === "line" || t === "arrow") { const a = mapOn(o, pt(o.from) || [0, 0]), b = mapOn(o, pt(o.to) || [0, 0]); return { tag: "line", x1: a[0], y1: a[1], x2: b[0], y2: b[1] }; }
    if (t === "dot") { const a = mapOn(o, pt(o.at) || [0, 0]); return { tag: "circle", cx: a[0], cy: a[1], r: num(o.r, 6) }; }
    if (t === "circle") { const a = mapOn(o, pt(o.at) || [0, 0]); return { tag: "circle", cx: a[0], cy: a[1], r: Math.abs(num(o.r, 40)) }; }
    if (t === "rect") { const a = mapOn(o, pt(o.at) || [0, 0]); let w = num(o.w, 60), h = num(o.h, 40);
      if (o.on && AX[o.on]) { const b = mapOn(o, [num(pt(o.at)?.[0]) + w, num(pt(o.at)?.[1]) - h]); w = b[0] - a[0]; h = b[1] - a[1]; }
      return { tag: "rect", x: Math.min(a[0], a[0] + w), y: Math.min(a[1], a[1] + h), width: Math.abs(w), height: Math.abs(h), rx: num(o.rx, 0) }; }
    if (t === "polygon") { const P = (Array.isArray(o.points) ? o.points : []).map(pt).filter(Boolean).slice(0, 60).map((q2) => mapOn(o, q2)); return { tag: "polygon", points: P.map((q2) => q2.map((v) => v.toFixed(1)).join(",")).join(" ") }; }
    if (t === "plot" || t === "area") { const ax = AX[o.on]; const f = compile(o.expr); if (!ax || !f) return { tag: "path", d: "" };
      const a = num(o.from, ax.x0), b = num(o.to, ax.x1), N = 180; let d = "", pen = false; const P = [];
      for (let k = 0; k <= N; k++) { const x = a + ((b - a) * k) / N; let y = f(x); if (!isFinite(y)) { pen = false; continue; } y = clamp(y, ax.y0 - (ax.y1 - ax.y0) * 2, ax.y1 + (ax.y1 - ax.y0) * 2); const s2 = ax.map(x, y); P.push(s2); d += (pen ? "L" : "M") + s2[0].toFixed(1) + " " + s2[1].toFixed(1); pen = true; }
      if (t === "area" && P.length) { const base = ax.map(0, clamp(0, ax.y0, ax.y1))[1]; d = `M${P[0][0].toFixed(1)} ${base.toFixed(1)}` + P.map((s2) => `L${s2[0].toFixed(1)} ${s2[1].toFixed(1)}`).join("") + `L${P.at(-1)[0].toFixed(1)} ${base.toFixed(1)}Z`; }
      return { tag: "path", d, pts: P }; }
    if (t === "text") { const a = mapOn(o, pt(o.at) || [0, 0]); return { tag: "text", x: a[0], y: a[1] }; }
    /* 數位邏輯、電路用：任意路徑、折線導線、邏輯閘、數位波形 */
    if (t === "path") return { tag: "path", d: String(o.d || "").replace(/[^MmLlHhVvCcSsQqTtAaZz0-9eE.,\s-]/g, "").slice(0, 4000) };
    if (t === "wire") { const P = (Array.isArray(o.points) ? o.points : []).map(pt).filter(Boolean).slice(0, 60).map((q2) => mapOn(o, q2)); return { tag: "path", d: P.map((q2, k) => (k ? "L" : "M") + q2[0].toFixed(1) + " " + q2[1].toFixed(1)).join(""), pts: P }; }
    if (t === "gate") { const a = pt(o.at) || [0, 0], w = num(o.w, 60), h = num(o.h, w * 0.8), x0 = a[0] - w / 2, x1 = a[0] + w / 2, y0 = a[1] - h / 2, y1 = a[1] + h / 2, ym = a[1], k = String(o.kind || "and").toLowerCase(), n = clamp(Math.round(num(o.inputs, k === "not" || k === "buf" ? 1 : 2)), 1, 4);
      const bub = /^(nand|nor|xnor|not)$/.test(k), r = Math.max(3.5, w * 0.07), xo = x1 + (bub ? 2 * r : 0); let d = "";
      if (k === "and" || k === "nand") d = `M${x0} ${y0}H${a[0]}A${h / 2} ${h / 2} 0 0 1 ${a[0]} ${y1}H${x0}Z`;
      else if (k === "or" || k === "nor" || k === "xor" || k === "xnor") { d = `M${x0} ${y0}Q${x0 + w * 0.28} ${ym} ${x0} ${y1}Q${x0 + w * 0.62} ${y1} ${x1} ${ym}Q${x0 + w * 0.62} ${y0} ${x0} ${y0}Z`; if (k === "xor" || k === "xnor") d += `M${x0 - 8} ${y0}Q${x0 + w * 0.28 - 8} ${ym} ${x0 - 8} ${y1}`; }
      else d = `M${x0} ${y0}L${x1} ${ym}L${x0} ${y1}Z`;
      if (bub) d += `M${x1} ${ym}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
      const L = num(o.lead, 14), xin = x0 - L - (k === "xor" || k === "xnor" ? 0 : 0);
      for (let i = 0; i < n; i++) { const yy = n === 1 ? ym : y0 + (h * (i + 1)) / (n + 1); const xe = /^(or|nor|xor|xnor)$/.test(k) ? x0 + w * 0.28 * (1 - Math.pow((yy - ym) / (h / 2), 2)) * 0.9 : x0; d += `M${xin} ${yy}H${xe}`; }
      d += `M${xo} ${ym}H${xo + L}`; return { tag: "path", d }; }
    if (t === "wave") { const a = pt(o.at) || [0, 0], bits = String(o.bits || "0").replace(/[^01xX]/g, "").slice(0, 64) || "0", w = num(o.w, 300), h = num(o.h, 30), dx = w / bits.length; let d = "", py = null;
      [...bits].forEach((b, i) => { const y = b === "1" ? a[1] : a[1] + h; const x = a[0] + i * dx; d += (py == null ? `M${x} ${y}` : py !== y ? `V${y}` : "") + `H${x + dx}`; py = y; }); return { tag: "path", d }; }
    return null; }
  const markerFor = (c) => { const id = "nlA" + c.replace("#", ""); if (!stage.querySelector("#" + id)) { const m = el("marker", { id, viewBox: "0 0 10 10", refX: 7, refY: 5, markerWidth: 4.2, markerHeight: 4.2, orient: "auto-start-reverse", markerUnits: "strokeWidth" }); m.appendChild(el("path", { d: "M0,0 L10,5 L0,10 z", fill: c })); stage.querySelector("defs").appendChild(m); } return `url(#${id})`; };
  const tmpl = (str) => String(str ?? "").replace(/\{([a-zA-Z_]\w*)\}/g, (m, k) => (k in ENV ? (+ENV[k]).toFixed(LS.data?.params?.[k]?.digits ?? 1) : m));
  const isMath = (o, str) => !!o.math || /\$/.test(str);
  const toTex = (o, str) => { if (!/\$/.test(str)) return str; return str.split("$").map((p2, k) => (k % 2 ? p2 : p2 ? `\\text{${p2.replace(/[{}\\]/g, "")}}` : "")).join(""); };
  /* 文字：數學用 MathJax 排成真正的數學式（分數、次方、根號…）；一般文字每個字一個 tspan，好做 3b1b 的「先描邊、再填色」書寫 */
  function renderText(node, o, str, c) { node.textContent = ""; node.style.color = c; node.setAttribute("fill", c);
    const size = clamp(num(o.size, 26) * 1.15, 10, 64), G = geom(o) || { x: 0, y: 0 }, an = ["start", "middle", "end"].includes(o.anchor) ? o.anchor : "middle";
    if (isMath(o, str) && window.MathJax?.tex2svg) { const sv = texSVG(toTex(o, str), false);
      if (sv) { const ex = size * 0.44, w = parseFloat(sv.getAttribute("width")) * ex, h = parseFloat(sv.getAttribute("height")) * ex; sv.removeAttribute("style"); sv.setAttribute("width", w.toFixed(2)); sv.setAttribute("height", h.toFixed(2));
        sv.setAttribute("x", (G.x - (an === "middle" ? w / 2 : an === "end" ? w : 0)).toFixed(2)); sv.setAttribute("y", (G.y - h / 2).toFixed(2)); sv.setAttribute("overflow", "visible"); node.appendChild(sv); return; } }
    const t = el("text", { x: G.x, y: G.y, "font-size": size, "text-anchor": an, "dominant-baseline": "middle" }); if (o.math) t.setAttribute("class", "m");
    for (const ch of Array.from(String(str).slice(0, 120))) { const ts = el("tspan"); ts.textContent = ch; t.appendChild(ts); } node.appendChild(t); }
  const setText = (O, str) => { renderText(O.node, O.o, str, O.c); };
  const paintFill = (O, c2) => { O.node.setAttribute("fill", c2); if (O.o.type === "text") O.node.style.color = c2; };
  function lBuild() {
    cancelAnimationFrame(LS.raf); stage.innerHTML = ""; stage.appendChild(el("defs")); LS.objs = {}; for (const k in AX) delete AX[k];
    const L = LS.data; $("nlTitle").textContent = L.title; $("nlCap").textContent = ""; exprCache.clear(); for (const k in ENV) delete ENV[k]; for (const [k, p2] of Object.entries(L.params || {})) ENV[k] = p2.value;
    for (const [id, o] of Object.entries(L.objects)) if (o.type === "axes") { const at = pt(o.at) || [60, 30], w = num(o.w, 520), h = num(o.h, 300), xr = pt(o.x) || [0, 10], yr = pt(o.y) || [0, 10];
      AX[id] = { x0: xr[0], x1: xr[1], y0: yr[0], y1: yr[1], map: (x, y) => [at[0] + ((x - xr[0]) / (xr[1] - xr[0] || 1)) * w, at[1] + h - ((y - yr[0]) / (yr[1] - yr[0] || 1)) * h], at, w, h }; }
    for (const [id, o] of Object.entries(L.objects)) {
      const c = col(o.color, o.type === "axes" ? "#BBBBBB" : o.type === "text" ? "#FFFFFF" : "#58C4DD"), g = el("g", { opacity: 0 }); let node;
      if (o.type === "axes") { const A = AX[id]; node = el("g", { stroke: c, "stroke-width": 1.6, fill: "none" }); const yz = A.map(0, clamp(0, A.y0, A.y1))[1], xz = A.map(clamp(0, A.x0, A.x1), 0)[0];
        node.appendChild(el("line", { x1: A.at[0], y1: yz, x2: A.at[0] + A.w + 8, y2: yz, "marker-end": markerFor(c) })); node.appendChild(el("line", { x1: xz, y1: A.at[1] + A.h, x2: xz, y2: A.at[1] - 8, "marker-end": markerFor(c) }));
        const tick = (span) => { const raw = span / 6, mag = Math.pow(10, Math.floor(Math.log10(raw || 1))); return [1, 2, 5, 10].map((k) => k * mag).find((v) => v >= raw) || raw; };
        const sx = num(o.xstep, tick(A.x1 - A.x0)), sy = num(o.ystep, tick(A.y1 - A.y0));
        for (let v = Math.ceil(A.x0 / sx) * sx, k = 0; v <= A.x1 + 1e-9 && k < 30; v += sx, k++) if (Math.abs(v) > 1e-9) { const X = A.map(v, 0)[0]; node.appendChild(el("line", { x1: X, y1: yz - 4, x2: X, y2: yz + 4 })); const tx = el("text", { x: X, y: yz + 17, fill: "#AAAAAA", stroke: "none", "font-size": 11, "text-anchor": "middle" }); tx.textContent = +v.toFixed(6) + ""; node.appendChild(tx); }
        for (let v = Math.ceil(A.y0 / sy) * sy, k = 0; v <= A.y1 + 1e-9 && k < 30; v += sy, k++) if (Math.abs(v) > 1e-9) { const Y = A.map(0, v)[1]; node.appendChild(el("line", { x1: xz - 4, y1: Y, x2: xz + 4, y2: Y })); const tx = el("text", { x: xz - 8, y: Y + 4, fill: "#AAAAAA", stroke: "none", "font-size": 11, "text-anchor": "end" }); tx.textContent = +v.toFixed(6) + ""; node.appendChild(tx); }
        for (const [lab, x, y, an] of [[o.xlabel, A.at[0] + A.w + 12, yz + 5, "start"], [o.ylabel, xz, A.at[1] - 14, "middle"]]) if (lab) { const tx = el("text", { x, y, fill: "#DDDDDD", stroke: "none", "font-size": 15, "text-anchor": an, class: "m" }); tx.textContent = String(lab).slice(0, 12); node.appendChild(tx); } }
      else if (o.type === "text") { node = el("g", { class: "tx" }); renderText(node, o, tmpl(String(o.text ?? "").replace("{v}", "0")), c); }
      else { const G = geom(o); if (!G) continue; const at = { ...G }; delete at.tag; delete at.pts; node = el(G.tag, at);
        const fillC = o.fill ? col(o.fill, c) : o.type === "dot" ? c : null, wdt = num(o.width, o.type === "plot" ? 3.2 : 3);
        { node.setAttribute("stroke", c); node.setAttribute("stroke-width", wdt); node.setAttribute("stroke-linecap", "round"); node.setAttribute("stroke-linejoin", "round");
          node.setAttribute("fill", o.type === "area" ? col(o.fill || o.color, "#58C4DD") : fillC || "none"); if (o.type === "area") { node.setAttribute("fill-opacity", num(o.opacity, 0.35)); node.setAttribute("stroke", "none"); } else if (fillC) node.setAttribute("fill-opacity", o.type === "dot" ? 1 : num(o.opacity, 0.45));
          if (o.dash) node.setAttribute("stroke-dasharray", "8 6"); if (o.type === "arrow") node.setAttribute("marker-end", markerFor(c)); } }
      g.appendChild(node); stage.appendChild(g);
      let bb = { x: 0, y: 0, width: 0, height: 0 }; try { bb = node.getBBox(); } catch (e) {}
      LS.objs[id] = { o: { ...o }, g, node, c, st: { tx: 0, ty: 0, r: 0, s: 1, op: 0 }, anc: [bb.x + bb.width / 2, bb.y + bb.height / 2], piv: null, text: String(o.text ?? "") }; }
    fitView(true); buildParams();
    LS.si = -1; $("nlDots").innerHTML = L.scenes.map((_, k) => `<span data-k="${k}"></span>`).join(""); $("nlDots").querySelectorAll("span").forEach((d2) => (d2.onclick = () => { lStop(); lJump(+d2.dataset.k); })); lDots(); }
  const paintObj = (O) => { const s2 = O.st, pv = O.piv || O.anc; O.g.setAttribute("opacity", clamp(s2.op, 0, 1).toFixed(3));
    O.g.setAttribute("transform", `translate(${s2.tx.toFixed(2)} ${s2.ty.toFixed(2)}) translate(${pv[0].toFixed(2)} ${pv[1].toFixed(2)}) rotate(${s2.r.toFixed(2)}) scale(${s2.s.toFixed(4)}) translate(${(-pv[0]).toFixed(2)} ${(-pv[1]).toFixed(2)})`); };
  const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (6 * t - 15) + 10));
  const lerp = (a, b, t) => a + (b - a) * t;
  const hex = (c) => { let h = c.replace("#", ""); if (h.length === 3) h = [...h].map((x) => x + x).join(""); return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16) || 0); };
  const mixC = (a, b, t) => { const A = hex(a), B = hex(b); return "#" + A.map((v, k) => Math.round(lerp(v, B[k], t)).toString(16).padStart(2, "0")).join(""); };
  const geoLen = (n) => { try { return typeof n.getTotalLength === "function" ? n.getTotalLength() : 0; } catch (e) { return 0; } };
  const DUR = { transform: 1.2, create: 1.1, fade_in: 0.6, fade_out: 0.5, move: 1, along: 2, rotate: 1, scale: 0.8, morph: 1.2, color: 0.6, indicate: 0.9, count: 1.3, wait: 1 };
  /* 每個動作：begin() 記下起點，step(t) 依進度（0→1）更新 */
  function action(a) {
    const O = LS.objs[a.id], dur = clamp(num(a.dur, DUR[a.do]), 0, 8); let b = null;
    const begin = () => { if (!O) return; const s2 = O.st; b = { ...s2 };
      if (a.do === "create" && O.o.type === "text") { b.w = [...O.node.querySelectorAll("tspan, svg path, svg rect, svg text")].filter((n) => n.localName !== "text" || !n.querySelector("tspan"));
        b.wl = b.w.map((n) => { if (n.localName === "path") { const L0 = geoLen(n); return [L0, 16]; } if (n.localName === "rect") return [0, 0]; const fs = parseFloat(n.closest("[font-size]")?.getAttribute("font-size")) || 20; return [fs * 7, Math.max(0.5, fs * 0.035)]; }); }
      if (a.do === "transform") { b.B = LS.objs[a.to]; if (b.B) { b.Bs = { ...b.B.st }; b.dx = b.B.anc[0] - O.anc[0]; b.dy = b.B.anc[1] - O.anc[1]; } }
      if (a.do === "create") { b.parts = O.o.type === "axes" ? [...O.node.querySelectorAll("line")] : O.o.type === "text" ? [] : [O.node]; b.lens = b.parts.map(geoLen); b.texts = O.o.type === "axes" ? [...O.node.querySelectorAll("text")] : [];
        b.fo = O.node.getAttribute("fill-opacity"); b.dashed = O.node.getAttribute("stroke-dasharray"); }
      if (a.do === "move") { const to = pt(a.to), by = pt(a.by); const m = to ? mapOn(O.o, to) : null; b.ex = m ? m[0] - O.anc[0] : s2.tx + (by ? by[0] : 0); b.ey = m ? m[1] - O.anc[1] : s2.ty + (by ? by[1] : 0); }
      if (a.do === "along") { const P = LS.objs[a.path]; b.path = P && typeof P.node.getPointAtLength === "function" ? P.node : null; b.plen = b.path ? geoLen(b.path) : 0; }
      if (a.do === "rotate") { const ab = pt(a.about); if (ab) { const m = mapOn(O.o, ab); O.piv = m; } b.er = s2.r + num(a.angle, 90); }
      if (a.do === "scale") b.es = num(a.s, 1);
      if (a.do === "color") { b.c0 = O.c; b.c1 = col(a.color, O.c); }
      if (a.do === "count") { b.f = num(a.from, 0); b.t2 = num(a.to, 1); b.dg = clamp(num(a.digits, 0), 0, 4); }
      if (a.do === "morph") { const nx = { ...O.o, ...(a.to && typeof a.to === "object" ? a.to : {}) }; const G0 = geom(O.o), G1 = geom(nx); b.g0 = G0; b.g1 = G1; O.o = nx; } };
    const step = (t) => { if (!O) return; const e = smooth(t), s2 = O.st;
      switch (a.do) {
        case "create": s2.op = 1; if (O.o.type === "arrow") { if (!b.mk) b.mk = O.node.getAttribute("marker-end"); if (t < 0.85 && t < 1) O.node.removeAttribute("marker-end"); else if (b.mk) O.node.setAttribute("marker-end", b.mk); }
          b.parts.forEach((n, k) => { const L0 = b.lens[k]; if (L0 > 0 && !b.dashed) { n.style.strokeDasharray = L0; n.style.strokeDashoffset = L0 * (1 - e); if (t >= 1) { n.style.strokeDasharray = ""; n.style.strokeDashoffset = ""; } } });
          if (O.o.type === "text" && b.w) { const N = b.w.length || 1; b.w.forEach((n, k) => { const st0 = (k / N) * 0.6, lp = clamp((t - st0) / 0.4, 0, 1), [L0, sw0] = b.wl[k];
              if (t >= 1) { n.style.strokeDasharray = n.style.strokeDashoffset = n.style.stroke = n.style.strokeWidth = n.style.fillOpacity = n.style.opacity = ""; return; }
              if (n.localName === "rect") { n.style.opacity = lp; return; }
              n.style.stroke = "currentColor"; n.style.strokeWidth = sw0; n.style.strokeDasharray = L0; n.style.strokeDashoffset = L0 * (1 - smooth(Math.min(1, lp / 0.7))); n.style.fillOpacity = clamp((lp - 0.55) / 0.45, 0, 1);
              if (lp >= 1) n.style.stroke = "none"; }); }
          if (b.fo != null && O.o.type !== "text") O.node.setAttribute("fill-opacity", (num(b.fo, 0.45) * clamp((t - 0.55) / 0.45, 0, 1)).toFixed(3));
          b.texts.forEach((x) => (x.style.opacity = clamp((t - 0.5) / 0.5, 0, 1))); break;
        case "fade_in": s2.op = lerp(b.op, 1, e); s2.ty = lerp(b.ty + 10, b.ty, e); if (t === 0) s2.ty = b.ty + 10; break;
        case "fade_out": s2.op = lerp(b.op, 0, e); break;
        case "move": s2.tx = lerp(b.tx, b.ex, e); s2.ty = lerp(b.ty, b.ey, e); if (s2.op < 1 && t > 0) s2.op = Math.max(s2.op, 1); break;
        case "along": if (b.path && b.plen) { const P = b.path.getPointAtLength(b.plen * e); s2.tx = P.x - O.anc[0]; s2.ty = P.y - O.anc[1]; s2.op = Math.max(s2.op, 1); } break;
        case "rotate": s2.r = lerp(b.r, b.er, e); break;
        case "scale": s2.s = lerp(b.s, b.es, e); break;
        case "color": { const c2 = mixC(b.c0, b.c1, e); if (O.o.type === "text" || O.o.type === "dot") paintFill(O, c2); if (O.o.type !== "text") O.node.setAttribute("stroke", c2); if (t >= 1) O.c = b.c1; break; }
        case "indicate": { const k = Math.sin(Math.PI * t); s2.s = b.s * (1 + 0.14 * k); const c2 = mixC(O.c, "#FFFF00", k); if (O.o.type === "text" || O.o.type === "dot") paintFill(O, c2); if (O.o.type !== "text") O.node.setAttribute("stroke", c2); break; }
        case "count": { const v = lerp(b.f, b.t2, e).toFixed(b.dg); if (v !== O.node.dataset.v) { O.node.dataset.v = v; setText(O, tmpl(O.text.includes("{v}") ? O.text.replace("{v}", v) : v)); } s2.op = Math.max(s2.op, 1); break; }
        case "transform": { const B = b.B; if (!B) break; s2.op = lerp(b.op, 0, Math.min(1, e * 1.4)); s2.tx = b.tx + b.dx * e; s2.ty = b.ty + b.dy * e;
          B.st.op = lerp(b.Bs.op, 1, clamp(e * 1.4 - 0.4, 0, 1)); B.st.tx = b.Bs.tx - b.dx * (1 - e); B.st.ty = b.Bs.ty - b.dy * (1 - e); paintObj(B); if (t >= 1) { s2.tx = b.tx; s2.ty = b.ty; s2.op = 0; } break; }
        case "morph": { const G0 = b.g0, G1 = b.g1; if (!G0 || !G1) break;
          if (G1.pts && G0.pts && G0.pts.length && G1.pts.length) { const n2 = Math.min(G0.pts.length, G1.pts.length); let d = ""; for (let k = 0; k < n2; k++) d += (k ? "L" : "M") + lerp(G0.pts[k][0], G1.pts[k][0], e).toFixed(1) + " " + lerp(G0.pts[k][1], G1.pts[k][1], e).toFixed(1); O.node.setAttribute("d", t >= 1 ? G1.d : d); }
          else if (G1.tag === "polygon") { const A = (G0.points || "").split(" ").map((q2) => q2.split(",").map(Number)), B = (G1.points || "").split(" ").map((q2) => q2.split(",").map(Number)); if (A.length === B.length) O.node.setAttribute("points", A.map((q2, k) => lerp(q2[0], B[k][0], e).toFixed(1) + "," + lerp(q2[1], B[k][1], e).toFixed(1)).join(" ")); else if (t >= 1) O.node.setAttribute("points", G1.points); }
          else for (const k of Object.keys(G1)) if (k !== "tag" && k !== "pts" && typeof G1[k] === "number" && typeof G0[k] === "number") O.node.setAttribute(k, lerp(G0[k], G1[k], e).toFixed(2));
          if (t >= 1) { try { const bb = O.node.getBBox(); O.anc = [bb.x + bb.width / 2, bb.y + bb.height / 2]; } catch (_) {} } break; }
      } paintObj(O); };
    return { dur, with: !!a.with, begin, step }; }
  /* 鏡頭：自動把全部內容框進畫面；拖曳移動、雙指或滾輪縮放、點兩下還原 */
  LS.view = { x: 0, y: 0, w: 640, h: 360 }; LS.fit = { ...LS.view };
  const setView = (v) => { LS.view = v; stage.setAttribute("viewBox", `${v.x.toFixed(1)} ${v.y.toFixed(1)} ${v.w.toFixed(1)} ${v.h.toFixed(1)}`); };
  function fitView(now) { let U = { l: 0, t: 0, r: 640, b: 360 }; const add = (x, y, w = 0, h = 0) => { if (!isFinite(x) || !isFinite(y)) return; U.l = Math.min(U.l, x); U.t = Math.min(U.t, y); U.r = Math.max(U.r, x + w); U.b = Math.max(U.b, y + h); };
    for (const O of Object.values(LS.objs)) { try { const bb = O.node.getBBox(); if (bb.width || bb.height) add(bb.x, bb.y, bb.width, bb.height); } catch (e) {} }
    for (const sc of LS.data?.scenes || []) for (const a of sc.actions) { const O = LS.objs[a.id]; if (!O) continue; if (a.do === "move") { const to = pt(a.to), by = pt(a.by); const m = to ? mapOn(O.o, to) : by ? [O.anc[0] + by[0], O.anc[1] + by[1]] : null; if (m) { let bb = { width: 0, height: 0 }; try { bb = O.node.getBBox(); } catch (e) {} add(m[0] - bb.width / 2, m[1] - bb.height / 2, bb.width, bb.height); } } }
    const m = 14; U = { l: U.l - m, t: U.t - m, r: U.r + m, b: U.b + m }; let w = U.r - U.l, h = U.b - U.t; if (w / h > 16 / 9) { const nh = (w * 9) / 16; U.t -= (nh - h) / 2; h = nh; } else { const nw = (h * 16) / 9; U.l -= (nw - w) / 2; w = nw; }
    LS.fit = { x: U.l, y: U.t, w, h }; if (now) setView({ ...LS.fit }); else viewTo(LS.fit); }
  let vAnim = 0; const viewTo = (v) => { cancelAnimationFrame(vAnim); const a0 = { ...LS.view }; const t0 = performance.now(); const st2 = (n) => { const k = Math.min(1, (n - t0) / 450), e = smooth(k); setView({ x: lerp(a0.x, v.x, e), y: lerp(a0.y, v.y, e), w: lerp(a0.w, v.w, e), h: lerp(a0.h, v.h, e) }); if (k < 1) vAnim = requestAnimationFrame(st2); }; vAnim = requestAnimationFrame(st2); };
  { const P = new Map(); let pz = null; const toV = (cx, cy) => { const r = stage.getBoundingClientRect(), v = LS.view, k = Math.max(v.w / r.width, v.h / r.height), ox = (r.width - v.w / k) / 2, oy = (r.height - v.h / k) / 2; return [v.x + (cx - r.left - ox) * k, v.y + (cy - r.top - oy) * k, k]; };
    const zoomAt = (cx, cy, f) => { const [vx, vy] = toV(cx, cy), v = LS.view; const nw = clamp(v.w / f, 80, 3200), ff = v.w / nw; setView({ x: vx - (vx - v.x) / ff, y: vy - (vy - v.y) / ff, w: nw, h: (nw * 9) / 16 }); };
    stage.addEventListener("pointerdown", (e) => { cancelAnimationFrame(vAnim); stage.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) { const [a, b2] = [...P.values()]; pz = Math.hypot(a[0] - b2[0], a[1] - b2[1]); } });
    stage.addEventListener("pointermove", (e) => { const p0 = P.get(e.pointerId); if (!p0) return; if (P.size === 1) { const [, , k] = toV(0, 0); const v = LS.view; setView({ ...v, x: v.x - (e.clientX - p0[0]) * k, y: v.y - (e.clientY - p0[1]) * k }); }
      P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2 && pz) { const [a, b2] = [...P.values()]; const dd = Math.hypot(a[0] - b2[0], a[1] - b2[1]); zoomAt((a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2, dd / pz); pz = dd; } });
    const up = (e) => { P.delete(e.pointerId); if (P.size < 2) pz = null; }; stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
    stage.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : 0.9); }, { passive: false });
    stage.addEventListener("dblclick", () => viewTo(LS.fit)); }
  /* 可以拖的參數（例如角度 θ）：拖滑桿，圖形、數字、曲線立刻跟著變 */
  function buildParams() { const box = $("nlParams"); box.innerHTML = ""; const ps = Object.entries(LS.data?.params || {}); box.hidden = !ps.length;
    for (const [k, p2] of ps) { const row = document.createElement("label"); row.className = "nlP"; const nm = document.createElement("span"); nm.className = "nm"; nm.textContent = p2.label;
      if (/\$|\\/.test(p2.label) && window.MathJax?.tex2svg) { const sv = texSVG(p2.label.replace(/\$/g, ""), false); if (sv) { nm.textContent = ""; nm.appendChild(sv); } }
      const r = document.createElement("input"); r.type = "range"; r.min = p2.min; r.max = p2.max; r.step = p2.step; r.value = ENV[k]; const val = document.createElement("b"); val.textContent = (+ENV[k]).toFixed(p2.digits);
      let rq = 0; r.oninput = () => { ENV[k] = +r.value; val.textContent = (+r.value).toFixed(p2.digits); cancelAnimationFrame(rq); rq = requestAnimationFrame(refreshGeom); };
      row.append(nm, r, val); box.appendChild(row); } }
  function refreshGeom() { exprCache.clear(); for (const O of Object.values(LS.objs)) { if (O.o.type === "axes") continue;
      if (O.o.type === "text") { const vv = O.node.dataset.v; setText(O, tmpl(vv != null && O.text.includes("{v}") ? O.text.replace("{v}", vv) : O.text)); continue; }
      const G = geom(O.o); if (!G) continue; for (const [k2, v] of Object.entries(G)) if (k2 !== "tag" && k2 !== "pts" && v != null) O.node.setAttribute(k2, typeof v === "number" ? v.toFixed(2) : v);
      try { const bb = O.node.getBBox(); O.anc = [bb.x + bb.width / 2, bb.y + bb.height / 2]; } catch (e) {} } }
  /* 播放一段：動作依序（with 的同時）排成時間軸 */
  function sceneTL(sc) { let cur = 0, prevStart = 0; return sc.actions.map((a) => { const A = action(a); const st = A.with ? prevStart : cur; prevStart = st; cur = Math.max(cur, st + A.dur); return { ...A, start: st, began: false }; }); }
  const lDots = () => $("nlDots").querySelectorAll("span").forEach((d2, k) => { d2.classList.toggle("cur", k === LS.si); d2.classList.toggle("past", k < LS.si); });
  let TTS = null; (async () => { try { TTS = await window.claude?.use?.("tts"); } catch (e) { TTS = null; } })();
  const hush = () => { try { speechSynthesis.cancel(); } catch (e) {} try { TTS?.active?.() && TTS.stop().catch(() => {}); } catch (e) {} };
  const bestVoice = () => { const vs = speechSynthesis.getVoices().filter((x) => /zh[-_](TW|Hant)/i.test(x.lang)); const all = vs.length ? vs : speechSynthesis.getVoices().filter((x) => /^zh/i.test(x.lang));
    return all.find((x) => /google/i.test(x.name) && !x.localService) || all.find((x) => /google|neural|natural|online/i.test(x.name)) || all[0] || null; };
  const say = (text, cb) => { if (!LS.voice || !text) return cb(false);
    if (TTS) { TTS.speak(text, { voice: "rounded", rate: 0.94, language: "zh-TW" }).then(() => cb(true)).catch((er) => { if (er?.code === "not_granted" || er?.code === "unavailable") TTS = null; cb(false); }); return; }
    if (!("speechSynthesis" in window)) return cb(false); try { hush(); const u = new SpeechSynthesisUtterance(text); u.lang = "zh-TW"; u.pitch = 0.88; u.rate = 0.92;
      const v = bestVoice(); if (v) u.voice = v;
      let done = false; const fin = (ok) => { if (!done) { done = true; cb(ok); } }; u.onend = () => fin(true); u.onerror = () => fin(false); speechSynthesis.speak(u); setTimeout(() => { if (!speechSynthesis.speaking) fin(false); }, 1500); } catch (e) { cb(false); } };
  const setCap = (t2) => { const c = $("nlCap"); c.textContent = t2; anim(c, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { spring: "soft" }); };
  let runTL = null;
  function finishTL() { if (!runTL) return; for (const A of runTL) { if (!A.began) { A.began = true; A.begin(); } A.step(1); } runTL = null; }
  function lStop() { musPlay(false); setPlaying(false); LS.tok++; cancelAnimationFrame(LS.raf); clearTimeout(LS.wait); hush(); finishTL(); }
  function lJump(k) { if (!LS.data) return; k = clamp(k, 0, LS.data.scenes.length - 1); lBuild(); for (let j = 0; j <= k; j++) { runTL = sceneTL(LS.data.scenes[j]); finishTL(); } LS.si = k; lDots(); $("nlCap").textContent = LS.data.scenes[k].say; }
  function lStep(dirn) { const L = LS.data; if (!L) return;
    if (dirn < 0) { const p2 = LS.playing; lStop(); if (LS.si > 0) { lJump(LS.si - 1); } return; }
    if (LS.si >= L.scenes.length - 1) { setPlaying(false); musPlay(false); return; }
    cancelAnimationFrame(LS.raf); clearTimeout(LS.wait); hush(); finishTL();
    const my = ++LS.tok; LS.si++; lDots(); const sc = L.scenes[LS.si]; setCap(sc.say); runTL = sceneTL(sc);
    const total = runTL.reduce((m, A) => Math.max(m, A.start + A.dur), 0); let t0 = null, animDone = false, talked = !LS.voice, talkOk = false;
    const next = () => { if (my !== LS.tok || !LS.playing || !animDone || !talked) return; LS.wait = setTimeout(() => { if (my === LS.tok && LS.playing) lStep(1); }, talkOk ? 500 : Math.max(900, Array.from(sc.say).length * 70)); };
    const tick = (ts) => { if (my !== LS.tok) return; if (t0 === null) t0 = ts; const T = RM ? 1e9 : (ts - t0) / 1000;
      for (const A of runTL || []) if (T >= A.start) { if (!A.began) { A.began = true; A.begin(); } A.step(A.dur ? clamp((T - A.start) / A.dur, 0, 1) : 1); }
      if (T >= total) { runTL = null; animDone = true; next(); return; } LS.raf = requestAnimationFrame(tick); };
    LS.raf = requestAnimationFrame(tick); if (LS.voice) say(sc.say, (ok) => { if (my !== LS.tok) return; talked = true; talkOk = ok; next(); }); }
  function lPlay(on) { if (!LS.data) return; if (!on) { lStop(); return; } if (LS.si >= LS.data.scenes.length - 1) { lBuild(); } setPlaying(true); musPlay(true); lStep(1); }
  $("nlPlay").onclick = () => lPlay(!LS.playing);
  $("nlNext").onclick = () => { const p2 = LS.playing; if (!p2) { lStep(1); return; } lStep(1); };
  $("nlPrev").onclick = () => lStep(-1);
  const voiceUI = () => { $("nlVoice").classList.toggle("off", !LS.voice); $("nlVw").style.display = LS.voice ? "" : "none"; };
  $("nlVoice").onclick = () => { if (!("speechSynthesis" in window)) { toast("沒有朗讀，請看字幕"); return; } LS.voice = !LS.voice; store.set("nq:lvoice", LS.voice ? "1" : "0"); voiceUI(); if (!LS.voice) hush(); };
  voiceUI();
  const musUI = () => $("nlMusic").classList.toggle("off", !MUS.on);
  $("nlMusic").onclick = () => { MUS.on = !MUS.on; store.set("nq:music", MUS.on ? "1" : "0"); musUI(); if (MUS.on && LS.playing) musPlay(true); else if (!MUS.on && MUS.ctx) { const tmp = LS.playing; MUS.on = true; musPlay(false); MUS.on = false; void tmp; } };
  setTimeout(musUI, 0);
  let lsx = null; $("nlCap").addEventListener("pointerdown", (e) => { lsx = e.pointerType === "touch" ? { x: e.clientX, y: e.clientY } : null; });
  $("nlCap").addEventListener("pointerup", (e) => { if (!lsx) return; const dx = e.clientX - lsx.x, dy = e.clientY - lsx.y; lsx = null; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? $("nlNext") : $("nlPrev")).click(); });
  const needMath = (L) => Object.values(L.objects).some((o) => o.type === "text" && isMath(o, String(o.text ?? ""))) || Object.values(L.params || {}).some((p2) => /\$|\\/.test(p2.label));
  window.__nqAnimTest = async (o) => { const L = cleanScript(o); if (!L) return false; if (needMath(L)) await nqMath(); lStop(); LS.data = L; lBuild(); lpOpen(); lPlay(true); return true; };
  /* 放大面板 */
  $("nlBig").onclick = () => { const big = LP.classList.toggle("big"); $("nlBig").setAttribute("aria-label", big ? "縮小" : "放大"); const a = LP.getBoundingClientRect();
    requestAnimationFrame(() => { const b2 = lpBounds(false); LM.to(clamp(big ? (innerWidth - LP.offsetWidth) / 2 : LM.tx, b2.x0, b2.x1), clamp(LM.ty, b2.y0, b2.y1)); anim(LP, [{ width: a.width + "px" }, { width: LP.offsetWidth + "px" }]); setTimeout(layout, SP.d * 1000); }); };

  /* ── 全 App 的彈簧：把 App 自己的 --spring 換成更 Q 彈的真彈簧曲線 ── */
  try { if (CSS.supports("transition-timing-function", "linear(0, 1)")) root.style.setProperty("--spring", springCurve(250, 15, 60).e); } catch (e) {}
  /* ── 收起／展開工具列：工具列淡掉、小膠囊淡進來（反過來也是），不變形 ── */
  let tbFrom = null;
  document.addEventListener("pointerdown", (e) => { const b2 = e.target.closest?.('button[aria-label="收起工具列"]'); const pill = e.target.closest?.('._pill_f8zd9_47');
    if (b2) { const nav = b2.closest("nav"); tbFrom = { kind: "collapse", r: nav.getBoundingClientRect(), ghost: nav.cloneNode(true) }; }
    else if (pill) tbFrom = { kind: "expand", r: pill.getBoundingClientRect() }; }, true);
  const tbMorph = () => { const f = tbFrom; tbFrom = null; if (!f || RM) return;
    if (f.kind === "collapse") { const pill = q('._pill_f8zd9_47'); if (!pill) return; const pr = pill.getBoundingClientRect(), g = f.ghost; g.removeAttribute("aria-label"); g.dataset.nqGhost = "1"; g.setAttribute("aria-hidden", "true");
      Object.assign(g.style, { position: "fixed", left: f.r.left + "px", top: f.r.top + "px", width: f.r.width + "px", height: f.r.height + "px", margin: "0", transform: "none", animation: "none", pointerEvents: "none", zIndex: "19", transformOrigin: "50% 50%" });
      const dx = pr.left + pr.width / 2 - (f.r.left + f.r.width / 2), dy = pr.top + pr.height / 2 - (f.r.top + f.r.height / 2), n = Math.max(1, Math.hypot(dx, dy)), k = Math.min(1, 14 / n); document.body.appendChild(g);
      g.animate([{ translate: "0 0", opacity: 1 }, { translate: `${dx * k}px ${dy * k}px`, opacity: 0 }], { duration: 175, easing: "ease-in-out", fill: "forwards" }).onfinish = () => g.remove(); setTimeout(() => g.remove(), 900);
      pill.style.animation = "none"; pill.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 175, delay: 60, easing: "ease-out", fill: "backwards" }); }
    else { const nav = q('nav[aria-label="工具列"]'); if (!nav) return; const r = nav.getBoundingClientRect(), dx = f.r.left + f.r.width / 2 - r.left - r.width / 2, dy = f.r.top + f.r.height / 2 - r.top - r.height / 2, k = Math.min(1, 14 / Math.max(1, Math.hypot(dx, dy))); nav.style.animation = "none";
      nav.animate([{ opacity: 0, translate: `${dx * k}px ${dy * k}px` }, { opacity: 1, translate: "0 0" }], { duration: 175, easing: "cubic-bezier(.28,.4,.1,1)" }); } };   /* 筆記頁的 animate() 會把時間乘 1.6，175 就是 280 毫秒 */
  new MutationObserver(() => { if (tbFrom) requestAnimationFrame(tbMorph); }).observe(document.body, { childList: true, subtree: true });

  /* ── 自動適應：題目卡停在上方角落而會碰到工具列時，工具列自動精簡（收掉紙張、計算機、設定）；卡片或動畫面板擠到底部時，底部列和對話框自動變窄 ── */
  let fullTool = null, tbcVotes = 0, bbcVotes = 0, dockcVotes = 0;
  let btnZone = null;
  /* 對話框一打開就用對的寬度（以前等兩次巡視，開了兩秒多才突然變窄） */
  new MutationObserver((l) => { if (btnZone && root.classList.contains("nq-ai") && !/\bnq-ai\b/.test(l[0].oldValue || "")) adapt(null, null); }).observe(root, { attributes: true, attributeFilter: ["class"], attributeOldValue: true });
  function adapt(card2, lesson2) { const W = innerWidth; const nav = q('nav[aria-label="工具列"]'); const side = nav?.dataset.side;
    if (nav && !root.classList.contains("nq-tbc")) fullTool = rectOf(nav);
    const top = card2 && fullTool && (!side || side === "top") && card2.t < fullTool.b + 24 && card2.l < fullTool.r + 10 && card2.r > fullTool.l - 10;
    tbcVotes = clamp(tbcVotes + (top ? 1 : -1), -2, 2); if (tbcVotes >= 2 && !root.classList.contains("nq-tbc")) root.classList.add("nq-tbc"); if (tbcVotes <= -2 && root.classList.contains("nq-tbc")) root.classList.remove("nq-tbc");
    const bb = q('button[aria-label="新增頁面"]')?.closest(".glass"); const bbr = bb && !root.classList.contains("nq-bbc") ? (bb.__full = rectOf(bb)) : bb?.__full;
    const lowHit = (r) => r && bbr && r.b > bbr.t - 12 && r.l < bbr.r + 10 && r.r > bbr.l - 10;
    const dk0 = root.classList.contains("nq-ai") ? rectOf(q('._dock_l4mik_1')) : null;
    bbcVotes = lowHit(dk0) ? 2 : clamp(bbcVotes + (lowHit(card2) || lowHit(lesson2) ? 1 : -1), -2, 2); if (bbcVotes >= 2) root.classList.add("nq-bbc"); if (bbcVotes <= -2) root.classList.remove("nq-bbc");
    const dk = root.classList.contains("nq-ai") ? q('._dock_l4mik_1') : null; const dkr = dk && !root.classList.contains("nq-dockc") ? (dk.__full = rectOf(dk)) : dk?.__full;
    const dHit = (r) => r && dkr && r.b > dkr.t - 10 && r.t < dkr.b && r.l < dkr.r + 10 && r.r > dkr.l - 10;
    dockcVotes = dHit(btnZone) ? 2 : clamp(dockcVotes + (dk && (dHit(card2) || dHit(lesson2)) ? 1 : -1), -2, 2); if (dockcVotes >= 2) root.classList.add("nq-dockc"); if (dockcVotes <= -2) root.classList.remove("nq-dockc"); }

  /* ══ 圖片：拍照或選圖片放進頁面（不佔整頁），可以移動、縮放、裁切、刪除。圖片存在頁面版面裡，在筆跡下面，會一起存檔、復原、匯出 PDF、給 AI 看 ══ */
  const imgMenu = document.createElement("div"); imgMenu.id = "nqImgMenu";
  imgMenu.innerHTML = `<button data-a="cam"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v10H4z"/><circle cx="12" cy="13.3" r="3.6"/></svg>拍照</button>
    <button data-a="pick"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-5 4 4 3-3 4 4"/></svg>選圖片</button>
    <button data-a="edit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 3v14h14"/><path d="M3 7h14v14"/></svg>調整這頁的圖片</button><button data-a="text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 6.5h14M12 6.5v12M9 18.5h6"/></svg>文字方塊</button><button data-a="table"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M3.5 10h17M3.5 14.5h17M9.5 5v14M15 5v14"/></svg>表格</button><button data-a="axes"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 20V4M5 4 3 6.5M5 4l2 2.5M4 19h17M21 19l-2.5-2M21 19l-2.5 2"/><path d="M7 16c3-1 5-5 7-9" stroke-dasharray="2 2.4"/></svg>座標軸</button><button data-a="gest"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.4 2.4 0 1 1 3.4 2.2c-.6.3-1 .8-1 1.5v.6M12 17h.01"/></svg>手勢說明</button>`;
  const fileCam = Object.assign(document.createElement("input"), { type: "file", accept: "image/*" }); fileCam.setAttribute("capture", "environment");
  const filePick = Object.assign(document.createElement("input"), { type: "file", accept: "image/*" });
  [fileCam, filePick].forEach((f) => { f.style.display = "none"; document.body.appendChild(f); f.onchange = () => { const x = f.files?.[0]; f.value = ""; if (x) insertImage(x); }; });
  const imgLayer = document.createElement("div"); imgLayer.id = "nqImgLayer";
  const imgBox = document.createElement("div"); imgBox.id = "nqImgBox";
  imgBox.innerHTML = `<div class="full"><img alt=""></div><div class="fr"><img alt=""><div class="tx"></div><div class="sv"></div></div><button class="del" type="button" aria-label="刪除圖片"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="m7 7 10 10M17 7 7 17"/></svg></button>` + ["nw", "ne", "sw", "se"].map((k) => `<span class="h c" data-h="${k}"></span>`).join("") + ["n", "s", "w", "e"].map((k) => `<span class="h e ${k === "n" || k === "s" ? "v" : ""}" data-h="${k}"></span>`).join("");
  const imgBar = document.createElement("div"); imgBar.id = "nqImgBar";
  imgBar.innerHTML = `<button data-a="edit">編輯文字</button><button data-a="r+" data-x="t">＋列</button><button data-a="r-" data-x="t">－列</button><button data-a="c+" data-x="t">＋欄</button><button data-a="c-" data-x="t">－欄</button><button data-a="lab" data-x="a">換標籤</button><button data-a="col" data-x="p">換顏色</button><button data-a="shut" data-x="n">收起</button><button data-a="crop">裁切</button><button data-a="front">移到最上層</button><button data-a="del" class="bad">刪除</button><button data-a="done" class="pri">完成</button>`;
  document.body.append(imgMenu, imgLayer, imgBox, imgBar);
  [imgMenu, imgBox, imgBar, imgLayer].forEach((n) => ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "wheel"].forEach((t) => n.addEventListener(t, (e) => e.stopPropagation(), { passive: t !== "wheel" })));
  const imgBtnSvg = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-5 4 4 3-3 4 4"/></svg>`;
  const ensureImgBtn = () => { const nav = q('nav[aria-label="工具列"]'); if (!nav || nav.querySelector("#nqImgBtn")) return; const ref = nav.querySelector('.ib[aria-label="紙張"]'); if (!ref) return;
    const b2 = document.createElement("button"); b2.type = "button"; b2.id = "nqImgBtn"; b2.className = "ib"; b2.setAttribute("aria-label", "插入圖片"); b2.title = "拍照或放圖片"; b2.innerHTML = imgBtnSvg;
    b2.onclick = (e) => { e.stopPropagation(); toggleImgMenu(b2); }; ref.before(b2); };
  setInterval(ensureImgBtn, 800); setTimeout(ensureImgBtn, 400);
  function toggleImgMenu(b2) { if (imgMenu.classList.contains("on")) { imgMenu.classList.remove("on"); return; } const r = b2.getBoundingClientRect(); const w = 196;
    imgMenu.style.left = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + "px"; imgMenu.style.top = r.bottom + 10 + "px"; imgMenu.classList.add("on"); }
  document.addEventListener("pointerdown", (e) => { if (imgMenu.classList.contains("on") && !e.target.closest?.("#nqImgMenu,#nqImgBtn")) imgMenu.classList.remove("on"); }, true);
  imgMenu.onclick = (e) => { const a = e.target.closest("button")?.dataset.a; if (!a) return; imgMenu.classList.remove("on");
    if (a === "cam") { let left = false; const mark = () => (left = true); addEventListener("blur", mark, { once: true }); document.addEventListener("visibilitychange", mark, { once: true }); fileCam.click();
      setTimeout(() => { removeEventListener("blur", mark); document.removeEventListener("visibilitychange", mark); if (!left) toast("打不開相機，請改選圖片"); }, 1500); }
    else if (a === "pick") filePick.click(); else if (a === "text") newTextBox(); else if (a === "gest") window.__nqGestures?.(); else if (window.__nqInsert?.[a]) window.__nqInsert[a](); else imgEditMode(true); };

  /* 座標：頁面像素 ↔ 螢幕 */
  const geo = (pid) => { if (!ed) return null; const k = ed.r.slots.findIndex((x) => x.id === pid); if (k < 0) return null; const sl = ed.r.slots[k], cv = document.querySelector("canvas.ink-layer"); if (!cv) return null;
    const cr = cv.getBoundingClientRect(), c = ed.cam, sx = cr.width / (ed.r.size?.w || cr.width);
    return { sl, s: c.scale * sx, page: ed.doc.page(pid), toS: (px, py) => [cr.left + (c.x + (sl.x + px) * c.scale) * sx, cr.top + (c.y + (sl.y + py) * c.scale) * sx], toP: (X, Y) => [((X - cr.left) / sx - c.x) / c.scale - sl.x, ((Y - cr.top) / sx - c.y) / c.scale - sl.y] }; };
  const curPid = () => ed?.r.slots[Math.max(0, ed.pageIndex)]?.id;
  const blocksOf = (pg) => pg?.paper?.template?.blocks || [];
  const setBlocks = (pg, blocks, key) => { const t = pg.paper.template; const tpl = blocks.length ? { name: t?.name || "圖片", blocks } : null; ed.doc.setPaper({ ...pg.paper, template: tpl }, [pg.id], key); };
  const estTxtH = (text, size, wpx) => { const mh = window.__nqTxtH?.(String(text), size, wpx); if (mh) return mh + 12; const cpl = Math.max(4, Math.floor(wpx / (size * 1.02))); let hpx = 0; for (const para of String(text).split("\n")) { const head = /^#{1,3}\s/.test(para); const sz = head ? size * 1.25 : size;
      hpx += para.trim() ? Math.max(1, Math.ceil(para.replace(/^#+\s/, "").length / (head ? cpl / 1.25 : cpl))) * sz * 1.55 + (head ? size * 0.5 : 0) : size * 0.6; } return hpx + 12; };
  /* 題目附圖（SVG）→ 透明 PNG，存成講義圖片，跟題目一起貼上 */
  const figPNG = async (svg, dark) => { const vb = /viewBox="([\d.\s-]+)"/.exec(svg); const [, , vw, vh] = vb ? vb[1].trim().split(/\s+/).map(Number) : [0, 0, 300, 200];
    const k = Math.min(3, 900 / Math.max(vw, vh)), cw = Math.round(vw * k), ch = Math.round(vh * k);
    const src2 = svg.replace(/<svg\b/, `<svg width="${cw}" height="${ch}" style="color:${dark ? "#ececf0" : "#26262b"};font-family:Roboto,&quot;Noto Sans TC&quot;,sans-serif"`).replace(/var\(--[\w-]+,\s*([^)]+)\)/g, "$1").replace(/var\(--[\w-]+\)/g, "currentColor");
    const url = URL.createObjectURL(new Blob([src2.includes("xmlns=") ? src2 : src2.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"')], { type: "image/svg+xml" }));
    try { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement("canvas"); c.width = cw; c.height = ch; c.getContext("2d").drawImage(im, 0, 0, cw, ch);
      const blob = await new Promise((r) => c.toBlob(r, "image/png")); const src = await window.__hnqSave(blob, "image/png"); urlCache.set(src, URL.createObjectURL(blob)); return { src, ar: cw / ch }; } finally { URL.revokeObjectURL(url); } };
  window.__nqPasteQ = (it, srcEl) => {
    if (!ed || !it || !(it.q || "").trim()) return; const pid = curPid(); let pg = pid && ed.doc.page(pid); if (!pg) return;
    if (it.fig && !it.__fd && window.__hnqSave) { const dk = (() => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(pg.paper?.color || "#fff"); return m ? 0.3 * parseInt(m[1], 16) + 0.59 * parseInt(m[2], 16) + 0.11 * parseInt(m[3], 16) < 128 : false; })();
      figPNG(it.fig, dk).then((f) => window.__nqPasteQ({ ...it, __fd: 1, __fig: f }, srcEl)).catch((e) => { console.warn(e); window.__nqPasteQ({ ...it, __fd: 1 }, srcEl); }); return; }
    const W = pg.width || 794, size = 13, x = 0.06, w = 0.88, wpx = W * w;
    const text = (it.tag ? "### " + it.tag + "\n" : "") + it.q.trim();
    /* 這題已經在這一頁：再長按一次就在原位置換成最新的題目與附圖（例如題目或圖修正後） */
    const old = blocksOf(pg).find((b) => b.kind === "text" && b.text === text);
    const dropK = new Set(old ? [old, ...blocksOf(pg).filter((b) => b.kind === "image" && Math.abs(b.x - (old.x + 0.02)) < 0.01 && b.y >= old.y && b.y <= old.y + old.h + 30 / pg.height)].map((b) => JSON.stringify(b)) : []);
    const thpx = estTxtH(text, size, wpx), F = it.__fig, fwpx = F ? (it.big ? Math.min(W * 0.62, 480) : Math.min(W * 0.36, 280)) : 0, fhpx = F ? Math.min(fwpx / F.ar, it.big ? 420 : 300) : 0, hpx = thpx + (F ? fhpx + 10 : 0);
    const occ = (y0, y1) => (pg.strokes || []).some((st) => (st.points || []).some((p) => p.y >= y0 && p.y <= y1)) || blocksOf(pg).some((b) => b.y * pg.height < y1 && (b.y + b.h) * pg.height > y0);
    let bottom = 0; for (const st of pg.strokes || []) for (const p of st.points || []) bottom = Math.max(bottom, p.y); for (const b of blocksOf(pg)) bottom = Math.max(bottom, (b.y + b.h) * pg.height);
    let y; if (old) y = old.y * pg.height; else if (!occ(0, 30 + hpx + 24)) y = 30; else if (bottom + 28 + hpx + 260 < pg.height) y = bottom + 28; else y = null;
    let fresh = false;
    const place = () => { pg = ed.doc.page(curPid()) || pg; const base = fresh ? blocksOf(pg).filter((b) => b.kind !== "text" && b.kind !== "image") : blocksOf(pg).filter((b) => !dropK.has(JSON.stringify(b))); const blk = { kind: "text", x, y: y / pg.height, w, h: Math.min(1 - y / pg.height, thpx / pg.height), text, size, dark: true };
      const fb = F ? [{ kind: "image", src: F.src, x: x + 0.02, y: (y + thpx + 4) / pg.height, w: (fhpx * F.ar) / W, h: fhpx / pg.height, cx: 0, cy: 0, cw: 1, ch: 1, ar: F.ar, text: "", accent: false }] : [];
      const fin = () => { setBlocks(pg, [...base, blk, ...fb], "q:" + Date.now()); toast(old ? "已更新這一題" : "已貼上題目"); window.__nqAfterPaste?.(); };
      const g = geo(pg.id); if (!g || RM || !srcEl) { fin(); return; }
      const a = srcEl.getBoundingClientRect(), [tx, ty] = g.toS(x * W + 0, y); const k = (size * g.s) / 14;
      window.__nqHideQ?.(); const fly = document.createElement("div"); fly.className = "nqFly"; fly.textContent = it.q.trim(); { const fe = document.getElementById("nqFig"); if (it.fig && fe && fe.firstElementChild) { const fc = document.createElement("div"); fc.className = "nqFlyFig"; fc.style.width = fe.getBoundingClientRect().width + "px"; fc.append(fe.firstElementChild.cloneNode(true)); fly.append(fc); } } fly.style.left = a.left + "px"; fly.style.top = a.top + "px"; fly.style.width = a.width + "px"; document.body.appendChild(fly);
      const an = fly.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${tx - a.left}px, ${ty + (it.tag ? size * 1.9 * g.s : 0) - a.top}px) scale(${k})`, opacity: 0.25 }], { duration: SP.d * 1000, easing: SP.e });
      setTimeout(fin, SP.d * 1000 * 0.55); an.onfinish = () => fly.remove(); };
    if (y === null) { ed.addPage(); y = 30; fresh = true; setTimeout(place, 90); } else place(); };
  const urlCache = new Map();
  window.__nqInsertImg = (f, o) => insertImage(f, o);
  const srcURL = async (src) => { if (urlCache.has(src)) return urlCache.get(src); const b = await window.__hnqImg(src); const u = URL.createObjectURL(b); urlCache.set(src, u); return u; };

  async function insertImage(file, opt) {
    if (!ed || !window.__hnqSave) { toast("這裡不能放圖片"); return; }
    toast("正在放入圖片…");
    try { const bmp = await createImageBitmap(file); const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)); const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      const g = c.getContext("2d"); const png = /png|gif|webp/.test(file.type); if (!png) { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); } g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
      const type = png ? "image/png" : "image/jpeg"; const blob = await new Promise((r) => c.toBlob(r, type, 0.88)); const src = await window.__hnqSave(blob, type); urlCache.set(src, URL.createObjectURL(blob));
      const pid = curPid(), G = geo(pid); if (!G) throw new Error("no page"); const W = G.page.width, Hh = G.page.height, ar = c.width / c.height;
      let w = Math.min(W * 0.55, c.width), h = w / ar; if (h > Hh * 0.5) { h = Hh * 0.5; w = h * ar; }
      if (opt?.sr) { const a = G.toP(opt.sr.x, opt.sr.y), b = G.toP(opt.sr.x + opt.sr.w, opt.sr.y + opt.sr.h); w = Math.min(W * 0.95, Math.abs(b[0] - a[0])); h = w / ar; if (h > Hh * 0.95) { h = Hh * 0.95; w = h * ar; } }
      const ctr = G.toP(innerWidth / 2, innerHeight / 2); let x = clamp(ctr[0] - w / 2, 0, W - w); let y = clamp(ctr[1] - h / 2, 0, Hh - h);
      if (!opt?.sr) { const B = blocksOf(G.page).map((b) => [b.x * W, b.y * Hh, (b.x + b.w) * W, (b.y + (b.h || 0)) * Hh]); for (const s of G.page.strokes || []) { let a = 1e9, t = 1e9, r = -1e9, b = -1e9; for (const q of s.points || []) { a = Math.min(a, q.x); r = Math.max(r, q.x); t = Math.min(t, q.y); b = Math.max(b, q.y); } if (r > -1e9) B.push([a, t, r, b]); }
        const bad = (Y) => B.some((b) => b[0] < x + w && b[2] > x && b[1] < Y + h + 8 && b[3] > Y - 8);
        if (bad(y)) { let ok = null; const w0 = w, h0 = h, y0 = y; for (const k of [1, 0.8, 0.65, 0.5]) { w = w0 * k; h = h0 * k; x = clamp(ctr[0] - w / 2, 0, W - w); for (let d = 0; d < Hh && ok == null; d += 12) ok = [y0 + d, y0 - d].find((Y) => Y >= 8 && Y + h <= Hh - 8 && !bad(Y)) ?? null; if (ok != null) break; } if (ok == null) { w = w0; h = h0; x = clamp(ctr[0] - w / 2, 0, W - w); } if (ok != null) { y = ok; const sy = G.toS(0, y)[1]; if (sy < 90 || sy + h * G.s > innerHeight - 90) try { ed.panBy(0, Math.max(90, (innerHeight - h * G.s) / 2) - sy); } catch (_) {} } } }
      const blk = { kind: "image", src, x: x / W, y: y / Hh, w: w / W, h: h / Hh, cx: 0, cy: 0, cw: 1, ch: 1, ar, text: "", accent: false };
      if (blocksOf(G.page).length >= 40) { toast("這頁物件太多了"); return; }
      setBlocks(G.page, [...blocksOf(G.page), blk]); imgEditMode(true); setTimeout(() => selectImg(pid, blocksOf(ed.doc.page(pid)).length - 1), 60);
      toast("拖曳移動，拉角落縮放");
    } catch (e) { console.warn(e); toast("圖片放不進去：" + String(e?.message || e).slice(0, 40)); } }

  const EDK = new Set(["image", "text", "table", "axes", "tape", "note"]), isPst = (b) => b?.kind === "tape" || b?.kind === "note", isShp = (b) => b?.kind === "table" || b?.kind === "axes" || isPst(b);   /* 膠帶、便利貼（app/stick.js）移動、改大小走同一套 */
  const AXL = ["x,y", "t,x", "t,v", "t,a", "x,F", "V,I"];
  const shpSVG = (b, w, h) => { const sw = 1.6; if (b.kind === "table") { const R = b.rows || 3, C = b.cols || 3; let d = ""; for (let k = 1; k < R; k++) d += `M0 ${(h * k) / R}H${w}`; for (let k = 1; k < C; k++) d += `M${(w * k) / C} 0V${h}`; return `<svg width="${w}" height="${h}" fill="none" stroke="currentColor" stroke-width="${sw}"><rect x="1" y="1" width="${Math.max(0, w - 2)}" height="${Math.max(0, h - 2)}" rx="5"/><path d="${d}"/></svg>`; }
    const hh = Math.max(7, Math.min(w, h) * 0.05), ox = Math.min(w * 0.12, 40 * w / Math.max(1, b.w * 794)), oy = h - Math.min(h * 0.12, 40 * w / Math.max(1, b.w * 794)); const [X, Y] = String(b.text || "x,y").split(",");
    return `<svg width="${w}" height="${h}" fill="none" stroke="currentColor" stroke-width="${sw}"><path d="M0 ${oy}H${w}M${w - hh} ${oy - hh * 0.6}L${w} ${oy}L${w - hh} ${oy + hh * 0.6}M${ox} ${h}V0M${ox - hh * 0.6} ${hh}L${ox} 0L${ox + hh * 0.6} ${hh}"/><g fill="currentColor" stroke="none" font-style="italic" font-size="${hh * 2.1}"><text x="${w - hh * 1.6}" y="${oy + hh * 2.9}">${X || "x"}</text><text x="${ox + hh * 0.9}" y="${hh * 2}">${Y || "y"}</text></g></svg>`; };
  /* 編輯模式：所有圖片外框亮起，點一下選取；選取後可拖曳、縮放、裁切 */
  let IE = null; // {pid, idx, blk, key, crop, live}
  /* 退場：先播淡出縮小再收掉 */
  const ghostOut = (el) => { if (RM || !el) return; el.classList.remove("out"); void el.offsetWidth; el.classList.add("out"); clearTimeout(el._go); el._go = setTimeout(() => el.classList.remove("out"), 230); };
  function imgEditMode(on) { if (!on && root.classList.contains("nq-imgedit")) ghostOut(imgBar); root.classList.toggle("nq-imgedit", on); if (!on) { selectImg(null); hints(false); return; } hints(true); if (!IE) toast("點一下要調整的物件"); }
  const hints = (on) => { document.querySelectorAll(".nqImgHint").forEach((h) => h.remove()); if (!on || !ed) return;
    for (const sl of ed.r.slots) { const G = geo(sl.id); if (!G) continue; blocksOf(G.page).forEach((b, k) => { if (!EDK.has(b.kind) || (IE && IE.pid === sl.id && IE.idx === k)) return;
      const [X, Y] = G.toS(b.x * G.page.width, b.y * G.page.height); if (Y > innerHeight || Y + b.h * G.page.height * G.s < 0) return; const d2 = document.createElement("div"); d2.className = "nqImgHint";
      Object.assign(d2.style, { left: X + "px", top: Y + "px", width: b.w * G.page.width * G.s + "px", height: b.h * G.page.height * G.s + "px" }); document.body.appendChild(d2); }); } };
  const imgAt = (X, Y) => { if (!ed) return null; for (const sl of ed.r.slots) { const G = geo(sl.id); if (!G) continue; const [px, py] = G.toP(X, Y); const bl = blocksOf(G.page); { const k = window.__nqStick?.at(G.page, px, py) ?? -1; if (k >= 0) return [sl.id, k]; }
      for (let k = bl.length - 1; k >= 0; k--) { const b = bl[k]; if (EDK.has(b.kind) && !isPst(b) && px >= b.x * G.page.width && px <= (b.x + b.w) * G.page.width && py >= b.y * G.page.height && py <= (b.y + b.h) * G.page.height) return [sl.id, k]; } } return null; };
  imgLayer.addEventListener("pointerup", (e) => { imgLayer.style.pointerEvents = "none"; const under = document.elementFromPoint(e.clientX, e.clientY); imgLayer.style.pointerEvents = "";
    const btn = under?.closest?.("button, a, input, [role=button]"); if (btn && !btn.closest("#nqImgBox,#nqImgBar")) { imgEditMode(false); btn.click(); return; } // 點到工具列等按鈕：結束調整並照常按下
    const h2 = imgAt(e.clientX, e.clientY); if (h2) selectImg(h2[0], h2[1]); else imgEditMode(false); });
  /* 直接選圖片、貼上的題目：只有手指長按才進入調整（移動、縮放、裁切、刪除）；筆或手指點兩下都不會 */
  { let tap = null, lastTap = null, hold = 0; const pick = (X, Y) => { const h2 = imgAt(X, Y); if (!h2) return false; if (!root.classList.contains("nq-imgedit")) imgEditMode(true); selectImg(h2[0], h2[1]); try { navigator.vibrate?.(12); } catch (e) {} return true; };
    addEventListener("pointerdown", (e) => { if (e.target?.tagName !== "CANVAS" || e.pointerType === "pen" || !e.isPrimary || root.classList.contains("nq-imgedit")) { clearTimeout(hold); tap = null; return; }
      tap = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; clearTimeout(hold); if (e.pointerType === "touch") hold = setTimeout(() => { if (tap && imgAt(tap.x, tap.y)) { pick(tap.x, tap.y); tap = null; } }, 550); }, true);
    addEventListener("pointermove", (e) => { if (tap && e.pointerId === tap.id && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 10) { tap = null; clearTimeout(hold); } }, true);
    addEventListener("pointerdown", (e) => { if (!e.isPrimary) { tap = null; clearTimeout(hold); } }, true);
    addEventListener("pointerup", (e) => { clearTimeout(hold); if (!tap || e.pointerId !== tap.id) return; const now = performance.now(); if (now - tap.t > 300) { tap = null; return; }
      tap = null; }, true); }
  /* 套索圈到題目文字或圖片：放開筆就選取它，可以拖曳移動、拉角落縮放 */
  const inPoly = (P, x, y) => { let c = false; for (let a = 0, b2 = P.length - 1; a < P.length; b2 = a++) { const A = P[a], B = P[b2]; if ((A.y > y) !== (B.y > y) && x < ((B.x - A.x) * (y - A.y)) / (B.y - A.y) + A.x) c = !c; } return c; };
  addEventListener("pointerup", (e) => { if (!ed || ed.mode !== "lasso" || !ed.scene?.lasso || ed.scene.lasso.length < 3) return; const P = ed.scene.lasso.slice(), all = []; let hit2 = null;
    for (const sl of ed.r.slots) { const pg = ed.doc.page(sl.id); if (!pg) continue; const bl = blocksOf(pg);
      for (let k = bl.length - 1; k >= 0; k--) { const b = bl[k]; if (!EDK.has(b.kind) || b.shut) continue; const W = pg.width, Hh = pg.height; let inside = 0;
        for (const [u, v] of [[0.5, 0.5], [0.15, 0.2], [0.85, 0.2], [0.15, 0.8], [0.85, 0.8]]) if (inPoly(P, sl.x + (b.x + b.w * u) * W, sl.y + (b.y + b.h * v) * Hh)) inside++;
        if (inside >= 4) { hit2 = hit2 || [sl.id, k]; all.push({ pid: sl.id, b }); } } }
    /* 同時圈到筆跡：合成一個選取，不要兩種選取框疊在一起（以前按刪除只刪掉方塊） */
    if (hit2) setTimeout(() => { if (ed.selectedStrokes.length) { ed.__mixSet(all); return; } if (!root.classList.contains("nq-imgedit")) imgEditMode(true); selectImg(hit2[0], hit2[1]); }, 60); }, true);
  function selectImg(pid, idx) { if (IE) { commitImg(); } if (pid != null && blocksOf(ed.doc.page(pid))[idx]?.shut) window.__nqStick?.shut(pid, idx, false); IE = null; imgBox.classList.remove("on", "crop"); imgBar.classList.remove("on"); $("nqImgBar").querySelector('[data-a="crop"]').textContent = "裁切"; if (pid == null) { hints(root.classList.contains("nq-imgedit")); return; }
    const pg = ed.doc.page(pid), b = blocksOf(pg)[idx]; if (!b) return; IE = { pid, idx, blk: { ...b }, key: "nqimg" + Date.now(), crop: false, live: false };
    const isT = b.kind === "text", isS = isShp(b); if (isPst(b)) ed.clearSelection?.(); for (const x of [imgBox, imgBar]) { x.classList.toggle("pst", isPst(b)); x.classList.toggle("nte", b.kind === "note"); } imgBox.classList.toggle("text", isT); imgBar.classList.toggle("text", isT); imgBox.classList.toggle("shp", isS); imgBar.classList.toggle("shp", isS); imgBar.classList.toggle("tbl", b.kind === "table"); imgBar.classList.toggle("axs", b.kind === "axes");
    if (isT) { const tx = imgBox.querySelector(".tx"); tx.innerHTML = ""; for (const ln of String(b.text).split("\n")) { const hd = /^#{1,3}\s+/.exec(ln); const el = document.createElement(hd ? "b" : "div"); el.textContent = hd ? ln.slice(hd[0].length) : ln || "\u00a0"; tx.appendChild(el); } }
    else if (!isS) srcURL(b.src).then((u) => { imgBox.querySelectorAll("img").forEach((im) => (im.src = u)); }).catch(() => {});
    imgBox.classList.add("on"); imgBar.classList.add("on"); hints(true); placeImgBox(); anim(imgBox, [{ transform: "scale(.96)", opacity: 0.5 }, { transform: "none", opacity: 1 }], { k: 0.8 }); }
  /* 盒子跟著畫面（縮放、捲動）走 */
  function placeImgBox() { if (!IE) return; const G = geo(IE.pid); if (!G) return; const b = IE.blk, W = G.page.width, Hh = G.page.height;
    const [X, Y] = G.toS(b.x * W, b.y * Hh), w = b.w * W * G.s, h = b.h * Hh * G.s; Object.assign(imgBox.style, { left: X + "px", top: Y + "px", width: w + "px", height: h + "px" });
    if (isPst(b)) { if (IE.live) window.__nqStick?.paint(imgBox.querySelector(".sv"), G, IE.b0, b, w, h); } else if (isShp(b)) imgBox.querySelector(".sv").innerHTML = shpSVG(b, w, h); else if (b.kind === "text") { Object.assign(imgBox.querySelector(".tx").style, { width: w + "px", fontSize: (b.size || 15) * G.s + "px" }); } else {
    const fw = w / b.cw, fh = h / b.ch, fx = -b.cx * fw, fy = -b.cy * fh; const fi = imgBox.querySelector(".fr img"); Object.assign(fi.style, { left: fx + "px", top: fy + "px", width: fw + "px", height: fh + "px" });
    Object.assign(imgBox.querySelector(".full").style, { left: fx + "px", top: fy + "px", width: fw + "px", height: fh + "px" }); }
    const pos = { nw: [0, 0], ne: [w, 0], sw: [0, h], se: [w, h], n: [w / 2, 0], s: [w / 2, h], w: [0, h / 2], e: [w, h / 2] };
    imgBox.querySelectorAll(".h").forEach((hd) => { const p2 = pos[hd.dataset.h]; hd.style.left = p2[0] + "px"; hd.style.top = p2[1] + "px"; });
    /* 編輯列：物件上方或下方，選不會碰到題目卡、工具列的那一邊 */
    const bw = Math.min(imgBar.offsetWidth || 260, innerWidth - 16), bl = clamp(X + w / 2 - bw / 2, 8, innerWidth - bw - 8); const blockers = [card.classList.contains("min") || card.hidden ? null : cardRect(), rectOf(q('nav[aria-label="工具列"]'))].filter(Boolean);
    const cands = [Y - 52, Y + h + 12].filter((t) => t > 8 && t < innerHeight - 52); const okT = cands.find((t) => !blockers.some((o) => hit({ l: bl, r: bl + bw, t, b: t + 44 }, o, 2)));
    imgBar.style.left = bl + "px"; { const v = rectOf(q('nav[aria-label="工具列"]')), nb = v && v.r - v.l > v.b - v.t && v.t < innerHeight / 2 ? v.b : 0; imgBar.style.top = (okT ?? clamp(Math.max(Y, nb) + 14, 8, innerHeight - 60)) + "px"; }; }
  /* 拖曳中：先把頁面上的那張拿掉（同一個復原步驟），只顯示預覽，放開再放回去 */
  const liveStart = () => { if (!IE || IE.live) return; imgBox.classList.add("live"); if (isPst(IE.blk)) { IE.live = true; IE.b0 = { ...IE.blk }; window.__nqPst.hide({ pid: IE.pid, nid: IE.blk.nid }); placeImgBox(); return; } const pg = ed.doc.page(IE.pid); const bl = blocksOf(pg).slice(); bl.splice(IE.idx, 1); setBlocks(pg, bl, IE.key); IE.live = true; };
  function commitImg() { imgBox.classList.remove("live"); if (!IE || !IE.live) return; if (isPst(IE.blk)) { IE.live = false; window.__nqPst.hide(null); const p = ed.doc.page(IE.pid), k = blocksOf(p).findIndex((x) => x.nid === IE.blk.nid), a = IE.b0, z = IE.blk; if (k < 0) return; IE.idx = k; const mv = Math.abs(a.w - z.w) < 1e-9 && Math.abs(a.h - z.h) < 1e-9; if (a.x !== z.x || a.y !== z.y || !mv) window.__nqPst.put(IE.pid, k, z, mv ? (z.x - a.x) * p.width : 0, mv ? (z.y - a.y) * p.height : 0); return; } const pg = ed.doc.page(IE.pid); if (!pg) { IE.live = false; return; } const bl = blocksOf(pg).slice(); bl.splice(Math.min(IE.idx, bl.length), 0, { ...IE.blk }); setBlocks(pg, bl, IE.key); IE.live = false; }
  let ig = null;
  imgBox.querySelector(".del").addEventListener("click", (e) => { e.stopPropagation(); imgBar.querySelector('[data-a="del"]').click(); });
  imgBox.addEventListener("pointerdown", (e) => { if (!IE || e.target.closest(".del")) return; e.preventDefault(); const G = geo(IE.pid); if (!G) return; const hd = e.target.closest(".h")?.dataset.h || "move";
    if (!IE.crop && hd.length === 1 && IE.blk.kind !== "text" && !isShp(IE.blk)) return; ig = { id: e.pointerId, hd, x: e.clientX, y: e.clientY, b0: { ...IE.blk }, G }; imgBox.setPointerCapture(e.pointerId); liveStart(); });
  imgBox.addEventListener("pointermove", (e) => { if (!ig || e.pointerId !== ig.id) return; const { G, b0, hd } = ig, W = G.page.width, Hh = G.page.height; const dx = (e.clientX - ig.x) / G.s / W, dy = (e.clientY - ig.y) / G.s / Hh; const b = { ...b0 };
    if (hd === "move") { if (IE.crop) { // 裁切時拖中間：移動裁切框（圖片不動）
        const fw = b0.w / b0.cw, fh = b0.h / b0.ch; b.cx = clamp(b0.cx + dx / fw, 0, 1 - b0.cw); b.cy = clamp(b0.cy + dy / fh, 0, 1 - b0.ch); b.x = b0.x + (b.cx - b0.cx) * fw; b.y = b0.y + (b.cy - b0.cy) * fh; }
      else if (isPst(b0)) { b.x = clamp(b0.x + dx, 0, 1 - b0.w); b.y = clamp(b0.y + dy, 0, 1 - b0.h); } else { b.x = clamp(b0.x + dx, -b0.w * 0.8, 1 - b0.w * 0.2); b.y = clamp(b0.y + dy, -b0.h * 0.8, 1 - b0.h * 0.2); } }
    else if (isShp(b0)) { // 表格、座標軸：四邊與角落自由改大小（不必等比例）
      const tp = b0.kind === "tape", mw = (tp ? 20 : isPst(b0) ? 90 : 40) / W, mh = (tp ? 12 : isPst(b0) ? 70 : 30) / Hh; if (hd.includes("e")) b.w = clamp(b0.w + dx, mw, 1.2); if (hd.includes("w")) { b.w = clamp(b0.w - dx, mw, 1.2); b.x = b0.x + b0.w - b.w; }
      if (hd.includes("s")) b.h = clamp(b0.h + dy, mh, 1.2); if (hd.includes("n")) { b.h = clamp(b0.h - dy, mh, 1.2); b.y = b0.y + b0.h - b.h; } if (isPst(b0)) { if (b.x < 0) { b.w += b.x; b.x = 0; } if (b.y < 0) { b.h += b.y; b.y = 0; } b.w = Math.min(b.w, 1 - b.x); b.h = Math.min(b.h, 1 - b.y); } }
    else if (b0.kind === "text") { // 題目文字：角落＝字和框一起等比例縮放（10–28 號字），左右邊＝改寬度、自動換行
      if (hd.length === 2) { const sxn = hd.includes("e") ? 1 : -1; const pxW = b0.w * W; const s0 = b0.size || 15; const size2 = clamp(s0 * Math.max(0.2, (pxW + sxn * dx * W) / pxW), 10, 28); const k = size2 / s0;
        b.size = Math.round(size2 * 10) / 10; b.w = Math.min(b0.w * k, 1); b.h = b0.h * k; if (sxn < 0) b.x = b0.x + b0.w - b.w; if (!hd.includes("s")) b.y = b0.y + b0.h - b.h; }
      else if (hd === "e" || hd === "w") { const sxn = hd === "e" ? 1 : -1; const w2 = clamp(b0.w + sxn * dx, 0.12, 1); b.w = w2; if (sxn < 0) b.x = b0.x + b0.w - w2; b.h = Math.min(1 - b.y, estTxtH(b.text, b.size || 15, w2 * W) / Hh); } }
    else if (!IE.crop) { // 角落：等比例縮放，對角固定
      const sxn = hd.includes("e") ? 1 : -1, syn = hd.includes("s") ? 1 : -1; const pxW = b0.w * W, pxH = b0.h * Hh; const k = Math.max(0.08, Math.max((pxW + sxn * dx * W) / pxW, (pxH + syn * dy * Hh) / pxH));
      b.w = b0.w * k; b.h = b0.h * k; if (sxn < 0) b.x = b0.x + b0.w - b.w; if (syn < 0) b.y = b0.y + b0.h - b.h; }
    else { // 裁切把手：調整裁切範圍，圖片位置不變
      const fw = b0.w / b0.cw, fh = b0.h / b0.ch, fx = b0.x - b0.cx * fw, fy = b0.y - b0.cy * fh; let L = b0.x, T = b0.y, R = b0.x + b0.w, B = b0.y + b0.h; const mw = fw * 0.05, mh = fh * 0.05;
      if (hd.includes("w")) L = clamp(L + dx, fx, R - mw); if (hd.includes("e")) R = clamp(R + dx, L + mw, fx + fw); if (hd.includes("n")) T = clamp(T + dy, fy, B - mh); if (hd.includes("s")) B = clamp(B + dy, T + mh, fy + fh);
      b.x = L; b.y = T; b.w = R - L; b.h = B - T; b.cx = (L - fx) / fw; b.cy = (T - fy) / fh; b.cw = b.w / fw; b.ch = b.h / fh; }
    IE.blk = b; placeImgBox(); });
  /* 選取圖片時蓋著一層，兩指手勢傳不到紙上：第二指碰到就取消拖曳，改成縮放、移動整張紙 */
  { const F = new Map(); let P = null; const mid = () => { const [a, b] = [...F.values()], h = ed.host.getBoundingClientRect(); return [{ x: (a.x + b.x) / 2 - h.left, y: (a.y + b.y) / 2 - h.top }, Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))]; };
    const on = (e) => e.pointerType === "touch" && root.classList.contains("nq-imgedit") && e.target.closest?.("#nqImgBox,#nqImgLayer");
    const end = (e) => { if (!F.delete(e.pointerId)) return; if (P && F.size < 2) { P = null; ed.input.h.gestureEnd(); } if (e.type === "pointerup" && end.p) { e.stopPropagation(); } if (!F.size) end.p = 0; };
    addEventListener("pointerdown", (e) => { if (!on(e)) return; F.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (F.size !== 2 || !ed) { if (F.size > 2) e.stopPropagation(); return; } e.stopPropagation(); end.p = 1;
      if (ig) { IE.blk = { ...ig.b0 }; ig = null; commitImg(); placeImgBox(); hints(true); } const [m, d] = mid(); P = { m, d }; ed.input.h.gestureStart(); }, true);
    addEventListener("pointermove", (e) => { if (!F.has(e.pointerId)) return; F.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (!P) return; e.stopPropagation(); const [m, d] = mid(); ed.input.h.gesture({ ratio: d / P.d, mid: m, startMid: P.m }); }, true);
    addEventListener("pointerup", end, true); addEventListener("pointercancel", end, true); }
  const igEnd = (e) => { if (!ig || e.pointerId !== ig.id) return; const mv = ig.quick; ig = null; commitImg(); if (mv) { imgEditMode(false); imgBar.classList.remove("out"); root.classList.remove("nq-pstmv"); } else hints(true); };
  /* 便利貼上緣直接拖：跳過選取，放開就好 */
  window.__nqImg = { geo, curPid, blocksOf, setBlocks, clamp, toast, grab: (pid, idx, e) => { root.classList.add("nq-imgedit", "nq-pstmv"); selectImg(pid, idx); hints(false); const G = geo(pid); if (!IE || !G) return; ig = { id: e.pointerId, hd: "move", x: e.x, y: e.y, b0: { ...IE.blk }, G, quick: true }; try { imgBox.setPointerCapture(e.pointerId); } catch (_) {} liveStart(); },
    pick: (pid, idx) => { imgEditMode(true); selectImg(pid, idx); } };
  imgBox.addEventListener("pointerup", igEnd); imgBox.addEventListener("pointercancel", igEnd);
  imgBar.onclick = (e) => { const a = e.target.closest("button")?.dataset.a; if (!a || !IE) return;
    if (a === "crop") { IE.crop = !IE.crop; imgBox.classList.toggle("crop", IE.crop); e.target.textContent = IE.crop ? "完成裁切" : "裁切"; anim(imgBox, [{ transform: "scale(.98)" }, { transform: "none" }]); }
    else if (a === "del" && isPst(IE.blk)) { const p = IE.pid, k = IE.idx, n = IE.blk.kind === "tape"; IE = null; window.__nqPst.hide(null); window.__nqPst.put(p, k, null); imgEditMode(false); toast(n ? "已刪除膠帶" : "已刪除便利貼"); }
    else if (a === "col") { const bl = blocksOf(ed.doc.page(IE.pid)).slice(); const b = { ...bl[IE.idx] }; b.c = ((b.c || 0) + 1) % window.__nqPst.C.length; bl[IE.idx] = b; IE.blk.c = b.c; setBlocks(ed.doc.page(IE.pid), bl, IE.key); window.__nqStick?.color(b.kind, b.c); }
    else if (a === "shut") { const p = IE.pid, k = IE.idx; imgEditMode(false); window.__nqStick?.shut(p, k, true); }
    else if (a === "del") { const pg = ed.doc.page(IE.pid); if (!IE.live) { const bl = blocksOf(pg).slice(); bl.splice(IE.idx, 1); setBlocks(pg, bl, IE.key); } IE.live = false; const wk = IE.blk.kind; IE = null; imgEditMode(false); toast({ text: "已刪除文字", table: "已刪除表格", axes: "已刪除座標軸" }[wk] || "已刪除圖片"); }
    else if (a === "front") { const pg = ed.doc.page(IE.pid); const bl = blocksOf(pg).slice(); const [b] = bl.splice(IE.idx, 1); bl.push(b); setBlocks(pg, bl, IE.key); IE.idx = bl.length - 1; toast("已移到最上層"); }
    else if (/^[rc][+-]$/.test(a) || a === "lab") { const pg = ed.doc.page(IE.pid); const bl = blocksOf(pg).slice(); const b = { ...bl[IE.idx] }; if (!b) return;
      if (a === "lab") { const i = AXL.indexOf(b.text || "x,y"); b.text = AXL[(i + 1) % AXL.length]; toast("標籤：" + b.text.replace(",", "、")); }
      else { const k = a[0] === "r" ? "rows" : "cols", mx = k === "rows" ? 20 : 12; const v = clamp((b[k] || 3) + (a[1] === "+" ? 1 : -1), 1, mx); if (v === (b[k] || 3)) { toast(a[1] === "+" ? "不能再多了" : "至少一格"); return; } b[k] = v;
        if (k === "rows") { const per = b.h / (v + (a[1] === "+" ? -1 : 1)); b.h = clamp(b.h + (a[1] === "+" ? per : -per), 30 / pg.height, 1 - b.y); } toast(`${b.rows || 3} 列 × ${b.cols || 3} 欄`); }
      bl[IE.idx] = b; setBlocks(pg, bl, IE.key); IE.blk = { ...b }; placeImgBox(); }
    else if (a === "done") imgEditMode(false);
    else if (a === "edit" && IE?.blk.kind === "text") { const pid = IE.pid, idx = IE.idx; imgEditMode(false); setTimeout(() => editTextBox(pid, idx), 60); } };
  /* 文字方塊：打字的文字，放在紙上（筆跡下面），可以移動、縮放、改字；字跟手寫一樣是深色 */
  function newTextBox(put) { if (!ed) return; put = typeof put === "string" ? put.slice(0, 3000) : ""; const pid = curPid(), G = geo(pid); if (!G) return; const W = G.page.width, Hh = G.page.height; const [cx, cy] = G.toP(innerWidth / 2, innerHeight * 0.4);
    const w = 0.5, size = 15, x = clamp(cx / W - w / 2, 0.02, 1 - w - 0.02); let y = clamp(cy / Hh, 0.02, 0.9);
    try { const bh = estTxtH(put || "文字", size, w * W) / Hh, pad = 14 / Hh, x0 = x * W - 10, x1 = (x + w) * W + 10, B = [];
      for (const st of G.page.strokes || []) { let a = 1e9, b2 = -1e9, l = 1e9, r = -1e9; for (const q of st.points || []) { if (q.y < a) a = q.y; if (q.y > b2) b2 = q.y; if (q.x < l) l = q.x; if (q.x > r) r = q.x; } if (r >= x0 && l <= x1) B.push([a / Hh, b2 / Hh]); }
      for (const k of blocksOf(G.page)) if (k.x * W <= x1 && (k.x + k.w) * W >= x0) B.push([k.y, k.y + (k.h || 0)]);
      const free = (y0) => { let yy = y0; for (let g = 0; g < 400; g++) { const hit = B.find(([a, b2]) => b2 + pad > yy && a - pad < yy + bh); if (!hit) return yy; yy = hit[1] + pad; } return null; };
      const top0 = (window.__nqTopY?.() ?? 28) / Hh; let f = free(y); if (f == null || f + bh > 0.96) f = free(Math.max(0.02, top0)); if (f != null && f + bh <= 0.96) y = f; } catch (_) {}
    const blk = { kind: "text", x, y, w, h: estTxtH(put || "文字", size, w * W) / Hh, text: put || "文字", size, dark: true }; const key = "tb" + Date.now();
    setBlocks(G.page, [...blocksOf(G.page), blk], key); try { const [, sy] = G.toS(0, y * Hh); if (sy < 70 || sy > innerHeight * 0.7) { ed.panBy(0, innerHeight * 0.35 - sy); } } catch (_) {} if (put) return toast("已放到筆記"); setTimeout(() => editTextBox(pid, blocksOf(ed.doc.page(pid)).length - 1, key, true), 40); }
  function editTextBox(pid, idx, key, fresh) { const G = geo(pid); if (!G) return; let pg = ed.doc.page(pid); const b = blocksOf(pg)[idx]; if (!b || b.kind !== "text") return; key = key || "tb" + Date.now();
    const W = G.page.width, Hh = G.page.height; const [X, Y] = G.toS(b.x * W, b.y * Hh); const fs = (b.size || 15) * G.s;
    const bl = blocksOf(pg).slice(); bl.splice(idx, 1); setBlocks(pg, bl, key);
    const ta = document.createElement("textarea"); ta.id = "nqTxEd"; { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec((pg.background ? pg.paper : window.__nqPaperView(pg.paper))?.color || "#fff"), dk = m && 0.3 * parseInt(m[1], 16) + 0.59 * parseInt(m[2], 16) + 0.11 * parseInt(m[3], 16) < 128; ta.style.color = dk ? "#ececf0" : "#26262b"; } const tx = fresh ? null : window.__lnTx?.(b.text); ta.value = fresh ? "" : tx ? tx.show : b.text; ta.placeholder = "輸入文字…"; Object.assign(ta.style, { left: X - 10 + "px", top: Y - 6 + "px", width: Math.max(80, b.w * W * G.s) + 20 + "px", fontSize: fs + "px", padding: "6px 10px", boxSizing: "border-box" });
    const bt = document.createElement("button"); bt.id = "nqTxDone"; bt.textContent = "完成"; document.body.append(ta, bt);
    let fz = fs; const fit = () => { ta.style.height = "auto"; ta.style.height = Math.max(fz * 1.7 + 12, ta.scrollHeight) + "px"; const r = { top: ta.offsetTop, right: ta.offsetLeft + ta.offsetWidth, bottom: ta.offsetTop + ta.offsetHeight }; const up = r.top - 44 > 8, dn = !up && r.bottom + 50 < innerHeight, side = !up && !dn && r.right + 90 < innerWidth; /* 上下都放不下（鍵盤開著、打了很多行）：放到右邊，再不行就疊在右上角，不要掉到鍵盤下面 */
      bt.style.left = (side ? r.right + 8 : clamp(r.right - 80, 8, innerWidth - 90)) + "px"; bt.style.top = (up ? r.top - 44 : dn ? r.bottom + 8 : side ? innerHeight - 46 : 72) + "px"; };
    fit(); /* 紙縮放、捲動時輸入框跟著走 */ const stick = window.__nqTxPlace = () => { if (done) return; const g = geo(pid); if (!g) return; const [x, y] = g.toS(b.x * W, b.y * Hh); fz = (b.size || 15) * g.s; Object.assign(ta.style, { left: x - 10 + "px", top: y - 6 + "px", width: Math.max(80, b.w * W * g.s) + 20 + "px", fontSize: fz + "px" }); fit(); };
    const camOff = ed.events?.on?.("camera", stick); ta.addEventListener("input", () => { fit(); window.__ntView?.caret?.(ed); }); ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove"].forEach((t) => { ta.addEventListener(t, (e) => e.stopPropagation(), { passive: true }); bt.addEventListener(t, (e) => e.stopPropagation(), { passive: true }); });
    const away = (e) => { if (!ta.contains(e.target) && !bt.contains(e.target) && e.target.closest?.("button,[role=button]")) finish(); }; addEventListener("pointerdown", away, true);
    let done = false; const finish = () => { if (done) return; done = true; removeEventListener("pointerdown", away, true); camOff?.(); window.__nqTxPlace = null; const txt = (tx ? tx.back(ta.value) : ta.value).replace(/\s+$/, ""); pg = ed.doc.page(pid);
      if (txt) { const nb = { ...b, text: txt.slice(0, 3000), h: Math.min(1 - b.y, estTxtH(txt, b.size || 15, b.w * W) / Hh) }; const bl2 = blocksOf(pg).slice(), sm = JSON.stringify(b), old = bl2.findIndex((x) => JSON.stringify(x) === sm); /* 打字中按了復原，原本那塊已經回到紙上：換掉它，不要多放一塊 */ bl2.splice(old >= 0 ? old : Math.min(idx, bl2.length), old >= 0 ? 1 : 0, nb); setBlocks(pg, bl2, key); }
      else if (!fresh) toast("已刪除空白方塊");
      if (!RM && ta.animate) { [ta, bt].forEach((n) => { n.style.pointerEvents = "none"; n.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.96)" }], { duration: 170, easing: "ease-in", fill: "forwards" }).onfinish = () => n.remove(); setTimeout(() => n.remove(), 450); }); } else { ta.remove(); bt.remove(); } };
    bt.onclick = finish; ta.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== ta) finish(); }, 150)); setTimeout(() => ta.focus(), 30); }
  window.__nqTextBox = newTextBox;
  /* 單頁存成圖片：能分享就打開分享面板（可直接傳 LINE），不行就下載 PNG */
  /* 筆盒：工具列的筆旁邊放 3–5 支常用的筆，點一下就換；長按換成別支或移出 */
  { const PBK = "nq:penbox"; const S = () => window.__hnqSet?.get?.(); const pens = () => (S()?.pens || []).filter((p) => p.kind === "pen");
    const ids = () => { let v = null; try { v = JSON.parse(localStorage.getItem(PBK) || "null"); } catch (e) {} const all = pens().map((p) => p.id); if (!Array.isArray(v)) v = all.slice(0, 3); return v.filter((i) => all.includes(i)).slice(0, 5); };
    const save = (v) => { try { localStorage.setItem(PBK, JSON.stringify(v.slice(0, 5))); } catch (e) {} sig = ""; };
    const box = document.createElement("span"); box.id = "nqPB";
    /* 收起筆盒：點最後的小箭頭，筆會依序縮回箭頭裡；再點一次展開。記住這台裝置的選擇 */
    const setCl = (c, quiet) => { box.classList.toggle("cl", c); try { localStorage.setItem("nq:pbHide", c ? "1" : "0"); } catch (e) {} const t = box.querySelector(".pbt"); if (t) { t.setAttribute("aria-label", c ? "展開筆盒" : "收起筆盒"); t.title = c ? "展開筆盒" : "收起筆盒"; } if (!quiet) toast(c ? "筆盒已收起" : "筆盒已展開"); };
    try { if (localStorage.getItem("nq:pbHide") === "1") box.classList.add("cl"); } catch (e) {} let sig = "", hold = 0, held = false;
    const pick = (id) => { window.__hnqSet.set((s) => ({ ...s, activePenId: id })); window.__hnqUI?.set?.((u) => ({ ...u, tool: "pen", lastInkTool: "pen", panel: null })); sig = ""; tick(); };
    const menu = document.createElement("div"); menu.id = "nqPBM"; document.body.appendChild(menu); ["pointerdown", "pointerup", "touchstart"].forEach((t) => menu.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
    const openMenu = (anchor, slot) => { const cur = ids(); const list = pens().filter((p) => !cur.includes(p.id) || p.id === cur[slot]);
      menu.innerHTML = `<small style="padding:6px 12px 2px;opacity:.55;font-size:12px">${slot == null ? "放進筆盒" : "換成哪一支？"}</small>` + list.map((p) => `<button data-id="${p.id}"><i style="width:14px;height:14px;border-radius:50%;flex:none;background:${p.style.color}"></i>${escH(p.name)}</button>`).join("") + (slot != null ? `<button data-rm="1" style="color:#ff3b30">移出筆盒</button>` : "");
      const r = anchor.getBoundingClientRect(); menu.style.left = clamp(r.left + r.width / 2 - 100, 8, innerWidth - 216) + "px"; menu.style.top = Math.min(innerHeight - 320, r.bottom + 10) + "px"; menu.classList.add("on");
      menu.onclick = (e) => { const b2 = e.target.closest("button"); if (!b2) return; const v = ids(); if (b2.dataset.rm) { if (v.length <= 1) { toast("筆盒至少一支"); return; } v.splice(slot, 1); save(v); toast("已移出筆盒"); }
        else if (slot == null) { v.push(b2.dataset.id); save(v); pick(b2.dataset.id); toast("已放進筆盒"); } else { v[slot] = b2.dataset.id; save(v); pick(b2.dataset.id); } menu.classList.remove("on"); tick(); }; };
    document.addEventListener("pointerdown", (e) => { if (menu.classList.contains("on") && !e.target.closest?.("#nqPBM")) menu.classList.remove("on"); }, true);
    box.addEventListener("pointerdown", (e) => { const d = e.target.closest(".pbd"); if (!d) return; e.stopPropagation(); held = false; clearTimeout(hold); if (d.dataset.slot != null) hold = setTimeout(() => { held = true; try { navigator.vibrate?.(12); } catch (e2) {} openMenu(d, +d.dataset.slot); }, 480); });
    ["pointerup", "pointercancel", "pointerleave"].forEach((t) => box.addEventListener(t, () => clearTimeout(hold)));
    box.addEventListener("click", (e) => { if (e.target.closest(".pbt")) { e.stopPropagation(); setCl(!box.classList.contains("cl")); return; } const d = e.target.closest(".pbd"); if (!d) return; e.stopPropagation(); if (held) { held = false; return; } if (d.classList.contains("add")) openMenu(d, null); else pick(d.dataset.id); });
    box.addEventListener("contextmenu", (e) => e.preventDefault());
    function tick() { const nav = q('nav[aria-label="工具列"]'), s = S(); if (!nav || !s) return; const pb = nav.querySelector('.ib[aria-label="筆"]'); if (!pb) return; if (box.previousElementSibling !== pb) pb.after(box);
      const v = ids(), tool = window.__hnqUI?.get?.()?.tool; const P = pens(); const k = JSON.stringify([v, s.activePenId, tool, P.map((p) => p.style.color + p.style.width), window.__ntPage && __ntPage.paper()]); if (k === sig) return; sig = k;
      box.innerHTML = v.map((id, i) => { const p = P.find((x) => x.id === id); const dd = clamp(6 + p.style.width * 1.6, 8, 16); return `<button type="button" class="pbd${tool === "pen" && s.activePenId === id ? " on" : ""}" data-id="${id}" data-slot="${i}" aria-label="${escH(p.name)}" title="${escH(p.name)}（長按更換）" style="--c:${window.__ntPage ? __ntPage.show(p.style.color) : p.style.color};--d:${dd}px"><i data-ik="${window.__ntPage ? __ntPage.near(__ntPage.show(p.style.color)) : ""}"></i></button>`; }).join("") + (v.length < 5 && P.length > v.length ? `<button type="button" class="pbd add" aria-label="放一支筆進筆盒"><i>+</i></button>` : "") + `<button type="button" class="pbt" aria-label="${box.classList.contains("cl") ? "展開筆盒" : "收起筆盒"}"><svg viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 3 4.5 6l3 3"/></svg></button>`;
      box.querySelectorAll(".pbd").forEach((d, k, all) => d.style.setProperty("--k", all.length - 1 - k)); }
    setInterval(tick, 500); setTimeout(tick, 300);
    /* 窄工具列可以左右滑；兩端淡出提示還有工具 */
    setInterval(() => { const nav = q('nav[aria-label="工具列"]'); if (!nav || nav.dataset.nqGhost != null) { tbL.classList.remove("on"); tbR.classList.remove("on"); return; } const over = nav.scrollWidth - nav.clientWidth > 2; nav.style.setProperty("--nqML", over && nav.scrollLeft > 2 ? "18px" : "0px"); nav.style.setProperty("--nqMR", over && nav.scrollLeft < nav.scrollWidth - nav.clientWidth - 2 ? "18px" : "0px");
      /* 看得出能滑：邊緣出現小箭頭，點一下就往那邊捲 */
      const r = nav.getBoundingClientRect(), side = !nav.dataset.side || nav.dataset.side === "top"; const L = side && over && nav.scrollLeft > 2, R = side && over && nav.scrollLeft < nav.scrollWidth - nav.clientWidth - 2;
      for (const [el, on, x] of [[tbL, L, r.left + 2], [tbR, R, r.right - 30]]) { el.classList.toggle("on", on); if (on) { el.style.left = Math.round(x) + "px"; el.style.top = Math.round(r.top + r.height / 2 - 14) + "px"; } } }, 250);
    const mk = (d) => { const b2 = document.createElement("button"); b2.type = "button"; b2.className = "nqTbMore"; b2.setAttribute("aria-label", d > 0 ? "更多工具" : "前面的工具"); b2.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${d > 0 ? "m9.5 6 6 6-6 6" : "M14.5 6 8.5 12l6 6"}"/></svg>`;
      b2.onclick = () => { const nav = q('nav[aria-label="工具列"]'); nav?.scrollBy({ left: d * nav.clientWidth * 0.6, behavior: "smooth" }); }; ["pointerdown", "touchstart"].forEach((t) => b2.addEventListener(t, (e) => e.stopPropagation(), { passive: true })); document.body.appendChild(b2); return b2; };
    const tbL = mk(-1), tbR = mk(1); }
  /* 計時考試：倒數、答案和 AI 鎖住；交卷後 AI 逐題批改並列成績單 */
  { const EK = "nq:exam"; const pill = document.createElement("div"); pill.id = "nqExam"; pill.innerHTML = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.5 1.5M10 3.5h4"/></svg><span>00:00</span><button type="button">交卷</button>`;
    const set = document.createElement("div"); set.id = "nqExamSet"; set.innerHTML = `<h3>計時考試</h3><p>開始後答案和 AI 會鎖住，時間到自動交卷，交卷後 AI 逐題批改。</p><div class="ch">${[10, 20, 30, 45, 60, 90].map((m) => `<button type="button" data-m="${m}">${m} 分鐘</button>`).join("")}</div><div class="go"><button type="button" data-g="x">取消</button><button type="button" class="pri" data-g="s">開始</button></div>`;
    document.body.append(pill, set); [pill, set].forEach((n) => ["pointerdown", "pointerup", "touchstart"].forEach((t) => n.addEventListener(t, (e) => e.stopPropagation(), { passive: true })));
    let X = null, tmr = 0, pick = +(store.get("nq:examMin") || 30), sure = 0; const span = pill.querySelector("span"), btn = pill.querySelector("button");
    const fmt = (ms) => { const t = Math.max(0, Math.round(ms / 1000)); const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s2 = t % 60; return (h ? h + ":" + String(m).padStart(2, "0") : String(m).padStart(2, "0")) + ":" + String(s2).padStart(2, "0"); };
    const save = () => { try { X ? localStorage.setItem(EK, JSON.stringify(X)) : localStorage.removeItem(EK); } catch (e) {} };
    const tick = () => { if (!X) return; const cur = window.__hnqLib?.()?.get?.()?.currentId; if (X.nb && cur && cur !== X.nb) { if (!X.pa) { X.pa = Date.now(); save(); toast("換到別本筆記，考試暫停；點計時器回到考試"); } pill.classList.add("pause"); span.textContent = "暫停 " + fmt(X.end - X.pa); return; } if (X.pa) { X.end += Date.now() - X.pa; X.pa = 0; save(); pill.classList.remove("pause"); } const left = X.end - Date.now(); span.textContent = fmt(left); pill.classList.toggle("warn", left <= 60000);
      for (const [k, ms, msg] of [["w5", 300000, "剩 5 分鐘"], ["w1", 60000, "剩 1 分鐘"]]) if (left <= ms && !X[k] && X.min * 60000 > ms) { X[k] = 1; save(); toast(msg); pill.classList.remove("tick"); void pill.offsetWidth; pill.classList.add("tick"); try { navigator.vibrate?.([30, 60, 30]); } catch (e) {} }
      if (left <= 0) submit(true); };
    const begin = (min) => { X = { start: Date.now(), end: Date.now() + min * 60000, min, nb: window.__hnqLib?.()?.get?.()?.currentId }; save(); run(); toast(`開始，${min} 分鐘`); };
    const run = () => { root.classList.add("nq-exam"); try { setAns(false, true); } catch (e) {} setAI(false); pill.classList.add("on"); clearInterval(tmr); tmr = window.setInterval(tick, 500); tick(); };
    function submit(auto) { if (!X) return; const used = Math.min(Date.now(), X.end) - X.start, min = X.min; X = null; save(); clearInterval(tmr); root.classList.remove("nq-exam"); pill.classList.remove("on", "warn"); btn.classList.remove("sure"); btn.textContent = "交卷";
      toast(auto ? "時間到，已交卷" : "已交卷，批改中");
      setTimeout(() => { setAI(true); setTimeout(() => fillAsk(`我剛完成一次計時考試（限時 ${min} 分鐘，實際用了 ${fmt(used)}${auto ? "，時間到被收卷" : ""}）。請看這一頁我寫的作答，對照題目逐題批改：每題給分（總分 100，依題數平均分配，部分正確給部分分）、指出錯在哪一步、寫出正確作法的關鍵一步。最後做一張成績單：總分、每題得分、花最多時間或最需要加強的觀念、下一步該練什麼。`, true), 320); }, 500); }
    btn.onclick = () => { if (!sure) { sure = setTimeout(() => { sure = 0; btn.classList.remove("sure"); btn.textContent = "交卷"; }, 3000); btn.classList.add("sure"); btn.textContent = "確定交卷？"; return; } clearTimeout(sure); sure = 0; submit(false); };
    pill.addEventListener("click", (e) => { if (X && X.pa && !e.target.closest("button")) window.__hnqOpen?.(X.nb); }); const paint = () => set.querySelectorAll(".ch button").forEach((b2) => b2.classList.toggle("on", +b2.dataset.m === pick));
    set.onclick = (e) => { const b2 = e.target.closest("button"); if (!b2) return; if (b2.dataset.m) { pick = +b2.dataset.m; store.set("nq:examMin", String(pick)); paint(); } else { set.classList.remove("on"); if (b2.dataset.g === "s") begin(pick); } };
    window.__nqExam = (on) => { if (X) { if (on === false) { X = null; save(); clearInterval(tmr); root.classList.remove("nq-exam"); pill.classList.remove("on"); } else btn.click(); return; } if (on === false) return; paint(); set.classList.add("on"); };
    try { const v = JSON.parse(localStorage.getItem(EK) || "null"); if (v && v.end) { X = v; if (Date.now() > X.end + 3600000) { X = null; save(); } else setTimeout(run, 800); } } catch (e) {} }
  window.__nqPageImage = async (pg, k) => { if (!ed) return; pg = pg || ed.doc.page(curPid()); if (k == null) k = ed.doc.pages.findIndex((p) => p.id === pg.id); if (!pg || !window.__hnqPageImg) { toast("這裡不能匯出圖片"); return; }
    toast("正在產生圖片…"); try { const blob = await window.__hnqPageImg(pg, 2000, "image/png"); if (!blob) throw new Error("x");
      const nb = window.__hnqLib?.()?.get?.()?.index?.notebooks?.find((n) => n.id === window.__hnqLib().get().currentId); const name = `${(nb?.title || "手寫筆記").replace(/[/\\:*?"<>|]/g, "_").slice(0, 40)}-第${k + 1}頁.png`;
      const file = new File([blob], name, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e?.name === "AbortError") return; } }
      if (await window.__hnqDl?.(name, blob)) toast("已存成圖片"); } catch (e) { console.warn(e); toast("圖片產生失敗"); } };
  /* 表格、座標軸：放在畫面中央，馬上選取，可拖曳、拉邊改大小、加減列欄 */
  function newShape(kind) { if (!ed) return; const pid = curPid(), G = geo(pid); if (!G) return; const W = G.page.width, Hh = G.page.height; if (blocksOf(G.page).length >= 40) { toast("這頁物件太多了"); return; }
    const [cx, cy] = G.toP(innerWidth / 2, innerHeight * 0.45); const w = kind === "table" ? 0.6 : 0.42, h = (kind === "table" ? 150 : 260) / Hh;
    const blk = { kind, x: clamp(cx / W - w / 2, 0.02, 1 - w - 0.02), y: clamp(cy / Hh - h / 2, 0.02, 1 - h - 0.02), w, h, text: kind === "axes" ? "x,y" : "", accent: false, ...(kind === "table" ? { rows: 3, cols: 3 } : {}) };
    setBlocks(G.page, [...blocksOf(G.page), blk]); imgEditMode(true); setTimeout(() => selectImg(pid, blocksOf(ed.doc.page(pid)).length - 1), 60); toast(kind === "table" ? "拉邊改大小，可加減列欄" : "拉邊改大小，可換標籤"); }
  window.__nqInsert = Object.assign(window.__nqInsert || {}, { table: () => newShape("table"), axes: () => newShape("axes") });
  const imgFollow = () => { if (IE) placeImgBox(); if (root.classList.contains("nq-imgedit")) hints(true); };
  let imgEdOff = null; setInterval(() => { if (!ed || imgEdOff?.ed === ed) return; imgEdOff?.off?.(); if (ed.events?.on) { const a = ed.events.on("camera", imgFollow); imgEdOff = { ed, off: a }; } }, 700);
  addEventListener("resize", imgFollow);

  /* ══ 常用顏色：記住你常用的筆和螢光筆顏色（依實際寫的次數排序），點一下換色，長按進入刪除 ══ */
  const swEl = document.createElement("div"); swEl.id = "nqSw"; document.body.appendChild(swEl);
  ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove"].forEach((t) => swEl.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
  const swData = (() => { try { return JSON.parse(store.get("nq:colors") || "null") || { pen: [], hl: [], hide: [] }; } catch (e) { return { pen: [], hl: [], hide: [] }; } })();
  const swSave = () => store.set("nq:colors", JSON.stringify(swData, (k, v) => (k === "fresh" ? undefined : v)));
  const curTool = () => window.__hnqUI?.get()?.tool; const settings = () => window.__hnqSet?.get();
  const kindNow = () => (curTool() === "highlighter" ? "hl" : curTool() === "pen" ? "pen" : null);
  const curColor = (k) => { const s2 = settings(); if (!s2) return null; const it = k === "hl" ? s2.highlighters.find((x) => x.id === s2.activeHighlighterId) || s2.highlighters[0] : s2.pens.find((x) => x.id === s2.activePenId) || s2.pens[0]; return it?.style?.color?.toLowerCase() || null; };
  const bump = (k, c, n = 1) => { if (!c) return; const L = swData[k]; let e2 = L.find((x) => x.c === c); if (!e2) { e2 = { c, n: 0, t: 0 }; L.push(e2); e2.fresh = 1; } e2.n += n; e2.t = Date.now(); swData.hide = swData.hide.filter((h) => h !== k + c); L.sort((a, b) => b.n - a.n || b.t - a.t); swData[k] = L.slice(0, 12); swSave(); };
  /* 每寫一筆，就幫目前的顏色加一分 */
  let inkDown = null; addEventListener("pointerdown", (e) => { inkDown = e.target?.tagName === "CANVAS" && (e.pointerType === "pen" || e.pointerType === "mouse") ? e.pointerId : null; }, true);
  addEventListener("pointerup", (e) => { if (inkDown === null || e.pointerId !== inkDown) return; inkDown = null; const k = kindNow(); if (k) { bump(k, curColor(k)); setTimeout(drawSw, 50); } }, true);
  const setColor = (k, c) => window.__hnqSet?.set((s2) => k === "hl" ? { ...s2, highlighters: s2.highlighters.map((x) => (x.id === s2.activeHighlighterId ? { ...x, style: { ...x.style, color: c } } : x)) }
    : { ...s2, pens: s2.pens.map((x) => (x.id === s2.activePenId ? { ...x, style: { ...x.style, color: c } } : x)) });
  let swDel = false, swKey = "";
  function drawSw() { const k = kindNow(); if (!k || !settings() || root.classList.contains("nq-under") || root.classList.contains("nq-typing")) { swEl.classList.remove("on"); return; }
    const cur = curColor(k); const L = swData[k].filter((x) => !swData.hide.includes(k + x.c)).slice(0, 7); const key = k + cur + L.map((x) => x.c).join() + swDel;
    if (key !== swKey) { swKey = key;
      swEl.innerHTML = `<span class="lab">${k === "hl" ? "常用螢光" : "常用顏色"}</span>` + L.map((x) => `<button class="swEl${x.c === cur ? " cur" : ""}${x.fresh ? " new" : ""}" style="--c:${x.c}" data-c="${x.c}" title="${x.c}（寫了 ${x.n} 筆）"><i>×</i></button>`).join("")
        + (cur && !L.some((x) => x.c === cur) ? `<button class="swEl add" data-add="1" title="把目前顏色加進常用"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>` : "");
      L.forEach((x) => delete x.fresh); swEl.classList.toggle("del", swDel); }
    const nav = q('nav[aria-label="工具列"]'); const tb = nav && nav.querySelector(`.ib[aria-label="${k === "hl" ? "螢光筆" : "筆"}"]`); const tr = tb && rectOf(tb), nr = nav && rectOf(nav);
    if (!tr || !nr || (nav.dataset.side && nav.dataset.side !== "top")) { swEl.classList.remove("on"); return; }
    const w = swEl.offsetWidth || 200; setStyle(swEl, "left", clamp(tr.l + (tr.r - tr.l) / 2 - 40, 8, innerWidth - w - 8) + "px"); setStyle(swEl, "top", nr.b + 8 + "px");
    const sheetOpen = !!q("._sheet_1471r_1"); if (sheetOpen || (!L.length && !cur) || (performance.now() > swUntil && !swDel)) swEl.classList.remove("on"); else swEl.classList.add("on"); }
  let swUntil = 0, swTool = null, swHideT = 0; const swFlash = (ms = 2600) => { swUntil = performance.now() + ms; clearTimeout(swHideT); swHideT = setTimeout(drawSw, ms + 30); drawSw(); };
  let swPress = 0;
  swEl.addEventListener("pointerdown", (e) => { const b2 = e.target.closest(".swEl"); clearTimeout(swPress); if (!b2 || b2.dataset.add) return; swPress = setTimeout(() => { swDel = true; swPress = -1; drawSw(); toast("點 × 刪除顏色"); }, 520); });
  swEl.addEventListener("pointerup", () => { if (swPress !== -1) clearTimeout(swPress); });
  swEl.addEventListener("click", (e) => { const b2 = e.target.closest(".swEl"); const k = kindNow(); if (!k) return; if (swPress === -1) { swPress = 0; return; }
    if (!b2) { swDel = false; drawSw(); return; }
    if (b2.dataset.add) { bump(k, curColor(k), 0.5); drawSw(); return; }
    if (swDel) { swData.hide.push(k + b2.dataset.c); swData[k] = swData[k].filter((x) => x.c !== b2.dataset.c); swSave(); anim(b2, [{ transform: "none" }, { transform: "scale(0)" }], { k: 0.5 }); setTimeout(drawSw, 160); return; }
    setColor(k, b2.dataset.c); anim(b2, [{ opacity: .5 }, { opacity: 1 }]); swFlash(1800); });
  document.addEventListener("pointerdown", (e) => { if (swDel && !e.target.closest?.("#nqSw")) { swDel = false; drawSw(); } }, true);
  { const s2 = settings(); if (s2 && !swData.pen.length) { s2.pens.slice(0, 4).forEach((p2) => bump("pen", p2.style?.color?.toLowerCase(), 0)); s2.highlighters.slice(0, 3).forEach((p2) => bump("hl", p2.style?.color?.toLowerCase(), 0)); } }
  const hookSw = () => { if (hookSw.done || !window.__hnqUI || !window.__hnqSet) return; hookSw.done = true; swTool = curTool();
    window.__hnqUI.subscribe(() => { const t = curTool(); if (t !== swTool) { const was = swTool; swTool = t; if (was !== null && (t === "pen" || t === "highlighter")) swFlash(); } drawSw(); }); window.__hnqSet.subscribe(drawSw);
    const s2 = settings(); if (s2 && !swData.pen.length) { s2.pens.slice(0, 4).forEach((p2) => bump("pen", p2.style?.color?.toLowerCase(), 0)); s2.highlighters.slice(0, 3).forEach((p2) => bump("hl", p2.style?.color?.toLowerCase(), 0)); } drawSw(); };
  setInterval(() => { hookSw(); drawSw(); }, 700);

  /* ══ 筆記庫：卡片依序彈入（--nqI），換分類／搜尋時留下的卡片滑到新位置（FLIP），刪掉的卡片縮小淡出 ══ */
  const libPos = new WeakMap();
  const libCards = (g) => [...g.querySelectorAll(':scope > ._card_1m6kt_129, :scope > ._newCard_1m6kt_109')];
  const libSnap = (g) => { const gr = g.getBoundingClientRect(); libCards(g).forEach((c2, k) => { const r = c2.getBoundingClientRect(); libPos.set(c2, [r.left - gr.left, r.top - gr.top + g.scrollTop, r]); if (!document.documentElement.classList.contains("nq-smooth") && !c2.style.getPropertyValue("--nqI")) c2.style.setProperty("--nqI", Math.min(k, 14)); }); };
  new MutationObserver((ms) => { for (const m of ms) { const g = m.target; if (!(g instanceof HTMLElement) || !/_grid_1m6kt/.test(g.className)) continue;
      for (const n of m.removedNodes) { const p0 = n instanceof HTMLElement && libPos.get(n); if (!p0 || RM) continue; const r = p0[2]; const c2 = n.cloneNode(true); c2.dataset.nqGhost = "1";
        Object.assign(c2.style, { position: "fixed", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", margin: 0, pointerEvents: "none", zIndex: 60, animation: "none" }); document.body.appendChild(c2);
        c2.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.85)" }], { duration: 260, easing: "cubic-bezier(.28,.4,.1,1)", fill: "forwards" }).onfinish = () => c2.remove(); setTimeout(() => c2.remove(), 700); }
      const gr = g.getBoundingClientRect(); let k = 0;
      for (const c2 of libCards(g)) { const p0 = libPos.get(c2); const r = c2.getBoundingClientRect(); const now = [r.left - gr.left, r.top - gr.top + g.scrollTop];
        if (p0 && !RM) { const dx = p0[0] - now[0], dy = p0[1] - now[1]; if (Math.abs(dx) > 1 || Math.abs(dy) > 1) c2.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: "none" }], { duration: SP.d * 1000, easing: SP.e, composite: "add" }); }
        else if (!document.documentElement.classList.contains("nq-smooth")) c2.style.setProperty("--nqI", Math.min(k++, 14)); }
      requestAnimationFrame(() => libSnap(g)); } }).observe(document.body, { childList: true, subtree: true });
  setInterval(() => { const g = q('._grid_1m6kt_101'); if (g) libSnap(g); }, 900);

  /* ══ 數學排版：MathJax（tex → SVG）第一次需要時才載入 ══ */
  let mjP = null;
  const nqMath = () => mjP || (mjP = new Promise((res) => { const srcEl = document.getElementById("nqMJsrc"); if (!srcEl) return res(null); if (window.MathJax?.tex2svg) return res(window.MathJax);
    window.MathJax = { tex: { inlineMath: [["$", "$"]], packages: { "[+]": [] } }, svg: { fontCache: "none" }, startup: { typeset: false, ready() { window.MathJax.startup.defaultReady(); window.MathJax.startup.promise.then(() => res(window.MathJax)); } } };
    const run = (code) => { const sc = document.createElement("script"); sc.textContent = code; document.head.appendChild(sc); setTimeout(() => res(window.MathJax?.tex2svg ? window.MathJax : null), 8000); };
    if (/-gz$/.test(srcEl.type || "")) { try { const bin = Uint8Array.from(atob(srcEl.textContent.trim()), (c) => c.charCodeAt(0)); new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"))).text().then(run, () => res(null)); } catch (e) { res(null); } }
    else run(srcEl.textContent); }));
  window.__nqMJ = nqMath; const texSVG = (tex, display) => { try { const n = window.MathJax.tex2svg(tex, { display: !!display }); const sv = n.querySelector("svg"); if (!sv || n.querySelector("[data-mjx-error]")) return null; return sv; } catch (e) { return null; } };
  const escH = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ══ 回答格式化：分區塊（已知、觀念、步驟、答案、驗算、易錯、舉一反三）、條列、粗體、LaTeX 數學 ══ */
  const SEC = [[/答案|結論|結果|最終/, "ans", "答"], [/易錯|注意|錯誤|陷阱|小心/, "warn", "!"], [/驗算|檢查|驗證/, "ok", "✓"], [/觀念|原理|為什麼|思路|關鍵|想法/, "idea", "i"],
    [/已知|題目|所求|條件/, "given", "?"], [/步驟|解題|推導|計算|解法|過程/, "steps", "→"], [/舉一反三|同類|延伸|變化|練習/, "ext", "+"]];
  const inl = (t, maths) => escH(String(t).replace(/\$\$([^$]+)\$\$|\$([^$\n]+)\$/g, (m, a, b2) => { maths.push([a ?? b2, !!a]); return `\u0001${maths.length - 1}\u0001`; }))
    .replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\u0001(\d+)\u0001/g, "\u0000$1\u0000");
  function fmtHTML(text) { const maths = []; const lines = String(text || "").replace(/\r/g, "").split("\n"); const secs = []; let cur = { title: "", kind: "", body: [] };
    const push = () => { if (cur.title || cur.body.some((l) => l.trim())) secs.push(cur); };
    for (let k = 0; k < lines.length; k++) { const L = lines[k]; let m;
      if ((m = /^\s*#{1,4}\s+(.+?)\s*#*\s*$/.exec(L)) || (m = /^\s*\*\*([^*]{1,24})\*\*[:：]?\s*$/.exec(L))) { push(); cur = { title: m[1].replace(/[:：]$/, ""), body: [] }; continue; }
      if ((m = /^\s*【([^】]{1,20})】\s*(.*)$/.exec(L))) { push(); cur = { title: m[1], body: m[2] ? [m[2]] : [] }; continue; }
      cur.body.push(L); }
    push();
    const parts = secs.map((sc) => { const kind = (SEC.find(([re]) => re.test(sc.title)) || [0, sc.title ? "plain" : "lead", "•"]); let out = "", list = null;
      const flush = () => { if (list) { out += `<${list.t} class="nqL">${list.items.map((x) => `<li>${x}</li>`).join("")}</${list.t}>`; list = null; } };
      let disp = null;
      for (const raw of sc.body) { const L = raw.trimEnd(); if (disp !== null) { if (/\$\$\s*$/.test(L)) { disp += "\n" + L.replace(/\$\$\s*$/, ""); flush(); maths.push([disp, true]); out += `<div class="nqDisp">\u0000${maths.length - 1}\u0000</div>`; disp = null; } else disp += "\n" + L; continue; }
        if (/^\s*\$\$/.test(L) && !/^\s*\$\$.+\$\$\s*$/.test(L)) { disp = L.replace(/^\s*\$\$/, ""); continue; }
        if (/^\s*\$\$.+\$\$\s*$/.test(L)) { flush(); maths.push([L.trim().slice(2, -2), true]); out += `<div class="nqDisp">\u0000${maths.length - 1}\u0000</div>`; continue; }
        let m; if ((m = /^\s*[-*•]\s+(.*)$/.exec(L))) { if (list?.t !== "ul") { flush(); list = { t: "ul", items: [] }; } list.items.push(inl(m[1], maths)); continue; }
        if ((m = /^\s*(\d+)[.)、]\s*(.*)$/.exec(L))) { if (list?.t !== "ol") { flush(); list = { t: "ol", items: [] }; } list.items.push(inl(m[2], maths)); continue; }
        flush(); if (!L.trim()) continue;
        const a2 = /^\s*(答案|所以|故|結論)\s*[:：]\s*(.+)$/.exec(L); out += a2 ? `<p class="nqKey"><span>${escH(a2[1])}</span>${inl(a2[2], maths)}</p>` : `<p>${inl(L, maths)}</p>`; }
      if (disp !== null) out += `<p>${inl("$$" + disp, maths)}</p>`; flush();
      return `<section class="nqS nqS-${kind[1]}">${sc.title ? `<h4><i>${escH(kind[2])}</i>${inl(sc.title, maths)}</h4>` : ""}${out}</section>`; });
    return { html: parts.join(""), parts, maths }; }
  const fmtT = new WeakMap();
  /* AI 一邊產生文字一邊更新時，只換掉有變的那一段（通常是最後一段），其他段落和已經排好的數學式原封不動，
     新出現的段落才淡入；不再整個重畫，所以不會一亮一暗地閃 */
  const svgCache = new Map();
  window.__hnqFmt = (el, text) => { const prev = fmtT.get(el); if (prev && prev.text === text) return; clearTimeout(prev?.t);
    const run = async () => { const { parts, maths } = fmtHTML(text); const first = !el.firstChild;
      const fill = (h) => h.replace(/\u0000(\d+)\u0000/g, (m, k) => `<span class="nqM" data-k="${k}">${escH(window.__nqMx ? window.__nqMx.plain(maths[+k][0]) : maths[+k][0])}</span>`);
      const old = [...el.children];
      parts.forEach((h, i) => { const key = h.replace(/\u0000(\d+)\u0000/g, (m, k) => "\u0001" + (maths[+k][1] ? "D" : "I") + maths[+k][0] + "\u0001"); const o = old[i];
        if (o && o._nqKey === key) return;
        const tmp = document.createElement("div"); tmp.innerHTML = fill(h); const sec = tmp.firstElementChild; if (!sec) return; sec._nqKey = key;
        sec.querySelectorAll(".nqM").forEach((sp) => { const [tex, disp] = maths[+sp.dataset.k]; const c = svgCache.get((disp ? "D" : "I") + tex); if (c) { sp.textContent = ""; sp.appendChild(c.cloneNode(true)); sp.classList.add("ok"); } });
        if (o) { sec.classList.add("keep"); o.replaceWith(sec); } else { if (!first) sec.classList.add("late"); el.appendChild(sec); } });
      for (let i = parts.length; i < old.length; i++) old[i].remove();
      const todo = [...el.querySelectorAll(".nqM:not(.ok)")]; if (!todo.length) return; const MJ = await nqMath(); if (!MJ || !el.isConnected) return;
      todo.forEach((sp) => { if (!sp.isConnected || sp.classList.contains("ok")) return; const mm = maths[+sp.dataset.k]; if (!mm) return; const [tex, disp] = mm; const sv = texSVG(tex, disp);
        if (sv) { svgCache.set((disp ? "D" : "I") + tex, sv.cloneNode(true)); if (svgCache.size > 400) svgCache.delete(svgCache.keys().next().value); sp.textContent = ""; sp.appendChild(sv); sp.classList.add("ok"); } }); };
    const isNew = !prev; const t = setTimeout(run, isNew ? 0 : 120); fmtT.set(el, { text, t }); };

  /* ══ v7：對話框流暢動畫、新對話頁與歷史、家教快捷、語音輸入、全螢幕外框光、動畫配樂與語音、半螢幕排版、Google 雲端硬碟自動備份 ══ */
  const askSt = () => window.__hnqAsk?.get?.() || { turns: [], busy: false };
  const dockQ = () => q('._dock_l4mik_1');
  /* ── 對話區收起／展開：高度與位置用彈簧連續變化，收起時留下殘影往下收 ── */
  let threadRect = null, newChatFx = false;
  /* 對話一打開就停在最新的地方；送出新問題時自動捲到最底下（你剛傳的那句和正在產生的回答），不用手動一直往下滑 */
  { let lastN = -1, lastList = null; const listEl = () => q('._dock_l4mik_1 ._thread_l4mik_27 [aria-live]');
    const toEnd = (el, smooth) => { const go = () => el.scrollTo({ top: el.scrollHeight, behavior: smooth && !RM ? "smooth" : "auto" }); requestAnimationFrame(() => requestAnimationFrame(go)); };
    const chk = () => { const list = listEl(); const n = askSt().turns?.length || 0;
      if (list && list !== lastList) { lastList = list; toEnd(list, false); }
      if (list && lastN >= 0 && n > lastN) toEnd(list, true);
      lastN = n; };
    setInterval(chk, 900); const sub = () => { if (window.__hnqAsk?.subscribe && !sub.done) { sub.done = 1; window.__hnqAsk.subscribe(() => setTimeout(chk, 0)); } }; setInterval(sub, 700); }
  setInterval(() => { if (!root.classList.contains("nq-ai")) return; const th = q('._dock_l4mik_1 ._thread_l4mik_27'); if (th) threadRect = th.getBoundingClientRect(); }, 250);
  new MutationObserver((ms) => { if (RM) return; for (const m of ms) { if (!(m.target instanceof HTMLElement) || !/^_dock_/.test(m.target.className)) continue; // 只看對話框裡真的對話區，不看殘影
      for (const n of m.addedNodes) if (n instanceof HTMLElement && !n.dataset.nqGhost && /_thread_/.test(n.className)) { const r = n.getBoundingClientRect();
        n.animate(newChatFx ? [{ opacity: 0, transform: "translateX(40px)" }, { opacity: 1, transform: "none" }] : [{ opacity: 0, transform: "translateY(18px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: SP.d * 1000, easing: SP.e }); }
      for (const n of m.removedNodes) if (n instanceof HTMLElement && !n.dataset.nqGhost && /_thread_/.test(n.className) && threadRect && threadRect.height) { const r = threadRect, g = n.cloneNode(true); g.dataset.nqGhost = "1"; g.setAttribute("aria-hidden", "true");
        Object.assign(g.style, { position: "fixed", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", margin: 0, zIndex: 18, pointerEvents: "none", transformOrigin: "50% 100%" }); document.body.appendChild(g);
        g.animate(newChatFx ? [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(-60px) scale(.96)" }] : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(18px) scale(.97)" }], { duration: 340, easing: "cubic-bezier(.28,.4,.1,1)", fill: "forwards" }).onfinish = () => g.remove(); setTimeout(() => g.remove(), 800); } } })
    .observe(document.body, { childList: true, subtree: true });

  /* ── 新對話：舊對話存進歷史、滑走，換成乾淨的新對話頁（常用開頭＋最近的對話） ── */
  const HIST_K = "nq:hist"; const hist = (() => { try { return JSON.parse(store.get(HIST_K) || "[]"); } catch (e) { return []; } })();
  const saveHist = () => store.set(HIST_K, JSON.stringify(hist.slice(0, 20)));
  const turnTitle = (turns) => { const u = turns.find((x) => x.role === "user"); return u ? (u.text || (u.attachment === "region" ? "AI 筆圈的範圍" : "解這一頁")).slice(0, 28) : "對話"; };
  const keepCurrent = () => { const t = askSt().turns || []; if (!t.some((x) => x.role === "assistant" && x.text)) return; const sig = t.map((x) => x.id).join(",");
    const ex = hist.findIndex((h) => h.sig === sig); if (ex >= 0) hist.splice(ex, 1); hist.unshift({ sig, title: turnTitle(t), at: Date.now(), turns: t.map((x) => ({ ...x, proposals: [] })) }); saveHist(); };
  document.addEventListener("click", (e) => { const b2 = e.target.closest?.("button"); if (!b2 || !dockQ()?.contains(b2) || b2.textContent.trim() !== "新對話") return; keepCurrent(); newChatFx = true; setTimeout(() => (newChatFx = false), 900); setTimeout(drawWelcome, 60); }, true);
  const welcome = document.createElement("div"); welcome.id = "nqWelcome";
  ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "wheel"].forEach((t) => welcome.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
  const fillAsk = (text, send) => { const inp = q('._dock_l4mik_1 input'); if (!inp) return; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(inp, text); inp.dispatchEvent(new Event("input", { bubbles: true }));
    window.__nqNeedPg = send && /這一[頁題]/.test(text) ? 1 : 0;
    if (send) setTimeout(() => q('._dock_l4mik_1 ._send_l4mik_20')?.click(), 60); else inp.focus(); };
  /* 設定面板加搜尋：打字即時篩選；找不到就交給 AI 幫你設定 */
  const setQ = () => { const sh = [...document.querySelectorAll('aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)')].find((a) => a.querySelector("h2")?.textContent.trim() === "設定"); if (!sh || sh.querySelector("#nqSetQ")) return; const bd = sh.querySelector('._body_1471r_31'); if (!bd) return;
    const w = document.createElement("div"); w.id = "nqSetQ"; w.innerHTML = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg><input type="search" placeholder="搜尋設定，或直接說想怎麼改" enterkeyhint="search"><button type="button" hidden>問 AI</button>`;
    bd.prepend(w);
    { const sec = document.createElement("section"); sec.className = "nqPref"; const FK = "nq:finger", MK = "nq:calm"; const g = (k) => { try { return localStorage.getItem(k) === "1"; } catch (e) { return false; } };
      sec.innerHTML = `<h3>觸控與動態</h3><label><span><b>減少動態</b><small>液體、彈簧、流光換成簡單的淡入淡出</small></span><input type="checkbox" data-k="${MK}"${g(MK) ? " checked" : ""}><i></i></label>`;
      sec.addEventListener("change", (e) => { const c = e.target.closest("input[data-k]"); if (!c) return; try { localStorage.setItem(c.dataset.k, c.checked ? "1" : "0"); } catch (e2) {} window.__nqPrefs?.(); }); bd.appendChild(sec); }
    const inp = w.querySelector("input"), ab = w.querySelector("button"); const none = document.createElement("div"); none.className = "nqSetNone"; none.hidden = true; bd.appendChild(none);
    const toAI = () => { const v = inp.value.trim(); if (!v) return; window.__hnqUI?.set?.((u) => ({ ...u, panel: null })); setAI(true); setTimeout(() => fillAsk("幫我改設定：" + v, true), 260); };
    const filt = () => { const v = inp.value.trim().toLowerCase(), words = v.split(/\s+/).filter(Boolean); let hit = 0;
      bd.querySelectorAll(":scope > section").forEach((sec) => { const t = sec.textContent.toLowerCase(); const ok = !words.length || words.every((x) => t.includes(x)); sec.hidden = !ok; sec.classList.toggle("nqHit", !!words.length && ok); if (ok) hit++; });
      ab.hidden = !v; none.hidden = !v || hit > 0; if (!none.hidden) none.innerHTML = `找不到「${escH(v)}」。<button type="button">請 AI 幫我設定</button>`; };
    inp.addEventListener("input", filt); inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); if (none.hidden && inp.value.trim()) { const f = bd.querySelector(":scope > section:not([hidden])"); f && f.scrollIntoView({ behavior: "smooth", block: "start" }); } else toAI(); } });
    ab.onclick = toAI; none.addEventListener("click", (e) => { if (e.target.closest("button")) toAI(); }); };
  /* 設定一打開就加上（不等輪詢，寫字中也不會被延後）；輪詢只當備援 */
  window.__nqSettingsUI = [setQ]; { let t = 0; const all = () => { for (const f of window.__nqSettingsUI) try { f(); } catch (e) { console.warn(e); } };
    /* 面板剛放進頁面就馬上加（還沒排版）。以前等到下一格，整塊面板要排兩次版，第一次打開特別卡 */
    const sheet = (n) => n.nodeType === 1 && (/_sheet_/.test(n.className) || (n.firstElementChild && n.querySelector(':is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)')));
    new MutationObserver((ms) => { if (ms.some((m) => { for (const n of m.addedNodes) if (sheet(n)) return true; return false; })) return all(); if (t) return; t = requestAnimationFrame(() => { t = 0; all(); }); }).observe(document.body, { childList: true, subtree: true }); }
  setInterval(setQ, 400);
  const CHIPS = [["解這一頁", () => fillAsk("", true)], ["檢查我寫的", () => fillAsk("幫我檢查這一頁我寫的過程，指出哪一步錯、為什麼，先不要直接給答案。", true)],
    ["出 3 題類似題", () => tutorQuestions(3)], ["用動畫講觀念", () => fillAsk("用最直觀的方式講解這一頁題目背後的觀念，並做成動畫。", true)], ["給我提示就好", () => fillAsk("這一題給我一個提示就好，不要給答案。", true)],
    ["檢查我畫的圖", () => fillAsk("檢查這一頁我畫的圖（受力圖、電路圖、運動圖、幾何圖等）：力或元件有沒有漏畫、多畫、方向錯、標示錯，和題目情境是否一致。逐項指出並說明正確畫法，先不要直接給整題答案。", true)],
    ["檢查單位因次", () => fillAsk("逐行檢查這一頁我寫的算式的單位與因次：每一步兩邊因次是否一致、單位換算有沒有錯（例如 cm→m、g→kg、度→弧度）、答案單位對不對。指出出錯的那一行並說明。", true)]];
  function drawWelcome() { const dk = dockQ(); if (!dk) { welcome.remove(); return; } const empty = !(askSt().turns || []).length; const show = empty && root.classList.contains("nq-ai");
    if (!show) { if (welcome.isConnected) { welcome.classList.remove("on"); setTimeout(() => { if (!welcome.classList.contains("on")) welcome.remove(); }, 260); } return; }
    if (!welcome.isConnected || welcome.parentNode !== dk) { const bar2 = dk.querySelector(':scope > :is(._bar_a0upv_1,._bar_f8zd9_1,._bar_l4mik_11,._bar_nn30s_20,._bar_wqv0i_5)'); bar2 ? dk.insertBefore(welcome, bar2) : dk.appendChild(welcome); }
    const sig = MODE + hist.map((h) => h.sig).join("|"); if (welcome.dataset.sig !== sig) { welcome.dataset.sig = sig;
      welcome.innerHTML = `<div class="wH"><b>有什麼想問的？</b><span>我看得到這一頁，也知道你在練哪一題。</span></div><div class="wC">${CHIPS.map((c, k) => `<button data-k="${k}">${escH(c[0])}</button>`).join("")}<button data-g="1" class="wMode">手勢</button></div>`
        + (hist.length ? `<div class="wL"><small>最近的對話</small>${hist.slice(0, 4).map((h, k) => `<button data-h="${k}"><span>${escH(h.title)}</span><i>${new Date(h.at).toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })}</i></button>`).join("")}</div>` : ""); }
    if (!welcome.classList.contains("on")) requestAnimationFrame(() => welcome.classList.add("on")); }
  welcome.addEventListener("click", (e) => { const b2 = e.target.closest("button"); if (!b2) return; if (b2.dataset.g) { window.__nqGestures?.(); return; } if (b2.dataset.mode) { const m = MODE === "quiz" ? "note" : "quiz"; try { localStorage.setItem(MODE_KEY + ":set", "1"); } catch (e) {} setMode(m, true); welcome.dataset.sig = ""; drawWelcome(); toast(m === "quiz" ? (items.length ? "出題模式" : "出題模式：還沒有題目") : "筆記模式"); return; }
    if (b2.dataset.k) CHIPS[+b2.dataset.k][1](); if (b2.dataset.h) { const h = hist[+b2.dataset.h]; if (h) { newChatFx = true; setTimeout(() => (newChatFx = false), 900); window.__hnqAsk.set((s2) => ({ ...s2, turns: h.turns, open: true, error: null })); setTimeout(drawWelcome, 50); } } });
  setInterval(drawWelcome, 600);
  /* 家教：直接出類似題，加進題目卡（手寫筆記也會出現題目卡） */
  async function tutorQuestions(n) { const it = items[i]; const last = [...(askSt().turns || [])].reverse().find((x) => x.role === "assistant" && x.text);
    if (!it && !last) { fillAsk(`根據這一頁的題目，出 ${n} 題類似的練習題（數字和情境要換），每題附答案與簡短詳解。`, true); return; }
    edgeOn("tutor", true); toast("Claude 正在出題…");
    try { const smp = await window.claude?.use?.("sample"); if (!smp?.json) throw new Error("這裡不能使用 Claude");
      const out = await smp.json(`你是物理與工程數學家教。根據下面的題目${last ? "和講解" : ""}，出 ${n} 題「同題型、換數字與情境」的練習題，難度相近，數值要驗算過。只回 JSON：{"items":[{"tag":"題型名稱（最多 12 字）","q":"題目（繁體中文，數學用一般文字，例如 v^2、√）","a":"答案與簡短詳解"}]}\n\n【題目】\n${(it ? it.q + (it.a ? "\n（參考答案：" + it.a + "）" : "") : "").slice(0, 1500)}\n${last ? "\n【講解】\n" + String(last.text).slice(0, 4000) : ""}`, {});
      const add = (out?.items || []).filter((x) => x && x.q).slice(0, 6).map((x) => ({ tag: "練習・" + String(x.tag || "類似題").slice(0, 16), q: String(x.q).slice(0, 1200), a: String(x.a || "").slice(0, 2000) }));
      if (!add.length) throw new Error("沒有產生題目"); items.splice(i + 1, 0, ...add); store.set(key + ":extra", JSON.stringify(items.filter((x) => x.tag?.startsWith("練習・")))); card.hidden = false; dir = 1; i++; show(); setMin(false); toast(`已加入題目卡 ${add.length} 題，從第 ${i + 1} 題開始`);
    } catch (e) { toast("出題失敗：" + String(e?.message || e).slice(0, 40)); } edgeOn("tutor", false); }
  { try { const ex = JSON.parse(store.get(key + ":extra") || "[]"); if (Array.isArray(ex) && ex.length && !items.some((x) => x.tag?.startsWith("練習・"))) { items.push(...ex.filter((x) => x && x.q)); if (card.hidden && items.length) { card.hidden = false; show(); } } } catch (e) {} }

  /* ── 語音輸入：可以用 Claude 聽寫時（Chrome、電腦版），按麥克風直接說話變成文字；不行時照原本開鍵盤 ── */
  let dict = null; (async () => { try { dict = await window.claude?.use?.("dictation"); } catch (e) { dict = null; }
    if (!dict) return; let base = ""; dict.onPartial(({ text }) => { const inp = q('._dock_l4mik_1 input'); if (inp && text) { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(inp, (base + " " + text).trim()); inp.dispatchEvent(new Event("input", { bubbles: true })); } });
    dict.onFinal(({ text }) => { base = (base + text).trim(); fillAsk(base, false); });
    dict.onState(({ state }) => { root.classList.toggle("nq-dict", state !== "idle"); if (state === "idle") base = ""; }); })();
  document.addEventListener("click", (e) => { const b2 = e.target.closest?.('button[aria-label="語音輸入"]'); if (!b2 || !dict) return; e.stopPropagation(); e.preventDefault();
    if (dict.active()) { dict.stop().catch(() => {}); return; } const inp = q('._dock_l4mik_1 input'); dict.start().catch((er) => { if (er?.code === "not_granted" || er?.code === "unavailable") { dict = null; toast("請用鍵盤的麥克風"); } }); void inp; }, true);

  /* 外框光效果已移除（使用者不要）；保留空函式讓其他地方照常呼叫 */
  function edgeOn() {}
  window.__hnqEdge = edgeOn;
  setInterval(() => { const st = askSt(); edgeOn("ask", !!st.busy); }, 300);

  /* ── 動畫配樂：用 Web Audio 即時合成的輕柔鋼琴（大七和弦慢慢分解），播放動畫時響起，暫停或關掉就淡出 ── */
  const MUS = { on: store.get("nq:music") !== "0", ctx: null, master: null, timer: 0, step: 0 };
  const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function musInit() { if (MUS.ctx) return MUS.ctx; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; const ctx = new AC(); MUS.ctx = ctx;
    const master = ctx.createGain(); master.gain.value = 0; const comp = ctx.createDynamicsCompressor(); const verb = ctx.createConvolver();
    const len = ctx.sampleRate * 3.2, ir = ctx.createBuffer(2, len, ctx.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 2.6); }
    verb.buffer = ir; const wet = ctx.createGain(); wet.gain.value = 0.42; const dry = ctx.createGain(); dry.gain.value = 0.75;
    master.connect(dry).connect(comp); master.connect(verb).connect(wet).connect(comp); comp.connect(ctx.destination); MUS.master = master; return ctx; }
  function pianoNote(m, t, vel = 0.5, dur = 3.2) { const ctx = MUS.ctx; const f = midiHz(m); const g = ctx.createGain(); const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(900 + vel * 3800, t); lp.frequency.exponentialRampToValueAtTime(600, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel * 0.32, t + 0.008); g.gain.exponentialRampToValueAtTime(vel * 0.12, t + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const [mul, amp, det] of [[1, 1, 0], [2, 0.35, 3], [3, 0.12, -4], [4, 0.06, 2]]) { const o = ctx.createOscillator(); o.type = mul === 1 ? "triangle" : "sine"; o.frequency.value = f * mul; o.detune.value = det; const a = ctx.createGain(); a.gain.value = amp; o.connect(a).connect(lp); o.start(t); o.stop(t + dur + 0.1); }
    lp.connect(g).connect(MUS.master); }
  const PROG = [[48, [60, 64, 67, 71, 74]], [45, [57, 60, 64, 67, 72]], [41, [57, 60, 65, 69, 72]], [43, [55, 59, 62, 67, 69]]]; // Cmaj9 Am9 Fmaj7 G6
  function musTick() { const ctx = MUS.ctx; if (!ctx) return; const beat = 60 / 66 / 2; let t = Math.max(ctx.currentTime + 0.05, MUS.next || 0);
    while (t < ctx.currentTime + 1.2) { const bar = Math.floor(MUS.step / 8) % PROG.length, k = MUS.step % 8, [bass, ch] = PROG[bar];
      if (k === 0) { pianoNote(bass, t, 0.42, 4.5); pianoNote(bass + 12, t, 0.22, 4); }
      const pat = [0, 2, 1, 3, 4, 3, 2, 1]; pianoNote(ch[pat[k]], t, 0.2 + (k === 0 ? 0.1 : 0) + Math.random() * 0.06, 2.8);
      if (k === 6 && Math.random() < 0.5) pianoNote(ch[4] + 12, t + beat * 0.5, 0.12, 3);
      MUS.step++; t += beat; } MUS.next = t; }
  function musPlay(on) { if (on && !MUS.on) return; if (on) { const ctx = musInit(); if (!ctx) return; ctx.resume?.(); if (!MUS.timer) { MUS.next = 0; MUS.timer = window.setInterval(musTick, 250); musTick(); } MUS.master.gain.cancelScheduledValues(ctx.currentTime); MUS.master.gain.setTargetAtTime(0.5, ctx.currentTime, 0.8); }
    else if (MUS.ctx && MUS.timer) { const ctx = MUS.ctx; MUS.master.gain.cancelScheduledValues(ctx.currentTime); MUS.master.gain.setTargetAtTime(0, ctx.currentTime, 0.5); const tm = MUS.timer; setTimeout(() => { if (MUS.timer === tm && !LS.playing) { clearInterval(MUS.timer); MUS.timer = 0; } }, 2200); } }
  window.__hnqMusic = musPlay;

  /* ── 半螢幕／窄視窗：寬度改變時頁面自動對齊寬度；排版由 CSS 的窄螢幕規則接手 ── */
  let lastW = innerWidth, fitT = 0;
  addEventListener("resize", () => { if (Math.abs(innerWidth - lastW) < 60) return; lastW = innerWidth; clearTimeout(fitT); fitT = setTimeout(() => { root.classList.toggle("nq-narrow", innerWidth < 640); }, 280); });
  root.classList.toggle("nq-narrow", innerWidth < 640);

  /* ── Google 雲端硬碟自動備份：每天第一次打開時，把全部筆記備份成一個檔，放在「手寫筆記備份」資料夾，保留最近 10 份 ── */
  const BK = { name: document.title.includes("出題") ? "手寫筆記出題" : "手寫筆記" };
  async function driveBackup(manual) { if (!window.__hnqBackup) return; let mcp = null; try { mcp = await window.claude?.use?.("mcp"); } catch (e) { mcp = null; } if (!mcp) { if (manual) toast("連不到雲端硬碟"); return; }
    const S2 = "Google Drive"; try {
      const json = await window.__hnqBackup(); if (!json) return; const text = typeof json === "string" ? json : JSON.stringify(json);
      let folder = store.get("nq:bkFolder"); if (!folder) { const r = await mcp.callTool(S2, "search_files", { query: `title = '手寫筆記備份' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`, excludeContentSnippets: true, pageSize: 5 });
        const fs = r.payload?.files || r.payload?.items || []; folder = fs[0]?.id; if (!folder) { const c = await mcp.callTool(S2, "create_file", { title: "手寫筆記備份", contentMimeType: "application/vnd.google-apps.folder" }); folder = c.payload?.id; } if (folder) store.set("nq:bkFolder", folder); }
      const d = new Date(), stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}_${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`, title = `${BK.name}備份_${stamp}.json`;
      const lt = await mcp.listTools().catch(() => null); const blob = new Blob([text], { type: "application/json" });
      const input = { title, contentMimeType: "application/json", disableConversionToGoogleType: true, ...(folder ? { parentId: folder } : {}) };
      if (lt?.fileArgs) input.base64Content = { $file: { data: blob, name: "backup.json", type: "application/json" } }; else if (blob.size < 900000) input.textContent = text; else { if (manual) toast("備份太大，無法上傳"); return; }
      await mcp.callTool(S2, "create_file", input); store.set("nq:bkAt", String(Date.now())); if (manual) toast("已備份到雲端硬碟");
      if (folder) { const r = await mcp.callTool(S2, "search_files", { query: `parentId = '${folder}' and title contains '${BK.name}備份_' and trashed = false`, excludeContentSnippets: true, orderBy: "modifiedTime desc", pageSize: 30 }).catch(() => null);
        const fs = (r?.payload?.files || r?.payload?.items || []).filter((f) => String(f.title || f.name || "").startsWith(BK.name + "備份_")); for (const f of fs.slice(10)) await mcp.callTool(S2, "trash_file", { fileId: f.id }).catch(() => {}); }
    } catch (e) { const c = e?.code; if (manual || c === "needs_reauth" || c === "server_not_connected") toast(c === "needs_reauth" ? "Google 雲端硬碟要重新連線（claude.ai 設定 → 連接器）" : c === "server_not_connected" ? "還沒連 Google 雲端硬碟（claude.ai 設定 → 連接器）" : c === "approval_required" || c === "not_in_manifest" ? "沒有允許使用 Google 雲端硬碟，備份沒有執行" : "備份到雲端硬碟失敗"); console.warn("drive backup", e); } }
  window.__hnqDriveBackup = () => driveBackup(true);
  setTimeout(() => { const last = +(store.get("nq:bkAt") || 0); if (last && Date.now() - last > 20 * 3600 * 1000) driveBackup(false); }, 25000);
  /* 筆記庫裡多一個「備份到雲端硬碟」按鈕；第一次手動備份成功後，之後每天自動備份 */
  setInterval(() => { const tools = q('._tools_1m6kt_29'); if (!tools || tools.querySelector("#nqDriveBtn")) return; const ref = [...tools.children].find((b2) => b2.textContent.includes("備份全部")); if (!ref) return;
    const b2 = document.createElement("button"); b2.type = "button"; b2.id = "nqDriveBtn"; b2.className = ref.className; b2.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M8.5 4h7l5.5 9.5-3.5 6h-11L3 13.5z"/><path d="M8.5 4 12 10.5M21 13.5H10M6.5 19.5 12 10.5"/></svg>備份到雲端硬碟`;
    b2.onclick = () => driveBackup(true); ref.after(b2); }, 800);

  /* ── 工具列的「目前工具」藍色圓圈：依按鈕實際位置與大小對齊（窄螢幕把按鈕縮小時才不會跑掉） ── */
  const syncActive = () => { const ind = q('nav[aria-label="工具列"] ._active_f8zd9_15'); if (!ind) return; const btn = ind.parentElement?.querySelector(':scope > [aria-pressed="true"]'); if (!btn) return;
    const tr = `translate(${btn.offsetLeft}px, ${btn.offsetTop}px)`; if (ind.style.transform !== tr) ind.style.transform = tr; const w = btn.offsetWidth + "px", h = btn.offsetHeight + "px"; if (ind.style.width !== w) { ind.style.width = w; ind.style.height = h; } };
  { let sq = 0; const kick2 = () => { cancelAnimationFrame(sq); sq = requestAnimationFrame(syncActive); }; setInterval(kick2, 400); addEventListener("resize", () => setTimeout(kick2, 80)); document.addEventListener("transitionend", (e) => { if (e.target.closest?.("#nqPB")) kick2(); }, true); document.addEventListener("click", (e) => { if (e.target.closest?.('nav[aria-label="工具列"]')) setTimeout(kick2, 30); }, true);
    const hk = () => { if (window.__hnqUI && !hk.done) { hk.done = 1; window.__hnqUI.subscribe(kick2); window.__hnqSet?.subscribe(kick2); } }; setInterval(hk, 700); new MutationObserver(kick2).observe(document.body, { attributes: true, attributeFilter: ["aria-pressed", "data-side"], subtree: true }); }

  /* ── 左下角的筆記本列：平常收成一個小圓鈕（顯示頁碼），點一下才展開；幾秒沒動作或點別的地方就收回 ── */
  let bbT = 0; const bbEl = () => q('button[aria-label="新增頁面"]')?.closest(".glass");
  /* 收合／展開都用滾動：收合時按鈕由右往左依序滑進圓裡淡出、整條縮成圓，頁碼轉著滾進來；展開反過來 */
  const bbT0 = () => (matchMedia("(max-width:639px)").matches ? 40 : 46);
  const bbKids = (el) => [...el.children].filter((k) => k.getBoundingClientRect().width > 0);
  function bbStop(el) { (el._bbA || []).forEach((x) => { try { x.cancel(); } catch (e) {} }); el._bbA = []; }
  function bbSet(open, anim2) { const el = bbEl(); if (!el) return; const st = el.dataset.nqc;
    const isOpen = st === "0" || st === "3"; if (st && isOpen === open) { if (open) { clearTimeout(bbT); bbT = 0; } return; }
    clearTimeout(bbT); const T = bbT0(); el.style.setProperty("--nqT", T + "px");
    const a = el.getBoundingClientRect(); const anim = anim2 !== false && !RM && a.width > 0;
    bbStop(el);
    if (!anim) { el.dataset.nqc = open ? "0" : "1"; if (open) bbT = 0; setTimeout(layout, 60); return; }
    const D = SP.d * 1000, rad = getComputedStyle(el).borderRadius;
    if (!open) {
      const kids = bbKids(el); el.dataset.nqc = "2";
      const A = [el.animate([{ width: a.width + "px", height: a.height + "px", borderRadius: rad }, { width: T + "px", height: T + "px", borderRadius: T / 2 + "px" }], { duration: D, easing: SP.e, fill: "forwards" })];
      kids.slice().reverse().forEach((k, i) => A.push(k.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(-18px) scale(.7)" }], { duration: 240, delay: i * 28, easing: "cubic-bezier(.28,.4,.1,1)", fill: "forwards" })));
      el._bbA = A; A[0].onfinish = () => { if (el.dataset.nqc !== "2") return; el.dataset.nqc = "1"; bbStop(el); layout(); };
    } else {
      el.dataset.nqc = "3"; const b2 = el.getBoundingClientRect(); const kids = bbKids(el);
      const A = [el.animate([{ width: a.width + "px", height: a.height + "px", borderRadius: rad }, { width: b2.width + "px", height: b2.height + "px", borderRadius: getComputedStyle(el).borderRadius }], { duration: D, easing: SP.e })];
      kids.forEach((k, i) => A.push(k.animate([{ opacity: 0, transform: "translateX(-18px) scale(.7)" }, { opacity: 1, transform: "none" }], { duration: D * 0.9, delay: 70 + i * 34, easing: SP.e, fill: "backwards" })));
      el._bbA = A; A[0].onfinish = () => { if (el.dataset.nqc !== "3") return; el.dataset.nqc = "0"; layout(); };
      bbT = 0;
    }
  }
  setInterval(() => { const el = bbEl(); if (el && !el.dataset.nqc) bbSet(true, false); const c2 = el?.querySelector('._count_a0upv_23'); if (el && c2) el.dataset.pg = c2.textContent.replace(/\s+/g, ""); }, 500);
  document.addEventListener("click", (e) => { const el = bbEl(); if (!el) return; if (el.contains(e.target)) { const st = el.dataset.nqc; if (st === "1" || st === "2") { e.stopPropagation(); e.preventDefault(); bbSet(true); }
      else if (!e.target.closest("button,input,select,textarea,a,[role=button]")) { } else { clearTimeout(bbT); bbT = 0; } } }, true);
  document.addEventListener("pointerdown", (e) => { const el = bbEl();  }, true);

  /* ── 問 Claude 對話框：上方小把手或對話標題列可拖到任何位置，彈簧跟手、放開帶慣性；雙擊把手回到原位 ── */
  let dockEl = null; const dockOff = (() => { try { return JSON.parse(store.get("nq:dock2") || "null") || [0, 0]; } catch (e) { return [0, 0]; } })();
  const dockBase = () => { const r = dockEl.getBoundingClientRect(); return { l: r.left - DM.x, t: r.top - DM.y, r: r.right - DM.x, b: r.bottom - DM.y }; };
  const dockBounds = () => { if (!dockEl) return { x0: 0, x1: 0, y0: 0, y1: 0 }; const b = dockBase(), W = innerWidth, Hh = innerHeight; return { x0: 8 - b.l, x1: Math.max(8 - b.l, W - 8 - b.r), y0: 8 - b.t, y1: Math.max(8 - b.t, Hh - 8 - b.b) }; };
  let DM = { x: 0, y: 0 };
  const dockMover = (el) => mover(el, { bounds: dockBounds, lift: 1.015, start: () => root.classList.add("nq-dockdrag"), end: () => { root.classList.remove("nq-dockdrag"); if (Math.abs(DM.tx) < 60 && Math.abs(DM.ty) < 40) DM.to(0, 0); store.set("nq:dock2", JSON.stringify([Math.round(DM.tx), Math.round(DM.ty)])); }, settle: () => setTimeout(layout, 30) });
  const ensureDock = () => { const dk = q('._dock_l4mik_1'); if (!dk) return; if (dk !== dockEl) { dockEl = dk; DM = dockMover(dk); DM.set(dockOff[0] || 0, dockOff[1] || 0); }
    if (!dk.querySelector(":scope > #nqDockGrip")) { const g = document.createElement("div"); g.id = "nqDockGrip"; g.title = "拖曳移動；點兩下回到原位"; g.innerHTML = "<i></i>"; dk.prepend(g); } };
  setInterval(ensureDock, 700); setTimeout(ensureDock, 300);
  document.addEventListener("pointerdown", (e) => { if (!dockEl) return; const t = e.target; const h = t.closest?.("#nqDockGrip") || (t.closest?.('._threadHead_l4mik_32') && !t.closest("button,input,textarea,a"));
    if (!h || !dockEl.contains(t)) return; e.stopPropagation(); DM.down(e, t.closest("#nqDockGrip") || t.closest('._threadHead_l4mik_32')); }, true);
  document.addEventListener("pointermove", (e) => { if (DM.g && DM.move(e)) e.stopPropagation(); }, true);
  document.addEventListener("pointerup", (e) => { if (DM.g) DM.up(e); }, true); document.addEventListener("pointercancel", (e) => { if (DM.g) DM.up(e); }, true);
  document.addEventListener("dblclick", (e) => { if (e.target.closest?.("#nqDockGrip") && DM.to) { DM.to(0, 0); store.set("nq:dock2", "[0,0]"); } }, true);

  /* 避免物件重疊：the card, AI button, scrollbar, toast and the app's own floating parts keep out of each other's way */
  const OURS = "#nqCard,#nqGlow,#nqBar,#nqAI,#nqToast,#nqLesson,#nqLBtn,#nqDockGrip,#nqWelcome,#nqEdge";
  const q = (sel) => document.querySelector(sel);
  const rectOf = (el) => { if (!el) return null; const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity < 0.05) return null; const r = el.getBoundingClientRect(); return r.width && r.height ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
  const cardRect = () => { const w = card.offsetWidth, h = card.offsetHeight; return card.hidden || !w ? null : { l: S.tx, t: S.ty, r: S.tx + w, b: S.ty + h }; };
  const hit = (a, b, g = 8) => !!(a && b && a.l < b.r + g && a.r > b.l - g && a.t < b.b + g && a.b > b.t - g);
  const isTyping = () => { const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && !a.closest(OURS)); };
  addEventListener("focusin", () => { if (isTyping() && !root.classList.contains("nq-typing")) root.classList.add("nq-typing"); }, true);
  addEventListener("focusout", () => setTimeout(() => { if (!isTyping() && root.classList.contains("nq-typing")) root.classList.remove("nq-typing"); }, 150), true);
  const VEILS = ':is(._veil_1m6kt_1,._veil_1v79y_1,._veil_1yi4o_1,._veil_2rnmq_1,._veil_r2n8g_1),[role="dialog"]'; const underCheck = () => { const v = [...document.querySelectorAll(VEILS)].some((el) => { if (el.closest(OURS) || el.dataset.nqGhost) return false; const r = el.getBoundingClientRect(); return r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.9; });
    if (root.classList.contains("nq-under") !== v) root.classList.toggle("nq-under", v); return v; };
  const setStyle = (el, p, v) => { if (el.style[p] !== v) el.style[p] = v; };
  function layout() {
    if (root.classList.contains("nq-inking") || root.classList.contains("nq-typing")) return;
    const sheetCard = root.classList.contains("nq-sheetcard");
    const W = innerWidth, Hh = innerHeight; if (underCheck()) return;
    const tool = rectOf(q('nav[aria-label="工具列"]')), bottomBar = rectOf(q('button[aria-label="新增頁面"]')?.closest(".glass"));
    const dock = root.classList.contains("nq-ai") ? rectOf(q('._dock_l4mik_1')) : null;
    // AI button: bottom-right, lifted above the bottom bar or the AI dock if they reach it
    const erNow = (() => { const e2 = q('button[aria-label^="切換到"]'), r0 = rectOf(e2); if (!r0) return null; const cs = getComputedStyle(e2); // 用最後要停的位置，不用動畫途中的位置
      const dx = (parseFloat(e2.style.marginLeft) || 0) - (parseFloat(cs.marginLeft) || 0), dy = (parseFloat(e2.style.marginTop) || 0) - (parseFloat(cs.marginTop) || 0); return { l: r0.l + dx, r: r0.r + dx, t: r0.t + dy, b: r0.b + dy }; })();
    /* AI 球固定在角落：對話框蓋到角落時，球收進對話框（對話框有自己的收起鈕），不再往上跳到橡皮擦旁邊 */
    const lbOn = !LBtn.hidden; let ab = 20; const home = { l: W - 86, r: W - 40, t: Hh - 66 - (lbOn ? 56 : 0), b: Hh - 20 }; const tuck = !!(dock && hit(home, dock, 0) && dock.r > W - 120);
    aiBtn.classList.toggle("tuck", tuck);
    if (!tuck) for (let k = 0; k < 5; k++) { const r = { l: W - 86, r: W - 40, t: Hh - ab - 46 - (lbOn ? 56 : 0), b: Hh - ab }; const o = [bottomBar, erNow].find((x) => hit(r, x)); if (!o) break; ab = Hh - o.t + 10; }
    setStyle(aiBtn, "bottom", ab + "px"); const ai = { l: W - 86, r: W - 40, t: Hh - ab - 46, b: Hh - ab };
    setStyle(LBtn, "bottom", ab + 56 + "px"); const lbtn = LBtn.hidden ? null : { l: W - 86, r: W - 40, t: ai.t - 56, b: ai.t - 10 };
    const lesson = LP.hidden ? null : rectOf(LP);
    // the chat box keeps itself fully on screen when it grows
    if (dockEl && DM.to && !DM.g && root.classList.contains("nq-ai")) { const b = dockBounds(); const nx = clamp(DM.tx, b.x0, b.x1), ny = clamp(DM.ty, b.y0, b.y1); if (Math.abs(nx - DM.tx) > 1 || Math.abs(ny - DM.ty) > 1) DM.to(nx, ny); }
    // …and slides out from under the animation panel when there is room beside it
    const btns = { l: W - 86, r: W - 40, t: lbtn ? lbtn.t : ai.t, b: ai.b }; btnZone = { l: W - 92, r: W, t: Hh - 130, b: Hh };
    // 筆記頁的輸入列已經排在頁碼列和圓鍵中間（notes-ui.js row()），沒被拖走時不用再躲它們，不然會歪十幾 px
    const dockBlock = [lesson, ...(root.classList.contains("lnN") && !DM?.tx && !DM?.ty ? [] : [bottomBar, btns])].find((o) => o && dock && hit(dock, o, 4));
    if (dockEl && DM.to && !DM.g && dockBlock && !(dockBlock === bottomBar && !root.classList.contains("nq-bbc"))) {  const lesson = dockBlock; const b = dockBounds(); const cand = [[DM.tx - (dock.r - (lesson.l - 12)), DM.ty], [DM.tx + (lesson.r + 12 - dock.l), DM.ty], [DM.tx, DM.ty + (lesson.b + 12 - dock.t)], [DM.tx, DM.ty - (dock.b - (lesson.t - 12))]];
      const opts = cand.filter(([x, y]) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1).sort((u, v) => Math.hypot(u[0] - DM.tx, u[1] - DM.ty) - Math.hypot(v[0] - DM.tx, v[1] - DM.ty)); if (opts.length) DM.to(opts[0][0], opts[0][1]); }
    // scrollbar: between the toolbar (if it reaches the right edge) and the AI button
    const zoneR = { l: W - 34, r: W, t: 0, b: Hh }; const top = tool && hit(tool, zoneR, 0) ? tool.b + 8 : 12;
    setStyle(bar, "top", top + "px"); setStyle(bar, "bottom", Math.max(12, Hh - ai.t + 8) + "px");
    const barZone = bar.classList.contains("on") ? { l: W - 30, r: W, t: top, b: ai.t - 8 } : null;
    // the app's floating eraser switch: nudged left off the scrollbar, lifted above the chat box. Worked out from its resting place,
    // never from where an animation has it now, so it cannot bounce.
    const er = q('button[aria-label^="切換到"]'); let eraser = null;
    if (er) { const cur = rectOf(er); if (cur) { const cs = getComputedStyle(er), ml0 = parseFloat(cs.marginLeft) || 0, mt0 = parseFloat(cs.marginTop) || 0;
        const base = { l: cur.l - ml0, r: cur.r - ml0, t: cur.t - mt0, b: cur.b - mt0 }; let dx = 0, dy = 0;
        if (barZone && hit(base, barZone, 4)) dx = -(base.r - (W - 38));
        const moved1 = { ...base, l: base.l + dx, r: base.r + dx };
        if (dock && hit(moved1, dock, 6)) { const up = moved1.b - dock.t + 12; if (moved1.t - up > 70) dy = -up; }
        const nl = dx ? Math.round(dx) + "px" : "", nt = dy ? Math.round(dy) + "px" : "";
        if (er.style.marginLeft !== nl) er.style.marginLeft = nl; if (er.style.marginTop !== nt) er.style.marginTop = nt; if (!er.style.transition) er.style.transition = "margin .55s var(--nqSpS)";
        eraser = { l: base.l + dx, r: base.r + dx, t: base.t + dy, b: base.b + dy }; } }
    // toast: above whatever sits at the bottom centre
    const zwR = rectOf(q("#nqZW.on")), sdR = rectOf(q("#nqSide.on")); const tz = [bottomBar, dock, zwR, sdR && sdR.l < W / 2 ? sdR : null].filter((x) => x && x.l < W / 2 + 120 && x.r > W / 2 - 120); setStyle($("nqToast"), "bottom", (tz.length ? Hh - Math.min(...tz.map((x) => x.t)) + 12 : 84) + "px");
    // glowing answer: kept clear of the bars, the card and the buttons
    const gl = rectOf(glow);
    if (gl) { const gobs = [tool, bottomBar, dock, eraser, ai, barZone, cardRect(), lesson].filter(Boolean); let gx = parseFloat(glow.style.left) || gl.l, gy = parseFloat(glow.style.top) || gl.t; const gw = glow.offsetWidth, gh = glow.offsetHeight; let mv = false;
      for (let k = 0; k < 6; k++) { const cur = { l: gx, t: gy, r: gx + gw, b: gy + gh }; const o = gobs.find((ob) => hit(cur, ob)); if (!o) break;
        const c2 = [[gx, o.b + 10], [gx, o.t - 10 - gh], [o.l - 10 - gw, gy], [o.r + 10, gy]].map(([cx, cy]) => [clamp(cx, 8, W - 34 - gw), clamp(cy, 8, Hh - 8 - gh)])
          .filter(([cx, cy]) => !hit({ l: cx, t: cy, r: cx + gw, b: cy + gh }, o)).sort((a, b) => Math.abs(a[0] - gx) + Math.abs(a[1] - gy) - (Math.abs(b[0] - gx) + Math.abs(b[1] - gy)));
        if (!c2.length) break; [gx, gy] = c2[0]; mv = true; }
      if (mv) { glow.style.left = Math.round(gx) + "px"; glow.style.top = Math.round(gy) + "px"; } }
    adapt(card.classList.contains("min") || card.hidden ? null : cardRect(), lesson);
    /* 題目卡只由使用者手動移動：不自動躲開、不自動縮起（12/9 使用者要求） */
    if (MANUAL_CARD || d || rz || card.hidden || S.follow || sheetCard) return;
    const sheet = rectOf(q("._sheet_1471r_1"));
    /* 正在編輯的東西（表格、圖片、放大書寫的框和書寫區、講義並排）題目卡一律讓開；沒地方讓就縮起來 */
    const editing = [root.classList.contains("nq-imgedit") ? rectOf(imgBox) : null, imgBar.classList.contains("on") ? rectOf(imgBar) : null, zwR, rectOf(q("#nqZB[style*='block']")), sdR].filter(Boolean);
    /* 設定面板打開時題目卡已經退到後面，不必為了它搬家 */
    const obs = [tool, bottomBar, dock, eraser, ai, barZone, lesson, lbtn, rectOf(swEl), ...editing].filter(Boolean);
    const c = cardRect(); if (!c) return; const w = c.r - c.l, h = c.b - c.t; let x = c.l, y = c.t, moved = false;
    for (let k = 0; k < 6; k++) {
      const cur = { l: x, t: y, r: x + w, b: y + h }; const o = obs.find((ob) => hit(cur, ob)); if (!o) break;
      const cands = [[x, o.b + 10], [x, o.t - 10 - h], [o.l - 10 - w, y], [o.r + 10, y]]
        .map(([cx, cy]) => [clamp(cx, 8, W - 34 - w), clamp(cy, 8, Hh - 8 - h)])
        .filter(([cx, cy]) => !hit({ l: cx, t: cy, r: cx + w, b: cy + h }, o))
        .sort((a, b) => Math.abs(a[0] - x) + Math.abs(a[1] - y) - (Math.abs(b[0] - x) + Math.abs(b[1] - y)));
      const free = cands.find(([cx, cy]) => !obs.some((ob) => hit({ l: cx, t: cy, r: cx + w, b: cy + h }, ob)));
      if (!cands.length) break; [x, y] = free || cands[0]; moved = true; if (free) break;
    }
    if (moved && obs.some((ob) => hit({ l: x, t: y, r: x + w, b: y + h }, ob))) { // 還是擠：在整個畫面找一個不碰到任何東西的位置
      let best = null; for (let yy = 8; yy <= Hh - 8 - h; yy += 12) for (let xx = 8; xx <= W - 34 - w; xx += 12) { const R = { l: xx, t: yy, r: xx + w, b: yy + h }; if (obs.some((ob) => hit(R, ob))) continue; const dd = Math.hypot(xx - c.l, yy - c.t); if (!best || dd < best[2]) best = [xx, yy, dd]; }
      if (best) { x = best[0]; y = best[1]; } }
    if (moved && (Math.abs(x - S.tx) > 1 || Math.abs(y - S.ty) > 1)) placeCard(x, y);
    // no free spot (narrow split screen with the chat open): fold the card instead of covering the chat; unfold when the chat closes
    const fin = { l: x, t: y, r: x + w, b: y + h };
    if (((dock && hit(fin, dock, 0)) || (lesson && hit(fin, lesson, 0)) || editing.some((o) => hit(fin, o, 0))) && !card.classList.contains("min")) setMin(true, true);
    else if (!dock && !lesson && !editing.length && autoMin && card.classList.contains("min")) setMin(false);
  }
  addEventListener("resize", () => setTimeout(layout, 60)); setInterval(layout, 500); setTimeout(layout, 300);
  window.__nqDbg = { layout: () => layout(), S, cardRect: () => cardRect() };

  /* App 介面連貫動畫：panels the app opens rise in on a spring; when the app removes one, a copy of it fades out in its place */
  const seen = new WeakMap(), gone = new Map();
  const panelLike = (el) => { if (!(el instanceof HTMLElement) || el.dataset.nqGhost || el.closest(OURS) || el.tagName === "CANVAS" || el.querySelector("canvas.paper-layer")) return false;
    const cs = getComputedStyle(el); if (!(cs.position === "fixed" || cs.position === "absolute" || el.getAttribute("role") === "dialog")) return false; const r = el.getBoundingClientRect(); return r.width >= 200 && r.height >= 100; };
  const hasOwnAnim = (el) => [el, ...el.querySelectorAll(":scope > *, :scope > * > *")].slice(0, 12).some((x) => getComputedStyle(x).animationName !== "none");
  const animIn = (el) => { if (/^(ntHo|nfDlg|ntTour)$/.test(el.id)) return;   /* 檔案頁的視窗：背景自己淡入，視窗由 app/fluid.js 淡入 */ const r = el.getBoundingClientRect(); seen.set(el, r); setTimeout(() => { if (el.isConnected) seen.set(el, el.getBoundingClientRect()); }, 650); if (window.__ntFluid?.has(el) || hasOwnAnim(el) || performance.now() - (gone.get(String(el.className)) || -1e9) < 500) return;
    const full = r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.9;
    if (full) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: "ease-out" }); const inner = [...el.children].find((c) => c.getBoundingClientRect().width < r.width * 0.98) || el.firstElementChild;
      inner && !window.__ntFluid?.has(inner) && !window.__ntFluid?.open(inner) && anim(inner, [{ opacity: 0, transform: "translateY(22px) scale(.97)" }, { opacity: 1, transform: "none" }], { spring: "soft" }); }
    else anim(el, [{ opacity: 0, transform: "translateY(12px) scale(.95)" }, { opacity: 1, transform: "none" }]); };
  const animOut = (el) => { const r = seen.get(el); if (!r || !r.width) return; if (el.dataset.nqGhost) return; const c = el.cloneNode(true); c.removeAttribute("id"); c.setAttribute("aria-hidden", "true"); c.dataset.nqGhost = "1";
    Object.assign(c.style, { position: "fixed", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", margin: "0", transform: "none", translate: "none", pointerEvents: "none", zIndex: "2147482000" });
    for (const x of [c, ...c.querySelectorAll("*")]) { x.style.setProperty("animation", "none", "important"); x.style.transition = "none"; }
    document.body.appendChild(c); const full = r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.9;
    if (full) { c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: "ease-in", fill: "forwards" }).onfinish = () => c.remove(); const sh = c.querySelector(".glass"); sh && sh.animate([{ transform: "none" }, { transform: "translateY(24px) scale(.97)" }], { duration: 300, easing: "cubic-bezier(.28,.4,.1,1)", fill: "forwards" }); }
    else c.animate([{ opacity: 1, transform: "none", filter: "blur(0)" }, { opacity: 0, transform: "translateY(10px) scale(.88)", filter: "blur(6px)" }], { duration: 330, easing: "cubic-bezier(.28,.4,.1,1)", fill: "forwards" }).onfinish = () => c.remove(); setTimeout(() => c.remove(), 1100); return c; };
  const __pq = new Set(); let __pqT = 0; const __pqF = () => { __pqT = 0; const L = [...__pq]; __pq.clear(); for (const n of L) if (n.isConnected && panelLike(n)) animIn(n); }; /* run17：一次排版處理 */
  if (!RM) setTimeout(() => new MutationObserver((ms) => { for (const m of ms) { for (const n of m.addedNodes) if (n.nodeType === 1) { __pq.add(n); if (!__pqT) __pqT = requestAnimationFrame(__pqF); } for (const n of m.removedNodes) if (n.nodeType === 1 && seen.has(n) && !n.isConnected && !n.__nqOut) { /* __nqOut：已經在原地縮回去了，不要再放一份影子重播 */ const k = String(n.className); gone.set(k, performance.now());
      const gh = animOut(n); requestAnimationFrame(() => { const again = [...document.getElementsByClassName(n.classList[0] || "__none")].some((x) => !x.dataset.nqGhost && String(x.className) === k); if (again && gh) gh.remove(); }); } } if (ms.some((m) => [...m.addedNodes, ...m.removedNodes].some((x) => x.nodeType === 1 && !x.dataset?.nqGhost && (x.matches(VEILS) || x.querySelector(VEILS))))) underCheck(); }) /* 只有對話框、遮罩進出才量：以前捲動時頁碼文字、節點一換就強迫整頁排版（平板每次約 27 毫秒，一直掉格） */
    .observe(document.body, { childList: true, subtree: true }), 2500);

  /* 題目卡自動找最佳位置：when the card covers handwriting, slide it to the spot with the least ink that touches no UI (prefers staying close, then top-right) */
  let lastPenT = 0, inkT = 0;
  const inkOn = (e) => { if ((e.pointerType === "pen" || e.pointerType === "mouse") && e.target?.tagName === "CANVAS") { lastPenT = window.__nqPenT = performance.now(); clearTimeout(inkT); if (!root.classList.contains("nq-inking")) root.classList.add("nq-inking"); } };
  const inkOff = (e) => { if (e.pointerType === "pen" || e.pointerType === "mouse") { lastPenT = performance.now(); clearTimeout(inkT); inkT = setTimeout(() => root.classList.remove("nq-inking"), 1200); } };
  addEventListener("pointerdown", inkOn, true); addEventListener("pointerup", inkOff, true); addEventListener("pointercancel", inkOff, true);
  /* 筆的 pointerup 偶爾會掉（筆移出畫面、系統攔截），nq-inking 就卡住：點到畫布以外的地方就立刻解除 */
  addEventListener("pointerdown", (e) => { if (e.target?.tagName !== "CANVAS" && root.classList.contains("nq-inking")) { clearTimeout(inkT); root.classList.remove("nq-inking"); } }, true);
  addEventListener("pointermove", (e) => { if (e.pointerType === "pen" && e.buttons) window.__nqPenT = performance.now(); }, { capture: true, passive: true });
  const small = document.createElement("canvas"), sctx = small.getContext("2d", { willReadFrequently: true });
  let lastPage = -1, camT = 0;
  function bestSpot(force) {
    if (MANUAL_CARD) return;
    if (d || rz || card.hidden || S.raf || S.follow || root.classList.contains("nq-sheetcard") || root.classList.contains("nq-inking") || root.classList.contains("nq-typing") || root.classList.contains("nq-imgedit") || (card.classList.contains("min") && !force)) return;
    if (performance.now() - lastPenT < 1500 && !force) return;
    if (!force && !(lastPenT > lastCheckPen)) return; // 只在你寫字之後才檢查；捲動、換頁拖曳時不跟著跑
    if (!force) lastCheckPen = lastPenT;
    if (ed && ed.pageIndex !== pinnedPage && pinnedUntil === Infinity) { pinnedUntil = 0; } // 換頁後，手動位置不再固定
    if (performance.now() < pinnedUntil) return;
    const ink = document.querySelector("canvas.ink-layer"), paper = document.querySelector("canvas.paper-layer"); if (!ink || !ink.width) return;
    const W = innerWidth, Hh = innerHeight, Sg = 8, sw2 = Math.ceil(W / Sg), sh = Math.ceil(Hh / Sg);
    const ir = ink.getBoundingClientRect(); small.width = sw2; small.height = sh; sctx.clearRect(0, 0, sw2, sh);
    try { sctx.drawImage(ink, ir.left / Sg, ir.top / Sg, ir.width / Sg, ir.height / Sg); } catch (e) { return; }
    const px = sctx.getImageData(0, 0, sw2, sh).data; let pp = null;
    if (paper) { try { sctx.clearRect(0, 0, sw2, sh); const pr = paper.getBoundingClientRect(); sctx.drawImage(paper, pr.left / Sg, pr.top / Sg, pr.width / Sg, pr.height / Sg); pp = sctx.getImageData(0, 0, sw2, sh).data; } catch (e) { pp = null; } }
    const I = new Float32Array((sw2 + 1) * (sh + 1));
    for (let y = 0; y < sh; y++) { let row = 0; for (let x = 0; x < sw2; x++) { const o = (y * sw2 + x) * 4; let v = px[o + 3] > 30 ? 1 : 0;
        if (!v && pp && pp[o + 3] > 200) { const lum = 0.3 * pp[o] + 0.59 * pp[o + 1] + 0.11 * pp[o + 2]; if (lum < 165) v = 0.7; } // 講義、圖片、題目框裡的內容
        row += v; I[(y + 1) * (sw2 + 1) + x + 1] = I[y * (sw2 + 1) + x + 1] + row; } }
    const sum = (l, t, r, b2) => { const L = Math.max(0, Math.floor(l / Sg)), T = Math.max(0, Math.floor(t / Sg)), R = Math.min(sw2, Math.ceil(r / Sg)), B = Math.min(sh, Math.ceil(b2 / Sg)); return R <= L || B <= T ? 0 : I[B * (sw2 + 1) + R] - I[T * (sw2 + 1) + R] - I[B * (sw2 + 1) + L] + I[T * (sw2 + 1) + L]; };
    const c = cardRect(); if (!c) return; const w = c.r - c.l, h = c.b - c.t; const here = sum(c.l, c.t, c.r, c.b); if (here < 2 && !force) return;
    const obs = cornerObs().concat([rectOf(glow), rectOf(swEl)].filter(Boolean));
    // 先試左上角：那裡是頁面外的空白、或紙上沒有內容，就放左上角
    { const tl = corners(w, h, obs).find(([x0]) => x0 <= 8.5); if (tl && sum(tl[0], tl[1], tl[0] + w, tl[1] + h) < 1) { if (Math.hypot(tl[0] - c.l, tl[1] - c.t) > 2 && (force || here >= 2)) placeCard(tl[0], tl[1]); return; } }
    let best = null; const hb = habit || [0.1, 0.15];
    for (let y = 8; y <= Hh - 8 - h; y += 12) for (let x = 8; x <= W - 34 - w; x += 12) { const R = { l: x, t: y, r: x + w, b: y + h }; if (obs.some((o) => hit(R, o))) continue;
      const score = sum(x, y, x + w, y + h) * 40 + Math.hypot(x - c.l, y - c.t) / 45 + Math.hypot((x + w / 2) / W - hb[0], (y + h / 2) / Hh - hb[1]) * 18; if (!best || score < best.s) best = { x, y, s: score }; }
    if (!best) return; const there = sum(best.x, best.y, best.x + w, best.y + h);
    if (there < here - 1 || (force && there < here)) placeCard(best.x, best.y);
  }
  setInterval(() => { if (ed && ed.pageIndex !== lastPage) { const first = lastPage === -1; lastPage = ed.pageIndex; if (!first) setTimeout(() => bestSpot(true), 350); } }, 400);
  let lastCheckPen = 0;
  const cornerObs = () => { const W = innerWidth, Hh = innerHeight; const tool = rectOf(q('nav[aria-label="工具列"]')), bottomBar = rectOf(q('button[aria-label="新增頁面"]')?.closest(".glass")), dock = root.classList.contains("nq-ai") ? rectOf(q('._dock_l4mik_1')) : null;
    return [tool, bottomBar, dock, rectOf(q('button[aria-label^="切換到"]')), rectOf(aiBtn), LP.hidden ? null : rectOf(LP), LBtn.hidden ? null : rectOf(LBtn), rectOf(swEl), bar.classList.contains("on") ? { l: W - 30, r: W, t: 0, b: Hh } : null].filter(Boolean); };
  /* 題目卡只停在四個角落：每個角落從邊緣開始，碰到工具列、底列等就往內讓開 */
  function corners(w, h, obs) { const W = innerWidth, Hh = innerHeight, xl = 8, xr = W - 34 - w, yt = 8, yb = Hh - 8 - h, out = [];
    for (const [x0, y0, down] of [[xr, yt, 1], [xl, yt, 1], [xr, yb, -1], [xl, yb, -1]]) { let x = x0, y = y0, ok = false;
      for (let k = 0; k < 8; k++) { const R = { l: x, t: y, r: x + w, b: y + h }, o = obs.find((ob) => hit(R, ob)); if (!o) { ok = true; break; } y = down > 0 ? o.b + 10 : o.t - 10 - h; if (y < yt || y > yb) break; }
      if (ok) out.push([x, y]); }
    return out; }
  setInterval(() => bestSpot(false), 1200);

  /* ══ 頁面總覽：縮圖、拖曳排序、複製頁面、搬到別的筆記本、書籤（頁面名稱＝書籤，可當目錄）══ */
  {
    const PG = document.createElement("div"); PG.id = "nqPg";
    PG.innerHTML = `<div class="veil"></div><div class="sh"><div class="hd"><i class="grip"></i><b>頁面</b><small></small><div class="seg"><button data-f="all" class="on">全部</button><button data-f="bm">書籤</button></div><button class="x" aria-label="關閉"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m7 7 10 10M17 7 7 17"/></svg></button></div><div class="sq"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg><input type="search" placeholder="搜尋這本：手寫內容、題目、書籤"><button type="button" class="ix">AI 讀頁面</button></div><div class="gr"></div><div class="busy">搬移中…</div></div>`;
    document.body.appendChild(PG);
    const GR = PG.querySelector(".gr"); let filt = "all", menuEl = null; const SQ = PG.querySelector(".sq input"), IX = PG.querySelector(".sq .ix");
    SQ.addEventListener("input", () => render()); ["pointerdown", "touchstart"].forEach((t) => SQ.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
    IX.onclick = async () => { if (IX.disabled) return; IX.disabled = true; const t0 = IX.textContent; try { await window.__nqIndexPages?.((k, n) => (IX.textContent = `讀第 ${k}/${n} 頁`)); } finally { IX.disabled = false; IX.textContent = t0; render(); } };
    const E = () => window.__hnqEditor?.();
    const pagesOf = () => E()?.doc?.pages || [];
    const lib = () => window.__hnqLib?.()?.get?.();
    function thumb(pg, w) { const c = document.createElement("canvas"); const W = pg.width || 794, H = pg.height || 1123, k = (w * (devicePixelRatio || 1)) / W; c.width = Math.round(W * k); c.height = Math.round(H * k);
      const g = c.getContext("2d"); const pv = pg.background || !pg.paper ? pg.paper : window.__nqPaperView(pg.paper); g.fillStyle = pv?.color || "#fff"; g.fillRect(0, 0, c.width, c.height); g.scale(k, k);
      try { const pp = pv || {}, u = pp.spacing || 28, pt = pp.pattern; if (pt && pt !== "blank" && u * k >= 3) { g.save(); g.globalAlpha = Math.min(1, (pp.lineOpacity ?? 0.35) * 1.3); g.fillStyle = g.strokeStyle = pp.lineColor || "#8e8e99"; g.lineWidth = 0.7 / k;
        if (pt === "dots") { const r = Math.max(0.9 / k, 1.2); g.beginPath(); for (let x = u; x < W; x += u) for (let y = u; y < H; y += u) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.3); } g.fill(); }
        else { g.beginPath(); for (let y = u; y < H; y += u) { g.moveTo(0, y); g.lineTo(W, y); } if (pt !== "lines" && pt !== "ruled") for (let x = u; x < W; x += u) { g.moveTo(x, 0); g.lineTo(x, H); } g.stroke(); } g.restore(); } } catch (_) {}
      for (const b of pg.paper?.template?.blocks || []) { g.fillStyle = "rgba(127,127,127,.18)"; if (b.kind === "text") { const n = Math.max(1, Math.round(b.h * H / 22)); for (let r = 0; r < n; r++) g.fillRect(b.x * W, b.y * H + r * 22 + 6, b.w * W * (r === n - 1 ? 0.6 : 1), 9); } else if (b.kind === "image" || b.kind === "box") g.fillRect(b.x * W, b.y * H, b.w * W, b.h * H); }
      g.lineCap = "round"; g.lineJoin = "round";
      for (const st of window.__nqPst?.L(pg) || pg.strokes || []) { if (st.nq) { window.__nqInk.en(g, st); g.lineCap = g.lineJoin = "round"; continue; } const P = st.points || []; if (P.length < 1) continue; const sty = st.style || {}; g.strokeStyle = window.__ntInk && pv?.skin ? window.__ntInk(sty.color || "#1d1d1f", pv.color) : sty.color || "#1d1d1f"; g.globalAlpha = st.kind === "highlighter" ? 0.35 : (sty.opacity || 1); g.lineWidth = Math.max(1.6, (sty.width || 2) * (st.kind === "highlighter" ? 1 : 1.1));
        g.beginPath(); g.moveTo(P[0].x, P[0].y); for (let j = 1; j < P.length; j += 1) g.lineTo(P[j].x, P[j].y); if (P.length === 1) g.lineTo(P[0].x + 0.1, P[0].y); g.stroke(); }
      g.globalAlpha = 1; return c; }
    function render() { const e = E(); if (!e) return; const P = pagesOf(); const cur = e.r.slots[Math.max(0, e.pageIndex)]?.id; PG.querySelector(".hd small").textContent = `${P.length} 頁` + (P.some((p) => p.title) ? `・${P.filter((p) => p.title).length} 個書籤` : "");
      GR.innerHTML = ""; let n = 0;
      const sq = SQ.value.trim(); P.forEach((pg, idx) => { if (filt === "bm" && !pg.title) return; if (sq && !window.__nqPageMatch?.(pg, sq)) return; const tc = document.createElement("div"); tc.className = "tc" + (pg.id === cur ? " cur" : ""); tc.dataset.id = pg.id; tc.style.animationDelay = Math.min(0.3, n++ * 0.025) + "s";
        const im = document.createElement("div"); im.className = "im"; im.appendChild(thumb(pg, 120)); tc.appendChild(im);
        if (pg.title) { const bm = document.createElement("i"); bm.className = "bm"; tc.appendChild(bm); }
        const lb = document.createElement("div"); lb.className = "lb"; lb.innerHTML = `<b>${idx + 1}</b>${pg.title ? `<span>· ${escH(pg.title)}</span>` : ""}`; tc.appendChild(lb);
        const mo = document.createElement("button"); mo.className = "mo"; mo.setAttribute("aria-label", "更多"); mo.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>`; tc.appendChild(mo);
        GR.appendChild(tc); });
      if (filt === "all" && !sq && P.length) { const ad = document.createElement("button"); ad.type = "button"; ad.className = "tc add"; ad.innerHTML = `<div class="im"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></div><div class="lb"><b>新增頁面</b></div>`;
        ad.onclick = () => { q('button[aria-label="新增頁面"]')?.click(); setTimeout(render, 250); }; GR.appendChild(ad); }
      if (!GR.children.length && sq) GR.innerHTML = `<div class="empty">沒有找到「${escH(sq)}」。${window.__nqPageIndexInfo?.() || ""}</div>`; else if (!GR.children.length) GR.innerHTML = `<div class="empty">${filt === "bm" ? "還沒有書籤。按頁面的「⋯」→「加書籤」，就會出現在這裡，當作目錄。" : "沒有頁面"}</div>`; }
    window.__nqThumb = thumb;
    function open() { if (!E()) return; filt = "all"; SQ.value = ""; window.__nqPageIndexLoad?.(); PG.querySelectorAll(".seg button").forEach((b) => b.classList.toggle("on", b.dataset.f === "all")); render(); PG.classList.add("on"); requestAnimationFrame(() => requestAnimationFrame(() => PG.classList.add("show")));
      setTimeout(() => PG.querySelector(".tc.cur")?.scrollIntoView({ block: "center", behavior: "smooth" }), 250); }
    function close() { closeMenu(); PG.classList.remove("show"); setTimeout(() => { if (!PG.classList.contains("show")) PG.classList.remove("on"); }, SP.d * 1000); }
    window.__nqPages = open;
    PG.querySelector(".veil").onclick = close; PG.querySelector(".x").onclick = close;
    PG.querySelector(".seg").onclick = (ev) => { const b = ev.target.closest("button"); if (!b) return; filt = b.dataset.f; PG.querySelectorAll(".seg button").forEach((x) => x.classList.toggle("on", x === b)); render(); };
    ["pointerdown", "pointermove", "pointerup", "wheel", "touchstart", "touchmove"].forEach((t) => PG.addEventListener(t, (ev) => ev.stopPropagation(), { passive: true }));
    /* 頁面操作：全部走筆記本自己的 commit，所以都能按復原 */
    const setPages = (after) => { const e = E(); e.doc.commit({ kind: "pages", before: e.doc.pages, after }); };
    const goto = (id) => { const e = E(); const k = e.doc.pages.findIndex((p) => p.id === id); if (k >= 0) e.goToPage(k); };
    const newId = () => Math.random().toString(36).slice(2, 14).padEnd(12, "0");
    const clonePage = (pg) => { const id = newId(); return { ...pg, id, title: undefined, createdAt: new Date(), strokes: (pg.strokes || []).map((st) => ({ ...st, id: newId(), pageId: id, points: st.points.map((p) => ({ ...p })) })), paper: JSON.parse(JSON.stringify(pg.paper || {})) }; };
    function closeMenu() { if (menuEl) { const m = menuEl; menuEl = null; m.animate?.([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.9)" }], { duration: 160 }).finished.then(() => m.remove(), () => m.remove()); } }
    function showMenu(btn, id, items2) { closeMenu(); const r = btn.getBoundingClientRect(); const m = document.createElement("div"); m.className = "menu"; m.innerHTML = items2.map(([t, a, bad]) => a ? `<button data-a="${a}" class="${bad ? "bad" : ""}">${t}</button>` : `<small>${t}</small>`).join("");
      PG.appendChild(m); const mw = m.offsetWidth, mh = m.offsetHeight; m.style.left = clamp(r.right - mw, 8, innerWidth - mw - 8) + "px"; m.style.top = (r.bottom + 6 + mh < innerHeight ? r.bottom + 6 : r.top - mh - 6) + "px"; menuEl = m;
      m.onclick = (ev) => { const a = ev.target.closest("button")?.dataset.a; if (a) { closeMenu(); act(a, id); } }; }
    function act(a, id) { const e = E(); const P = e.doc.pages; const k = P.findIndex((p) => p.id === id); if (k < 0) return; const pg = P[k];
      if (a === "go") { goto(id); close(); }
      else if (a === "img") window.__nqPageImage?.(pg, k);
      else if (a === "hist") window.__nqHistory?.(pg.id);
      else if (a === "dup") { const c = clonePage(pg); const after = P.slice(); after.splice(k + 1, 0, c); setPages(after); render(); toast("已複製這一頁"); const el = GR.querySelector(`[data-id="${c.id}"]`); el && anim(el, [{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "none" }]); }
      else if (a === "bm") { const t = pg.title ? undefined : (pg.paper?.template?.blocks || []).find((b) => b.kind === "text")?.text.split("\n")[0].replace(/^#+\s*/, "").slice(0, 18) || `第 ${k + 1} 頁`; setPages(P.map((p) => (p.id === id ? { ...p, title: t } : p))); render(); toast(t ? "已加書籤" : "已移除書籤"); }
      else if (a === "ren") { const tc = GR.querySelector(`[data-id="${id}"] .lb`); if (!tc) return; tc.innerHTML = ""; const inp = document.createElement("input"); inp.value = pg.title || ""; inp.style.cssText = "width:100%;font:inherit;border:0;border-bottom:1.5px solid var(--nqA);background:none;color:inherit;outline:none"; tc.appendChild(inp); inp.focus(); inp.select();
        const done = () => { const v = inp.value.trim().slice(0, 30); const P2 = E().doc.pages; setPages(P2.map((p) => (p.id === id ? { ...p, title: v || undefined } : p))); render(); }; inp.onkeydown = (ev) => { if (ev.key === "Enter") inp.blur(); }; inp.onblur = done; }
      else if (a === "del") { if (P.length <= 1) { toast("至少要留一頁"); return; } const el = GR.querySelector(`[data-id="${id}"]`); const fin = () => { e.doc.removePage(id); render(); toast("已刪除這一頁"); }; if (el && !RM) el.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.6)" }], { duration: 220 }).onfinish = fin; else fin(); }
      else if (a === "mv") { const L2 = lib(); const cur = L2?.currentId; const nbs = (L2?.index?.notebooks || []).filter((n) => !n.trashedAt && n.id !== cur).sort((x, y) => new Date(y.updatedAt) - new Date(x.updatedAt)).slice(0, 12);
        if (!nbs.length) { toast("沒有其他筆記本"); return; } const btn = GR.querySelector(`[data-id="${id}"] .mo`); showMenu(btn, id, [["搬到哪一本？"], ...nbs.map((n) => [escH(n.title), "to:" + n.id])]); }
      else if (a.startsWith("to:")) moveTo(id, a.slice(3)); }
    async function moveTo(id, target) { const e = E(); const L2 = lib(); const src = L2?.currentId; const pg = e.doc.pages.find((p) => p.id === id); if (!pg || !src || !window.__hnqOpen) return; const name = L2.index.notebooks.find((n) => n.id === target)?.title || "";
      const busy = PG.querySelector(".busy"); busy.classList.add("on"); const copy = clonePage(pg); if (pg.title) copy.title = pg.title;
      try { await window.__hnqOpen(target); await new Promise((r) => setTimeout(r, 250)); const e2 = E(); e2.doc.commit({ kind: "pages", before: e2.doc.pages, after: [...e2.doc.pages, copy] });
        await new Promise((r) => setTimeout(r, 600)); await window.__hnqOpen(src); await new Promise((r) => setTimeout(r, 250)); const e3 = E(); if (e3.doc.pages.length > 1) e3.doc.commit({ kind: "pages", before: e3.doc.pages, after: e3.doc.pages.filter((p) => p.id !== id) });
        toast(`已搬到「${name.slice(0, 10)}」`); } catch (err) { console.warn(err); toast("搬移失敗，頁面沒動"); }
      busy.classList.remove("on"); render(); }
    /* 點縮圖前往；按住拖曳排序（手指長按、筆直接拖） */
    let dg = null;
    GR.addEventListener("pointerdown", (ev) => { const mo = ev.target.closest(".mo"); const tc = ev.target.closest(".tc"); if (!tc) return; if (mo) { const id = tc.dataset.id; const pg = pagesOf().find((p) => p.id === id);
        showMenu(mo, id, [["前往", "go"], ["複製這一頁", "dup"], [pg?.title ? "移除書籤" : "加書籤", "bm"], ...(pg?.title ? [["重新命名書籤", "ren"]] : []), ["搬到別的筆記本", "mv"], ["存成圖片", "img"], ["版本紀錄", "hist"], ["刪除這一頁", "del", 1]]); return; }
      closeMenu(); dg = { tc, id: tc.dataset.id, x: ev.clientX, y: ev.clientY, pid: ev.pointerId, on: false, t: setTimeout(() => dg && startDrag(ev), ev.pointerType === "touch" ? 320 : 9999) }; });
    function startDrag(ev) { if (!dg || dg.on || filt !== "all") return; dg.on = true; try { GR.setPointerCapture(dg.pid); } catch (e) {} const r = dg.tc.getBoundingClientRect(); const gh = dg.tc.cloneNode(true); gh.className = "tc ghost"; { const c0 = dg.tc.querySelector("canvas"), c1 = gh.querySelector("canvas"); if (c0 && c1) c1.getContext("2d").drawImage(c0, 0, 0); } gh.querySelector(".mo")?.remove(); gh.style.width = r.width + "px"; PG.appendChild(gh); dg.gh = gh; dg.ox = dg.x - r.left; dg.oy = dg.y - r.top; dg.tc.classList.add("drag"); moveGhost(dg.x, dg.y); try { navigator.vibrate?.(8); } catch (e) {} }
    const moveGhost = (x, y) => { dg.gh.style.left = x - dg.ox + "px"; dg.gh.style.top = y - dg.oy + "px"; };
    GR.addEventListener("pointermove", (ev) => { if (!dg || ev.pointerId !== dg.pid) return; const dd = Math.hypot(ev.clientX - dg.x, ev.clientY - dg.y);
      if (!dg.on) { if (dd > 8 && ev.pointerType !== "touch") startDrag(ev); else if (dd > 10) { clearTimeout(dg.t); dg = null; } return; }
      moveGhost(ev.clientX, ev.clientY); const over = [...GR.querySelectorAll(".tc:not(.drag)")].find((t) => { const r = t.getBoundingClientRect(); return ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom; });
      if (over) { const els = [...GR.querySelectorAll(".tc")]; const first = new Map(els.map((t) => [t, t.getBoundingClientRect()])); const r = over.getBoundingClientRect(); const before = ev.clientX < r.left + r.width / 2; GR.insertBefore(dg.tc, before ? over : over.nextSibling);
        for (const t of els) { const a = first.get(t), b = t.getBoundingClientRect(); if (Math.abs(a.left - b.left) + Math.abs(a.top - b.top) > 1 && t !== dg.tc) t.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: "none" }], { duration: 320, easing: SP.e }); } }
      const gr = GR.getBoundingClientRect(); if (ev.clientY > gr.bottom - 40) GR.scrollTop += 12; else if (ev.clientY < gr.top + 40) GR.scrollTop -= 12; });
    const endDrag = (ev) => { if (!dg || ev.pointerId !== dg.pid) return; clearTimeout(dg.t); const d2 = dg; dg = null;
      if (!d2.on) { if (Math.hypot(ev.clientX - d2.x, ev.clientY - d2.y) < 10) { goto(d2.id); close(); } return; }
      const order = [...GR.querySelectorAll(".tc")].map((t) => t.dataset.id); const P = pagesOf(); const after = order.map((id) => P.find((p) => p.id === id)).filter(Boolean);
      const r = d2.tc.getBoundingClientRect(); d2.gh.animate([{ left: d2.gh.style.left, top: d2.gh.style.top }, { left: r.left + "px", top: r.top + "px", transform: "none" }], { duration: 260, easing: SP.e, fill: "forwards" }).onfinish = () => { d2.gh.remove(); d2.tc.classList.remove("drag"); };
      if (after.length === P.length && after.some((p, k) => p !== P[k])) { setPages(after); setTimeout(render, 300); toast("已調整頁面順序"); } };
    GR.addEventListener("pointerup", endDrag); GR.addEventListener("pointercancel", endDrag);
  }

  /* ══ 手勢小卡：所有隱藏手勢集中在一張卡，隨時叫得出來（AI 對話首頁、插入選單） ══ */
  {
    const G = document.createElement("div"); G.id = "nqGest";
    const rows = [["手指長按題目", "把題目貼到筆記頁上"], ["手指長按物件", "圖片、題目可移動、縮放"], ["套索圈起來", "也能選取題目文字和圖片"], ["按住筆尖不動", "變成橡皮擦"], ["兩指", "縮放、移動頁面"], ["左下小圓", "點開頁碼、新增頁、頁面總覽"], ["題目卡左右滑", "換上一題、下一題"], ["題目卡紙飛機", "把這頁傳給 Claude 批改"]];
    G.innerHTML = `<div class="cd"><h3>手勢小卡</h3>${rows.map(([a, b], k) => `<div class="r" style="animation-delay:${k * 0.03}s"><b>${a}</b><span>${b}</span></div>`).join("")}<button type="button">知道了</button></div>`;
    document.body.appendChild(G); ["pointerdown", "pointerup", "touchstart", "wheel"].forEach((t) => G.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
    const close = () => { G.classList.remove("show"); setTimeout(() => G.classList.remove("on"), 320); };
    G.onclick = (e) => { if (e.target === G || e.target.closest("button")) close(); };
    window.__nqGestures = () => { G.classList.add("on"); requestAnimationFrame(() => requestAnimationFrame(() => G.classList.add("show"))); };
  }

  /* 備份：公式庫（formulas）與錯題本（mistakes＋每題的圖 mistake-<id>）一起放進「備份全部」，匯入時依 id 合併 */
  window.__nqReviewDump = async (kv) => { try { const f = await kv.get("formulas"), m = await kv.get("mistakes"); const docs = {};
      for (const it of m?.list || []) { if (it?.id) { const d = await kv.get("mistake-" + it.id); if (d) docs[it.id] = d; } } return { formulas: f || null, mistakes: m || null, mistakeDocs: docs }; } catch (e) { return null; } };
  window.__nqReviewLoad = async (kv, rv, reloadF, reloadM) => { try { const merge = (a, b) => { const out = [...(a || [])]; const ids = new Set(out.map((x) => x?.id)); for (const x of b || []) if (x && !ids.has(x.id)) out.push(x); return out; };
      if (rv.formulas?.list) { const cur = await kv.get("formulas"); await kv.set("formulas", { v: 1, list: merge(cur?.list, rv.formulas.list) }); await reloadF?.(); }
      if (rv.mistakes?.list) { for (const [id, d] of Object.entries(rv.mistakeDocs || {})) { if (!(await kv.get("mistake-" + id))) await kv.set("mistake-" + id, d); }
        const cur = await kv.get("mistakes"); await kv.set("mistakes", { v: 1, list: merge(cur?.list, rv.mistakes.list) }); await reloadM?.(); }
    } catch (e) { console.warn("匯入公式庫／錯題本失敗", e); } };
  if (items.length && MODE === "quiz") show(); else card.hidden = true;
  /* 資料庫：data/users/<你>/nq-questions（題目）、nq-mode（預設模式）。出新題只要寫進資料庫，打開 App 或切回來就會讀到 */
  let DB = null, UID = null, qVer = "";
  const dbDoc = (n) => DB && UID ? DB.doc(`data/users/${UID}/${n}`) : null;
  async function dbInit() { if (DB) return true; try { const c = window.claude; if (!c?.use) return false; const [db, u] = await Promise.all([c.use("db"), c.use("user")]); const id = u ? await u.id() : null; if (!db || !id) return false; DB = db; UID = id; return true; } catch (e) { return false; } }
  function setQuestions(q, fresh) { if (!q || !Array.isArray(q.items)) return; const sig = JSON.stringify(q).length + ":" + (q.id || "") + ":" + (q.updatedAt || ""); if (sig === qVer) return; qVer = sig;
    Object.assign(DATA, { title: q.title || "", id: q.id || "", start: q.start || 0, cardMode: q.cardMode || "" }); items.length = 0; items.push(...q.items.filter((x) => x && x.q)); key = "nq:" + (DATA.title || "") + ":" + (DATA.id || "");
    i = clamp(+DATA.start || 0, 0, Math.max(0, items.length - 1)); { const v = store.get(key + ":i"); if (v !== null) i = clamp(+v || 0, 0, Math.max(0, items.length - 1)); }
    if (MODE === "quiz" && items.length) { const was = card.hidden; card.hidden = false; show(); if (was) setTimeout(layout, 60); if (fresh) toast("有新題目：" + items.length + " 題"); } else if (!items.length) card.hidden = true;
    else if (fresh && MODE !== "quiz") toast("有新題目，在檔案的「出題」裡"); }
  /* ══ 專案題組（12/11）：每個出題專案有自己的筆記本和自己的題目卡，互不混用 ══
     資料庫：nq-projects = {projects:[{key, title(筆記本名), subject, q:{title,id,start,updatedAt,items}}]}（Claude 寫）
             nq-projects-done = {map:{key: 筆記本 id}}（App 在出題模式建立筆記本後寫）
     目前打開的筆記本屬於某個專案 → 題目卡只顯示那個專案的題目；不屬於任何專案 → 顯示舊的共用題目（nq-questions） */
  let PJ = null, PJD = null, LEGQ = null, pjBusy = false, pjNb = "";
  try { const c = JSON.parse(localStorage.getItem("nq:projects") || "null"); if (c) { PJ = c.pj; PJD = c.done; } } catch (e) {}
  const pjSave = () => { try { localStorage.setItem("nq:projects", JSON.stringify({ pj: PJ, done: PJD })); } catch (e) {} };
  const pjCur = () => window.__hnqLib?.()?.get?.()?.currentId || "";
  const pjOf = (id) => { if (!id || !PJ?.projects || !PJD?.map) return null; const k = Object.keys(PJD.map).find((x) => PJD.map[x] === id); return k ? PJ.projects.find((p) => p.key === k) || null : null; };
  const EMPTYQ = { title: "", id: "__none__", items: [] };
  function legOk() { if (!LEGQ) return false; const id = LEGQ.id || LEGQ.title || "q"; let B = {}; try { B = JSON.parse(localStorage.getItem("nq:legqBind") || "{}") || {}; } catch (e) {} const cur = pjCur(); if (!cur) return false;
    if (!B[id]) { if (LEGQ.notebookId) B[id] = LEGQ.notebookId; else { const t = LEGQ.notebook || LEGQ.notebookTitle; const nb = t && window.__hnqLib?.()?.get?.()?.index?.notebooks?.find((n) => !n.trashedAt && n.title === t); if (nb) B[id] = nb.id; else if (MODE === "quiz" && !pjOf(cur)) B[id] = cur; else return false; } try { localStorage.setItem("nq:legqBind", JSON.stringify(B)); } catch (e) {} }
    return B[id] === cur; }
  window.__nqLegqBind = () => { try { return JSON.parse(localStorage.getItem("nq:legqBind") || "{}"); } catch (e) { return {}; } };
  function applyQ(fresh) { const p = pjOf(pjCur()); const q = p ? (p.q ? { ...p.q, id: p.q.id || p.key } : EMPTYQ) : (legOk() ? LEGQ : EMPTYQ); pjNb = pjCur();
    if (q === EMPTYQ || !q.items?.length) { qVer = "empty:" + pjNb; items.length = 0; card.hidden = true; return; } setQuestions(q, fresh); }
  async function pjSync() { if (pjBusy || !(await dbInit())) return; pjBusy = true;
    try { const sn = await dbDoc("nq-projects").get(); PJ = sn.exists ? JSON.parse(JSON.stringify(sn.data())) : null;
      const dref = dbDoc("nq-projects-done"); const ds = await dref.get().catch(() => null); PJD = ds?.exists ? JSON.parse(JSON.stringify(ds.data())) : { map: {} }; PJD.map = { ...(PJD.map || {}) }; pjSave();
      const todo = (PJ?.projects || []).filter((p) => p?.key && p.title && !PJD.map[p.key]); if (!todo.length || MODE !== "quiz") return;
      for (let w = 0; w < 120 && !(window.__hnqLibApi?.key?.() === "library-quiz" && window.__hnqNewNb && window.__hnqLib?.()?.get?.().ready); w++) await new Promise((r) => setTimeout(r, 250));
      const api = window.__hnqLibApi, L = window.__hnqLib?.(); if (!api || !L || api.key() !== "library-quiz" || !window.__hnqNewNb) return;
      let last = null;
      for (const p of todo) { const sname = p.subject || ""; let sid = null;
        if (sname) { let subj = L.get().index.subjects.find((x) => x.name === sname);
          if (!subj) { subj = { id: "sub-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: sname, color: p.color || "#f2760c", paper: null, penId: null, folders: [] }; const s0 = subj; api.update((ix) => ({ ...ix, subjects: [...ix.subjects, s0] })); }
          sid = subj.id; }
        const dup = L.get().index.notebooks.find((x) => !x.trashedAt && x.title === p.title && (x.subjectId || null) === sid);
        const id = dup ? dup.id : await window.__hnqNewNb({ title: p.title, subjectId: sid, description: p.description || "" });
        if (!id) continue; PJD.map[p.key] = id; PJD.at = new Date().toISOString(); pjSave(); last = id;
        try { await dref.set(JSON.parse(JSON.stringify(PJD))); } catch (e) { console.warn("nq-projects-done 寫入失敗", e); } }
      if (last) { if (pjCur() !== last) await api.open(last); toast("已建立新專案：" + (todo[todo.length - 1].title)); }
    } catch (e) { console.warn("專案建立失敗", e); toast("專案建立失敗，請跟 Claude 說"); } finally { pjBusy = false; applyQ(false); } }
  setInterval(() => { if (pjCur() !== pjNb) applyQ(false); }, 600);
  window.__nqProjects = () => ({ PJ, PJD, cur: pjCur(), of: pjOf(pjCur())?.key || null });
  async function pullQuestions(fresh) { if (!(await dbInit())) return; try { const sn = await dbDoc("nq-questions").get(); LEGQ = sn.exists ? sn.data() : null; } catch (e) {} await pjSync(); applyQ(fresh); }
  function setMode(m, save, at) { if (m !== "quiz" && m !== "note") return; const was = MODE; MODE = m; try { localStorage.setItem(MODE_KEY, m); } catch (e) {} applyTheme(m);
    /* 合併後同一個 App 有兩個筆記庫：換模式就換筆記庫（筆記模式 library、出題模式 library-quiz） */
    if (was !== m) window.__hnqSwitchLib?.();
    const stamp = at || new Date().toISOString(); try { localStorage.setItem(MODE_KEY + ":at", stamp); } catch (e) {}
    if (m === "quiz" && items.length) { card.hidden = false; show(); } else if (!card.hidden && !RM) { const an = card.animate([{ opacity: 1, transform: card.style.transform || "none" }, { opacity: 0, transform: (card.style.transform || "") + " scale(.92)" }], { duration: 260, easing: "cubic-bezier(.28,.4,.1,1)" }); an.onfinish = () => { if (MODE !== "quiz") card.hidden = true; }; } else card.hidden = true; setTimeout(layout, 300);
    if (save) dbInit().then((ok) => ok && dbDoc("nq-mode").set({ mode: m, at: stamp }).catch(() => {})); welcome.dataset.sig = ""; }
  /* 模式以最後一次設定為準：自己切換的，或 Claude 出新題時寫進資料庫的（nq-mode 的 at 比較新就跟著換） */
  async function pullMode() { if (!(await dbInit())) return; try { const sn = await dbDoc("nq-mode").get(); const d = sn.exists ? sn.data() : null; const m = d?.mode; if (m !== "quiz" && m !== "note") return;
      let mine = ""; try { mine = localStorage.getItem(MODE_KEY + ":at") || ""; } catch (e) {} const theirs = String(d.at || "");
      if (theirs && theirs > mine) { if (m !== MODE) { setMode(m, false, theirs); toast(m === "quiz" ? "出題模式" : "筆記模式"); } else { try { localStorage.setItem(MODE_KEY + ":at", theirs); } catch (e) {} } } } catch (e) {} }
  window.__nqSetMode = setMode; window.__nqMode = () => MODE; window.__nqSetQuestions = setQuestions;
  (async () => { await pullMode(); pullQuestions(false); migrateIn(); })();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { pullMode(); pullQuestions(true); migrateIn(); } }); setInterval(() => { if (!document.hidden) { pullMode(); pullQuestions(true); } }, 45000);
  /* 北科家教：電腦上的語音家教把題目寫到雲端硬碟「北科家教中轉」資料夾，這裡每 12 秒看一次，有新題就切到出題模式 */
  const TUTOR_DIR = "1c7EG8KbNdWZNGuHiCU-wG7w5Un970hjR"; let tutorMcp = null, tutorBusy = false, tutorOff = 0;
  const tutorText = (res) => { const out = []; const p = res?.payload; if (typeof p === "string") out.push(p); else if (p && typeof p === "object") { out.push(JSON.stringify(p)); ["content", "text", "data", "base64Content"].forEach((k) => typeof p[k] === "string" && out.push(p[k])); }
    (res?.content || []).forEach((b) => { if (typeof b?.text === "string") out.push(b.text); const r = b?.resource; if (r) { if (typeof r.text === "string") out.push(r.text); if (typeof r.blob === "string") out.push(r.blob); } if (typeof b?.data === "string") out.push(b.data); });
    for (const s of out) { for (const cand of [s, (() => { try { return new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0))); } catch (e) { return ""; } })()]) { try { const j = JSON.parse(cand); if (j && Array.isArray(j.items)) return j; } catch (e) {} } } return null; };
  async function tutorPull() { if (tutorBusy || document.hidden || Date.now() < tutorOff) return; tutorBusy = true;
    try { if (!tutorMcp) tutorMcp = await window.claude?.use?.("mcp"); if (!tutorMcp) { tutorOff = Date.now() + 600000; return; }
      const r = await tutorMcp.callTool("Google Drive", "search_files", { query: `parentId = '${TUTOR_DIR}' and title = '北科家教-題目.json' and trashed = false`, excludeContentSnippets: true, pageSize: 1 });
      const f = (r.payload?.files || r.payload?.items || [])[0]; if (!f) return; const mt = String(f.modifiedTime || "");
      let seen = ""; try { seen = localStorage.getItem("nq:tutorAt") || ""; } catch (e) {} if (!mt || mt <= seen) return;
      let q = null; for (const tool of ["read_file_content", "download_file_content"]) { try { q = tutorText(await tutorMcp.callTool("Google Drive", tool, { fileId: f.id })); } catch (e) {} if (q) break; }
      try { localStorage.setItem("nq:tutorAt", mt); } catch (e) {} if (!q || !(await dbInit())) return;
      /* 每次出題＝一本新的練習筆記本（放在該科目），用 App 既有的「專案題組」：nq-projects 加一個專案，出題模式會自動建立並打開它 */
      const at = new Date().toISOString(), d0 = new Date(); const stamp = `${d0.getMonth() + 1}/${d0.getDate()} ${String(d0.getHours()).padStart(2, "0")}:${String(d0.getMinutes()).padStart(2, "0")}`;
      const key = "tutor-" + Date.now(); const subj = String(q.subject || "家教練習").slice(0, 20); const title = (String(q.title || "家教練習").slice(0, 28) + " " + stamp).trim();
      if (window.__nqpTutorImgs) await window.__nqpTutorImgs(q); const qq = { title: q.title || "家教練習", id: key, start: 0, updatedAt: at, items: q.items };
      const pref = dbDoc("nq-projects"); const ps = await pref.get().catch(() => null); const cur = ps?.exists ? JSON.parse(JSON.stringify(ps.data())) : { projects: [] }; cur.projects = Array.isArray(cur.projects) ? cur.projects : [];
      cur.projects.push({ key, title, subject: subj, description: "語音家教出的練習", q: qq }); if (cur.projects.length > 40) cur.projects = cur.projects.slice(-40);
      await pref.set(cur); await dbDoc("nq-mode").set({ mode: "quiz", at }); await pullMode(); await pullQuestions(true); toast("家教出了新題目：" + title);
    } catch (e) { const c = e?.code; if (["not_granted", "capability_disabled", "server_not_connected", "not_in_manifest", "blocked_by_policy", "needs_reauth"].includes(c)) tutorOff = Date.now() + 600000; else tutorOff = Date.now() + 30000; }
    finally { tutorBusy = false; } }
  window.__ntIngest = async (q) => { if (!q || !Array.isArray(q.items) || !q.items.length) throw new Error("沒有題目"); if (!(await dbInit())) throw new Error("筆記資料庫還沒準備好");
      const at = new Date().toISOString(), d0 = new Date(); const stamp = `${d0.getMonth() + 1}/${d0.getDate()}`;
      const key = "tutor-" + Date.now(); const subj = String(q.subject || "AI 出題").slice(0, 20); const title = (String(q.title || "家教練習").slice(0, 28) + " " + stamp).trim();
      if (window.__nqpTutorImgs) await window.__nqpTutorImgs(q); const qq = { title: q.title || "家教練習", id: key, start: 0, updatedAt: at, items: q.items };
      const pref = dbDoc("nq-projects"); const ps = await pref.get().catch(() => null); const cur = ps?.exists ? JSON.parse(JSON.stringify(ps.data())) : { projects: [] }; cur.projects = Array.isArray(cur.projects) ? cur.projects : [];
      cur.projects.push({ key, title, subject: subj, description: String(q.description || "語音家教出的練習").slice(0, 40), q: qq }); if (cur.projects.length > 40) cur.projects = cur.projects.slice(-40);
      await pref.set(cur); await dbDoc("nq-mode").set({ mode: "quiz", at }); await pullMode(); await pullQuestions(true); toast("新檔案：" + title + "（" + q.items.length + " 題）"); return { title, n: q.items.length }; };
  setTimeout(tutorPull, 4000); setInterval(tutorPull, 12000); document.addEventListener("visibilitychange", () => { if (!document.hidden) { tutorOff = 0; tutorPull(); } });
  /* 搬家：舊的「手寫筆記出題」資料打包成一個檔，Claude 放進這裡並寫 migrate-import，打開 App 時併入出題模式的筆記庫 */
  let migBusy = false;
  async function migrateIn() { if (migBusy || !(await dbInit())) return; migBusy = true;
    try { const ref = dbDoc("migrate-import"); const sn = await ref.get(); const job = sn.exists ? sn.data() : null; if (!job?.asset || job.done) return;
      const res = await fetch("/_blob/" + encodeURIComponent(job.asset)); if (!res.ok) throw new Error("搬家檔案讀不到：" + res.status);
      const pack = await res.json(); const docs = pack?.docs || {}; const keys = Object.keys(docs); if (!keys.length) throw new Error("搬家檔案是空的");
      for (let w = 0; w < 80 && !window.__hnqLibApi?.key?.(); w++) await new Promise((r) => setTimeout(r, 250));
      toast("正在搬入出題筆記…"); let n = 0;
      const order = (k) => k.includes("/chunks/") ? 0 : k.startsWith("nb-") ? 1 : k.startsWith("thumb-") ? 2 : 3;
      for (const k of keys.sort((a, b) => order(a) - order(b))) { if (k === "library") continue;
        if (!/^(nb-[\w-]+(\/chunks\/[\w~.-]+)?|thumb-[\w-]+|nq-questions)$/.test(k)) continue;
        if (k === "nq-questions") { const cur = await dbDoc(k).get().catch(() => null); const a = cur?.exists ? String(cur.data()?.updatedAt || "") : ""; const b = String(docs[k]?.updatedAt || ""); if (a && b && a >= b) continue; }
        else { const cur = await dbDoc(k).get().catch(() => null); if (cur?.exists) continue; }
        await dbDoc(k).set(docs[k]); n++; }
      const lib = docs.library; const api = window.__hnqLibApi;
      if (lib && api) { const inc = api.parse(lib);
        const merge = (cur) => { const ids = new Set(cur.notebooks.map((x) => x.id)), sids = new Set(cur.subjects.map((x) => x.id));
          const tr = new Set(Array.isArray(job.trash) ? job.trash : []), now = new Date(); /* trash：要移到垃圾桶的舊筆記本（30 天內可還原） */
          return { ...cur, subjects: [...cur.subjects, ...inc.subjects.filter((x) => !sids.has(x.id))], notebooks: [...inc.notebooks.filter((x) => !ids.has(x.id)), ...cur.notebooks.map((x) => tr.has(x.id) && !x.trashedAt ? { ...x, trashedAt: now } : x)], lastOpenId: inc.lastOpenId || cur.lastOpenId }; };
        if (api.key() === "library-quiz") { api.update(merge); const id = inc.lastOpenId || inc.notebooks.find((x) => !x.trashedAt)?.id; if (id) setTimeout(() => api.open(id), 600); }
        else { const cs = await dbDoc("library-quiz").get().catch(() => null); const cur = api.parse(cs?.exists ? cs.data() : null); await dbDoc("library-quiz").set(api.ser(merge(cur))); } }
      await ref.set({ ...job, done: true, doneAt: new Date().toISOString(), wrote: n });
      toast("出題筆記已搬進來：" + (lib?.notebooks?.length || 0) + " 本"); pullQuestions(true);
    } catch (e) { console.warn("搬家失敗", e); toast("出題筆記搬家失敗，請跟 Claude 說"); } finally { migBusy = false; } }
  /* ══ 章節習題本＋解答卡（12/11）══
     資料庫：nq-books = {subject, folder, books:[{key, title, pdf:<asset id>, ans:<asset id>}]}（Claude 寫）
             nq-books-done = {map:{key: 筆記本 id}}（App 匯入後寫）
     打開 App（筆記模式）時把還沒匯入的 PDF 用 App 自己的「匯入講義」流程變成筆記本；
     筆記本有對應的解答時，右側出現「解答卡」。 */
  let akBkbusy = false, akBK = null, akBKD = null; const akLog = (m) => { try { dbDoc("nq-books-log").set({ at: new Date().toISOString(), msg: String(m).slice(0, 500), ua: navigator.userAgent.slice(0, 120) }).catch(() => {}); } catch (e) {} };
  const akPut = async (ref, v) => { try { await ref.set(JSON.parse(JSON.stringify(v))); return true; } catch (e) { console.warn("nq-books-done 寫入失敗", e); akLog("set done: " + (e?.code || "") + " " + (e?.message || e)); return false; } }; const akAnscache = {};
  const akBklocal = () => { try { return JSON.parse(localStorage.getItem("nq:books") || "null"); } catch (e) { return null; } };
  const akBksave = () => { try { localStorage.setItem("nq:books", JSON.stringify({ books: akBK, done: akBKD })); } catch (e) {} };
  { const c = akBklocal(); if (c) { akBK = c.books; akBKD = c.done; } }
  async function akBookin() { if (akBkbusy || !(await dbInit())) return; akBkbusy = true;
    try { const sn = await dbDoc("nq-books").get(); akBK = sn.exists ? JSON.parse(JSON.stringify(sn.data())) : null;
      const dref = dbDoc("nq-books-done"); const ds = await dref.get().catch(() => null); akBKD = ds?.exists ? JSON.parse(JSON.stringify(ds.data())) : { map: {} }; akBKD.map = { ...(akBKD.map || {}) }; akBksave(); akAnstabsync();
      if (!akBK?.books?.length || MODE !== "note") return;
      const retire = (akBK.retire || []).filter((k) => akBKD.map[k]); const doneIds = new Set(akBKD.retiredIds || []);
      const retireIds = (akBK.retireIds || []).filter((x) => !doneIds.has(x)); const dropF = (akBK.dropFolders || []).filter((f) => !(akBKD.droppedFolders || []).includes(f));
      const todo = akBK.books.filter((b) => b?.key && b.pdf && !akBKD.map[b.key]); if (!todo.length && !retire.length && !retireIds.length && !dropF.length) return;
      for (let w = 0; w < 120 && !(window.__hnqLibApi?.key?.() === "library" && window.__hnqImportFiles && window.__hnqLib?.()?.get?.().ready); w++) await new Promise((r) => setTimeout(r, 250));
      const api = window.__hnqLibApi, L = window.__hnqLib?.(); if (!api || !L || api.key() !== "library" || !window.__hnqImportFiles) return;
      /* 換了分法（例如整章 → 每小節一本）：舊的那幾本移到垃圾桶（30 天內可還原） */
      if (retire.length) { const ids = new Set(retire.map((k) => akBKD.map[k])); const now = new Date(); api.update((ix) => ({ ...ix, notebooks: ix.notebooks.map((x) => ids.has(x.id) && !x.trashedAt ? { ...x, trashedAt: now } : x) }));
        akBKD.retired = { ...(akBKD.retired || {}) }; retire.forEach((k) => { akBKD.retired[k] = akBKD.map[k]; delete akBKD.map[k]; }); akBKD.at = now.toISOString(); akBksave(); await akPut(dref, akBKD); akAnstabsync(); }
      if (retireIds.length) { const ids = new Set(retireIds); const now = new Date(); api.update((ix) => ({ ...ix, notebooks: ix.notebooks.map((x) => ids.has(x.id) && !x.trashedAt ? { ...x, trashedAt: now } : x) }));
        akBKD.retiredIds = [...doneIds, ...retireIds]; akBksave(); await akPut(dref, akBKD); }
      if (dropF.length) { const drop = new Set(dropF); api.update((ix) => ({ ...ix, subjects: ix.subjects.map((s) => ({ ...s, folders: s.folders.filter((f) => !drop.has(f) || ix.notebooks.some((x) => !x.trashedAt && x.subjectId === s.id && x.folder === f)) })) }));
        akBKD.droppedFolders = [...(akBKD.droppedFolders || []), ...dropF]; akBksave(); await akPut(dref, akBKD); }
      if (!todo.length) return;
      toast("正在匯入習題本：" + todo.length + " 本…");
      const sname = akBK.subject || "微積分"; let subj = L.get().index.subjects.find((s) => s.name === sname);
      if (!subj) { subj = { id: "sub-" + Date.now().toString(36), name: sname, color: "#0a84ff", paper: null, penId: null, folders: [] }; const s0 = subj; api.update((ix) => ({ ...ix, subjects: [...ix.subjects, s0] })); }
      const sid = subj.id; const fols = [...new Set(todo.map((b) => b.folder || akBK.folder).filter(Boolean))];
      if (fols.length) api.update((ix) => ({ ...ix, subjects: ix.subjects.map((s) => s.id === sid ? { ...s, folders: [...s.folders, ...fols.filter((f) => !s.folders.includes(f))] } : s) }));
      let n = 0;
      for (const b of todo) { const dup = L.get().index.notebooks.find((x) => !x.trashedAt && x.subjectId === sid && x.title === (b.title || b.key));
        if (dup) { akBKD.map[b.key] = dup.id; akBksave(); await akPut(dref, akBKD); continue; }
        const res = await fetch("/_blob/" + encodeURIComponent(b.pdf)); if (!res.ok) throw new Error("習題 PDF 讀不到：" + res.status);
        const file = new File([await res.blob()], (b.title || b.key) + ".pdf", { type: "application/pdf" }); const before = L.get().currentId;
        await window.__hnqImportFiles([file], { kind: "new", subjectId: sid }); const id = L.get().currentId; if (!id || id === before) throw new Error("匯入沒有建立筆記本");
        const fol = b.folder || akBK.folder || null; api.update((ix) => ({ ...ix, notebooks: ix.notebooks.map((x) => x.id === id ? { ...x, folder: fol } : x) }));
        akBKD.map[b.key] = id; akBKD.at = new Date().toISOString(); akBksave(); await akPut(dref, akBKD); n++; akAnstabsync(); }
      const first = akBKD.map[akBK.books[0].key]; if (first) setTimeout(() => api.open(first), 400);
      toast("已匯入習題本 " + n + " 本，右側「解答」可看解答卡");
    } catch (e) { console.warn("習題本匯入失敗", e); akLog("import: " + (e?.message || e)); toast("習題本匯入失敗，請跟 Claude 說"); } finally { akBkbusy = false; } }
  const akCurbook = () => { const id = window.__hnqLib?.()?.get?.().currentId; if (!id || !akBK?.books || !akBKD?.map) return null; const key = Object.keys(akBKD.map).find((k) => akBKD.map[k] === id); return key ? akBK.books.find((b) => b.key === key) || null : null; };
  const akTab = document.createElement("button"); akTab.id = "nqAnsTab"; akTab.type = "button"; akTab.textContent = "解答卡"; akTab.setAttribute("aria-label", "打開解答卡"); document.body.appendChild(akTab);
  const akP = document.createElement("div"); akP.id = "nqAkP"; akP.setAttribute("role", "dialog"); akP.setAttribute("aria-label", "解答卡");
  akP.innerHTML = `<div class="ah"><b>解答卡</b><button type="button" class="tg" data-k="only" aria-pressed="false">只看答案</button><button type="button" data-k="x" aria-label="關閉">✕</button></div><div class="ar"><input type="search" inputmode="text" placeholder="輸入題號跳過去，例如 3-6 24" enterkeyhint="go"></div><div class="chips"></div><div class="ab"></div>`;
  document.body.appendChild(akP);
  /* 解答卡可以移動：拖標題列；右下角拖曳改大小；點兩下標題回到預設位置。位置記在 nq:ansPos */
  { const rz = document.createElement("div"); rz.className = "rz"; rz.setAttribute("aria-label", "調整大小"); akP.appendChild(rz);
    const PK = "nq:ansPos"; const vw = () => innerWidth, vh = () => innerHeight;
    const clampPos = (r) => { const w = Math.min(Math.max(260, r.w), vw() - 8), h = Math.min(Math.max(220, r.h), vh() - 8); return { x: Math.min(Math.max(4, r.x), vw() - w - 4), y: Math.min(Math.max(4, r.y), vh() - h - 4), w, h }; };
    const put = (r) => { Object.assign(akP.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px", right: "auto", bottom: "auto" }); };
    let pos = null; try { pos = JSON.parse(localStorage.getItem(PK) || "null"); } catch (e) {} if (pos) put(clampPos(pos));
    const save = () => { try { localStorage.setItem(PK, JSON.stringify(pos)); } catch (e) {} };
    const cur = () => { const b = akP.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
    const drag = (el, mode) => el.addEventListener("pointerdown", (e) => { if (mode === "move" && e.target.closest("button,input")) return; if (e.button > 0) return; e.preventDefault(); e.stopPropagation();
      const st = cur(), x0 = e.clientX, y0 = e.clientY; akP.classList.add("drag"); try { el.setPointerCapture(e.pointerId); } catch (er) {}
      const mv = (ev) => { const dx = ev.clientX - x0, dy = ev.clientY - y0; pos = clampPos(mode === "move" ? { ...st, x: st.x + dx, y: st.y + dy } : { ...st, w: st.w + dx, h: st.h + dy }); put(pos); };
      const up = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); akP.classList.remove("drag"); if (pos) save(); };
      el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); });
    drag(akP.querySelector(".ah"), "move"); drag(rz, "size");
    akP.querySelector(".ah").addEventListener("dblclick", (e) => { if (e.target.closest("button")) return; pos = null; try { localStorage.removeItem(PK); } catch (er) {} ["left", "top", "width", "height", "right", "bottom"].forEach((k) => akP.style.removeProperty(k)); });
    addEventListener("resize", () => { if (pos) { pos = clampPos(pos); put(pos); } }); } ["pointerdown", "pointerup", "pointermove", "touchstart", "touchmove", "wheel", "keydown"].forEach((t) => akP.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
  ["pointerdown", "touchstart"].forEach((t) => akTab.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
  const akAb = akP.querySelector(".ab"), akCh = akP.querySelector(".chips"), akIn = akP.querySelector("input"), akTg = akP.querySelector(".tg"); let akShown = "";
  try { if (localStorage.getItem("nq:ansOnly") === "1") { document.documentElement.classList.add("nqAnsOnly"); akTg.setAttribute("aria-pressed", "true"); } } catch (e) {}
  function akAnstabsync() { const b = MODE === "note" ? akCurbook() : null; akTab.classList.toggle("on", !!(b && b.ans)); if (!b && document.documentElement.classList.contains("nqAnsOpen")) akCloseans(); else if (b && akShown && akShown !== b.key && document.documentElement.classList.contains("nqAnsOpen")) akOpenans(); }
  const akMathhtml = (t) => { const out = document.createDocumentFragment(); String(t).split(/(\$[^$]+\$)/).forEach((seg, k) => { if (k % 2) { const sp = document.createElement("span"); sp.className = "m"; sp.dataset.tex = seg.slice(1, -1); sp.textContent = seg.slice(1, -1); out.appendChild(sp); } else if (seg) out.appendChild(document.createTextNode(seg)); }); return out; };
  const akTypeset = (el) => { if (el.dataset.done) return; el.dataset.done = "1"; nqMath().then((mj) => { if (!mj) return; el.querySelectorAll(".m[data-tex]").forEach((sp) => { const sv = texSVG(sp.dataset.tex, false); if (sv) { sp.textContent = ""; sp.appendChild(sv); } }); el.querySelectorAll(".an,.st>div").forEach((d) => { if (d.scrollWidth > d.clientWidth + 2) d.classList.add("scr"); }); }); };
  const akIo = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { akTypeset(e.target); akIo.unobserve(e.target); } }), { root: akAb, rootMargin: "400px 0px" });
  const akShort = (nm) => (nm.match(/^(\d-\d|Chapter \d Review)/) || [nm])[0].replace(/Chapter (\d) Review/, "Ch$1 Review") + (/True|是非/.test(nm) ? " 是非" : /Calculation/.test(nm) ? " 計算" : "");
  async function akLoadans(b) { if (akAnscache[b.ans]) return akAnscache[b.ans]; let d = null; try { d = JSON.parse(localStorage.getItem("nq:ans:" + b.ans) || "null"); } catch (e) {}
    if (!d) { const r = await fetch("/_blob/" + encodeURIComponent(b.ans)); if (!r.ok) throw new Error("解答讀不到：" + r.status); d = await r.json(); try { localStorage.setItem("nq:ans:" + b.ans, JSON.stringify(d)); } catch (e) {} }
    return (akAnscache[b.ans] = d); }
  async function akOpenans() { const b = akCurbook(); if (!b?.ans) return; document.documentElement.classList.add("nqAnsOpen");
    if (akShown === b.key) return; akShown = b.key; akAb.innerHTML = `<div class="empty">載入解答中…</div>`; akCh.innerHTML = "";
    let d; try { d = await akLoadans(b); } catch (e) { akAb.innerHTML = `<div class="empty">解答讀不到，請檢查網路後再開一次</div>`; akShown = ""; return; }
    akP.querySelector(".ah b").textContent = "解答卡・" + (d.title || b.title || "");
    const frag = document.createDocumentFragment();
    d.sections.forEach((s, si) => { const h = document.createElement("div"); h.className = "sec"; h.id = "nqAs" + si; h.textContent = s.name; frag.appendChild(h);
      const c = document.createElement("button"); c.type = "button"; c.textContent = akShort(s.name); c.onclick = () => { akAb.scrollTo({ top: h.offsetTop, behavior: "smooth" }); setTimeout(() => akAb.scrollTo({ top: h.offsetTop }), 500); }; akCh.appendChild(c);
      s.items.forEach((it) => { const el = document.createElement("div"); el.className = "it"; el.dataset.sec = si; el.dataset.n = it.n; el.dataset.secName = s.name;
        const n = document.createElement("div"); n.className = "n"; n.textContent = it.n; el.appendChild(n);
        const st = document.createElement("div"); st.className = "st"; (it.s || []).forEach((x) => { const dv = document.createElement("div"); dv.appendChild(akMathhtml(x)); st.appendChild(dv); }); el.appendChild(st);
        if (typeof it.fig === "string" && /^<svg[\s>]/.test(it.fig)) { try { const fd = new DOMParser().parseFromString(it.fig, "image/svg+xml").documentElement; if (fd && fd.nodeName === "svg") { fd.querySelectorAll("script,foreignObject").forEach((n) => n.remove()); const fg = document.createElement("div"); fg.className = "fg"; fg.appendChild(document.importNode(fd, true)); el.appendChild(fg); } } catch (e) {} }
        const an = document.createElement("div"); an.className = "an"; an.appendChild(akMathhtml(it.a)); el.appendChild(an); frag.appendChild(el); akIo.observe(el); }); });
    akAb.innerHTML = ""; akAb.appendChild(frag);
    const sk = "nq:ansTop:" + b.key; let top = 0; try { top = +localStorage.getItem(sk) || 0; } catch (e) {} akAb.scrollTop = top; akMarkchip(); }
  const akCloseans = () => document.documentElement.classList.remove("nqAnsOpen");
  const akMarkchip = () => { const secs = [...akAb.querySelectorAll(".sec")]; let k = 0; for (let j = 0; j < secs.length; j++) if (secs[j].offsetTop - 8 <= akAb.scrollTop) k = j; [...akCh.children].forEach((c, j) => c.classList.toggle("cur", j === k)); const cur = akCh.children[k]; if (cur && (cur.offsetLeft < akCh.scrollLeft || cur.offsetLeft + cur.offsetWidth > akCh.scrollLeft + akCh.clientWidth)) akCh.scrollTo({ left: cur.offsetLeft - 16, behavior: "smooth" }); };
  let akSct = 0; akAb.addEventListener("scroll", () => { if (akSct) return; akSct = requestAnimationFrame(() => { akSct = 0; akMarkchip(); try { if (akShown) localStorage.setItem("nq:ansTop:" + akShown, String(Math.round(akAb.scrollTop))); } catch (e) {} }); }, { passive: true });
  akTab.addEventListener("click", (e) => { e.stopPropagation(); akOpenans(); });
  akP.addEventListener("click", (e) => { const bt = e.target.closest("button"); if (!bt) return; if (bt.dataset.k === "x") akCloseans(); else if (bt.dataset.k === "only") { const on = !document.documentElement.classList.contains("nqAnsOnly"); document.documentElement.classList.toggle("nqAnsOnly", on); bt.setAttribute("aria-pressed", String(on)); try { localStorage.setItem("nq:ansOnly", on ? "1" : "0"); } catch (e) {} } });
  /* 題號跳轉：「24」跳到目前區段之後第一個 24；「3-6 24」「4-4 13」先找區段；「review 5」找 Review */
  akIn.addEventListener("keydown", (e) => { if (e.key !== "Enter") return; e.preventDefault(); const v = akIn.value.trim().toLowerCase(); if (!v) return; const m = v.match(/^(.*?)[\s#]*([0-9]+(\([0-9]+\))?)$/); if (!m) return;
    const secQ = m[1].replace(/[#\s]+$/, ""), num = m[2]; const all = [...akAb.querySelectorAll(".it")];
    let cand = all.filter((x) => x.dataset.n.toLowerCase() === num || x.dataset.n.toLowerCase().startsWith(num + "("));
    if (secQ) { const q = secQ.replace(/^ch/, "chapter ").replace(/rev(iew)?/, "review"); cand = cand.filter((x) => x.dataset.secName.toLowerCase().includes(q) || x.dataset.secName.toLowerCase().startsWith(secQ)); }
    else { const curSec = [...akCh.children].findIndex((c) => c.classList.contains("cur")); const after = cand.filter((x) => +x.dataset.sec >= curSec); if (after.length) cand = after; }
    const t = cand[0]; if (!t) { toast("找不到第 " + num + " 題"); return; } const go = (sm) => akAb.scrollTo({ top: t.offsetTop - 40, behavior: sm ? "smooth" : "auto" }); const ix = all.indexOf(t); all.slice(Math.max(0, ix - 8), ix + 6).forEach(akTypeset); go(true); [350, 750, 1300].forEach((ms) => setTimeout(() => go(false), ms)); t.classList.add("hit"); setTimeout(() => t.classList.remove("hit"), 1400); akIn.blur(); });
  (function akHook() { const L = window.__hnqLib?.(); if (!L?.subscribe) return setTimeout(akHook, 400); let last = ""; L.subscribe(() => { const id = L.get().currentId || ""; if (id !== last) { last = id; akAnstabsync(); } }); akAnstabsync(); })();
  const akSetmode = window.__nqSetMode; window.__nqSetMode = (...a) => { const r = akSetmode(...a); setTimeout(() => { akAnstabsync(); if (MODE === "note") akBookin(); }, 400); return r; };
  window.__nqBooks = () => ({ akBK, akBKD, cur: akCurbook() });
  (async () => { await new Promise((r) => setTimeout(r, 1500)); akBookin(); })();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) akBookin(); });
  { const segDraw = (seg) => { for (const b of seg.children) b.setAttribute("aria-pressed", String(b.dataset.m === MODE)); };
    const addSeg = () => { const h = document.querySelector("._titleRow_1m6kt_21>h1"); if (!h) return; let seg = h.querySelector(".nqLibSeg");
      if (!seg) { seg = document.createElement("span"); seg.className = "nqLibSeg"; seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "選擇筆記庫");
        for (const [m, t] of [["note", "筆記"], ["quiz", "出題"]]) { const b = document.createElement("button"); b.type = "button"; b.dataset.m = m; b.textContent = t; seg.appendChild(b); }
        seg.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b || b.dataset.m === MODE) return; e.stopPropagation(); setMode(b.dataset.m, true); segDraw(seg);
          Promise.resolve(window.__hnqSwitchLib?.()).then(() => setTimeout(() => { const st = window.__hnqLib?.(); st?.set?.((x) => ({ ...x, open: true })); }, 60)); });
        h.appendChild(seg); }
      segDraw(seg); };
    let sT = 0; new MutationObserver(() => { if (sT) return; sT = requestAnimationFrame(() => { sT = 0; addSeg(); }); }).observe(document.body, { childList: true, subtree: true }); }
  /* ══════ 外觀風格與排版（12/9；12/10 加到 21 種風格、自訂顏色、日夜自動、每天換一款、陰影、開關動畫）══════ */
  { const LK = "nq:look";
    const STY = [
      { id: "system", g: "base", n: "跟隨系統", sc: null, d: "#e8e8ed", s: "#ffffff", i: "#1d1d1f", l: "#d4d4da", pg: "#ffffff", dd: "#111113", ds: "#232326", di: "#f5f5f7", dl: "#3a3a3e", dpg: "#2c2c30" },
      { id: "light", g: "base", n: "明亮", sc: "light", d: "#e8e8ed", s: "#ffffff", i: "#1d1d1f", l: "#d4d4da", pg: "#ffffff" },
      { id: "dark", g: "base", n: "深色", sc: "dark", d: "#111113", s: "#232326", i: "#f5f5f7", l: "#3a3a3e", pg: "#2c2c30" },
      { id: "paper", g: "light", n: "紙本", sc: "light", d: "#e7dfcf", s: "#fbf7ee", i: "#2b261f", sub: "#7b705f", l: "#ddd2bd", pg: "#fffdf7", line: "rgba(90,60,20,.13)", fill: "rgba(110,80,30,.07)", font: "serif" },
      { id: "sepia", g: "light", n: "復古報紙", sc: "light", d: "#d6c9ad", s: "#f2e9d6", i: "#3a2e1d", sub: "#7d6a4d", l: "#cdbd99", pg: "#f8f1e1", line: "rgba(80,55,20,.18)", fill: "rgba(90,60,20,.08)", font: "serif", acc: "#9a5b2a" },
      { id: "mint", g: "light", n: "薄荷", sc: "light", d: "#d6e9e2", s: "#f5fbf8", i: "#1d2a26", sub: "#587069", l: "#c3dcd3", pg: "#ffffff", line: "rgba(20,80,60,.13)", fill: "rgba(20,90,70,.07)", acc: "#16a085" },
      { id: "matcha", g: "light", n: "抹茶", sc: "light", d: "#dfe6cf", s: "#f8faf1", i: "#263020", sub: "#5f6b52", l: "#cfd9b9", pg: "#fffff9", line: "rgba(60,80,20,.14)", fill: "rgba(70,90,30,.07)", acc: "#5b8c2a" },
      { id: "ocean", g: "light", n: "海洋", sc: "light", d: "#d4e6f1", s: "#f4f9fd", i: "#10283a", sub: "#4d6a80", l: "#bcd6e8", pg: "#ffffff", line: "rgba(10,60,100,.13)", fill: "rgba(10,70,120,.07)", acc: "#1479b8" },
      { id: "sakura", g: "light", n: "櫻花", sc: "light", d: "#f1dfe4", s: "#fff8fa", i: "#2f2226", sub: "#8a6670", l: "#ebcdd6", pg: "#ffffff", line: "rgba(120,40,70,.12)", fill: "rgba(140,50,80,.06)", acc: "#d94f7f" },
      { id: "lavender", g: "light", n: "薰衣草", sc: "light", d: "#e6e1f3", s: "#faf8ff", i: "#2a2438", sub: "#6c6385", l: "#d6cfee", pg: "#ffffff", line: "rgba(70,50,130,.12)", fill: "rgba(80,60,150,.06)", acc: "#7a5cd6" },
      { id: "nordic", g: "light", n: "北歐", sc: "light", d: "#e4e2dd", s: "#f7f6f3", i: "#2b2a28", sub: "#75726c", l: "#d6d3cc", pg: "#fdfcfa", line: "rgba(40,35,30,.12)", fill: "rgba(40,35,30,.06)", font: "sans", acc: "#3f6c8a" },
      { id: "contrast", g: "light", n: "高對比", sc: "light", d: "#ffffff", s: "#ffffff", i: "#000000", sub: "#262626", l: "#000000", pg: "#ffffff", line: "rgba(0,0,0,.55)", fill: "rgba(0,0,0,.08)" },
      { id: "midnight", g: "dark", n: "深夜藍", sc: "dark", d: "#0a0f1f", s: "#161d35", i: "#e8ecff", sub: "#9aa6c9", l: "#2a3560", pg: "#1d2440", line: "rgba(150,170,255,.16)", fill: "rgba(150,170,255,.08)" },
      { id: "chalk", g: "dark", n: "黑板", sc: "dark", d: "#1b2a22", s: "#26392f", i: "#eef4ec", sub: "#a7bba8", l: "#3b5547", pg: "#2c4136", line: "rgba(220,255,220,.15)", fill: "rgba(220,255,220,.07)" },
      { id: "forest", g: "dark", n: "森林", sc: "dark", d: "#0f1a14", s: "#18261e", i: "#e6f0e8", sub: "#93ab9b", l: "#2c4535", pg: "#1c2c23", line: "rgba(150,230,180,.14)", fill: "rgba(150,230,180,.07)", acc: "#4cc38a" },
      { id: "blueprint", g: "dark", n: "藍圖", sc: "dark", d: "#0d2f55", s: "#133c6c", i: "#e6f1ff", sub: "#9cc0e8", l: "#2c5a8f", pg: "#164476", line: "rgba(160,210,255,.22)", fill: "rgba(160,210,255,.09)" },
      { id: "aurora", g: "dark", n: "極光", sc: "dark", d: "#071a22", s: "#0f2a33", i: "#e4fbff", sub: "#8fbac4", l: "#1f4a55", pg: "#12313b", line: "rgba(120,240,220,.16)", fill: "rgba(120,240,220,.07)", acc: "#2fd6b5" },
      { id: "coffee", g: "dark", n: "咖啡", sc: "dark", d: "#1d1612", s: "#2b211b", i: "#f6ebe3", sub: "#c2a594", l: "#4a382d", pg: "#33271f", line: "rgba(255,220,190,.14)", fill: "rgba(255,220,190,.07)", font: "serif", acc: "#d08a4f" },
      { id: "sunset", g: "dark", n: "晚霞", sc: "dark", d: "#24131a", s: "#331c25", i: "#ffe9ef", sub: "#d0a3b0", l: "#5a3341", pg: "#3a2029", line: "rgba(255,180,200,.15)", fill: "rgba(255,180,200,.07)", acc: "#ff7a59" },
      { id: "neon", g: "dark", n: "霓虹", sc: "dark", d: "#0c0a18", s: "#171330", i: "#f2ecff", sub: "#a49bc8", l: "#33295e", pg: "#1b1636", line: "rgba(255,90,230,.2)", fill: "rgba(200,120,255,.09)", acc: "#ff3fd2" },
      { id: "oled", g: "dark", n: "純黑", sc: "dark", d: "#000000", s: "#0d0d0f", i: "#f5f5f7", sub: "#a1a1a6", l: "#2a2a2e", pg: "#161618", line: "rgba(255,255,255,.13)", fill: "rgba(255,255,255,.07)" } ];
    const GROUPS = [["base", "基本"], ["light", "淺色"], ["dark", "深色"]];
    const ACC = [ ["auto", "跟著風格", "conic-gradient(#0a84ff,#16a085,#d94f7f,#7a5cd6,#0a84ff)", null], ["blue", "藍", "#0a84ff", "#0a84ff"], ["violet", "紫", "#8e5cf7", "#8e5cf7"], ["green", "綠", "#2fa84f", "#2fa84f"], ["teal", "青", "#0fa3a3", "#0fa3a3"],
      ["pink", "粉", "#e8508a", "#e8508a"], ["red", "紅", "#e5372b", "#e5372b"], ["amber", "琥珀", "#d9921a", "#d9921a"], ["graphite", "石墨", "#55555e", "#55555e"] ];
    const LAY = [ ["standard", "標準", "平衡的大小，適合大部分時候", '<rect x="30" y="4" width="100" height="10" rx="5"/><rect x="40" y="18" width="80" height="24" rx="3" opacity=".35"/><circle cx="148" cy="36" r="5"/>'],
      ["focus", "專注", "工具列淡出，只留紙和筆，碰到才浮現", '<rect x="40" y="4" width="80" height="8" rx="4" opacity=".25"/><rect x="26" y="15" width="108" height="27" rx="3" opacity=".35"/><circle cx="150" cy="38" r="4" opacity=".3"/>'] ];
    const DEF = { style: "system", acc: "auto", lay: "standard", hand: "right", corner: "round", font: "style", shadow: "soft", tex: "on", motion: "off", icon: "on", auto: "off", day: "paper", night: "midnight", dayFrom: 7, dayTo: 18, custom: { d: "#e6e1d6", s: "#fbfaf6", a: "#e8590c", dark: "light" }, at: "" };
    const load = () => { try { const o = JSON.parse(localStorage.getItem(LK) || "{}"); if (o.acc === "auto" || !o.acc) o.acc = "auto"; if (o.auto === "daily") o.auto = "off"; if (o.lay === "compact" || o.lay === "roomy") o.lay = "standard"; return { ...DEF, ...o, custom: { ...DEF.custom, ...(o.custom || {}) } }; } catch (e) { return { ...DEF, custom: { ...DEF.custom } }; } };
    let LOOK = load(); const de = document.documentElement; /* run21 */ const KEEP = (id) => ["system", "light", "dark", "paper", "midnight", "chalk"].includes(id) || id === LOOK.style || id === LOOK.day || id === LOOK.night;
    const baseNote = MCOL.note.slice();
    const sysDark = matchMedia("(prefers-color-scheme: dark)");
    /* 顏色小工具：用一個主色算出淺色、深色字的版本 */
    const rgb = (h) => { h = String(h || "").replace("#", ""); if (h.length === 3) h = h.replace(/./g, (c) => c + c); const n = parseInt(h, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const hex = (a) => "#" + a.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
    const mix = (a, b, t) => hex(rgb(a).map((v, k) => v + (rgb(b)[k] - v) * t));
    const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const accArr = (h) => [h, rgb(h).join(","), mix(h, "#ffffff", 0.45), mix(h, "#000000", 0.28), mix(h, "#ffffff", 0.32)];
    function customSty() { const c = LOOK.custom; const dark = c.dark === "dark"; const i = lum(c.s) > 0.35 ? "#1d1d1f" : "#f5f5f7"; const ir = rgb(i).join(",");
      return { id: "custom", g: "base", n: "自訂", sc: dark ? "dark" : "light", d: c.d, s: c.s, i, sub: mix(i, c.s, 0.42), l: mix(i, c.s, 0.8), pg: dark ? mix(c.s, "#000000", 0.15) : "#ffffff", line: `rgba(${ir},.14)`, fill: `rgba(${ir},.07)`, acc: c.a }; }
    const dayIdx = () => Math.floor((Date.now() + 8 * 3600e3) / 864e5);
    const POOL = STY.filter((x) => x.g !== "base" && x.id !== "contrast");
    function effId() { if (LOOK.auto === "daily") return POOL[dayIdx() % POOL.length].id;
      if (LOOK.auto === "daynight") { const h = new Date().getHours() + new Date().getMinutes() / 60; const a = +LOOK.dayFrom, b = +LOOK.dayTo; const day = a <= b ? h >= a && h < b : h >= a || h < b; return day ? LOOK.day : LOOK.night; }
      return LOOK.style; }
    const styById = (id) => id === "custom" ? customSty() : STY.find((x) => x.id === id) || STY[0];
    const curSty = () => styById(effId());
    let lastEff = "";
    function doApply() { const st = curSty(); const ds = de.dataset; lastEff = st.id;
      if (st.sc) ds.theme = st.sc; else delete ds.theme;
      ["--desk", "--ink", "--sub", "--tint", "--tint-strong", "--line", "--fill", "--fill-strong", "--nqSurf"].forEach((v) => de.style.removeProperty(v));
      const custom = !["system", "light", "dark"].includes(st.id);
      if (custom) { ds.nqstyle = st.id; ds.nqsurf = "1"; de.style.setProperty("--desk", st.d); de.style.setProperty("--ink", st.i); if (st.sub) de.style.setProperty("--sub", st.sub);
        de.style.setProperty("--nqSurf", st.s); de.style.setProperty("--tint", st.s + "c8"); de.style.setProperty("--tint-strong", st.s + "f2");
        if (st.line) de.style.setProperty("--line", st.line); if (st.fill) { de.style.setProperty("--fill", st.fill); de.style.setProperty("--fill-strong", st.fill.replace(/[\d.]+\)$/, (m) => (parseFloat(m) * 1.8).toFixed(2) + ")")); } }
      else { delete ds.nqstyle; delete ds.nqsurf; }
      const f = LOOK.font === "style" ? "" : LOOK.font; if (f && f !== "default") ds.nqfont = f; else delete ds.nqfont;
      if (LOOK.lay !== "standard") ds.nqlay = LOOK.lay; else delete ds.nqlay;
      if (LOOK.hand === "left") ds.nqhand = "left"; else delete ds.nqhand;
      if (LOOK.corner !== "round") ds.nqcorner = LOOK.corner; else delete ds.nqcorner;
      if (LOOK.shadow !== "soft") ds.nqshadow = LOOK.shadow; else delete ds.nqshadow;
      const a = ACC.find((x) => x[0] === LOOK.acc); const ah = a && a[3] ? a[3] : st.acc || null;
      MCOL.note = ah ? accArr(ah) : baseNote.slice(); applyTheme(MODE);
      const dark = st.sc ? st.sc === "dark" : sysDark.matches; const desk = custom ? st.d : window.__v5Desk();
      try { applyFx(st); } catch (e) { console.warn("紋路與動態", e); }
      const setD = () => { try { window.__hnqEditor?.()?.setDesk?.(window.__nqFxPat || desk); } catch (e) {} }; setD(); setTimeout(setD, 400);
      try { const m = document.querySelector('meta[name="theme-color"]') || Object.assign(document.head.appendChild(document.createElement("meta")), { name: "theme-color" }); m.content = desk; } catch (e) {}
      drawBtn(); try { if (parent !== window && parent.__v5Look) parent.__v5Look(); } catch (e) {} }
    /* 換風格時整個畫面淡入新顏色（有 View Transitions 就用，沒有就直接換） */
    function applyLook(anim) { if (!anim || RM || !document.startViewTransition || document.documentElement.classList.contains("nq-inking")) return doApply();
      try { const vt = document.startViewTransition(() => doApply()); vt.ready?.catch(() => {}); vt.finished?.catch(() => {}); } catch (e) { doApply(); } }
    sysDark.addEventListener?.("change", () => setTimeout(() => applyLook(true), 30));
    setInterval(() => { if (LOOK.auto !== "off" && effId() !== lastEff) { applyLook(true); paint(); } }, 60000);
    function saveLook(cloud = true) { LOOK.at = new Date().toISOString(); try { localStorage.setItem(LK, JSON.stringify(LOOK)); } catch (e) {} applyLook(true); if (cloud) dbInit().then((ok) => ok && dbDoc("nq-look").set(LOOK).catch(() => {})); }
    async function pullLook() { if (!(await dbInit())) return; try { const sn = await dbDoc("nq-look").get(); const d = sn.exists ? sn.data() : null; if (d && String(d.at || "") > String(LOOK.at || "")) { LOOK = { ...DEF, ...d, custom: { ...DEF.custom, ...(d.custom || {}) } }; try { localStorage.setItem(LK, JSON.stringify(LOOK)); } catch (e) {} applyLook(true); paint(); } } catch (e) {} }
    /* 面板 */
    const wrap = document.createElement("div"); wrap.id = "nqLook"; wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-label", "外觀與排版");
    const pv = (st, dark) => { const g = (k) => dark && st["d" + k] ? st["d" + k] : st[k]; return `<span class="pv" style="--d:${g("d")};--s:${g("s")};--i:${g("i")};--l:${g("l")};--pg:${g("pg")};--a:${st.acc || "var(--nqA)"}"><span class="b"></span><span class="p"></span><span class="c"></span></span>`; };
    const card = (st) => `<button type="button" class="st" data-st="${st.id}">${pv(st, st.id === "system" && sysDark.matches)}<span>${st.n}</span><em class="tg"></em></button>`;
    const hours = (sel) => Array.from({ length: 24 }, (_, h) => `<option value="${h}"${+sel === h ? " selected" : ""}>${String(h).padStart(2, "0")}:00</option>`).join("");
    const opts = (sel) => STY.filter((x) => x.id !== "system" && (KEEP(x.id) || x.id === sel)).map((x) => `<option value="${x.id}"${x.id === sel ? " selected" : ""}>${x.n}</option>`).join("") + `<option value="custom"${sel === "custom" ? " selected" : ""}>自訂</option>`;
    function build() {
      wrap.innerHTML = `<div class="sh"><div class="gr"><i></i></div><header><h2>外觀與排版</h2><button type="button" data-x aria-label="關閉"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M7 7l10 10M17 7 7 17"/></svg></button></header>
        <h3>自動換風格</h3><div class="seg" data-g="auto"><button type="button" data-v="off">固定一種</button><button type="button" data-v="daynight">日夜自動</button></div>
        <div class="auto dn"><div class="seg tgt" data-tgt><button type="button" data-t="day">設定白天</button><button type="button" data-t="night">設定晚上</button></div>
          <label>白天 <select data-k="dayFrom">${hours(LOOK.dayFrom)}</select> 到 <select data-k="dayTo">${hours(LOOK.dayTo)}</select>，其餘時間是晚上</label></div>
        <p class="auto dy"></p>
        ${GROUPS.map(([g, n]) => `<h3>${n}</h3><div class="sts">${STY.filter((x) => x.g === g && KEEP(x.id)).map(card).join("")}${g === "base" ? card(customSty()) : ""}</div>`).join("")}
        <details class="cu"${effId() === "custom" ? " open" : ""}><summary>自訂顏色</summary><div class="row">
          <label class="cl"><input type="color" data-c="d" value="${LOOK.custom.d}"><span>桌面</span></label>
          <label class="cl"><input type="color" data-c="s" value="${LOOK.custom.s}"><span>面板</span></label>
          <label class="cl"><input type="color" data-c="a" value="${LOOK.custom.a}"><span>強調色</span></label>
          <div class="seg" data-g="cdark"><button type="button" data-v="light">淺色介面</button><button type="button" data-v="dark">深色介面</button></div></div>
          <small>調整任何一個顏色就會切到「自訂」風格；文字顏色會依面板深淺自動選。</small></details>
        <h3>主題色（筆記模式；出題模式固定橘色）</h3><div class="row">${ACC.map((a) => `<button type="button" class="dot" data-acc="${a[0]}" style="--c:${a[2]}" aria-label="${a[1]}" title="${a[1]}"></button>`).join("")}</div>
        <h3>排版</h3><div class="lays">${LAY.map((l) => `<button type="button" class="ly" data-lay="${l[0]}"><svg viewBox="0 0 160 46" fill="currentColor">${l[3]}</svg><b>${l[1]}</b><small>${l[2]}</small></button>`).join("")}</div>
        <h3>慣用手</h3><div class="seg" data-g="hand"><button type="button" data-v="right">右手</button><button type="button" data-v="left">左手（AI 球移到左邊）</button></div>
        <h3>圓角</h3><div class="seg" data-g="corner"><button type="button" data-v="round">圓潤</button><button type="button" data-v="soft">柔和</button><button type="button" data-v="square">方正</button></div>
        <h3>陰影</h3><div class="seg" data-g="shadow"><button type="button" data-v="flat">平面</button><button type="button" data-v="soft">柔和</button><button type="button" data-v="deep">立體</button></div>
        <h3>紋路與動態</h3><div class="seg" data-g="tex"><button type="button" data-v="on">紋路 開</button><button type="button" data-v="off">紋路 關</button></div><div class="seg" data-g="icon" style="margin-top:8px"><button type="button" data-v="on">圖示動畫 開</button><button type="button" data-v="off">圖示動畫 關</button></div><small class="fxn">每種風格有自己的紋路、圖示動畫（筆畫、彈跳、發光、晃動）和換風格時的轉場。</small>
        <h3>字體</h3><div class="seg" data-g="font"><button type="button" data-v="style">跟著風格</button><button type="button" data-v="sans">黑體</button><button type="button" data-v="serif">明體</button><button type="button" data-v="default">原本字體</button></div>
        <div class="ft"><small>設定存在雲端，換裝置也一樣。紙張顏色在「紙張」裡另外調。</small><button type="button" data-reset>恢復預設</button></div></div>`; }
    let tgt = "day";
    function paint() { if (!wrap.firstChild) return; try { fxCards(); } catch (e) {} const eff = effId();
      wrap.querySelectorAll("[data-st]").forEach((b) => { const id = b.dataset.st; const on = LOOK.auto === "daynight" ? id === LOOK[tgt] : LOOK.auto === "daily" ? id === eff : id === LOOK.style; b.setAttribute("aria-pressed", String(on));
        b.querySelector(".tg").textContent = LOOK.auto === "daynight" ? (id === LOOK.day && id === LOOK.night ? "日夜" : id === LOOK.day ? "白天" : id === LOOK.night ? "晚上" : "") : LOOK.auto === "daily" && id === eff ? "今天" : ""; });
      const cs = wrap.querySelector('[data-st="custom"] .pv'); if (cs) { const c = customSty(); cs.style.cssText = `--d:${c.d};--s:${c.s};--i:${c.i};--l:${c.l};--pg:${c.pg};--a:${c.acc}`; }
      wrap.querySelectorAll("[data-acc]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.acc === LOOK.acc)));
      wrap.querySelectorAll("[data-lay]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lay === LOOK.lay)));
      wrap.querySelectorAll(".seg[data-g]").forEach((g) => g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === (g.dataset.g === "cdark" ? LOOK.custom.dark : LOOK[g.dataset.g])))));
      wrap.querySelectorAll("[data-t]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.t === tgt)));
      wrap.querySelector(".auto.dn").hidden = LOOK.auto !== "daynight"; const dy = wrap.querySelector(".auto.dy"); dy.hidden = LOOK.auto !== "daily";
      dy.textContent = `每天自動換一款風格，今天是「${styById(eff).n}」。點任何一款會改回固定那一款。`; }
    wrap.addEventListener("click", (e) => { if (e.target === wrap || e.target.closest("[data-x]")) return closeLook(); const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.t) { tgt = b.dataset.t; paint(); return; }
      if (b.dataset.st) { const id = b.dataset.st; if (LOOK.auto === "daynight") LOOK[tgt] = id; else { if (LOOK.auto === "daily") LOOK.auto = "off"; LOOK.style = id; } }
      else if (b.dataset.acc) LOOK.acc = b.dataset.acc; else if (b.dataset.lay) LOOK.lay = b.dataset.lay;
      else if (b.dataset.v && b.parentElement.dataset.g === "cdark") { LOOK.custom.dark = b.dataset.v; if (LOOK.auto === "off") LOOK.style = "custom"; }
      else if (b.dataset.v && b.parentElement.dataset.g) LOOK[b.parentElement.dataset.g] = b.dataset.v;
      else if (b.hasAttribute("data-reset")) { LOOK = { ...DEF, custom: { ...DEF.custom } }; build(); }
      else return;
      saveLook(); paint(); });
    wrap.addEventListener("change", (e) => { const t = e.target; if (t.dataset.k) { LOOK[t.dataset.k] = +t.value; saveLook(); paint(); } });
    let cT = 0; wrap.addEventListener("input", (e) => { const t = e.target; if (!t.dataset.c) return; LOOK.custom[t.dataset.c] = t.value; if (LOOK.auto === "off") LOOK.style = "custom"; else if (LOOK.auto === "daynight") LOOK[tgt] = "custom";
      paint(); clearTimeout(cT); cT = setTimeout(() => saveLook(), 120); });
    ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "wheel"].forEach((t) => wrap.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
    document.body.appendChild(wrap);
    /* 打開：從按下的按鈕位置長出來（沒有來源時從底部滑上來）；關閉：縮回原處 */
    let src = null, busy = null;
    const EZ = "cubic-bezier(.28,.4,.1,1)";
    function openLook(from) { if (!wrap.firstChild) build(); paint(); src = from instanceof Element ? from : null; busy?.cancel?.();
      wrap.classList.add("on"); const sh = wrap.querySelector(".sh"); sh.scrollTop = 0;
      if (RM) { sh.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); return; }
      wrap.animate([{ backgroundColor: "rgba(0,0,0,0)" }, { backgroundColor: "rgba(0,0,0,.28)" }], { duration: 320, easing: "ease-out" });
      const r2 = sh.getBoundingClientRect(); const r1 = src?.isConnected ? src.getBoundingClientRect() : null;
      const kf = r1 && r1.width ? [{ transformOrigin: "0 0", transform: `translate(${r1.left - r2.left}px,${r1.top - r2.top}px) scale(${r1.width / r2.width},${r1.height / r2.height})`, opacity: 0.6 }, { transformOrigin: "0 0", transform: "none", opacity: 1 }]
        : [{ transform: "translateY(60%)", opacity: 0 }, { transform: "none", opacity: 1 }];
      busy = sh.animate(kf, { duration: 560, easing: EZ });
      [...sh.children].forEach((c, i) => c.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: 140 + Math.min(i, 14) * 22, easing: "ease-out", fill: "backwards" })); }
    function closeLook() { if (!wrap.classList.contains("on")) return; const sh = wrap.querySelector(".sh");
      if (RM) { wrap.classList.remove("on"); return; }
      const r2 = sh.getBoundingClientRect(); const r1 = src?.isConnected ? src.getBoundingClientRect() : null;
      const kf = r1 && r1.width && r1.top < innerHeight ? [{ transformOrigin: "0 0", transform: "none", opacity: 1 }, { transformOrigin: "0 0", transform: `translate(${r1.left - r2.left}px,${r1.top - r2.top}px) scale(${r1.width / r2.width},${r1.height / r2.height})`, opacity: 0 }]
        : [{ transform: "none", opacity: 1 }, { transform: "translateY(50%)", opacity: 0 }];
      wrap.animate([{ backgroundColor: "rgba(0,0,0,.28)" }, { backgroundColor: "rgba(0,0,0,0)" }], { duration: 300, easing: "ease-in", fill: "forwards" });
      [...sh.children].forEach((c) => c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: "forwards" }));
      busy = sh.animate(kf, { duration: 380, easing: "cubic-bezier(.28,.4,.1,1)", fill: "forwards" });
      busy.onfinish = () => { wrap.classList.remove("on"); wrap.getAnimations({ subtree: true }).forEach((a) => a.cancel()); busy = null; }; }
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && wrap.classList.contains("on")) closeLook(); });
    /* ══ 紋路與動態（12/10）：每種風格除了顏色，還有自己的紋路、背景動畫和換風格時的轉場。
       桌面紋路用 SVG 小磚當畫布的填色；動畫在 #nqFxTop（不接收觸控），下筆時淡出並暫停，不搶寫字的影格。 ══ */
    const FXD = {
      system: ["hex", "", "fade", "蜂巢紋・彈跳圖示"], light: ["dots", "", "fade", "圓點・彈跳圖示"], dark: ["carbon", "", "fade", "碳纖維・彈跳圖示"], custom: ["cross", "", "fade", "十字紋・彈跳圖示"],
      paper: ["fiber", "", "wipe", "紙纖維・筆畫圖示"], sepia: ["halftone", "", "wipe", "報紙網點・筆畫圖示"], mint: ["diag", "", "circle", "斜紋・彈跳圖示"],
      matcha: ["washi", "", "circle", "和紙・彈跳圖示"], ocean: ["waves", "", "circle", "波紋・彈跳圖示"], sakura: ["petalbg", "", "circle", "花點・彈跳圖示"],
      lavender: ["argyle", "", "circle", "菱格・彈跳圖示"], nordic: ["linen", "", "wipe", "亞麻布紋・筆畫圖示"], midnight: ["stars", "", "rise", "星點・發光圖示"],
      chalk: ["chalk", "", "slash", "粉筆灰・筆畫圖示"], forest: ["topo", "", "rise", "等高線・晃動圖示"], blueprint: ["grid", "", "slash", "工程格線・筆畫圖示"],
      aurora: ["silk", "", "rise", "絲流紋・發光圖示"], coffee: ["wood", "", "wipe", "木紋・晃動圖示"], sunset: ["scales", "", "rise", "鱗紋・晃動圖示"],
      neon: ["neongrid", "", "flash", "霓虹格線・發光圖示"], contrast: ["ruled", "", "fade", "橫線"], oled: ["pixel", "", "fade", "像素點・發光圖示"] };
    const fxSvg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${body}</svg>`)}")`;
    const fxNoise = (c, k, fx, fy, oct, sz) => { const [r, g, b] = rgb(c).map((v) => (v / 255).toFixed(3));
      return fxSvg(sz, sz, `<filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${fx} ${fy}' numOctaves='${oct}' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${k} 0 0 0 ${(-k * 0.5).toFixed(3)}'/></filter><rect width='100%' height='100%' filter='url(#n)'/>`); };
    let fxSeed = 11; const fxRnd = () => ((fxSeed = (fxSeed * 16807) % 2147483647) / 2147483647);
    const fxStars = (c, n, sz) => fxSvg(sz, sz, Array.from({ length: n }, () => `<circle cx='${(fxRnd() * sz).toFixed(1)}' cy='${(fxRnd() * sz).toFixed(1)}' r='${(0.4 + fxRnd() * 1.1).toFixed(2)}' fill='${c}' opacity='${(0.35 + fxRnd() * 0.65).toFixed(2)}'/>`).join(""));
    function fxTex(kind, st, q = 1) { const dk = st.sc === "dark", ink = dk ? "#ffffff" : "#000000", a = st.acc || (dk ? "#9ab" : "#567"); const A = (x) => +(x * q).toFixed(3);
      switch (kind) {
        case "fiber": return fxNoise("#6b4a1e", A(0.9), 0.0136, 0.55, 3, 220) + "," + fxNoise("#6b4a1e", A(0.55), 0.9, 0.9, 1, 160);
        case "washi": return fxNoise("#4a5a1e", A(1.1), 0.00833, 0.35, 3, 240) + "," + fxNoise("#4a5a1e", A(0.5), 0.8, 0.8, 1, 160);
        case "halftone": return `radial-gradient(rgba(60,40,10,${A(.16)}) 1px,transparent 1.7px) 0 0/7px 7px,` + fxNoise("#3a2e1d", A(0.6), 0.85, 0.85, 1, 160);
        case "diag": return `repeating-linear-gradient(45deg,rgba(20,90,70,${A(.07)}) 0 1.5px,transparent 1.5px 14px)`;
        case "linen": return `repeating-linear-gradient(0deg,${hexA(ink, A(dk ? 0.035 : 0.045))} 0 1px,transparent 1px 4px),repeating-linear-gradient(90deg,${hexA(ink, A(dk ? 0.03 : 0.04))} 0 1px,transparent 1px 5px)`;
        case "petalbg": return `radial-gradient(rgba(217,79,127,${A(.16)}) 1.2px,transparent 1.8px) 0 0/22px 22px,radial-gradient(rgba(217,79,127,${A(.10)}) 1.2px,transparent 1.8px) 11px 11px/22px 22px`;
        case "waves": return fxSvg(120, 36, `<path d='M0 18 Q15 8 30 18 T60 18 T90 18 T120 18' fill='none' stroke='rgba(20,100,160,${A(.13)})' stroke-width='1.4'/>`);
        case "stars": fxSeed = 11; return fxStars("#dfe6ff", q < 1 ? 14 : 26, 260);
        case "chalk": return fxNoise("#ffffff", A(1.2), 0.6, 0.6, 2, 180) + `,radial-gradient(60% 40% at 20% 30%,rgba(255,255,255,${A(.05)}),transparent 70%),radial-gradient(50% 35% at 75% 70%,rgba(255,255,255,${A(.04)}),transparent 70%)`;
        case "grain": return fxNoise(ink, A(dk ? 0.5 : 0.4), 0.9, 0.9, 1, 160);
        case "grid": return `linear-gradient(rgba(160,210,255,${A(.16)}) 1px,transparent 1px) 0 0/96px 96px,linear-gradient(90deg,rgba(160,210,255,${A(.16)}) 1px,transparent 1px) 0 0/96px 96px,linear-gradient(rgba(160,210,255,${A(.07)}) 1px,transparent 1px) 0 0/16px 16px,linear-gradient(90deg,rgba(160,210,255,${A(.07)}) 1px,transparent 1px) 0 0/16px 16px`;
        case "wood": return fxNoise("#ffdcb4", A(0.9), 0.00333, 0.09, 3, 300);
        case "neongrid": return `radial-gradient(120% 60% at 50% 100%,${hexA(a, A(0.18))},transparent 70%)`;
        default: { const t = fxTile(kind, st); return t ? fxSvg(t[0], t[1], `<g opacity='${q}'>${t[2]}</g>`) : "none"; } } }
    function hexA(h, al) { return `rgba(${rgb(h).join(",")},${al})`; }
    /* 桌面（紙張以外的地方）：把紋路畫成 SVG 小磚，當成畫布的 pattern 填色，不多一層 DOM */
    function fxTile(kind, st) { const dk = st.sc === "dark", ink = dk ? "255,255,255" : "0,0,0", a = rgb(st.acc || (dk ? "#99aabb" : "#556677")).join(",");
      const nz = (c, k, fx, fy, oct, sz) => { const [r, g, b] = rgb(c).map((v) => (v / 255).toFixed(3)); return [sz, sz, `<filter id='n' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='${fx} ${fy}' numOctaves='${oct}' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} ${k} 0 0 0 ${(-k * 0.5).toFixed(3)}'/></filter><rect width='${sz}' height='${sz}' filter='url(#n)'/>`]; };
      switch (kind) {
        case "fiber": return nz("#6b4a1e", 1.1, 0.0136, 0.55, 3, 220);
        case "washi": return nz("#4a5a1e", 1.2, 0.00833, 0.35, 3, 240);
        case "grain": return nz(dk ? "#ffffff" : "#000000", dk ? 0.6 : 0.45, 0.9, 0.9, 1, 160);
        case "chalk": return nz("#ffffff", 1.3, 0.6, 0.6, 2, 180);
        case "wood": return nz("#ffdcb4", 0.5, 0.00333, 0.09, 3, 300);
        case "halftone": return [8, 8, `<circle cx='4' cy='4' r='1.3' fill='rgba(60,40,10,.2)'/>`];
        case "diag": return [14, 14, `<path d='M-2 2 L2 -2 M0 14 L14 0 M12 16 L16 12' stroke='rgba(20,90,70,.1)' stroke-width='1.5'/>`];
        case "linen": return [20, 20, Array.from({ length: 5 }, (_, i) => `<rect y='${i * 4}' width='20' height='1' fill='rgba(${ink},.05)'/>`).join("") + Array.from({ length: 4 }, (_, i) => `<rect x='${i * 5}' width='1' height='20' fill='rgba(${ink},.04)'/>`).join("")];
        case "petalbg": return [22, 22, `<circle cx='5' cy='5' r='1.5' fill='rgba(217,79,127,.2)'/><circle cx='16' cy='16' r='1.5' fill='rgba(217,79,127,.13)'/>`];
        case "waves": return [120, 36, `<path d='M0 18 Q15 8 30 18 T60 18 T90 18 T120 18' fill='none' stroke='rgba(20,100,160,.16)' stroke-width='1.4'/>`];
        case "stars": fxSeed = 11; return [260, 260, Array.from({ length: 26 }, () => `<circle cx='${(fxRnd() * 260).toFixed(1)}' cy='${(fxRnd() * 260).toFixed(1)}' r='${(0.4 + fxRnd() * 1.1).toFixed(2)}' fill='#dfe6ff' opacity='${(0.35 + fxRnd() * 0.65).toFixed(2)}'/>`).join("")];
        case "grid": return [96, 96, Array.from({ length: 6 }, (_, i) => `<rect y='${i * 16}' width='96' height='1' fill='rgba(160,210,255,${i ? 0.08 : 0.2})'/><rect x='${i * 16}' width='1' height='96' fill='rgba(160,210,255,${i ? 0.08 : 0.2})'/>`).join("")];
        case "neongrid": return [60, 60, `<rect width='60' height='1.2' fill='rgba(${a},.14)'/><rect width='1.2' height='60' fill='rgba(${a},.14)'/>`];
        case "dots": return [16, 16, `<circle cx='8' cy='8' r='1.15' fill='rgba(${ink},.13)'/>`];
        case "carbon": return [8, 8, `<rect width='4' height='4' fill='rgba(255,255,255,.045)'/><rect x='4' y='4' width='4' height='4' fill='rgba(255,255,255,.045)'/><rect width='4' height='1' fill='rgba(255,255,255,.06)'/><rect x='4' y='4' width='4' height='1' fill='rgba(255,255,255,.06)'/>`];
        case "hex": return [24, 41.57, `<path d='M0 6.93 L12 0 L24 6.93 M0 6.93 L0 20.78 L12 27.71 L24 20.78 L24 6.93 M12 27.71 L12 41.57' fill='none' stroke='rgba(${ink},.09)' stroke-width='1'/>`];
        case "ruled": return [24, 24, `<rect y='23' width='24' height='1' fill='rgba(0,0,0,.16)'/>`];
        case "pixel": return [12, 12, `<rect width='1' height='1' fill='rgba(255,255,255,.22)'/>`];
        case "cross": return [22, 22, `<path d='M11 7.5v7M7.5 11h7' stroke='rgba(${ink},.11)' stroke-width='1.2' stroke-linecap='round'/>`];
        case "argyle": return [26, 26, `<path d='M13 1 L25 13 L13 25 L1 13 Z' fill='none' stroke='rgba(122,92,214,.13)' stroke-width='1'/><circle cx='13' cy='13' r='1.3' fill='rgba(122,92,214,.16)'/>`];
        case "topo": return [300, 300, `<filter id='t' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.01' numOctaves='2' seed='4' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .6 0 0 0 0 .9 0 0 0 0 .7 1 0 0 0 0'/><feComponentTransfer><feFuncA type='discrete' tableValues='0 .05 0 .05 0 .05 0 .05 0 .05 0 .05 0 .05 0 .05'/></feComponentTransfer></filter><rect width='300' height='300' filter='url(#t)'/>`];
        case "silk": return nz("#7ff0dc", 0.75, 0.00333, 0.03, 2, 300);
        case "scales": return [24, 12, `<path d='M0 12 A12 12 0 0 1 24 12 M-12 0 A12 12 0 0 1 12 0 M12 0 A12 12 0 0 1 36 0' fill='none' stroke='rgba(255,170,150,.14)' stroke-width='1'/>`];
        default: return null; } }
    let fxPatKey = ""; window.__nqFxPat = null;
    function fxDesk(kind, st, desk) { const key = kind ? kind + "|" + st.d + "|" + (st.acc || "") : ""; if (key === fxPatKey) return; fxPatKey = key;
      const ed = () => { try { return window.__hnqEditor?.(); } catch (e) { return null; } };
      const t = kind && fxTile(kind, st); if (!t) { window.__nqFxPat = null; return; }
      const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1)), [w, h, inner] = t;
      const img = new Image(); img.onload = () => { if (fxPatKey !== key) return; try { const c = document.createElement("canvas"); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
          const x = c.getContext("2d"); x.drawImage(img, 0, 0, c.width, c.height); const p = x.createPattern(c, "repeat"); window.__nqFxPat = p; ed()?.setDesk?.(p); } catch (e) { console.warn("桌面紋路", e); } };
      img.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w * dpr}' height='${h * dpr}' viewBox='0 0 ${w} ${h}'><rect width='${w}' height='${h}' fill='${st.d}'/>${inner}</svg>`); }
    const fxTop = document.createElement("div"); fxTop.id = "nqFxTop"; fxTop.setAttribute("aria-hidden", "true"); document.body.appendChild(fxTop);
    const fxCss = document.createElement("style"); fxCss.id = "nqFxCss";
    fxCss.textContent = `
#nqFxTop{position:fixed;inset:0;z-index:1;pointer-events:none;overflow:hidden;contain:strict;opacity:var(--fxO,1);transition:opacity 1.2s ease}
#nqFxTop:empty{display:none}
#nqFxTop *{position:absolute;display:block;will-change:transform}
html.nq-inking #nqFxTop{opacity:0;transition:opacity .18s ease}
#nqFxTop *{animation-play-state:var(--fxPs,running)!important}
html.nq-inking #nqFxTop,html.nqfx-hold #nqFxTop{--fxPs:paused}
html.nqfxui[data-nqsurf] :is(.glass,aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11),#nqCard,#nqLook .sh,.nq3 .sh,#nqSetQ,#nqFind .bx,#nqMoreM,#nqWelcome){background-image:var(--fxUI)!important}
#nqFxTop .bub{left:var(--x);bottom:-60px;width:var(--s);height:var(--s);border-radius:50%;border:1.5px solid var(--c);background:var(--c2);animation:nqFxUp var(--d) linear var(--dl) infinite}

#nqFxTop .bok{left:var(--x);top:var(--y);width:var(--s);height:var(--s);border-radius:50%;background:radial-gradient(closest-side,var(--c),transparent);animation:nqFxWander var(--d) ease-in-out var(--dl) infinite alternate}

#nqFxTop .pet{left:var(--x);top:-30px;width:13px;height:10px;border-radius:150% 0 150% 0;background:linear-gradient(135deg,#ffd3e1,#f59ab8);opacity:.75;animation:nqFxFall var(--d) linear var(--dl) infinite}
@keyframes nqFxFall{from{transform:translate3d(0,0,0) rotate(0)}25%{transform:translate3d(calc(var(--dx)*.6),27vh,0) rotate(160deg)}50%{transform:translate3d(var(--dx),54vh,0) rotate(300deg)}75%{transform:translate3d(calc(var(--dx)*.4),81vh,0) rotate(430deg)}to{transform:translate3d(calc(var(--dx)*.9),calc(100vh + 40px),0) rotate(560deg)}}
#nqFxTop .sky{inset:0;background:var(--st2);animation:nqFxTw 5s ease-in-out infinite alternate}
#nqFxTop .sky.b{background:var(--st3);background-position:130px 70px;animation-duration:7s;animation-delay:-3s}

#nqFxTop .dust{left:var(--x);bottom:-10px;width:var(--s);height:var(--s);border-radius:50%;background:rgba(255,255,255,.55);animation:nqFxUp var(--d) linear var(--dl) infinite}
#nqFxTop .fly{left:var(--x);top:var(--y);width:7px;height:7px;border-radius:50%;background:radial-gradient(closest-side,#f4ffb0,rgba(190,255,120,.55) 45%,transparent);box-shadow:0 0 12px 4px rgba(180,255,120,.22);animation:nqFxWander var(--d) ease-in-out var(--dl) infinite alternate,nqFxBlink 3.2s ease-in-out var(--dl) infinite}

#nqFxTop .wv{left:0;width:calc(100% + 240px);height:100%;background:var(--fxT2);animation:nqFxSlide 14s linear infinite}
#nqFxTop .wv.b{top:18px;opacity:.6;animation-duration:22s;animation-direction:reverse}

#nqFxTop .scan{left:0;right:0;top:0;height:28vh;background:linear-gradient(transparent,rgba(160,210,255,.13) 50%,transparent);animation:nqFxScan 11s cubic-bezier(.28,.4,.1,1) infinite}

#nqFxTop .aur{left:-20vw;width:140vw;height:55vh;top:var(--y);background:linear-gradient(100deg,transparent 10%,var(--c) 35%,transparent 55%,var(--c2) 75%,transparent 92%);opacity:.32;border-radius:50%;animation:nqFxAur var(--d) ease-in-out var(--dl) infinite alternate}

#nqFxTop .glo{left:var(--x);top:var(--y);width:var(--s);height:var(--s);border-radius:50%;background:radial-gradient(closest-side,var(--c),transparent);animation:nqFxBreath var(--d) ease-in-out var(--dl) infinite alternate}

#nqFxTop .flr{left:-50%;right:-50%;bottom:-10vh;height:55vh;perspective:340px;perspective-origin:50% 0}
#nqFxTop .flr>b{position:absolute;left:0;right:0;top:0;height:200%;transform-origin:50% 0;background:linear-gradient(var(--c) 1.5px,transparent 1.5px) 0 0/100% 60px,linear-gradient(90deg,var(--c) 1.5px,transparent 1.5px) 50% 0/60px 100%;animation:nqFxFloor 2.6s linear infinite;will-change:transform}

#nqFxTop .hz{left:0;right:0;bottom:44vh;height:2px;background:var(--c);box-shadow:0 0 18px 6px var(--c2);animation:nqFxBreath 2.2s ease-in-out infinite alternate}
#nqLook .fxn{display:block;margin-top:6px;opacity:.65;font-size:12.5px}
#nqLook .st .fxk{display:block;font-size:10.5px;line-height:1.2;opacity:.62;margin-top:1px;font-style:normal}
::view-transition-group(root){animation-duration:.6s}
html[data-nqvt=wipe]::view-transition-old(root),html[data-nqvt=circle]::view-transition-old(root),html[data-nqvt=slash]::view-transition-old(root){animation:none}
html[data-nqvt=wipe]::view-transition-new(root){animation:nqVtWipe .55s cubic-bezier(.28,.4,.1,1) both}

html[data-nqvt=circle]::view-transition-new(root){animation:nqVtCirc .55s cubic-bezier(.28,.4,.1,1) both}

html[data-nqvt=slash]::view-transition-new(root){animation:nqVtSlash .55s cubic-bezier(.28,.4,.1,1) both}

html[data-nqvt=rise]::view-transition-new(root){animation:nqVtRise .55s cubic-bezier(.28,.4,.1,1) both}
html[data-nqvt=rise]::view-transition-old(root){animation:nqVtFadeOut .45s ease both}


html[data-nqvt=flash]::view-transition-new(root){animation:nqVtFlash .55s steps(1,end) both,nqVtFade .55s ease both}
html[data-nqvt=flash]::view-transition-old(root){animation:nqVtFadeOut .3s steps(3,end) both}

`;
    document.body.appendChild(fxCss);
    let fxKey = "";
    const fxR = (a, b) => a + fxRnd() * (b - a);
    function fxMotion(kind, st) { const a = st.acc || "#0a84ff"; fxSeed = 29; let h = "", k;
      const sp = (cls, vars) => `<span class="${cls}" style="${Object.entries(vars).map(([x, v]) => `--${x}:${v}`).join(";")}"></span>`;
      switch (kind) {
        case "bubbles": for (k = 0; k < 9; k++) { const d = fxR(20, 36); h += sp("bub", { x: fxR(2, 96).toFixed(1) + "%", s: fxR(10, 44).toFixed(0) + "px", c: hexA(a, 0.32), c2: hexA(a, 0.06), d: d.toFixed(1) + "s", dl: (-fxR(0, d)).toFixed(1) + "s", dx: fxR(-60, 60).toFixed(0) + "px" }); } break;
        case "motes": for (k = 0; k < 10; k++) h += sp("bok", { x: fxR(0, 95).toFixed(1) + "%", y: fxR(0, 92).toFixed(1) + "%", s: fxR(18, 46).toFixed(0) + "px", c: hexA(a, 0.28), d: fxR(9, 16).toFixed(1) + "s", dl: (-fxR(0, 10)).toFixed(1) + "s", dx: fxR(-90, 90).toFixed(0) + "px", dy: fxR(-90, 90).toFixed(0) + "px" }); break;
        case "bokeh": for (k = 0; k < 7; k++) h += sp("bok", { x: fxR(-5, 90).toFixed(1) + "%", y: fxR(-5, 85).toFixed(1) + "%", s: fxR(120, 260).toFixed(0) + "px", c: hexA(k % 2 ? a : "#e0a8ff", 0.22), d: fxR(14, 24).toFixed(1) + "s", dl: (-fxR(0, 14)).toFixed(1) + "s", dx: fxR(-140, 140).toFixed(0) + "px", dy: fxR(-110, 110).toFixed(0) + "px" }); break;
        case "petals": for (k = 0; k < 13; k++) { const d = fxR(13, 24); h += sp("pet", { x: fxR(-4, 98).toFixed(1) + "%", d: d.toFixed(1) + "s", dl: (-fxR(0, d)).toFixed(1) + "s", dx: fxR(40, 200).toFixed(0) + "px" }); } break;
        case "twinkle": fxSeed = 47; h += `<b class="sky" style="--st2:${fxStars("#ffffff", 22, 300)}"></b>`; fxSeed = 83; h += `<b class="sky b" style="--st3:${fxStars("#cdd8ff", 18, 340)}"></b>`; break;
        case "dust": for (k = 0; k < 12; k++) { const d = fxR(22, 40); h += sp("dust", { x: fxR(1, 98).toFixed(1) + "%", s: fxR(1.5, 3.5).toFixed(1) + "px", d: d.toFixed(1) + "s", dl: (-fxR(0, d)).toFixed(1) + "s", dx: fxR(-40, 40).toFixed(0) + "px" }); } break;
        case "fireflies": for (k = 0; k < 13; k++) h += sp("fly", { x: fxR(2, 96).toFixed(1) + "%", y: fxR(4, 94).toFixed(1) + "%", d: fxR(7, 14).toFixed(1) + "s", dl: (-fxR(0, 8)).toFixed(1) + "s", dx: fxR(-120, 120).toFixed(0) + "px", dy: fxR(-90, 90).toFixed(0) + "px" }); break;
        case "waves": h += `<b class="wv"></b><b class="wv b"></b>`; break;
        case "scan": h += `<b class="scan"></b>`; break;
        case "aurora": [["#2fd6b5", "#3aa0ff", "4vh", 17], ["#7a5cd6", "#2fd6b5", "20vh", 23], ["#3aa0ff", "#9cf2c8", "-6vh", 29]].forEach(([c, c2, y, d], j) => { h += sp("aur", { c: hexA(c, 0.55), c2: hexA(c2, 0.45), y, d: d + "s", dl: -j * 5 + "s" }); }); break;
        case "glow": h += sp("glo", { x: "-12vw", y: "-14vh", s: "70vmax", c: "rgba(255,170,90,.16)", d: "7s", dl: "0s" }) + sp("glo", { x: "55vw", y: "55vh", s: "60vmax", c: "rgba(255,140,60,.10)", d: "9s", dl: "-4s" }); break;
        case "sunset": h += sp("glo", { x: "-20vw", y: "40vh", s: "90vmax", c: "rgba(255,122,89,.22)", d: "11s", dl: "0s" }) + sp("glo", { x: "40vw", y: "-30vh", s: "80vmax", c: "rgba(214,79,160,.18)", d: "14s", dl: "-6s" }); break;
        case "neon": h += `<div class="flr" style="--c:${hexA(a, 0.42)}"><b></b></div><b class="hz" style="--c:${hexA(a, 0.8)};--c2:${hexA(a, 0.35)}"></b>`; break; }
      return h; }
    function applyFx(st) { const d = FXD[st.id] || ["", "", "fade", ""]; const texOn = false, motOn = false;
      de.dataset.nqvt = d[2] || "fade"; { const fam = LOOK.icon === "off" || RM ? "" : (ICO[st.id] ?? "spring"); if (fam) de.dataset.nqico = fam; else delete de.dataset.nqico; } const on = !!(texOn || motOn);
      de.classList.toggle("nqfxui", !!texOn); { const dkS = st.sc ? st.sc === "dark" : sysDark.matches; const st2 = { ...st, sc: dkS ? "dark" : "light", d: ["system", "light", "dark"].includes(st.id) ? (dkS ? "#111113" : "#e8e8ed") : st.d }; fxDesk(texOn ? d[0] : "", st2, st2.d); }
      const k = on ? st.id + "|" + (texOn ? 1 : 0) + (motOn ? 1 : 0) + "|" + (st.acc || "") : "";
      if (k === fxKey) return; fxKey = k; const m = fxTop;
      if (!on) { m.innerHTML = ""; return; }
      de.style.setProperty("--fxUI", texOn ? fxTex(d[0], st, 0.6) : "none");
      if (d[1] === "waves") m.style.setProperty("--fxT2", fxSvg(240, 60, `<path d='M0 30 Q30 12 60 30 T120 30 T180 30 T240 30' fill='none' stroke='rgba(20,100,160,.16)' stroke-width='1.6'/>`));
      m.style.setProperty("--fxO", { aurora: 0.55, sunset: 0.6, glow: 0.7, neon: 0.4, bokeh: 0.7, waves: 0.55 }[d[1]] || 1);
      m.innerHTML = motOn ? fxMotion(d[1], st) : ""; }
    window.__nqFx = () => ({ key: fxKey, nodes: fxTop.querySelectorAll("*").length });
    /* 風格卡片：預覽也帶紋路，底下寫這款的紋路與動態 */
    function fxCards() { wrap.querySelectorAll("[data-st]").forEach((b) => { if (b.dataset.fxd) return; b.dataset.fxd = "1"; const d = FXD[b.dataset.st]; if (!d || !d[3]) return;
      const st = styById(b.dataset.st), pv2 = b.querySelector(".pv"); if (pv2 && d[0]) { const t = fxTex(d[0], st, 0.8); if (t !== "none") pv2.style.backgroundImage = t; }
      const lab = b.querySelector(":scope > span:not(.pv)"); if (lab) { const e2 = document.createElement("em"); e2.className = "fxk"; e2.textContent = d[3]; lab.after(e2); } }); }
    /* 圖示動畫：每種風格的按鈕圖示有自己的點按、選取動畫和線條粗細（筆畫／彈跳／發光／晃動） */
    const ICO = { paper: "draw", sepia: "draw", nordic: "draw", chalk: "draw", blueprint: "draw", mint: "spring", matcha: "spring", ocean: "spring", sakura: "spring", lavender: "spring",
      midnight: "glow", aurora: "glow", neon: "glow", oled: "glow", coffee: "warm", forest: "warm", sunset: "warm", contrast: "" };
    const icoCss = document.createElement("style"); icoCss.id = "nqIcoCss";
    icoCss.textContent = `
html[data-nqico=draw] :is(button.ib,button.nqB) svg{stroke-width:1.55}
html[data-nqico=draw] button._tool_f8zd9_13[aria-pressed=true] svg{transform:rotate(-8deg);transition:transform .55s cubic-bezier(.28,.4,.1,1)}
html[data-nqico=warm] :is(button.ib,button.nqB) svg{stroke-width:2.05}
html[data-nqico=warm] button._tool_f8zd9_13[aria-pressed=true] svg{transform:scale(1.1);transition:transform .55s cubic-bezier(.28,.4,.1,1)}
html[data-nqico=glow] button._tool_f8zd9_13[aria-pressed=true] svg,html[data-nqico=glow] button.ib[aria-pressed=true] svg{filter:drop-shadow(0 0 4px rgba(var(--nqAr),.85)) drop-shadow(0 0 1px rgba(var(--nqAr),.9))}
html[data-nqico=spring] button._tool_f8zd9_13[aria-pressed=true] svg{transform:translateY(-1.5px);transition:transform .55s cubic-bezier(.28,.4,.1,1)}`;
    document.body.appendChild(icoCss);
    const icoGlow = () => `rgba(${(getComputedStyle(de).getPropertyValue("--nqAr") || "10,132,255").trim()},`;
    function icoDraw(sv, dl = 0) { [...sv.querySelectorAll("path,circle,rect,line,polyline,ellipse")].forEach((p, i) => { let L = 0; try { L = p.getTotalLength(); } catch (e) {} if (!L) return;
      p.animate([{ strokeDasharray: L + " " + L, strokeDashoffset: L }, { strokeDasharray: L + " " + L, strokeDashoffset: 0 }], { duration: 440, delay: dl + i * 70, easing: "cubic-bezier(.28,.4,.1,1)", fill: "backwards" }); }); }
    function icoTap(sv, fam) { return;
      if (fam === "spring") sv.animate([{ transform: "scale(1)" }, { transform: "scale(.7)", offset: 0.3 }, { transform: "scale(1.14)", offset: 0.65 }, { transform: "scale(.97)", offset: 0.85 }, { transform: "scale(1)" }], { duration: 460, easing: "ease-out" });
      else if (fam === "draw") sv.animate([{ transform: "rotate(0)" }, { transform: "rotate(-16deg) translate(-1px,1px)", offset: 0.4 }, { transform: "rotate(5deg)", offset: 0.75 }, { transform: "rotate(0)" }], { duration: 400, easing: "ease-out", composite: "add" });
      else if (fam === "glow") { const g = icoGlow(); sv.animate([{ filter: `drop-shadow(0 0 0px ${g}0))`, transform: "scale(1)" }, { filter: `drop-shadow(0 0 9px ${g}1))`, transform: "scale(1.12)", offset: 0.35 }, { filter: `drop-shadow(0 0 0px ${g}0))`, transform: "scale(1)" }], { duration: 520, easing: "ease-out" }); }
      else if (fam === "warm") sv.animate([{ transform: "rotate(0)" }, { transform: "rotate(-11deg)", offset: 0.2 }, { transform: "rotate(9deg)", offset: 0.45 }, { transform: "rotate(-4deg)", offset: 0.7 }, { transform: "rotate(0)" }], { duration: 560, easing: "ease-in-out", composite: "add" }); }
    function icoSelect(sv, fam) {
      if (fam === "draw") icoDraw(sv, 60);
      else if (fam === "spring") sv.animate([{ transform: "translateY(0)" }, { transform: "translateY(-6px)", offset: 0.4 }, { transform: "translateY(1px)", offset: 0.75 }, { transform: "translateY(0)" }], { duration: 520, easing: "ease-out", composite: "add" });
      else if (fam === "glow") { sv.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)", offset: 0.4 }, { transform: "scale(1)" }], { duration: 460, easing: "cubic-bezier(.28,.4,.1,1)", composite: "add" }); }
      else if (fam === "warm") sv.animate([{ transform: "rotate(-30deg) scale(.75)", opacity: 0.4 }, { transform: "none", opacity: 1 }], { duration: 520, easing: "cubic-bezier(.28,.4,.1,1)", composite: "add" }); }
    const icoOk = () => { const f = de.dataset.nqico; return f && !de.classList.contains("nq-inking") ? f : ""; };
    document.addEventListener("pointerdown", (e) => { const fam = icoOk(); if (!fam || e.pointerType === "pen" && e.target?.tagName === "CANVAS") return; const b = e.target.closest?.("button"); if (!b) return;
      const sv = b.querySelector("svg"); if (!sv || sv.closest("#nqLook .pv")) return; try { icoTap(sv, fam); } catch (er) {} }, true);
    new MutationObserver((ms) => { const fam = icoOk(); if (!fam) return; for (const m of ms) { const b = m.target; if (b.getAttribute?.("aria-pressed") !== "true" || m.oldValue === "true" || !b.matches?.('button._tool_f8zd9_13,button.ib')) continue;
        const sv = b.querySelector("svg"); if (sv) try { icoSelect(sv, fam); } catch (er) {} } }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["aria-pressed"], attributeOldValue: true });
    /* 圓形轉場從手指點下的地方擴散 */
    wrap.addEventListener("pointerdown", (e) => { de.style.setProperty("--vx", e.clientX + "px"); de.style.setProperty("--vy", e.clientY + "px"); }, true);
    /* ══ 動態一致化（12/10）：東西不突然出現或消失。
       12/25 晚 Richard 不要變形的轉場：以前一律從點下的位置由小長大、縮回去，現在統一成淡入淡出加一點點縮放。
       不用 steps 閃爍；只動透明度和 scale（合成器執行），手機變慢時自動降級，避免掉幀。 ══ */
    { const D = document.documentElement, OV = /(^|\s)_(sheet|sheetSide|pop|menu|toast|panel|dock|newCard|tip|popover|dialog)_|(^|\s)nq3(\s|$)/, VEIL = /_veil_|(^|\s)veil(\s|$)/;
      const calm = () => RM;
      /* 1. CSS：隱藏狀態的 opacity:0 淡完就縮成 0（不擋點擊）。只看得到淡入淡出；大小在淡完那一刻才瞬間變 0、出現時先瞬間還原，
            看不出縮放，但很多程式用「大小是不是 0」判斷面板有沒有開（例如 nq-under 會收掉 AI 球），一定要變 0。visibility 不要碰：有些元件是別處刻意藏的，會被打開。
            --nqSd＝大小要等多久才變：出現的規則寫 0s，藏的規則還原成預設（淡出的時間） */
      const isZero = (v) => v !== "" && parseFloat(v) <= 0.05;
      const ENTER = new Set();
      function fixKeyframes(kr) { if (kr.__nq) return; kr.__nq = 1; const fr = [...kr.cssRules]; if (!fr.some((k) => isZero(k.style.opacity))) return;
        if (!fr.some((k) => isZero(k.style.opacity) && !/(^|,)\s*(0%|from)\s*(,|$)/.test(k.keyText))) ENTER.add(kr.name); }
      const addScaleTr = (st) => { const tr = st.getPropertyValue("transition"); if (!tr || !/opacity/.test(tr) || /(^|,)\s*scale\s/.test(tr)) return;
        const m = tr.split(/,(?![^(]*\))/).find((x) => /^\s*opacity\b/.test(x)); if (!m) return; const ms = (m.replace(/\([^)]*\)/g, "").match(/-?[\d.]+m?s\b/g) || []).reduce((a, x) => a + parseFloat(x) * (/ms$/.test(x) ? 1 : 1000), 0);
        st.setProperty("transition", tr + `,scale 0s linear var(--nqSd,${ms}ms)`, st.getPropertyPriority("transition")); };
      const DIM = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(0?\.\d+)\s*\)/;
      function fixStyleRule(r) { const st = r.style, sel = r.selectorText || ""; if (!st) return; addScaleTr(st);
        /* 進場動畫不要 forwards 停在最後一格：結束後交還一般圖層，畫面才會用正確解析度重畫（不糊、不消失） */
        const an = st.animationName; if (an && an.split(",").some((x) => ENTER.has(x.trim())) && /forwards|both/.test(st.animationFillMode)) st.setProperty("animation-fill-mode", st.animationFillMode.replace(/forwards|both/g, "backwards"), st.getPropertyPriority("animation") || st.getPropertyPriority("animation-fill-mode"));
        else { const raw = st.getPropertyValue("animation"); if (raw && /\b(forwards|both)\b/.test(raw) && raw.split(/,(?![^(]*\))/).some((x) => [...ENTER].some((nm) => new RegExp("(^|\\s)" + nm.replace(/[-]/g, "\\-") + "(\\s|$)").test(x.trim()))))
          st.setProperty("animation", raw.split(/,(?![^(]*\))/).map((x) => [...ENTER].some((nm) => new RegExp("(^|\\s)" + nm.replace(/[-]/g, "\\-") + "(\\s|$)").test(x.trim())) ? x.replace(/\b(forwards|both)\b/, "backwards") : x).join(","), st.getPropertyPriority("animation")); }
        /* 全螢幕的變暗遮罩：改成透明（它的出現、消失就是淡入淡出） */
        if (/fixed|absolute/.test(st.position) && (st.inset === "0px" || st.inset === "0" || (st.top === "0px" && st.left === "0px" && (st.right === "0px" || st.width === "100%")))) { const m = (st.backgroundColor || st.background || "").match(DIM);
          if (m && +m[1] < 70 && +m[2] < 70 && +m[3] < 70 && +m[4] < 0.7) { st.setProperty("background", "transparent", "important"); st.removeProperty("backdrop-filter"); st.removeProperty("-webkit-backdrop-filter"); } }
        const op = st.opacity; if (op === "") return;   // 絕大多數規則沒寫透明度，先擋掉，後面拆選擇器很慢
        const lastC = (x) => x.replace(/\([^()]*(\([^()]*\)[^()]*)*\)/g, "()").trim().split(/[\s>+~]+/).pop() || "";
        if (sel.replace(/\([^()]*(\([^()]*\)[^()]*)*\)/g, "()").split(",").some((x) => /::?(before|after|placeholder|selection|-webkit)|^(input|select|textarea|canvas)\b|veil|\[type=/.test(lastC(x)))) return;
        const pr = st.getPropertyPriority("opacity");
        if (parseFloat(op) > 0.05) { st.setProperty("--nqSd", "0s", pr); if (!st.scale) st.setProperty("scale", "1", pr); return; }
        if (!isZero(op)) return;
        const collapse = /^0(fr|px)?$/.test(st.maxHeight || st.maxWidth || st.width || "x") || /0fr/.test(st.gridTemplateRows || st.gridTemplateColumns || "");
        st.setProperty("--nqSd", "initial", pr); if (!collapse && !st.scale) st.setProperty("scale", "0", pr); }
      function walkK(rules) { for (const r of rules) { try { if (r.type === 7) fixKeyframes(r); else if (r.cssRules && r.type !== 1) walkK(r.cssRules); } catch (e) {} } }
      function walk(rules) { for (const r of rules) { try { if (r.type === 1) { fixStyleRule(r); if (r.cssRules?.length) walk(r.cssRules); } else if (r.type !== 7 && r.cssRules) walk(r.cssRules); } catch (e) {} } }
      const seen = new WeakSet(); const scan = () => { const todo = []; for (const s of document.styleSheets) { try { const n = s.cssRules.length; if (seen.has(s) && s.__nqN === n) continue; seen.add(s); s.__nqN = n; todo.push(s); } catch (e) {} }
        for (const s of todo) walkK(s.cssRules); for (const s of todo) walk(s.cssRules); };
      scan(); new MutationObserver(() => scan()).observe(document.head, { childList: true }); new MutationObserver((ms) => { if (ms.some((m) => [...m.addedNodes].some((n) => n.nodeName === "STYLE" || n.nodeName === "LINK"))) scan(); }).observe(document.body, { childList: true });
      /* 背景遮罩不再變暗（淡入淡出的來源，也最耗效能）；只留點擊攔截 */
      const mcss = document.createElement("style"); mcss.id = "nqMotionCss";
      mcss.textContent = `:is(._veil_1m6kt_1,._veil_1v79y_1,._veil_1yi4o_1,._veil_2rnmq_1,._veil_r2n8g_1):not(._veil_2rnmq_1,._veil_1m6kt_1){animation:none!important}   /* 遮罩本身不縮放，裡面的視窗自己進來 */
:is(._veil_1m6kt_1,._veil_1v79y_1,._veil_1yi4o_1,._veil_2rnmq_1,._veil_r2n8g_1),.nq3 .veil,#nqPg .veil{background:transparent!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
#nqLook,#nqGest{background:transparent!important}
html[data-nqvt]::view-transition-old(root){animation:none!important}
html[data-nqvt=rise]::view-transition-new(root){animation:nqM2Rise .55s cubic-bezier(.28,.4,.1,1) both!important}
html[data-nqvt=flash]::view-transition-new(root){animation:nqM2Circ .55s cubic-bezier(.28,.4,.1,1) both!important}
html[data-nqvt=fade]::view-transition-new(root){animation:nqM2Cur .55s cubic-bezier(.28,.4,.1,1) both!important}



html.nq-lite :not(canvas){-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
html.nq-lite [data-nqico] svg,html.nq-lite svg{filter:none!important}
aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11),#nqLook .sh,.nq3 .sh{contain:layout style}`;
      document.body.appendChild(mcss);
      /* 2. JS 動畫（Element.animate）：steps 閃爍改成平滑 */
      const parentMoving = (el) => { for (let p = el.parentElement, i = 0; p && i < 6; p = p.parentElement, i++) { if (p.__nqAnim > performance.now()) return true; } return false; };
      const _animate = Element.prototype.animate;
      Element.prototype.animate = function (kf, opt) { try {
          const o = typeof opt === "number" ? { duration: opt } : { ...(opt || {}) }; const dur = +o.duration || 0;
          if (typeof o.easing === "string" && /steps\(/.test(o.easing)) o.easing = "ease-out";
          if (Array.isArray(kf) && kf.length && dur && o.iterations !== Infinity) {
            if (inVeil(this) && kf.some((k) => k && k.opacity !== undefined && +k.opacity <= 0.05)) return _animate.call(this, [{ outlineOffset: "0px" }, { outlineOffset: "0px" }], o);   /* 遮罩本身不淡入：它的霧自己淡，裡面的視窗自己進來，一起淡會變半透明 */
            /* run15：保留動態模糊（Richard 12/11 要求） */
            this.__nqAnim = performance.now() + dur + (+o.delay || 0); kick(dur + (+o.delay || 0)); }
          return _animate.call(this, kf, o); } catch (e) { return _animate.call(this, kf, opt); } };
      /* 從很小長大的圖層，結束時重新點陣化一次，避免字和線條糊掉或沒畫出來 */
      const __cq = new Set(); let __cqT = 0; const __cqF = () => { __cqT = 0; const L = [...__cq].filter((el) => el.isConnected && !el.__nqOut); __cq.clear(); if (!L.length) return; const W = L.map((el) => el.style.willChange); L.forEach((el) => { el.style.willChange = "auto"; }); requestAnimationFrame(() => { L.forEach((el) => { el.style.willChange = "transform"; }); requestAnimationFrame(() => { L.forEach((el, i) => { el.style.willChange = W[i]; }); }); }); };
      const crisp = (el) => { if (!el || !el.style) return; if (document.documentElement.classList.contains("nq-smooth") && el.offsetWidth * el.offsetHeight > 120000) return; __cq.add(el); if (!__cqT) __cqT = setTimeout(__cqF, 140); };
      addEventListener("animationend", (e) => { if (e.target instanceof HTMLElement) crisp(e.target); }, true);
      /* 3. 出現：新加進畫面的浮動面板、選單、提示，如果自己沒有進場動畫，就淡進來 */
      const inVeil = (c) => (c instanceof HTMLElement && /_veil_(?!2rnmq|1m6kt)/.test(typeof c.className === "string" ? c.className : "") ? c.firstElementChild : null);   /* 遮罩裡置中的視窗：會動的是視窗，不是遮罩 */
      const isOv = (el) => { if (!(el instanceof HTMLElement) || el.id === "nqFxTop" || /^(SCRIPT|STYLE|CANVAS|LINK)$/.test(el.tagName)) return false;
        const c = typeof el.className === "string" ? el.className : ""; if (VEIL.test(c)) return false;
        return OV.test(c) || /^(dialog|menu|tooltip|alertdialog)$/.test(el.getAttribute("role") || "") || (/^nq/.test(el.id) && el.parentElement === document.body); };
      const visibleBox = (el) => { const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden" || !/fixed|absolute/.test(cs.position)) return null; const r = el.getBoundingClientRect(); return r.width * r.height > 900 ? r : null; };
      const grow = (el, out) => { if (calm()) return null; const k = [{ opacity: 0, scale: ".97" }, { opacity: 1, scale: "1" }], a = new Animation(new KeyframeEffect(el, out ? k.reverse() : k, { duration: 240, easing: "cubic-bezier(.28,.4,.1,1)", fill: out ? "forwards" : "none" }), document.timeline); a.play();
        el.__nqAnim = performance.now() + 260; kick(260); return a; };   /* 小提示這類不歸 app/fluid.js 管的：同一種淡入淡出 */
      const __gq = new Set(); let __gqT = 0; const __gqF = () => { __gqT = 0; const L = [...__gq]; __gq.clear(); for (const n of L) { if (!n.isConnected || n.__nqOut) continue; if (parentMoving(n)) continue; if (window.__ntFluid?.open(n)) continue;   /* 面板的進出（app/fluid.js） */
          if (n.getAnimations().some((a) => a.playState === "running")) continue; if (!visibleBox(n)) continue; grow(n, false); } }; /* run17 */
      new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) { if (n.__nqOut) { n.__nqOut = false; n.classList.remove("nqOut"); window.__ntFluid?.stop(n); n.style.pointerEvents = ""; try { n.inert = false; } catch (e) {} n.getAnimations().forEach((a) => a.cancel()); continue; } const w = inVeil(n) || n; if (w === n && !isOv(n)) continue; __gq.add(w); } if (__gq.size && !__gqT) __gqT = requestAnimationFrame(__gqF); }).observe(document.body, { childList: true, subtree: true });
      /* 4. 消失：浮動面板被移除時，先淡掉再真的移除（點擊會穿過去，不擋操作） */
      const target = (c) => { if (!(c instanceof HTMLElement) || !c.isConnected || c.__nqOut) return null; if (inVeil(c)) return inVeil(c); if (isOv(c)) return c;
        if (c.childElementCount > 0 && c.childElementCount < 6) { for (const k of c.children) if (isOv(k)) return k; } return null; };
      const leave = (c, doRemove) => { const t = target(c); if (!t || calm()) return false;
        try { if (!window.__ntFluid?.has(t) && t.getAnimations().some((a) => a.playState === "running") || (!window.__ntFluid?.has(t) && t.__nqAnim && performance.now() < t.__nqAnim + 600)) return false;
          const cs = getComputedStyle(t); if (+cs.opacity < 0.1 || cs.display === "none" || cs.visibility === "hidden") return false; if (!visibleBox(t) && !window.__ntFluid?.has(t)) return false; } catch (e) { return false; }
        c.__nqOut = t.__nqOut = true; c.classList.add("nqOut"); c.style.pointerEvents = "none"; t.style.pointerEvents = "none"; try { c.inert = true; } catch (e) {}
        const a = window.__ntFluid?.close(t) || grow(t, true); let done = false; const fin = () => { if (done) return; done = true; if (!c.__nqOut) return; try { doRemove(); } catch (e) {} };
        if (a) { a.finished.then(fin, fin); let end = 300; try { end = +a.effect.getComputedTiming().endTime || end; } catch (e) {} setTimeout(fin, end + 120); } else fin(); return true; };
      const _rc = Node.prototype.removeChild;
      Node.prototype.removeChild = function (c) { if (c && c.nodeType === 1 && !c.__nqOut && this.isConnected) { const p = this; if (leave(c, () => { if (c.parentNode === p) _rc.call(p, c); })) return c; } return _rc.call(this, c); };
      const _rm = Element.prototype.remove;
      Element.prototype.remove = function () { if (!this.__nqOut && this.isConnected && this.parentNode) { const el = this; if (leave(el, () => _rm.call(el))) return; } return _rm.call(this); };
      /* 5. 掉幀偵測：動畫進行中連續變慢，就自動關掉模糊和光暈（nq-lite），之後順了也不會再開回來，避免來回閃 */
      let slow = 0, last = 0, lite = false, monTo = 0, monOn = false; try { lite = localStorage.getItem("nq:lite") === "1"; } catch (e) {} if (D.classList.contains("nq-smooth")) lite = true; D.classList.toggle("nq-lite", lite);
      const mon = (t) => { if (last && !document.hidden) { const dt = t - last; if (dt > 26 && dt < 200) slow++; else if (dt < 20) slow = Math.max(0, slow - 0.25);
          if (slow > 24 && !lite) { lite = true; D.classList.add("nq-lite"); try { localStorage.setItem("nq:lite", "1"); } catch (e) {} } }
        last = t; if (!lite && performance.now() < monTo) requestAnimationFrame(mon); else { monOn = false; last = 0; } };
      /* 只在動畫進行時量（不常駐一個每幀跑的迴圈，省電也不搶影格） */
      function kick(ms) { if (lite) return; monTo = Math.max(monTo, performance.now() + ms + 80); if (!monOn) { monOn = true; last = 0; requestAnimationFrame(mon); } }
      addEventListener("pointerup", () => kick(700), true);
      window.__nqMotion = { lite: () => lite, reset() { lite = false; slow = 0; D.classList.remove("nq-lite"); try { localStorage.removeItem("nq:lite"); } catch (e) {} } }; }
    window.__nqLook = openLook; window.__nqSetLook = (o) => { o = o || {}; const c = o.custom; Object.assign(LOOK, o); if (c) LOOK.custom = { ...DEF.custom, ...LOOK.custom, ...c }; if (LOOK.auto === "daily") LOOK.auto = "off"; saveLook(false); }; window.__nqLookGet = () => ({ ...LOOK }); window.__nqLookNow = () => { const st = curSty(); const dk = st.sc ? st.sc === "dark" : sysDark.matches; const sy = st.id === "system" && dk; return { id: st.id, dark: dk, d: sy ? st.dd : st.d, s: sy ? st.ds : st.s, i: sy ? st.di : st.i, sub: sy ? "" : (st.sub || ""), acc: st.acc || "" }; };
    /* 設定面板最上面的入口 */
    function drawBtn() { document.querySelectorAll(".nqLookBtn .sw").forEach((sw) => { const st = curSty(); sw.innerHTML = [st.d, st.s, "var(--nqA)"].map((c) => `<i style="background:${c}"></i>`).join(""); });
      document.querySelectorAll(".nqLookBtn small").forEach((s2) => { s2.textContent = curSty().n + (LOOK.auto === "daynight" ? "（日夜自動）" : LOOK.auto === "daily" ? "（每天換）" : "") + "・" + (LAY.find((l) => l[0] === LOOK.lay)?.[1] || "標準") + "・" + (LOOK.hand === "left" ? "左手" : "右手"); }); }
    const lookBtn = () => { const sh = [...document.querySelectorAll('aside:is(._sheet_1471r_1,._sheet_1m6kt_7,._sheet_r2n8g_11)')].find((a) => a.querySelector("h2")?.textContent.trim() === "設定"); if (!sh || sh.querySelector(".nqLookBtn")) return;
      const q2 = sh.querySelector("#nqSetQ"), bd = q2?.parentElement || sh.querySelector('._body_1471r_31'); if (!bd) return; const b = document.createElement("button"); b.type = "button"; b.className = "nqLookBtn";
      b.innerHTML = `<span class="sw"></span><span><b>外觀與排版</b><small></small></span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>`;
      b.addEventListener("click", () => openLook(b)); if (q2) q2.after(b); else bd.prepend(b); drawBtn(); };
    (window.__nqSettingsUI ||= []).push(lookBtn);
    applyLook(false); pullLook(); document.addEventListener("visibilitychange", () => { if (!document.hidden) pullLook(); }); }

  /* ══════════ 第三階段：頁面搜尋、版本紀錄、安靜批改、弱點地圖、變形題、講義並排 ══════════ */
  { const E3 = () => window.__hnqEditor?.(); const nbId = () => window.__hnqLib?.()?.get?.()?.currentId || "x";
    const getS = async () => { const s2 = await window.claude?.use?.("sample"); if (!s2?.json) throw new Error("這裡不能使用 Claude"); return s2; };
    const pgSig = (pg) => { const st = pg.strokes || []; let n = 0; for (const x of st) n += x.points?.length || 0; return st.length + ":" + n + ":" + (pg.paper?.template?.blocks || []).length; };
    const hasInk = (pg) => (pg.strokes || []).length > 0 || (pg.paper?.template?.blocks || []).length > 0;
    const jpg = (pg, px = 1200) => window.__hnqPageImg?.(pg, px, "image/jpeg", 0.82);
    const blkText = (pg) => (pg.paper?.template?.blocks || []).map((b) => b.text || "").join(" ");
    const ago = (t) => { const d = (Date.now() - t) / 1000; return d < 60 ? "剛剛" : d < 3600 ? Math.round(d / 60) + " 分鐘前" : d < 86400 ? Math.round(d / 3600) + " 小時前" : new Date(t).toLocaleDateString("zh-TW", { month: "numeric", day: "numeric" }) + " " + new Date(t).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false }); };
    const sheet = (id, title) => { const el = document.createElement("div"); el.id = id; el.className = "nq3"; el.innerHTML = `<div class="veil"></div><div class="sh"><div class="hd"><i class="grip"></i><b>${title}</b><small></small><button class="x" aria-label="關閉"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m7 7 10 10M17 7 7 17"/></svg></button></div><div class="bd"></div></div>`;
      document.body.appendChild(el); ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "wheel"].forEach((t) => el.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
      const api = { el, bd: el.querySelector(".bd"), sm: el.querySelector(".hd small"), open() { el.classList.add("on"); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("show"))); }, close() { el.classList.remove("show"); setTimeout(() => { if (!el.classList.contains("show")) el.classList.remove("on"); }, 600); } };
      el.querySelector(".veil").onclick = api.close; el.querySelector(".x").onclick = api.close; return api; };

    /* 1. 頁面層級的手寫搜尋：AI 讀過的頁面記下關鍵詞，頁面總覽可以搜 */
    let PX = { id: null, m: {} }; const pxKey = (id) => "nq:pidx:" + id;
    const pxLoad = (id) => { if (PX.id === id) return PX.m; let m = {}; try { m = JSON.parse(localStorage.getItem(pxKey(id)) || "{}"); } catch (e) {} PX = { id, m }; return m; };
    const pxSave = () => { try { localStorage.setItem(pxKey(PX.id), JSON.stringify(PX.m)); } catch (e) {} const id = PX.id, m = PX.m; dbInit().then((ok) => ok && dbDoc("nq-pidx-" + id).set({ m, at: Date.now() }).catch(() => {})); };
    window.__nqPageIndexLoad = async () => { const id = nbId(); pxLoad(id); if (!(await dbInit())) return; try { const sn = await dbDoc("nq-pidx-" + id).get(); if (sn.exists) { const r = sn.data()?.m || {}; for (const k in r) if (!PX.m[k] || (r[k].t || 0) > (PX.m[k].t || 0)) PX.m[k] = r[k]; try { localStorage.setItem(pxKey(id), JSON.stringify(PX.m)); } catch (e) {} } } catch (e) {} };
    window.__nqPageMatch = (pg, q) => { const m = pxLoad(nbId()), x = m[pg.id]; const hay = ((pg.title || "") + " " + blkText(pg) + " " + (x ? x.kw + " " + x.sum : "")).toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w)); };
    window.__nqPageIndexInfo = () => { const e = E3(); if (!e) return ""; const m = pxLoad(nbId()); const P = e.doc.pages.filter(hasInk); const left = P.filter((pg) => m[pg.id]?.sig !== pgSig(pg)).length; return left ? `還有 ${left} 頁沒讀過，按「AI 讀頁面」。` : ""; };
    window.__nqIndexPages = async (prog) => { const e = E3(); if (!e) return; const id = nbId(); pxLoad(id); const todo = e.doc.pages.filter((pg) => hasInk(pg) && PX.m[pg.id]?.sig !== pgSig(pg)).slice(0, 12);
      if (!todo.length) { toast("每一頁都讀過了"); return; } let s2; try { s2 = await getS(); } catch (er) { toast("這裡不能用 AI"); return; } let k = 0;
      for (const pg of todo) { prog?.(++k, todo.length); try { const img = await jpg(pg, 1000); const out = await s2.json('這是一頁手寫筆記（可能有講義圖片）。只回 JSON：{"kw":"15 到 30 個關鍵詞，空白分隔：手寫的公式名稱、物理量、定理、題目主題、英文術語、題號","sum":"一句 20 字內的摘要"}', { images: [img], modelTier: "quick" });
          PX.m[pg.id] = { sig: pgSig(pg), kw: String(out?.kw || "").slice(0, 400), sum: String(out?.sum || "").slice(0, 60), t: Date.now() }; } catch (er) { console.warn(er); } }
      pxSave(); toast(`讀好 ${k} 頁，可以搜尋了`); };

    /* 2. 頁面版本紀錄：每頁改動後每 3 分鐘留一份，最多 12 份，存在這台裝置（IndexedDB）；可以預覽、還原（還原也能復原） */
    let idb = null; const IDB = () => idb || (idb = new Promise((ok, no) => { try { const r = indexedDB.open("nq-hist", 1); r.onupgradeneeded = () => r.result.createObjectStore("snaps"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } }));
    const hGet = async (pid) => { try { const db = await IDB(); return await new Promise((ok) => { const r = db.transaction("snaps").objectStore("snaps").get(pid); r.onsuccess = () => ok(r.result || []); r.onerror = () => ok([]); }); } catch (e) { return []; } };
    const hPut = async (pid, v) => { try { const db = await IDB(); await new Promise((ok) => { const tx = db.transaction("snaps", "readwrite"); tx.objectStore("snaps").put(v, pid); tx.oncomplete = ok; tx.onerror = ok; }); } catch (e) {} };
    const lastSig = new Map(), lastSnap = new Map(); const clone = (pg) => JSON.parse(JSON.stringify({ strokes: pg.strokes || [], paper: pg.paper || {}, width: pg.width, height: pg.height }));
    const snap = async (pg, force) => { const sg = pgSig(pg); if (!force && lastSig.get(pg.id) === sg) return; lastSig.set(pg.id, sg); if (!hasInk(pg)) return; const now = Date.now(); if (!force && now - (lastSnap.get(pg.id) || 0) < 180000) return;
      const L = await hGet(pg.id); if (L.length && L[L.length - 1].sig === sg) { lastSnap.set(pg.id, now); return; } L.push({ t: now, sig: sg, ...clone(pg) }); while (L.length > 12) L.shift(); lastSnap.set(pg.id, now); await hPut(pg.id, L); };
    setInterval(() => { const e = E3(); if (!e || document.hidden) return; const i0 = Math.max(0, e.pageIndex); for (const pg of e.doc.pages.slice(Math.max(0, i0 - 1), i0 + 2)) snap(pg); }, 20000);
    addEventListener("pagehide", () => { const e = E3(); if (e) for (const pg of e.doc.pages) snap(pg); });
    const HS = sheet("nqHist", "版本紀錄");
    window.__nqHistory = async (pid) => { const e = E3(); if (!e) return; const pg = e.doc.page(pid || e.currentPageId); if (!pg) return; await snap(pg); const L = (await hGet(pid)).slice().reverse(); HS.sm.textContent = L.length ? `${L.length} 個版本・存在這台裝置` : "";
      HS.bd.innerHTML = L.length ? "" : `<div class="empty nqEmpty"><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5M12 8v4.2l3 1.8"/></svg><b>這頁還沒有舊版本</b><p>寫了東西之後，每 3 分鐘會自動留一份。</p></div>`;
      L.forEach((v, k) => { const c = document.createElement("div"); c.className = "vc"; c.style.animationDelay = Math.min(0.3, k * 0.03) + "s"; const th = window.__nqThumb?.({ ...pg, ...v }, 130); if (th) c.appendChild(th);
        const lb = document.createElement("div"); lb.className = "lb"; lb.innerHTML = `<b>${k === 0 ? "最新" : ago(v.t)}</b><small>${(v.strokes || []).length} 筆</small>`; c.appendChild(lb);
        const rb = document.createElement("button"); rb.type = "button"; rb.textContent = "還原這版"; rb.onclick = () => { const e2 = E3(); const P = e2.doc.pages; const cur = P.find((x) => x.id === pid); if (!cur) return; snap(cur, true);
          const strokes = (v.strokes || []).map((st) => ({ ...st, pageId: pid })); e2.doc.commit({ kind: "pages", before: P, after: P.map((x) => (x.id === pid ? { ...x, strokes, paper: v.paper || x.paper } : x)) }); HS.close(); toast("已還原，按復原可以取消"); };
        c.appendChild(rb); HS.bd.appendChild(c); }); HS.open(); };

    /* 3. 安靜批改：開著的時候，停筆 20 秒 AI 默默看一眼，只在旁邊亮一個小記號；點記號才看提示 */
    const QK = "nq:quiet"; let qOn = store.get(QK) === "1", qTimer = 0, qBusy = false, qLast = 0, qSig = "", qPend = null;
    const QG = document.createElement("button"); QG.id = "nqQG"; QG.type = "button"; QG.innerHTML = `<i></i><span></span>`; document.body.appendChild(QG); ["pointerdown", "pointerup", "touchstart"].forEach((t) => QG.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
    const qLog = (r) => { let L = []; try { L = JSON.parse(store.get("nq:qglog") || "[]"); } catch (e) {} L.push(r); store.set("nq:qglog", JSON.stringify(L.slice(-300))); };
    const qHide = () => { QG.classList.remove("on", "open"); };
    QG.onclick = () => { if (!QG.classList.contains("on")) return; if (QG.classList.contains("open")) { QG.classList.remove("open"); qPlace(); window.__nqQuietLog?.(); return; } QG.classList.add("open"); qPlace(); };
    const qPlace = () => { const e = E3(); if (!qPend || !e) return; const G = geo(qPend.pid); if (!G) { qHide(); return; } const [X, Y] = G.toS(qPend.x, qPend.y); const ow = QG.classList.contains("open") ? Math.min(340, innerWidth * 0.8) : 30; QG.style.left = clamp(X + 10, 8, innerWidth - ow - 8) + "px"; QG.style.top = clamp(Y - 14, 60, innerHeight - 60) + "px"; };
    const qCheck = async () => { const e = E3(); if (!qOn || !e || qBusy || document.hidden || root.classList.contains("nq-exam")) return; const pid = curPid(); const pg = e.doc.page(pid); if (!pg || !(pg.strokes || []).length) return; const sg = pgSig(pg); if (sg === qSig) return;
      if (Date.now() - qLast < 45000) { clearTimeout(qTimer); qTimer = setTimeout(qCheck, 45000 - (Date.now() - qLast)); return; } const day = new Date().toDateString(); const cnt = JSON.parse(store.get("nq:qgday") || "{}"); if ((cnt[day] || 0) >= 60) return;
      qBusy = true; qLast = Date.now(); qSig = sg; { let bx = 0, by = 0; for (const s3 of (pg.strokes || []).slice(-6)) for (const p of s3.points || []) { if (p.x > bx) bx = p.x; if (!by || p.y < by) by = p.y; } qPend = { pid, x: bx, y: by }; QG.dataset.s = "busy"; QG.querySelector("span").textContent = "正在看…"; qPlace(); QG.classList.remove("open"); QG.classList.add("on"); } store.set("nq:qgday", JSON.stringify({ [day]: (cnt[day] || 0) + 1 }));
      try { const s2 = await getS(); const it = MODE === "quiz" || !card.hidden ? items[i] : null; const img = await jpg(pg, 1200);
        const out = await s2.json(`你是安靜的批改老師。看這一頁學生正在寫的作答${it ? "，題目是：\n" + String(it.q).slice(0, 1200) + (it.a ? "\n（參考答案，不要透露：" + String(it.a).slice(0, 600) + "）" : "") : ""}。\n只看最新寫的那一段計算或推導。只回 JSON：{"state":"ok|wrong|unsure|blank","step":"錯的那一步在寫什麼（12 字內，ok 時空字串）","hint":"一句提示（30 字內，不要給答案或數值）","topic":"這段在用的觀念或題型（8 字內）"}`, { images: [img], modelTier: "quick" });
        const st = ["ok", "wrong", "unsure", "blank"].includes(out?.state) ? out.state : "unsure"; if (st === "blank") { qHide(); qBusy = false; return; }
        const pg2 = E3()?.doc.page(pid); let bx = 0, by = 0; for (const s3 of (pg2?.strokes || []).slice(-6)) for (const p of s3.points || []) { if (p.x > bx) bx = p.x; if (!by || p.y < by) by = p.y; }
        qPend = { pid, x: bx, y: by }; QG.dataset.s = st; const line = Math.max(1, Math.round(by / (pg2?.paper?.spacing || 28)) + 1), pno = (E3()?.doc?.pages || []).findIndex((p3) => p3.id === pid) + 1;
        QG.querySelector("span").textContent = st === "ok" ? "目前看起來沒問題" + (out.topic ? "・" + out.topic : "") : `第 ${line} 行・` + (out.step ? out.step + "：" : "") + (out.hint || "再檢查一下這一步");
        if (st !== "ok") qNote({ t: Date.now(), nb: nbId(), pid, page: pno, line, st, step: String(out.step || "").slice(0, 24), hint: String(out.hint || "").slice(0, 60), topic: String(out.topic || "").slice(0, 16) });
        qLog({ t: Date.now(), topic: String(out.topic || "").slice(0, 16), ok: st === "ok", sub: window.__hnqLib?.()?.get?.()?.index?.notebooks?.find((n) => n.id === nbId())?.subjectId || "" });
        qPlace(); QG.classList.remove("open"); QG.classList.add("on"); if (st !== "ok") try { navigator.vibrate?.(10); } catch (e2) {} } catch (er) { console.warn("安靜批改", er); qHide(); toast("安靜批改失敗：" + String(er?.message || er).slice(0, 20)); } qBusy = false; };
    /* 觸發改成看頁面有沒有變：每 2 秒比對目前這頁的筆跡，停筆滿 20 秒才看（不靠筆事件的目標，S Pen 抬筆的目標常常不是 canvas） */
    let qSeen = "", qChg = 0, qPid = "";
    setInterval(() => { if (!qOn) return; const e = E3(); if (!e) return; const pid = curPid(), pg = e.doc.page(pid); if (!pg) return; const sg = pgSig(pg);
      if (pid !== qPid) { qPid = pid; qSeen = sg; qChg = 0; return; }
      if (sg !== qSeen) { qSeen = sg; qChg = Date.now(); if (QG.classList.contains("on") && QG.dataset.s === "ok") qHide(); return; }
      if (root.classList.contains("nq-inking") || qBusy || !qChg) return; if (Date.now() - qChg >= 20000 && sg !== qSig) { qChg = 0; qCheck(); } }, 2000);
    setInterval(() => { if (QG.classList.contains("on")) qPlace(); }, 300);
    window.__nqQuiet = (on) => { if (on === undefined) return qOn; qOn = !!on; store.set(QK, qOn ? "1" : "0"); if (!qOn) { clearTimeout(qTimer); qHide(); } qSeen = ""; qPid = ""; qSig = ""; toast(qOn ? "已開：停筆 20 秒會看一次" : "已關閉安靜批改"); return qOn; };
    window.__nqQuietCheck = () => { qLast = 0; qSig = ""; return qCheck(); };

    /* 4. 弱點地圖：錯題本＋安靜批改的紀錄，依觀念算出弱點；點一格可以出變形題 */
    const WK = sheet("nqWk", "弱點地圖"); let wkSub = "";
    /* 安靜批改紀錄：每次提醒都記下來（哪一本、第幾頁、第幾行、提示），可以回看今天所有提醒，點一下跳回那裡 */
    const QL = sheet("nqQL", "安靜批改紀錄"); const qNotes = () => { try { return JSON.parse(store.get("nq:qgnotes") || "[]"); } catch (e) { return []; } };
    const qNote = (n) => { const L = qNotes(); L.unshift(n); store.set("nq:qgnotes", JSON.stringify(L.slice(0, 120))); };
    window.__nqQuietLog = () => { const L = qNotes(), nbs = window.__hnqLib?.()?.get?.()?.index?.notebooks || []; const title = (id) => nbs.find((n) => n.id === id)?.title || "筆記本";
      const today = new Date().toDateString(); const T = L.filter((n) => new Date(n.t).toDateString() === today), O = L.filter((n) => new Date(n.t).toDateString() !== today).slice(0, 30);
      const row = (n, k) => `<button type="button" class="ql" data-k="${k}"><i class="${n.st === "wrong" ? "w" : "u"}"></i><span><b>${escH(n.step || n.topic || "再檢查一下")}</b><small>${escH(title(n.nb))}・第 ${n.page || "?"} 頁・第 ${n.line} 行・${new Date(n.t).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit" })}</small><em>${escH(n.hint)}</em></span></button>`;
      QL.sm.textContent = T.length ? `今天 ${T.length} 則` : "";
      QL.bd.innerHTML = L.length ? (T.length ? `<h4 class="qh">今天</h4>` + T.map((n) => row(n, L.indexOf(n))).join("") : "") + (O.length ? `<h4 class="qh">更早</h4>` + O.map((n) => row(n, L.indexOf(n))).join("") : "")
        : `<div class="empty nqEmpty"><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 9.5 17 19 7.5"/><circle cx="19" cy="18" r="2.2" fill="currentColor" stroke="none"/></svg><b>還沒有提醒</b><p>開啟安靜批改後，寫錯或不確定的地方會記在這裡，可以回來一則一則看。</p>${window.__nqQuiet?.() ? "" : `<button type="button" class="pri" data-quiet="1">開啟安靜批改</button>`}</div>`;
      QL.bd.onclick = async (ev) => { if (ev.target.closest("[data-quiet]")) { window.__nqQuiet?.(true); QL.close(); return; } const b2 = ev.target.closest(".ql"); if (!b2) return; const n = L[+b2.dataset.k]; if (!n) return; QL.close();
        if (n.nb && n.nb !== nbId() && window.__hnqOpen) { await window.__hnqOpen(n.nb); await new Promise((r) => setTimeout(r, 450)); } const e = E3(); const k = (e?.doc?.pages || []).findIndex((p3) => p3.id === n.pid); if (k >= 0) e.goToPage(k); };
      QL.open(); };
    const weakData = () => { const M = window.__hnqMistakes?.()?.get?.() || []; let G = []; try { G = JSON.parse(store.get("nq:qglog") || "[]"); } catch (e) {} const subs = window.__hnqLib?.()?.get?.()?.index?.subjects || []; const sName = (id) => subs.find((x) => x.id === id)?.name || id || "";
      const T = new Map(); const add = (sub, topic, w, note, kind) => { topic = String(topic || "").trim(); if (!topic) return; const k = sub + "｜" + topic; const o = T.get(k) || { sub, topic, score: 0, wrong: 0, ok: 0, due: 0, notes: [] }; o.score += w; if (kind === "w") o.wrong++; if (kind === "o") o.ok++; if (kind === "d") o.due++; if (note) o.notes.push(note); T.set(k, o); };
      for (const m of M) { if (m.mastered) { add(m.subject || "", m.topic, -0.5, "", "o"); continue; } const due = m.due && new Date(m.due).getTime() <= Date.now(); add(m.subject || "", m.topic, 3 - Math.min(2, m.streak || 0) + (due ? 1 : 0), m.note, due ? "d" : "w"); }
      for (const g of G.slice(-200)) add(sName(g.sub), g.topic, g.ok ? -0.4 : 1.2, "", g.ok ? "o" : "w");
      return [...T.values()].sort((a, b) => b.score - a.score); };
    window.__nqWeak = () => { const D = weakData(); const subs = [...new Set(D.map((d) => d.sub).filter(Boolean))]; if (wkSub && !subs.includes(wkSub)) wkSub = "";
      const show2 = D.filter((d) => !wkSub || d.sub === wkSub); const mx = Math.max(1, ...show2.map((d) => d.score)); WK.sm.textContent = D.length ? `${D.length} 個觀念` : "";
      WK.bd.innerHTML = (subs.length > 1 ? `<div class="chips">${["", ...subs].map((x) => `<button data-s="${escH(x)}" class="${x === wkSub ? "on" : ""}">${x ? escH(x) : "全部"}</button>`).join("")}</div>` : "") +
        (show2.length ? `<div class="wg">${show2.map((d, k) => { const r = clamp(d.score / mx, 0, 1); const hue = Math.round(130 - 125 * r); return `<button class="wt" data-k="${k}" style="--h:${hue};--a:${(0.18 + r * 0.5).toFixed(2)};animation-delay:${Math.min(0.35, k * 0.025)}s"><b>${escH(d.topic)}</b><small>${d.sub ? escH(d.sub) + "・" : ""}${d.wrong ? "錯 " + d.wrong : ""}${d.due ? (d.wrong ? "・" : "") + "到期 " + d.due : ""}${!d.wrong && !d.due ? "掌握中" : ""}</small></button>`; }).join("")}</div><p class="tip">越紅越需要加強。點一格：出 3 題變形題到題目卡。</p>`
          : `<div class="empty nqEmpty"><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg><b>還沒有弱點資料</b><p>用套索圈錯題按「加入錯題本」，或開啟安靜批改，寫錯的觀念就會出現在這裡。</p>${window.__nqQuiet?.() ? "" : `<button type="button" class="pri" data-quiet="1">開啟安靜批改</button>`}</div>`);
      WK.bd.onclick = (ev) => { if (ev.target.closest("[data-quiet]")) { window.__nqQuiet?.(true); WK.close(); toast?.("安靜批改已開啟：寫完停一下，就會在旁邊標出可能的錯"); return; } const c = ev.target.closest("[data-s]"); if (c) { wkSub = c.dataset.s; window.__nqWeak(); return; } const t = ev.target.closest(".wt"); if (!t) return; const d = show2[+t.dataset.k]; if (!d) return; WK.close(); window.__nqVariants(d.topic, d.notes, d.sub); };
      WK.open(); };

    /* 5. 錯題變形題：同一個觀念，換數字、換情境、換問法，加進題目卡 */
    window.__nqVariants = async (topic, notes = [], sub = "") => { toast("正在出變形題…"); try { const s2 = await getS();
      const out = await s2.json(`你是${sub || "物理與工程數學"}家教。學生在「${topic}」這個觀念常出錯${notes.length ? "，錯誤紀錄：\n- " + notes.slice(0, 6).join("\n- ").slice(0, 1500) : ""}。\n出 3 題「錯題變形題」：觀念相同，但換數字、換情境、換問法（例如反過來求、加一個條件），專門針對上面的錯誤設陷阱。數值要驗算過。只回 JSON：{"items":[{"tag":"題型（最多 12 字）","q":"題目（繁體中文，數學用一般文字，例如 v^2、√）","a":"答案與簡短詳解，最後一句點出這題的陷阱"}]}`, {});
      const add = (out?.items || []).filter((x) => x && x.q).slice(0, 5).map((x) => ({ tag: "變形・" + String(x.tag || topic).slice(0, 16), q: String(x.q).slice(0, 1200), a: String(x.a || "").slice(0, 2000) }));
      if (!add.length) throw new Error("沒有產生題目"); items.splice(i + 1, 0, ...add); store.set(key + ":extra", JSON.stringify(items.filter((x) => x.tag?.startsWith("練習・") || x.tag?.startsWith("變形・")))); card.hidden = false; dir = 1; i = Math.min(i + 1, items.length - 1); show(); setMin(false); toast(`加入 ${add.length} 題變形題`);
    } catch (er) { toast("出題失敗：" + String(er?.message || er).slice(0, 30)); } };

    /* 6. 講義並排＋講義對齊：右邊開一本講義（任何一本筆記本），可以跟著筆記翻頁，按「對照」讓 AI 比對講義和筆記 */
    const SD = document.createElement("div"); SD.id = "nqSide"; SD.innerHTML = `<div class="rz"></div><div class="hd"><select aria-label="選講義"></select><button data-s="x" class="x" aria-label="關閉"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m7 7 10 10M17 7 7 17"/></svg></button></div>
      <div class="nv"><button data-s="p" aria-label="上一頁">‹</button><span class="pn">–</span><button data-s="n" aria-label="下一頁">›</button><button data-s="f" class="fl" title="筆記翻頁時講義跟著翻">跟著翻頁</button><button data-s="c" class="cmp">AI 對照</button></div>
      <div class="pv"><img alt=""></div><div class="ai" hidden></div>`;
    document.body.appendChild(SD); ["pointerdown", "pointermove", "pointerup", "touchstart", "touchmove", "wheel"].forEach((t) => SD.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
    const SS = { nb: null, pages: [], k: 0, follow: false, off: 0, url: null, w: +(store.get("nq:sideW") || 0) || 0 }; const sel = SD.querySelector("select"), im = SD.querySelector(".pv img"), pn = SD.querySelector(".pn"), aiBox = SD.querySelector(".ai");
    const sdW = () => { const w = clamp(SS.w || Math.round(innerWidth * 0.42), 280, innerWidth - 40); SD.style.width = w + "px"; root.style.setProperty("--nqSideW", w + "px"); };
    const sdFit = () => { const on = SD.classList.contains("on") && innerWidth >= 900; if (on === root.classList.contains("nq-side-push")) return;
      setTimeout(() => { if ((SD.classList.contains("on") && innerWidth >= 900) !== on) return; root.classList.toggle("nq-side-push", on); }, 0); };
    const sdShow = async () => { const pg = SS.pages[SS.k]; pn.textContent = SS.pages.length ? `${SS.k + 1} / ${SS.pages.length}` : "–"; if (!pg) { im.removeAttribute("src"); return; } const my = (SS.tok = (SS.tok || 0) + 1);
      SD.classList.add("ld"); try { await window.__hnqFn?.([pg]); const b = await window.__hnqPageImg(pg, 1500, "image/jpeg", 0.85); if (my !== SS.tok) return; SD.classList.remove("ld"); if (!b) return; if (SS.url) URL.revokeObjectURL(SS.url); SS.url = URL.createObjectURL(b); im.src = SS.url; SD.querySelector(".pv").scrollTop = 0; anim(im, [{ opacity: 0.4 }, { opacity: 1 }], { k: 0.5 }); } catch (e) { SD.classList.remove("ld"); console.warn(e); } };
    const sdLoad = async (id) => { SS.nb = id; store.set("nq:sideNb", id); SS.pages = (await window.__hnqLoadNb?.(id)) || []; SS.k = clamp(SS.k, 0, Math.max(0, SS.pages.length - 1)); aiBox.hidden = true; sdShow(); };
    const sdFill = () => { const L2 = window.__hnqLib?.()?.get?.(); const nbs = (L2?.index?.notebooks || []).filter((n) => !n.trashedAt).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)); sel.innerHTML = nbs.map((n) => `<option value="${n.id}">${escH(n.title)}${n.id === L2.currentId ? "（這本）" : ""}</option>`).join(""); return nbs; };
    sel.onchange = () => { SS.k = 0; sdLoad(sel.value); };
    SD.addEventListener("click", (ev) => { const a = ev.target.closest("[data-s]")?.dataset.s; if (!a) return;
      if (a === "x") window.__nqSide(false); else if (a === "p" || a === "n") { SS.k = clamp(SS.k + (a === "n" ? 1 : -1), 0, Math.max(0, SS.pages.length - 1)); if (SS.follow) SS.off = SS.k - Math.max(0, E3()?.pageIndex || 0); sdShow(); }
      else if (a === "f") { SS.follow = !SS.follow; SS.off = SS.k - Math.max(0, E3()?.pageIndex || 0); ev.target.classList.toggle("on", SS.follow); toast(SS.follow ? "講義會跟著筆記翻頁" : "講義不跟著翻"); }
      else if (a === "c") compare(); });
    async function compare() { const e = E3(); const note = e?.doc.page(curPid()), ho = SS.pages[SS.k]; if (!note || !ho) return; aiBox.hidden = false; aiBox.textContent = "AI 正在對照講義和筆記…"; aiBox.classList.add("wait");
      try { const s2 = await getS(); await window.__hnqFn?.([ho, note]); const [a, b] = await Promise.all([jpg(ho, 1300), jpg(note, 1300)]);
        const out = await s2.json('第一張是講義頁，第二張是我的手寫筆記。請對照後只回 JSON：{"miss":["講義有、但我筆記漏掉的重點（最多 4 條，每條 25 字內）"],"wrong":["我筆記寫錯或和講義不一致的地方（最多 3 條，每條 30 字內）"],"add":"建議補進筆記的一句話（40 字內）","match":"這頁筆記對應講義的哪一段（15 字內）"}', { images: [a, b] });
        const li = (L3) => (Array.isArray(L3) && L3.length ? `<ul>${L3.slice(0, 4).map((x) => `<li>${escH(String(x))}</li>`).join("")}</ul>` : "<p>沒有</p>");
        aiBox.classList.remove("wait"); aiBox.innerHTML = `${out?.match ? `<p class="m">對應：${escH(out.match)}</p>` : ""}<h4>漏掉的重點</h4>${li(out?.miss)}<h4>不一致</h4>${li(out?.wrong)}${out?.add ? `<h4>建議補一句</h4><p>${escH(out.add)}</p>` : ""}`; anim(aiBox, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }]);
      } catch (er) { aiBox.classList.remove("wait"); aiBox.textContent = "對照失敗：" + String(er?.message || er).slice(0, 40); } }
    setInterval(() => { if (!SS.follow || !SD.classList.contains("on")) return; const k = clamp(Math.max(0, E3()?.pageIndex || 0) + SS.off, 0, Math.max(0, SS.pages.length - 1)); if (k !== SS.k) { SS.k = k; sdShow(); } }, 500);
    { let rz = null; const h = SD.querySelector(".rz"); h.addEventListener("pointerdown", (e) => { rz = { x: e.clientX, w: SD.offsetWidth }; try { h.setPointerCapture(e.pointerId); } catch (e2) {} });
      h.addEventListener("pointermove", (e) => { if (!rz) return; SS.w = clamp(rz.w - (e.clientX - rz.x), 280, innerWidth - 40); sdW(); }); h.addEventListener("pointerup", () => { if (rz) store.set("nq:sideW", String(Math.round(SS.w))); rz = null; }); }
    window.__nqSide = async (on) => { if (on === undefined) on = !SD.classList.contains("on"); if (!on) { SD.classList.remove("on"); root.classList.remove("nq-side"); sdFit(); return; }
      const nbs = sdFill(); if (!nbs.length) return; const pref = store.get("nq:sideNb"); const L2 = window.__hnqLib?.()?.get?.();
      const pick = nbs.find((n) => n.id === pref) || nbs.find((n) => n.id !== L2?.currentId && /講義|handout|slide|ppt|pdf/i.test(n.title)) || nbs.find((n) => n.id !== L2?.currentId) || nbs[0]; sel.value = pick.id; sdW(); SD.classList.add("on"); root.classList.add("nq-side"); sdFit(); await sdLoad(pick.id); };
    addEventListener("resize", () => SD.classList.contains("on") && sdW());
  }

  /* 第二批 12：工具列設定用拖曳把手排序（取代每列的上移／下移小按鈕） */
  { const ROWQ = '._barRow_1471r_173';
    const addGrips = () => { document.querySelectorAll(ROWQ).forEach((row) => { if (row.querySelector(".nqRGrip") || !row.querySelector('button[aria-label$="往前"]')) return; const g = document.createElement("span"); g.className = "nqRGrip"; g.setAttribute("aria-hidden", "true");
      g.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><circle cx="9" cy="7" r="1.5"/><circle cx="15" cy="7" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="17" r="1.5"/><circle cx="15" cy="17" r="1.5"/></svg>`; row.prepend(g); }); };
    let gT = 0; new MutationObserver(() => { if (gT) return; gT = requestAnimationFrame(() => { gT = 0; if (document.querySelector(ROWQ)) addGrips(); }); }).observe(document.body, { childList: true, subtree: true });
    let D = null; const labOf = (r) => r.querySelector(":scope > span:not(.nqRGrip)")?.textContent; const rowOf = (lab) => [...document.querySelectorAll(ROWQ)].find((r) => labOf(r) === lab);
    document.addEventListener("pointerdown", (e) => { const g = e.target.closest?.(".nqRGrip"); if (!g) return; e.preventDefault(); e.stopPropagation(); const row = g.closest(ROWQ);
      D = { lab: labOf(row), y0: e.clientY, h: row.getBoundingClientRect().height + 6, moved: 0, id: e.pointerId }; row.classList.add("nqDrag"); try { g.setPointerCapture(e.pointerId); } catch (e2) {} }, true);
    document.addEventListener("pointermove", (e) => { if (!D || e.pointerId !== D.id) return; e.preventDefault(); const want = Math.round((e.clientY - D.y0) / D.h); let row = rowOf(D.lab);
      while (row && want !== D.moved) { const dir = want > D.moved ? 1 : -1; const b2 = row.querySelector(`button[aria-label$="${dir > 0 ? "往後" : "往前"}"]`); if (!b2 || b2.disabled) break; b2.click(); D.moved += dir; try { navigator.vibrate?.(5); } catch (e2) {} row = rowOf(D.lab); }
      const y = e.clientY; requestAnimationFrame(() => { if (!D) return; const r2 = rowOf(D.lab); if (!r2) return; document.querySelectorAll(ROWQ).forEach((x) => { x.classList.toggle("nqDrag", x === r2); if (x !== r2) x.style.translate = ""; }); r2.style.translate = `0 ${Math.max(-D.h, Math.min(D.h, y - D.y0 - D.moved * D.h))}px`; }); }, true);
    const endD = (e) => { if (!D || (e && e.pointerId !== D.id)) return; const r2 = rowOf(D.lab); D = null; if (r2) { r2.style.translate = ""; r2.classList.remove("nqDrag"); } };
    document.addEventListener("pointerup", endD, true); document.addEventListener("pointercancel", endD, true); }

  /* 第五批：手指模式、減少動態（系統設定或手動）、S Pen 懸停提示、第一次使用的三步提示 */
  { const ls = (k) => { try { return localStorage.getItem(k) === "1"; } catch (e) { return false; } };
    window.__nqPrefs = () => { root.classList.toggle("nq-finger", matchMedia("(pointer: coarse)").matches); root.classList.toggle("nq-calm", ls("nq:calm") || matchMedia("(prefers-reduced-motion: reduce)").matches); };
    window.__nqPrefs(); try { matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", window.__nqPrefs); } catch (e) {}
    /* S Pen 懸停：筆尖停在按鈕上方 0.35 秒就顯示名稱 */
    const tip = document.createElement("div"); tip.id = "nqHov"; document.body.appendChild(tip); let hT = 0, hEl = null;
    const hide = () => { clearTimeout(hT); hEl = null; tip.classList.remove("on"); };
    addEventListener("pointerover", (e) => { if (e.pointerType !== "pen" || e.buttons) return; const b2 = e.target.closest?.("button[aria-label],[role=button][aria-label],button[title]"); if (!b2 || b2 === hEl) return; hide(); hEl = b2;
      hT = setTimeout(() => { if (hEl !== b2 || !b2.isConnected) return; const lab = b2.getAttribute("aria-label") || b2.title; if (!lab) return; tip.textContent = lab; const r = b2.getBoundingClientRect(); tip.classList.add("on");
        const tw = tip.offsetWidth, below = r.top < 60; tip.style.left = Math.round(Math.min(innerWidth - tw - 8, Math.max(8, r.left + r.width / 2 - tw / 2))) + "px"; tip.style.top = Math.round(below ? r.bottom + 8 : r.top - 36) + "px"; }, 350); }, true);
    addEventListener("pointerout", (e) => { if (e.pointerType === "pen" && hEl && !hEl.contains(e.relatedTarget)) hide(); }, true);
    addEventListener("pointerdown", hide, true);
    /* 第一次使用：三個藏起來的好用操作，可以跳過，之後不再出現 */
    const OK = "nq:onboard1"; if (!ls(OK)) setTimeout(() => { if (ls(OK) || document.hidden) return; const steps = [["手指長按題目卡", "把題目貼到筆記頁上，直接在下面作答"], ["畫完停住半秒", "變成標準的直線、圓、方形"]]; let i = 0;
      const ob = document.createElement("div"); ob.id = "nqOnb"; document.body.appendChild(ob);
      const draw = () => { const [t, d] = steps[i]; ob.innerHTML = `<small>${i + 1} / ${steps.length}</small><b>${t}</b><p>${d}</p><div><button type="button" data-a="skip">跳過</button><button type="button" class="pri" data-a="next">${i < steps.length - 1 ? "下一個" : "開始使用"}</button></div>`; ob.classList.remove("in"); void ob.offsetWidth; ob.classList.add("in"); };
      const done = () => { try { localStorage.setItem(OK, "1"); } catch (e) {} ob.classList.add("out"); setTimeout(() => ob.remove(), 300); };
      ob.addEventListener("click", (e) => { const a = e.target.closest("button")?.dataset.a; if (a === "skip") done(); else if (a === "next") { if (++i >= steps.length) done(); else draw(); } });
      ["pointerdown", "touchstart"].forEach((t) => ob.addEventListener(t, (e) => e.stopPropagation(), { passive: true })); draw(); }, 2500); }

  /* 全域搜尋：一個輸入框找指令、筆記本、這本的頁面內容、設定（AI 球選單「搜尋」或 Ctrl+K） */
  { const FD = document.createElement("div"); FD.id = "nqFind"; FD.innerHTML = `<div class="vl"></div><div class="bx"><div class="in"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg><input type="search" placeholder="搜尋頁面內容、筆記本、設定或指令" enterkeyhint="search"><button type="button" class="x" aria-label="關閉"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m7 7 10 10M17 7 7 17"/></svg></button></div><div class="rs"></div></div>`;
    document.body.appendChild(FD); const IN = FD.querySelector("input"), RS = FD.querySelector(".rs"); let sel = 0, rows = [];
    ["pointerdown", "pointerup", "touchstart", "wheel"].forEach((t) => FD.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
    const clickNav = (lab) => () => q(`button[aria-label="${lab}"]`)?.click();
    const CMDS = () => [["新增頁面", clickNav("新增頁面")], ["筆記庫", clickNav("筆記庫")], ["設定", clickNav("設定")], ["外觀與排版", () => window.__nqLook?.()], ["計算機", clickNav("計算機")], ["紙張與格線", clickNav("紙張")], ["插入圖片", clickNav("插入圖片")], ["框選截圖", () => window.__nqSnip?.()], ["印章", clickNav("印章")], ["複習面板", clickNav("複習")], ["匯出 PDF", clickNav("匯出 PDF")],
      ["頁面總覽", () => window.__nqPages?.()], ["弱點地圖", () => window.__nqWeak?.()], 
      ["插入表格", () => window.__nqInsert?.table?.()], ["插入座標軸", () => window.__nqInsert?.axes?.()], ["問 AI", () => setAI(true)], ["版本紀錄", () => window.__nqHistory?.()], ["存成圖片", () => window.__nqPageImage?.()], ["直尺", () => window.__nqToolbox?.("ruler")], ["手寫轉文字", () => window.__nqToolbox?.("text")]];
    const SETS = ["工具列", "筆", "螢光筆", "橡皮擦", "手勢", "紙張", "形狀", "每週筆記本", "手指模式", "減少動態", "常數", "行事曆"];
    const norm = (t) => String(t || "").toLowerCase();
    function search() { const v = IN.value.trim(), w = norm(v).split(/\s+/).filter(Boolean); const has = (t) => w.every((x) => norm(t).includes(x)); rows = [];
      const add = (g, t, sub, run) => rows.push({ g, t, sub, run });
      if (!w.length) { CMDS().slice(0, 8).forEach(([t, run]) => add("指令", t, "", run)); }
      else {
        const e = window.__hnqEditor?.(); (e?.doc?.pages || []).forEach((pg, k) => { if (has(pg.title || "") || window.__nqPageMatch?.(pg, v)) add("這本的頁面", `第 ${k + 1} 頁${pg.title ? "・" + pg.title : ""}`, "跳到這一頁", () => e.goToPage(k)); });
        const L0 = window.__hnqLib?.()?.get?.(), L2 = L0?.index || L0; const subs = new Map((L2?.subjects || []).map((x) => [x.id, x.name]));
        (L2?.notebooks || []).filter((n) => !n.trashedAt).forEach((n) => { const meta = [n.title, n.description, n.folder, subs.get(n.subjectId), ...(n.ai?.keywords || []), n.ai?.summary].join(" "); if (has(meta)) add("筆記本", n.title || "未命名筆記本", [subs.get(n.subjectId), n.folder].filter(Boolean).join("・") || "打開", () => window.__hnqOpen?.(n.id)); });
        CMDS().forEach(([t, run]) => { if (has(t)) add("指令", t, "", run); });
        SETS.forEach((t) => { if (has(t)) add("設定", t, "打開設定並篩選", () => { clickNav("設定")(); setTimeout(() => { const i2 = q("#nqSetQ input"); if (i2) { i2.value = t; i2.dispatchEvent(new Event("input", { bubbles: true })); } }, 350); }); });
        if (!rows.length) add("問 AI", `問 AI：「${v.slice(0, 30)}」`, "沒有找到，直接問 Claude", () => { setAI(true); setTimeout(() => fillAsk?.(v, false), 260); }); }
      sel = 0; let g0 = null; RS.innerHTML = rows.slice(0, 40).map((r, k) => `${r.g !== g0 ? `<h4>${escH((g0 = r.g))}</h4>` : ""}<button type="button" data-k="${k}" class="${k === 0 ? "on" : ""}"><b>${escH(r.t)}</b>${r.sub ? `<small>${escH(r.sub)}</small>` : ""}</button>`).join(""); }
    const run = (k) => { const r = rows[k]; if (!r) return; close(); setTimeout(() => r.run(), 120); };
    RS.addEventListener("click", (e) => { const b2 = e.target.closest("[data-k]"); if (b2) run(+b2.dataset.k); });
    IN.addEventListener("input", search);
    IN.addEventListener("keydown", (e) => { const n = Math.min(rows.length, 40); if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + n) % Math.max(1, n); RS.querySelectorAll("[data-k]").forEach((b2) => b2.classList.toggle("on", +b2.dataset.k === sel)); RS.querySelector(".on")?.scrollIntoView({ block: "nearest" }); }
      else if (e.key === "Enter") { e.preventDefault(); run(sel); } else if (e.key === "Escape") close(); });
    const open = () => { FD.classList.add("on"); IN.value = ""; search(); setTimeout(() => IN.focus(), 60); };
    const close = () => { FD.classList.remove("on"); IN.blur(); };
    FD.querySelector(".x").onclick = close; FD.querySelector(".vl").onclick = close;
    window.__nqFind = (on) => (on === false ? close() : open());
    addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); FD.classList.contains("on") ? close() : open(); } }); }

  /* 頁碼條：按住左下角的頁碼左右（或上下）拖，浮出那一頁的縮圖和書籤名稱，放開就跳過去 */
  { const PV = document.createElement("div"); PV.id = "nqScrub"; PV.innerHTML = `<div class="im"></div><b></b><i><s></s></i>`; document.body.appendChild(PV); let SC = null;
    const E = () => window.__hnqEditor?.();
    document.addEventListener("pointerdown", (e) => { const c = e.target.closest?.('._count_a0upv_23'); if (!c) return; const ed2 = E(); const n = ed2?.doc?.pages?.length || 0; if (n < 2) return;
      SC = { id: e.pointerId, x0: e.clientX, y0: e.clientY, k0: Math.max(0, ed2.pageIndex), k: -1, n, on: false, el: c }; }, true);
    document.addEventListener("pointermove", (e) => { if (!SC || e.pointerId !== SC.id) return; const dx = e.clientX - SC.x0, dy = SC.y0 - e.clientY, dd = Math.abs(dx) > Math.abs(dy) ? dx : dy;
      if (!SC.on) { if (Math.abs(dd) < 8) return; SC.on = true; try { SC.el.setPointerCapture?.(e.pointerId); } catch (e2) {} PV.classList.add("on"); }
      e.preventDefault(); e.stopPropagation(); const step = Math.max(10, Math.min(40, 260 / SC.n)); const k = clamp(SC.k0 + Math.round(dd / step), 0, SC.n - 1); if (k === SC.k) return; SC.k = k;
      const pg = E()?.doc?.pages?.[k]; if (!pg) return; const im = PV.querySelector(".im"); im.innerHTML = ""; try { const cv = window.__nqThumb?.(pg, 110); if (cv) im.appendChild(cv); } catch (e2) {}
      PV.querySelector("b").textContent = `第 ${k + 1} / ${SC.n} 頁${pg.title ? "・" + pg.title : ""}`; PV.querySelector("s").style.width = ((k + 1) / SC.n) * 100 + "%";
      const r = SC.el.getBoundingClientRect(); PV.style.left = Math.round(Math.max(8, r.left)) + "px"; PV.style.bottom = Math.round(innerHeight - r.top + 10) + "px"; try { navigator.vibrate?.(4); } catch (e2) {} }, true);
    const end = (e) => { if (!SC || (e && e.pointerId !== SC.id)) return; const s2 = SC; SC = null; PV.classList.remove("on"); if (s2.on) { e?.preventDefault?.(); e?.stopPropagation?.(); if (s2.k >= 0 && s2.k !== s2.k0) E()?.goToPage?.(s2.k); const kill = (ev) => { ev.stopPropagation(); ev.preventDefault(); }; addEventListener("click", kill, { capture: true, once: true }); setTimeout(() => removeEventListener("click", kill, true), 300); } };
    document.addEventListener("pointerup", end, true); document.addEventListener("pointercancel", end, true); }

  /* 工具列往下拉＝叫出搜尋；半螢幕時工具列只留常用的，其他收進「更多」 */
  { let pd = null; document.addEventListener("pointerdown", (e) => { const nav = e.target.closest?.('nav[aria-label="工具列"]'); if (!nav || e.pointerType === "pen" || (nav.dataset.side && nav.dataset.side !== "top")) return; pd = { id: e.pointerId, x: e.clientX, y: e.clientY }; }, true);
    document.addEventListener("pointermove", (e) => { if (!pd || e.pointerId !== pd.id) return; const dy = e.clientY - pd.y, dx = Math.abs(e.clientX - pd.x); if (dx > 40) { pd = null; return; } if (dy > 70) { pd = null; try { navigator.vibrate?.(8); } catch (e2) {} window.__nqFind?.(); } }, true);
    const pend = () => (pd = null); document.addEventListener("pointerup", pend, true); document.addEventListener("pointercancel", pend, true);
    const MORE = ["形狀", "框選截圖", "印章", "紙張", "計算機", "複習", "設定"]; const mb = document.createElement("button"); mb.type = "button"; mb.id = "nqMore"; mb.className = "ib"; mb.setAttribute("aria-label", "更多工具");
    mb.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><circle cx="5.5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18.5" cy="12" r="1.8"/></svg>`;
    const mm = document.createElement("div"); mm.id = "nqMoreM"; document.body.appendChild(mm); ["pointerdown", "pointerup", "touchstart"].forEach((t) => mm.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
    const closeM = () => mm.classList.remove("on");
    mb.onclick = (e) => { e.stopPropagation(); if (mm.classList.contains("on")) return closeM(); const items = MORE.map((l) => q(`nav[aria-label="工具列"] button[aria-label="${l}"]`)).filter(Boolean);
      mm.innerHTML = items.map((b2) => `<button type="button" data-l="${b2.getAttribute("aria-label")}">${b2.innerHTML}<span>${b2.getAttribute("aria-label")}</span></button>`).join("") + (window.__nqMoreExtra || []).map(([k, l, ic]) => `<button type="button" data-l="${k}">${ic}<span>${l}</span></button>`).join("") + `<button type="button" data-l="__find"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg><span>搜尋</span></button>`; { const st = mm.querySelector('[data-l="設定"]'); if (st) { st.classList.add("sep"); mm.appendChild(st); } }
      const r = mb.getBoundingClientRect(); mm.style.top = Math.round(r.bottom + 8) + "px"; { const w = mm.offsetWidth || 190; mm.style.left = Math.round(Math.min(innerWidth - w - 10, Math.max(8, r.right - w))) + "px"; } mm.classList.add("on"); };
    mm.addEventListener("click", (e) => { const b2 = e.target.closest("[data-l]"); if (!b2) return; closeM(); const l = b2.dataset.l; if (l === "__find") return window.__nqFind?.(); if (l.startsWith("__")) return (window.__nqMoreExtra || []).find((x) => x[0] === l)?.[3]?.(); root.classList.add("nq-moreopen"); q(`nav[aria-label="工具列"] button[aria-label="${l}"]`)?.click(); setTimeout(() => root.classList.remove("nq-moreopen"), 400); });
    document.addEventListener("pointerdown", (e) => { if (mm.classList.contains("on") && !e.target.closest?.("#nqMoreM,#nqMore")) closeM(); }, true);
    const ensure = () => { const nav = q('nav[aria-label="工具列"]'); if (!nav) return; if (!nav.contains(mb)) { const last = nav.querySelector('button[aria-label="收起工具列"]'); last ? nav.insertBefore(mb, last) : nav.appendChild(mb); } if (seen !== nav) { seen = nav; new MutationObserver(mark).observe(nav, { attributes: true, attributeFilter: ["aria-pressed"], subtree: true }); mark(); } };
    let seen = null; const dots = mb.innerHTML; let cur = ""; const mark = () => { const a = MORE.map((l) => q(`nav[aria-label="工具列"] button[aria-label="${l}"][aria-pressed="true"]`)).find(x => x && !x.getClientRects().length), k = a ? a.getAttribute("aria-label") + a.innerHTML : ""; if (k === cur) return; cur = k; mb.innerHTML = a ? a.querySelector("svg").outerHTML : dots; mb.toggleAttribute("data-use", !!a); mb.title = a ? "正在用：" + a.getAttribute("aria-label") : "更多工具"; };
    { const st = document.createElement("style"); st.textContent = "#nqMore[data-use]{opacity:1!important;color:var(--gdLn,var(--acc,#0a84ff))!important;background:var(--gdP,var(--acc-soft,rgba(127,127,127,.14)))!important;box-shadow:inset 0 0 0 1.5px var(--gdLn,var(--acc,#0a84ff))!important;border-radius:14px}"; document.head.appendChild(st); }
    { let k = 0; const early = () => { ensure(); if (!seen && k++ < 200) setTimeout(early, 50); }; early(); } /* 工具列一出現就放進去；以前要等 0.6～1.5 秒才長出來，整條工具列會跳一下 */
    setInterval(ensure, 1500); setTimeout(ensure, 600); }

  /* ══ 框選截圖（12/11）：工具列「框選截圖」、AI 球選單、搜尋或 Ctrl/⌘+Shift+S。
     筆或手指拖曳框出範圍（可拉角落調整、拖框內移動、框外重拉），然後：複製、存圖片（能分享就開分享面板）、貼到頁面（原尺寸，可再拖曳縮放）、問 AI。
     截的是螢幕上看到的紙、講義圖片和筆跡（不含按鈕和浮動面板）。進入時橡皮擦、筆都不會碰到頁面。 ══ */
  { const ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><circle cx="12" cy="12" r="3"/></svg>';
    const S2 = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    const OV = document.createElement("div"); OV.id = "nqSnap"; OV.setAttribute("role", "dialog"); OV.setAttribute("aria-label", "框選截圖");
    OV.innerHTML = `<div class="dim"></div><div class="sel"><span class="sz"></span><i class="h" data-h="nw"></i><i class="h" data-h="ne"></i><i class="h" data-h="sw"></i><i class="h" data-h="se"></i></div>`
      + `<div class="tip"><span>用筆或手指拖曳，框出要截圖的範圍</span><button type="button" data-a="x">取消</button></div>`
      + `<div class="bar"><span class="act">`
      + `<button type="button" data-a="copy" title="複製圖片">${S2('<rect x="8" y="8" width="12" height="12" rx="2.2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>')}<span class="lb">複製</span></button>`
      + `<button type="button" data-a="save" title="存成圖片或分享">${S2('<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>')}<span class="lb">存圖片</span></button>`
      + `<button type="button" data-a="paste" title="貼到目前頁面，可再移動縮放">${S2('<rect x="5" y="5" width="14" height="15" rx="2.2"/><path d="M9 3.5h6v3H9zM9 12h6M12 9v6"/>')}<span class="lb">貼到頁面</span></button>`
      + `<button type="button" data-a="ask" class="pri" title="把這塊給 AI 看">${S2('<path d="M12 3.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5z"/>')}<span class="lb">問 AI</span></button>`
      + `<i class="sep"></i><button type="button" data-a="x" aria-label="取消">${S2('<path d="m7 7 10 10M17 7 7 17"/>')}</button></span>`
      + `<span class="ask"><input type="text" enterkeyhint="send" placeholder="想問什麼？不打字直接送出＝幫我解這題"><button type="button" data-a="send" class="pri">送出</button><button type="button" data-a="back" aria-label="返回">${S2('<path d="M15 5.5 8.5 12l6.5 6.5"/>')}</button></span></div>`;
    document.body.appendChild(OV);
    const SEL = OV.querySelector(".sel"), SZ = OV.querySelector(".sz"), BAR = OV.querySelector(".bar"), INP = BAR.querySelector("input");
    let R = null, op = null, on = false, busy = false;
    const vw = () => innerWidth, vh = () => innerHeight;
    const norm = (a, b) => ({ x: Math.max(0, Math.min(a.x, b.x)), y: Math.max(0, Math.min(a.y, b.y)), w: Math.min(vw(), Math.max(a.x, b.x)) - Math.max(0, Math.min(a.x, b.x)), h: Math.min(vh(), Math.max(a.y, b.y)) - Math.max(0, Math.min(a.y, b.y)) });
    const paint = () => { OV.classList.toggle("has", !!R); if (!R) return; Object.assign(SEL.style, { left: R.x + "px", top: R.y + "px", width: R.w + "px", height: R.h + "px" }); SZ.textContent = `${Math.round(R.w)} × ${Math.round(R.h)}`; SZ.style.top = R.y < 30 ? "6px" : "-26px"; SZ.style.left = R.y < 30 ? "6px" : "0"; placeBar(); };
    /* 動作列：框的下方，放不下就上方，再不行就放框裡面的底部 */
    const placeBar = () => { if (!R || OV.classList.contains("drag")) return; const bw = Math.min(BAR.offsetWidth || 380, vw() - 16), bh = BAR.offsetHeight || 52; let top = R.y + R.h + 12, below = true;
      if (top + bh > vh() - 8) { top = R.y - 12 - bh; below = false; } if (top < 8) { top = Math.min(vh() - bh - 8, R.y + R.h - bh - 10); }
      const left = clamp(R.x + R.w / 2 - bw / 2, 8, Math.max(8, vw() - bw - 8)); Object.assign(BAR.style, { left: left + "px", top: top + "px" });
      BAR.style.setProperty("--ox", clamp(R.x + R.w / 2 - left, 0, bw) + "px"); BAR.style.setProperty("--oy", below ? "0" : "100%"); };
    const growBar = () => { if (RM) return; BAR.animate([{ transform: "scale(.6)" }, { transform: "scale(1.03)", offset: 0.6 }, { transform: "none" }], { duration: 300, easing: "cubic-bezier(.28,.4,.1,1)" }); };
    const open = () => { if (on) return; if (!window.__hnqEditor?.()) { toast("這裡不能截圖"); return; } try { window.__nqRadial?.(false); } catch (e) {} on = true; R = null; busy = false; BAR.classList.remove("asking"); INP.value = ""; ((b) => OV.style.setProperty("--tb", (b && b.width > b.height && b.top < 200 ? b.bottom + 12 : 0) + "px"))(document.querySelector('nav[aria-label="工具列"]')?.getBoundingClientRect()), OV.classList.add("on"); OV.classList.remove("has", "drag"); paint();
      if (!RM) OV.querySelector(".tip").animate([{ transform: "translate(0,-14px) scale(.9)" }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.28,.4,.1,1)" }); };
    const close = () => { if (!on) return; on = false; op = null; R = null; OV.classList.remove("on", "has", "drag"); BAR.classList.remove("asking"); try { INP.blur(); } catch (e) {} };
    window.__nqSnip = (v) => (v === false ? close() : on ? close() : open()); window.__nqSnipOpen = () => on;

    /* 拖曳：框外＝重新框、角落＝調整大小、框內＝移動 */
    const inR = (x, y) => R && x > R.x && x < R.x + R.w && y > R.y && y < R.y + R.h;
    OV.addEventListener("pointerdown", (e) => { if (e.target.closest(".bar,.tip")) return; e.preventDefault(); e.stopPropagation(); if (op || busy) return;
      const p = { x: e.clientX, y: e.clientY }; const hd = e.target.closest(".h");
      if (hd && R) { const k = hd.dataset.h; const fx = k.includes("w") ? R.x + R.w : R.x, fy = k.includes("n") ? R.y + R.h : R.y; op = { id: e.pointerId, kind: "new", a: { x: fx, y: fy } }; }
      else if (inR(p.x, p.y)) op = { id: e.pointerId, kind: "move", p, r0: { ...R } };
      else { op = { id: e.pointerId, kind: "new", a: p }; R = { x: p.x, y: p.y, w: 0, h: 0 }; }
      BAR.classList.remove("asking"); OV.classList.add("drag"); try { OV.setPointerCapture(e.pointerId); } catch (e2) {} paint(); }, true);
    OV.addEventListener("pointermove", (e) => { if (!op || e.pointerId !== op.id) return; e.preventDefault();
      if (op.kind === "new") R = norm(op.a, { x: e.clientX, y: e.clientY });
      else { R = { ...op.r0, x: clamp(op.r0.x + e.clientX - op.p.x, 0, vw() - op.r0.w), y: clamp(op.r0.y + e.clientY - op.p.y, 0, vh() - op.r0.h) }; }
      paint(); }, true);
    const up = (e) => { if (!op || e.pointerId !== op.id) return; op = null; OV.classList.remove("drag"); if (R && (R.w < 12 || R.h < 12)) R = null; paint(); if (R) { placeBar(); growBar(); } };
    OV.addEventListener("pointerup", up, true); OV.addEventListener("pointercancel", up, true);
    ["touchstart", "touchmove", "wheel", "contextmenu"].forEach((t) => OV.addEventListener(t, (e) => { if (!e.target.closest?.(".bar input")) { if (t !== "touchstart" || !e.target.closest?.(".bar,.tip")) e.preventDefault(); } e.stopPropagation(); }, { passive: false }));
    addEventListener("resize", () => { if (on && R) { R = norm({ x: R.x, y: R.y }, { x: R.x + R.w, y: R.y + R.h }); if (R.w < 12 || R.h < 12) R = null; paint(); } });
    addEventListener("keydown", (e) => { if (on && e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); if (BAR.classList.contains("asking")) { BAR.classList.remove("asking"); placeBar(); } else close(); return; }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "s") { e.preventDefault(); window.__nqSnip(); } }, true);

    /* 截圖：把螢幕上的紙張層與筆跡層（各自照實際像素）裁出框起來的那塊 */
    const grab = (r, maxSide) => { const L2 = [...document.querySelectorAll("canvas.paper-layer, canvas.ink-layer")].filter((c) => c.width && c.offsetParent !== null);
      if (!L2.length) return null; const b0 = L2[0].getBoundingClientRect(); let k = L2[0].width / Math.max(1, b0.width); if (maxSide) k = Math.min(k, maxSide / Math.max(r.w, r.h));
      const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(r.w * k)); c.height = Math.max(1, Math.round(r.h * k)); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      g.imageSmoothingQuality = "high"; g.setTransform(k, 0, 0, k, -r.x * k, -r.y * k);
      for (const l of L2) { const b = l.getBoundingClientRect(); if (b.right < r.x || b.left > r.x + r.w || b.bottom < r.y || b.top > r.y + r.h) continue; g.drawImage(l, b.left, b.top, b.width, b.height); } return c; };
    const blobOf = (c, type = "image/png", q) => new Promise((res) => c.toBlob(res, type, q));
    const fname = () => { let t = "手寫筆記"; try { const L3 = window.__hnqLib?.()?.get?.(); const nb = L3?.index?.notebooks?.find((n) => n.id === L3.currentId); if (nb?.title) t = nb.title; } catch (e) {} const d = new Date(), p2 = (n) => String(n).padStart(2, "0");
      return `${t.replace(/[/\\:*?"<>|]/g, "_").slice(0, 40)}-截圖-${d.getMonth() + 1}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}.png`; };
    const pulse = () => { if (RM) return; SEL.animate([{ transform: "none" }, { transform: "scale(.97)", offset: 0.35 }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.28,.4,.1,1)" }); try { navigator.vibrate?.(10); } catch (e) {} };
    const act = async (a) => { if (!R || busy) return; const r = { ...R };
      if (a === "ask") { BAR.classList.add("asking"); placeBar(); setTimeout(() => { try { INP.focus({ preventScroll: true }); } catch (e) {} }, 60); return; }
      if (a === "back") { BAR.classList.remove("asking"); placeBar(); return; }
      busy = true; BAR.querySelectorAll("button").forEach((b) => (b.disabled = true)); pulse();
      try {
        if (a === "copy") { const c = grab(r); if (!c) throw new Error("no canvas"); const blob = await blobOf(c);
          try { if (!window.ClipboardItem || !navigator.clipboard?.write) throw new Error("no clipboard"); await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); toast("已複製截圖，可以貼到其他 App"); close(); }
          catch (er) { toast("這個檢視不能複製圖片，改用「存圖片」或「貼到頁面」"); } }
        else if (a === "save") { const c = grab(r); if (!c) throw new Error("no canvas"); const blob = await blobOf(c); const name = fname(); const file = new File([blob], name, { type: "image/png" });
          if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); close(); return; } catch (er) { if (er?.name === "AbortError") return; } }
          if (await window.__hnqDl?.(name, blob)) { toast("已存成圖片"); close(); } else if (!window.__hnqDl) toast("這個檢視不能存檔"); }
        else if (a === "paste") { if (!window.__nqInsertImg) { toast("這裡不能放圖片"); return; } const c = grab(r, 2000); if (!c) throw new Error("no canvas"); const blob = await blobOf(c); close(); await window.__nqInsertImg(new File([blob], "snip.png", { type: "image/png" }), { sr: r }); }
        else if (a === "send") { if (!window.__hnqAskSnip) { toast("這個檢視無法使用 Claude"); return; } const c = grab(r, 1600); if (!c) throw new Error("no canvas"); const blob = await blobOf(c, "image/jpeg", 0.92); const text = INP.value.trim();
          const st = window.__hnqAsk?.get?.(); if (!st?.available) { toast("這個檢視無法使用 Claude"); return; } if (!st.images) { toast("這個檢視無法把圖片傳給 Claude"); return; } if (st.busy) { toast("Claude 還在回答"); return; }
          close(); setAI(true); await window.__hnqAskSnip(blob, text); }
      } catch (er) { console.error("snip failed", er); toast("截圖失敗，請再試一次"); }
      finally { busy = false; BAR.querySelectorAll("button").forEach((b) => (b.disabled = false)); } };
    OV.addEventListener("click", (e) => { const b = e.target.closest("[data-a]"); if (!b) return; e.stopPropagation(); const a = b.dataset.a; if (a === "x") close(); else act(a); });
    INP.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); act("send"); } });

    /* 工具列按鈕：插入圖片旁邊 */
    const btn = document.createElement("button"); btn.type = "button"; btn.id = "nqSnapB"; btn.className = "ib"; btn.setAttribute("aria-label", "框選截圖"); btn.title = "框選截圖（Ctrl+Shift+S）"; btn.innerHTML = ICON;
    btn.addEventListener("click", (e) => { e.stopPropagation(); window.__nqSnip(); });
    const ensure = () => { const nav = q('nav[aria-label="工具列"]'); if (!nav) return; const ref = nav.querySelector('button[aria-label="插入圖片"]') || nav.querySelector('button[aria-label="紙張"]'); if (!ref) return; if (btn.parentNode !== ref.parentNode || btn.previousElementSibling !== ref) ref.after(btn); };
    setInterval(ensure, 1500); setTimeout(ensure, 700); }

}
