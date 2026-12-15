// Everything that grows, flows or floats: leaf-card foliage, grass, the yard ground, water, sky and clouds.
import * as THREE from '../vendor/three.module.js';
import { TIER, LAYER, SURF, detailTex, windTime } from './look.js';
import { canvasTex, rnd, clamp, lerp } from './geo.js';

// ---------- leaves: view-facing cards that take their light from the shape of the whole crown ----------
const leafMap = (() => canvasTex(256, 256, (g, w) => {
  const leaf = (x, y, a, l, b) => { g.save(); g.translate(x, y); g.rotate(a); const v = Math.round(150 + b * 105), gr = g.createLinearGradient(0, 0, l, 0); gr.addColorStop(0, `rgb(${v * .62 | 0},${v * .68 | 0},${v * .62 | 0})`); gr.addColorStop(1, `rgb(${v},${v},${v * .92 | 0})`); g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * .25, -l * .36, l * .72, -l * .30, l, 0); g.bezierCurveTo(l * .72, l * .30, l * .25, l * .36, 0, 0); g.fill(); g.strokeStyle = `rgba(255,255,235,${.18 + b * .3})`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(2, 0); g.lineTo(l * .92, 0); g.stroke(); g.restore(); };
  let s = 5; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let k = 0; k < 4; k++) { const R = [78, 60, 38, 14][k], n = [17, 14, 10, 5][k]; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * .5 + k, d = R * (.6 + r() * .5); leaf(w / 2 + Math.cos(a) * d * .78, w / 2 + Math.sin(a) * d * .78, a + (r() - .5) * 1.1, 44 + r() * 14, .25 + k * .2 + r() * .25); } }
}, { generateMipmaps: true }))();
const CARD_V = `attribute vec4 aC; uniform float uT; uniform vec3 uHero;`;
const CARD_P = `vec3 ctr = position; float ph = aC.z * 6.283; float sway = .05 + aC.w * .05; ctr.x += (sin(uT*1.5 + ctr.x*.35 + ctr.z*.3) + .5*sin(uT*3.7 + ph)) * sway; ctr.y += sin(uT*2.1 + ph) * sway * .5;
  vec4 mvPosition = modelViewMatrix * vec4(ctr, 1.); float rot = ph + sin(uT*1.9 + ph) * .10; vec2 q = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * aC.xy; mvPosition.xy += q; mvPosition.z += aC.w * .25; gl_Position = projectionMatrix * mvPosition; vec3 transformed = ctr;`;
