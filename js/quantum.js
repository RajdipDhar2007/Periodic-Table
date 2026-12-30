/* Electron clouds: hydrogen-like orbitals with Slater-screened charge, ray marched on the GPU. */
(PT => {
  'use strict';
  const T = THREE, U = PT.util, Q = PT.quantum = {}, LN = 'spdf';
  Q.SHELL = ['#ffffff', '#ffd27a', '#ff7f50', '#f0567f', '#b065f0', '#5b86ff', '#3fc8e0', '#5fe0a0'];
  Q.zeff = (e, n, l) => {
    let S = 0; for (const [m, k, c] of e.sub) { const same = m === n && (l < 2 ? k < 2 : k === l), cnt = same ? c - (m === n && k === l ? 1 : 0) : c; if (same) S += cnt * (n === 1 ? .3 : .35); else if (l < 2) { if (m === n - 1) S += .85 * c; else if (m < n - 1) S += c; } else if (m < n || (m === n && k < l)) S += c; }
    return Math.max(1, e.z - S);
  };
  const lag = (k, a, x) => { let p = 1, q = 1 + a - x; if (k === 0) return p; for (let i = 1; i < k; i++) { const r = ((2 * i + 1 + a - x) * q - (i + a) * p) / (i + 1); p = q; q = r; } return q; };
  // Unnormalised radial function R(r), r in bohr
  Q.R = (n, l, Z) => r => { const x = 2 * Z * r / n; return Math.pow(x, l) * Math.exp(-x / 2) * lag(n - l - 1, 2 * l + 1, x); };
  // Real spherical harmonics as Cartesian polynomials on the unit sphere
  const c = Math.sqrt(1 / Math.PI), Y = Q.Y = {
    '0,0': () => .5 * c, '1,0': (x, y, z) => .8660 * c * y, '1,1': x => .8660 * c * x, '1,-1': (x, y, z) => .8660 * c * z,
    '2,0': (x, y, z) => .5590 * c * (3 * y * y - 1), '2,1': (x, y) => 1.9365 * c * x * y, '2,-1': (x, y, z) => 1.9365 * c * z * y, '2,2': (x, y, z) => .9682 * c * (x * x - z * z), '2,-2': (x, y, z) => 1.9365 * c * x * z,
    '3,0': (x, y, z) => .6614 * c * (5 * y * y * y - 3 * y), '3,1': (x, y, z) => .8101 * c * x * (5 * y * y - 1), '3,-1': (x, y, z) => .8101 * c * z * (5 * y * y - 1), '3,2': (x, y, z) => 2.5617 * c * (x * x - z * z) * y, '3,-2': (x, y, z) => 5.1235 * c * x * z * y, '3,3': (x, y, z) => 1.0458 * c * x * (x * x - 3 * z * z), '3,-3': (x, y, z) => 1.0458 * c * z * (3 * x * x - z * z)
  };
  Q.mName = (l, m) => l === 0 ? 's' : l === 1 ? ['pz', 'py', 'px'][m + 1] : l === 2 ? ['dxy', 'dyz', 'dz²', 'dxz', 'dx²−y²'][m + 2] : ['fy(3x²−y²)', 'fxyz', 'fyz²', 'fz³', 'fxz²', 'fz(x²−y²)', 'fx(x²−3y²)'][m + 3];
  const sample = (e, n, l) => { const Z = Q.zeff(e, n, l), R = Q.R(n, l, Z), rm = 5.5 * n * n / Z + 6 * n / Z, N = 1600, P = new Float64Array(N), cdf = new Float64Array(N); let s = 0; for (let i = 0; i < N; i++) { const r = (i + .5) / N * rm; P[i] = (r * R(r)) ** 2; s += P[i]; cdf[i] = s; } const norm = s * rm / N; for (let i = 0; i < N; i++) { P[i] /= norm; cdf[i] /= s; } const q = t => { let a = 0, b = N - 1; while (a < b) { const m = a + b >> 1; cdf[m] < t ? a = m + 1 : b = m; } return (a + .5) / N * rm; }; return { Z, R: r => R(r) / Math.sqrt(norm), rm, P, N, q }; };

  const YG = 'float yl(int k,vec3 d){float x=d.x,y=d.y,z=d.z;if(k==0)return .2821;if(k==1)return .4886*z;if(k==2)return .4886*y;if(k==3)return .4886*x;if(k==4)return 1.0925*x*z;if(k==5)return 1.0925*z*y;if(k==6)return .3154*(3.*y*y-1.);if(k==7)return 1.0925*x*y;if(k==8)return .5463*(x*x-z*z);if(k==9)return .5900*z*(3.*x*x-z*z);if(k==10)return 2.8906*x*z*y;if(k==11)return .4570*z*(5.*y*y-1.);if(k==12)return .3732*(5.*y*y*y-3.*y);if(k==13)return .4570*x*(5.*y*y-1.);if(k==14)return 1.4453*(x*x-z*z)*y;return .5900*x*(x*x-3.*z*z);}';
  const YI = (l, m) => l * l + l + m;
  const FR = `precision highp float;\n#define saturate(a) clamp(a,0.,1.)\nvarying vec3 vP;uniform vec3 uCam,uA,uB;uniform sampler2D tR;uniform int uY,uMode;uniform float uGain,uCut,uTime,uIn,uIso;const float RR=1.32;
    ${YG}
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    float psi(vec3 p){float r=length(p);return texture2D(tR,vec2(min(r/RR,1.),.5)).r*yl(uY,p/max(r,1e-4));}
    void main(){vec3 rd=normalize(vP-uCam);float b=dot(uCam,rd),q=b*b-dot(uCam,uCam)+RR*RR;if(q<0.)discard;q=sqrt(q);float t0=max(-b-q,.02),t1=-b+q;const int N=STEPS;float dt=(t1-t0)/float(N);float t=t0+dt*hash(gl_FragCoord.xy+fract(uTime)*57.);vec3 col=vec3(0.);float a=0.;
      if(uMode==1){float pv=0.;for(int i=0;i<N;i++){vec3 p=uCam+rd*t;float v=psi(p),d=v*v*uIso-1.;if(d>0.){float lo=t-dt,hi=t;for(int k=0;k<7;k++){float m=.5*(lo+hi);float w=psi(uCam+rd*m);if(w*w*uIso>1.)hi=m;else lo=m;}p=uCam+rd*hi;const float e=.006;float s=sign(psi(p));vec3 n=-normalize(vec3(psi(p+vec3(e,0,0))-psi(p-vec3(e,0,0)),psi(p+vec3(0,e,0))-psi(p-vec3(0,e,0)),psi(p+vec3(0,0,e))-psi(p-vec3(0,0,e)))*s+1e-6);
            vec3 base=s>0.?uA:uB;float ndv=saturate(-dot(n,rd));vec3 rf=reflect(rd,n);float key=saturate(dot(n,normalize(vec3(-.5,.8,.6)))),box=smoothstep(.55,.75,rf.y)*smoothstep(.75,.35,abs(rf.x)),strip=smoothstep(.75,.85,abs(rf.x))*smoothstep(.8,.3,abs(rf.y));col=base*(.10+.75*key*key+.18*saturate(-n.y*.5+.5))+vec3(.9,.95,1.)*(box*.55+strip*.3)*(.15+.85*pow(1.-ndv,2.5)+.12)+base*pow(1.-ndv,3.)*.8;a=1.;break;}t+=dt;}}
      else for(int i=0;i<N;i++){vec3 p=uCam+rd*t;float r=length(p);vec3 c;float d;if(uMode==0){float v=psi(p);d=pow(v*v*uGain,.72)*1.25;c=v>0.?uA:uB;c=mix(c,vec3(1.),saturate(d*.05));}else{vec4 s=texture2D(tR,vec2(min(r/RR,1.),.5));d=s.a*1.9;c=s.rgb;}
          d*=1.-uCut*smoothstep(-.015,.015,p.x)*smoothstep(-.015,.015,p.z);d*=smoothstep(RR,RR*.9,r);float da=1.-exp(-d*dt);col+=(1.-a)*c*da*1.9;a+=(1.-a)*da*.62;if(a>.985)break;t+=dt;}
      gl_FragColor=vec4(col*uIn,a*uIn);}`;
  Q.volume = () => {
    const tex = new T.DataTexture(new Float32Array(1024 * 4), 1024, 1, T.RGBAFormat, T.FloatType); tex.minFilter = tex.magFilter = T.LinearFilter; if (!PT.engine.renderer.extensions.has('OES_texture_float_linear')) { tex.minFilter = tex.magFilter = T.NearestFilter; }
    const m = new T.ShaderMaterial({ defines: { STEPS: PT.engine.q.steps }, side: T.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uCam: { value: new T.Vector3() }, uA: { value: new T.Color('#ff9a3d') }, uB: { value: new T.Color('#3f8cff') }, tR: { value: tex }, uY: { value: 0 }, uMode: { value: 2 }, uGain: { value: 1 }, uIso: { value: 1 }, uCut: { value: 0 }, uTime: { value: 0 }, uIn: { value: 1 } }, vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: FR });
    const mesh = new T.Mesh(new T.SphereGeometry(1.36, 48, 32), m), D = tex.image.data; mesh.renderOrder = 3; const inv = new T.Matrix4(); mesh.onBeforeRender = (r, s, cam) => { m.uniforms.uCam.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv.copy(mesh.matrixWorld).invert()); };
    const RR = 1.32;
    return {
      mesh, m,
      orbital(e, n, l, mm, iso) { const s = sample(e, n, l), rx = s.q(.985) * 1.1; let mean = 0, w = 0; for (let i = 0; i < 1024; i++) D[i * 4] = s.R((i + .5) / 1024 * rx); for (let i = 0; i < s.N; i++) { const r = (i + .5) / s.N * s.rm; mean += s.P[i] * s.R(r) ** 2; w += s.P[i]; } mean = mean / w / 12.57; tex.needsUpdate = true; const u = m.uniforms; u.uY.value = YI(l, mm); u.uMode.value = iso ? 1 : 0; const med = s.R(s.q(.62)) ** 2 / 12.57; u.uGain.value = 1 / Math.max(Math.min(mean, med * 9), 1e-12) * .8; u.uIso.value = 1 / (Math.max(med, mean * .02) * .5); return { Z: s.Z, rx, s }; },
      atom(e) { const L = e.sub.map(([n, l, c]) => ({ n, l, c, s: sample(e, n, l) })), rx = Math.max(...L.map(q => q.s.q(.97))) * 1.06; const by = {}; for (const q of L) (by[q.n] = by[q.n] || []).push(q); const cl = {}; for (const n in by) cl[n] = new T.Color(Q.SHELL[n]); const dens = {}; for (const n in by) { const a = new Float32Array(1024); let mx = 0; for (let i = 0; i < 1024; i++) { const r = Q.unmap((i + .5) / 1024) * rx; let v = 0; for (const q of by[n]) { const x = q.s.R(r); v += q.c * x * x * r * r; } a[i] = v; mx = Math.max(mx, v); } for (let i = 0; i < 1024; i++) a[i] = Math.pow(a[i] / mx, 2.3); dens[n] = a; }
        const K = Object.keys(by).length; for (let i = 0; i < 1024; i++) { let R = 0, G = 0, B = 0, A = 0; for (const n in dens) { const v = dens[n][i] * (.62 + .5 * n / K); R += cl[n].r * v; G += cl[n].g * v; B += cl[n].b * v; A += v; } const k = Math.max(A, 1e-6); D[i * 4] = R / k; D[i * 4 + 1] = G / k; D[i * 4 + 2] = B / k; D[i * 4 + 3] = A; } tex.needsUpdate = true; m.uniforms.uMode.value = 2; return { rx, L }; }
    };
  };
  // Whole-atom view stretches the radius so inner shells are visible
  Q.map = r => Math.pow(r, .42); Q.unmap = u => Math.pow(u, 1 / .42);
  // Simulated detections: every dot is one electron position drawn from |ψ|²
  Q.dots = (e, what, info, count) => {
    const p = new Float32Array(count * 3), c = new Float32Array(count * 3), col = new T.Color(), A = new T.Color('#ff9a3d'), B = new T.Color('#4f98ff'), RR = 1.32, dir = () => { const y = Math.random() * 2 - 1, a = Math.random() * 6.2832, q = Math.sqrt(1 - y * y); return [q * Math.cos(a), y, q * Math.sin(a)]; };
    if (what) { const [n, l, m] = what, f = Y[l + ',' + m]; let mx = 0; for (let i = 0; i < 600; i++) mx = Math.max(mx, f(...dir()) ** 2); for (let i = 0; i < count; i++) { let d, v; do { d = dir(); v = f(...d); } while (Math.random() * mx * 1.05 > v * v); const r = info.s.q(Math.random()), R = r / info.rx * RR; p.set([d[0] * R, d[1] * R, d[2] * R], i * 3); col.copy(v * info.s.R(r) > 0 ? A : B); c.set([col.r * 1.8, col.g * 1.8, col.b * 1.8], i * 3); } }
    else { const tot = e.z, cum = []; let s = 0; for (const q of info.L) cum.push(s += q.c / tot); for (let i = 0; i < count; i++) { const t = Math.random(), q = info.L[Math.max(0, cum.findIndex(v => t <= v))] || info.L[0], d = dir(), R = Math.min(1, Q.map(q.s.q(Math.random()) / info.rx)) * RR; p.set([d[0] * R, d[1] * R, d[2] * R], i * 3); col.set(Q.SHELL[q.n]); c.set([col.r * 1.8, col.g * 1.8, col.b * 1.8], i * 3); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setDrawRange(0, 0);
    const pts = new T.Points(g, new T.PointsMaterial({ size: .042, map: PT.mat.glowTex(), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 1 })); pts.frustumCulled = false; pts.userData.n = count; return pts;
  };
  Q.LN = LN;
})(window.PT);
