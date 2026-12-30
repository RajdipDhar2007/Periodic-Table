/* Materials: measured metal colours, procedural micro-surface, melting, incandescence, glass, gas and plasma. */
(PT => {
  'use strict';
  const T = THREE, U = PT.util, M = PT.mat = {};
  // Tileable noise: RG = surface slope, B = height, A = fine scratches
  let nt; M.noise = () => {
    if (nt) return nt; const N = 256, h = new Float32Array(N * N), r = U.rng(7);
    const oct = (f, a, warp) => { const g = new Float32Array(f * f).map(() => r()); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * f, v = y / N * f, i = Math.floor(u), j = Math.floor(v), s = U.smooth(u - i), t = U.smooth(v - j), q = (a, b) => g[(b % f) * f + a % f]; const n = U.lerp(U.lerp(q(i, j), q(i + 1, j), s), U.lerp(q(i, j + 1), q(i + 1, j + 1), s), t); h[y * N + x] += a * (warp ? Math.abs(n * 2 - 1) : n); } };
    oct(4, .34); oct(8, .24); oct(16, .18, 1); oct(32, .12); oct(64, .08); oct(128, .05);
    const d = new Uint8Array(N * N * 4), sc = new Float32Array(N * N);
    for (let k = 0; k < 260; k++) { let x = r() * N, y = r() * N; const a = r() * 6.28, l = 20 + r() * 90, w = .2 + r() * .8; for (let i = 0; i < l; i++) { sc[((y | 0) & 255) * N + ((x | 0) & 255)] += w; x += Math.cos(a) + N; y += Math.sin(a) + N; x %= N; y %= N; } }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]; d[i * 4] = U.clamp(127.5 + dx * 900, 0, 255); d[i * 4 + 1] = U.clamp(127.5 + dy * 900, 0, 255); d[i * 4 + 2] = U.clamp(h[i] * 255, 0, 255); d[i * 4 + 3] = U.clamp(sc[i] * 160, 0, 255); }
    nt = new T.DataTexture(d, N, N, T.RGBAFormat); nt.wrapS = nt.wrapT = T.RepeatWrapping; nt.minFilter = T.LinearMipmapLinearFilter; nt.magFilter = T.LinearFilter; nt.generateMipmaps = true; nt.anisotropy = 8; nt.needsUpdate = true; return nt;
  };
  // Blackbody colour (linear RGB) times a compressed brightness; visible from the Draper point, 798 K
  M.black = (K, out = new T.Color()) => {
    const t = U.clamp(K, 1000, 12000) / 100; let r, g, b;
    r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -.1332); g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -.0755); b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
    out.setRGB(U.clamp(r / 255), U.clamp(g / 255), U.clamp(b / 255), T.SRGBColorSpace); if (K < 1300) { out.g *= .45 + .55 * U.clamp((K - 700) / 600); out.b *= .2; }
    const k = K < 780 ? 0 : Math.pow((K - 780) / 1000, 1.6) * 1.15; return out.multiplyScalar(Math.min(k, 9));
  };

  const MELT_V = `uniform float uMelt,uTime,uShrink;uniform vec3 uC,uS;varying vec3 vOP;varying vec3 vON;
    void melt(inout vec3 p,inout vec3 n){ if(uMelt>.001){ vec3 d=normalize((p-uC)/max(uS,vec3(.001)));float w=sin(d.x*5.+uTime*1.7)*cos(d.z*4.-uTime*1.3)*.035;
      float R=max(uS.x,uS.z);vec3 e=vec3(R*1.06,uS.y*.42,R*1.06);vec3 q=vec3(uC.x,0.,uC.z)+vec3(d.x*e.x,max(0.,d.y*.86+.38)*e.y*(1.+w),d.z*e.z);vec3 m=normalize(vec3(d.x/e.x,max(d.y,-.12)/e.y,d.z/e.z));m.xz+=vec2(cos(d.x*5.+uTime*1.7),sin(d.z*4.-uTime*1.3))*.05;
      float k=smoothstep(0.,1.,uMelt);p=mix(p,q,k);n=normalize(mix(n,m,k)); } p=mix(p,vec3(uC.x,0.,uC.z),uShrink); }`;
  // Physical material with object-space micro relief, patina, melting and glow
  M.solid = o => {
    const m = new T.MeshPhysicalMaterial({ color: o.c || '#ccc', metalness: o.m == null ? 1 : o.m, roughness: o.r == null ? .3 : o.r, clearcoat: o.cc || 0, clearcoatRoughness: .12, envMapIntensity: o.env || 1, vertexColors: !!o.vc });
    if (o.ior) m.ior = o.ior; if (o.sheen) { m.sheen = 1; m.sheenColor = new T.Color(o.sheen); m.sheenRoughness = .4; } if (o.irid) { m.iridescence = 1; m.iridescenceIOR = 1.9; m.iridescenceThicknessMinimum = 180; m.iridescenceThicknessMaximum = 620; }
    const u = m.u = { uMelt: { value: 0 }, uShrink: { value: 0 }, uTime: { value: 0 }, uC: { value: new T.Vector3(0, .4, 0) }, uS: { value: new T.Vector3(.4, .4, .4) }, tN: { value: M.noise() }, uBump: { value: o.b == null ? .25 : o.b }, uBS: { value: o.bs || 1.3 }, uPat: { value: new T.Color(o.pc || '#000') }, uPA: { value: o.pa || 0 }, uGlow: { value: new T.Color(0, 0, 0) }, uDim: { value: 1 }, uKey: { value: new T.Color(0, 0, 0) }, uSelf: { value: new T.Color(o.glow || '#000').multiplyScalar(o.gk || 0) }, uFilm: { value: o.film || 0 } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + MELT_V)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 mp=position;melt(mp,objectNormal);vON=objectNormal;vOP=position;').replace('#include <begin_vertex>', 'vec3 transformed=mp;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform mat3 normalMatrix;uniform sampler2D tN;uniform float uBump,uBS,uPA,uMelt,uDim,uFilm;uniform vec3 uPat,uGlow,uSelf,uKey;varying vec3 vOP;varying vec3 vON;vec4 gN;float gH;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          {vec3 a=pow(abs(normalize(vON)),vec3(4.));a/=a.x+a.y+a.z;vec3 q=vOP*uBS;vec4 X=texture2D(tN,q.zy),Y=texture2D(tN,q.xz),Z=texture2D(tN,q.xy);vec4 X2=texture2D(tN,q.zy*3.7+.3),Y2=texture2D(tN,q.xz*3.7+.3),Z2=texture2D(tN,q.xy*3.7+.3);
          vec3 g=a.x*vec3(0.,(X.g-.5),(X.r-.5))+a.y*vec3((Y.r-.5),0.,(Y.g-.5))+a.z*vec3((Z.r-.5),(Z.g-.5),0.);g+=.5*(a.x*vec3(0.,(X2.g-.5),(X2.r-.5))+a.y*vec3((Y2.r-.5),0.,(Y2.g-.5))+a.z*vec3((Z2.r-.5),(Z2.g-.5),0.));
          gN=vec4(g*2.,dot(a,vec3(X.a,Y.a,Z.a)));gH=dot(a,vec3(X.b,Y.b,Z.b))*.7+dot(a,vec3(X2.b,Y2.b,Z2.b))*.3;}
          float pat=uPA*smoothstep(.62-uPA*.35,.75,gH)*(1.-uMelt);diffuseColor.rgb=mix(diffuseColor.rgb,uPat,pat);
          if(uFilm>0.){float ph=gH*7.+vOP.y*5.+dot(vON,vec3(1.3,.7,2.1))*1.4;diffuseColor.rgb*=mix(vec3(1.),.6+.4*cos(6.283*(ph*.42+vec3(0.,.33,.67))),uFilm);}`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(mix(roughnessFactor*(.62+gH*.8)+gN.a*.1+pat*.35,.06,uMelt*.9),.03,1.);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-pat*.75;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec3 oN=normalize(vON),g=gN.xyz;normal=normalize(normalMatrix*normalize(oN-uBump*(1.-uMelt*.9)*(g-oN*dot(g,oN))));}')
        .replace('#include <opaque_fragment>', 'float edge=.72+.5*gH;{float pk=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));outgoingLight*=pk>.7?(.7+(pk-.7)/(1.+(pk-.7)*.8))/pk:1.;}outgoingLight=outgoingLight*(1.-.55*saturate(uGlow.r))+uGlow*edge*edge*(.75+.5*pow(saturate(dot(normal,normalize(vViewPosition))),1.5))+uSelf*(.35+.9*gH);{float up=normalize(vON).y;outgoingLight+=diffuseColor.rgb*uKey*(.12+.5*pow(saturate(up*.5+.5),2.5));}outgoingLight*=uDim;\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'solid'; return m;
  };
  M.depth = m => { const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); d.onBeforeCompile = s => { Object.assign(s.uniforms, m.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + MELT_V).replace('#include <begin_vertex>', 'vec3 transformed=position,nn=vec3(0.,1.,0.);melt(transformed,nn);'); }; d.customProgramCacheKey = () => 'solidd'; return d; };

  // Thin glass: keeps full-strength reflections without a transmission pass
  M.glass = (o = {}) => {
    const m = new T.MeshPhysicalMaterial({ color: o.c || '#ffffff', roughness: o.r || .04, metalness: 0, transparent: true, opacity: o.o == null ? .05 : o.o, depthWrite: false, side: o.side || T.FrontSide, envMapIntensity: o.env || 1.1, premultipliedAlpha: true });
    m.u = { uDim: { value: 1 } }; m.onBeforeCompile = s => { s.uniforms.uDim = m.u.uDim; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDim;').replace('#include <opaque_fragment>', 'vec3 sp=reflectedLight.directSpecular+reflectedLight.indirectSpecular;float rim=pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),3.);float al=clamp(opacity+rim*.35,0.,1.);gl_FragColor=vec4((sp+(outgoingLight-sp)*al)*uDim,al);').replace('#include <premultiplied_alpha_fragment>', ''); };
    m.customProgramCacheKey = () => 'glass'; return m;
  };
  M.realGlass = (o = {}) => new T.MeshPhysicalMaterial({ color: o.c || '#ffffff', roughness: .02, metalness: 0, transmission: 1, thickness: o.t || .06, ior: o.ior || 1.47, attenuationColor: new T.Color(o.ac || '#ffffff'), attenuationDistance: o.ad || 10, dispersion: o.disp || 0, envMapIntensity: 1.1, specularIntensity: 1 });

  const VN = 'varying vec3 vN,vV,vP;void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;}';
  const NOISE = 'float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}';
  M.NOISE = NOISE;
  // Vapour: thicker where the line of sight is longer
  M.gas = o => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uCol: { value: new T.Color(o.c) }, uA: { value: o.a == null ? .5 : o.a }, uTime: { value: 0 }, uDim: { value: 1 } }, vertexShader: VN,
    fragmentShader: NOISE + 'varying vec3 vN,vV,vP;uniform vec3 uCol;uniform float uA,uTime,uDim;void main(){float d=abs(dot(normalize(vN),normalize(vV)));float n=n3(vP*4.+vec3(0.,-uTime*.25,uTime*.1))*.6+n3(vP*9.-vec3(uTime*.2))*.4;float a=uA*d*(.55+.75*n);gl_FragColor=vec4(uCol*uDim*(.5+.7*n),clamp(a,0.,.95));}' });
  // Low-pressure discharge: bright capillary, soft sheath, drifting striations
  M.plasma = o => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uCol: { value: new T.Color(o.c) }, uK: { value: o.k || 1 }, uOn: { value: 1 }, uTime: { value: 0 }, uDim: { value: 1 }, uStr: { value: o.str || 0 } }, vertexShader: VN,
    fragmentShader: NOISE + 'varying vec3 vN,vV,vP;uniform vec3 uCol;uniform float uK,uTime,uOn,uDim,uStr;void main(){float d=abs(dot(normalize(vN),normalize(vV)));float s=mix(1.,.55+.45*sin(vP.y*46.-uTime*5.),uStr);float f=.93+.07*sin(uTime*47.)*n3(vec3(uTime*9.));vec3 c=uCol*uK*s*f*(pow(d,1.6)*.8+pow(d,7.)*1.5);c+=vec3(1.,.93,.9)*uK*pow(d,12.)*.55*s;gl_FragColor=vec4(c*uOn*uDim,1.);}' });
  M.glowTex = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,255,255,.5)'); g.addColorStop(.45, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); t = new T.CanvasTexture(c); return t; }; })();
  M.glow = (c, k = 1, s = 1) => { const m = new T.Sprite(new T.SpriteMaterial({ map: M.glowTex(), color: new T.Color(c).multiplyScalar(k), blending: T.AdditiveBlending, transparent: true, depthWrite: false })); m.scale.setScalar(s); return m; };
  M.shadow = (() => { let t; return (s = 1, a = .8) => { if (!t) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(.5, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); t = new T.CanvasTexture(c); } const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: t, transparent: true, opacity: a, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .004; m.scale.setScalar(s); return m; }; })();
  // Diamond: every pixel is traced through the cut stone. Rays refract in, bounce off the facets
  // (total internal reflection) and leave as separated colours, which is where the fire comes from.
  M.diamond = geo => {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), pl = [];
    for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); C.fromBufferAttribute(p, i + 2).sub(A); const n = B.cross(C).normalize(), d = n.dot(A); if (n.lengthSq() > .5 && !pl.some(q => q.x * n.x + q.y * n.y + q.z * n.z > .9995 && Math.abs(q.w - d) < .002)) pl.push(new T.Vector4(n.x, n.y, n.z, d)); }
    return new T.ShaderMaterial({
      uniforms: { uP: { value: pl } }, defines: { N: pl.length },
      vertexShader: 'varying vec3 vO,vD;void main(){vec4 w=modelMatrix*vec4(position,1.);vec3 c=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;vO=position;vD=position-c;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 vO,vD;uniform vec4 uP[N];uniform mat4 modelMatrix;
        float box(vec3 d,vec3 c,float s,float e){return smoothstep(s-e,s+e,dot(d,normalize(c)));}
        float env(vec3 d){float v=.05+.16*smoothstep(-.3,1.,d.y);v+=1.5*box(d,vec3(-.6,.9,.5),.9,.025)+1.15*box(d,vec3(.9,.55,.35),.93,.02)+.8*box(d,vec3(.1,.3,-1.),.9,.03)+1.*box(d,vec3(-.9,.1,-.4),.95,.015)+.55*box(d,vec3(0.,-.4,1.),.95,.02)+1.3*box(d,vec3(.2,1.,.05),.965,.01);return v;}
        float hit(vec3 o,vec3 d,out vec3 n){float t=1e3;n=vec3(0.,1.,0.);for(int i=0;i<N;i++){float k=dot(uP[i].xyz,d);if(k>1e-5){float q=(uP[i].w-dot(uP[i].xyz,o))/k;if(q>1e-5&&q<t){t=q;n=uP[i].xyz;}}}return t;}
        float trace(vec3 o,vec3 d,vec3 n0,float ior){vec3 r=refract(d,n0,1./ior),n;float a=1.,v=0.;for(int b=0;b<6;b++){float t=hit(o,r,n);o+=r*t;vec3 x=refract(r,-n,ior);if(dot(x,x)>.01){float f=pow((ior-1.)/(ior+1.),2.);f=f+(1.-f)*pow(1.-abs(dot(x,n)),5.);v+=a*(1.-f)*env(normalize(mat3(modelMatrix)*x));a*=f;}if(a<.03)break;r=reflect(r,n);}return v+a*.12;}
        void main(){vec3 d=normalize(vD),n=vec3(0.,1.,0.);float m=1e3;for(int i=0;i<N;i++){float q=abs(uP[i].w-dot(uP[i].xyz,vO));if(q<m&&dot(uP[i].xyz,d)<0.){m=q;n=uP[i].xyz;}}
          vec3 c=vec3(trace(vO,d,n,2.38),trace(vO,d,n,2.42),trace(vO,d,n,2.48));float f=.17+.83*pow(1.-abs(dot(n,d)),5.);c=c*(1.-f)*.95+f*env(normalize(mat3(modelMatrix)*reflect(d,n)));gl_FragColor=vec4(c*vec3(.97,1.,1.04),1.);}` });
  };
})(window.PT);
