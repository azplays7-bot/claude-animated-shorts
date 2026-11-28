// "Roblox: from a physics class to 138 million players a day": every set lives in one world, far apart, toggled per shot.
// lab (0): a 1989 school computer lab (beige CRTs, chalkboard).   office (300): the founders' office (desk, CRT,
// whiteboard).   sandbox (600): a bright blocky build-world on a studded baseplate (block tower + toy car for the crash,
// a house that assembles itself, an obstacle course, coins, a crowd of blocky players).   studio (900): a news desk.
// Company names are plain text only (no logos); the blocky figures are our own simple design.
import * as THREE from "three";
import { M, MP, canvas, put, grp, rbox, cyl, glow, text, rng, rep, ANTON, INTER } from "../look/kit";

export const SETS = { lab: new THREE.Vector3(0, 0, 0), office: new THREE.Vector3(300, 0, 0), sandbox: new THREE.Vector3(600, 0, 0), studio: new THREE.Vector3(900, 0, 0) };
export type SetName = keyof typeof SETS;
export type Line = [string, number, string?, string?];
const texCache = new Map<string, THREE.Texture>();
export const screenTex = (lines: Line[], w = 1024, h = 576, bg = ["#0b1430", "#1d0b2e"], accent = "#e2231a") => {
  const key = JSON.stringify([lines, w, h, bg, accent]);
  if (texCache.has(key)) return texCache.get(key)!;
  const t = canvas(w, h, (g) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,0.04)"; for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2);
    if (accent) { g.fillStyle = accent; g.fillRect(0, h - 18, w, 18); g.fillRect(0, 0, w, 8); }
    const total = lines.reduce((a, l) => a + l[1] * 1.15, 0); let y = h / 2 - total / 2;
    for (const [s, size, col, font] of lines) { y += size * 0.575; text(g, s, w / 2, y, size, col ?? "#ffffff", font ?? ANTON); y += size * 0.575; }
  });
  texCache.set(key, t); return t;
};
/** an old green-phosphor / beige-era computer screen: optional little physics drawing (ramp + ball, or a crash) */
export const crtTex = (head: string, sub: string, pic: "none" | "ramp" | "crash" | "graph" = "none", k = 0) => {
  const key = "crt|" + head + sub + pic + k; if (texCache.has(key)) return texCache.get(key)!;
  const t = canvas(640, 480, (g) => {
    g.fillStyle = "#0a1a10"; g.fillRect(0, 0, 640, 480);
    g.fillStyle = "rgba(120,255,160,0.05)"; for (let y = 0; y < 480; y += 4) g.fillRect(0, y, 640, 2);
    g.strokeStyle = "#7dff9a"; g.fillStyle = "#7dff9a"; g.lineWidth = 6;
    if (pic === "ramp") { g.beginPath(); g.moveTo(80, 300); g.lineTo(420, 420); g.lineTo(80, 420); g.closePath(); g.stroke(); g.beginPath(); g.arc(120 + k * 2.6, 290 + k * 0.92, 22, 0, 7); g.fill(); }
    if (pic === "crash") { g.strokeRect(380, 200, 70, 70); g.strokeRect(450, 200, 70, 70); g.strokeRect(410, 130, 70, 70); g.strokeRect(380 + 30, 270, 70, 70); g.fillRect(120, 330, 170, 50); g.fillRect(160, 290, 90, 45); g.beginPath(); g.arc(160, 390, 20, 0, 7); g.arc(260, 390, 20, 0, 7); g.fill(); for (let a = 0; a < 8; a++) { g.beginPath(); g.moveTo(340 + Math.cos(a) * 20, 300 + Math.sin(a) * 20); g.lineTo(340 + Math.cos(a) * 55, 300 + Math.sin(a) * 55); g.stroke(); } }
    if (pic === "graph") { g.beginPath(); g.moveTo(70, 420); g.lineTo(570, 420); g.moveTo(70, 420); g.lineTo(70, 190); g.stroke(); g.strokeStyle = "#ffd23a"; g.beginPath(); for (let x = 0; x <= 1; x += 0.02) g.lineTo(70 + x * 500, 410 - Math.pow(x, 3.2) * 210 * Math.min(1, k)); g.stroke(); }
    const y0 = pic === "none" ? 240 : 95; text(g, head, 320, y0 - (sub ? 30 : 0), 64, "#7dff9a", INTER); if (sub) text(g, sub, 320, y0 + 42, 38, "#ffd23a", INTER);
  });
  texCache.set(key, t); return t;
};
/** a big painted sign */
export const signTex = (s: string, sub = "", fg = "#ffffff", bg = "#e2231a", w = 2048, h = 512) => {
  const key = "sign|" + s + sub + fg + bg + w + h; if (texCache.has(key)) return texCache.get(key)!;
  const t = canvas(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 16; g.strokeRect(22, 22, w - 44, h - 44); text(g, s, w / 2, sub ? h * 0.4 : h / 2 + 8, h * (sub ? 0.46 : 0.6), fg); if (sub) text(g, sub, w / 2, h * 0.79, h * 0.2, "#ffd23a", INTER); });
  texCache.set(key, t); return t;
};
const screenMat = (k = 1.15) => new THREE.MeshStandardMaterial({ color: "#000", emissive: "#ffffff", emissiveIntensity: k, emissiveMap: screenTex([["", 10]]) });
const sky = (R: THREE.Group, top: [number, number, number], bot: [number, number, number]) => {
  const s = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: `varying vec3 vP; void main(){ float h = clamp(vP.y, 0.0, 1.0); vec3 c = mix(vec3(${bot.join(",")}), vec3(${top.join(",")}), smoothstep(0.0, 0.45, h)); gl_FragColor = vec4(c, 1.0); }` }));
  s.name = "sky"; R.add(s); return s;
};
/** a beige 1980s computer: case + CRT; returns the screen material */
const crt = (parent: THREE.Object3D, x: number, y: number, z: number, ry: number, k = 1.2) => {
  const G = grp(parent, x, y, z, ry), beige = M("#d8ceb4", 0.55);
  put(G, rbox(0.62, 0.14, 0.5, 0.02), beige, 0, 0.07, 0); put(G, rbox(0.5, 0.42, 0.46, 0.04), beige, 0, 0.35, -0.02); put(G, rbox(0.3, 0.3, 0.2, 0.06), beige, 0, 0.36, -0.3);
  const mat = screenMat(k); mat.emissiveMap = crtTex("READY", ""); put(G, new THREE.PlaneGeometry(0.4, 0.31), mat, 0, 0.36, 0.215, { cast: false });
  put(G, rbox(0.5, 0.03, 0.18, 0.01), beige, 0, 0.015, 0.4); return mat;
};

