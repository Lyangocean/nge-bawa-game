// How surfaces look: quality level, tone mapping, procedural detail textures and the one shared "surface" material.
import * as THREE from '../vendor/three.module.js';

// ---------- quality: 2 desktop, 1 phone, 0 slow phone ----------
const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const forced = new URLSearchParams(location.search).get('q');
export const TIER = forced != null ? +forced : coarse ? 1 : 2;

// ---------- tone mapping: a soft film curve that keeps toy colours saturated and shadows lavender ----------
export const TONE = `
vec3 nbTone(vec3 c){
  c = max(c, vec3(0.)); float l = dot(c, vec3(.2126,.7152,.0722));
  vec3 x = c * .92; vec3 f = (x*(2.35*x+.05))/(x*(2.18*x+.62)+.14);          // filmic shoulder and toe
  float fl = l*.92; fl = (fl*(2.35*fl+.05))/(fl*(2.18*fl+.62)+.14);
  vec3 h = c / max(l, 1e-4) * fl;                                              // hue-true version
  f = mix(f, min(h, vec3(1.3)), .35);
  float g = dot(f, vec3(.2126,.7152,.0722)); f = mix(vec3(g), f, 1.16);       // richer colour
  f = mix(f, f*vec3(.97,.93,1.1)+vec3(.018,.010,.034), smoothstep(.42,.0,g)); // lavender in the darks
  return clamp(f, 0., 1.);
}`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', TONE + '\nvec3 CustomToneMapping( vec3 color ) { return nbTone( color * toneMappingExposure ); }');

// ---------- air: distance haze, mixed in before tone mapping so phones and desktops agree ----------
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogV;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogV = mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying vec3 vFogV; uniform float fogNear; uniform float fogFar;\n#endif';
THREE.ShaderChunk.fog_fragment = '';
THREE.ShaderChunk.tonemapping_fragment = '#ifdef USE_FOG\n { float fogD = max(length(vFogV) - fogNear, 0.) / fogFar; gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, (1. - exp(-fogD * sqrt(fogD))) * .9); }\n#endif\n' + THREE.ShaderChunk.tonemapping_fragment;

