// live/lib.js — the shared engine layer on top of gl.js. Everything a scene draws goes through here:
//   shader library (sprite with grade/haze/tint/rim/sway/lean/bend/bulge/fades, glow, shadow, puffs, stars, rings, cracks, bloom,
//   final grade), sprite(), drop-shadow and ink-outline passes, 2D affine helpers, HUD labels,
//   and the frame pipeline: beginBG → (layers) → beginComp → (play plane, FX) → finish → HUD.
// Pure function of its inputs: no Math.random, no Date. Query flag: ?only=a,b (draw only those sprites).
(function () {
  const L = (window.LIB = {});
  const Q = G.params;
  // the graphics setting (TASKS 1372, S.meta.gfx): 2 the full picture, 1 middle, 0 low; the scene sets it each frame, ?gfx=0|1|2 overrides
  // (review of PR 62: +'low' was NaN, which ?? keeps, and no setting drew that way)
  L.GFX = 2; L.GFX_Q = ({ 0: 0, 1: 1, 2: 2, low: 0, mid: 1, high: 2 })[(Q.get('gfx') || '').toLowerCase()] ?? null;
  L.ONLY = (Q.get('only') || '').split(',').filter(Boolean);

  // ---------------- shaders (GLSL ES 3.00 bodies; gl.js prepends COMMON: hash, vnoise, fbm, scr) ----------------
  const SPRITE = `
uniform sampler2D u_tex; uniform float u_alpha, u_lod;
uniform vec4 u_src;            // uv sub-rect x0,y0,x1,y1
uniform vec4 u_grade;          // saturation, brightness, haze amount, contrast
uniform vec3 u_haze;
uniform vec4 u_sway;           // amp (uv), spatial freq, phase, mode (1 rooted at bottom, 2 hung from top)
uniform vec2 u_pad;            // quad padding (uv) so swayed pixels are not clipped
uniform vec4 u_rim; uniform vec3 u_rimCol;   // strength, dir.xy (uv), width
uniform vec4 u_tint;           // rgb, amount
uniform float u_pale;          // how much the pale parts (bone, horn, eyes) lose their colour, before the tint
uniform vec2 u_fade;           // soft left / right edge (uv) to hide strip cuts
uniform float u_vfade;         // ragged bottom fade (uv of the drawn rect)
uniform float u_tfade;         // soft top fade
uniform vec4 u_bulge;          // centre uv, radius (uv), amount — local inflate (breathing, swelling)
uniform vec4 u_bend;           // amp (uv of height), load u, load width (uv), on — sag field: catenary dip + local dip
uniform vec3 u_reveal;         // (x, y uv, k): grows in from the outside toward (x, y); k 1 whole, 0 off
uniform float u_disc;          // > 0: only a round disc of the drawn rect is kept (soft edge width, uv) — joint caps
uniform vec2 u_lean;           // shift (uv of width) at the free end, y = 0 rooted at the bottom / 1 hung from the top — pushed aside, leaned by wind
uniform vec4 u_jelly;          // centre x, foot y (uv), height scale k, on — a soft body squashed (k < 1) or stretched about its foot: the foot
                               // keeps its row, the height scales by k and the width by 1/√k, most at mid-height (the volume stays)
uniform vec3 u_cut;            // y (target px), fade (px), on — whatever lies below the row is under water: gone, with a soft waterline
// (TASKS 460) a body sunk in a pool seen from above is kept only over it: u_clipm a map mask (R), u_clipb the map's box in target px,
// its edge cut sharp at the mask's middle (TASKS 1054: over the blurred cell a soft cut left the body see-through on the bank),
// u_clipk how much (0 off)
uniform sampler2D u_clipm; uniform vec4 u_clipb; uniform float u_clipk; uniform float u_clipr;
// u_snap: the sprite is re-drawn on the target's pixel grid as pixel art, not as a downscaled photo: 4×4 samples per target
// pixel (jx, jy: one target pixel in texture uv); kept only if half covered (by the mip average, which a squeezed sprite
// keeps honest where the samples would sweep its whole length) and painted in its most common colour. No darkest-on-the-edge rule:
// a rig is many parts, and each part's own edge would draw dark seams inside the figure; the ink pass gives the outer contour
uniform float u_snap;           // 1: snap to the target's pixel grid, 2: the same from the full-size texture
// a flat ink copy (u_grade 0, 0, 1: no saturation, no brightness, all haze) keeps none of the texture's colour, only that it covers:
// the vote is skipped and the pixel comes out the same (TASKS 2031: an outline's 8 copies ran it on every pixel of every part)
vec4 snapTex(vec2 tuv, vec2 jx, vec2 jy, float lod, float a0){
  if (a0 < 0.5) return vec4(0.0);
  if (u_grade.x == 0.0 && u_grade.y == 0.0 && u_grade.z == 1.0) return vec4(0.0, 0.0, 0.0, 1.0);
  vec4 tp[16]; float cov = 0.0;
  for (int k = 0; k < 16; k++) { vec2 f = (vec2(float(k % 4), float(k / 4)) + 0.5) / 4.0 - 0.5; vec4 t = textureLod(u_tex, tuv + jx * f.x + jy * f.y, lod);
    tp[k] = vec4(t.rgb / max(t.a, 1e-3), t.a); cov += step(0.5, t.a); }
  vec3 best = vec3(0.0);
  { float bn = -1.0; int bk = 0; for (int k = 0; k < 16; k++) { float n = 0.0; for (int j = 0; j < 16; j++) n += step(length(tp[k].rgb - tp[j].rgb), 0.13) * step(0.5, tp[j].a); if (tp[k].a >= 0.5 && n > bn) { bn = n; bk = k; } }
    vec4 acc = vec4(0.0); for (int j = 0; j < 16; j++) { float w = step(length(tp[bk].rgb - tp[j].rgb), 0.13) * step(0.5, tp[j].a); acc += vec4(tp[j].rgb * w, w); } best = acc.rgb / max(acc.a, 1.0); }
  return vec4(best, 1.0); }
// soft bones in one painted sprite (an animal's neck and head, a tail): weight map u_wtex (R, G, B = bones 0..2,
// tools/softbones.py), u_bone0..2 = root (uv), angle (rad), on; u_wsz = texture px. Every pixel turns about its bone's root by
// angle × weight, so the bone bends with no cut. Bone 2 is a child of bone 0 (the head turns at the poll, then rides on the
// neck). Drawn by inverse mapping: a few guesses refined by fixed-point steps; of those that map back exactly, the opaque one
// wins (the background under a raised head maps to itself too), then the one that moved more (the bone is in front); a spot
// nothing maps to any more (where the head was) is left empty.
uniform sampler2D u_wtex; uniform vec4 u_bone0, u_bone1, u_bone2; uniform vec2 u_wsz;
vec2 rotP(vec2 p, vec2 c, float a){ vec2 d = (p - c) * u_wsz; float cs = cos(a), sn = sin(a); return c + vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs) / u_wsz; }
vec2 boneW(vec2 q, vec3 w, float s){ vec2 r = q;
  if (s > 0.0) { if (u_bone2.w > 0.0) r = rotP(r, u_bone2.xy, u_bone2.z * w.b); if (u_bone0.w > 0.0) r = rotP(r, u_bone0.xy, u_bone0.z * w.r); if (u_bone1.w > 0.0) r = rotP(r, u_bone1.xy, u_bone1.z * w.g); }
  else { if (u_bone1.w > 0.0) r = rotP(r, u_bone1.xy, -u_bone1.z * w.g); if (u_bone0.w > 0.0) r = rotP(r, u_bone0.xy, -u_bone0.z * w.r); if (u_bone2.w > 0.0) r = rotP(r, u_bone2.xy, -u_bone2.z * w.b); }
  return r; }
vec3 boneT(vec2 q){ return textureLod(u_wtex, q, 0.0).rgb; }
float boneSc(vec2 q, float e){ if (e > 1.5 || q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) return -1.0;
  vec3 w = boneT(q); return textureLod(u_tex, mix(u_src.xy, u_src.zw, q), 0.0).a * 2.0 + max(max(w.r * u_bone0.w, w.g * u_bone1.w), w.b * u_bone2.w) * 0.5 - e * 0.01; }
vec2 boneInv(vec2 p, out float err){
  vec2 best = p; float be = length((boneW(p, boneT(p), 1.0) - p) * u_wsz), bs = boneSc(p, be);
  for (int i = 0; i < 12; i++) { int b = i / 4; float k = float(i - b * 4 + 1) * 0.25;
    if ((b == 0 ? u_bone0.w : b == 1 ? u_bone1.w : u_bone2.w) <= 0.0) continue;
    vec2 q = boneW(p, b == 0 ? vec3(k, 0.0, 0.0) : b == 1 ? vec3(0.0, k, 0.0) : vec3(1.0, 0.0, k), -1.0);
    for (int it = 0; it < 4; it++) q = boneW(p, boneT(q), -1.0);
    float e = length((boneW(q, boneT(q), 1.0) - p) * u_wsz), sc = boneSc(q, e); if (sc > bs) { bs = sc; be = e; best = q; } }
  err = bs < 0.0 ? 9.0 : be; return best; }
void main(){
  vec2 uv = (v_uv - u_pad) / (1.0 - 2.0 * u_pad);
  // mip level from the undeformed mapping (a warped lookup has no usable derivatives across its seams)
  vec2 tsz = vec2(textureSize(u_tex, 0)) * (u_src.zw - u_src.xy), du = dFdx(uv) * tsz, dv = dFdy(uv) * tsz;
  float lod0 = max(0.0, 0.5 * log2(max(dot(du, du), dot(dv, dv))));
  vec2 jx = dFdx(uv) * (u_src.zw - u_src.xy), jy = dFdy(uv) * (u_src.zw - u_src.xy);
  if (u_sway.w > 0.5) {
    float w = u_sway.w < 1.5 ? pow(clamp(1.0 - uv.y, 0.0, 1.0), 1.6) : pow(clamp(uv.y, 0.0, 1.0), 1.3);
    float s = sin(u_sway.z + uv.x * u_sway.y + uv.y * 2.0) + 0.45 * sin(u_sway.z * 1.73 + uv.x * u_sway.y * 2.3 + 1.7);
    uv.x += u_sway.x * w * s;
    if (u_sway.w > 1.5 && u_sway.w < 2.5) uv.y += u_sway.x * 0.25 * w * sin(u_sway.z * 1.31 + uv.x * 9.0);
  }
  if (u_sway.w > 2.5) {          // anchored at uv.x = 1: a wave travels to the free end (uv.x = 0)
    uv = (v_uv - u_pad) / (1.0 - 2.0 * u_pad);
    float w = pow(clamp(1.0 - uv.x, 0.0, 1.0), 1.4);
    uv.y += u_sway.x * w * sin(u_sway.z + uv.x * u_sway.y);
  }
  if (u_lean.x != 0.0) { float r = clamp(u_lean.y > 0.5 ? uv.y : 1.0 - uv.y, 0.0, 1.0); uv.x -= u_lean.x * r * r; if (u_lean.y < 0.5) uv.y += abs(u_lean.x) * 0.18 * r * r; }
  if (u_bend.w > 0.0) uv.y -= u_bend.x * (0.6 * sin(3.14159 * clamp(uv.x, 0.0, 1.0)) + 0.4 * exp(-pow((uv.x - u_bend.y) / u_bend.z, 2.0)));
  if (u_jelly.w > 0.0) { float hy = (u_jelly.y - uv.y) / u_jelly.z; uv.y = u_jelly.y - hy;
    float sx = 1.0 + (inversesqrt(u_jelly.z) - 1.0) * (0.55 + 0.45 * sin(3.14159 * clamp(hy / max(u_jelly.y, 1e-3), 0.0, 1.0))); uv.x = u_jelly.x + (uv.x - u_jelly.x) / sx; }
  if (u_bulge.w > 0.0) { vec2 d = uv - u_bulge.xy; float r = length(d) / u_bulge.z; if (r < 1.0) uv = u_bulge.xy + d * (1.0 - u_bulge.w * (1.0 - r * r)); }
  float bErr = 0.0; if (u_bone0.w > 0.0 || u_bone1.w > 0.0 || u_bone2.w > 0.0) { uv = boneInv(uv, bErr); if (bErr > 1.5) discard; }
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
  vec2 tuv = mix(u_src.xy, u_src.zw, uv);
  bool boned = u_bone0.w > 0.0 || u_bone1.w > 0.0 || u_bone2.w > 0.0;
  // a boned sprite snaps too (the hero's body and cape): averaged from the mip it melted its face and plate into one pink tone.
  // Its coverage comes from an explicit lod, as a warped lookup has no usable derivatives
  // u_snap 2: a sprite painted in flat cells on the target's grid (the hero's face) samples the full-size texture, or a one-cell eye
  // averages into the skin around it in the mip and loses the vote
  vec4 c = u_snap > 0.5 && u_lod == 0.0 ? snapTex(tuv, jx, jy, u_snap > 1.5 ? 0.0 : max(0.0, lod0 - 1.0), boned ? textureLod(u_tex, tuv, lod0).a : texture(u_tex, tuv).a)
    : boned ? textureLod(u_tex, tuv, lod0 + u_lod) : texture(u_tex, tuv, u_lod);
  c *= smoothstep(0.0, max(u_fade.x, 1e-4), uv.x) * smoothstep(1.0, 1.0 - max(u_fade.y, 1e-4), uv.x) ;
  if (u_tfade > 0.0) c *= smoothstep(0.0, u_tfade, uv.y);
  if (u_reveal.z > 0.0) c *= step((1.0 - u_reveal.z) * 0.25, length(uv - u_reveal.xy));
  if (u_disc > 0.0) c *= smoothstep(0.5, 0.5 - u_disc, length(uv - 0.5));
  if (u_vfade > 0.0) c *= smoothstep(1.0, 1.0 - u_vfade, uv.y + u_vfade * 0.8 * (fbm(vec2(uv.x * 60.0, 0.0)) - 0.3));
  if (u_cut.z > 0.0) c *= smoothstep(u_cut.x, u_cut.x - u_cut.y, v_px.y);
  if (u_clipk > 0.0) { vec2 q = (v_px - u_clipb.xy) / u_clipb.zw; float m = texture(u_clipm, q).r; if (u_clipr > 0.0) for (int i = 0; i < 8; i++) { vec2 d = vec2(cos(float(i) * 0.7854), sin(float(i) * 0.7854)) * u_clipr / u_clipb.zw; m = max(m, max(texture(u_clipm, q + d).r, texture(u_clipm, q + 0.5 * d).r)); } { vec2 wp = q * u_clipb.zw; m += (fbm(wp / 20.0) - 0.5) * 0.2 + (fbm(wp / 64.0 + 3.1) - 0.5) * 1.2; } c *= mix(1.0, smoothstep(0.46, 0.54, m), u_clipk); }
  if (c.a < 0.002) discard;
  vec3 rgb = c.rgb / c.a;
  float l = dot(rgb, vec3(0.299, 0.587, 0.114));
  rgb = mix(vec3(l), rgb, u_grade.x) * u_grade.y;
  rgb = (rgb - 0.5) * u_grade.w + 0.5;
  rgb = mix(rgb, u_haze, u_grade.z);
  if (u_pale > 0.0) { float lp = dot(rgb, vec3(0.299, 0.587, 0.114)); rgb = mix(rgb, vec3(lp * 0.65), u_pale * smoothstep(0.25, 0.5, lp)); }
  rgb = mix(rgb, rgb * u_tint.rgb, u_tint.a);
  if (u_rim.x > 0.0) {
    float a2 = texture(u_tex, mix(u_src.xy, u_src.zw, uv + u_rim.yz * u_rim.w), u_lod).a;
    rgb += u_rimCol * u_rim.x * smoothstep(0.2, 1.0, c.a) * (1.0 - a2);
  }
  o = vec4(max(rgb, 0.0) * c.a, c.a) * u_alpha;
}`;
  const GLOW = `
uniform vec3 u_col; uniform float u_k, u_amt;
void main(){ float d = length(fxuv() * 2.0 - 1.0); float g = fxq(exp(-d * d * u_k) * smoothstep(1.0, 0.7, d)) * u_amt; o = vec4(u_col * g, 0.0); }`;
  const SHADOW = `
uniform float u_amt;
void main(){ float d = length(v_uv * 2.0 - 1.0); float a = smoothstep(1.0, 0.1, d) * u_amt; o = vec4(vec3(0.02, 0.05, 0.03) * a, a); }`;
  // the floor's cell under a world point: u_floor holds a texel a cell, 1 on floor the hero has seen. The spells and the cracks
  // share it, so neither paints a wall face
  const FLOOR_CELL = `
uniform sampler2D u_floor;
float openAt(vec2 p){ ivec2 c = ivec2(floor(p / 32.0)), sz = textureSize(u_floor, 0);
  if (c.x < 0 || c.y < 0 || c.x >= sz.x || c.y >= sz.y) return 0.0;
  return texelFetch(u_floor, c, 0).r; }
`;
  L.FLOOR_CELL = FLOOR_CELL;
  // CRACK — ground impact fissures (a slam, a stomp, a meteor) on the ground ellipse of the quad (2R × R). Nine jagged main cracks race out from the
  // impact (tips first), each with two branches; the centre shatters into plates (cell edges) round a shallow crater.
  // u_mode 0 = the ground decal (dark fissures, a pale broken lip, scorch; lit like the ground), 1 = the emissive pass
  // after the light (magma in the fissures cooling from the tips inward, a halo, late embers), hidden wherever an actor
  // stands over it: u_mask, the actors' silhouettes (alpha 1 on them, 0 on the ground). Both passes stop at the floor's cells
  // (u_floor, u_cam: the view's top left in the world): the quad runs past a room's edge onto the wall face below it.
  const CRACK = FLOOR_CELL + `
uniform float u_seed, u_age, u_mode, u_amt; uniform sampler2D u_mask; uniform vec2 u_cam;
float h1(float n){ return fract(sin(n * 127.1 + u_seed * 311.7) * 43758.5453); }
float n1(float x, float k){ float i = floor(x), f = fract(x); return mix(h1(i + k * 17.0), h1(i + 1.0 + k * 17.0), f) * 2.0 - 1.0; }
vec2 ray(vec2 q, vec2 p0, float th, float L, float k){ vec2 d = vec2(cos(th), sin(th)), n = vec2(-d.y, d.x), v = q - p0; float s = dot(v, d), t = dot(v, n), u = s / L;
  float off = (n1(s * 11.0, k) * 0.65 + n1(s * 29.0, k + 3.0) * 0.35) * 0.075 * smoothstep(0.0, 0.25, u) * (0.4 + u);
  return vec2(abs(t - off), u); }
vec2 h2(vec2 p){ return vec2(hash(p + u_seed), hash(p.yx * 1.7 + u_seed * 3.1)); }
// a fissure of half-width w at x from its line, and the broken lip round it. Edges in rising order only: GLSL leaves smoothstep undefined
// for edge0 >= edge1, and with both edges 0 past a branch's tip an IEEE driver gave 1 over the whole band there, a dark slab in the quad
float fissure(float w, float x){ return w > 0.0 ? 1.0 - smoothstep(0.3 * w, w, x) : 0.0; }
float fissureLip(float w, float pad, float x){ return 1.0 - smoothstep(w, w * 2.8 + pad, x); }
void main(){
  vec2 q = v_uv * 2.0 - 1.0; float r = length(q);
  float grow = smoothstep(0.0, 0.17, u_age), fade = (1.0 - smoothstep(3.0, 4.6, u_age)) * u_amt * openAt(v_px + u_cam);
  float core = 0.0, edge = 0.0, hot = 0.0;
  for (int k = 0; k < 9; k++) { float fk = float(k), th = (fk + 0.6 * h1(fk)) / 9.0 * 6.2832, L = 0.55 + 0.42 * h1(fk + 20.0), W = 0.03 + 0.016 * h1(fk + 40.0);
    vec2 a = ray(q, vec2(0.0), th, L, fk); float w = W * pow(max(0.0, 1.0 - a.y), 0.75), on = step(0.0, a.y) * step(a.y, grow);
    float c = fissure(w, a.x) * on; core = max(core, c); edge = max(edge, fissureLip(w, 0.006, a.x) * on); hot = max(hot, c * (1.0 - a.y * a.y));
    for (int b = 0; b < 2; b++) { float fb = float(b), sb = (0.25 + 0.4 * h1(fk * 3.0 + fb + 60.0)) * L, tb = th + (fb * 2.0 - 1.0) * (0.35 + 0.45 * h1(fk * 5.0 + fb + 80.0));
      float Lb = (0.22 + 0.3 * h1(fk * 7.0 + fb)) * L; vec2 bb = ray(q, vec2(cos(th), sin(th)) * sb, tb, Lb, fk * 4.0 + fb + 9.0);
      float wb = W * 0.6 * pow(max(0.0, 1.0 - sb / L), 0.7) * pow(max(0.0, 1.0 - bb.y), 0.9), ob = step(0.0, bb.y) * step(bb.y, (grow * L - sb) / Lb * 1.6);
      float cb = fissure(wb, bb.x) * ob; core = max(core, cb); edge = max(edge, fissureLip(wb, 0.005, bb.x) * ob); hot = max(hot, cb * 0.7 * (1.0 - bb.y)); } }
  // shattered plates round the crater: cell edges (F2 − F1) of a small Voronoi field
  { vec2 g = q * 7.5, ip = floor(g), fp = fract(g); float F1 = 9.0, F2 = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o2 = vec2(float(i), float(j)), pp = o2 + h2(ip + o2) - fp; float d = dot(pp, pp); if (d < F1) { F2 = F1; F1 = d; } else if (d < F2) F2 = d; }
    float cell = (1.0 - smoothstep(0.015, 0.07, sqrt(F2) - sqrt(F1))) * (1.0 - smoothstep(0.12, 0.36, r)) * step(r, 0.4 * grow + 0.02);
    core = max(core, cell * 0.85); edge = max(edge, cell); hot = max(hot, cell * 0.8); }
  float crater = 1.0 - smoothstep(0.02, 0.24, r), lip = smoothstep(0.17, 0.23, r) * (1.0 - smoothstep(0.23, 0.32, r));
  if (u_mode < 0.5) {
    vec3 dark = vec3(0.035, 0.026, 0.02), pale = vec3(0.52, 0.43, 0.31);
    float aE = edge * (1.0 - core) * 0.32, aC = core * 0.95, aS = crater * 0.45 + (1.0 - smoothstep(0.0, 0.75, r)) * 0.18, aL = lip * 0.22 * grow;
    float A = clamp(aC + aE + aS * (1.0 - aC) + aL, 0.0, 1.0) * fade;
    vec3 col = (dark * (aC + aS) + pale * (aE + aL)) / max(1e-3, aC + aE + aS + aL);
    o = vec4(col * A, A);
  } else {
    float heat = exp(-u_age / 0.42), ember = smoothstep(0.45, 0.9, vnoise(q * 18.0 + u_age * 0.6)) * exp(-u_age / 1.6) * (1.0 - smoothstep(0.0, 0.7, r));
    vec3 hotC = mix(vec3(1.0, 0.32, 0.06), vec3(1.0, 0.85, 0.45), hot * heat);
    float mask = 1.0 - texture(u_mask, scr(v_px)).a;
    float I = (hot * heat * 1.3 + edge * heat * 0.2 + crater * heat * 0.5 + core * ember * 0.9) * fade * mask;
    o = vec4(hotC * I, 0.0);
  } }`;
  const SOLID = `uniform vec3 u_col; uniform float u_a; void main(){ o = vec4(u_col * u_a, u_a); }`;
  // the same flat colour for G.solid's batch, each rectangle's colour and alpha from the vertex shader (TASKS 2032)
  const SOLIDN = `flat in vec4 v_rc; void main(){ o = vec4(v_rc.rgb * v_rc.a, v_rc.a); }`;
  const PUFF = `
uniform vec3 u_col; uniform float u_amt, u_seed;
void main(){ vec2 q = fxuv() * 2.0 - 1.0; float d = length(q);
  float n = vnoise(q * 2.6 + u_seed * 7.3) * 0.45 + vnoise(q * 5.0 - u_seed * 3.1) * 0.25;
  float a = fxq(smoothstep(1.0, 0.25, d + n * 0.55 - 0.1)) * u_amt;
  vec3 c = u_col * mix(1.08, 0.82, smoothstep(-0.8, 0.9, q.y));
  o = vec4(c * a, a); }`;
  const STAR = `
uniform vec3 u_col; uniform float u_amt;
void main(){ vec2 q = fxuv() * 2.0 - 1.0; float d = length(q);
  float s = 0.035 / (abs(q.x * q.y) * 6.0 + 0.035) * smoothstep(1.0, 0.0, d);
  float core = exp(-d * d * 18.0);
  float a = fxq(clamp(s * 0.9 + core, 0.0, 1.0)) * u_amt; o = vec4(u_col * a, 0.0); }`;
  const RING = `
uniform vec3 u_col; uniform float u_amt, u_w;
void main(){ float d = length(fxuv() * 2.0 - 1.0); float a = fxq(smoothstep(u_w, 0.0, abs(d - 0.85))) * u_amt; o = vec4(u_col * a, a * 0.6); }`;
  const COPY = `uniform sampler2D u_src; void main(){ o = texture(u_src, scr(v_px)); }`;
  // a NaN or an overflowed texel of the half-float frame is dropped before the blur: blurred, one such texel became a black square
  // at the bloom's coarse grid (the selecting mix, not arithmetic, as NaN times 0 stays NaN)
  const BRIGHT = `
uniform sampler2D u_src;
void main(){ vec3 c = texture(u_src, scr(v_px)).rgb; c = mix(c, vec3(0.0), isnan(c)); c = mix(c, vec3(0.0), isinf(c));
  float l = max(c.r, max(c.g, c.b)); o = vec4(c * smoothstep(0.90, 1.08, l), 1.0); }`;
  const BLUR = `
uniform sampler2D u_src; uniform vec2 u_dir;
void main(){ vec2 uv = scr(v_px); vec2 d = u_dir / u_res; vec3 s = texture(u_src, uv).rgb * 0.2270;
  s += (texture(u_src, uv + d * 1.3846).rgb + texture(u_src, uv - d * 1.3846).rgb) * 0.3162;
  s += (texture(u_src, uv + d * 3.2308).rgb + texture(u_src, uv - d * 3.2308).rgb) * 0.0703; o = vec4(s, 1.0); }`;
  const FINAL = `
uniform sampler2D u_src, u_bloom, u_bloom2; uniform vec2 u_bloomA; uniform float u_vig, u_warm, u_roll, u_dither, u_desat, u_dark, u_bright; uniform vec4 u_edge;
void main(){ vec2 uv = scr(v_px); vec3 c = texture(u_src, uv).rgb;
  c += texture(u_bloom, uv).rgb * u_bloomA.x + texture(u_bloom2, uv).rgb * u_bloomA.y;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c += vec3(0.020, 0.010, -0.018) * (smoothstep(0.4, 1.0, l) * u_warm) + vec3(-0.012, 0.004, 0.016) * (smoothstep(0.5, 0.0, l) * u_warm);
  float mx = max(c.r, max(c.g, c.b));
  if (mx > 0.92 && u_roll > 0.0) { float k = (0.92 + (1.0 - exp(-(mx - 0.92) * 5.0)) * 0.08) / mx; c *= u_roll < 1.0 ? mix(1.0, k, u_roll) : k; }
  vec2 q = (v_px / u_res - 0.5) * vec2(1.0, 0.85);
  c *= mix(u_vig, 1.0, smoothstep(0.85, 0.3, length(q) * 1.25));
  c = mix(c, vec3(dot(c, vec3(0.299, 0.587, 0.114))), u_desat);
  c = mix(c, u_edge.rgb, u_edge.a * smoothstep(0.45, 0.95, length(q) * 1.25));
  c *= 1.0 - u_dark;
  // (the mid tones only, TASKS 1733: a plain gamma lifted the void past the fog to a grey-blue sheet and the fog lost its depth)
  c = max(c, 0.0); c = mix(c, pow(c, vec3(1.0 / u_bright)), smoothstep(0.015, 0.1, dot(c, vec3(0.299, 0.587, 0.114))));
  if (u_dither > 0.5) c += (hash(v_px + fract(u_t) * 100.0) - 0.5) / 255.0;
  o = vec4(c, 1.0); }`;

  // anti-aliased rounded rectangle with a vertical gradient (HUD panels, slots, bars, bubbles at full resolution)
  const RRECT = `uniform vec2 u_sz; uniform float u_r, u_a; uniform vec3 u_c0, u_c1;
void main(){ vec2 p = (v_uv - 0.5) * u_sz; vec2 q = abs(p) - (u_sz * 0.5 - u_r); float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - u_r;
  float m = 1.0 - smoothstep(-0.7, 0.7, d); vec3 c = mix(u_c0, u_c1, v_uv.y); o = vec4(c * m * u_a, m * u_a); }`;
  // a ray on toward the light that meets the body again is a gap between its limbs, not its outer edge
  const RIMOUT = `
uniform sampler2D u_src; uniform vec2 u_dir; uniform vec3 u_col;
float at(vec2 d){ return texture(u_src, scr(v_px + d)).a; }
void main(){ if (at(vec2(0.0)) > 0.5) discard; bool edge = false; for (int k = 1; k <= 3; k++) if (at(-u_dir * float(k)) > 0.5) edge = true; if (!edge) discard;
  for (int k = 1; k <= 24; k++) if (at(u_dir * float(k)) > 0.5) discard; o = vec4(u_col, 1.0); }`;
  // the lit edge on the body's own outermost pixel toward the light, inside the ink: a bottom edge stays dark, light from the lava
  // doesn't wrap under the feet (TASKS 1929)
  const RIMIN = `
uniform sampler2D u_src; uniform vec2 u_dir; uniform vec3 u_col;
float at(vec2 d){ return texture(u_src, scr(v_px + d)).a; }
void main(){ if (at(vec2(0.0)) < 0.5 || at(vec2(0.0, 2.0)) < 0.5 || at(u_dir * 2.0) > 0.5) discard;
  for (int k = 2; k <= 12; k++) if (at(u_dir * float(2 * k)) > 0.5) discard; o = vec4(u_col, 1.0); }`;
  const SH = { RIMOUT, RIMIN, SPRITE, GLOW, SHADOW, CRACK, SOLID, SOLIDN, PUFF, STAR, RING, COPY, BRIGHT, BLUR, FINAL, RRECT };
  L.SH = SH;
  let P, T = {}, W, H;
  // extra: { name: fragmentSource } for scene-specific shaders. pixel: k > 1 renders bg/comp into W/k × H/k targets (still drawn
  // in W×H view px) that finish upscales with nearest: crisp pixel art (pair with SCENE.NEAREST, positions snapped to k px)
  // eager: the names compiled now (all when not given); the rest wait in G.define's queue and an L.P.<name> asked first starts its own
  // order: the queue's order, names left out of it after it
  L.init = (w, h, extra = {}, { pixel = 1, view = [w, h], eager = null, order = [] } = {}) => {
    W = L.W = w; H = L.H = h; P = L.P = {}; L.PIXEL = Math.max(1, pixel);
    const src = {};
    for (const k in SH) if (k !== 'SOLIDN') src[k.toLowerCase()] = [SH[k], 'one'];
    src.spriten = [SPRITE, 'off']; src.solidn = [SOLIDN, 'rect'];   // the batched (TASKS 2031, 2032)
    for (const k in extra) src[k] = [extra[k], 'one'];
    for (const k of [...new Set([...order.filter((n) => n in src), ...Object.keys(src)])]) {
      G.define(k, src[k][0], src[k][1]);
      if (!eager || eager.has(k)) { P[k] = G.make(k); continue; }
      Object.defineProperty(P, k, { configurable: true, enumerable: true, get: () => { const p = G.make(k); Object.defineProperty(P, k, { value: p, enumerable: true }); return p; } });
    }
    const px = L.PIXEL, lo = { view, nearest: px > 1 };
    for (const k in T) G.free(T[k]);
    T.bg = G.target(Math.round(w / px), Math.round(h / px), true, lo); T.comp = G.target(Math.round(w / px), Math.round(h / px), true, lo);
    T.b1 = G.target(w / 4, h / 4); T.b2 = G.target(w / 4, h / 4); T.c1 = G.target(w / 8, h / 8); T.c2 = G.target(w / 8, h / 8);
    T.rim = G.target(Math.round(w / px), Math.round(h / px), false, { view, nearest: true });
    L.T = T;
  };

  // ---------------- math ----------------
  // affine 2x3 [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f  (y down, angles clockwise on screen)
  const M = L.M = {
    mul: (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]],
    t: (x, y) => [1, 0, 0, 1, x, y], r: (a) => [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0], s: (x, y) => [x, 0, 0, y, 0, 0],
    ap: (A, p) => [A[0] * p[0] + A[2] * p[1] + A[4], A[1] * p[0] + A[3] * p[1] + A[5]],
    of: (...Ls) => Ls.reduce((a, b) => M.mul(a, b)),
  };
  L.D2R = Math.PI / 180;
  // the phase of a beat whose rate climbs from w0 to w0 + w1 over T seconds (linear, or smoothstep): the integral of the rate from u = 0.
  // The clock times a rising rate races at (clock × rate of change), thousands of rad/s deep into a run, and the beat strobes (TASKS 1362, 1688)
  L.chirp = (u, T, w0, w1, smooth) => { const s = Math.max(0, Math.min(1, u / T)); return w0 * Math.max(0, u) + w1 * T * (smooth ? s * s * s - s * s * s * s / 2 : s * s / 2); };
  L.SS = (e0, e1, x) => { const q = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return q * q * (3 - 2 * q); };
  L.rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };   // deterministic hash → [0,1)

  // ---------------- sprite ----------------
  const DEF = { alpha: 1, lod: 0, src: [0, 0, 1, 1], grade: [1, 1, 0, 1], haze: [0.93, 0.88, 0.76], sway: [0, 0, 0, 0], pad: [0, 0], rim: [0, 0, 0, 0],
    rimCol: [1, 0.85, 0.55], tint: [1, 1, 1, 0], pale: 0, fade: [0, 0], vfade: 0, tfade: 0, bulge: [0, 0, 0, 0], bend: [0, 0, 0, 0], lean: [0, 0], jelly: [0, 0, 1, 0], cut: [0, 0, 0], clipk: 0, clipr: 0, reveal: [0, 0, 0], disc: 0, bone0: [0, 0, 0, 0], bone1: [0, 0, 0, 0], bone2: [0, 0, 0, 0], wsz: [1, 1] };
  const UNAME = {};
  // a sprite's uniforms under the shader's names in one fixed shape, the defaults set in the constructor: a plain object merged
  // key by key from ~35 fields left V8's fast properties and cost a sixth of the Deck's frame (TASKS 1372)
  const SU = new Function('D', 'return function SU() {' + Object.keys(DEF).map((k) => `this.u_${k} = D.${k};`).join(' ') + ' this.u_tex = null; this.u_snap = undefined; this.u_pad = null; };')(DEF);
  for (const k in DEF) UNAME[k] = 'u_' + k;
  const SP_INK = [0, 0, 1, 1], SP_SOFT = [0, 0, 0, 1], SP_RIM = [0, 0, 0, 0], SP_TINT = [1, 1, 1, 0];
  L.pre = null;  // affine (M.*) applied to every sprite on top of its own placement
  L.FXPX = 0;   // > 0: L.glow, L.puff, L.ring and L.star drawn now sit on this art grid in stepped levels (TASKS 1792)
  L.SNAP = 0;    // 1: sprites drawn now snap to the target's pixel grid (u_snap), unless their u.snap says otherwise
  L.sp = null;   // pass override: { dx, dy, a, lod } = soft drop shadow, { ..., ink: [r,g,b] } = flat ink silhouette
  // sprite(name, x, y, { w | h, src, pad, flip, rot, pivot, m, u: { uniforms without the u_ prefix } })
  //   x,y = top-left of the visible image. pad grows the quad (fraction of w/h) so deformed pixels are not clipped.
  //   m = rig matrix (M.*): the quad's pivot (px in the drawn image) sits at m's origin; x,y are ignored.
  L.sprite = (n, x, y, o = {}) => {
    if (L.ONLY.length && !L.ONLY.includes(n)) return { w: 0, h: 0 };
    const tx = G.tex(n), src = o.src || [0, 0, 1, 1];
    const sw = tx.w * (src[2] - src[0]), sh = tx.h * (src[3] - src[1]);
    let w = o.w, h = o.h; if (w && !h) h = w * sh / sw; if (h && !w) w = h * sw / sh; if (!w) { w = sw; h = sh; }
    const pad = o.pad || 0, pw = w * pad, ph = h * pad;
    const sp = L.sp;
    if (sp) { x += sp.dx; y += sp.dy; if (o.m) o = Object.assign({}, o, { m: M.mul(M.t(sp.dx, sp.dy), o.m) }); }
    const rot = o.rot || 0, piv = o.pivot || [0, 0];
    let X;
    if (o.m) { const F = M.mul(L.pre ? M.mul(L.pre, o.m) : o.m, [w + 2 * pw, 0, 0, h + 2 * ph, -pw - piv[0], -ph - piv[1]]); X = [F[0], F[1], 0, F[2], F[3], 0, F[4], F[5], 1]; }
    else { X = G.xf(x - pw, y - ph, w + 2 * pw, h + 2 * ph, rot, piv[0] + pw, piv[1] + ph);
      if (L.pre) { const F = M.mul(L.pre, [X[0], X[1], X[3], X[4], X[6], X[7]]); X = [F[0], F[1], 0, F[2], F[3], 0, F[4], F[5], 1]; } }
    if (!G.rec) LAST.draw = null;
    if (!G.rec && G.outside(X)) return { w, h };
    const uni = new SU(), ou = o.u;
    if (ou) for (const k in ou) uni[UNAME[k] || (UNAME[k] = k.startsWith('u_') ? k : 'u_' + k)] = ou[k];
    uni.u_tex = tx; if (uni.u_snap === undefined) uni.u_snap = L.SNAP;
    if (sp) { uni.u_grade = sp.ink ? SP_INK : SP_SOFT; uni.u_haze = sp.ink || uni.u_haze; uni.u_alpha = sp.a * (uni.u_alpha === undefined ? 1 : uni.u_alpha); uni.u_lod = sp.lod || 0; uni.u_rim = SP_RIM; uni.u_tint = SP_TINT; uni.u_pale = 0; }
    uni.u_pad = [pad / (1 + 2 * pad), pad / (1 + 2 * pad)];
    uni.u_src = src;
    if (G.rec && sp === REC_SP) { const pr = L.pre || M_ID; G.rec.push({ U: uni, X, flip: [o.flip ? 1 : 0, 0], x: X[6], y: X[7], al: uni.u_alpha, pre: pr }); return { w, h }; }
    G.draw(P.sprite, uni, X, [o.flip ? 1 : 0, 0]);
    return { w, h };
  };
  // A rig is posed once and its silhouette replayed per copy: the pose was 9–40 runs of the same JS per actor per frame.
  // A copy differs only by offset, alpha, lod and ink colour, and the shift goes through L.pre as it did when each copy was posed.
  const M_ID = [1, 0, 0, 1, 0, 0], REC_SP = { dx: 0, dy: 0, a: 1, lod: 0, ink: [0, 0, 0] };
  const replay = (list, sp) => { for (const e of list) {
    if (typeof e === 'string') G.blend(e || undefined);
    else if (Array.isArray(e)) G.draw(e[0], e[1], e[2], e[3]);
    else { e.U.u_haze = sp.ink; e.U.u_alpha = sp.a * e.al; e.U.u_lod = sp.lod || 0; e.X[6] = e.x + e.pre[0] * sp.dx + e.pre[2] * sp.dy; e.X[7] = e.y + e.pre[1] * sp.dx + e.pre[3] * sp.dy; G.draw(P.sprite, e.U, e.X, e.flip); } } };
  // Copies that differ only by their shift go out part by part, every copy of a part in one instanced call (TASKS 2031): an outline was
  // 8 copies of every part of a rig, 84 % of a big floor's draws. The copies are cut into runs of one flat colour, alpha and lod (an
  // aura's three rings are three runs), the runs drawn in their order. Within a run "over" of one colour gives the same pixel in any
  // order, so parts first or copies first draw the same picture. A rig that changes blend or draws anything but sprites inside the
  // silhouette keeps the copy-by-copy replay
  const OFF = new Float32Array(2 * G.N_OFF);
  const sameSp = (p, q) => p.a === q.a && (p.lod || 0) === (q.lod || 0) && (p.ink === q.ink || (!!p.ink && !!q.ink && p.ink[0] === q.ink[0] && p.ink[1] === q.ink[1] && p.ink[2] === q.ink[2]));
  const stampable = (list) => { if (!L.STAMP_ONE) return false; for (const e of list) if (typeof e === 'string' || Array.isArray(e)) return false; return true; };
  const replayN = (list, sps, i0, n) => { const s0 = sps[i0];
    for (const e of list) {
      e.U.u_haze = s0.ink; e.U.u_alpha = s0.a * e.al; e.U.u_lod = s0.lod || 0; e.X[6] = e.x; e.X[7] = e.y;
      const pr = e.pre; let m = 0; for (let k = 0; k < n; k++) { const sp = sps[i0 + k], ox = pr[0] * sp.dx + pr[2] * sp.dy, oy = pr[1] * sp.dx + pr[3] * sp.dy; OFF[2 * k] = ox; OFF[2 * k + 1] = oy; m = Math.max(m, Math.abs(ox), Math.abs(oy)); }
      if (G.outside(e.X, m)) continue;
      G.drawN(P.spriten, e.U, e.X, e.flip, OFF, n); } };
  const replayRuns = (list, sps) => { for (let i = 0; i < sps.length;) { let j = i + 1; while (j < sps.length && j - i < G.N_OFF && sameSp(sps[i], sps[j])) j++;
    if (j - i === 1) replay(list, sps[i]); else replayN(list, sps, i, j - i); i = j; } };
  // ?batch=0: every batch off, the picture before 2031–2032 (samecheck's reference): copies one by one, the pose recorded for each
  // stamp, flat rectangles drawn one by one. ?stamp1=0 (older name) turns off the copies and the pose only
  L.STAMP_ONE = G.params.get('stamp1') !== '0' && G.params.get('batch') !== '0';
  L.SOLIDS = G.params.get('batch') !== '0';
  // A rig's silhouette is posed once for the stamps that follow one another with the same draw (TASKS 2032): an elite's aura, its
  // hit flash, its rim and its ink outline were four poses of one rig in one frame. The record is dropped by any sprite drawn for
  // real (the body itself, the next actor), by another L.pre and at the frame's start
  // (L.SNAP is set once per pass, never between the stamps of one rig: it is not part of the key; a target bound between them
  // is replayed into in the same view px, see L.inked's rim.box)
  const LAST = { draw: null, pre: null, list: null };
  L.stamp = (draw, sps) => {
    if (G.rec) { for (const sp of sps) { L.sp = sp; draw(); } L.sp = null; return; }
    let list;
    if (L.STAMP_ONE && LAST.draw === draw && LAST.pre === L.pre) list = LAST.list;
    else { list = G.rec = []; L.sp = REC_SP;
      try { draw(); } finally { G.rec = null; L.sp = null; }
      LAST.draw = draw; LAST.pre = L.pre; LAST.list = list; }
    if (stampable(list)) replayRuns(list, sps);
    else for (const sp of sps) replay(list, sp);
  };
  // rig joint trace for qa.mjs (animation.md §14): while L.TRACE is an object, rigs report screen points per actor instance
  L.TRACE = null;
  L.joint = (id, name, p) => { if (L.TRACE) (L.TRACE[id] = L.TRACE[id] || {})[name] = [p[0], p[1]]; };
  // one weighted ink silhouette around a whole puppet: n offset flat-ink copies, then the puppet itself
  // emit: the ink is an emitter, so no light lifts it; rim { dx, dy, col }: one more flat copy shifted toward the light over the ink,
  // a lit edge on the assembled silhouette's side that faces it (an emitter as well)
  let rimLast = null;
  // (rim.box: the silhouette is recorded and replayed into T.rim, then the same record is replayed into the frame's target; that
  // holds because T.rim has the same view as bg and comp, L.init. A rim target with another view would need its own record)
  L.inked = (draw, { r = 2.4, n = 8, col = [0.12, 0.08, 0.03], dy = 0.6, emit = false, rim = null } = {}) => {
    const rimMask = (rs) => { const back = G.cur(); G.bind(T.rim); if (rimLast) G.clearBox(...rimLast); G.clearBox(...rim.box); rimLast = rim.box; G.blend(); L.stamp(draw, rs); G.bind(back); };
    if (rim && rim.box && !rim.inside) { const [bx, by, bw, bh] = rim.box, len = Math.hypot(rim.dx, rim.dy) || 1;
      const nr = 4, rs = []; for (let i = 0; i <= nr; i++) { const an = i * 2 * Math.PI / nr + Math.PI / 4, q = i < nr ? r * 1.25 : 0; rs.push({ dx: Math.cos(an) * q, dy: Math.sin(an) * q + dy, a: 1, lod: 0, ink: [1, 1, 1] }); }
      rimMask(rs);
      G.blend('emit'); G.draw(P.rimout, { u_src: T.rim, u_dir: [rim.dx / len, rim.dy / len], u_col: rim.col }, G.xf(bx, by, bw, bh)); if (!emit) G.blend(); }
    if (rim && rim.inside) rimMask([{ dx: 0, dy: 0, a: 1, lod: 0, ink: [1, 1, 1] }]);
    if (emit) G.blend('emit');
    const sps = []; for (let i = 0; i < n; i++) { const an = i * 2 * Math.PI / n; sps.push({ dx: Math.cos(an) * r, dy: Math.sin(an) * r + dy, a: 1, lod: 0, ink: col }); }
    L.stamp(draw, sps);
    if (rim && !rim.box) { G.blend('emit'); L.stamp(draw, [{ dx: rim.dx, dy: rim.dy + dy, a: 1, lod: 0, ink: rim.col }]); }
    if (emit || (rim && !rim.box)) G.blend();
    L.sp = null; draw();
    if (rim && rim.inside) { const m = Math.max(Math.abs(rim.dx), Math.abs(rim.dy)) || 1; G.blend('emit'); G.draw(P.rimin, { u_src: T.rim, u_dir: [rim.dx / m, rim.dy / m], u_col: rim.col }, G.xf(...rim.box)); G.blend(); } };

  // a telegraph's beat, quickening as its wind-up fills: the phase counts from the telegraph's own start (TASKS 1362: multiplied by the
  // game clock, the rising rate threw the phase about wildly and the rings flickered at random)
  // ---------------- primitives ----------------
  L.glow = (x, y, r, col, amt, k = 3.0) => { G.blend('add'); G.draw(P.glow, { u_col: col, u_k: k, u_amt: amt, u_fxpx: L.FXPX, u_fxq: [x - r, y - r, 2 * r, 2 * r] }, G.xf(x - r, y - r, 2 * r, 2 * r)); G.blend(); };
  L.shadow = (x, y, rx, ry, amt = 0.5) => G.draw(P.shadow, { u_amt: amt }, G.xf(x - rx, y - ry, 2 * rx, 2 * ry));
  // under a pre-transform (the menu's arch hero, TASKS 2145) a solid goes through it as a sprite does: unscaled, a bowstring hung by the feet
  const solidPre = (x, y, w, h, col, rot, px, py, a) => { const X = G.xf(x, y, w, h, rot, px, py), F = M.mul(L.pre, [X[0], X[1], X[3], X[4], X[6], X[7]]); return G.draw(P.solid, { u_col: col, u_a: a }, [F[0], F[1], 0, F[2], F[3], 0, F[4], F[5], 1]); };
  L.solid = (x, y, w, h, col, rot = 0, px = 0, py = 0, a = 1) => (L.pre ? solidPre(x, y, w, h, col, rot, px, py, a) : rot || G.rec || !L.SOLIDS ?G.draw(P.solid, { u_col: col, u_a: a }, G.xf(x, y, w, h, rot, px, py)) : G.solid(P.solidn, G.xf(x, y, w, h), col, a));   // a: opacity (premultiplied); unturned ones batched (G.solid)
  L.rrect = (x, y, w, h, r, c0, c1 = c0, a = 1) => G.draw(P.rrect, { u_sz: [w, h], u_r: r, u_a: a, u_c0: c0, u_c1: c1 }, G.xf(x, y, w, h));
  L.puff = (x, y, r, col, amt, seed) => G.draw(P.puff, { u_col: col, u_amt: amt, u_seed: seed, u_fxpx: L.FXPX, u_fxq: [x - r, y - r, 2 * r, 2 * r] }, G.xf(x - r, y - r, 2 * r, 2 * r));
  L.star = (x, y, r, col, amt) => { G.blend('add'); G.draw(P.star, { u_col: col, u_amt: amt, u_fxpx: L.FXPX, u_fxq: [x - r, y - r, 2 * r, 2 * r] }, G.xf(x - r, y - r, 2 * r, 2 * r)); G.blend(); };
  // cracks(x, y, R, age, seed, mode, clip): ground impact fissures centred on the impact point (screen px), R = radius on the ground
  // (the quad is 2R × R in a 2:1 view). mode 0 in the ground decal pass (under everything, lit with the ground), mode 1 after
  // the light pass for the magma glow (additive). clip: { floor, cam } keeps both on the floor's cells; the glow's also needs
  // occ, the actors' silhouettes (the frame before the light has alpha 1 all over, so masked by it the glow never showed).
  // Over its life (age s): tips race out in 0.17 s, glow cools in ~0.4 s, embers to ~2 s, the scar fades at 3–4.6 s.
  L.cracks = (x, y, R, age, seed, mode, clip, amt = 1) => { if (!clip.floor || !clip.cam) throw new Error('L.cracks: no floor to clip to');
    if (mode && !clip.occ) throw new Error('L.cracks: the glow pass needs the actors\' mask');
    if (mode) G.blend('add');
    // the ground pass never reads the mask, but its sampler needs a texture bound
    G.draw(P.crack, { u_seed: seed, u_age: age, u_mode: mode, u_amt: amt, u_mask: clip.occ || T.bg, u_floor: clip.floor, u_cam: clip.cam }, G.xf(x - R, y - R / 2, 2 * R, R)); if (mode) G.blend(); };
  L.ring = (x, y, rx, ry, col, amt, w = 0.1) => G.draw(P.ring, { u_col: col, u_amt: amt, u_w: w, u_fxpx: L.FXPX, u_fxq: [x - rx, y - ry, 2 * rx, 2 * ry] }, G.xf(x - rx, y - ry, 2 * rx, 2 * ry));

  // ---------------- QA hooks (scripts/qa.mjs reads them after each render; reset by beginBG) ----------------
  // uiBox: a HUD container (panel, slot, backdrop) — every text must sit inside one, `pad` px from its edge.
  // uiText: a drawn text's box (L.label records itself).
  // uiCover: an opaque layer (a tooltip, a modal) drawn over earlier HUD: texts under it are hidden, boxes under it hold nothing drawn after.
  // anchor: where the SIM emits something (anything shot, thrown or shone) vs where the scene DRAWS what emits it (the held
  //   item's tip, a hand, a barrel), in view px. qa.mjs fails when they are more than tol apart (an effect leaving from the feet).
  L.UI = []; L.ANCH = [];
  L.uiBox = (id, x, y, w, h, pad = 6) => L.UI.push({ k: 'box', id, x, y: y + G.oy, w, h, pad });
  L.uiText = (id, s, x, y, w, h) => L.UI.push({ k: 'text', id, s, x, y: y + G.oy, w, h });
  L.uiCover = (id, x, y, w, h) => L.UI.push({ k: 'cover', id, x, y: y + G.oy, w, h });
  L.anchor = (name, sim, drawn, tol = 8) => L.ANCH.push({ name, sim, drawn, tol, d: Math.hypot(sim[0] - drawn[0], sim[1] - drawn[1]) });
  L.qaReset = () => { L.UI = window.__UI = []; L.ANCH = window.__ANCHORS = []; };

  // ---------------- HUD labels: pixel font, one texture per slot ----------------
  // label(slot, str, x, y, { size, col, out, al, a }) draws at 1:1 with a one-grid-pixel ink outline and a hard drop shadow;
  // the texture is re-rendered only when the string or style changes. Returns the text width.
  // labelW(...) measures without drawing (size panels to their content — never hard-code a panel width for variable text).
  // a requested size is a width target, not a pixel size: UI.kit.face picks the face and its grid step (ui_kit.js), so the Node checks
  // measure a label with the same face the page draws it in
  const fit = (size, bold) => DATA.UI.kit.face(size, bold);
  const AROUND = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  const LBL = {};
  // bold (window titles, TASKS 1752): the font has no Cyrillic bold, so every glyph is stamped twice one grid pixel apart and
  // the letters stand one grid pixel further apart, as Galmuri11 Bold draws its Latin. Only the wider face: at em 10 the arms
  // of М merge into its stems
  const setFont = (g, f, bold) => { g.font = f.font; g.letterSpacing = bold ? f.unit + 'px' : '0px'; };
  const lblTex = (slot, str, { size = 30, col = '#f6e7c8', out = '#2d1315', bold = false } = {}) => {
    const f = fit(size, bold), { font, px, unit } = f; let r = LBL[slot]; const key = [str, font, col, out, bold].join('|'); if (r && r.key === key) return r;
    // (TASKS 2033: a CPU canvas; a GPU one made every upload a round trip through the GPU process, a new screen's labels 0.3–0.6 s on the Deck)
    const cv = G.canvas(), g = cv.getContext('2d', { willReadFrequently: true }), pad = Math.ceil(px * 0.3) + unit;
    setFont(g, f, bold); const tw = g.measureText(str).width, w = Math.ceil(tw) + 2 * pad, h = Math.ceil(px * 1.3) + 2 * pad, base = Math.round(h / 2 + px * 0.34);
    cv.width = Math.max(1, w); cv.height = h; setFont(g, f, bold); g.textRendering = 'geometricPrecision';   // the only mode that keeps glyph edges on whole pixels
    const stamp = (dx, dy, c) => { g.fillStyle = c; for (let b = 0; b <= (bold ? 1 : 0); b++) g.fillText(str, pad + (dx + b) * unit, base + dy * unit); };
    // ink on parchment has no outline: a dark shadow two grid pixels under dark glyphs read as a second, blurred line
    if (out) { stamp(0, 2, 'rgba(15,5,8,0.6)'); for (const [dx, dy] of AROUND) stamp(dx, dy, out); }
    stamp(0, 0, col);
    if (!r) r = LBL[slot] = { rec: G.canvasTex('lbl_' + slot, cv) };
    else { G.canvasUpdate(r.rec, cv); r.rec.w = w; r.rec.h = h; }
    Object.assign(r, { key, pad, tw, px }); return r; };
  // measuring never touches the slot's texture: label() and labelW() on one slot with different styles would re-render and
  // re-upload it twice a frame
  let MEASURE = null;
  // the face's pixel size a size takes, plain or bold: a bold run sits in a plain line only where the two are one size (TASKS 1995)
  L.facePx = (size, bold = false) => fit(size, bold).px;
  L.labelW = (slot, str, { size = 30, bold = false } = {}) => {
    const g = MEASURE || (MEASURE = G.canvas().getContext('2d')); setFont(g, fit(size, bold), bold); return g.measureText(String(str)).width; };
  // a label that must stay inside a box steps down the font's grid sizes; scaling a size by a width ratio can land on a step that is still too wide
  L.sizeToFit = (str, maxW, size, bold = false) => { let s = size; while (s > 20 && L.labelW(0, str, { size: s, bold }) > maxW) s -= 1; return s; };
  // fit: the width the label must keep to. It steps down the sizes first, and past the smallest a name still too long for its box
  // loses its tail to «…» (review of PR 57): with no step under 20 px a long Russian name ran out of its panel
  L.fitText = (str, maxW, size, bold = false) => { const s = L.sizeToFit(str, maxW, size, bold), w = (q) => L.labelW(0, q, { size: s, bold });
    if (w(str) <= maxW) return { s: str, size: s };
    let lo = 0, hi = str.length; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (w(str.slice(0, m).trimEnd() + '…') <= maxW) lo = m; else hi = m - 1; }
    return { s: str.slice(0, lo).trimEnd() + '…', size: s }; };
  L.label = (slot, str, x, y, o = {}) => { if (o.fit) { const f = L.fitText(str, o.fit, o.size || 30, o.bold); str = f.s; o = Object.assign({}, o, { size: f.size }); }
    const r = lblTex(slot, str, o), a = o.a === undefined ? 1 : o.a, x0 = Math.round(x - r.tw * (o.al || 0));
    L.sprite('lbl_' + slot, x0 - r.pad, Math.round(y - r.rec.h / 2), { w: r.rec.w, h: r.rec.h, u: { alpha: a } });
    if (a > 0.05) L.uiText(slot, str, x0, y - r.px * 0.62, r.tw, r.px * 1.24); return r.tw; };

  // ---------------- frame pipeline ----------------
  L.beginBG = (clear = [0.08, 0.1, 0.06, 1]) => { LAST.draw = null; LAST.list = null; L.qaReset(); G.bind(T.bg, clear); G.blend(); };     // first call of every frame
  L.beginComp = () => { G.bind(T.comp); G.blend('none'); G.full(P.copy, { u_src: T.bg }); G.blend(); };
  // bloom (two radii) + final grade (warm highs, cool lows, hue-keeping roll-off, vignette, dither) → screen, then HUD-ready.
  // warm scales the warm-high/cool-low tint, roll the highlight roll-off (0 = none), dither 0/1. Pixel/flat/neon styles that
  // need exact palette colours: { bloom: [0, 0], warm: 0, roll: 0, dither: 0 }. edge [r, g, b, amt] tints the screen's rim
  // (pain), desat greys the frame, dark fades it to black, bright is the player's gamma (TASKS 1303)
  L.finish = (t, { bloom = [0.22, 0.20], vignette = 0.92, warm = 1, roll = 1, dither = 1, edge = [0, 0, 0, 0], desat = 0, dark = 0, bright = 1 } = {}) => {
    G.blend('none');
    if (bloom[0] || bloom[1]) {   // (TASKS 2007: six passes ran for a bloom weighed at zero, on the menu and the low graphics)
      G.bind(T.b1); G.full(P.bright, { u_src: T.comp });
      G.bind(T.b2); G.full(P.blur, { u_src: T.b1, u_dir: [1.5, 0] }); G.bind(T.b1); G.full(P.blur, { u_src: T.b2, u_dir: [0, 1.5] });
      G.bind(T.c1); G.full(P.copy, { u_src: T.b1 });
      G.bind(T.c2); G.full(P.blur, { u_src: T.c1, u_dir: [2, 0] }); G.bind(T.c1); G.full(P.blur, { u_src: T.c2, u_dir: [0, 2] }); }
    G.bind(null); G.full(P.final, { u_src: T.comp, u_bloom: T.b1, u_bloom2: T.c1, u_t: t, u_bloomA: bloom, u_vig: vignette, u_warm: warm, u_roll: roll, u_dither: dither, u_edge: edge, u_desat: desat, u_dark: dark, u_bright: bright });
    G.blend(); };
})();