export class Leaves { // collect crowns, then build one mesh
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.u = []; this.i = []; }
  // crown: ellipsoid at (x,y,z) radii (rx,ry,rz); n cards; colours from shade to sun
  crown(x, y, z, rx, ry, rz, n, size, lo, hi, flat = .35) {
    const A = new THREE.Color(lo), B = new THREE.Color(hi), v = new THREE.Vector3(), k = new THREE.Color(); n = Math.round(n * (TIER === 2 ? 1 : TIER === 1 ? .42 : .25)); const big = TIER === 2 ? 1 : TIER === 1 ? 1.5 : 1.9;
    for (let j = 0; j < n; j++) {
      const yy = 1 - (j + .5) / n * 1.82, r = Math.sqrt(Math.max(0, 1 - yy * yy)), a = j * 2.39996 + rnd() * .5, d = .82 + rnd() * .26; v.set(Math.cos(a) * r, yy, Math.sin(a) * r);
      const px = x + v.x * rx * d, py = y + v.y * ry * d, pz = z + v.z * rz * d, s = size * big * (.72 + rnd() * .6), t = clamp(.5 + v.y * .5 + (rnd() - .5) * .34); k.copy(A).lerp(B, t); const j2 = .9 + rnd() * .2; k.multiplyScalar(j2);
      const b = this.p.length / 3, ph = rnd(), w = rnd(); v.y += flat; v.normalize();
      for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { this.p.push(px, py, pz); this.n.push(v.x, v.y, v.z); this.c.push(k.r, k.g, k.b); this.a.push(cx * s, cy * s, ph, w); this.u.push((cx + 1) / 2, (cy + 1) / 2); }
      this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  mesh({ shadow = true, fade = false } = {}) {
    const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('aC', this.a, 4); f('uv', this.u, 2); g.setIndex(new THREE.Uint32BufferAttribute(this.i, 1)); g.computeBoundingSphere(); g.boundingSphere.radius += 2;
    const uF = { value: 1 }, mat = new THREE.MeshLambertMaterial({ map: leafMap, vertexColors: true, alphaTest: .5, side: THREE.DoubleSide }), patch = s => {
      s.uniforms.uT = windTime; s.uniforms.uF = uF; s.vertexShader = CARD_V + '\n' + s.vertexShader.replace('#include <begin_vertex>', CARD_P).replace('#include <project_vertex>', '').replace('#include <worldpos_vertex>', 'vec4 worldPosition = modelMatrix * vec4(ctr, 1.);').replace('#include <shadowmap_vertex>', '#include <shadowmap_vertex>');
      s.fragmentShader = 'uniform float uF;\n' + s.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>\n if (uF < .99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > uF) discard;`)
        .replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float rnl = dot(geometryNormal, directLight.direction); float dotNL = saturate((rnl + .35) / 1.35) + .22 * pow(saturate(-dot(normalize(vViewPosition), directLight.direction)), 2.);'))
        .replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;');
    };
    mat.onBeforeCompile = patch; mat.customProgramCacheKey = () => 'leaf'; const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; m.userData.fade = uF;
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafMap, alphaTest: .5, side: THREE.DoubleSide }); dm.onBeforeCompile = s => { s.uniforms.uT = windTime; s.vertexShader = CARD_V + '\n' + s.vertexShader.replace('#include <begin_vertex>', CARD_P).replace('#include <project_vertex>', ''); }; dm.customProgramCacheKey = () => 'leafD'; m.customDepthMaterial = dm; return m;
  }
}

// ---------- grass ----------
export function grassGeo(blades, h = .42, spread = .16) {
  const p = [], n = [], c = [], i = [], lo = new THREE.Color('#47742a'), hi = new THREE.Color('#b9d65c'), mid = new THREE.Color('#7fae3c');
  for (let b = 0; b < blades; b++) { const a = b * 2.4 + rnd(), r = Math.sqrt(rnd()) * spread, x = Math.cos(a) * r, z = Math.sin(a) * r, H = h * (.6 + rnd() * .65), w = .016 + rnd() * .012, la = a + (rnd() - .5) * 1.5, lean = H * (.25 + rnd() * .5), dx = Math.cos(la), dz = Math.sin(la), f = rnd() * 3.14, sx = Math.cos(f) * w, sz = Math.sin(f) * w, k = p.length / 3;
    const P = (t, s) => { p.push(x + dx * lean * t * t + sx * s, H * t, z + dz * lean * t * t + sz * s); n.push(dx * .25, .95, dz * .25); const q = t < .5 ? lo.clone().lerp(mid, t * 2) : mid.clone().lerp(hi, t * 2 - 1); c.push(q.r, q.g, q.b); };
    P(0, -1); P(0, 1); if (TIER === 2) { P(.55, -.8); P(.55, .8); P(1, 0); i.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); } else { P(1, 0); i.push(k, k + 1, k + 2); } }
  const g = new THREE.BufferGeometry(), f = (nm, a) => g.setAttribute(nm, new THREE.Float32BufferAttribute(a, 3)); f('position', p); f('normal', n); f('color', c); g.setIndex(i); return g;
}
const TREAD = { value: new THREE.Vector3(0, 0, 0) }; export const tread = TREAD; // grass leans away from the hero
export function plantMat() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.uT = windTime; s.uniforms.uTr = TREAD;
    s.vertexShader = 'uniform float uT; uniform vec3 uTr;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n vec3 wp = (instanceMatrix * vec4(0.,0.,0.,1.)).xyz; float hh = max(position.y, 0.); float w = sin(uT*1.6 + wp.x*.45 + wp.z*.35) + .45*sin(uT*4.3 + wp.x*2.1 + wp.z*1.3); transformed.x += w * .20 * hh * hh * 2.; transformed.z += cos(uT*1.2 + wp.z*.6) * .10 * hh * hh * 2.;`)
      .replace('#include <project_vertex>', `vec4 mvPosition = instanceMatrix * vec4(transformed, 1.); vec2 away = mvPosition.xz - uTr.xz; float ad = length(away); mvPosition.xz += away / max(ad, .05) * smoothstep(.75, .1, ad) * hh * .8; mvPosition.y *= 1. - .45 * smoothstep(.6, .1, ad); mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', '').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;'); }; m.customProgramCacheKey = () => 'plant'; return m;
}
// place n copies where test(x,z) returns a size (0 = nowhere), in patches so off-screen ones are skipped
export function scatter(scene, geo, mat, n, area, test, tint, cells = 4) {
  const [x0, x1, z0, z1] = area, list = {}, M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color(), out = []; let tries = 0, k = 0;
  while (k < n && tries++ < n * 12) { const x = lerp(x0, x1, rnd()), z = lerp(z0, z1, rnd()), s = test(x, z); if (!s) continue; k++; const key = Math.floor((x - x0) / (x1 - x0) * cells) + ',' + Math.floor((z - z0) / (z1 - z0) * 2); (list[key] ||= []).push([x, z, s * (.75 + rnd() * .5), rnd() * 6.283]); }
  for (const key in list) { const L = list[key], m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach(([x, z, s, a], i) => { M.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, a), new THREE.Vector3(s, s, s)); m.setMatrixAt(i, M); m.setColorAt(i, tint(col, x, z, i)); }); m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); out.push(m); }
  return out;
}

// ---------- the yard ground ----------
// mask: R grass, G baked contact shade, B mud. Colour and relief come from tiled detail in the shader, so it stays crisp up close.
export function groundMat(mask, wet) {
  const m = new THREE.MeshStandardMaterial({ map: mask, roughness: 1, metalness: 0, envMapIntensity: .5 }); mask.colorSpace = THREE.NoColorSpace;
  m.onBeforeCompile = s => { s.uniforms.uDet = { value: detailTex() }; s.uniforms.uWet = wet; s.vertexShader = 'varying vec2 vXZ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vXZ = (modelMatrix * vec4(position, 1.)).xz;');
    s.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray uDet; uniform float uWet; varying vec2 vXZ; float gR = .95; float gH = 0.; float gHf(vec2 q, float g){ return mix(texture(uDet, vec3(q / 3.2, 12.)).g, texture(uDet, vec3(q / 1.7, 13.)).g, g); }\n` + s.fragmentShader
      .replace('#include <map_fragment>', `vec3 mk = texture2D(map, vMapUv).rgb; vec4 d1 = texture(uDet, vec3(vXZ / 3.2, 12.)), d2 = texture(uDet, vec3(vXZ.yx / 9.7 + .3, 12.)), t1 = texture(uDet, vec3(vXZ / 1.7, 13.)), t2 = texture(uDet, vec3(vXZ.yx / 7.3, 13.)), big = texture(uDet, vec3(vXZ / 23., 1.));
        float g = smoothstep(.36, .64, mk.r + (t1.r - .42) * .75 + (d2.r - .5) * .4), mud = smoothstep(.3, .7, mk.b + (d2.r - .5) * .7);
        vec3 dirt = mix(vec3(.60,.365,.165), vec3(.86,.60,.32), clamp(d2.r * 1.5 - .25 + (big.r - .5) * 1.6, 0., 1.)) * (.42 + d1.r * 1.2); dirt = mix(dirt, vec3(.80,.60,.40) * (.5 + d1.r), d1.a * .30 * step(.5, d2.r));
        vec3 grass = mix(vec3(.105,.235,.045), vec3(.33,.48,.10), clamp(t1.r * 1.25 + (t2.r - .45) * .9 + (big.r - .5) * 1.2 - .05, 0., 1.)); vec3 mudc = vec3(.235,.135,.075) * (.6 + d1.r * .9);
        vec3 gc = mix(mix(dirt, mudc, mud), grass, g); float pool = smoothstep(.50, .40, d2.r + (big.r - .5) * .6) * (1. - g); float w = max(mud * .75, uWet * (.35 + .65 * pool)); gc *= mix(1., .62, w); gc *= mix(vec3(.50,.40,.62), vec3(1.), mk.g);
        diffuseColor.rgb = gc; gR = mix(.97, .97 - .78 * max(mud * .55, pool), w); gH = g;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')

      .replace('#include <normal_fragment_maps>', TIER === 2 ? `{ vec2 ex = dFdx(vXZ), ey = dFdy(vXZ); float h0 = gHf(vXZ, gH), hx = gHf(vXZ + ex, gH) - h0, hy = gHf(vXZ + ey, gH) - h0, far = clamp(1.3 - length(vViewPosition) * .025, 0., 1.) * (1. - uWet * .5); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * .055 * far); }` : ''); };
  m.customProgramCacheKey = () => 'ground'; return m;
}

// ---------- water: sky reflection, moving ripples, white toy-like foam lines, sun glitter ----------
export function waterMat(flow = 0, color = '#3d8582') {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .08, metalness: 0, envMapIntensity: 1.05, transparent: true }); m.userData.rip = { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -9, 0)) };
  m.onBeforeCompile = s => { s.uniforms.uT = windTime; s.uniforms.uDet = { value: detailTex() }; s.uniforms.uRip = m.userData.rip; s.vertexShader = 'varying vec2 vXZ; varying vec2 vE;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vXZ = (modelMatrix * vec4(position, 1.)).xz; vE = uv;').replace('#include <uv_vertex>', '');
    s.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray uDet; uniform float uT; uniform vec4 uRip[6]; varying vec2 vXZ; varying vec2 vE;
      float wh(vec2 q){ float f = ${flow.toFixed(2)}; float h = texture(uDet, vec3(q * .21 + vec2(-uT * (.03 + f * .16), uT * .021), 8.)).g * .62 + texture(uDet, vec3(q.yx * .37 + vec2(uT * .031, -uT * (.02 + f * .26)), 8.)).g * .38; for (int i = 0; i < 6; i++) { float a = uT - uRip[i].z; if (a > 0. && a < 2.2) { float d = distance(q, uRip[i].xy); h += sin((d - a * 1.6) * 16.) * exp(-abs(d - a * 1.6) * 3.5) * (1. - a / 2.2) * .28 * uRip[i].w; } } return h; }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `float H = wh(vXZ); float edge = ${flow ? 'smoothstep(.5, .36, abs(vE.y - .5))' : 'smoothstep(.49, .38, length(vE - .5) * (1.04 + .09 * sin(atan(vE.y - .5, vE.x - .5) * 3. + 1.) + .05 * sin(atan(vE.y - .5, vE.x - .5) * 5.)))'};
        float cr = texture(uDet, vec3(vXZ * .30 + vec2(-uT * ${(.02 + flow * .22).toFixed(3)}, uT * .02) + H * .16, 8.)).g; float line = smoothstep(.022, .006, abs(cr - .52)) * .5 + smoothstep(.018, .004, abs(cr - .62)) * .35;
        diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.55,.75,.9), diffuseColor.rgb * 1.25, H); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92,1.,1.), clamp(line + smoothstep(.75, .25, edge) * .35 * step(.4, cr + .2), 0., 1.) * .75); diffuseColor.a = mix(.35, .93, edge) * smoothstep(0., .12, edge);`)
      .replace('#include <normal_fragment_maps>', `{ vec2 ex = vec2(.05, 0.); vec2 gr = vec2(wh(vXZ + ex) - wh(vXZ - ex), wh(vXZ + ex.yx) - wh(vXZ - ex.yx)) * 1.1; normal = normalize((viewMatrix * vec4(normalize(vec3(-gr.x, 1., -gr.y)), 0.)).xyz); }`); };
  m.customProgramCacheKey = () => 'water' + flow; return m;
}

// ---------- sky and clouds ----------
export function skyMat() {
  const u = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, rb: { value: 0 }, sd: { value: new THREE.Vector3(-.6, .5, .4) }, sc: { value: new THREE.Color('#fff0c8') }, gnd: { value: new THREE.Color('#a98a5c') }, env: { value: 0 } };
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: true, uniforms: u, vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 v; uniform vec3 a,b,c,sd,sc,gnd; uniform float rb,env; void main(){ vec3 d=normalize(v); float h=d.y; vec3 k=mix(c,b,smoothstep(-.02,.20,h)); k=mix(k,a,smoothstep(.12,.70,h)); float s=max(dot(d,normalize(sd)),0.); k+=sc*(pow(s,6.)*.16+pow(s,40.)*.35+smoothstep(.9992,.9996,s)*8.*(1.-env));
      float r=acos(clamp(dot(d,normalize(vec3(.12,-.26,-1.))),-1.,1.)); float t=(r-.60)/.15; if(rb>0. && t>0. && t<1. ){ vec3 q=clamp(vec3(abs(fract(.78-t*.78+vec3(0.,.667,.333))*6.-3.)-1.),0.,1.); k=mix(k,mix(q,vec3(1.),.25),rb*.55*smoothstep(0.,.16,t)*smoothstep(1.,.84,t)); }
      if (env > .5) k = mix(k, gnd, smoothstep(.02, -.12, h)); gl_FragColor=vec4(k,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
      }` });
}
// cumulus, painted once by a small shader into an atlas of four
export function cloudAtlas(renderer) {
  const S = TIER === 2 ? 1024 : 512, rt = new THREE.WebGLRenderTarget(S, S / 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), P = []; for (let c = 0; c < 4; c++) for (let i = 0; i < 16; i++) { const t = i / 15 * 2 - 1, w = 1 - t * t, o = Math.sin(i * 12.9 + c * 4.1) * .5 + .5; P.push(new THREE.Vector3(t * .74 + (o - .5) * .12, -.42 + w * (.18 + o * .55) * (c % 2 ? 1 : .75), .13 + w * .17 + o * .08)); }
  const m = new THREE.ShaderMaterial({ uniforms: { p: { value: P } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 u; uniform vec3 p[64];
    float hs(vec2 q){ return fract(sin(dot(q, vec2(12.9898,78.233)))*43758.5453); } float ns(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); } float fb(vec2 q){ return ns(q)*.5+ns(q*2.1+3.)*.27+ns(q*4.3+7.)*.15+ns(q*8.7)*.08; }
    float ht(vec2 q, int c){ vec2 w=q+(vec2(fb(q*3.5+float(c)*9.),fb(q*3.5+31.+float(c)*5.))-.5)*.16; float h=0.; for(int i=0;i<16;i++){ vec3 b=p[c*16+i]; float d=length(w-b.xy)/b.z; float e=b.z*sqrt(max(0.,1.-d*d)); h=max(h,e)+min(h,e)*.18; } return h; }
    void main(){ vec2 g=vec2(u.x*2.,u.y*2.); int c=int(floor(g.x))+2*int(floor(g.y)); vec2 q=fract(g)*2.-1.; q.x*=1.06; float e=.012, h=ht(q,c); vec2 n=vec2(ht(q+vec2(e,0.),c)-h,ht(q+vec2(0.,e),c)-h)/e; vec3 N=normalize(vec3(-n*.55,1.)); float l=clamp(dot(N,normalize(vec3(-.55,.75,.45))),0.,1.); float a=smoothstep(.015,.10,h)*smoothstep(-.62,-.42,q.y+ (fb(q*5.)-.5)*.12); l=mix(l,1.,.15)*smoothstep(-.75,.25,q.y+.25); gl_FragColor=vec4(l, fb(q*6.), h, a); }` });
  const sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q); renderer.setRenderTarget(rt); const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(sc, new THREE.Camera()); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); return rt.texture;
}
export function clouds(atlas) {
  const p = [], uv = [], ix = [], f = []; const N = 17; for (let i = 0; i < N; i++) { const a = -3.0 + i * .37 + rnd() * .16, R = 130, el = [.10, .20, .13, .30, .16, .24][i % 6] + rnd() * .04, x = Math.sin(a) * R, z = -Math.cos(a) * R, y = el * R + 6, w = (i % 3 ? 22 : 34) * (.85 + rnd() * .4), h = w * .5, c = i % 4, rx = Math.cos(a), rz = Math.sin(a), k = p.length / 3, fl = i % 2 ? 1 : -1; for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x + rx * s * w * fl, y + t * h, z + rz * s * w * fl); uv.push((c % 2) * .5 + (s + 1) * .25 * .98 + .005, (c >> 1) * .5 + (t + 1) * .25 * .98 + .005); f.push(el); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('el', new THREE.Float32BufferAttribute(f, 1)); g.setIndex(ix);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { t: { value: atlas }, lit: { value: new THREE.Color('#fff6e2') }, shd: { value: new THREE.Color('#b9b7e6') }, hz: { value: new THREE.Color('#ffe9c8') } }, vertexShader: 'attribute float el; varying float vEl; varying vec2 u; void main(){ u=uv; vEl=el; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D t; uniform vec3 lit,shd,hz; varying vec2 u; varying float vEl; void main(){ vec4 k=texture2D(t,u); vec3 c=mix(shd,lit*1.12,smoothstep(.12,.78,k.r+(k.g-.5)*.12)); c=mix(hz,c,smoothstep(.02,.22,vEl)*.55+.45); gl_FragColor=vec4(c,k.a*.96);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const M = new THREE.Mesh(g, m); M.renderOrder = -9; M.frustumCulled = false; return M;
}
