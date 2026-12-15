// Desktop finishing pass: contact shadows (screen-space AO), soft glow, gentle background blur, film grade.
// Phones skip all of this and tone map directly in the materials, with the same curve.
import * as THREE from '../vendor/three.module.js';
import { TONE } from './look.js';

const VERT = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 u;\n' + frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
const U = v => ({ value: v });

export class Post {
  constructor(renderer) {
    this.r = renderer; this.on = true; this.focus = 8; this.blur = 0; this.ao = 1;
    const tex = (type = THREE.HalfFloatType, o = {}) => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false, ...o });
    this.main = tex(THREE.HalfFloatType, { depthBuffer: true, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.aoA = tex(THREE.UnsignedByteType); this.aoB = tex(THREE.UnsignedByteType); this.mips = [0, 1, 2, 3, 4].map(() => tex()); this.ups = [0, 1, 2, 3].map(() => tex());
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
    const D = `uniform sampler2D tD; uniform mat4 iP; uniform vec2 px;
      vec3 vp(vec2 q){ float z = texture2D(tD, q).x; vec4 p = iP * vec4(vec3(q, z) * 2. - 1., 1.); return p.xyz / p.w; }`;
    this.mAO = pass(`${D} uniform float sc;
      void main(){ vec3 p = vp(u); if (-p.z > 90.) { gl_FragColor = vec4(1.); return; }
        vec3 l = p - vp(u - vec2(px.x, 0.)), r = vp(u + vec2(px.x, 0.)) - p, d = p - vp(u - vec2(0., px.y)), t = vp(u + vec2(0., px.y)) - p;
        vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(t.z) ? d : t));
        float ph = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, a = 0., b = 0.;
        for (int i = 0; i < 12; i++) { float k = (float(i) + .5) / 12., R = i % 2 == 0 ? .38 : 1.25, an = ph + float(i) * 2.39996; vec2 o = vec2(cos(an), sin(an)) * sqrt(k) * R * sc / -p.z; o.x *= px.x / px.y;
          vec3 q = vp(u + o) - p; float len = length(q), f = max(0., dot(n, q) / (len + 1e-4) - .10 - .0012 * -p.z) * smoothstep(R * 1.6, R * .35, len); if (i % 2 == 0) a += f; else b += f; }
        float ao = clamp(1. - (a / 6. * 1.9 + b / 6. * 1.5), 0., 1.); gl_FragColor = vec4(ao, clamp(-p.z / 90., 0., 1.), 0., 1.); }`, { tD: U(null), iP: U(new THREE.Matrix4()), px: U(new THREE.Vector2()), sc: U(1) });
    this.mBlur = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec2 c = texture2D(t, u).xy; float s = c.x, w = 1.; for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec2 q = texture2D(t, u + px * float(i) * 1.15).xy; float k = exp(-abs(q.y - c.y) * 90. / (c.y + .05)) * (1. - abs(float(i)) * .16); s += q.x * k; w += k; } gl_FragColor = vec4(s / w, c.y, 0., 1.); }`, { t: U(null), px: U(new THREE.Vector2()) });
    this.mDown = pass(`uniform sampler2D t; uniform vec2 px; uniform float first; void main(){ vec3 c = vec3(0.); for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++) c += min(texture2D(t, u + (vec2(x, y) - .5) * px * 2.).rgb, vec3(12.)); c *= .25; gl_FragColor = vec4(c, 1.); }`, { t: U(null), px: U(new THREE.Vector2()), first: U(0) });
    this.mUp = pass(`uniform sampler2D t, b; uniform vec2 px; void main(){ vec3 c = vec3(0.); float w = 0.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { float k = (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); c += texture2D(t, u + vec2(x, y) * px).rgb * k; w += k; } gl_FragColor = vec4(mix(texture2D(b, u).rgb, c / w, .62), 1.); }`, { t: U(null), b: U(null), px: U(new THREE.Vector2()) });
    this.mOut = pass(`uniform sampler2D tC, tA, tB, tM, tM2, tD; uniform mat4 iP; uniform float ex, focus, blur, bloom, aoK, T, flash; uniform vec3 sunC; uniform vec2 sun; uniform float sunK; ${TONE}
      void main(){ vec3 c = texture2D(tC, u).rgb; float z = texture2D(tD, u).x; vec4 p = iP * vec4(vec3(u, z) * 2. - 1., 1.); float d = -p.z / p.w;
        float far = smoothstep(focus * 1.5, focus * 4.5 + 6., d) * blur, near = smoothstep(focus * .55, focus * .25, d) * blur; float k = max(far, near); if (k > .01) { vec3 m1 = texture2D(tM, u).rgb, m2 = texture2D(tM2, u).rgb; c = mix(c, mix(m1, m2, smoothstep(.45, 1., k)), smoothstep(0., .45, k)); }
        float a = texture2D(tA, u).x; a = mix(1., a, aoK * (1. - k * .6)); float lum = dot(c, vec3(.3, .6, .1)); a = mix(a, 1., smoothstep(.9, 2.2, lum) * .5); c *= mix(vec3(.30, .20, .42), vec3(1.), a);
        vec3 b = texture2D(tB, u).rgb; c = mix(c, b, bloom) + max(b - .85, 0.) * .10;
        c += sunC * sunK * pow(max(0., 1. - distance(u, sun) * .72), 2.6);
        c = nbTone(c * ex); vec2 v = u - .5; c *= 1. - dot(v, v) * .42; c = mix(c, vec3(1., .98, .9), flash);
        c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5) / 255.;
        gl_FragColor = vec4(c, 1.); }`, { tC: U(null), tA: U(null), tB: U(null), tM: U(null), tM2: U(null), tD: U(null), iP: U(new THREE.Matrix4()), ex: U(1), focus: U(8), blur: U(0), bloom: U(.10), aoK: U(1), T: U(0), flash: U(0), sunC: U(new THREE.Color('#ffc880')), sun: U(new THREE.Vector2(-.15, 1.15)), sunK: U(.10) });
  }
  size(w, h) {
    w = Math.max(2, w | 0); h = Math.max(2, h | 0); this.main.setSize(w, h); const hw = w >> 1, hh = h >> 1; this.aoA.setSize(hw, hh); this.aoB.setSize(hw, hh); this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1))); this.ups.forEach((m, i) => m.setSize(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1)));
  }
  go(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera) {
    const r = this.r, tm = r.toneMapping, auto = r.shadowMap.autoUpdate; r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(this.main); r.render(scene, camera); r.shadowMap.autoUpdate = false;
    const D = this.main.depthTexture, w = this.main.width, h = this.main.height, A = this.mAO.uniforms; A.tD.value = D; A.iP.value.copy(camera.projectionMatrixInverse); A.px.value.set(1 / w, 1 / h); A.sc.value = camera.projectionMatrix.elements[5] * .5; this.go(this.mAO, this.aoA);
    const B = this.mBlur.uniforms; B.t.value = this.aoA.texture; B.px.value.set(2 / w, 0); this.go(this.mBlur, this.aoB); B.t.value = this.aoB.texture; B.px.value.set(0, 2 / h); this.go(this.mBlur, this.aoA);
    let src = this.main; for (const m of this.mips) { this.mDown.uniforms.t.value = src.texture; this.mDown.uniforms.px.value.set(.5 / src.width, .5 / src.height); this.go(this.mDown, m); src = m; }
    for (let i = 3; i >= 0; i--) { const u = this.mUp.uniforms; u.t.value = src.texture; u.b.value = this.mips[i].texture; u.px.value.set(1 / src.width, 1 / src.height); this.go(this.mUp, this.ups[i]); src = this.ups[i]; }
    const O = this.mOut.uniforms; O.tC.value = this.main.texture; O.tA.value = this.aoA.texture; O.tB.value = this.ups[0].texture; O.tM.value = this.ups[0].texture; O.tM2.value = this.ups[1].texture; O.tD.value = D; O.iP.value.copy(camera.projectionMatrixInverse); O.ex.value = r.toneMappingExposure; O.focus.value = this.focus; O.blur.value = this.blur; O.aoK.value = this.ao; this.go(this.mOut, null);
    r.toneMapping = tm; r.shadowMap.autoUpdate = auto;
  }
}
