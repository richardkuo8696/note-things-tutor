/* 圖示庫（Tabler 5285＋Health Icons 782）：模型寫英文名字，引擎搜尋最像的一個。
   用 <script> 載入（沙盒網頁也能用），索引與分片都是用到才載。 */
(function () {
  const base = (document.currentScript && document.currentScript.src || '').replace(/icons\.js.*$/, 'icons/');
  let idx = null, pIdx = null; const shards = new Map(), waiters = new Map();
  window.ICON_SHARD = (k, d) => { shards.set(k, d); (waiters.get(k) || []).forEach(f => f(d)); waiters.delete(k); };
  const load = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const SYN = { water: 'droplet', liquid: 'droplet', drop: 'droplet', rain: 'cloud rain', earth: 'world', planet: 'planet', globe: 'world', gear: 'settings', cog: 'settings', computer: 'device desktop', pc: 'device desktop', laptop: 'device laptop', phone: 'device mobile', bicycle: 'bike', bike: 'bike', lightning: 'bolt', thunder: 'bolt', electricity: 'bolt', house: 'home', home: 'home', fire: 'flame', heat: 'flame', cold: 'snowflake', ice: 'snowflake', wind: 'wind', person: 'user', people: 'users', student: 'user', man: 'man', woman: 'woman', crowd: 'users', king: 'crown', emperor: 'crown', money: 'coin', cash: 'cash', coin: 'coin', bank: 'building bank', factory: 'building factory', city: 'building skyscraper', school: 'school', book: 'book', letter: 'mail', message: 'message', server: 'server', database: 'database', cloud: 'cloud', lock: 'lock', key: 'key', clock: 'clock', time: 'clock', car: 'car', truck: 'truck', ship: 'ship', boat: 'sailboat', plane: 'plane', airplane: 'plane', rocket: 'rocket', tree: 'tree', plant: 'plant', leaf: 'leaf', flower: 'flower', seed: 'seedling', mountain: 'mountain', volcano: 'volcano', sea: 'ripple', ocean: 'ripple', wave: 'wave sine', sound: 'volume', music: 'music', light: 'bulb', lamp: 'bulb', bulb: 'bulb', battery: 'battery', magnet: 'magnet', microscope: 'microscope', flask: 'flask', beaker: 'flask', test: 'test pipe', virus: 'virus', bacteria: 'virus', pill: 'pill', medicine: 'pill', brain: 'brain', eye: 'eye', ear: 'ear', hand: 'hand stop', heart: 'heart', lungs: 'lungs', dna: 'dna', shield: 'shield', sword: 'sword', flag: 'flag', map: 'map', chart: 'chart line', graph: 'chart line', check: 'check', cross: 'x', question: 'question mark', idea: 'bulb', warning: 'alert triangle', cup: 'cup', coffee: 'coffee', food: 'tools kitchen 2', bread: 'bread', meat: 'meat', egg: 'egg', fish: 'fish', dog: 'dog', cat: 'cat', bird: 'feather', bell: 'bell', shirt: 'shirt', clothes: 'shirt', soap: 'bottle', bottle: 'bottle', box: 'box', gift: 'gift', cart: 'shopping cart', store: 'building store', hospital: 'building hospital', church: 'building church', castle: 'building castle', bridge: 'building bridge', road: 'road', wheel: 'wheel', engine: 'engine', motor: 'engine', robot: 'robot', camera: 'camera', tv: 'device tv', satellite: 'satellite', telescope: 'telescope', star: 'star', moon: 'moon', sun: 'sun', thermometer: 'temperature', temperature: 'temperature', scale: 'scale', ruler: 'ruler', pencil: 'pencil', paper: 'file text', document: 'file text', contract: 'file certificate', law: 'gavel', court: 'gavel', vote: 'checkbox', crown: 'crown' };
  const STOP = new Set(['a', 'an', 'the', 'of', 'with', 'and', 'for', 'to', 'in', 'on', 'icon', 'simple']);
  const stem = w => w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('es') && /(ch|sh|x|s)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;
  const words = s => String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w && !STOP.has(w)).map(stem);
  function index() { return pIdx || (pIdx = load(base + 'index.js').then(() => { idx = window.ICON_INDEX.map(([i, e, c]) => ({ i, id: words(i.slice(3)), t: words(e + ' ' + c) })); })); }
  function score(e, q) {
    let s = 0, hit = 0, nameHit = false;
    for (const w of q) { let k = 0; if (e.id.includes(w)) k = 3; else if (e.t.includes(w)) k = 1.6; else if (w.length > 3 && e.id.some(n => n.startsWith(w))) k = 1.5;
      if (k) { s += k; hit++; if (k !== 1.6) nameHit = true; } }
    if (!nameHit) return 0;
    s -= 0.35 * e.id.filter(n => !q.includes(n)).length; if (e.id.includes('off') && !q.includes('off')) s -= 2;
    if (hit === q.length) s += 1.5; if (e.id.every(n => q.includes(n))) s += 1; return s;
  }
  async function data(id) {
    let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; const k = h % 48;
    if (!shards.has(k)) { const p = new Promise(r => { waiters.set(k, (waiters.get(k) || []).concat(r)); setTimeout(() => r(null), 4000); });   // 分片載不到也不能卡住播放
      if (!document.querySelector(`script[data-shard="${k}"]`)) { const s = document.createElement('script'); s.src = base + k + '.js'; s.dataset.shard = k; s.onerror = () => { (waiters.get(k) || []).forEach(f => f(null)); waiters.delete(k); s.remove(); }; document.head.appendChild(s); } await p; }
    if (!shards.has(k)) return null; const d = shards.get(k)[id]; return d ? Object.assign({ id }, d) : null;
  }
  window.ICONS = {
    async find(query) { await index(); const raw = String(query || '').toLowerCase().trim(); const q = words(SYN[raw] || SYN[stem(raw)] || raw); if (!q.length) return null; const min = Math.max(2.5, q.length * 1.15); let best = null, bs = 0;
      const exact = idx.find(e => e.i.startsWith('tb.') && e.id.join(' ') === q.join(' ')) || idx.find(e => e.id.join(' ') === q.join(' ')); if (exact) return data(exact.i);
      for (const e of idx) { const s = score(e, q); if (s >= min && s > bs) { bs = s; best = e; } }
      return best ? data(best.i) : null; },
    warm() { index(); }
  };
})();
