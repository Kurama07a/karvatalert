/* ---------------- the body settles on the mattress (skeleton + gravity + joint limits) ---------------- */
const HIPX = -.06;   // world x of the hip joint
// contact nodes along the body (body-local x), with depth from the bone line to the back surface
const NODES = [
  { x: -.80, c: [0], d: .088, dent: .014, k: 'occiput', r: [.07, .07] },
  { x: -.66 }, { x: -.56 },
  { x: -.44, c: [-.09, .09], d: .098, dent: .018, k: 'scapula', r: [.09, .08] },
  { x: -.30, c: [-.06, .06], d: .093, dent: .012, k: 'back', r: [.08, .07] },
  { x: -.20 },
  { x: -.08, c: [0], d: .098, dent: .024, k: 'sacrum', r: [.08, .08] },
  { x: 0, c: [-.08, .08], d: .098, dent: .024, k: 'buttock', r: [.09, .09] },
  { x: .10, c: [-.08, .08], d: .092, dent: .02, k: 'buttock', r: [.08, .08] },
  { x: .30, leg: 1, d: .066, dent: .016, k: 'thigh', r: [.1, .06] },
  { x: .42, leg: 1 },
  { x: .62, leg: 1, d: .066, dent: .014, k: 'calf', r: [.09, .05] },
  { x: .86, leg: 1, d: .055, dent: .01, k: 'heel', r: [.045, .04] }
];
const LEGZ = .1;
const TOP0 = PLAT + FOAM + CH + COVER;
// the mattress surface under the cover (no body dents), sampled on the cover's grid
const CVX = 160, CVZ = 78, CVW = 2.08, CVD = 1.0, CVN = (CVX + 1) * (CVZ + 1);
const HB = new Float32Array(CVN).fill(TOP0);
const cellTop = i => PLAT + FOAM + cellH(S.g[gOf[i]].f) + COVER;
function surfAt(x, z) {
  const fx = clamp((x + CVW / 2) / CVW * CVX, 0, CVX - 1e-4), fz = clamp((z + CVD / 2) / CVD * CVZ, 0, CVZ - 1e-4);
  const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, W = CVX + 1;
  return lerp(lerp(HB[iz * W + ix], HB[iz * W + ix + 1], tx), lerp(HB[(iz + 1) * W + ix], HB[(iz + 1) * W + ix + 1], tx), tz);
}
const surfMid = x => (surfAt(x, -.23) + surfAt(x, .23)) / 2;
const SOL = { yL: null, yR: null, gap: {}, dents: [] };
function solveChain(side) {
  const z0 = side * LEGZ, n = NODES.length;
  const soft = S.sink && SITES[ZSAC].core.some(c => S.g[gOf[c]].rel < .95), tb = clamp(Math.abs(S.bedTilt) / 4, 0, 1);
  const req = NODES.map(nd => {
    if (nd.d === undefined) return -Infinity;
    const zs = nd.leg ? [z0] : nd.c;
    // on a tilted mattress the body rolls with the slope: solve along the centre line, then rotate
    return lerp(Math.max(...zs.map(z => surfAt(HIPX + nd.x, z))), surfMid(HIPX + nd.x), tb) - nd.dent * Math.max(...zs.map(z => dentScale(nd, z))) + nd.d;
  });
  const kap = NODES.map(nd => (soft && nd.x > -.22 && nd.x < .2) ? .02 : nd.x === .42 ? .004 : .0022);
  let y = side < 0 ? SOL.yL : SOL.yR;
  if (!y) y = req.map(r => isFinite(r) ? r + .02 : PLAT + .3);
  for (let it = 0; it < 70; it++) {
    for (let j = 0; j < n; j++) {
      let cand;
      if (j === 0) cand = y[1] + (y[1] - y[2]) * (NODES[0].x - NODES[1].x) / (NODES[1].x - NODES[2].x) - kap[0];
      else if (j === n - 1) cand = y[n - 2] + (y[n - 2] - y[n - 3]) * (NODES[n - 1].x - NODES[n - 2].x) / (NODES[n - 2].x - NODES[n - 3].x) - kap[j];
      else { const t = (NODES[j].x - NODES[j - 1].x) / (NODES[j + 1].x - NODES[j - 1].x); cand = lerp(y[j - 1], y[j + 1], t) - kap[j]; }
      y[j] = Math.max(isFinite(req[j]) ? req[j] : -Infinity, cand);
    }
  }
  if (side < 0) SOL.yL = y; else SOL.yR = y;
  return { y, req };
}
function solveBody() {
  const L = solveChain(-1), R = solveChain(1);
  SOL.spine = L.y.map((v, i) => (v + R.y[i]) / 2);
  SOL.dents = [];
  NODES.forEach((nd, j) => {
    if (nd.d === undefined) return;
    const chains = nd.leg ? [[L, -LEGZ], [R, LEGZ]] : [[{ y: SOL.spine, req: L.req }, null]];
    chains.forEach(([ch, zz]) => {
      const zs = zz === null ? nd.c : [zz];
      zs.forEach(z => {
        const surf = surfAt(HIPX + nd.x, z), back = ch.y[j] - nd.d, clear = back - surf;
        SOL.dents.push({ x: HIPX + nd.x, z, dep: clamp(-clear, 0, nd.dent * 1.2 * dentScale(nd, z)), rx: nd.r[0], rz: nd.r[1], clear, k: nd.k });
        if (nd.k === 'sacrum') SOL.gap.sacrum = clear;
        if (nd.k === 'heel') SOL.gap[zz < 0 ? 'heelL' : 'heelR'] = clear;
      });
    });
  });
  const tb = clamp(Math.abs(S.bedTilt) / 4, 0, 1), sgn = Math.sign(S.tilt);
  if (tb > 0) SOL.dents.forEach(d => { d.dep *= lerp(1, d.z * sgn < 0 ? 1.4 : d.z * sgn > 0 ? .4 : 1, tb); });
  // arms rest beside the body: the elbow settles into whatever is under it
  SOL.arm = [-1, 1].map(s => {
    const ex = SITES[SI[s < 0 ? 'elL' : 'elR']].x, ez = s * .225, es = clamp((S.site[SI[s < 0 ? 'elL' : 'elR']] || 18) / 18, .4, 2);
    const reqE = lerp(surfAt(ex, ez), surfMid(ex), tb) - .006 * es + .04, reqH = lerp(surfAt(HIPX + .1, s * .235), surfMid(HIPX + .1), tb) - .004 + .02;
    SOL.dents.push({ x: ex, z: ez, dep: .006 * es, rx: .05, rz: .04, k: 'elbow' }, { x: HIPX + .1, z: s * .235, dep: .004, rx: .06, rz: .04, k: 'hand' });
    return { e: reqE, h: reqH };
  });
}
const interpY = (arr, x) => {
  const n = NODES.length;
  if (x <= NODES[0].x) return arr[0] + (arr[1] - arr[0]) * (x - NODES[0].x) / (NODES[1].x - NODES[0].x);
  for (let j = 0; j < n - 1; j++) if (x <= NODES[j + 1].x) return lerp(arr[j], arr[j + 1], (x - NODES[j].x) / (NODES[j + 1].x - NODES[j].x));
  return arr[n - 1];
};

