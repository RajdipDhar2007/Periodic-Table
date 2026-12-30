/* Compare: the real close-up samples side by side, each drawn into its own small canvas by the main renderer. */
(PT => {
  'use strict';
  const T = THREE, U = PT.util, M = PT.mat, E = PT.engine, C = PT.compare = {};
  let scene, cam, comp, bloom, final, key, rimL, rimR, bg, ring, items = [], side = 0, odd = 0;

  const init = () => {
    scene = new T.Scene(); scene.environment = E.env; scene.background = new T.Color(0x050506); cam = new T.PerspectiveCamera(30, 1, .05, 40);
    key = new T.SpotLight('#fff0dc', 60, 14, .5, .7, 1.6); key.position.set(-2.6, 4.2, 3.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow, { bias: -.0004, normalBias: .012, radius: 4 }); key.shadow.camera.near = 1; key.shadow.camera.far = 12; scene.add(key, key.target);
    rimL = new T.PointLight('#fff', 9, 9, 1.7); rimL.position.set(2.8, 1.4, -2.2); rimR = new T.PointLight('#fff', 5, 9, 1.7); rimR.position.set(-2.9, .2, -2); scene.add(rimL, rimR);
    // The same stand and backdrop as the element's own page
    const p = PT.stage.plinth.clone(); ring = p.children[1]; ring.material = ring.material.clone(); p.visible = true; scene.add(p);
    bg = PT.stage.bg.clone(); bg.material = bg.material.clone(); cam.add(bg); scene.add(cam);
    comp = new T.EffectComposer(E.renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: E.q.msaa })); comp.setPixelRatio(1); comp.addPass(new T.RenderPass(scene, cam));
    bloom = new T.UnrealBloomPass(new T.Vector2(4, 4), .2, .5, 1.5); comp.addPass(bloom); const td = E.final.uniforms.tDiffuse, tv = td.value; td.value = null; final = new T.ShaderPass(E.final.material.clone()); td.value = tv; final.material.toneMapped = false; comp.addPass(final);
    final.uniforms.uExp.value = 1.05; final.uniforms.uVig.value = .45; final.uniforms.uZoom.value = final.uniforms.uFade.value = 0;
  };

  const make = e => {
    const s = PT.specimens.build(e, true), g = new T.Group(), sh = M.shadow(1.9, .75), cc = new T.Color(PT.catColor(e)); s.g.scale.setScalar(1.42); s.g.position.y = -.78; sh.position.y = -.775; g.add(s.g, sh); g.visible = false; scene.add(g); s.set(298.15);
    s.g.traverse(o => { if (o.isMesh && !o.material.transparent && !o.material.transmission) o.castShadow = true; });
    return { e, s, g, cc, tight: !['tube', 'trace'].includes(s.r.t), hold: 0 };
  };
  const drop = i => { scene.remove(i.g); E.dispose(i.g); };

  // Give each canvas its element. Samples already on show are kept.
  C.mount = l => {
    if (!E.ok) return; if (!scene) init(); const old = items; items = l.map(([cv, e]) => { const k = old.findIndex(o => o.e === e), i = k < 0 ? make(e) : old.splice(k, 1)[0]; i.cv = cv; i.cx = cv.getContext('2d'); drag(i, cv); return i; });
    old.forEach(drop); E.pre = draw; C.items = items;
  };

  // Drag to turn a sample; a plain click follows the link to its page
  const drag = (i, cv) => {
    let x = null, far = 0; const a = cv.parentNode; a.draggable = false; cv.onpointerdown = e => { x = e.clientX; far = 0; i.hold = 1; try { cv.setPointerCapture(e.pointerId); } catch (_) { /* released already */ } };
    cv.onpointermove = e => { if (x == null) return; const d = e.clientX - x; x = e.clientX; far += Math.abs(d); i.s.g.rotation.y += d * .012; }; cv.onpointerup = cv.onpointercancel = () => { x = null; i.hold = 0; }; a.onclick = e => { if (far > 6) e.preventDefault(); };
  };

  const draw = (dt, t) => {
    if (!items.length || !items[0].cv.isConnected) { items.forEach(drop); items = C.items = []; E.pre = null; return; }
    if (E.name === 'low' && (odd ^= 1)) return;
    const r = E.renderer, pr = r.getPixelRatio(), W = r.domElement.width, H = r.domElement.height, vp = r.getViewport(new T.Vector4());
    const n = Math.max(64, Math.min(W, H, Math.round(items[0].cv.clientWidth * (E.q.glass ? 2 : Math.min(devicePixelRatio || 1, 2))))); if (n !== side) { side = n; comp.setSize(n, n); }
    for (const i of items) {
      const b = i.cv.getBoundingClientRect(); if (b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > innerWidth) continue;
      if (i.cv.width !== n) i.cv.width = i.cv.height = n; i.s.update(t); if (i.s.spin && PT.settings.motion && !i.hold) i.s.g.rotation.y += dt * .3;
      i.g.visible = true; rimL.color.copy(i.cc).lerp(U.white || (U.white = new T.Color('#fff')), .35); rimR.color.copy(i.cc).lerp(U.blue || (U.blue = new T.Color('#9db8ff')), .4); bg.material.uniforms.uC.value.copy(i.cc); ring.material.color.copy(i.cc).multiplyScalar(1.5);
      bloom.strength = i.tight ? .2 : .5; bloom.radius = i.tight ? .5 : .6; bloom.threshold = i.tight ? 1.5 : 1; final.uniforms.uTime.value = t;
      cam.position.set(.55, .46, 3.95); cam.lookAt(0, -.07, 0); r.setViewport(0, 0, n / pr, n / pr); comp.render(dt); i.cx.drawImage(r.domElement, 0, H - n, n, n, 0, 0, n, n); i.g.visible = false;
    }
    r.setViewport(vp);
  };
})(window.PT);
