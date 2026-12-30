/* Structure level: real crystal lattices from measured cell parameters, plus liquids and gases in motion. */
(PT => {
  'use strict';
  const T = THREE, U = PT.util, L = PT.lattice = {};
  const s3 = Math.sqrt(3);
  const hex = (a, c, b) => ({ v: [[a, 0, 0], [-a / 2, a * s3 / 2, 0], [0, 0, c]], b }), box = (a, b, c, l) => ({ v: [[a, 0, 0], [0, b, 0], [0, 0, c]], b: l });
  const NAMES = { bcc: 'Body-centred cubic', fcc: 'Face-centred cubic', hcp: 'Hexagonal close-packed', dhcp: 'Double hexagonal close-packed', sm9: 'Samarium type (nine-layer)', dia: 'Diamond cubic', sc: 'Simple cubic', bct: 'Body-centred tetragonal', bsn: 'White tin (tetragonal)', a7: 'Rhombohedral, puckered layers', hel: 'Trigonal, spiral chains', rho: 'Rhombohedral', cmce: 'Orthorhombic, paired atoms', cmcm: 'Orthorhombic, zigzag sheets', pnma: 'Orthorhombic', mn58: 'Complex cubic, 58 atoms per cell', b12: 'Icosahedral B₁₂ clusters', p4: 'P₄ tetrahedra', s8: 'S₈ rings', dim: 'Two-atom molecules' };
  L.name = e => e.x ? NAMES[e.x[0]] : 'Not yet measured';
  L.NAMES = NAMES;
  // Unit cell for an element: vectors, fractional basis, bond cutoff (Å), and how many cells to draw
  function cell(e) {
    const [t, a, b, c, d] = e.x || ['fcc', 4.2]; const F = [[0, 0, 0], [0, .5, .5], [.5, 0, .5], [.5, .5, 0]];
    switch (t) {
      case 'bcc': return { ...box(a, a, a, [[0, 0, 0], [.5, .5, .5]]), cut: a * .87 };
      case 'fcc': return { ...box(a, a, a, F), cut: a * .71 };
      case 'sc': return { ...box(a, a, a, [[0, 0, 0]]), cut: a * 1.01 };
      case 'dia': return { ...box(a, a, a, [...F, ...F.map(p => p.map(q => q + .25))]), cut: a * .435, stick: 1 };
      case 'hcp': return { ...hex(a, b, [[1 / 3, 2 / 3, .25], [2 / 3, 1 / 3, .75]]), cut: a * 1.03 };
      case 'dhcp': return { ...hex(a, b, [[0, 0, 0], [1 / 3, 2 / 3, .25], [0, 0, .5], [2 / 3, 1 / 3, .75]]), cut: a * 1.03 };
      case 'sm9': { const P = { A: [0, 0], B: [1 / 3, 2 / 3], C: [2 / 3, 1 / 3] }; return { ...hex(a, b, [...'ABABCBCAC'].map((k, i) => [...P[k], i / 9])), cut: a * 1.03 }; }
      case 'bct': return { ...box(a, a, b, [[0, 0, 0], [.5, .5, .5]]), cut: Math.max(Math.hypot(a / Math.SQRT2, b / 2), Math.min(a, b)) * 1.03 };
      case 'bsn': return { ...box(a, a, b, [[0, 0, 0], [.5, .5, .5], [0, .5, .25], [.5, 0, .75]]), cut: 3.2, stick: 1 };
      case 'a7': return { ...hex(a, b, [[0, 0, c], [0, 0, 1 - c], [2 / 3, 1 / 3, 1 / 3 + c], [2 / 3, 1 / 3, 1 / 3 - c + 1], [1 / 3, 2 / 3, 2 / 3 + c], [1 / 3, 2 / 3, 2 / 3 - c]].map(p => p.map(q => q % 1))), cut: a * .74, stick: 1 };
      case 'hel': return { ...hex(a, b, [[c, 0, 1 / 3], [0, c, 2 / 3], [1 - c, 1 - c, 0]]), cut: a * .66, stick: 1 };
      case 'rho': { const g = b * Math.PI / 180, cg = Math.cos(g), sg = Math.sin(g), cy = (cg - cg * cg) / sg; return { v: [[a, 0, 0], [a * cg, a * sg, 0], [a * cg, a * cy, a * Math.sqrt(1 - cg * cg - cy * cy)]], b: [[0, 0, 0]], cut: a * 1.02 }; }
      case 'cmce': { const y = d, z = e.x[5], q = [[0, y, z], [0, -y, -z], [0, .5 - y, .5 + z], [0, .5 + y, .5 - z]]; return { ...box(a, b, c, [...q, ...q.map(p => [p[0] + .5, p[1] + .5, p[2]])].map(p => p.map(w => (w % 1 + 1) % 1))), cut: 2.9, stick: 1, pack: e.s !== 'Ga' }; }
      case 'cmcm': return { ...box(a, b, c, [[0, d, .25], [0, 1 - d, .75], [.5, .5 + d, .25], [.5, .5 - d, .75]]), cut: 2.95, stick: 1 };
      case 'pnma': { const o = []; for (const [x, y, z] of [[.036, .25, .208], [.319, .25, .842]]) o.push([x, y, z], [.5 - x, 1 - y, z + .5], [1 - x, 1 - y, 1 - z], [x + .5, y, .5 - z]); return { ...box(a, b, c, o.map(p => p.map(w => (w % 1 + 1) % 1))), cut: 2.95, stick: 1 }; }
      case 'mn58': { const o = [[0, 0, 0]]; const sg = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]]; for (const s of sg) o.push(s.map(k => k * .317)); for (const [x, z] of [[.357, .034], [.089, .282]]) for (const p of [[x, x, z], [z, x, x], [x, z, x]]) for (const s of sg) o.push(p.map((k, i) => k * s[i])); return { ...box(a, a, a, [...o, ...o.map(p => p.map(k => k + .5))].map(p => p.map(w => (w % 1 + 1) % 1))), cut: 2.72 }; }
      case 'b12': { const f = (1 + Math.sqrt(5)) / 2, R = 1.78 / Math.hypot(1, f), ic = []; for (const s of [-1, 1]) for (const u of [-1, 1]) ic.push([0, s, u * f], [s, u * f, 0], [u * f, 0, s]); const m = new T.Matrix4().makeRotationX(.3648), q = ic.map(p => new T.Vector3(...p).multiplyScalar(R)), o = []; for (const [x, y, z] of [[0, 0, 0], [2 / 3, 1 / 3, 1 / 3], [1 / 3, 2 / 3, 2 / 3]]) o.push([x, y, z]); return { ...hex(a, b, o), mol: q.map(v => v.applyMatrix4(m).toArray()), cut: 1.95, stick: 1 }; }
      case 'p4': { const k = 2.21 / (2 * Math.SQRT2); return { ...box(a, a, a, F.slice(0, 1)), mol: [[k, k, k], [k, -k, -k], [-k, k, -k], [-k, -k, k]], turn: 1, cut: 2.4, stick: 1 }; }
      case 's8': { const m = []; for (let i = 0; i < 8; i++) { const g = i * Math.PI / 4; m.push([2.34 * Math.cos(g), i % 2 ? .5 : -.5, 2.34 * Math.sin(g)]); } return { v: [[6.6, 0, 0], [0, 4.4, 0], [3.3, 2.2, 5.4]], b: [[0, 0, 0]], mol: m, cut: 2.2, stick: 1, lean: 1 }; }
      case 'dim': return { ...box(a, a, a, F), mol: [[0, 0, b / 2], [0, 0, -b / 2]], turn: 1, cut: b * 1.1, stick: 1, pack: 1 };
    }
  }
  L.cell = cell;
  const mol2 = { H: 1, N: 1, O: 1, F: 1, Cl: 1, Br: 1 };
  /* Build atoms (as home positions), bonds and the outline of one cell. Radius 1.25 world units. */
  L.build = (e, max = 260) => {
    const g = new T.Group(), c = cell(e), V = c.v.map(v => new T.Vector3(...v)), r = U.rng(e.z), diatomic = !!mol2[e.s];
    const at = (x, y, z) => new T.Vector3().addScaledVector(V[0], x).addScaledVector(V[1], y).addScaledVector(V[2], z);
    let pts = [], big = Math.max(...c.v.map(v => Math.hypot(...v))), mid = at(.5, .5, .5); const cand = [], n = Math.ceil(16 / Math.min(...c.v.map(v => Math.hypot(...v)))) + 1;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) c.b.forEach((b, bi) => { const p = at(i + b[0], j + b[1], k + b[2]); const d = p.distanceTo(mid); if (d < 26) cand.push({ p, d, id: Math.abs(i * 7 + j * 13 + k * 29 + bi * 5) }); });
    cand.sort((a, b) => a.d - b.d); const want = c.mol ? Math.max(8, Math.floor(Math.min(max, 190) / c.mol.length)) : max; let R = cand[Math.min(want, cand.length - 1)].d + .01;
    for (const q of cand) { if (q.d > R) break; if (c.mol) { const rq = new T.Quaternion(); if (c.turn) rq.setFromEuler(new T.Euler(q.id * 1.1, q.id * 2.3, .6)); else if (c.lean) rq.setFromEuler(new T.Euler(.4, 0, q.id % 2 ? .5 : -.5)); for (const m of c.mol) pts.push(new T.Vector3(...m).applyQuaternion(rq).add(q.p)); } else pts.push(q.p.clone()); }
    pts.forEach(p => p.sub(mid)); const ext = Math.max(...pts.map(p => p.length())), S = 1.22 / ext; let nn = 99; for (let i = 1; i < pts.length; i++) nn = Math.min(nn, pts[0].distanceTo(pts[i])); pts.forEach(p => p.multiplyScalar(S)); nn *= S; const cut = c.cut * S;
    const N = pts.length, rad = c.stick ? Math.min(nn * .3, .13) : nn * .33, metal = !['nonmetal', 'halogen', 'noble-gas'].includes(e.cat), rec = PT.specimens.recipe(e), col = new T.Color(rec.t === 'trace' || rec.t === 'tube' || rec.t === 'gas' || rec.t === 'liquid' ? PT.catColor(e) : rec.c || '#ccc'); if (e.s === 'C' ) col.set('#7f94ab'); if (e.s === 'I') col.set('#6d4a94'); if (e.s === 'S') col.set('#e8c41e');
    const mat = new T.MeshPhysicalMaterial({ color: col, metalness: metal ? .92 : .05, roughness: metal ? .22 : .28, clearcoat: metal ? 0 : .7, clearcoatRoughness: .1, envMapIntensity: .42 }), mesh = new T.InstancedMesh(new T.SphereGeometry(rad, 28, 20), mat, N); mesh.castShadow = true; mesh.frustumCulled = false; g.add(mesh);
    // Bonds
    const bonds = []; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (pts[i].distanceTo(pts[j]) < cut) bonds.push([i, j]); const bm = new T.InstancedMesh(new T.CylinderGeometry(rad * (c.stick ? .34 : .13), rad * (c.stick ? .34 : .13), 1, 10), new T.MeshPhysicalMaterial({ color: c.stick ? col.clone().lerp(new T.Color('#fff'), .2) : '#8d939c', metalness: metal ? .8 : .1, roughness: .35 }), Math.max(1, bonds.length)); bm.frustumCulled = false; bm.count = bonds.length; g.add(bm);
    // One unit cell, outlined
    const lp = []; for (let a = 0; a < 3; a++) for (const u of [0, 1]) for (const w of [0, 1]) { const p = [0, 0, 0], q = [0, 0, 0]; p[(a + 1) % 3] = q[(a + 1) % 3] = u; p[(a + 2) % 3] = q[(a + 2) % 3] = w; q[a] = 1; lp.push(at(...p).sub(mid).multiplyScalar(S), at(...q).sub(mid).multiplyScalar(S)); } const cg = new T.LineSegmentsGeometry().setPositions(lp.flatMap(p => p.toArray())), cl = new T.LineSegments2(cg, new T.LineMaterial({ color: new T.Color('#ffc861').multiplyScalar(1.6), linewidth: 2.2, transparent: true, opacity: .95 })); g.add(cl);
    const pos = pts.map(p => p.clone()), vel = pts.map(() => new T.Vector3((r() - .5), (r() - .5), (r() - .5)).normalize()), ph = pts.map(() => [r() * 6.28, r() * 6.28, r() * 6.28, .8 + r() * .5]), gasHome = []; const o = { g, mesh, cell: cl, N, c, scale: S, showCell: true, spacefill: false, phase: 'Solid', mix: { l: PT.stateAt(e, PT.stage.state.K) === 'Liquid' ? 1 : 0, g: PT.stateAt(e, PT.stage.state.K) === 'Gas' ? 1 : 0 } };
    const pairs = diatomic || c.mol && c.mol.length < 9 ? (c.mol ? c.mol.length : 2) : 1; const DUM = new T.Object3D(), up = new T.Vector3(0, 1, 0), dv = new T.Vector3(), m4 = new T.Matrix4(), q = new T.Quaternion(), sc = new T.Vector3(), tp = new T.Vector3();
    // Molecule groups for the gas: consecutive atoms for molecular cells, bonded pairs for Cl, Br
    const grp = new Int32Array(N).fill(-1), groups = []; if (c.mol) for (let i = 0; i < N; i++) { const k = Math.floor(i / c.mol.length); grp[i] = k; (groups[k] = groups[k] || []).push(i); } else if (diatomic || e.s === 'I') { for (const [a, b] of bonds) if (grp[a] < 0 && grp[b] < 0 && pts[a].distanceTo(pts[b]) < nn * 1.08) { grp[a] = grp[b] = groups.length; groups.push([a, b]); } } for (let i = 0; i < N; i++) if (grp[i] < 0) { grp[i] = groups.length; groups.push([i]); }
    const cen = groups.map(l => l.reduce((s, i) => s.add(pts[i]), new T.Vector3()).multiplyScalar(1 / l.length)), rel = pts.map((p, i) => p.clone().sub(cen[grp[i]])), gp = groups.map(() => { const v = new T.Vector3(r() - .5, r() - .5, r() - .5); return v.multiplyScalar(2.1); }), gv = groups.map(() => new T.Vector3(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(.6 + r() * .8)), ax = groups.map(() => new T.Vector3(r() - .5, r() - .5, r() - .5).normalize()), sp = groups.map(() => 1 + r() * 3);
    const gasKeep = Math.min(groups.length, 46), lq = groups.map((_, i) => cen[i].clone()); const crystal = !!e.x;
    o.update = (dt, t, K) => {
      const state = PT.stateAt(e, K); o.phase = state; const gl = state === 'Gas' ? 1 : 0, ll = state === 'Liquid' ? 1 : 0; o.mix.g += (gl - o.mix.g) * Math.min(1, dt * 1.8); o.mix.l += (ll - o.mix.l) * Math.min(1, dt * 1.8); const G = o.mix.g, Q = Math.max(o.mix.l, G * .6);
      const Tm = (e.mp == null ? 1200 : e.mp + 273.15), amp = nn * (.012 + .085 * Math.min(1, Math.sqrt(K / Math.max(Tm, 1)) * .8)), sv = Math.sqrt(Math.max(K, 5) / 298) * .55;
      // Liquid: atoms wander but stay close-packed on average. Gas: molecules fly and bounce.
      groups.forEach((l, k) => {
        if (G > .01) { const p = gp[k], v = gv[k]; p.addScaledVector(v, dt * Math.min(3.2, .35 + sv)); for (const a of ['x', 'y', 'z']) if (Math.abs(p[a]) > 1.08) { p[a] = Math.sign(p[a]) * 1.08; v[a] *= -1; } }
        const w = Q * nn * .55; tp.copy(cen[k]); if (w > 0) { tp.x += Math.sin(t * .9 * sp[k] + k) * w + Math.sin(t * .23 * sp[k] + k * 3.1) * w * 1.1; tp.y += Math.cos(t * .8 * sp[k] + k * 1.7) * w + Math.cos(t * .19 * sp[k] + k * 2.3) * w * 1.1 - Q * .18 * (1 - G) * (1 + cen[k].y); tp.z += Math.sin(t * .7 * sp[k] + k * 2.1) * w + Math.sin(t * .27 * sp[k] + k) * w * 1.1; } tp.lerp(gp[k], G);
        q.setFromAxisAngle(ax[k], (Q + G) > .02 ? t * sp[k] * (Q * .5 + G * .9) : 0); const vis = k < gasKeep ? 1 : 1 - G;
        for (const i of l) { const h = ph[i], f = h[3] * 9; pos[i].copy(rel[i]).applyQuaternion(q).add(tp); pos[i].x += Math.sin(t * f + h[0]) * amp; pos[i].y += Math.sin(t * f * 1.1 + h[1]) * amp; pos[i].z += Math.sin(t * f * .93 + h[2]) * amp; const s = vis * (o.spacefill ? (nn * .5) / rad : 1); m4.makeScale(s, s, s).setPosition(pos[i]); mesh.setMatrixAt(i, m4); }
      }); mesh.instanceMatrix.needsUpdate = true;
      let c2 = 0; const lim = cut * 1.12; for (const [a, b] of bonds) { const same = grp[a] === grp[b]; if (!same && Q > .35) continue; const d = pos[a].distanceTo(pos[b]); if (!same && d > lim) continue; const vis = grp[a] < gasKeep ? 1 : 1 - G; if (vis < .05 || o.spacefill) continue; dv.subVectors(pos[b], pos[a]).normalize(); q.setFromUnitVectors(up, dv); m4.compose(tp.addVectors(pos[a], pos[b]).multiplyScalar(.5), q, sc.set(vis, d, vis)); bm.setMatrixAt(c2++, m4); } bm.count = c2; bm.instanceMatrix.needsUpdate = true;
      cl.visible = o.showCell && crystal && state === 'Solid'; mat.emissive.copy(PT.mat.black(K * .92)).multiplyScalar(state === 'Gas' ? .1 : .5);
    };
    return o;
  };
})(window.PT);