// ------------------------------------------------------------------ blocky player figure (our own design)
export class Blox {
  root: THREE.Group; head: THREE.Mesh; armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group;
  constructor(parent: THREE.Object3D, shirt: string, pants: string, skin = "#f5cd3c", hat?: string) {
    this.root = grp(parent); const S = M(skin, 0.5), T = M(shirt, 0.55), P = M(pants, 0.6);
    const face = canvas(128, 128, (g) => { g.fillStyle = skin; g.fillRect(0, 0, 128, 128); g.fillStyle = "#1a1a1a"; g.beginPath(); g.ellipse(44, 52, 7, 11, 0, 0, 7); g.ellipse(84, 52, 7, 11, 0, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = "#1a1a1a"; g.beginPath(); g.arc(64, 70, 24, 0.25, Math.PI - 0.25); g.stroke(); });
    const headMats = [S, S, S, S, MP("#ffffff", 0.5, { map: face }), S];
    this.head = new THREE.Mesh(rbox(0.34, 0.32, 0.34, 0.06), headMats); this.head.position.set(0, 1.42, 0); this.head.castShadow = true; this.root.add(this.head);
    if (hat) { put(this.head, rbox(0.38, 0.08, 0.4, 0.02), M(hat, 0.5), 0, 0.19, 0.02); put(this.head, rbox(0.36, 0.02, 0.18, 0.01), M(hat, 0.5), 0, 0.15, 0.24); }
    put(this.root, rbox(0.56, 0.6, 0.3, 0.03), T, 0, 0.96, 0);
    const limb = (x: number, y: number, mat: THREE.Material, len: number, w = 0.26) => { const g = grp(this.root, x, y, 0); put(g, rbox(w, len, 0.28, 0.03), mat, 0, -len / 2, 0); return g; };
    this.armL = limb(-0.41, 1.24, T, 0.58); this.armR = limb(0.41, 1.24, T, 0.58);
    this.armL.children[0].position.y = -0.29; put(this.armL, rbox(0.25, 0.12, 0.27, 0.03), S, 0, -0.52, 0); put(this.armR, rbox(0.25, 0.12, 0.27, 0.03), S, 0, -0.52, 0);
    this.legL = limb(-0.14, 0.66, P, 0.66, 0.27); this.legR = limb(0.14, 0.66, P, 0.66, 0.27);
  }
  /** walk: phase (radians) or undefined; wave/cheer arms; jump height */
  pose(t: number, o: { walk?: number; wave?: boolean; cheer?: boolean; jump?: number; build?: boolean } = {}) {
    const s = o.walk !== undefined ? Math.sin(o.walk) : 0;
    this.legL.rotation.x = s * 0.6; this.legR.rotation.x = -s * 0.6; this.armL.rotation.set(-s * 0.6, 0, 0); this.armR.rotation.set(s * 0.6, 0, 0);
    if (o.cheer) { this.armL.rotation.set(0, 0, -2.6 - 0.15 * Math.sin(t * 9)); this.armR.rotation.set(0, 0, 2.6 + 0.15 * Math.sin(t * 9 + 1)); }
    if (o.wave) this.armR.rotation.set(0, 0, 2.5 + 0.35 * Math.sin(t * 10));
    if (o.build) this.armR.rotation.set(-1.4 + 0.35 * Math.sin(t * 12), 0, 0);
    this.head.rotation.y = 0.15 * Math.sin(t * 1.3 + this.root.id);
    this.root.position.y += o.jump ?? 0;
  }
}

export class World {
  root = new THREE.Group();
  g: Record<SetName, THREE.Group> = {} as Record<SetName, THREE.Group>;
  board!: THREE.MeshStandardMaterial; labMon!: THREE.MeshStandardMaterial; labMons: THREE.MeshStandardMaterial[] = []; mon!: THREE.MeshStandardMaterial; wb!: THREE.MeshStandardMaterial; tv!: THREE.MeshStandardMaterial;
  sbSign!: THREE.MeshStandardMaterial; signG!: THREE.Group;
  tower: { m: THREE.Mesh; p0: THREE.Vector3 }[] = []; car!: THREE.Group; house: { m: THREE.Mesh; p0: THREE.Vector3; from: THREE.Vector3 }[] = []; houseG!: THREE.Group; obby!: THREE.Group; coins!: THREE.InstancedMesh;
  crowd: THREE.InstancedMesh[] = []; heroes: Blox[] = [];
  constructor() {
    for (const [k, v] of Object.entries(SETS)) { const g = grp(this.root, v.x, v.y, v.z); this.g[k as SetName] = g; }
    this.buildLab(this.g.lab); this.buildOffice(this.g.office); this.buildSandbox(this.g.sandbox); this.buildStudio(this.g.studio);
  }
  show(k: SetName) { (Object.keys(this.g) as SetName[]).forEach((n) => (this.g[n].visible = n === k)); }

