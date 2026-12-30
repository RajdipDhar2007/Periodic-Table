/* Core: shared helpers, storage, events, families and property scales. */
(PT => {
  'use strict';
  const U = PT.util = {
    clamp: (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
    lerp: (a, b, t) => a + (b - a) * t,
    smooth: t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); },
    ease: t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4),
    inOut: t => t < .5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2,
    rng(seed) { let a = seed * 2654435761 >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; },
    pick: (a, r = Math.random) => a[Math.floor(r() * a.length)],
    shuffle(a, r = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
    esc: s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),
    sup: n => String(n).replace(/[-+0-9]/g, c => ({ '-': '⁻', '+': '⁺' }[c] || '⁰¹²³⁴⁵⁶⁷⁸⁹'[c])),
    sub: n => String(n).replace(/\d/g, c => '₀₁₂₃₄₅₆₇₈₉'[c]),
    num(v, d = 4) {
      if (v == null || !isFinite(v)) return '–';
      const a = Math.abs(v); if (a === 0) return '0';
      if (a >= 1e7 || a < 1e-3) { const e = Math.floor(Math.log10(a)), m = +(v / 10 ** e).toPrecision(3); return `${m} × 10${U.sup(e)}`; }
      return (+v.toPrecision(d)).toLocaleString('en-US', { maximumFractionDigits: 6 });
    },
    halfLife(s) {
      if (s === -1) return 'Stable'; if (!s) return 'Unknown';
      const y = 31556952; const T = [[y, 'years'], [86400, 'days'], [3600, 'hours'], [60, 'minutes'], [1, 'seconds'], [1e-3, 'ms'], [1e-6, 'µs'], [1e-9, 'ns']];
      if (s >= 1e9 * y) return U.num(s / y / 1e9, 3) + ' billion years'; if (s >= 1e6 * y) return U.num(s / y / 1e6, 3) + ' million years';
      for (const [k, n] of T) if (s >= k) return U.num(s / k, 3) + ' ' + n;
      return U.num(s) + ' s';
    }
  };
  PT.$ = (q, r = document) => r.querySelector(q);
  PT.$$ = (q, r = document) => [...r.querySelectorAll(q)];

  // Tiny event bus
  const L = {}; PT.on = (e, f) => (L[e] = L[e] || []).push(f); PT.emit = (e, ...a) => (L[e] || []).forEach(f => f(...a));

  // Storage that never throws (private mode, file://)
  PT.store = {
    get(k, d) { try { const v = localStorage.getItem('pt3d-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('pt3d-' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };
  PT.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  PT.settings = Object.assign({ quality: 'auto', sound: false, motion: !PT.reduced }, PT.store.get('settings', {}));
  PT.saveSettings = () => PT.store.set('settings', PT.settings);

  PT.byZ = z => PT.DATA[z - 1];
  PT.bySym = Object.fromEntries(PT.DATA.map(e => [e.s, e]));
  PT.CATS = {
    'alkali-metal': ['Alkali metal', '#ff5a4f'], 'alkaline-earth-metal': ['Alkaline earth', '#ff9440'], 'transition-metal': ['Transition metal', '#4f8dff'],
    'post-transition-metal': ['Post-transition', '#2fc7c0'], metalloid: ['Metalloid', '#a5cf3f'], nonmetal: ['Nonmetal', '#35d07f'], halogen: ['Halogen', '#f7cf3d'],
    'noble-gas': ['Noble gas', '#a878ff'], lanthanide: ['Lanthanide', '#ff6fb5'], actinide: ['Actinide', '#d8487f']
  };
  PT.catName = e => PT.CATS[e.cat][0]; PT.catColor = e => PT.CATS[e.cat][1];
  PT.STATES = { Solid: '#6aa3ff', Liquid: '#3fd6a4', Gas: '#ff9a52', Unknown: '#5b6068' };
  PT.BLOCKS = { s: '#ff6b57', p: '#f2c443', d: '#4f8dff', f: '#3fd08a' };
  PT.ORIGINS = {
    bb: ['Big Bang', '#5fa8ff'], cr: ['Cosmic-ray fission', '#e36bd8'], lo: ['Dying low-mass stars', '#46cf86'], sn: ['Exploding massive stars', '#ffb03b'],
    wd: ['Exploding white dwarfs', '#c9d0dc'], ns: ['Merging neutron stars', '#a878ff'], dc: ['Radioactive decay', '#ff5a4f'], hu: ['Made by humans', '#7a828e']
  };
  PT.stateAt = (e, K) => {
    const c = K - 273.15;
    if (e.mp == null && e.bp == null) return e.z > 99 ? 'Unknown' : e.st;
    if (e.bp != null && c >= e.bp) return 'Gas'; if (e.mp != null && c >= e.mp) return 'Liquid';
    if (e.mp == null) return e.st; return 'Solid';
  };
  // Properties that can recolour the wall or drive the towers
  PT.PROPS = {
    m: { n: 'Atomic mass', u: 'u', why: 'Rises almost steadily: each step adds a proton and usually a neutron or two.' },
    en: { n: 'Electronegativity', u: 'Pauling', why: 'How hard an atom pulls on shared electrons. Climbs toward fluorine, top right.' },
    r: { n: 'Covalent radius', u: 'pm', why: 'Shrinks across a period as the nucleus pulls harder, grows down a group as shells are added.' },
    ie: { n: 'Ionization energy', u: 'eV', why: 'The price of removing one electron. Highest for the noble gases, lowest for the alkali metals.' },
    ea: { n: 'Electron affinity', u: 'eV', why: 'Energy released when an atom gains an electron. Chlorine gains the most.' },
    d: { n: 'Density', u: 'g/cm³', log: 1, why: 'Peaks at osmium and iridium. Gases are about ten thousand times lighter.' },
    mp: { n: 'Melting point', u: '°C', why: 'Tungsten is the last metal to melt. Carbon lasts even longer, then turns straight to gas.' },
    bp: { n: 'Boiling point', u: '°C', why: 'Tungsten and rhenium boil near 5,600 °C, about as hot as the surface of the Sun.' },
    tc: { n: 'Heat conduction', u: 'W/m·K', log: 1, why: 'Silver, copper and gold share loosely held electrons that carry heat fast.' },
    ec: { n: "In Earth's crust", u: 'mg/kg', log: 1, why: 'Oxygen and silicon make up about three quarters of the rock beneath you.' },
    pr: { n: 'Price', u: '$/kg', log: 1, why: 'Rough market prices. Rarity, difficulty of extraction and demand all count.' },
    yr: { n: 'Year discovered', u: '', why: 'Each new tool, from the battery to the spectroscope to the accelerator, brought a wave of elements.' }
  };
  PT.propVal = (e, k) => { const v = e[k]; return v == null || (k === 'en' && !v) ? null : v; };
  for (const k in PT.PROPS) {
    const P = PT.PROPS[k], v = PT.DATA.map(e => PT.propVal(e, k)).filter(x => x != null).sort((a, b) => a - b);
    P.min = v[0]; P.max = v[v.length - 1]; P.sorted = v; P.count = v.length;
    P.rank = x => { let i = 0; while (i < v.length && v[i] < x) i++; return v.length > 1 ? i / (v.length - 1) : 0; };
    P.norm = x => P.log ? (Math.log10(Math.max(x, 1e-13)) - Math.log10(Math.max(P.min, 1e-13))) / (Math.log10(P.max) - Math.log10(Math.max(P.min, 1e-13))) : (x - P.min) / (P.max - P.min);
  }
  PT.fmtProp = (e, k, unit = true) => {
    const v = PT.propVal(e, k); if (v == null) return '–';
    if (k === 'yr') return v <= -1000 || e.by === 'Ancient' ? 'Ancient' : v < 0 ? Math.abs(v) + ' BCE' : String(v);
    if (k === 'm') return U.num(v, 6) + (unit ? ' u' : '');
    const s = U.num(v, unit ? 5 : 3); return unit && PT.PROPS[k].u ? s + ' ' + (k === 'en' ? '' : PT.PROPS[k].u) : s;
  };
  // Heat scale: dark violet, magenta, orange, pale yellow (perceptually ordered)
  const H = [[48, 32, 118], [128, 40, 140], [212, 66, 104], [250, 134, 62], [252, 224, 134]];
  PT.heat = t => { t = U.clamp(t) * 4; const i = Math.min(3, Math.floor(t)), f = t - i; return '#' + H[i].map((c, j) => Math.round(c + (H[i + 1][j] - c) * f).toString(16).padStart(2, '0')).join(''); };
  // Approximate sRGB of a wavelength in nm
  PT.wave = w => {
    let r = 0, g = 0, b = 0;
    if (w < 440) { r = (440 - w) / 60; b = 1; } else if (w < 490) { g = (w - 440) / 50; b = 1; } else if (w < 510) { g = 1; b = (510 - w) / 20; } else if (w < 580) { r = (w - 510) / 70; g = 1; } else if (w < 645) { r = 1; g = (645 - w) / 65; } else r = 1;
    const f = w < 420 ? .35 + .65 * (w - 380) / 40 : w > 700 ? .3 + .7 * (780 - w) / 80 : 1;
    return [r, g, b].map(c => Math.round(255 * Math.pow(Math.max(0, c * f), .8)));
  };
  PT.isotopes = z => (PT._iso = PT._iso || PT.NUCLIDES.reduce((m, n) => { (m[n[0]] = m[n[0]] || []).push(n); return m; }, {}))[z] || [];
  PT.nuclide = (z, n) => PT.isotopes(z).find(i => i[1] === n);
  PT.mainIsotope = z => { const l = PT.isotopes(z); if (!l.length) return [z, PT.byZ(z).nn, 0, 0, 0]; return l.reduce((a, b) => b[4] > a[4] || (b[4] === a[4] && (a[2] === -1 ? 1e40 : a[2]) < (b[2] === -1 ? 1e40 : b[2])) ? b : a); };
  PT.decayName = d => ({ A: 'Alpha', 'B-': 'Beta minus', 'B+': 'Beta plus', EC: 'Electron capture', 'EC+B+': 'Electron capture / beta plus', SF: 'Spontaneous fission', P: 'Proton emission', N: 'Neutron emission', '2P': 'Two-proton emission', '2N': 'Two-neutron emission', '2B-': 'Double beta', '2EC': 'Double electron capture', '2B+': 'Double beta plus', IT: 'Gamma' }[d] || d || '');
  PT.daughter = (z, n, d) => ({ A: [z - 2, n - 2], 'B-': [z + 1, n - 1], 'B+': [z - 1, n + 1], EC: [z - 1, n + 1], 'EC+B+': [z - 1, n + 1], P: [z - 1, n], N: [z, n - 1], '2P': [z - 2, n], '2N': [z, n - 2], '2B-': [z + 2, n - 2], '2EC': [z - 2, n + 2], '2B+': [z - 2, n + 2], 'B-N': [z + 1, n - 2] }[d] || null);

  // Sound: small synthesized cues, off until the user turns them on
  let ac; const tone = (f, t, d, v, type = 'sine', to) => {
    const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); if (to) o.frequency.exponentialRampToValueAtTime(to, s + d);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .008); g.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + d + .02);
  };
  PT.sfx = n => {
    if (!PT.settings.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      ({ tap: () => tone(1500, 0, .05, .03), open: () => { tone(320, 0, .5, .05, 'sine', 760); tone(640, .05, .5, .025, 'sine', 1500); }, dive: () => tone(900, 0, .9, .06, 'sine', 90),
        good: () => [523, 659, 784].forEach((f, i) => tone(f, i * .07, .35, .06, 'triangle')), bad: () => tone(200, 0, .3, .06, 'triangle', 120),
        level: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, .6, .06, 'triangle')), geiger: () => tone(2600, 0, .012, .12, 'square'), pop: () => tone(180, 0, .18, .08, 'sine', 60) }[n] || (() => {}))();
    } catch (e) { /* audio unavailable */ }
  };
  PT.say = t => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.rate = .85; u.lang = 'en-GB'; speechSynthesis.speak(u); } catch (e) { /* speech unavailable */ } };
})(window.PT = window.PT || {});
