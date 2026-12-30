/* The wall: 118 lit display cases, seven arrangements, live colour, heat and history. */
(PT => {
  'use strict';
  const T = THREE, U = PT.util, M = PT.mat, E = PT.engine, W = PT.table = {};
  const PX = 1.08, PY = 1.14, N = 118, D2 = new T.Object3D(), V = new T.Vector3(), AW = 448, AH = 160, AC = 9, AR = 17;
  const row = e => e.cat === 'lanthanide' ? 8.4 : e.cat === 'actinide' ? 9.4 : e.p, col = e => (e.cat === 'lanthanide' || e.cat === 'actinide') ? 4 + e.z - (e.z < 89 ? 57 : 89) : e.g;
  const col32 = e => { const f = e.z >= 57 && e.z <= 70 ? e.z - 57 : e.z >= 89 && e.z <= 102 ? e.z - 89 : -1; if (f >= 0) return 3 + f; if (e.z === 71 || e.z === 103) return 17; return e.g <= 2 ? e.g : e.g + 14; };
  W.row = row; W.col = col;
  const cells = [], scene = new T.Scene(), root = new T.Group(), cam = new T.PerspectiveCamera(28, 1, .1, 160); scene.add(root); let body, label, glass, proxy, cols, mirror, atlas, ctx, ctl, axes, decades, floorY = -6.6, matsDirty = true;
  const S = W.state = { layout: 'table', color: 'cat', K: 298.15, year: 2020, filter: null, names: true, blank: false, hover: 0, live: false, prop: 'ie' };
  W.scene = scene; W.camera = cam; W.bloom = { s: .5, r: .6, t: 1 }; W.exposure = 1.02; W.vignette = .55; W.onPick = null;

  // Where every case sits in each arrangement
  const decadeOf = e => e.by === 'Ancient' || e.yr < 1 ? 0 : e.yr < 1730 ? 1 : Math.floor((e.yr - 1730) / 10) + 2;
  const LAY = {
    table: () => PT.DATA.map(e => ({ p: [(col(e) - 9.5) * PX, (5.15 - row(e)) * PY, 0], r: [0, 0, 0] })),
    long: () => PT.DATA.map(e => ({ p: [(col32(e) - 16.5) * PX, (3.6 - e.p) * PY, 0], r: [0, 0, 0] })),
    helix: () => PT.DATA.map(e => { const t = (col32(e) - 1) / 32, a = t * Math.PI * 2, R = 6.1; return { p: [Math.sin(a) * R, (3.7 - (e.p - 1) - t) * 1.24, Math.cos(a) * R], r: [0, a, 0] }; }),
    sphere: () => PT.DATA.map((e, i) => { const y = 1 - (i + .5) / N * 2, a = i * 2.399963, q = Math.sqrt(1 - y * y), R = 5.1; return { p: [Math.sin(a) * q * R, y * R, Math.cos(a) * q * R], r: [-Math.asin(y), a, 0] }; }),
    towers: () => PT.DATA.map(e => { const v = PT.propVal(e, S.prop), h = v == null ? 0 : .15 + PT.PROPS[S.prop].norm(v) * 5; return { p: [(col(e) - 9.5) * PX, -3.6 + h, (row(e) - 5.2) * PY], r: [-Math.PI / 2, 0, 0], h: v == null ? 0 : h }; }),
    time: () => { const n = {}; return PT.DATA.map(e => [decadeOf(e), e.yr, e.z]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).reduce((o, [d, , z]) => { n[d] = (n[d] || 0) + 1; o[z - 1] = { p: [(d - 15.5) * PX, -5.2 + (n[d] - 1) * PY, 0], r: [0, 0, 0] }; return o; }, []); }
  };
  const VIEW = { table: { w: 19.9, h: 11.1, c: [0, 0, 0] }, long: { w: 35, h: 8.6, c: [0, -.4, 0] }, helix: { w: 14.5, h: 11, c: [0, 0, 0], el: .2, orbit: 1 }, sphere: { w: 12.5, h: 12, c: [0, 0, 0], el: .1, orbit: 1 }, towers: { w: 21, h: 13, c: [0, -2, 0], el: .72, az: .32, orbit: 1 }, time: { w: 35, h: 16, c: [0, .8, 0] } };

  W.init = async progress => {
    scene.environment = E.env; scene.background = new T.Color(0x050506); scene.fog = new T.Fog(0x050506, 40, 95);
    const key = new T.DirectionalLight('#fff1dc', 1.1); key.position.set(-6, 9, 12); scene.add(key); const rim = new T.DirectionalLight('#b8ccff', .5); rim.position.set(9, 3, 8); scene.add(rim);
    // Gallery wall and polished floor
    const back = new T.Mesh(new T.PlaneGeometry(140, 50), new T.MeshStandardMaterial({ color: 0x0e0f11, roughness: .93, metalness: 0, envMapIntensity: .3 })); back.position.set(0, 8, -1.7); scene.add(back); W.back = back;
    mirror = new E.Mirror(floorY, { k: .62, far: 46, color: 0x090a0b, env: .05, wall: 1 }); scene.add(mirror.mesh);
    buildCases(); axisLabels();
    for (let i = 0; i < N; i++) { const e = PT.DATA[i], s = PT.specimens.build(e, false); s.g.scale.setScalar(.54); s.g.rotation.y = (i * 1.7) % .8 - .4; root.add(s.g); cells[i].s = s; if (i % 6 === 5) { progress((i + 1) / N, e); await new Promise(r => setTimeout(r)); } }
    ctl = W.ctl = new T.OrbitControls(cam, E.renderer.domElement); Object.assign(ctl, { enableDamping: true, dampingFactor: .08, zoomToCursor: true, rotateSpeed: .45, enabled: false, screenSpacePanning: true });
    place(true); refresh(true); frameView(true); pointer();
  };

  function buildCases() {
    const rr = (s, x0, y0, x1, y1, r) => { s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s; };
    const sh = rr(new T.Shape(), -.49, -.52, .49, .52, .045); sh.holes.push(rr(new T.Path(), -.43, -.14, .43, .465, .035));
    const g1 = new T.ExtrudeGeometry(sh, { depth: .6, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelOffset: -.012, bevelSegments: 2, curveSegments: 5 }); g1.translate(0, 0, -.612);
    const g2 = new T.PlaneGeometry(.98, 1.04); g2.translate(0, 0, -.6); const g3 = g2.clone().rotateY(Math.PI).translate(0, 0, -1.215); const g4 = new T.CylinderGeometry(.235, .245, .03, 40).translate(0, -.125, -.28);
    const g = T.mergeGeometries([g1, g2, g3, g4].map(x => { const y = x.index ? x.toNonIndexed() : x; y.deleteAttribute('uv'); return y; }));
    const at = (n, a = new T.InstancedBufferAttribute(new Float32Array(N * n), n)) => (a.setUsage(T.DynamicDrawUsage), a); W.led = at(4); W.fx = at(2);
    const m = new T.MeshStandardMaterial({ color: 0x26282c, roughness: .38, metalness: .75, envMapIntensity: .75 });
    m.onBeforeCompile = s => {
      s.uniforms.tN = { value: M.noise() };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLed;attribute vec2 aFx;varying vec4 vLed;varying vec2 vFx;varying vec3 vL;varying vec3 vLN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLed=aLed;vFx=aFx;vL=position;vLN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tN;varying vec4 vLed;varying vec2 vFx;varying vec3 vL;varying vec3 vLN;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat inz=smoothstep(-.012,-.035,vL.z)*step(abs(vL.x),.4305)*step(-.1405,vL.y)*step(vL.y,.4655);roughnessFactor=mix(roughnessFactor*(.8+.4*texture2D(tN,vec2(vL.x*.35,vL.y*7.)).b),.62,inz);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-inz;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07),inz);')
        .replace('#include <opaque_fragment>', `float dz=-vL.z,dy=.465-vL.y;float ao=mix(1.,(.18+.82*exp(-dz*3.2))*(.35+.65*smoothstep(0.,.12,.43-abs(vL.x)))*(.45+.55*smoothstep(-.14,.0,vL.y)),inz);outgoingLight*=ao;
          float d=length(vec2(dy,dz-.1));vec3 led=vLed.rgb*vLed.a;float wash=(.035+.6/(1.+d*d*16.))*(.6+.4*smoothstep(.0,.2,.43-abs(vL.x)));float strip=smoothstep(.02,.0,abs(dz-.075))*step(dy,.004)*smoothstep(.43,.38,abs(vL.x));
          outgoingLight+=inz*(led*wash+led*strip*7.);
          vec2 q=abs(vec2(vL.x,vL.y-.1625))-vec2(.43,.3025);float ed=length(max(q,0.))+min(max(q.x,q.y),0.);float face=step(-.013,vL.z)*(1.-inz);outgoingLight+=led*face*(exp(-max(ed,0.)*42.)*.34)*(1.+vFx.y*2.2);
          outgoingLight*=mix(.2,1.,vFx.x);\n#include <opaque_fragment>`);
    };
    const gi = g; gi.setAttribute('aLed', W.led); gi.setAttribute('aFx', W.fx); body = new T.InstancedMesh(gi, m, N); body.frustumCulled = false; root.add(body);
    // Label plates share one atlas
    const k = E.q.tex, cv = document.createElement('canvas'); cv.width = AW * AC * k; cv.height = AH * AR * k; ctx = cv.getContext('2d'); ctx.scale(k, k); atlas = new T.CanvasTexture(cv); atlas.colorSpace = T.SRGBColorSpace; atlas.anisotropy = Math.min(16, E.maxAniso); W.atlas = atlas;
    const lg = new T.PlaneGeometry(.924, .33).translate(0, -.33, .0025), uv = new Float32Array(N * 2); for (let i = 0; i < N; i++) { uv[i * 2] = (i % AC) / AC; uv[i * 2 + 1] = 1 - (Math.floor(i / AC) + 1) / AR; } lg.setAttribute('aUv', new T.InstancedBufferAttribute(uv, 2)); lg.setAttribute('aFx', W.fx); lg.setAttribute('aLed', W.led);
    label = new T.InstancedMesh(lg, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { t: { value: atlas } }, vertexShader: `attribute vec2 aUv,aFx;attribute vec4 aLed;varying vec2 vU,vF;varying vec4 vL;void main(){vU=aUv+uv*vec2(${(1 / AC).toFixed(8)},${(1 / AR).toFixed(8)});vF=aFx;vL=aLed;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`, fragmentShader: 'uniform sampler2D t;varying vec2 vU,vF;varying vec4 vL;void main(){vec4 c=texture2D(t,vU);float on=smoothstep(0.,.25,vL.a);gl_FragColor=vec4(c.rgb*(.95+.35*vF.y)*mix(.13,1.,vF.x)*mix(.25,1.,on),c.a);}' }), N); label.frustumCulled = false; label.renderOrder = 2; root.add(label);
    if (E.q.glass) { const gg = new T.PlaneGeometry(.85, .6).translate(0, .1625, -.012), gm = M.glass({ o: .012, r: .03, env: .55 }); gm.polygonOffset = true; glass = new T.InstancedMesh(gg, gm, N); glass.frustumCulled = false; glass.renderOrder = 8; root.add(glass); }
    proxy = new T.InstancedMesh(new T.BoxGeometry(1.0, 1.06, .6).translate(0, 0, -.3), new T.MeshBasicMaterial(), N); proxy.visible = false; proxy.frustumCulled = false; root.add(proxy);
    const cg = new T.BoxGeometry(.94, 1, .94).translate(0, -.5, 0); cg.setAttribute('aLed', W.led); cg.setAttribute('aFx', W.fx);
    cols = new T.InstancedMesh(cg, new T.MeshStandardMaterial({ color: 0x1b1c20, roughness: .3, metalness: .3, envMapIntensity: .6 }), N); cols.material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLed;attribute vec2 aFx;varying vec4 vLed;varying vec2 vFx;varying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLed=aLed;vFx=aFx;vY=position.y+1.;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLed;varying vec2 vFx;varying float vY;').replace('#include <opaque_fragment>', 'outgoingLight+=vLed.rgb*vLed.a*(.04+.5*pow(vY,2.2));outgoingLight*=mix(.15,1.,vFx.x);\n#include <opaque_fragment>'); }; cols.visible = false; cols.frustumCulled = false; root.add(cols);
    for (let i = 0; i < N; i++) cells[i] = { e: PT.DATA[i], p: new T.Vector3(), q: new T.Quaternion(), a: new T.Vector3(), aq: new T.Quaternion(), b: new T.Vector3(), bq: new T.Quaternion(), h: 0, ah: 0, bh: 0, t: 1, dl: 0, pop: 0, popG: 0, led: new T.Color(), ledG: new T.Color(), k: 0, kG: 1, dim: 1, dimG: 1, hov: 0, mark: 0, markC: new T.Color(), gone: 0, goneG: 0, rot: 0 };
  }
  // Text sprites for group and period numbers, and decades
  const text = (s, h, c = '#8b8f96') => { const cv = document.createElement('canvas'), x = cv.getContext('2d'); x.font = '600 56px Archivo, sans-serif'; const w = Math.ceil(x.measureText(s).width) + 16; cv.width = w; cv.height = 76; x.font = '600 56px Archivo, sans-serif'; x.fillStyle = c; x.textBaseline = 'middle'; x.fillText(s, 8, 40); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(h * w / 76, h), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); return m; }; W.text = text;
  function axisLabels() {
    axes = new T.Group(); const top = { 1: 1, 2: 2, 13: 2, 14: 2, 15: 2, 16: 2, 17: 2, 18: 1 }; for (let g = 1; g <= 18; g++) { const m = text(g, .24); m.position.set((g - 9.5) * PX, (5.15 - (top[g] || 4)) * PY + .69, 0); axes.add(m); } for (let p = 1; p <= 7; p++) { const m = text(p, .24); m.position.set(-8.5 * PX - .74, (5.15 - p) * PY, 0); axes.add(m); }
    for (const [s, r] of [['6', 8.4], ['7', 9.4]]) { const m = text(s, .24); m.position.set((4 - 9.5) * PX - .74, (5.15 - r) * PY, 0); axes.add(m); } root.add(axes);
    decades = new T.Group(); for (let d = 0; d <= 30; d++) { if (d > 1 && d % 2) continue; const m = text(d === 0 ? 'Ancient' : d === 1 ? '1600s' : 1730 + (d - 2) * 10 + 's', .3); m.position.set((d - 15.5) * PX, -5.98, .02); decades.add(m); } decades.visible = false; root.add(decades);
  }

  // Labels
  function drawLabels() {
    const f = '"Archivo", system-ui, sans-serif'; ctx.clearRect(0, 0, AW * AC, AH * AR); ctx.textBaseline = 'alphabetic';
    for (let i = 0; i < N; i++) {
      const e = PT.DATA[i], x = (i % AC) * AW, y = Math.floor(i / AC) * AH; if (S.blank) continue; const c = '#' + cells[i].ledG.clone().lerp(new T.Color('#ffffff'), .55).getHexString();
      ctx.textAlign = 'left'; ctx.fillStyle = '#f4f1ea'; ctx.font = `750 124px ${f}`; ctx.fillText(e.s, x + 12, y + 94); 
      if (S.names) { ctx.fillStyle = '#b9b6af'; ctx.font = `500 34px ${f}`; let s = 34; while (ctx.measureText(e.n).width > AW - 40 && s > 20) ctx.font = `500 ${--s}px ${f}`; ctx.fillText(e.n, x + 18, y + 150); }
      ctx.textAlign = 'right'; ctx.fillStyle = c; if (S.names) { ctx.font = `650 58px ${f}`; ctx.fillText(e.z, x + AW - 14, y + 54); ctx.fillStyle = '#9d9a94'; ctx.font = `500 40px ${f}`; ctx.fillText(value(e), x + AW - 14, y + 102); }
    }
    atlas.needsUpdate = true;
  }
  const value = e => { const c = S.layout === 'towers' ? S.prop : S.color; if (PT.PROPS[c]) return PT.fmtProp(e, c, false); if (c === 'state') return PT.stateAt(e, S.K); return U.num(e.m, 5); };
  W.ledFor = e => {
    const c = S.layout === 'towers' ? S.prop : S.color; if (c === 'cat') return PT.catColor(e); if (c === 'block') return PT.BLOCKS[e.b]; if (c === 'state') return PT.STATES[PT.stateAt(e, S.K)]; if (c === 'ori') return PT.ORIGINS[e.ori][1];
    if (c === 'done') { const n = PT.game ? PT.game.pips(e.z) : 0; return n >= 5 ? '#ffc861' : n ? '#5f8fd0' : '#2a2d33'; } if (c === 'rad') { const m = PT.mainIsotope(e.z); return m[2] === -1 ? '#3fae7a' : m[2] > 3e13 ? '#d9c24a' : m[2] > 3e7 ? '#f08a3c' : '#e8443c'; }
    const v = PT.propVal(e, c); return v == null ? '#33363c' : PT.heat(PT.PROPS[c].rank(v));
  };
  let labelT = 0; const relabel = () => { labelT = 1; };
  function refresh(now) {
    for (const c of cells) {
      c.ledG.set(W.ledFor(c.e)); const show = !S.filter || S.filter(c.e); c.dimG = show ? 1 : 0; c.popG = S.filter && show && S.layout !== 'towers' ? .22 : S.filter && !show ? -.22 : 0; c.goneG = S.year < 2020 && c.e.yr > S.year && c.e.by !== 'Ancient' ? 1 : 0;
      if (now) { c.led.copy(c.ledG); c.dim = c.dimG; }
    }
    relabel(); awake = 2;
  }
  W.refresh = refresh; let awake = 2;

  function place(now) {
    const L = LAY[S.layout](), eu = new T.Euler(); cells.forEach((c, i) => { c.a.copy(c.p); c.aq.copy(c.q); c.ah = c.h; c.b.set(...L[i].p); c.bq.setFromEuler(eu.set(...L[i].r, 'YXZ')); c.bh = L[i].h || 0; if (now) { c.p.copy(c.b); c.q.copy(c.bq); c.h = c.bh; c.t = 1; } else { c.t = 0; c.dl = PT.settings.motion ? (i / N) * .55 + Math.random() * .12 : 0; } }); awake = 3;
  }
  function frameView(now) {
    const v = VIEW[S.layout], narrow = E.w / E.h < .8 && !v.orbit, w = narrow ? Math.min(v.w, 9.2) : v.w, d = E.fitDist(cam, w, v.h) + (v.orbit ? v.w * .42 : 0) + (narrow ? 0 : .3), el = v.el || 0, az = v.az || 0, cx = narrow ? -(v.w - w) / 2 : v.c[0];
    const tg = new T.Vector3(cx, v.c[1], v.c[2]), ps = new T.Vector3(cx + Math.sin(az) * Math.cos(el) * d, v.c[1] + Math.sin(el) * d, v.c[2] + Math.cos(az) * Math.cos(el) * d);
    ctl.minDistance = 2.2; ctl.maxDistance = d * 1.45; ctl.minPolarAngle = v.orbit ? .25 : 1.12; ctl.maxPolarAngle = v.orbit ? 1.62 : 1.72; ctl.minAzimuthAngle = v.orbit ? -Infinity : -.75; ctl.maxAzimuthAngle = v.orbit ? Infinity : .75;
    ctl.touches = { ONE: v.orbit ? T.TOUCH.ROTATE : T.TOUCH.PAN, TWO: T.TOUCH.DOLLY_ROTATE }; fly(ps, tg, now ? 0 : 1.5); W.home = d; scene.fog.near = Math.max(40, d * 1.25); scene.fog.far = Math.max(95, d * 2.6); if (cam.far < d * 3) { cam.far = d * 3; cam.updateProjectionMatrix(); }
  }
  W.frameView = frameView;
  let fl = null; const fly = W.fly = (p, t, dur, done) => { if (!dur || !PT.settings.motion) { cam.position.copy(p); ctl.target.copy(t); fl = null; ctl.update(); done && done(); return; } fl = { t: 0, d: dur, p0: cam.position.clone(), t0: ctl.target.clone(), p1: p.clone(), t1: t.clone(), done }; ctl.enabled = false; };

  W.layout = n => { if (S.layout === n && n !== 'towers') { frameView(); return; } S.layout = n; root.rotation.y = 0; spin = 0; place(); refresh(); frameView(); cols.visible = n === 'towers'; axes.visible = n === 'table'; decades.visible = n === 'time'; W.back.visible = !VIEW[n].orbit; PT.emit('layout', n); };
  W.color = c => { S.color = c; if (c !== 'state' && S.K !== 298.15) W.temp(298.15); if (c !== 'yr' && S.year < 2020) S.year = 2020; refresh(); PT.emit('color', c); };
  W.tower = p => { S.prop = p; place(); refresh(); };
  W.temp = K => { S.K = K; for (const c of cells) if (c.s) c.s.set(K); refresh(); PT.emit('temp', K); };
  W.year = y => { S.year = y; refresh(); };
  W.filter = f => { S.filter = f; refresh(); };
  W.labels = (blank, names) => { S.blank = blank; S.names = names; relabel(); };
  W.hideSamples = v => { S.noSample = v; awake = 2; };
  W.mark = (z, good) => { const c = cells[z - 1]; c.mark = 1; c.markC.set(good ? '#4dff9e' : '#ff3b2e'); if (good) burst(z); };
  W.cell = z => cells[z - 1];
  W.spec = z => cells[z - 1].s;

  // Little spark burst when an answer lands
  const sparks = []; function burst(z) { const c = cells[z - 1], n = 46, p = new Float32Array(n * 3), v = []; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = .6 + Math.random() * 2.2; v.push(Math.cos(a) * s, Math.sin(a) * s, 1 + Math.random() * 2.4); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); const m = new T.Points(g, new T.PointsMaterial({ map: M.glowTex(), color: new T.Color('#9dffc6').multiplyScalar(2.4), size: .2, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); m.position.copy(c.p); m.frustumCulled = false; root.add(m); sparks.push({ m, v, t: 0 }); }

  // Pointer
  const ray = new T.Raycaster(), mp = new T.Vector2(9, 9); let over = false, down = null, moved = false, sway = { x: 0, y: 0 };
  const hit = () => { ray.setFromCamera(mp, cam); proxy.boundingSphere = null; const h = ray.intersectObject(proxy, false)[0]; return h ? h.instanceId + 1 : 0; };
  function pointer() {
    const el = E.renderer.domElement, set = ev => { mp.set(ev.clientX / E.w * 2 - 1, 1 - ev.clientY / E.h * 2); };
    el.addEventListener('pointermove', ev => { if (E.view !== W) return; set(ev); over = ev.pointerType !== 'touch'; if (down && Math.hypot(ev.clientX - down[0], ev.clientY - down[1]) > 7) moved = true; });
    el.addEventListener('pointerleave', () => { over = false; W.setHover(0); });
    el.addEventListener('pointerdown', ev => { if (E.view !== W) return; set(ev); down = [ev.clientX, ev.clientY]; moved = false; idle = 0; });
    el.addEventListener('pointerup', ev => { if (E.view !== W || !down) return; set(ev); down = null; if (moved || ev.button || !S.live) return; const z = hit(); if (z) { PT.sfx('tap'); if (W.onPick) W.onPick(z); else PT.emit('pick', z); } });
  }
  W.setHover = z => { if (S.hover === z) return; S.hover = z; E.renderer.domElement.style.cursor = z ? 'pointer' : ''; PT.emit('hover', z); awake = Math.max(awake, 1); };

  // Fly into a case, then hand over to the element stage
  W.dive = (z, fn) => { const c = cells[z - 1], n = new T.Vector3(0, 0, 1).applyQuaternion(c.q).applyQuaternion(root.quaternion), p = c.p.clone().applyMatrix4(root.matrixWorld).add(new T.Vector3(0, .12, 0).applyQuaternion(c.q)); W.back0 = { p: cam.position.clone(), t: ctl.target.clone(), w: E.w, h: E.h }; W.busy = true; fly(p.clone().addScaledVector(n, 1.7), p, .75); E.cut(() => { W.busy = false; fn(); }, 1, 1.25); };
  W.surface = () => { if (W.back0 && W.back0.w === E.w && W.back0.h === E.h) { cam.position.copy(W.back0.p); ctl.target.copy(W.back0.t); fl = null; } else frameView(true); };
  W.enter = () => { ctl.enabled = S.live; awake = 2; }; W.leave = () => { ctl.enabled = false; W.setHover(0); };
  W.start = () => { S.live = true; ctl.enabled = E.view === W; W.boot = 0; };
  W.resize = () => { if (ctl && cells[0].s && !W.busy) { const k = E.w + 'x' + E.h; if (W._k !== k) { W._k = k; frameView(true); W.back0 = null; } } };

  let idle = 0, spin = 0, hovT = 0; const m4 = new T.Matrix4(), one = new T.Vector3(1, 1, 1), sc = new T.Vector3(), tmp = new T.Vector3(), zf = new T.Vector3(), yf = new T.Vector3(), cc = new T.Color();
  W.update = (dt, t) => {
    if (fl) { fl.t += dt / fl.d; const k = U.inOut(U.clamp(fl.t)); cam.position.lerpVectors(fl.p0, fl.p1, k); ctl.target.lerpVectors(fl.t0, fl.t1, k); cam.lookAt(ctl.target); if (fl.t >= 1) { const d = fl.done; fl = null; ctl.enabled = S.live && E.view === W; d && d(); } } else if (ctl.enabled) { const v = VIEW[S.layout]; if (!v.orbit) { ctl.target.x = U.clamp(ctl.target.x, -v.w / 2, v.w / 2); ctl.target.y = U.clamp(ctl.target.y, -v.h / 2, v.h / 2); ctl.target.z = 0; } ctl.update(); cam.position.y = Math.max(cam.position.y, floorY + .6); }
    // Gentle parallax for the wall, slow turntable for the round arrangements
    if (VIEW[S.layout].orbit) { if (!S.hover && PT.settings.motion && S.layout !== 'towers') spin += dt * .07; root.rotation.y = spin; root.rotation.x = 0; } else { const mx = PT.settings.motion && over ? mp.x : 0, my = PT.settings.motion && over ? mp.y : 0; sway.x += (mx - sway.x) * Math.min(1, dt * 2.5); sway.y += (my - sway.y) * Math.min(1, dt * 2.5); root.rotation.y = -sway.x * .035; root.rotation.x = sway.y * .018; }
    if (W.boot != null) { W.boot += dt; if (W.boot > 4) W.boot = null; }
    hovT -= dt; if (over && !down && S.live && hovT < 0 && !fl) { hovT = .03; W.setHover(hit()); }
    if (labelT) { labelT = 0; drawLabels(); }
    let moving = W.boot != null; const f = 1 - Math.exp(-dt * 7);
    cells.forEach((c, i) => {
      const hv = S.hover === c.e.z ? 1 : 0; if (c.t < 1) { c.t = Math.min(1, c.t + dt / 1.5); const k = PT.settings.motion ? U.inOut(U.clamp((c.t * 1.67 - c.dl) / 1)) : 1; c.p.lerpVectors(c.a, c.b, k); c.p.z += Math.sin(k * Math.PI) * (2.2 + (i % 5) * .5); c.q.slerpQuaternions(c.aq, c.bq, k); c.h = U.lerp(c.ah, c.bh, k); moving = true; if (c.t >= 1) { c.p.copy(c.b); c.q.copy(c.bq); c.h = c.bh; } }
      const boot = W.boot != null ? U.clamp((W.boot - i * .011) * 5) * (W.boot - i * .011 < .22 && W.boot > i * .011 ? .4 + .6 * Math.abs(Math.sin(W.boot * 60 + i)) : 1) : S.live ? 1 : 0;
      c.kG = boot * (c.dimG ? 1 : .1) * (1 - c.goneG * .97); const pg = c.popG + hv * .3; if (Math.abs(pg - c.pop) + Math.abs(hv - c.hov) + Math.abs(c.dimG - c.dim) + Math.abs(c.kG - c.k) + Math.abs(c.goneG - c.gone) > .002) moving = true;
      c.pop += (pg - c.pop) * f; c.hov += (hv - c.hov) * f; c.dim += ((c.dimG ? 1 : .0) - c.dim) * f; c.k += (c.kG - c.k) * (W.boot != null ? .6 : f); c.gone += (c.goneG - c.gone) * f; c.led.lerp(c.ledG, f); if (c.mark > 0) { c.mark = Math.max(0, c.mark - dt * .7); moving = true; }
    });
    for (const s of sparks) { s.t += dt; const a = s.m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { s.v[i * 3 + 1] -= dt * 3; a.setXYZ(i, a.getX(i) + s.v[i * 3] * dt, a.getY(i) + s.v[i * 3 + 1] * dt, a.getZ(i) + s.v[i * 3 + 2] * dt); } a.needsUpdate = true; s.m.material.opacity = 1 - s.t / .9; if (s.t > .9) { root.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); s.dead = 1; } } for (let i = sparks.length; i--;) if (sparks[i].dead) sparks.splice(i, 1);
    if (moving) awake = Math.max(awake, .4);
    if (awake > 0) { awake -= dt; write(); }
    for (const c of cells) if (c.s) { c.s.update(t); if (c.hov > .02 && c.s.spin) { c.rot += dt * 1.1 * c.hov; c.s.g.quaternion.copy(c.q).multiply(qq.setFromAxisAngle(Y, c.rot + baseRot(c.e.z))); } }
    gapRect();
  };
  const Y = new T.Vector3(0, 1, 0), qq = new T.Quaternion(), baseRot = z => ((z - 1) * 1.7) % .8 - .4;
  function write() {
    const L = W.led.array, F = W.fx.array;
    cells.forEach((c, i) => {
      zf.set(0, 0, 1).applyQuaternion(c.q); yf.set(0, 1, 0).applyQuaternion(c.q); tmp.copy(c.p).addScaledVector(zf, c.pop - c.gone * .5); m4.compose(tmp, c.q, one); body.setMatrixAt(i, m4); label.setMatrixAt(i, m4); if (glass) glass.setMatrixAt(i, m4); proxy.setMatrixAt(i, m4);
      if (cols.visible) { m4.compose(sc.set(c.p.x, c.p.y - .6, c.p.z), qq.identity(), V.set(1, Math.max(.001, c.h), 1)); cols.setMatrixAt(i, m4); }
      cc.copy(c.led); let k = c.k * (.95 + c.hov * .75); if (c.mark > 0) { cc.lerp(c.markC, Math.min(1, c.mark * 1.6)); k += c.mark * 2.2; } L[i * 4] = cc.r; L[i * 4 + 1] = cc.g; L[i * 4 + 2] = cc.b; L[i * 4 + 3] = k; F[i * 2] = U.lerp(.12, 1, c.dim) * (1 - c.gone * .85) * U.lerp(.35, 1, Math.min(1, c.k + (S.live ? .2 : 0))); F[i * 2 + 1] = c.hov;
      if (c.s) { const g = c.s.g; g.visible = !S.noSample && c.gone < .6; g.position.copy(tmp).addScaledVector(yf, -.11).addScaledVector(zf, -.28); g.quaternion.copy(c.q).multiply(qq.setFromAxisAngle(Y, c.rot + baseRot(c.e.z))); const v = F[i * 2] * (.8 + .35 * c.hov); if (Math.abs(v - (c.sd || 0)) > .004) { c.sd = v; c.s.dim(v); } cc.multiplyScalar(k * .85); for (const m of c.s.solids) m.u.uKey.value.copy(cc); }
    });
    for (const m of [body, label, glass, proxy, cols]) if (m) m.instanceMatrix.needsUpdate = true; W.led.needsUpdate = W.fx.needsUpdate = true;
  }
  // Screen rectangle of the empty space above the transition metals: the readout lives there
  let lg = ''; function gapRect() { let r = null; if (S.layout === 'table') { const a = V.set((2.72 - 9.5) * PX, (5.15 - .55) * PY, 0).applyMatrix4(root.matrixWorld).project(cam), x0 = (a.x + 1) / 2 * E.w, y0 = (1 - a.y) / 2 * E.h, b = V.set((12.32 - 9.5) * PX, (5.15 - 3.2) * PY, 0).applyMatrix4(root.matrixWorld).project(cam); r = [x0, y0, (b.x + 1) / 2 * E.w - x0, (1 - b.y) / 2 * E.h - y0].map(v => Math.round(v * 2) / 2); } const k = String(r); if (k !== lg) { lg = k; PT.emit('gap', r); } }
  W.prepass = r => mirror.render(r, scene, cam);
})(window.PT);