// ---------- detail textures: one array, a layer per kind of surface ----------
// R brightness, G height, B roughness, A second tint mask. All tile.
export const LAYER = { plain: 0, plaster: 1, wood: 2, bark: 3, zinc: 4, stone: 5, cloth: 6, hair: 7, skin: 8, leaf: 9, clay: 10, woven: 11, dirt: 12, turf: 13, metal: 14, paint: 15 };
export const SURF = { // metres covered by one tile, bump strength, base roughness, metalness
  plain: [1, 0, .62, 0], plaster: [2.6, .010, .88, 0], wood: [1.1, .010, .70, 0], bark: [1.5, .055, .95, 0], zinc: [1.6, .030, .48, .25], stone: [1.5, .012, .9, 0], cloth: [.20, .0011, .92, 0], hair: [.42, .0030, .46, 0],
  skin: [.5, .0012, .58, 0], leaf: [1.2, .05, .8, 0], clay: [1, .010, .82, 0], woven: [.42, .012, .85, 0], dirt: [3.2, .03, .96, 0], turf: [2.2, .05, .95, 0], metal: [.8, .004, .38, .75], paint: [1.5, .004, .5, 0],
};
const N = TIER === 2 ? 256 : 128;
function noiseTile(seed, per) { // tileable smooth noise at `per` cells, N x N
  let s = seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, g = new Float32Array(per * per).map(r), o = new Float32Array(N * N);
  for (let y = 0; y < N; y++) { const fy = y / N * per, iy = fy | 0, ty = fy - iy, wy = ty * ty * (3 - 2 * ty), a = iy % per * per, b = (iy + 1) % per * per; for (let x = 0; x < N; x++) { const fx = x / N * per, ix = fx | 0, tx = fx - ix, wx = tx * tx * (3 - 2 * tx), c = ix % per, d = (ix + 1) % per; o[y * N + x] = (g[a + c] * (1 - wx) + g[a + d] * wx) * (1 - wy) + (g[b + c] * (1 - wx) + g[b + d] * wx) * wy; } }
  return o;
}
function makeDetail() {
  const n4 = noiseTile(11, 4), n8 = noiseTile(23, 8), n16 = noiseTile(37, 16), n32 = noiseTile(51, 32), n64 = noiseTile(77, 64), n128 = noiseTile(91, Math.min(128, N / 2));
  const L = Object.keys(LAYER).length, d = new Uint8Array(N * N * 4 * L), at = (a, x, y) => a[((y % N + N) % N) * N + ((x % N + N) % N)], sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, fr = x => x - Math.floor(x), S = N / 256;
  const fbm = (x, y) => at(n4, x, y) * .42 + at(n8, x + 31, y) * .27 + at(n16, x, y + 17) * .17 + at(n32, x, y) * .09 + at(n64, x, y) * .05;
  const spots = (cells, seed) => { let s = seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, p = []; for (let i = 0; i < cells * cells; i++) p.push([(i % cells + .15 + r() * .7) / cells, ((i / cells | 0) + .15 + r() * .7) / cells, r()]); return (x, y) => { let b = 9, id = 0; const cx = x * cells | 0, cy = y * cells | 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = p[((cy + j + cells) % cells) * cells + (cx + i + cells) % cells]; let dx = Math.abs(x - q[0]), dy = Math.abs(y - q[1]); if (dx > .5) dx = 1 - dx; if (dy > .5) dy = 1 - dy; const e = Math.hypot(dx, dy) * cells; if (e < b) { b = e; id = q[2]; } } return [b, id]; }; };
  const peb = spots(13, 7), leafs = spots(9, 19), leafs2 = spots(14, 5);
  const F = [
    () => [.5, .5, .5, 0],
    (x, y) => { const f = fbm(x, y), g = at(n128, x, y), st = sm(.55, .8, at(n8, x, (y / 9) | 0)); return [.5 + (f - .5) * .30 + (g - .5) * .05 - st * .06, f * .5 + g * .25 + at(n32, x, y) * .25, .55 + (f - .5) * .4, st]; },                       // plaster
    (x, y) => { const w = at(n8, (x / 3) | 0, y) * .6 + at(n4, x, y) * .5, g = fr(w * 5 + y / N * 7 + at(n64, (x / 7) | 0, y) * .5), v = Math.abs(g - .5) * 2, fine = at(n128, (x / 10) | 0, y); return [.36 + v * .16 + fine * .16, v * .55 + fine * .45, .5 + v * .2, v]; },                      // wood, grain along x
    (x, y) => { const w = at(n8, (x / 4) | 0, y) * 14 * S + at(n16, (x / 3) | 0, y) * 8 * S, v = Math.abs(fr((y + w) / N * 9) - .5) * 2, v2 = Math.abs(fr((y - w * .7) / N * 17) - .5) * 2, h = Math.pow(v, .6) * .7 + v2 * .3, c = at(n32, x, y); return [.26 + h * .30 + c * .08, h * .85 + c * .15, .6, 1 - h]; },     // bark, ridges along x
    (x, y) => { const c = Math.sin(x / N * Math.PI * 2 * 14) * .5 + .5, f = fbm(x, y), ru = sm(.56, .74, f); return [.42 + c * .12 - ru * .08 + (f - .5) * .1, c, .4 + ru * .4, ru]; },                                                             // corrugated zinc, ribs along y
    (x, y) => { const f = fbm(x, y), g = at(n128, x, y), cr = sm(.035, 0, Math.abs(at(n8, x, y) - .5)) * sm(.5, .62, at(n4, x + 40, y)); return [.5 + (f - .5) * .3 + (g - .5) * .16 - cr * .24, f * .5 + g * .4 - cr * .6 + .1, .6, cr]; },     // concrete with hairline cracks
    (x, y) => { const a = Math.sin(x / N * Math.PI * 2 * 32) * .5 + .5, b = Math.sin(y / N * Math.PI * 2 * 32) * .5 + .5, o = ((x / N * 32 | 0) + (y / N * 32 | 0)) % 2, h = o ? a : b, f = at(n8, x, y); return [.46 + h * .05 + (f - .5) * .12, h * .35 + f * .65, .6, 0]; },                           // woven cotton
    (x, y) => { const f = at(n128, (x / 24) | 0, y) * .5 + at(n64, (x / 14) | 0, y) * .5, w = at(n16, (x / 6) | 0, y); return [.40 + f * .13 + w * .10, f * .6 + w * .4, .45, f]; },                                                            // hair strands along x
    (x, y) => { const f = fbm(x, y), g = at(n128, x, y); return [.5 + (f - .5) * .10 + (g - .5) * .02, f, .5 + (g - .5) * .1, 0]; },
    (x, y) => { const [a, i] = leafs(x / N, y / N), [b, j] = leafs2(x / N, y / N), h = Math.max(1 - a * 1.15, (1 - b * 1.1) * .85); return [.26 + h * .32 + i * .10 + j * .06, Math.max(0, h), .6, i]; },
    (x, y) => { const f = fbm(x, y), r = Math.sin(y / N * Math.PI * 2 * 9 + f * 3) * .5 + .5; return [.48 + (f - .5) * .26 + (r - .5) * .05, f * .7 + r * .3, .6, 0]; },
    (x, y) => { const k = 8, u = x / N * k, v = y / N * k, o = ((u | 0) + (v | 0)) % 2, a = o ? fr(u) : fr(v), b = o ? fr(v) : fr(u), h = Math.sin(a * Math.PI) * (0.6 + .4 * Math.abs(Math.sin(b * Math.PI * 3))); return [.34 + h * .22, h, .6, o]; },                                                     // basket weave
    (x, y) => { const f = fbm(x, y), g = at(n128, x, y), [p, i] = peb(x / N, y / N), st = i > .58 ? sm(.30 * i, .14 * i, p) : 0; return [.46 + (f - .5) * .34 + (g - .5) * .16 + st * (.18 * (i - .6) * 3 - .02), f * .45 + g * .2 + st * .6, .7 - st * .25, st]; },  // packed earth with pebbles
    (x, y) => { const g = at(n128, x, (y / 3) | 0), f = fbm(x, y), w = at(n64, x, (y / 2) | 0); return [.30 + g * .22 + w * .16 + (f - .5) * .3, g * .6 + w * .4, .7, f]; },
    (x, y) => { const g = at(n128, (x / 10) | 0, y), f = fbm(x, y), s = sm(.66, .74, at(n32, x, y)) * sm(.5, .6, f); return [.48 + g * .05 + (f - .5) * .16 - s * .1, g * .6 + f * .4, .5 + (f - .5) * .5 + s * .3, s]; },
    (x, y) => { const f = fbm(x, y), ch = sm(.655, .675, f * .7 + at(n32, x, y) * .3), g = at(n64, (x / 5) | 0, y); return [.49 + (f - .5) * .16 + (g - .5) * .06 + ch * .10, .6 - ch * .5 + g * .2, .5 + ch * .4, ch]; },                           // old gloss paint, a few chips
  ];
  for (let l = 0; l < L; l++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = F[l](x, y), i = ((l * N + y) * N + x) * 4; for (let c = 0; c < 4; c++) d[i + c] = Math.max(0, Math.min(255, v[c] * 255)); }
  const t = new THREE.DataArrayTexture(d, N, N, L); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = TIER === 2 ? 8 : 2; t.needsUpdate = true; return t;
}
let detail; export const detailTex = () => detail || (detail = makeDetail());
const tab = f => Object.keys(LAYER).map(k => f(SURF[k]).toFixed(4)).join(',');
export const windTime = { value: 0 };