/* ---------------- 3D ---------------- */
let R, scene, cam, ctl, gl3 = false;
const V = { hover: [] };
const VIEWS = {
  overview: { p: [2.3, 1.85, 2.45], t: [0, .7, 0] },
  side:     { p: [-.12, .95, 2.35], t: [-.12, .76, 0] },
  air:      { p: [1.35, .36, 1.95], t: [-.25, .3, 0] },
  heels:    { p: [1.25, 1.05, 1.75], t: [.62, .72, 0] },
  foot:     { p: [2.25, 1.95, .2], t: [-.05, .66, 0] },
  top:      { p: [.001, 4.3, .55], t: [0, .7, 0] },
  elbow:    { p: [.2, 1.85, -1.3], t: [-.28, .62, -.16] }
};
let camTween = null, curView = 'overview', xray = false, explodeT = 0, explode = 0;
function setView(v) {
  curView = v;
  document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  if (!gl3) return;
  const to = VIEWS[v], t1 = new THREE.Vector3(...to.t);
  const k = cam.aspect < 1.25 ? Math.pow(1.25 / cam.aspect, .75) : 1;
  const p1 = new THREE.Vector3(...to.p).sub(t1).multiplyScalar(k).add(t1);
  camTween = { t: 0, d: reduceMotion ? .001 : 1.2, p0: cam.position.clone(), t0: ctl.target.clone(), p1, t1 };
}
function setXray(on) { xray = on; $('xray').classList.toggle('on', on); $('xray').setAttribute('aria-pressed', on); }
function setExplode(on) { explodeT = on ? 1 : 0; $('explode').classList.toggle('on', on); $('explode').setAttribute('aria-pressed', on); }

