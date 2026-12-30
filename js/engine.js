/* Engine: renderer, HDR pipeline, studio lighting, adaptive quality, view switching. */
(PT => {
  'use strict';
  const T = THREE, U = PT.util;
  const E = PT.engine = { view: null, time: 0, w: 1, h: 1, inset: { l: 0, r: 0, t: 0, b: 0 }, ok: false };
  const Q = {
    low: { dpr: 1, msaa: 0, bloom: 1, mirror: 0, seg: 9, steps: 48, glass: 0, tex: .5 },
    medium: { dpr: 1.25, msaa: 4, bloom: 1, mirror: 0, seg: 13, steps: 72, glass: 0, tex: .75 },
    high: { dpr: 1.75, msaa: 4, bloom: 1, mirror: .5, seg: 18, steps: 100, glass: 1, tex: 1 },
    ultra: { dpr: 2, msaa: 8, bloom: 1, mirror: .75, seg: 26, steps: 150, glass: 1, tex: 1 }
  };
  const FINAL = {
    uniforms: { tDiffuse: { value: null }, uExp: { value: 1 }, uVig: { value: .5 }, uTime: { value: 0 }, uZoom: { value: 0 }, uFade: { value: 0 }, uC: { value: new T.Vector2(.5, .5) } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse;uniform float uExp,uVig,uTime,uZoom,uFade;uniform vec2 uC;
      vec3 aces(vec3 c){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
        c=A*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);return clamp(B*c,0.,1.);}
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec3 c;vec2 d=vUv-uC;
        if(uZoom>.002){c=vec3(0.);float j=hash(vUv+fract(uTime));for(int i=0;i<14;i++){float k=(float(i)+j)/14.;c+=texture2D(tDiffuse,vUv-d*k*uZoom).rgb;}c/=14.;}
        else c=texture2D(tDiffuse,vUv).rgb;
        c*=uExp*(1.-uFade);c*=mix(1.,1.-smoothstep(.25,1.05,length((vUv-.5)*vec2(1.25,1.1))),uVig);
        c=aces(c*1.25);c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(vec3(.0031308),c));
        c+=(hash(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.016;gl_FragColor=vec4(c,1.);}`
  };

  E.init = canvas => {
    let r; try { r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch (e) { return false; }
    E.renderer = r; r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.setClearColor(0x000000, 1); r.info.autoReset = false;
    const gl = r.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'); E.gpu = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '');
    const phone = matchMedia('(pointer: coarse)').matches, soft = /swiftshader|llvmpipe|software|basic render/i.test(E.gpu), strong = /rtx|radeon rx|apple m\d|geforce/i.test(E.gpu);
    E.auto = soft ? 'low' : phone ? 'medium' : strong ? 'high' : 'medium';
    E.name = PT.settings.quality === 'auto' ? E.auto : PT.settings.quality; if (!Q[E.name]) E.name = 'medium'; E.q = Q[E.name]; E.dpr = Math.min(devicePixelRatio || 1, E.q.dpr);
    E.maxAniso = r.capabilities.getMaxAnisotropy();
    const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: E.q.msaa }); const c = E.composer = new T.EffectComposer(r, rt);
    E.rp = new T.RenderPass(new T.Scene(), new T.PerspectiveCamera()); c.addPass(E.rp);
    E.bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), .5, .6, 1); c.addPass(E.bloom);
    E.final = new T.ShaderPass(FINAL); E.final.material.toneMapped = false; c.addPass(E.final);
    E.env = studio(r); E.ok = true; addEventListener('resize', E.resize); E.resize();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); E.lost = true; PT.emit('gl-lost'); });
    canvas.addEventListener('webglcontextrestored', () => location.reload());
    r.setAnimationLoop(frame); return true;
  };
  E.resize = () => {
    const w = E.w = innerWidth, h = E.h = innerHeight; E.renderer.setPixelRatio(E.dpr); E.renderer.setSize(w, h, false); E.composer.setPixelRatio(E.dpr); E.composer.setSize(w, h);
    if (E.view) fit(E.view);
  };
  const fit = v => {
    const c = v.camera, i = E.inset; c.aspect = E.w / E.h; c.setViewOffset(E.w, E.h, (i.r - i.l) / 2, (i.b - i.t) / 2, E.w, E.h); c.updateProjectionMatrix();
    E.final.uniforms.uC.value.set(.5 - (i.r - i.l) / 2 / E.w, .5 + (i.b - i.t) / 2 / E.h); v.resize && v.resize(E.w - i.l - i.r, E.h - i.t - i.b);
  };
  let insetGoal = null;
  E.setInset = (i, now) => { insetGoal = Object.assign({ l: 0, r: 0, t: 0, b: 0 }, i); if (now) { E.inset = { ...insetGoal }; if (E.view) fit(E.view); } };
  E.use = v => {
    if (E.view === v) return; if (E.view && E.view.leave) E.view.leave(); E.view = v; E.rp.scene = v.scene; E.rp.camera = v.camera;
    const b = Object.assign({ s: .45, r: .55, t: 1 }, v.bloom); E.bloom.strength = b.s; E.bloom.radius = b.r; E.bloom.threshold = b.t; E.final.uniforms.uExp.value = v.exposure || 1; E.final.uniforms.uVig.value = v.vignette == null ? .5 : v.vignette;
    if (insetGoal) E.inset = { ...insetGoal }; fit(v); v.enter && v.enter();
  };
  // Cut between views under a zoom blur
  let trans = null;
  E.cut = (fn, dir = 1, dur = 1) => { if (!PT.settings.motion) { fn(); E.final.uniforms.uFade.value = 0; return; } if (trans && !trans.done) trans.fn(); trans = { t: 0, fn, dir, dur: .85 * dur, done: false }; };

  let last = 0, slow = 0, fast = 0, frames = 0, acc = 0;
  function frame(ms) {
    if (document.hidden || E.lost || E.paused) { last = ms; return; }
    const raw = Math.min(.25, (ms - last) / 1000 || .016), dt = Math.min(.05, raw); last = ms; E.time += dt; frames++; acc += raw; if (acc >= 1) { E.fps = frames / acc; frames = acc = 0; }
    // Adaptive resolution: only in auto mode, and only after sustained evidence
    if (PT.settings.quality === 'auto' && E.view && !trans && E.time > 4) {
      if (raw > .03) slow += raw; else slow = Math.max(0, slow - raw * .5); fast = raw < .0125 ? fast + raw : 0;
      const cap = Math.min(devicePixelRatio || 1, E.q.dpr);
      if (slow > 1.6 && E.dpr > .6) { E.dpr = Math.max(.6, E.dpr * .8); slow = 0; E.resize(); } else if (fast > 12 && E.dpr < cap && !E.raised) { E.dpr = Math.min(cap, E.dpr * 1.15); fast = 0; E.raised = true; E.resize(); }
    }
    const f = E.final.uniforms; f.uTime.value = E.time;
    if (trans) {
      trans.t += dt / trans.dur; const k = trans.t;
      if (k < .5) { const a = U.smooth(k * 2); f.uZoom.value = a * .55 * trans.dir; f.uFade.value = a * a; }
      else { if (!trans.done) { trans.done = true; trans.fn(); } const a = 1 - U.smooth((k - .5) * 2); f.uZoom.value = a * .3 * trans.dir; f.uFade.value = a * a; if (k >= 1) { trans = null; f.uZoom.value = f.uFade.value = 0; } }
    }
    if (insetGoal) { let mv = false; for (const k in insetGoal) { const d = insetGoal[k] - E.inset[k]; if (Math.abs(d) > .5) { E.inset[k] += d * Math.min(1, dt * 7); mv = true; } else if (d) { E.inset[k] = insetGoal[k]; mv = true; } } if (mv && E.view) fit(E.view); }
    if (!E.view) return; E.view.update && E.view.update(dt, E.time); E.renderer.info.reset(); if (E.pre && !trans) E.pre(dt, E.time); E.view.prepass && E.view.prepass(E.renderer); E.composer.render(dt); PT.emit('frame', dt);
  }
  E.snapshot = () => { E.composer.render(0); return new Promise(r => E.renderer.domElement.toBlob(r, 'image/png')); };

  // A photographer's studio: dark room, softboxes, strip lights. Baked to a PMREM environment.
  function studio(r) {
    const s = new T.Scene(), box = new T.BoxGeometry(1, 1, 1);
    const add = (col, k, x, y, z, w, h, d) => { const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.scale.set(w, h, d); s.add(m); return m; };
    const room = new T.Mesh(box, new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){float y=p.y+.5;gl_FragColor=vec4(mix(vec3(.018,.017,.016),vec3(.055,.06,.07),y*y)*1.5,1.);}' })); room.scale.set(24, 16, 24); s.add(room);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) add('#fff6ea', 4.6, -4.1 + i * 2.75, 7.4, -1.6 + j * 3.6, 2.5, .1, 3.3);     // overhead bank with frame gaps
    add('#ffe2bd', 6.5, -10.4, 2.6, 3.5, .1, 6.6, 3.4); add('#cfe2ff', 4.6, 10.4, 2.2, 2, .1, 7.6, 2.2); add('#dfe9ff', 3.4, 10.4, 2.2, 5.4, .1, 7.6, .7);   // warm key, cool strips
    add('#fff', 1.7, -4.6, 1.8, 11.4, 1.2, 8, .1); add('#fff', 1.3, 5.6, 2.6, 11.4, 4.6, 3.2, .1);                                          // behind camera
    add('#ffcf9a', 1.4, 0, -7.6, 3, 14, .1, 7); add('#9fb7ff', 3, -7, 4, -11.4, 1, 7, .1); add('#fff', 1.6, 6, 3, -11.4, 3, 2, .1);
    const p = new T.PMREMGenerator(r), t = p.fromScene(s, .012, .1, 60).texture; p.dispose(); return t;
  }

  // Blurred planar reflection for polished floors
  E.Mirror = class {
    constructor(y, opt = {}) {
      this.y = y; this.on = E.q.mirror > 0; this.cam = new T.PerspectiveCamera(); this.m = new T.Matrix4(); const s = Math.round(1024 * (E.q.mirror || .1));
      this.rt = new T.WebGLRenderTarget(s * 2, s, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
      const mat = this.mat = new T.MeshStandardMaterial({ color: opt.color || 0x17181b, roughness: opt.rough || .5, metalness: 0, envMapIntensity: opt.env == null ? .25 : opt.env, transparent: true });
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, { tMir: { value: this.rt.texture }, uMM: { value: this.m }, uK: { value: this.on ? (opt.k || .5) : 0 }, tN: { value: PT.mat.noise() }, uFar: { value: opt.far || 26 } });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vMir;varying vec3 vWP;uniform mat4 uMM;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp_=modelMatrix*vec4(transformed,1.);vWP=wp_.xyz;vMir=uMM*wp_;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMir;varying vec3 vWP;uniform sampler2D tMir,tN;uniform float uK,uFar;')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nvec4 n1=texture2D(tN,vWP.xz*.09),n2=texture2D(tN,vWP.xz*.5);float wear=n1.b*.65+n2.b*.35;roughnessFactor=clamp(roughnessFactor*(.6+wear*.8),.05,1.);')
          .replace('#include <opaque_fragment>', `vec3 vd=normalize(vViewPosition);float fr=.12+.88*pow(1.-saturate(dot(normal,vd)),3.5);vec2 mu=vMir.xy/vMir.w+(n2.rg-.5)*.012;float lod=1.2+wear*2.6;
            vec3 rf=vec3(0.);for(int i=0;i<4;i++){float a=float(i)*1.5708+.6;rf+=textureLod(tMir,mu+vec2(cos(a),sin(a))*.0035*lod,lod).rgb;}outgoingLight+=min(rf*.25,vec3(6.))*fr*uK*(1.15-wear*.6);
            diffuseColor.a*=1.-smoothstep(uFar*.25,uFar,length(vWP.xz));${opt.wall ? 'diffuseColor.a*=smoothstep(-1.7,8.,vWP.z);' : ''}\n#include <opaque_fragment>`);
      };
      this.mesh = new T.Mesh(new T.PlaneGeometry(120, 120), mat); this.mesh.rotation.x = -Math.PI / 2; this.mesh.position.y = y; this.mesh.receiveShadow = true; this.mesh.renderOrder = -4;
    }
    render(r, scene, cam) {
      if (!this.on || !this.mesh.visible || cam.getWorldPosition(new T.Vector3()).y <= this.y) return;
      const v = this.cam, y = this.y, cp = cam.getWorldPosition(new T.Vector3()), f = new T.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new T.Quaternion())), u = new T.Vector3(0, 1, 0).applyQuaternion(cam.getWorldQuaternion(new T.Quaternion()));
      v.position.set(cp.x, 2 * y - cp.y, cp.z); v.up.set(u.x, -u.y, u.z); v.lookAt(cp.x + f.x, 2 * y - cp.y - f.y, cp.z + f.z); v.near = cam.near; v.far = cam.far; v.updateMatrixWorld(); v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrix.elements[8] *= -1; // the mirrored view is flipped in x, so an off-centre frustum flips too
      this.m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
      const pl = new T.Plane(new T.Vector3(0, 1, 0), -y).applyMatrix4(v.matrixWorldInverse), cl = new T.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), pe = v.projectionMatrix.elements, qv = new T.Vector4((Math.sign(cl.x) + pe[8]) / pe[0], (Math.sign(cl.y) + pe[9]) / pe[5], -1, (1 + pe[10]) / pe[14]);
      cl.multiplyScalar(2 / cl.dot(qv)); pe[2] = cl.x; pe[6] = cl.y; pe[10] = cl.z + 1; pe[14] = cl.w; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
      this.mesh.visible = false; const au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(scene, v); r.setRenderTarget(null); r.shadowMap.autoUpdate = au; this.mesh.visible = true;
    }
  };

  // Fit distance for a box (w,h) inside the free area
  E.fitDist = (cam, w, h) => { const i = insetGoal || E.inset, fw = E.w - i.l - i.r, fh = E.h - i.t - i.b, t = Math.tan(cam.fov * Math.PI / 360); return Math.max(h * E.h / fh / 2 / t, w * E.w / fw / 2 / (t * cam.aspect)); };
  E.dispose = o => o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach(x => { if (!x.keep) x.dispose(); }); if (m.customDepthMaterial) m.customDepthMaterial.dispose(); });
})(window.PT);