// The shared surface. Geometry from Kit carries aD (own-axes position), aN (own-axes normal, w = layer).
// o.rim adds a sky rim for characters, o.wind sways, o.byHeight sways the top only.
export function surface(opts = {}, { wind = 0, byHeight = false, rim = 0, detail: useDetail = true, wrap = 0, fade = false, key = '' } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: .55, ...opts }); m.userData.surf = true; const uF = m.userData.fade = { value: 1 };
  const bump = TIER === 2;
  m.onBeforeCompile = s => {
    s.uniforms.uT = windTime; s.uniforms.uF = uF; s.uniforms.uDet = { value: detailTex() };
    s.vertexShader = `uniform float uT; attribute vec3 aD; attribute vec4 aN; varying vec3 vD; varying vec3 vDN; flat varying float vL; varying float vUp;\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vD = aD; vDN = aN.xyz; vL = floor(aN.w * 127. + .5);
      ${wind ? `vec3 wp = position;
      #ifdef USE_INSTANCING
        wp = (instanceMatrix * vec4(position,1.)).xyz;
      #endif
      float amp = ${wind.toFixed(3)} * ${byHeight ? 'max(position.y,0.)' : '1.'}; float gust = .6 + .4*sin(uT*.6 + wp.x*.15);
      transformed.x += (sin(uT*1.7 + wp.x*.5 + wp.z*.4) + .4*sin(uT*4.1 + wp.x*1.7)) * amp * gust; transformed.z += cos(uT*1.3 + wp.x*.4) * amp * .6 * gust;` : ''}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\n vUp = 0.;');
    s.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray uDet; uniform float uF; varying vec3 vD; varying vec3 vDN; flat varying float vL; varying float vUp;
      float gWrap = 0.; vec4 gDet = vec4(.5); float gBump = 0.; vec2 gUV = vec2(0.); vec2 gDx = vec2(0.); vec2 gDy = vec2(0.);
      const float T_SIZE[16] = float[16](${tab(s => s[0])}); const float T_BUMP[16] = float[16](${tab(s => s[1])}); const float T_ROUGH[16] = float[16](${tab(s => s[2])}); const float T_METAL[16] = float[16](${tab(s => s[3])});\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${fade ? 'if (uF < .99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > uF) discard;' : ''}
        int L = int(vL + .5); gWrap = ${wrap.toFixed(2)} + (L == 8 ? .38 : L == 9 ? .3 : L == 6 ? .12 : 0.);
        ${useDetail ? `{ vec3 an = abs(vDN); vec3 dp = vD / T_SIZE[L]; vec3 dx = dFdx(dp), dy = dFdy(dp);
          if (an.x > an.y && an.x > an.z) { gUV = dp.zy; gDx = dx.zy; gDy = dy.zy; } else if (an.y > an.z) { gUV = dp.xz; gDx = dx.xz; gDy = dy.xz; } else { gUV = dp.xy; gDx = dx.xy; gDy = dy.xy; }
          gDet = textureGrad(uDet, vec3(gUV, vL), gDx, gDy); gBump = T_BUMP[L];
          if (L > 0) { diffuseColor.rgb *= .30 + gDet.r * 1.40; if (L == 4) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.20,.10), gDet.a * .35); if (L == 1) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.80,.78,.80), gDet.a * .5); } }` : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(T_ROUGH[L] + (gDet.b - .5) * .5, .12, 1.) * roughness;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = T_METAL[L] * metalness;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${bump && useDetail ? `if (gBump > 0.) { float h0 = gDet.g, hx = textureGrad(uDet, vec3(gUV + gDx, vL), gDx, gDy).g - h0, hy = textureGrad(uDet, vec3(gUV + gDy, vL), gDx, gDy).g - h0;
          float far = clamp(1.4 - length(vViewPosition) * .03, 0., 1.); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 gr = sign(det) * (hx * r1 + hy * r2) * gBump * far; normal = normalize(abs(det) * normal - gr); }` : ''}`)
      .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', 'float rawNL = dot( geometryNormal, directLight.direction ); float dotNL = saturate( (rawNL + gWrap) / (1. + gWrap) );').replace('vec3 irradiance = dotNL * directLight.color;', 'vec3 irradiance = dotNL * directLight.color; if (gWrap > .3) irradiance *= mix(vec3(1.10,.86,.78), vec3(1.), smoothstep(0., .5, rawNL));'))
      .replace('#include <opaque_fragment>', `${rim ? `{ float f = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.) * (L == 7 ? .35 : 1.); outgoingLight += f * ${rim.toFixed(2)} * (vec3(.75,.86,1.) * .6 + diffuseColor.rgb) * (.45 + .55 * saturate(normal.y * .5 + .6)); }` : ''}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => ['surf', wind, byHeight, rim, useDetail, wrap, fade, key].join('|');
  return m;
}
// Plain textured material for signs, mats, chalk and decals.
export const paint = (opts = {}) => new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, envMapIntensity: .4, ...opts });