  // ------------------------------------------------------------------ 1989 school computer lab
  buildLab(R: THREE.Group) {
    const tile = rep(canvas(128, 128, (g) => { g.fillStyle = "#d8d4c8"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#b8b2a2"; g.fillRect(0, 0, 64, 64); g.fillRect(64, 64, 64, 64); }), 10, 10);
    put(R, new THREE.PlaneGeometry(12, 12), MP("#ffffff", 0.5, { map: tile, clearcoat: 0.4 }), 0, 0, 0, { rx: -Math.PI / 2, cast: false });
    const wallM = M("#e8dcc0", 0.9);
    put(R, new THREE.PlaneGeometry(12, 3.4), wallM, 0, 1.7, -3.6, { cast: false });
    put(R, new THREE.PlaneGeometry(12, 3.4), wallM, 0, 1.7, 4.5, { ry: Math.PI, cast: false });
    for (const sx of [-1, 1]) put(R, new THREE.PlaneGeometry(12, 3.4), M("#dccfb0", 0.9), sx * 3.8, 1.7, 0, { ry: -sx * Math.PI / 2, cast: false });
    put(R, new THREE.PlaneGeometry(12, 12), M("#f0ece2", 0.9), 0, 3.4, 0, { rx: Math.PI / 2, cast: false });
    put(R, new THREE.PlaneGeometry(12, 1.0), M("#8a6a4a", 0.7), 0, 0.5, -3.58, { cast: false });
    // chalkboard
    this.board = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.8, map: screenTex([["", 10]]), emissive: "#ffffff", emissiveIntensity: 0.05 });
    put(R, rbox(3.6, 1.6, 0.08, 0.02), M("#6a4a2a", 0.6), 0, 2.0, -3.56); put(R, new THREE.PlaneGeometry(3.4, 1.42), this.board, 0, 2.0, -3.51, { cast: false });
    // windows on the left wall (bright daylight)
    const win = canvas(8, 8, (g) => { g.fillStyle = "#cfe8ff"; g.fillRect(0, 0, 8, 8); });
    for (const z of [-2, 0.4, 2.8]) { put(R, new THREE.PlaneGeometry(1.5, 1.4), glow(win, 1.4), -3.78, 1.9, z, { ry: Math.PI / 2, cast: false }); put(R, rbox(0.06, 1.5, 0.08, 0.01), M("#f4f2ec", 0.5), -3.76, 1.9, z); }
    // the hero table + computer + two side rows of computers
    put(R, rbox(1.8, 0.05, 0.8, 0.02), M("#c8b89a", 0.5), 0, 0.74, -1.7); for (const sx of [-1, 1]) put(R, rbox(0.05, 0.74, 0.7, 0.01), M("#555", 0.4, 0.6), sx * 0.85, 0.37, -1.7);
    this.labMon = crt(R, 0, 0.765, -1.6, Math.PI, 1.25);
    for (const [x, z, ry] of [[-2.6, -2.6, 0.35], [2.6, -2.6, -0.35], [-2.6, 0.2, 0.6], [2.6, 0.2, -0.6]] as const) {
      const T = grp(R, x, 0, z, ry); put(T, rbox(1.4, 0.05, 0.7, 0.02), M("#c8b89a", 0.5), 0, 0.74, 0); for (const sx of [-1, 1]) put(T, rbox(0.05, 0.74, 0.6, 0.01), M("#555", 0.4, 0.6), sx * 0.65, 0.37, 0);
      this.labMons.push(crt(T, 0, 0.765, -0.05, 0, 1.1));
    }
    // posters
    for (const [x, c, s] of [[-2.4, "#2a6aff", "F = ma"], [2.4, "#e2231a", "SCIENCE!"]] as const) put(R, new THREE.PlaneGeometry(1.0, 0.7), MP("#fff", 0.6, { map: signTex(s, "", "#ffffff", c, 1024, 700) }), x, 2.2, -3.57, { cast: false });
    const lt = canvas(8, 8, (g) => { g.fillStyle = "#fffaf0"; g.fillRect(0, 0, 8, 8); });
    for (const x of [-2, 0, 2]) for (const z of [-2, 1]) put(R, new THREE.PlaneGeometry(1.4, 0.4), glow(lt, 2.2), x, 3.38, z, { rx: Math.PI / 2, cast: false });
    R.add(new THREE.HemisphereLight("#fff6e8", "#4a4030", 0.7));
    const key = new THREE.SpotLight("#fff4e6", 90, 14, 0.9, 0.6, 1.5); key.position.set(1.2, 3.3, 2.6); key.target.position.set(0, 0.9, -1.8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); R.add(key, key.target);
    const day = new THREE.PointLight("#bcdcff", 25, 9, 2); day.position.set(-3.2, 2.0, 0); R.add(day);
  }

  // ------------------------------------------------------------------ the founders' office
  buildOffice(R: THREE.Group) {
    const wood = rep(canvas(256, 256, (g) => { g.fillStyle = "#8a6a4a"; g.fillRect(0, 0, 256, 256); g.fillStyle = "rgba(0,0,0,0.18)"; for (let y = 0; y < 256; y += 32) g.fillRect(0, y, 256, 3); const r = rng(9); for (let k = 0; k < 200; k++) { g.fillStyle = `rgba(60,30,10,${r() * 0.1})`; g.fillRect(r() * 256, r() * 256, 40, 2); } }), 4, 4);
    put(R, new THREE.PlaneGeometry(10, 10), MP("#ffffff", 0.6, { map: wood, clearcoat: 0.2 }), 0, 0, -1, { rx: -Math.PI / 2, cast: false });
    put(R, new THREE.PlaneGeometry(10, 3.6), M("#9aa8b8", 0.9), 0, 1.8, -4, { cast: false });
    put(R, new THREE.PlaneGeometry(10, 3.6), M("#b8c2cc", 0.9), -4, 1.8, -1, { ry: Math.PI / 2, cast: false });
    put(R, new THREE.PlaneGeometry(10, 3.6), M("#b8c2cc", 0.9), 4, 1.8, -1, { ry: -Math.PI / 2, cast: false });
    put(R, new THREE.PlaneGeometry(10, 10), M("#e8e4da", 0.9), 0, 3.6, -1, { rx: Math.PI / 2, cast: false });
    this.wb = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.3, map: screenTex([["", 10]]), emissive: "#ffffff", emissiveIntensity: 0.06, emissiveMap: screenTex([["", 10]]) });
    put(R, rbox(2.9, 1.7, 0.06, 0.02), M("#b8bcc4", 0.4, 0.6), 0.6, 1.95, -3.95); put(R, new THREE.PlaneGeometry(2.8, 1.6), this.wb, 0.6, 1.95, -3.91, { cast: false });
    const D = grp(R, -1.4, 0, -2.6);
    put(D, rbox(2.2, 0.06, 0.9, 0.02), M("#5a4030", 0.5), 0, 0.76, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(D, cyl(0.03, 0.03, 0.76, 8), M("#333", 0.4, 0.6), sx * 1.0, 0.38, sz * 0.38);
    this.mon = crt(D, 0.3, 0.79, -0.05, 0.25, 1.2);
    put(D, cyl(0.1, 0.12, 0.03, 16), M("#222", 0.4), -0.8, 0.8, -0.2); put(D, cyl(0.012, 0.012, 0.45, 8), M("#222", 0.4), -0.8, 1.02, -0.2); const shade = put(D, new THREE.ConeGeometry(0.13, 0.15, 16, 1, true), M("#e2231a", 0.5, 0, { side: THREE.DoubleSide }), -0.72, 1.22, -0.12, { rz: 0.6 }); shade.castShadow = false;
    const lp = new THREE.PointLight("#ffd8a0", 6, 3, 2); lp.position.set(-0.7, 1.15, -0.1); D.add(lp);
    // toy blocks on the desk + a plant + boxes
    const cols = ["#e2231a", "#2a6aff", "#ffd23a", "#1aa85a"];
    for (let k = 0; k < 6; k++) put(D, rbox(0.1, 0.1, 0.1, 0.01), M(cols[k % 4], 0.4), -0.35 + (k % 3) * 0.11, 0.84 + Math.floor(k / 3) * 0.1, 0.25);
    put(R, cyl(0.2, 0.16, 0.4, 16), M("#c8643a", 0.7), 2.7, 0.2, -3.4); put(R, new THREE.SphereGeometry(0.45, 16, 12), M("#2a7a3a", 0.8), 2.7, 0.85, -3.4);
    for (const [x, z] of [[2.2, -2.6], [2.6, -2.0]]) put(R, rbox(0.55, 0.4, 0.4, 0.01), M("#b8925a", 0.8), x, 0.2, z, { ry: x });
    R.add(new THREE.HemisphereLight("#ffe8c8", "#2a2018", 0.4));
    const key = new THREE.SpotLight("#fff0dc", 60, 14, 0.9, 0.6, 1.5); key.position.set(1.5, 3.5, 2.5); key.target.position.set(-0.5, 0.8, -2.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); R.add(key, key.target);
    const fill = new THREE.PointLight("#9ac8ff", 12, 8, 2); fill.position.set(3, 2.5, 0); R.add(fill);
  }

