/* Game layer: XP, levels, daily quests, badges and the collection. Everything stays on this device. */
(PT => {
  'use strict';
  const U = PT.util, G = PT.game = {}, day = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const D = G.data = Object.assign({ xp: 0, seen: {}, days: [], badges: {}, best: {}, lessons: {}, stats: {}, q: null }, PT.store.get('game', {})), save = () => PT.store.set('game', D); G.save = save;
  const TITLES = ['Curious mind', 'Lab visitor', 'Sample keeper', 'Apprentice', 'Analyst', 'Spectroscopist', 'Crystallographer', 'Radiochemist', 'Element hunter', 'Quantum guide', 'Professor', 'Nobel laureate'];
  const need = G.need = l => Math.round(70 * Math.pow(l - 1, 1.55)); G.level = () => { let l = 1; while (D.xp >= need(l + 1)) l++; return l; }; G.title = (l = G.level()) => TITLES[Math.min(TITLES.length - 1, Math.floor((l - 1) / 2))]; G.progress = () => { const l = G.level(); return (D.xp - need(l)) / (need(l + 1) - need(l)); };
  G.pips = z => { const s = D.seen[z] || 0; let n = 0; for (let i = 0; i < 5; i++) if (s >> i & 1) n++; return n; }; G.has = (z, l) => !!((D.seen[z] || 0) >> l & 1);
  G.collected = () => Object.keys(D.seen).length; G.mastered = () => Object.keys(D.seen).filter(z => G.pips(z) >= 5).length;

  G.BADGES = {
    first: ['First contact', 'Open your first element'], ten: ['Shelf of ten', 'Open 10 elements'], half: ['Half the table', 'Open 59 elements'], all: ['Complete collection', 'Open all 118 elements'],
    dive: ['Down to the quarks', 'Take one element through all five scales'], dive10: ['Deep diver', 'Fully explore 10 elements'], noble: ['Noble company', 'Open every noble gas'], fam: ['Family tree', 'Open an element from all ten families'],
    melt: ['Meltdown', 'Melt a sample on the stage'], decay: ['Half-life', 'Watch a nucleus decay'], chain: ['Chain reaction', 'Follow a decay chain to a stable end'], chem: ['Molecular', 'View 10 molecules'], fire: ['Playing with fire', 'Test 5 elements in the flame'],
    quiz: ['Sharp eye', 'Score 8 or more in Find it'], perfect: ['Flawless', 'Finish any game with every answer right'], learn: ['Good student', 'Finish 3 lessons'], grad: ['Graduate', 'Finish every lesson'], week: ['Regular', 'Learn on 7 different days']
  };
  G.badge = k => { if (D.badges[k]) return; D.badges[k] = Date.now(); save(); PT.emit('badge', k); G.add(25, null, true); };
  G.add = (n, why, quiet) => { const a = G.level(); D.xp += n; save(); const b = G.level(); PT.emit('xp', n, why, quiet); if (b > a) PT.emit('levelup', b); };
  G.stat = (k, n = 1) => { D.stats[k] = (D.stats[k] || 0) + n; save(); quest(k, n); return D.stats[k]; };
  // A set of distinct things (molecules seen, flames tested)
  G.uniq = (k, v) => { const s = D['u_' + k] = D['u_' + k] || []; if (!s.includes(v)) { s.push(v); save(); quest(k, 1); } return s.length; };

  G.visit = (z, l) => {
    if (G.has(z, l)) return; const fresh = !D.seen[z]; D.seen[z] = (D.seen[z] || 0) | 1 << l; save(); const e = PT.byZ(z);
    if (fresh) { G.add(10, `${e.n} added to your collection`); quest('open', 1); quest('cat:' + e.cat, 1); G.badge('first'); const n = G.collected(); if (n >= 10) G.badge('ten'); if (n >= 59) G.badge('half'); if (n >= 118) G.badge('all'); const has = f => PT.DATA.filter(f).every(x => D.seen[x.z]); if (has(x => x.cat === 'noble-gas')) G.badge('noble'); if (Object.keys(PT.CATS).every(c => PT.DATA.some(x => x.cat === c && D.seen[x.z]))) G.badge('fam'); }
    if (l > 0) { G.add(5, null, true); quest('scale', 1); } if (l === 4) quest('quark', 1);
    if (G.pips(z) === 5) { G.add(25, `${e.n} fully explored`); quest('master', 1); G.badge('dive'); if (G.mastered() >= 10) G.badge('dive10'); PT.emit('mastered', z); } PT.emit('progress');
  };
  // Three quests a day, the same for everyone on that date
  const POOL = [['open', 5, 'Add 5 new elements'], ['open', 3, 'Add 3 new elements'], ['scale', 6, 'Dive through 6 new scales'], ['master', 1, 'Explore one element all the way down'], ['right', 10, 'Answer 10 questions correctly'], ['play', 2, 'Play 2 games'], ['lesson', 1, 'Finish a lesson'], ['mol', 4, 'Inspect 4 new molecules'], ['flame', 3, 'Burn 3 new elements'], ['decay', 3, 'Trigger 3 decays'], ['quark', 2, 'Reach the quarks in 2 elements']];
  G.today = () => { const t = day(); if (!D.q || D.q.d !== t) { const s = [...t].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7), r = U.rng(s), l = []; for (const p of U.shuffle(POOL, r)) if (!l.some(x => x[0] === p[0]) && l.length < 3) l.push(p); D.q = { d: t, z: 1 + Math.floor(r() * 103), l: l.map(p => ({ k: p[0], n: p[1], t: p[2], v: 0 })) }; save(); } return D.q; };
  const quest = (k, n) => { for (const q of G.today().l) if (q.k === k && q.v < q.n) { q.v = Math.min(q.n, q.v + n); if (q.v >= q.n) { G.add(40, 'Quest done: ' + q.t); if (D.q.l.every(x => x.v >= x.n)) G.add(50, 'All three quests done today'); } save(); PT.emit('progress'); } };
  G.active = () => { const t = day(); if (!D.days.includes(t)) { D.days.push(t); save(); } if (D.days.length >= 7) G.badge('week'); };
  G.finish = (id, score, right, total) => { const pb = score > (D.best[id] || 0); if (pb) D.best[id] = score; save(); G.stat('play'); if (right === total && total >= 5) G.badge('perfect'); if (id === 'find' && right >= 8) G.badge('quiz'); return pb; };
  G.right = n => { G.stat('right'); G.add(n || 8, null, true); };
  G.lesson = (id, total) => { const first = !D.lessons[id]; D.lessons[id] = Date.now(); save(); quest('lesson', 1); G.add(first ? 60 : 15, 'Lesson finished'); const n = Object.keys(D.lessons).length; if (n >= 3) G.badge('learn'); if (n >= total) G.badge('grad'); };
  G.reset = () => { try { localStorage.removeItem('pt3d-game'); } catch (e) { /* nothing stored */ } location.reload(); };
})(window.PT);
