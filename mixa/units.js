/* 老師寫「500 g」「72 km/h」「27 °C」「π/6」時換成那張圖用的單位（12/23）。
   根因：共用的讀數字只取前面的數字、單位直接丟掉，500 g 就畫成 500 公斤、72 km/h 畫成 72 m/s。
   做法：在進元件之前統一換算一次。只動「數字＋認得的單位」的字串，而且只動下面列出的圖；
   電路類（kΩ、μF、mA）元件自己本來就會讀，不在這裡動。檢查：node mixa/test/units.js */
(function () {
  if (!window.SB || !SB.R) return;
  const T = {   /* 單位：[量, 換成標準單位的倍率] */
    g: ['mass', 1e-3], kg: ['mass', 1], mg: ['mass', 1e-6], '公斤': ['mass', 1], '公克': ['mass', 1e-3], '克': ['mass', 1e-3], t: ['mass', 1000], '噸': ['mass', 1000], '公噸': ['mass', 1000],
    mm: ['len', 1e-3], cm: ['len', .01], dm: ['len', .1], m: ['len', 1], km: ['len', 1000], '公分': ['len', .01], '公尺': ['len', 1], '公里': ['len', 1000], '公釐': ['len', 1e-3],
    ms: ['time', 1e-3], s: ['time', 1], sec: ['time', 1], min: ['time', 60], h: ['time', 3600], hr: ['time', 3600], '秒': ['time', 1], '分鐘': ['time', 60], '小時': ['time', 3600],
    'm/s': ['speed', 1], 'cm/s': ['speed', .01], 'km/s': ['speed', 1000], 'km/h': ['speed', 1 / 3.6], 'km/hr': ['speed', 1 / 3.6], kph: ['speed', 1 / 3.6], 'mph': ['speed', .44704], '公里/小時': ['speed', 1 / 3.6],
    'cm/s²': ['acc', .01], 'm/s²': ['acc', 1], 'rad/s': ['omega', 1], rpm: ['omega', Math.PI / 30], 'rev/s': ['omega', 2 * Math.PI],
    N: ['force', 1], kN: ['force', 1000], 'N/m': ['k', 1], 'N/cm': ['k', 100], 'N/mm': ['k', 1000], 'kN/m': ['k', 1000],
    'mm²': ['area', 1e-6], 'cm²': ['area', 1e-4], 'm²': ['area', 1], 'cm³': ['vol', 1e-6], cc: ['vol', 1e-6], mL: ['vol', 1e-6], ml: ['vol', 1e-6], L: ['vol', 1e-3], l: ['vol', 1e-3], '公升': ['vol', 1e-3], 'm³': ['vol', 1],
    'g/cm³': ['rho', 1000], 'g/mL': ['rho', 1000], 'kg/L': ['rho', 1000], 'kg/m³': ['rho', 1],
    C: ['q', 1], mC: ['q', 1e-3], 'μC': ['q', 1e-6], uC: ['q', 1e-6], nC: ['q', 1e-9], pC: ['q', 1e-12], nm: ['len', 1e-9], 'μm': ['len', 1e-6], um: ['len', 1e-6], 'Å': ['len', 1e-10], T: ['b', 1], mT: ['b', 1e-3], G: ['b', 1e-4],
    '°': ['ang', 1], deg: ['ang', 1], '度': ['ang', 1], rad: ['ang', 180 / Math.PI], M: ['conc', 1], mM: ['conc', 1e-3], 'mol/L': ['conc', 1],
    K: ['temp', 1, 0], '°C': ['temp', 1, 273.15], '℃': ['temp', 1, 273.15] };
  const L = s => s.split(' '), S = new Map(), add = (names, native) => L(names).forEach(n => S.set(n, native || {}));
  /* 用公斤、公尺、秒的力學圖 */
  add('incline inclined_plane ramp slope_block block_on_incline projectile projectile_motion projectiles parabolic_motion throw launch trajectory shm spring mass_spring oscillation oscillator harmonic simple_harmonic pendulum atwood atwood_machine pulley pulleys tension collision collision1d momentum elastic_collision inelastic_collision conservation_of_momentum carts circular circular_motion centripetal uniform_circular_motion centripetal_force motion kinematics motion_graphs vt_graph xt_graph uniform_acceleration energycons energy energy_conservation mechanical_energy conservation_of_energy kinetic_potential potential_energy roller_coaster rollercoaster skate_park');
  add('torque moment moment_of_force wrench turning_effect lever seesaw moments lever_arm forces free_body free_body_diagram force_diagram fbd freebody rolling buoyancy bernoulli doppler doppler_effect standing standing_wave travelling_wave traveling_wave waves_physics gauss ampere current_wire wire_field');
  /* 只換角度（π/6、0.5 rad） */
  const ANG = new Set(L('refraction snells_law snell_law snell total_internal_reflection critical_angle reflection law_of_reflection plane_mirror flat_mirror polarization polarizer polarisation malus malus_law triangle right_triangle trig unitcircle unit_circle vector vec vectors vector_add vector_sum'));
  add('ideal_gas gas gas_law gas_laws boyles_law charles_law kinetic_theory maxwell maxwell_boltzmann', { vol: 1e-3, keep: ['len', 'mass', 'speed', 'conc'] });
  add('optics lens mirror ray_diagram raydiagram optic light_rays magnifier', { len: .01, only: ['len'] });
  add('heating heating_curve cooling_curve latent_heat phase_change phase_changes', { mass: 1e-3, only: ['mass'] });
  add('ph ph_scale phscale acidity ph_value', { only: ['conc'] });
  add('emwave em_wave capacitor parallel_plate induction electromagnetic_induction faraday solenoid lorentz', { only: ['len', 'area', 'b', 'q', 'speed', 'time'] });
  /* 同一張圖裡不同的長度用不同單位（波長 nm、狹縫 mm、屏幕 m） */
  add('double_slit young two_source wave_interference interference single_slit diffraction single_slit_diffraction slit_diffraction', { only: ['len'], by: { lambda: 1e-9, wavelength: 1e-9, lam: 1e-9, d: 1e-3, a: 1e-3, w: 1e-3, slit: 1e-3, width: 1e-3 } });
  add('photoelectric photoelectric_effect', { only: ['len'], len: 1e-9 });
  add('titration titration_curve acid_base_titration ph_curve', { only: ['vol', 'conc'], vol: 1e-6 });
  add('pvcycle pv_diagram carnot carnot_cycle otto_cycle blackbody', { only: ['temp'] });
  const SKIP = /^(id|kind|label|title|cap|text|t0?ext|name|note|unit|units|xlabel|ylabel|style|color|say|desc|g)$/i, NUMU = /^([-+−]?(?:\d+\.?\d*|\.\d+)(?:\s*[×x*]\s*10\s*\^?\s*\{?\s*[-+−]?\d+\s*\}?|e[-+]?\d+)?)\s*([^\d\s.,+\-×*^=:：、].{0,9})$/;
  const PI = /^[-−]?\s*(?:\d+(?:\.\d+)?\s*[*·]?\s*)?(?:π|pi)\s*(?:\/\s*\d+(?:\.\d+)?)?\s*(?:rad)?$/i, clean = n => +n.toPrecision(10);
  const one = (key, v, N, angOnly) => { if (typeof v !== 'string' || SKIP.test(key)) return v; const s = v.trim();
    if (PI.test(s) && /ang|theta|θ|phi|φ|^th\d?$|^a\d?$/i.test(key)) { const m = s.replace(/−/g, '-').replace(/\s+|rad/gi, '').match(/^(-?)(\d+(?:\.\d+)?)?[*·]?(?:π|pi)(?:\/(\d+(?:\.\d+)?))?$/i); return m ? clean((m[1] ? -1 : 1) * (m[2] ? +m[2] : 1) * 180 / (m[3] ? +m[3] : 1)) : v; }
    const m = s.match(NUMU); if (!m) return v; const u = m[2].trim().replace(/µ/g, 'μ').replace(/([a-zA-Z])\^?\{?2\}?$/, '$1²').replace(/([a-zA-Z])\^?\{?3\}?$/, '$1³').replace(/^度C$/, '°C'), q = T[u]; if (!q) return v;
    if (angOnly ? q[0] !== 'ang' : N.only ? !N.only.includes(q[0]) : N.keep && N.keep.includes(q[0])) return v; if (q[0] === 'temp' && !/^(t|temp|temperature)\w{0,2}$/i.test(key)) return v; if (u === 'g' && /^a/i.test(key)) return N.only || angOnly ? v : clean(parseFloat(m[1].replace('−', '-')) * 9.8);   /* 加速度「2 g」 */
    const n = Number(m[1].replace(/−/g, '-').replace(/\s*[×x*]\s*10\s*\^?\s*\{?\s*/, 'e').replace(/[\s}]/g, '')); if (!isFinite(n)) return v; return clean(q[0] === 'temp' ? n + q[2] : n * q[1] / ((N.by && N.by[key]) || N[q[0]] || 1)); };
  const walk = (o, N, a, d, key) => Array.isArray(o) ? (d > 3 ? o : o.map(x => typeof x === 'string' ? one(key, x, N, a) : walk(x, N, a, d + 1, key))) : o && typeof o === 'object' ? (d > 3 ? o : Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v && typeof v === 'object' ? walk(v, N, a, d + 1, k) : one(k, v, N, a)]))) : o;
  SB._units = p => { if (!p || window.__units === false) return p; const k = String(p.kind || '').toLowerCase(), a = ANG.has(k), N = S.get(k); return a || N ? walk(p, N || {}, a, 0, '') : p; };
})();