  // ------------------------------------------------------------------ the blocky build-world
  buildSandbox(R: THREE.Group) {
    const studs = rep(canvas(128, 128, (g) => { g.fillStyle = "#3f9a30"; g.fillRect(0, 0, 128, 128); for (const [x, y] of [[32, 32], [96, 32], [32, 96], [96, 96]]) { g.fillStyle = "#3a8f2c"; g.beginPath(); g.arc(x + 3, y + 4, 18, 0, 7); g.fill(); g.fillStyle = "#4cae3c"; g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); g.fillStyle = "rgba(255,255,255,0.25)"; g.beginPath(); g.arc(x - 5, y - 6, 6, 0, 7); g.fill(); } }), 60, 60);
    put(R, new THREE.PlaneGeometry(120, 120), MP("#ffffff", 0.5, { map: studs, clearcoat: 0.2 }), 0, 0, 0, { rx: -Math.PI / 2, cast: false });
    sky(R, [0.25, 0.55, 0.95], [0.78, 0.9, 1.0]);
    // distant scenery: block trees, block hills, a block skyline
    const r = rng(31), cols = ["#e2231a", "#2a6aff", "#ffd23a", "#1aa85a", "#ff8a20", "#8a3ad8", "#f4f2ec"];
    for (let k = 0; k < 26; k++) { const a = r() * Math.PI * 2, d = 18 + r() * 22, x = Math.cos(a) * d, z = Math.sin(a) * d - 6; const h = 1 + r() * 2; put(R, rbox(0.5, h, 0.5, 0.02), M("#7a4a2a", 0.8), x, h / 2, z); put(R, rbox(2, 1.6, 2, 0.06), M("#2a8a3a", 0.7), x, h + 0.7, z); }
    for (let k = 0; k < 14; k++) { const x = -30 + k * 4.6 + r() * 2, h = 4 + r() * 9, w = 2.5 + r() * 2; put(R, rbox(w, h, w, 0.05), M(cols[Math.floor(r() * cols.length)], 0.6), x, h / 2, -38 - r() * 6); }
    // big billboard sign
    this.signG = grp(R, 0, 0, -9);
    this.sbSign = new THREE.MeshStandardMaterial({ color: "#000", emissive: "#ffffff", emissiveIntensity: 1.1, emissiveMap: signTex("", "") });
    put(this.signG, rbox(7.4, 2.0, 0.25, 0.05), M("#1a1a22", 0.5), 0, 4.2, 0); put(this.signG, new THREE.PlaneGeometry(7.2, 1.8), this.sbSign, 0, 4.2, 0.14, { cast: false });
    for (const sx of [-1, 1]) put(this.signG, rbox(0.3, 3.2, 0.3, 0.03), M("#555", 0.4, 0.6), sx * 3.0, 1.6, 0);
    // the tower (3 x 3 columns, 6 levels) for the crash
    const blockGeo = rbox(0.5, 0.5, 0.5, 0.05);
    const T0 = V3(0.8, 0, -3.2);
    for (let lv = 0; lv < 6; lv++) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const p0 = V3(T0.x + (i - 1) * 0.5, 0.25 + lv * 0.5, T0.z + (j - 0.5) * 0.5); const m = put(R, blockGeo, M(cols[(lv * 3 + i + j) % 5], 0.35), p0.x, p0.y, p0.z); this.tower.push({ m, p0 }); }
    // toy car
    this.car = grp(R);
    put(this.car, rbox(1.5, 0.4, 0.8, 0.06), M("#e2231a", 0.35), 0, 0.42, 0); put(this.car, rbox(0.8, 0.38, 0.72, 0.06), M("#e2231a", 0.35), -0.1, 0.8, 0);
    put(this.car, new THREE.PlaneGeometry(0.62, 0.3), M("#9ad8ff", 0.1), 0.31, 0.8, 0, { ry: Math.PI / 2, cast: false });
    for (const [x, z] of [[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.4], [0.5, 0.4]]) put(this.car, cyl(0.22, 0.22, 0.16, 16), M("#1a1a1a", 0.6), x, 0.22, z, { rx: Math.PI / 2 });
    // the self-building house
    this.houseG = grp(R, -3.4, 0, -3.6);
    const add = (x: number, y: number, z: number, c: string, k: number) => { const p0 = V3(x, y, z); const m = put(this.houseG, blockGeo, M(c, 0.4), x, y, z); this.house.push({ m, p0, from: V3(x + Math.sin(k * 2.1) * 4, y + 6 + (k % 5), z + Math.cos(k * 1.3) * 3) }); };
    let k = 0;
    for (let lv = 0; lv < 3; lv++) for (let i = -2; i <= 2; i++) for (const j of [-1, 1]) { if (lv < 2 && i === 0 && j === 1) continue; add(i * 0.5, 0.25 + lv * 0.5, j * 0.75, "#f4f2ec", k++); }
    for (let lv = 0; lv < 3; lv++) for (const i of [-2, 2]) add(i * 0.5, 0.25 + lv * 0.5, 0, "#f4f2ec", k++);
    for (let lv = 0; lv < 3; lv++) for (let i = -2 + lv; i <= 2 - lv; i++) for (const j of [-1, 0, 1]) add(i * 0.5, 1.75 + lv * 0.5, j * 0.5, "#e2231a", k++);
    // obstacle course: floating coloured platforms + finish flag
    this.obby = grp(R, 3.2, 0, -5.0);
    for (let i = 0; i < 7; i++) put(this.obby, rbox(0.9, 0.2, 0.9, 0.04), M(cols[i % 6], 0.35), Math.sin(i * 1.3) * 1.2, 0.5 + i * 0.45, -i * 0.9);
    put(this.obby, cyl(0.04, 0.04, 1.4, 8), M("#ddd", 0.3, 0.8), 0.6, 4.0, -6.3); put(this.obby, new THREE.PlaneGeometry(0.6, 0.4), M("#1aa85a", 0.5, 0, { side: THREE.DoubleSide }), 0.9, 4.5, -6.3, { cast: false });
    // coins
    this.coins = new THREE.InstancedMesh(cyl(0.16, 0.16, 0.05, 20), MP("#ffc81a", 0.25, { metalness: 0.9, emissive: "#6a4a00", emissiveIntensity: 0.4 }), 80); this.coins.count = 0; R.add(this.coins);
    // crowd (instanced: torso, head, legs)
    const n = 700, rr = rng(77);
    const torso = new THREE.InstancedMesh(rbox(0.56, 0.6, 0.3, 0.03), M("#ffffff", 0.55), n), hd = new THREE.InstancedMesh(rbox(0.34, 0.32, 0.34, 0.06), M("#f5cd3c", 0.5), n), legs = new THREE.InstancedMesh(rbox(0.54, 0.66, 0.28, 0.03), M("#ffffff", 0.6), n);
    const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V3(1, 1, 1);
    for (let i = 0; i < n; i++) { let x = (rr() - 0.5) * 34, z = -2 - rr() * 30; if (z > -7.5 && Math.abs(x) < 6.5) { x = (x < 0 ? -1 : 1) * (6.5 + rr() * 10); } const ry = (rr() - 0.5) * 1.2; q.setFromAxisAngle(V3(0, 1, 0), ry);
      mm.compose(V3(x, 0.96, z), q, one); torso.setMatrixAt(i, mm); torso.setColorAt(i, new THREE.Color(cols[Math.floor(rr() * cols.length)]));
      mm.compose(V3(x, 1.42, z), q, one); hd.setMatrixAt(i, mm); hd.setColorAt(i, new THREE.Color(["#f5cd3c", "#e8b58f", "#a8714f", "#f1c7a2"][Math.floor(rr() * 4)]));
      mm.compose(V3(x, 0.33, z), q, one); legs.setMatrixAt(i, mm); legs.setColorAt(i, new THREE.Color(["#2a3a8a", "#1a1a22", "#4a6a2a", "#5a3a2a"][Math.floor(rr() * 4)])); }
    for (const m of [torso, hd, legs]) { m.castShadow = true; m.count = 0; R.add(m); this.crowd.push(m); }
    // four hero players
    this.heroes = [new Blox(R, "#2a6aff", "#1a1a22"), new Blox(R, "#e2231a", "#2a3a8a", "#e8b58f", "#1a1a1a"), new Blox(R, "#1aa85a", "#5a3a2a", "#a8714f"), new Blox(R, "#ff8a20", "#2a3a8a", "#f5cd3c", "#8a3ad8")];
    R.add(new THREE.HemisphereLight("#cfe4ff", "#4a6a3a", 0.6));
    const sun = new THREE.DirectionalLight("#fff4e0", 2.5); sun.position.set(-8, 14, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 }); sun.shadow.bias = -0.0005; R.add(sun, sun.target); sun.target.position.set(0, 0, -4);
  }

  // ------------------------------------------------------------------ TV news desk
  buildStudio(R: THREE.Group) {
    put(R, new THREE.PlaneGeometry(30, 20), MP("#1a1c24", 0.25, { clearcoat: 0.8 }), 0, 0, 0, { rx: -Math.PI / 2, cast: false });
    put(R, new THREE.CylinderGeometry(9, 9, 6, 48, 1, true, -Math.PI / 2, Math.PI), M("#141824", 0.7, 0, { side: THREE.BackSide }), 0, 3, 0, { cast: false });
    const strip = canvas(8, 8, (g) => { g.fillStyle = "#3a8aff"; g.fillRect(0, 0, 8, 8); });
    for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k + 0.5) / 9 * Math.PI; put(R, rbox(0.06, 5, 0.06, 0.01), glow(strip, 3), Math.sin(a) * 8.9, 3, -Math.cos(a) * 8.9, { cast: false }); }
    this.tv = screenMat(1.15);
    put(R, rbox(6.4, 3.7, 0.12, 0.04), M("#0a0a0e", 0.4), 0, 2.9, -6.0); put(R, new THREE.PlaneGeometry(6.2, 3.5), this.tv, 0, 2.9, -5.93, { cast: false });
    const D = grp(R, 0, 0, -2.6);
    put(D, rbox(3.2, 0.76, 0.9, 0.08), MP("#0e1426", 0.25, { clearcoat: 1 }), 0, 0.38, 0); put(D, rbox(3.3, 0.06, 1.0, 0.02), MP("#c8ccd4", 0.3, { metalness: 0.7 }), 0, 0.78, 0);
    put(D, rbox(3.0, 0.12, 0.02, 0.01), glow(strip, 2.5), 0, 0.55, 0.46, { cast: false });
    R.add(new THREE.HemisphereLight("#5a6a9a", "#0a0a12", 0.5));
    const key = new THREE.SpotLight("#fff2e6", 120, 18, 0.7, 0.5, 1.5); key.position.set(2.5, 5.5, 4); key.target.position.set(0, 1, -2.4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); R.add(key, key.target);
    const p = new THREE.PointLight("#ff6a8a", 30, 12, 2); p.position.set(-5, 3, -3); R.add(p);
  }
}
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