function themeColors() {
  const p = document.createElement('i'); document.body.appendChild(p);
  const get = v => { p.style.color = 'var(' + v + ')'; return getComputedStyle(p).color; };
  const out = { bg: get('--bg') };
  p.remove(); const b = new THREE.Color(out.bg); out.dark = (b.r + b.g + b.b) / 3 < .4; return out;
}
function applyTheme() {
  if (!gl3) return;
  const t = themeColors(); V.dark = t.dark;
  V.floor.material.color.set(t.dark ? 0x1a222c : 0xe4e9ef);
  V.frameMat.color.set(t.dark ? 0x7a8592 : 0xc9d0d8);
  V.hemi.intensity = t.dark ? .5 : .62;
  V.cOk = new THREE.Color(0x3fae6a); V.cWarn = new THREE.Color(0xf0b429); V.cBad = new THREE.Color(0xe04848); V.cAir = new THREE.Color(0x1f78d1);
}
const MAT = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .6, metalness: 0 }, o || {}));
function mesh(geo, mat, parent, x = 0, y = 0, z = 0, tip) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  if (tip) { m.userData.tip = tip; V.hover.push(m); }
  parent.add(m); return m;
}
function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(...rep); t.anisotropy = 8; return t;
}
function mergeGeos(gs) {
  let nv = 0, ni = 0; gs.forEach(g => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), idx = new Uint32Array(ni); let ov = 0, oi = 0;
  gs.forEach(g => {
    pos.set(g.attributes.position.array, ov * 3); nor.set(g.attributes.normal.array, ov * 3);
    const n = g.attributes.position.count;
    if (g.index) { const a = g.index.array; for (let k = 0; k < a.length; k++) idx[oi + k] = a[k] + ov; oi += a.length; } else { for (let k = 0; k < n; k++) idx[oi + k] = k + ov; oi += n; }
    ov += n;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
const hexPath = (x, cx, cz, r, toPx) => { for (let k = 0; k <= 6; k++) { const a = k * Math.PI / 3, [px, py] = toPx(cx + r * Math.cos(a), cz + r * Math.sin(a)); if (k) x.lineTo(px, py); else x.moveTo(px, py); } };

/* a smooth, faceless human figure with a real skeleton (skinned mesh) */
function buildBody(o) {
  const B = {}, list = [];
  const bone = (name, parent, x, y, z) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); if (parent) parent.add(b); B[name] = b; b.userData.i = list.length; list.push(b); return b; };
  bone('pelvis', null, 0, 0, 0); bone('spine1', B.pelvis, -.12, 0, 0); bone('spine2', B.spine1, -.14, 0, 0);
  bone('chest', B.spine2, -.14, 0, 0); bone('neck', B.chest, -.16, .005, 0); bone('head', B.neck, -.09, 0, 0);
  [['L', -1], ['R', 1]].forEach(([s, sg]) => {
    bone('arm' + s, B.chest, -.11, -.01, sg * .2); bone('fore' + s, B['arm' + s], .28, 0, sg * .025); bone('hand' + s, B['fore' + s], .25, 0, sg * .005);
    bone('thigh' + s, B.pelvis, 0, -.01, sg * .09); bone('shin' + s, B['thigh' + s], .42, 0, sg * .01); bone('foot' + s, B['shin' + s], .41, 0, 0);
  });
  const id = n => B[n].userData.i;
  const P = [], NN = [], C = [], SIx = [], SW = [], I = [];
  const skin = new THREE.Color(o.skin), cloth = new THREE.Color(o.cloth), shoe = new THREE.Color(o.shoe || o.skin), capC = new THREE.Color(o.capColor || o.cloth);
  function add(g, colFn, skinFn) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const base = P.length / 3, pos = g.attributes.position, nor = g.attributes.normal;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
      P.push(x, y, z); NN.push(nor.getX(k), nor.getY(k), nor.getZ(k));
      const c = colFn(x, y, z); C.push(c.r, c.g, c.b);
      const [a, b, w] = skinFn(x, y, z); SIx.push(a, b, 0, 0); SW.push(1 - w, w, 0, 0);
    }
    const idx = g.index ? g.index.array : Array.from({ length: pos.count }, (_, k) => k);
    for (let k = 0; k < idx.length; k++) I.push(base + idx[k]);
  }
  function loft(st, seg, e) {
    const pos = [], idx = [], Rn = st.length;
    st.forEach(s => { for (let k = 0; k <= seg; k++) { const th = k / seg * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th); pos.push(s.x, s.y + (sn >= 0 ? s.up : s.dn) * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / e), s.z + s.w * Math.sign(c) * Math.pow(Math.abs(c), 2 / e)); } });
    for (let r = 0; r < Rn - 1; r++) for (let k = 0; k < seg; k++) { const a = r * (seg + 1) + k, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    [[0, 1], [Rn - 1, -1]].forEach(([r, dir]) => { const s = st[r], ci = pos.length / 3; pos.push(s.x, s.y, s.z); for (let k = 0; k < seg; k++) { const a = r * (seg + 1) + k; if (dir > 0) idx.push(ci, a, a + 1); else idx.push(ci, a + 1, a); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const ell = (cx, cy, cz, rx, ry, rz, seg = 24) => { const g = new THREE.SphereGeometry(1, seg, Math.round(seg * .7)); g.applyMatrix4(new THREE.Matrix4().makeScale(rx, ry, rz)); g.translate(cx, cy, cz); g.computeVertexNormals(); return g; };
  const J = [0, -.12, -.26, -.40, -.56, -.65], JB = ['pelvis', 'spine1', 'spine2', 'chest', 'neck', 'head'];
  const torsoSkin = x => { if (x >= 0) return [id('pelvis'), id('pelvis'), 0]; for (let j = 1; j < J.length; j++) if (x > J[j] - .035 || j === J.length - 1) return [id(JB[j - 1]), id(JB[j]), smooth(J[j] + .035, J[j] - .035, x)]; };
  const S5 = (x, y, z, w, up, dn) => ({ x, y, z, w, up, dn });
  add(loft([
    S5(-.665, .0, 0, .048, .048, .046), S5(-.6, .0, 0, .055, .052, .05), S5(-.555, -.002, 0, .078, .062, .062), S5(-.53, -.004, 0, .15, .072, .078),
    S5(-.5, -.004, 0, .188, .082, .095), S5(-.44, -.002, 0, .186, .096, .1), S5(-.36, 0, 0, .175, .096, .1), S5(-.28, 0, 0, .16, .086, .095),
    S5(-.2, 0, 0, .146, .076, .086), S5(-.12, 0, 0, .152, .076, .09), S5(-.04, 0, 0, .172, .08, .1), S5(.04, 0, 0, .18, .075, .1),
    S5(.1, 0, 0, .168, .06, .094), S5(.15, -.004, 0, .13, .04, .07), S5(.18, -.008, 0, .06, .018, .03)
  ], 40, 2.4), (x) => o.gown(x, 'torso') ? cloth : skin, (x) => torsoSkin(x));
  add(ell(-.765, .012, 0, .106, .098, .084, 30), () => skin, () => [id('head'), id('head'), 0]);
  add(ell(-.775, .1, 0, .016, .02, .013, 10), () => skin, () => [id('head'), id('head'), 0]);
  [-1, 1].forEach(sg => add(ell(-.755, .005, sg * .083, .026, .03, .012, 12), () => skin, () => [id('head'), id('head'), 0]));
  if (o.cap) add(ell(-.8, -.005, 0, .095, .1, .09, 26), () => capC, () => [id('head'), id('head'), 0]);
  [['L', -1], ['R', 1]].forEach(([s, sg]) => {
    const A = id('arm' + s), F = id('fore' + s), H = id('hand' + s), T = id('thigh' + s), Sh = id('shin' + s), Ft = id('foot' + s), CHs = id('chest'), PV = id('pelvis');
    add(loft([S5(-.55, -.01, sg * .198, .056, .056, .056), S5(-.48, -.01, sg * .202, .052, .052, .052), S5(-.425, -.01, sg * .206, .049, .049, .049), S5(-.415, -.01, sg * .207, .048, .048, .048), S5(-.36, -.01, sg * .21, .045, .045, .045), S5(-.24, -.01, sg * .222, .038, .038, .038), S5(-.2, -.01, sg * .224, .036, .036, .036)], 22, 2),
      x => o.gown(x, 'arm') ? cloth : skin, x => x < -.4 ? [CHs, A, smooth(-.56, -.48, x)] : [A, F, smooth(-.26, -.19, x)]);
    add(loft([S5(-.24, -.01, sg * .222, .037, .037, .037), S5(-.12, -.012, sg * .226, .033, .032, .033), S5(-.02, -.014, sg * .23, .026, .024, .026), S5(.03, -.015, sg * .231, .024, .022, .024)], 20, 2),
      () => skin, x => x < -.18 ? [A, F, smooth(-.26, -.19, x)] : [F, H, smooth(-.01, .04, x)]);
    add(ell(.1, -.02, sg * .235, .085, o.stand ? .028 : .02, .04, 16), () => skin, () => [H, H, 0]);
    add(loft([S5(-.03, -.01, sg * .088, .088, .085, .09), S5(.06, -.01, sg * .09, .088, .08, .088), S5(.18, -.01, sg * .094, .079, .072, .078), S5(.195, -.01, sg * .0945, .0775, .0705, .0765), S5(.205, -.01, sg * .095, .0765, .0695, .0755), S5(.3, -.01, sg * .097, .067, .062, .066), S5(.4, -.01, sg * .1, .053, .05, .053), S5(.46, -.01, sg * .1, .048, .046, .048)], 28, 2.1),
      x => o.gown(x, 'thigh') ? cloth : skin, x => x < .12 ? [PV, T, smooth(-.04, .08, x)] : [T, Sh, smooth(.37, .46, x)]);
    add(loft([S5(.4, -.01, sg * .1, .05, .048, .05), S5(.48, -.01, sg * .1, .052, .05, .056), S5(.58, -.01, sg * .1, .05, .045, .058), S5(.7, -.01, sg * .1, .04, .036, .042), S5(.8, -.01, sg * .1, .03, .03, .03), S5(.845, -.01, sg * .1, .027, .027, .027)], 24, 2),
      x => o.gown(x, 'shin') ? cloth : skin, x => x < .5 ? [T, Sh, smooth(.37, .46, x)] : [Sh, Ft, smooth(.79, .84, x)]);
    add(ell(.848, .05, sg * .102, .033, .095, .04, 18), () => o.shoe ? shoe : skin, () => [Ft, Ft, 0]);
    add(ell(.838, -.018, sg * .1, .034, .036, .032, 14), () => o.shoe ? shoe : skin, () => [Ft, Ft, 0]);
    add(ell(.852, .13, sg * .106, .026, .035, .044, 14), () => o.shoe ? shoe : skin, () => [Ft, Ft, 0]);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SIx, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
  g.setIndex(I);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, skinning: true, roughness: .72, metalness: 0, transparent: true });
  const m = new THREE.SkinnedMesh(g, mat); m.add(B.pelvis); m.bind(new THREE.Skeleton(list));
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  return { mesh: m, B, mat };
}

// valve bank layout: one valve per cell group, ordered head to foot so each tube runs roughly straight up
const VORDER = GRP.map((_, gi) => gi).sort((a, b) => (GRP[a].x - GRP[b].x) || (GRP[a].z - GRP[b].z));
const VPOS = []; { const nc = Math.ceil(NG / 2); VORDER.forEach((gi, k) => { VPOS[gi] = { x: -.85 + Math.floor(k / 2) * 1.7 / (nc - 1), z: k % 2 ? .245 : .175 }; }); }

function init3D() {
  if (!window.THREE || !THREE.OrbitControls) { $('load').textContent = 'The 3D view needs an internet connection to load. The phone app still works.'; return; }
  try { R = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, alpha: true }); } catch (e) { $('load').textContent = 'This browser could not start 3D graphics.'; return; }
  gl3 = true; $('load').remove();
  R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene();
  cam = new THREE.PerspectiveCamera(34, 1, .05, 60); cam.position.set(...VIEWS.overview.p);
  ctl = new THREE.OrbitControls(cam, R.domElement);
  ctl.target.set(...VIEWS.overview.t); ctl.enableDamping = true; ctl.dampingFactor = .08;
  ctl.minDistance = .45; ctl.maxDistance = 9; ctl.maxPolarAngle = Math.PI * .49;
  ctl.addEventListener('start', () => { camTween = null; });

  V.hemi = new THREE.HemisphereLight(0xffffff, 0x8d98a4, .62); scene.add(V.hemi);
  const sun = new THREE.DirectionalLight(0xffffff, .78); sun.position.set(2.2, 4.4, 2.6); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: .5, far: 10 }); sun.shadow.bias = -.0003; sun.shadow.radius = 3;
  scene.add(sun); V.sun = sun;
  const fill = new THREE.DirectionalLight(0xdbe8ff, .35); fill.position.set(-3, 2, -2); scene.add(fill); V.fillL = fill;
  V.floor = mesh(new THREE.PlaneGeometry(16, 16), MAT(0xe4e9ef, { roughness: .95 }), scene); V.floor.rotation.x = -Math.PI / 2; V.floor.castShadow = false;

  // bed frame
  const frame = new THREE.Group(); scene.add(frame);
  V.frameMat = MAT(0xc9d0d8, { metalness: .35, roughness: .45 });
  V.platMat = MAT(0xd9dee4, { roughness: .8 });
  mesh(new THREE.BoxGeometry(2.08, .04, 1.0), V.platMat, frame, 0, PLAT - .02, 0, 'Bed base');
  [-.5, .5].forEach(z => mesh(new THREE.BoxGeometry(2.12, .06, .04), V.frameMat, frame, 0, PLAT - .07, z));
  [[-.96, -.45], [-.96, .45], [.96, -.45], [.96, .45]].forEach(([x, z]) => {
    mesh(new THREE.CylinderGeometry(.022, .022, PLAT - .12, 12), V.frameMat, frame, x, (PLAT - .12) / 2 + .06, z);
    const w = mesh(new THREE.CylinderGeometry(.045, .045, .03, 18), MAT(0x3b4148), frame, x, .045, z); w.rotation.x = Math.PI / 2;
  });
  mesh(new THREE.BoxGeometry(.05, .7, 1.04), V.frameMat, frame, -1.07, PLAT + .3, 0, 'Head board');
  mesh(new THREE.BoxGeometry(.05, .46, 1.04), V.frameMat, frame, 1.07, PLAT + .18, 0, 'Foot board');
  [-.7, 0, .7].forEach(x => mesh(new THREE.CylinderGeometry(.012, .012, .38, 8), V.frameMat, frame, x, PLAT + .2, -.53));
  const rail = mesh(new THREE.CylinderGeometry(.014, .014, 1.5, 8), V.frameMat, frame, 0, PLAT + .38, -.53); rail.rotation.z = Math.PI / 2;
  mesh(new THREE.BoxGeometry(1.7, .02, .72), V.frameMat, frame, -.05, .13, 0);

  // mattress: foam base + foam side walls + a honeycomb of small air cells, inside a quilted cover
  const mat = new THREE.Group(); scene.add(mat); V.matG = mat;
  const foamM = MAT(0xe9e4d8, { roughness: .95 });
  V.foam = mesh(new THREE.BoxGeometry(1.99, FOAM, .92), foamM, mat, 0, PLAT + FOAM / 2, 0, 'Foam base inside the mattress');
  V.walls = new THREE.Group(); mat.add(V.walls);
  [-1, 1].forEach(s => { mesh(new THREE.BoxGeometry(1.99, CH, .02), foamM, V.walls, 0, PLAT + FOAM + CH / 2, s * .45, 'Foam side wall'); mesh(new THREE.BoxGeometry(.025, CH, .88), foamM, V.walls, s * .983, PLAT + FOAM + CH / 2, 0, 'Foam end wall'); });
  const hs = new THREE.Shape(), rr = HR - .013;
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; if (k) hs.lineTo(rr * Math.cos(a), rr * Math.sin(a)); else hs.moveTo(rr * Math.cos(a), rr * Math.sin(a)); }
  hs.closePath();
  const eg = new THREE.ExtrudeGeometry(hs, { depth: .86, bevelEnabled: true, bevelThickness: .07, bevelSize: .009, bevelSegments: 3, curveSegments: 1, steps: 1 });
  eg.rotateX(-Math.PI / 2); eg.translate(0, .07, 0);
  V.cellMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .36, metalness: 0, transparent: true, opacity: .97 });
  V.cellsIM = new THREE.InstancedMesh(eg, V.cellMat, N); V.cellsIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const c0 = new THREE.Color(0xcfe0f0); for (let i = 0; i < N; i++) V.cellsIM.setColorAt(i, c0);
  V.cellsIM.castShadow = V.cellsIM.receiveShadow = true;
  V.cellsIM.userData.tip = hit => cellTip(hit.instanceId); V.hover.push(V.cellsIM); mat.add(V.cellsIM);
  V.M4 = new THREE.Matrix4(); V.cc = new THREE.Color();
  V.sht = [[-.08, .16], [.77, .25]].map(([x, z]) => mesh(new THREE.BoxGeometry(.05, .006, .04), MAT(0x2b6cb0, { roughness: .4 }), mat, x, 0, z, 'Temperature + humidity sensor (SHT31)'));
  V.shtC = [cellAt(-.08, .16), cellAt(.77, .25)];
  // pressure-map sheet: a thin sensing layer over the cells (seen in Exploded)
  const toSheet = (W, H) => (x, z) => [(x + .98) / 1.96 * W, (z + .45) / .9 * H];
  const sheetTex = canvasTex(1024, 470, (x, w, h) => {
    x.fillStyle = 'rgba(52,62,74,.92)'; x.fillRect(0, 0, w, h);
    const P = toSheet(w, h);
    x.strokeStyle = 'rgba(210,180,120,.55)'; x.lineWidth = 1;
    for (let k = 0; k <= 48; k++) { const [px] = P(-.98 + k * 1.96 / 48, 0); x.beginPath(); x.moveTo(px, 0); x.lineTo(px, h); x.stroke(); }
    for (let k = 0; k <= 22; k++) { const [, py] = P(0, -.45 + k * .9 / 22); x.beginPath(); x.moveTo(0, py); x.lineTo(w, py); x.stroke(); }
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2;
    CELLS.forEach(c => { x.beginPath(); hexPath(x, c.x, c.z, HR - .006, P); x.stroke(); });
  });
  sheetTex.wrapS = sheetTex.wrapT = THREE.ClampToEdgeWrapping;
  V.sheet = mesh(new THREE.PlaneGeometry(1.96, .9), new THREE.MeshStandardMaterial({ map: sheetTex, transparent: true, opacity: 0, roughness: .5, side: THREE.DoubleSide, depthWrite: false }), mat, 0, 0, 0, 'Pressure-map sheet: a thin sensing layer (Velostat-type) that reads the pressure over every one of the ' + N + ' cells');
  V.sheet.rotation.x = -Math.PI / 2; V.sheet.castShadow = false;
  // quilted cover, stitched in the same honeycomb as the cells under it
  const quilt = canvasTex(2048, 1024, (x, w, h) => {
    x.fillStyle = '#f7f8fa'; x.fillRect(0, 0, w, h);
    const P = (px, pz) => [(px + CVW / 2) / CVW * w, (pz + CVD / 2) / CVD * h];
    x.save(); const [cx0, cz0] = P(-.97, -.438), [cx1, cz1] = P(.97, .438); x.beginPath(); x.rect(cx0, cz0, cx1 - cx0, cz1 - cz0); x.clip();
    x.strokeStyle = 'rgba(105,120,138,.42)'; x.lineWidth = 2.4; x.setLineDash([7, 5]);
    CELLS.forEach(c => { x.beginPath(); hexPath(x, c.x, c.z, HR - .003, P); x.stroke(); }); x.restore();
    x.setLineDash([]); for (let i = 0; i < 2600; i++) { x.fillStyle = 'rgba(0,0,0,' + (Math.random() * .025) + ')'; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  });
  quilt.wrapS = quilt.wrapT = THREE.ClampToEdgeWrapping;
  const cg = new THREE.PlaneGeometry(CVW, CVD, CVX, CVZ); cg.rotateX(-Math.PI / 2);
  cg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(CVN * 3), 3));
  V.coverMat = MAT(0xffffff, { map: quilt, vertexColors: true, roughness: .88, side: THREE.DoubleSide, transparent: true, opacity: 1 });
  V.cover = new THREE.Mesh(cg, V.coverMat); V.cover.castShadow = true; V.cover.receiveShadow = true;
  V.cover.userData.tip = 'Quilted, wipe-clean mattress cover. The ' + N + ' air cells are inside it. It shades amber, then red, where pressure nears the limit';
  V.hover.push(V.cover); mat.add(V.cover);
  // for every cover point: the cells around it (to blend their tops), seams between cells, a slight dome over each cell
  const cp = cg.attributes.position;
  V.cx = new Float32Array(CVN); V.cz = new Float32Array(CVN);
  V.nbI = new Int16Array(CVN * 7).fill(-1); V.nbW = new Float32Array(CVN * 7);
  V.seam = new Float32Array(CVN); V.dome = new Float32Array(CVN); V.foamW = new Float32Array(CVN); V.edge = new Float32Array(CVN); V.pp = new Float32Array(CVN);
  for (let j = 0; j < CVN; j++) {
    const x = cp.getX(j), z = cp.getZ(j); V.cx[j] = x; V.cz[j] = z;
    const i0 = cellAt(clamp(x, -.95, .95), clamp(z, -.44, .44)), c = CELLS[i0];
    [i0, ...c.nb].forEach((i, q) => { V.nbI[j * 7 + q] = i; V.nbW[j * 7 + q] = Math.exp(-((Math.hypot(CELLS[i].x - x, CELLS[i].z - z) / .052) ** 2)) + 1e-6; });
    const hd = hexD(x - c.x, z - c.z), ed = HEX / 2 - hd;
    V.seam[j] = 1 - smooth(0, .013, ed); V.dome[j] = clamp(1 - (hd / (HEX / 2)) ** 2, 0, 1); V.foamW[j] = smooth(0, .02, -ed);
    V.edge[j] = smooth(0, 1, Math.max(Math.max(Math.abs(x) - .985, 0) / .055, Math.max(Math.abs(z) - .445, 0) / .055));
  }

  // patient
  const pat = buildBody({ skin: 0xe2b28f, cloth: 0x8fb2c8, gown: (x, part) => part === 'torso' ? x > -.56 : part === 'arm' ? x < -.42 : part === 'thigh' ? x < .2 : false });
  V.pat = pat; V.patOut = new THREE.Group(); V.patIn = new THREE.Group(); V.patOut.add(V.patIn); V.patIn.add(pat.mesh); scene.add(V.patOut);
  pat.mesh.position.x = HIPX; pat.mesh.userData.tip = 'Patient, 65 kg (simplified figure)'; V.hover.push(pat.mesh);
  const spotTex = canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  V.spots = Array.from({ length: 28 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: spotTex, transparent: true, depthWrite: false, color: 0xe04848 })); m.rotation.x = -Math.PI / 2; m.renderOrder = 3; scene.add(m); return m; });

  // nurse (same skeleton, standing)
  const nu = buildBody({ skin: 0xc99a78, cloth: 0x2f7f86, shoe: 0x3a4048, cap: true, capColor: 0x2f7f86, stand: true, gown: (x, part) => part === 'torso' ? x > -.56 : part === 'arm' ? x < -.36 : part === 'thigh' || part === 'shin' ? x < .8 : false });
  V.nurse = nu; V.nurseG = new THREE.Group(); V.nurseG.add(nu.mesh); scene.add(V.nurseG);
  V.nurseG.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)));
  V.nurseG.position.set(-.15, .93, -1.0); V.nurseG.visible = false;

  // air system under the bed: pump, manifold, a bank of valves (one per cell group), one sensor, controller, battery
  const air = new THREE.Group(); scene.add(air); V.air = air;
  const dark = MAT(0x4a5561, { roughness: .5, metalness: .2 });
  mesh(new THREE.BoxGeometry(.22, .16, .18), dark, air, -.56, .22, -.12, 'Pump: fills any cell group through its valve');
  V.fan = mesh(new THREE.CylinderGeometry(.055, .055, .01, 20), MAT(0x23292f), air, -.56, .22, -.024, 'Pump'); V.fan.rotation.x = Math.PI / 2;
  mesh(new THREE.BoxGeometry(.2, .03, .13), MAT(0x2e7d4f, { roughness: .5 }), air, -.86, .155, .12, 'Controller (ESP32): reads the pressure-map sheet, runs the rules, drives the valves');
  mesh(new THREE.BoxGeometry(.05, .012, .045), MAT(0x1b1f23), air, -.86, .176, .12, 'Controller (ESP32)');
  V.led = mesh(new THREE.SphereGeometry(.009, 10, 8), new THREE.MeshBasicMaterial({ color: 0x35d06a }), air, -.79, .178, .16);
  mesh(new THREE.BoxGeometry(.26, .11, .13), MAT(0x5b6570, { roughness: .5 }), air, -.84, .195, -.17, 'Backup battery: keeps sensing and alarms running in a power cut');
  V.batt = mesh(new THREE.BoxGeometry(.2, .012, .02), new THREE.MeshBasicMaterial({ color: 0x35d06a }), air, -.84, .252, -.104);
  const pipeM = MAT(0xc3cad2, { metalness: .4, roughness: .35 });
  const man = mesh(new THREE.CylinderGeometry(.018, .018, 1.86, 12), pipeM, air, 0, .3, .21, 'Air manifold: one line from the pump to every valve'); man.rotation.z = Math.PI / 2;
  const feed = mesh(new THREE.CylinderGeometry(.014, .014, .3, 10), pipeM, air, -.5, .3, .05); feed.rotation.x = Math.PI / 2;
  mesh(new THREE.BoxGeometry(.04, .03, .035), MAT(0x2b6cb0, { roughness: .4 }), air, -.3, .3, .26, 'Air-pressure sensor on the manifold: checks each group\'s air when its valve opens, and guards against over-pressure');
  const vb = new THREE.InstancedMesh(new THREE.CylinderGeometry(.011, .011, .05, 10), MAT(0x8d97a2, { metalness: .3, roughness: .4 }), NG);
  V.valveCaps = new THREE.InstancedMesh(new THREE.CylinderGeometry(.009, .009, .012, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }), NG);
  const m4 = new THREE.Matrix4(), cv = new THREE.Color(0x8d97a2);
  GRP.forEach((G, gi) => { const v = VPOS[gi]; m4.makeTranslation(v.x, .335, v.z); vb.setMatrixAt(gi, m4); m4.makeTranslation(v.x, .366, v.z); V.valveCaps.setMatrixAt(gi, m4); V.valveCaps.setColorAt(gi, cv); });
  vb.castShadow = true; vb.userData.tip = hit => valveTip(hit.instanceId); V.hover.push(vb); air.add(vb); air.add(V.valveCaps);
  const tubeM = MAT(0x9cc3ea, { transparent: true, opacity: .8, roughness: .3 });
  V.paths = [];
  const tubes = GRP.map((G, gi) => {
    const v = VPOS[gi], gx = clamp(G.x, -.93, .93);
    // each tube rises from its valve straight up through the bed base into the bottom of its cell group
    const gz = clamp(G.z, -.4, .4), pts = [[v.x, .37, v.z], [v.x, .42, v.z], [lerp(v.x, gx, .55), .47, lerp(v.z, gz, .55)], [gx, PLAT - .08, gz], [gx, PLAT + .005, gz]].map(p => new THREE.Vector3(...p));
    V.paths.push(new THREE.CatmullRomCurve3([new THREE.Vector3(-.5, .3, .07), new THREE.Vector3(-.5, .3, .21), new THREE.Vector3(v.x, .3, .21), ...pts, new THREE.Vector3(G.x, PLAT + FOAM + .006, G.z)], false, 'centripetal', .1));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 16, .0032, 5);
  });
  mesh(mergeGeos(tubes), tubeM, air, 0, 0, 0, NG + ' thin air tubes, one from each valve to its cell group');

  // bedside light + buzzer
  const bea = new THREE.Group(); bea.position.set(-1.07, PLAT + .68, .36); scene.add(bea);
  mesh(new THREE.CylinderGeometry(.03, .03, .04, 14), MAT(0x4a5561), bea, 0, -.03, 0);
  V.beaconMat = new THREE.MeshStandardMaterial({ color: 0x35d06a, emissive: 0x35d06a, emissiveIntensity: .9, roughness: .3 });
  mesh(new THREE.CylinderGeometry(.04, .045, .07, 20), V.beaconMat, bea, 0, .025, 0, 'Bedside light + buzzer: green ok, amber check, red act now');
  V.beaLight = new THREE.PointLight(0x35d06a, .4, 1.6); V.beaLight.position.set(0, .05, .05); bea.add(V.beaLight);
  V.rings = [0, 1].map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(.06, .004, 6, 40), new THREE.MeshBasicMaterial({ color: 0xe23b3b, transparent: true, opacity: 0 })); r.rotation.y = Math.PI / 2; r.position.y = .025; bea.add(r); return r; });

  const mkP = (n, col, size) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setDrawRange(0, 0);
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color: col, size, transparent: true, opacity: .9, depthWrite: false })); p.frustumCulled = false; scene.add(p); return p; };
  V.pFill = mkP(600, 0x1f78d1, .018); V.pOut = mkP(500, 0x8fa4b8, .024); V.fillP = []; V.outP = [];
  V.tc = new Float32Array(N); V.pct = new Float32Array(N);

  buildLabels(); applyTheme();
  const ro = new ResizeObserver(resize3D); ro.observe($('stage')); resize3D();
  setView('overview'); camTween.d = .001;
  new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  R.domElement.addEventListener('pointermove', onHover);
  R.domElement.addEventListener('pointerleave', () => { $('tip').style.display = 'none'; });
}
function resize3D() { if (!gl3) return; const st = $('stage'), w = st.clientWidth, h = st.clientHeight; R.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); }
const STATE_TXT = { soft: 'softened to ease the spot above it', firm: 'firmed a little to take weight', refill: 'refilling' };
function cellTip(i) {
  if (i === undefined) return '';
  const gi = gOf[i], G = GRP[gi], g = S.g[gi], v = S.out[i];
  return '<b>Air cell ' + (i + 1) + ' of ' + N + '</b><br>Pressure on the body here: ' + (isNaN(v) ? 'ignored (sheet fault)' : Math.round(v) + ' mmHg') +
    '<br>Valve ' + (gi + 1) + ' of ' + NG + ' drives ' + (G.n === 1 ? 'this cell alone' : 'this cell and ' + (G.n - 1) + ' more') + (STATE_TXT[g.state] ? '<br>Now: ' + STATE_TXT[g.state] : '') + '<br>Limit for this patient: ' + thr() + ' mmHg';
}
function valveTip(gi) { if (gi === undefined) return ''; const G = GRP[gi]; return '<b>Valve ' + (gi + 1) + ' of ' + NG + '</b><br>Drives ' + cellsTxt(G.n) + ' under the ' + SITES[siteAtCell(G.cells[0])].n.toLowerCase(); }

/* labels pinned to 3D points */
const LB = [];
function addLabel(cls, pos, show, text) { const el = document.createElement('div'); el.className = 'lb ' + cls; $('labels').appendChild(el); const L = { el, pos, show, text, cls }; LB.push(L); return L; }
const mcShow = () => !!(PL && /Wet pad|Skin warming/.test(SCEN[PL.i].t)) || has('wet') || has('warm');
const SITE_LB = { head: [0, 0], scL: [0, -.2], scR: [0, .2], elL: [0, -.12], elR: [0, .12], sac: [0, 0], buL: [.04, -.2], buR: [.04, .2], caL: [0, -.18], caR: [0, .18], heL: [.04, -.17], heR: [.04, .17] };
const MAIN_LB = ['head', 'sac', 'heL', 'heR'];
function buildLabels() {
  const xr = () => xray || explode > .5;
  Object.keys(SITE_LB).forEach(id => {
    const f = SI[id], s = SITES[f], [ox, oz] = SITE_LB[id];
    addLabel('', () => [s.x + ox, cellTop(s.core[0]) + .03 + explode * .15, s.z + oz], () => xr() && !mcShow() && (MAIN_LB.includes(id) || ['top', 'elbow'].includes(curView) && /^(el|sc)/.test(id) || S.site[f] >= thr() * .85 || !!jobOf(f)),
      () => '<b>' + esc(s.s) + '</b> ' + (isNaN(S.site[f]) ? '—' : Math.round(S.site[f])));
  });
  const parts = () => curView === 'air' && explode < .5;
  addLabel('', () => [-.56, .1, -.12], parts, () => 'Pump' + (S.pump ? ' · running' : ''));
  addLabel('', () => [.45, .4, .21], parts, () => 'Valve bank · ' + NG + ' valves, one per cell group');
  addLabel('', () => [-.3, .25, .3], parts, () => 'Air-pressure sensor');
  addLabel('', () => [-.88, .2, .2], parts, () => 'Controller');
  addLabel('', () => [-.84, .34, -.17], parts, () => 'Battery ' + Math.round(S.battery) + '%');
  addLabel('', () => [-1.07, PLAT + .8, .36], () => parts() || xray && explode < .5, () => 'Light + buzzer');
  addLabel('', () => [.35, TOP0 + .02 + explode * .28, -.42], () => explode > .5, () => 'Pressure-map sheet · reads all ' + N + ' cells');
  addLabel('', () => [.35, TOP0 + .02 + explode * .42, -.5], () => explode > .5, () => 'Quilted cover');
  addLabel('', () => [-.5, .3, .2], () => explode > .5, () => 'Pump, ' + NG + ' valves, controller, battery');
  addLabel('', () => [.55, PLAT + FOAM + CH + explode * .15, .5], () => explode > .5, () => N + ' air cells · ' + NG + ' valve groups');
  addLabel('', () => [-.08, cellTop(V.shtC[0]) + .03 + explode * .15, .3], () => explode > .5 || xray && mcShow(), () => 'Temp + humidity ' + S.mc.temp.toFixed(1) + ' °C · ' + Math.round(S.mc.rh) + '%');
  V.flashL = addLabel('big', () => { const s = SITES[S.flash ? S.flash.f : ZSAC]; return [s.x, PLAT + .46, s.z * .5]; }, () => S.flash && realT < S.flash.until, () => S.flash ? esc(S.flash.text) : '');
  const noFlash = () => !(S.flash && realT < S.flash.until);
  const jobIn = id => { const J = jobOf(SI[id]); return J && ['relief', 'rest'].includes(J.mode); };
  V.gapL = addLabel('info', () => [HIPX - .08, PLAT + .32, .02], () => curView === 'side' && jobIn('sac') && noFlash() && SOL.gap.sacrum > .004,
    () => 'Sacrum off-loaded · ' + (SOL.gap.sacrum * 100).toFixed(1) + ' cm clearance');
  V.tiltL = addLabel('info', () => [.3, PLAT + .5, 0], () => Math.abs(S.bedTilt) > 3 && noFlash() && curView !== 'air',
    () => 'Mattress tilt ' + Math.round(Math.abs(S.bedTilt)) + '° ' + (S.bedTilt > 0 ? 'left' : 'right') + ' · a smooth slope, no pillows, no lifting');
  V.heelL = addLabel('info', () => [.8, PLAT + .4, .1], () => curView === 'heels' && (jobIn('heL') || jobIn('heR')) && noFlash(),
    () => { const g = [jobIn('heL') ? SOL.gap.heelL : null, jobIn('heR') ? SOL.gap.heelR : null].filter(v => v !== null); const m = Math.max(...g); return m > .003 ? 'Heels clear by ' + (m * 100).toFixed(1) + ' cm' : 'Heel cells softened, heels sinking in'; });
  V.elbowL = addLabel('info', () => { const s = SITES[jobIn('elL') ? SI.elL : SI.elR]; return [s.x + .12, TOP0 + .13, s.z * 1.25]; }, () => curView === 'elbow' && (jobIn('elL') || jobIn('elR')) && noFlash(),
    () => { const s = SITES[jobIn('elL') ? SI.elL : SI.elR]; return 'Only the cell under the elbow · ' + ((TOP0 - cellTop(s.core[0])) * 100).toFixed(1) + ' cm dip'; });
}
let v3;
function drawLabels() {
  const st = $('stage'), w = st.clientWidth, h = st.clientHeight; if (!v3) v3 = new THREE.Vector3();
  LB.forEach(L => {
    if (!L.show()) { if (L.el.style.display !== 'none') L.el.style.display = 'none'; return; }
    v3.set(...L.pos()).project(cam);
    if (v3.z > 1) { L.el.style.display = 'none'; return; }
    L.el.style.display = 'block';
    const html = L.text(); if (L.last !== html) { L.el.innerHTML = html; L.last = html; }
    if (L === V.flashL) L.el.className = 'lb big ' + (S.flash ? S.flash.cls : '');
    L.el.style.transform = 'translate(' + Math.round((v3.x * .5 + .5) * w) + 'px,' + Math.round((-v3.y * .5 + .5) * h) + 'px) translate(-50%,-100%)';
  });
}
let rc, mouse, lastHover = 0;
function onHover(e) {
  if (!gl3 || performance.now() - lastHover < 40) return; lastHover = performance.now();
  if (!rc) { rc = new THREE.Raycaster(); mouse = new THREE.Vector2(); }
  const r = R.domElement.getBoundingClientRect();
  mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  rc.setFromCamera(mouse, cam);
  const hit = rc.intersectObjects(V.hover.filter(m => m.visible && (m.material.opacity === undefined || m.material.opacity > .2) && isShown(m)), false)[0];
  const tip = $('tip');
  if (!hit) { tip.style.display = 'none'; return; }
  const t = hit.object.userData.tip; tip.innerHTML = typeof t === 'function' ? t(hit) : esc(t); tip.style.display = tip.innerHTML ? 'block' : 'none';
  tip.style.left = Math.min(e.clientX - r.left + 14, r.width - 270) + 'px'; tip.style.top = (e.clientY - r.top + 16) + 'px';
}
function isShown(m) { let o = m; while (o) { if (o.visible === false) return false; o = o.parent; } return true; }

/* per-frame 3D update */
function heatColor(p, out) {
  if (!V.cNeutral) V.cNeutral = new THREE.Color(0xcfe0f0);
  if (p < .6) return out.copy(V.cNeutral).lerp(V.cOk, p / .6 * .5);
  if (p < 1) return out.copy(V.cOk).lerp(V.cWarn, (p - .6) / .4);
  return out.copy(V.cWarn).lerp(V.cBad, clamp((p - 1) / .08 + .5, 0, 1));
}
let cA, cB, cW, cG;
function update3D(dt) {
  if (!cA) { cA = new THREE.Color(); cB = new THREE.Color(); cW = new THREE.Color(0xffffff); cG = new THREE.Color(0x9aa1a8); }
  const lim = thr();
  explode += (explodeT - explode) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 3));
  const E = explode, tc = V.tc, pct = V.pct;

  // cells: height from their group's air, colour from the pressure the sheet reads over them
  for (let i = 0; i < N; i++) {
    const g = S.g[gOf[i]], h = cellH(g.f); tc[i] = PLAT + FOAM + h + COVER; pct[i] = isNaN(S.out[i]) ? 0 : S.out[i] / lim;
    V.M4.makeScale(1, h, 1); V.M4.setPosition(CELLS[i].x, PLAT + FOAM + E * .15, CELLS[i].z); V.cellsIM.setMatrixAt(i, V.M4);
    if (isNaN(S.out[i])) V.cc.copy(cG); else heatColor(pct[i], V.cc);
    if (g.state === 'soft') V.cc.lerp(V.cAir, .62); else if (g.state === 'firm') V.cc.lerp(cW, .25);
    V.cellsIM.setColorAt(i, V.cc);
  }
  V.cellsIM.instanceMatrix.needsUpdate = true; V.cellsIM.instanceColor.needsUpdate = true;
  V.walls.position.y = E * .15;
  V.cellsIM.visible = V.walls.visible = xray || E > .02;   // under an opaque cover the cells can't be seen anyway
  V.sht.forEach((m, k) => { m.position.y = tc[V.shtC[k]] + .003 + E * .15; });
  V.sheet.position.y = TOP0 - COVER * .5 + E * .28; V.sheet.material.opacity = smooth(.03, .5, E) * .92; V.sheet.visible = E > .03;

  // the surface the body rests on: blended cell tops (foam at the edges, rolled down at the border)
  for (let j = 0; j < CVN; j++) {
    let ws = 0, ys = 0, ps = 0;
    for (let q = 0; q < 7; q++) { const i = V.nbI[j * 7 + q]; if (i < 0) break; const w = V.nbW[j * 7 + q]; ws += w; ys += w * tc[i]; ps += w * pct[i]; }
    const fw = V.foamW[j];
    HB[j] = lerp(ys / ws, PLAT + .002, V.edge[j]); V.pp[j] = ps / ws * (1 - fw);
  }

  // body settles: skeleton heights from the gravity/joint-limit solve
  solveBody();
  const sp = SOL.spine, yS = x => interpY(sp, x), yL = x => interpY(SOL.yL, x), yR = x => interpY(SOL.yR, x);
  const a = (x0, x1) => -Math.atan2(yS(x1) - yS(x0), x0 - x1);
  const B = V.pat.B;
  const aP = a(0, -.12), a1 = a(-.12, -.26), a2 = a(-.26, -.40), a3 = a(-.40, -.56), a4 = a(-.56, -.65), a5 = a(-.65, -.8);
  B.pelvis.position.y = yS(0); B.pelvis.rotation.z = aP;
  B.spine1.rotation.z = a1 - aP; B.spine2.rotation.z = a2 - a1; B.chest.rotation.z = a3 - a2; B.neck.rotation.z = a4 - a3; B.head.rotation.z = a5 - a4;
  [['L', yL, 0], ['R', yR, 1]].forEach(([s, yf, ai]) => {
    const hip = yS(0) - .01, knee = yf(.42), ankle = yf(.83);
    const bt = Math.atan2(knee - hip, .42), bs = Math.atan2(ankle - knee, .41);
    B['thigh' + s].rotation.z = bt - aP; B['shin' + s].rotation.z = bs - bt;
    const sh = yS(-.51) - .01, arm = SOL.arm[ai];
    const elbow = Math.max(arm.e, sh - .07), wrist = Math.max(arm.h, elbow - .05);
    const ba = Math.atan2(elbow - sh, .28), bf = Math.atan2(wrist - elbow, .25);
    B['arm' + s].rotation.z = ba - a3; B['fore' + s].rotation.z = bf - ba;
  });
  const th = S.tilt * Math.PI / 180, p = S.presence, pivot = surfMid(HIPX - .08);
  V.patOut.position.set(0, pivot + Math.sin((1 - p) * Math.PI) * .2 + E * .7, (1 - p) * 1.05);
  V.patIn.position.y = -pivot; V.patOut.rotation.x = -th;
  const pa = (xray ? .4 : 1) * (E > .05 ? lerp(1, .25, E) : 1) * smooth(0, .5, p);
  V.pat.mat.opacity = pa; V.pat.mat.depthWrite = pa > .9; V.patOut.visible = pa > .01;

  // cover: drapes over the cells, honeycomb seams and slightly domed cells, dents where the body presses
  const dents = SOL.dents, tilted = Math.abs(S.selfRoll) > 4, dk = smooth(.5, 1, p);
  const pos = V.cover.geometry.attributes.position, col = V.cover.geometry.attributes.color;
  for (let j = 0; j < CVN; j++) {
    const x = V.cx[j], z = V.cz[j], flat = (1 - V.edge[j]) * (1 - V.foamW[j]);
    let y = HB[j] + (V.dome[j] * .0045 - V.seam[j] * .007) * flat, dmax = 0;
    for (let q = 0; q < dents.length; q++) { const d = dents[q]; if (d.dep <= 0) continue; const ux = (x - d.x) / d.rx, uz = (z - d.z) / d.rz, r2 = ux * ux + uz * uz; if (r2 < 4) dmax = Math.max(dmax, d.dep * Math.exp(-r2 * 1.2)); }
    pos.setY(j, y - dmax * dk + E * .42);
    const w = smooth(.72, 1, V.pp[j]) * .55 * (1 - V.edge[j]);
    heatColor(V.pp[j], cA); cB.copy(cW).lerp(cA, w); col.setXYZ(j, cB.r, cB.g, cB.b);
  }
  pos.needsUpdate = true; col.needsUpdate = true; V.cover.geometry.computeVertexNormals();
  V.coverMat.opacity = xray ? .14 : 1; V.coverMat.depthWrite = !xray;

  // pressure spots (seen in X-ray)
  V.spots.forEach((m, k) => {
    const d = dents[k];
    if (!d || !xray || tilted || p < .9 || d.dep <= .001) { m.visible = false; return; }
    const ci = cellAt(d.x, d.z), pr = ci < 0 ? 0 : pct[ci];
    m.visible = true; m.position.set(d.x, surfAt(d.x, d.z) + .004 + E * .42, d.z); m.scale.set(d.rx * 2.2, d.rz * 2.2, 1);
    heatColor(Math.max(pr, .95), m.material.color); m.material.opacity = clamp(d.dep / .02, .35, .95);
  });

  // nurse
  V.nurseG.visible = S.nurse > .01; V.nurse.mat.opacity = S.nurse; V.nurse.mat.depthWrite = S.nurse > .95;
  V.nurseG.position.z = -1.0 - (1 - S.nurse) * .5;
  const reach = S.nurseReach * smooth(.3, 1, S.nurse), NB = V.nurse.B;
  ['L', 'R'].forEach(s => { NB['arm' + s].rotation.z = .12 + reach * 1.05; NB['fore' + s].rotation.z = .2 + reach * .35; });
  NB.spine2.rotation.z = -reach * .12; NB.neck.rotation.z = -.15 - reach * .15;

  // air system
  S.g.forEach((g, gi) => { V.cc.set(g.filling ? 0x1f78d1 : g.venting || g.leaking ? 0xb8c6d3 : 0x8d97a2); V.valveCaps.setColorAt(gi, V.cc); });
  V.valveCaps.instanceColor.needsUpdate = true;
  V.fan.rotation.y += S.pump ? dt * 25 : 0;
  V.led.material.color.set(S.mains ? 0x35d06a : 0xf4b942);
  V.batt.scale.x = Math.max(.02, S.battery / 100); V.batt.position.x = -.84 - .1 * (1 - S.battery / 100);
  V.batt.material.color.set(S.battery > 30 ? 0x35d06a : 0xe23b3b);

  // light + buzzer
  const sev = S.alerts.some(x => x.sev === 'red') ? 2 : S.alerts.length ? 1 : 0;
  const bc = sev === 2 ? V.cBad : sev === 1 ? V.cWarn : V.cOk;
  const pulse = sev === 2 && !reduceMotion ? .55 + .45 * Math.max(0, Math.sin(realT * Math.PI * 2)) : 1;
  V.beaconMat.color.copy(bc); V.beaconMat.emissive.copy(bc); V.beaconMat.emissiveIntensity = .9 * pulse;
  V.beaLight.color.copy(bc); V.beaLight.intensity = (sev ? .9 : .35) * pulse;
  V.rings.forEach((r, k) => { const ph = (realT + k * .5) % 1; r.material.opacity = sev === 2 && !reduceMotion ? (1 - ph) * .8 : 0; r.scale.setScalar(1 + ph * 3.5); });
  const dim = S.mains ? 1 : .45;
  V.sun.intensity = .78 * dim; V.hemi.intensity = (V.dark ? .5 : .62) * (S.mains ? 1 : .6); V.fillL.intensity = .35 * dim;

  updateParticles(dt);
  if (camTween) {
    camTween.t += dt / camTween.d; const k = clamp(camTween.t, 0, 1), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    cam.position.lerpVectors(camTween.p0, camTween.p1, e); ctl.target.lerpVectors(camTween.t0, camTween.t1, e);
    if (k >= 1) camTween = null;
  }
  ctl.update(); R.render(scene, cam); drawLabels();
}
let pv;
function updateParticles(dt) {
  if (!pv) pv = new THREE.Vector3();
  S.g.forEach((g, gi) => {
    const v = VPOS[gi];
    if (g.filling && Math.random() < dt * 9) V.fillP.push({ i: gi, u: 0 });
    if (g.venting && Math.random() < dt * 14) V.outP.push({ x: v.x, y: .375, z: v.z, vx: (Math.random() - .5) * .08, vy: .22 + Math.random() * .1, vz: .25 + Math.random() * .1, life: .9 });
    if (g.leaking && Math.random() < dt * 14) V.outP.push({ x: GRP[gi].x + (Math.random() - .5) * .05, y: PLAT + .08, z: .47, vx: (Math.random() - .5) * .05, vy: .05, vz: .3 + Math.random() * .1, life: .8 });
  });
  V.fillP = V.fillP.filter(q => (q.u += dt * .6) < 1).slice(-580);
  V.outP = V.outP.filter(q => { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; return q.life > 0; }).slice(-480);
  const fa = V.pFill.geometry.attributes.position;
  V.fillP.forEach((q, j) => { V.paths[q.i].getPoint(q.u, pv); fa.setXYZ(j, pv.x, pv.y, pv.z); });
  V.pFill.geometry.setDrawRange(0, V.fillP.length); fa.needsUpdate = true;
  const oa = V.pOut.geometry.attributes.position;
  V.outP.forEach((q, j) => oa.setXYZ(j, q.x, q.y, q.z));
  V.pOut.geometry.setDrawRange(0, V.outP.length); oa.needsUpdate = true;
}
