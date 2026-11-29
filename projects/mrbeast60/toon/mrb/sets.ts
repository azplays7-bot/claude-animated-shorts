// "MrBeast: five years of nobody watching": every set lives in one world, far apart, toggled per shot.
// room (0): a teenager's small bedroom (desk + monitor facing the kid, phone on a stack of books, wall clock, a
// corkboard used as a calendar / idea board, a window that goes from night to day, a bed).
// arena (300): a huge challenge stage (giant portrait LED screen, stage, light beams, crowd, falling cash).
// Company / channel names are plain text only (no logos, no real interface).
import * as THREE from "three";
import { M, MP, canvas, put, grp, rbox, cyl, glow, text, rng, rep, ANTON, INTER, rr } from "../look/kit";

export const SETS = { room: new THREE.Vector3(0, 0, 0), arena: new THREE.Vector3(300, 0, 0) };
export type SetName = keyof typeof SETS;
export type Line = [string, number, string?, string?];
const texCache = new Map<string, THREE.Texture>();
const cached = (key: string, make: () => THREE.Texture) => { if (!texCache.has(key)) texCache.set(key, make()); return texCache.get(key)!; };

export const screenTex = (lines: Line[], w = 1024, h = 576, bg = ["#0b1430", "#1d0b2e"], accent = "#e2231a") => cached(JSON.stringify([lines, w, h, bg, accent]), () => canvas(w, h, (g) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,0.04)"; for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2);
  if (accent) { g.fillStyle = accent; g.fillRect(0, h - 18, w, 18); g.fillRect(0, 0, w, 8); }
  const total = lines.reduce((a, l) => a + l[1] * 1.15, 0); let y = h / 2 - total / 2;
  for (const [s, size, col, font] of lines) { y += size * 0.575; text(g, s, w / 2, y, size, col ?? "#ffffff", font ?? ANTON); y += size * 0.575; }
}));

/** corkboard with pinned paper: big text lines on a cream sheet */
export const corkTex = (lines: Line[]) => cached("cork" + JSON.stringify(lines), () => canvas(1024, 560, (g) => {
  g.fillStyle = "#b88a56"; g.fillRect(0, 0, 1024, 560); const r = rng(3); for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${r() < 0.5 ? "90,50,20" : "230,190,140"},${0.25 * r()})`; g.fillRect(r() * 1024, r() * 560, 4, 4); }
  g.save(); g.translate(512, 280); g.rotate(-0.02); g.fillStyle = "#fbf6e8"; g.shadowColor = "rgba(0,0,0,0.35)"; g.shadowBlur = 14; g.fillRect(-400, -220, 800, 440); g.restore();
  g.fillStyle = "#e2231a"; for (const [x, y] of [[140, 80], [880, 80]]) { g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); }
  const total = lines.reduce((a, l) => a + l[1] * 1.15, 0); let y = 280 - total / 2;
  for (const [s, size, col, font] of lines) { y += size * 0.575; text(g, s, 512, y, size, col ?? "#1a1a1a", font ?? ANTON); y += size * 0.575; }
}));

export type Pic = "game" | "count" | "none" | "graph" | "upload";
/** a made-up video page on the monitor: thumbnail area (pic) + title + channel + views */
export const pageTex = (title: string, chan: string, views: string, pic: Pic = "game", k = 0, viewsCol = "#ffffff") => cached(["pg", title, chan, views, pic, k, viewsCol].join("|"), () => canvas(768, 640, (g) => {
  g.fillStyle = "#16161c"; g.fillRect(0, 0, 768, 640);
  g.fillStyle = "#24242c"; g.fillRect(0, 0, 768, 54); g.fillStyle = "#3a3a46"; rr(g, 200, 12, 368, 30, 15); g.fill();
  const X = 34, Y = 74, W = 700, H = 360;
  if (pic === "game") {        // a blocky game world: sky, hills, a little hero, coins
    const sk = g.createLinearGradient(0, Y, 0, Y + H); sk.addColorStop(0, "#5ab0ff"); sk.addColorStop(1, "#c8ecff"); g.fillStyle = sk; g.fillRect(X, Y, W, H);
    g.fillStyle = "#3fae3f"; g.beginPath(); g.moveTo(X, Y + H); for (let x = 0; x <= W; x += 20) g.lineTo(X + x, Y + H - 90 - 40 * Math.sin(x / 90)); g.lineTo(X + W, Y + H); g.fill();
    g.fillStyle = "#7a4a2a"; g.fillRect(X + 480, Y + 150, 30, 120); g.fillStyle = "#2a8a3a"; g.fillRect(X + 445, Y + 100, 100, 70);
    g.fillStyle = "#ffd23a"; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(X + 220 + i * 60, Y + 170 - 10 * Math.sin(k * 6 + i), 14, 0, 7); g.fill(); }
    g.fillStyle = "#e2231a"; g.fillRect(X + 120, Y + 200, 36, 50); g.fillStyle = "#f5cd3c"; g.fillRect(X + 124, Y + 172, 28, 28);
  } else if (pic === "count") { g.fillStyle = "#0e0e14"; g.fillRect(X, Y, W, H); text(g, "COUNTING TO 100,000", X + W / 2, Y + 70, 40, "#ffd23a", INTER); text(g, title, X + W / 2, Y + H / 2 + 30, 170, "#ffffff", ANTON); }
  else if (pic === "graph") { g.fillStyle = "#0e0e14"; g.fillRect(X, Y, W, H); g.strokeStyle = "#555"; g.lineWidth = 4; g.beginPath(); g.moveTo(X + 50, Y + H - 40); g.lineTo(X + W - 30, Y + H - 40); g.stroke(); g.strokeStyle = "#7dff9a"; g.lineWidth = 9; g.beginPath(); for (let x = 0; x <= 1.001; x += 0.02) g.lineTo(X + 50 + x * (W - 90), Y + H - 50 - Math.pow(x, 4) * (H - 90) * k); g.stroke(); }
  else if (pic === "upload") { g.fillStyle = "#0e0e14"; g.fillRect(X, Y, W, H); text(g, "UPLOADING...", X + W / 2, Y + 130, 70, "#ffffff", ANTON); g.fillStyle = "#333"; rr(g, X + 80, Y + 210, W - 160, 44, 22); g.fill(); g.fillStyle = "#e2231a"; rr(g, X + 80, Y + 210, Math.max(44, (W - 160) * k), 44, 22); g.fill(); text(g, `${Math.round(k * 100)}%`, X + W / 2, Y + 300, 44, "#ffd23a", INTER); }
  else { g.fillStyle = "#0e0e14"; g.fillRect(X, Y, W, H); }
  text(g, title === "" ? "" : pic === "count" ? "I COUNTED TO 100,000!" : title, X, Y + H + 46, 40, "#ffffff", INTER, "left");
  g.fillStyle = "#4a6aff"; g.beginPath(); g.arc(X + 22, Y + H + 112, 22, 0, 7); g.fill();
  text(g, chan, X + 56, Y + H + 112, 32, "#cfcfd8", INTER, "left");
  text(g, views, X + W, Y + H + 112, 40, viewsCol, INTER, "right");
}));

/** giant LED screen: race bars (two channels) with u in 0..1, MrBeast overtaking near the end */
export const raceTex = (u: number) => cached("race" + u.toFixed(3), () => canvas(768, 1024, (g) => {
  g.fillStyle = "#08080f"; g.fillRect(0, 0, 768, 1024);
  text(g, "MOST SUBSCRIBED", 384, 120, 96, "#ffffff"); text(g, "JUNE 2024", 384, 215, 62, "#ffd23a");
  const a = 0.55 + 0.42 * u, b = 0.92 + 0.04 * u;            // MrBeast grows past T-Series
  const bars: [string, number, string][] = [["T-SERIES", b, "#8a8aa0"], ["MRBEAST", a, "#2a8aff"]];
  bars.sort((p, q) => q[1] - p[1]).forEach(([n, v, c], i) => { const y = 380 + i * 250; g.fillStyle = c; rr(g, 50, y, 668 * v, 150, 20); g.fill(); text(g, n, 74, y + 75, 70, "#ffffff", ANTON, "left"); if (i === 0 && n === "MRBEAST") text(g, "#1", 384, 860, 160, "#ffd23a"); });
}));
/** giant LED screen: a big number with a label */
export const bigTex = (lines: Line[], bg = "#08080f") => cached("big" + JSON.stringify(lines) + bg, () => canvas(768, 1024, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, 768, 1024); g.fillStyle = "rgba(255,255,255,0.05)"; for (let y = 0; y < 1024; y += 8) g.fillRect(0, y, 768, 3);
  const total = lines.reduce((a, l) => a + l[1] * 1.15, 0); let y = 512 - total / 2;
  for (const [s, size, col, font] of lines) { y += size * 0.575; text(g, s, 384, y, size, col ?? "#ffffff", font ?? ANTON); y += size * 0.575; }
}));

const screenMat = (k = 1.15) => new THREE.MeshStandardMaterial({ color: "#000", emissive: "#ffffff", emissiveIntensity: k, emissiveMap: screenTex([["", 10]]) });

export class World {
  root = new THREE.Group();
  g: Record<SetName, THREE.Group> = {} as Record<SetName, THREE.Group>;
  mon!: THREE.MeshStandardMaterial; cork!: THREE.MeshStandardMaterial; phone!: THREE.MeshStandardMaterial; winMat!: THREE.MeshStandardMaterial;
  hands: THREE.Group[] = []; roomHemi!: THREE.HemisphereLight; roomKey!: THREE.SpotLight; monLight!: THREE.PointLight; sunLight!: THREE.PointLight;
  big!: THREE.MeshStandardMaterial; crowdBody!: THREE.InstancedMesh; crowdHead!: THREE.InstancedMesh; crowdArm!: THREE.InstancedMesh; crowdPos: { x: number; z: number; ph: number }[] = [];
  cash!: THREE.InstancedMesh; beams: THREE.Mesh[] = [];
  constructor() {
    for (const [k, v] of Object.entries(SETS)) { const g = grp(this.root, v.x, v.y, v.z); this.g[k as SetName] = g; }
    this.buildRoom(this.g.room); this.buildArena(this.g.arena);
  }
  show(k: SetName) { (Object.keys(this.g) as SetName[]).forEach((n) => (this.g[n].visible = n === k)); }
  /** 0 = night (dark room lit by the monitor), 1 = day */
  day(u: number) {
    this.winMat.emissive.set(new THREE.Color("#1a2a5a").lerp(new THREE.Color("#cfe8ff"), u)); this.winMat.emissiveIntensity = 0.8 + 0.8 * u;
    this.roomHemi.intensity = 0.18 + 0.5 * u; this.roomKey.intensity = 25 + 55 * u; this.sunLight.intensity = 2 + 22 * u; this.monLight.intensity = 5 - 2.5 * u;
  }
  clock(h: number) { this.hands[0].rotation.z = -(h / 12) * Math.PI * 2; this.hands[1].rotation.z = -h * Math.PI * 2; }

  // ------------------------------------------------------------------ the bedroom
  buildRoom(R: THREE.Group) {
    const carpet = rep(canvas(128, 128, (g) => { g.fillStyle = "#5a6a8a"; g.fillRect(0, 0, 128, 128); const r = rng(4); for (let k = 0; k < 600; k++) { g.fillStyle = `rgba(${r() < 0.5 ? "30,40,60" : "120,130,160"},0.25)`; g.fillRect(r() * 128, r() * 128, 2, 2); } }), 8, 8);
    put(R, new THREE.PlaneGeometry(10, 10), M("#ffffff", 0.95, 0, { map: carpet }), 0, 0, 0, { rx: -Math.PI / 2, cast: false });
    const wall = M("#7fa6c8", 0.9), wall2 = M("#6f94b8", 0.9);
    put(R, new THREE.PlaneGeometry(10, 3.2), wall, 0, 1.6, -3.25, { cast: false });
    put(R, new THREE.PlaneGeometry(10, 3.2), wall, 0, 1.6, 4.2, { ry: Math.PI, cast: false });
    for (const sx of [-1, 1]) put(R, new THREE.PlaneGeometry(10, 3.2), wall2, sx * 3.0, 1.6, 0, { ry: -sx * Math.PI / 2, cast: false });
    put(R, new THREE.PlaneGeometry(10, 10), M("#eef0f4", 0.9), 0, 3.2, 0, { rx: Math.PI / 2, cast: false });
    put(R, new THREE.PlaneGeometry(6, 0.12), M("#f4f4f4", 0.6), 0, 0.06, -3.24, { cast: false });
    // corkboard (calendar / idea board) above the kid, clock to the right, posters
    this.cork = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.85, map: corkTex([["", 10]]), emissive: "#ffffff", emissiveIntensity: 0.12, emissiveMap: corkTex([["", 10]]) });
    put(R, rbox(2.1, 1.18, 0.05, 0.02), M("#6a4a2a", 0.6), 0, 2.15, -3.22); put(R, new THREE.PlaneGeometry(2.0, 1.09), this.cork, 0, 2.15, -3.19, { cast: false });
    const C = grp(R, 1.65, 2.25, -3.2);
    const face = canvas(256, 256, (g) => { g.fillStyle = "#fbfbf6"; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill(); g.fillStyle = "#1a1a1a"; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.beginPath(); g.arc(128 + Math.sin(a) * 100, 128 - Math.cos(a) * 100, k % 3 ? 5 : 10, 0, 7); g.fill(); } });
    put(C, cyl(0.3, 0.3, 0.06, 32), M("#e2231a", 0.4), 0, 0, 0.0, { rx: Math.PI / 2 }); put(C, new THREE.CircleGeometry(0.27, 32), M("#ffffff", 0.5, 0, { map: face }), 0, 0, 0.035, { cast: false });
    for (const [len, wd] of [[0.15, 0.03], [0.23, 0.018]]) { const h = grp(C, 0, 0, 0.045); put(h, rbox(wd, len, 0.01, 0.004), M("#1a1a1a", 0.5), 0, len / 2 - 0.02, 0, { cast: false }); this.hands.push(h); }
    for (const [x, s, c] of [[-1.75, "LEVEL UP", "#8a3ad8"], [-2.4, "GG", "#1aa85a"]] as const) put(R, new THREE.PlaneGeometry(0.7, 0.95), M("#ffffff", 0.7, 0, { map: canvas(350, 475, (g) => { g.fillStyle = c; g.fillRect(0, 0, 350, 475); g.strokeStyle = "#fff"; g.lineWidth = 10; g.strokeRect(14, 14, 322, 447); text(g, s, 175, 240, s.length > 3 ? 70 : 150, "#ffffff"); }) }), x, 1.95, -3.22, { cast: false });
    // window on the left wall
    this.winMat = new THREE.MeshStandardMaterial({ color: "#000", emissive: "#cfe8ff", emissiveIntensity: 1.4 });
    put(R, new THREE.PlaneGeometry(1.3, 1.2), this.winMat, -2.98, 1.85, -1.3, { ry: Math.PI / 2, cast: false });
    for (const [w, h, y, z] of [[0.07, 1.3, 1.85, -1.3], [0.07, 0.07, 1.85, -1.3]] as const) put(R, rbox(0.05, h, w === 0.07 && h === 0.07 ? 1.3 : w, 0.01), M("#f4f4f4", 0.5), -2.96, y, z);
    put(R, rbox(0.08, 1.38, 1.42, 0.01), M("#f4f4f4", 0.5), -2.99, 1.85, -1.3);
    // desk facing the kid (kid sits between desk and back wall, facing the camera)
    const D = grp(R, 0, 0, -1.55);
    put(D, rbox(1.7, 0.05, 0.75, 0.02), M("#f2f2f2", 0.45), 0, 0.74, 0); for (const sx of [-1, 1]) put(D, rbox(0.05, 0.74, 0.7, 0.01), M("#2a2a30", 0.4, 0.5), sx * 0.8, 0.37, 0);
    // monitor: thin bezel, screen faces the kid (-z)
    const Mn = grp(D, -0.4, 0.765, 0.1, Math.PI - 0.6);
    put(Mn, rbox(0.86, 0.56, 0.04, 0.015), M("#111116", 0.4), 0, 0.42, 0); this.mon = screenMat(1.1); this.mon.emissiveMap = pageTex("", "", "", "none");
    put(Mn, new THREE.PlaneGeometry(0.8, 0.5), this.mon, 0, 0.42, 0.021, { cast: false });
    put(Mn, rbox(0.06, 0.16, 0.04, 0.01), M("#222", 0.4), 0, 0.08, -0.03); put(Mn, rbox(0.3, 0.02, 0.18, 0.01), M("#222", 0.4), 0, 0.01, -0.03);
    put(Mn, new THREE.PlaneGeometry(0.2, 0.1), M("#e8e8ee", 0.5, 0, { map: canvas(200, 100, (g) => { g.fillStyle = "#2a2a30"; g.fillRect(0, 0, 200, 100); text(g, "HOMEWORK? LATER.", 100, 50, 18, "#ffd23a", INTER); }) }), 0, 0.42, -0.021, { ry: Math.PI, cast: false });
    // keyboard + mouse on the kid's side, PC tower, a cheap webcam on top, phone on books
    put(D, rbox(0.5, 0.025, 0.16, 0.008), M("#1a1a20", 0.5), -0.05, 0.775, -0.25, { ry: -0.5 }); put(D, rbox(0.06, 0.025, 0.1, 0.02), M("#1a1a20", 0.5), 0.3, 0.775, -0.3);
    put(D, rbox(0.22, 0.48, 0.48, 0.02), M("#1a1a22", 0.4), -1.1, 0.24, 0.0); const led = canvas(8, 8, (g) => { g.fillStyle = "#3a8aff"; g.fillRect(0, 0, 8, 8); }); put(D, new THREE.PlaneGeometry(0.02, 0.4), glow(led, 3), -0.985, 0.24, 0.0, { ry: Math.PI / 2, cast: false });
    
    const B = grp(D, 0.55, 0.765, -0.05, 0.3); ["#e2231a", "#2a6aff", "#1aa85a"].forEach((c, i) => put(B, rbox(0.24, 0.05, 0.17, 0.01), M(c, 0.6), 0.01 * i, 0.025 + i * 0.05, 0));
    const P = grp(B, 0, 0.16, 0, 0); put(P, rbox(0.08, 0.15, 0.012, 0.01), M("#111", 0.3), 0, 0.075, 0, { rx: 0.15 }); this.phone = screenMat(0.9); this.phone.emissiveMap = screenTex([["REC", 120, "#ffffff"]], 256, 480, ["#2a0a0a", "#1a0a0a"], "#e2231a"); put(P, new THREE.PlaneGeometry(0.07, 0.13), this.phone, 0, 0.075, 0.007, { rx: -0.15, cast: false });
    // chair behind the kid
    const Ch = grp(R, 0, 0, -2.25); put(Ch, rbox(0.5, 0.07, 0.48, 0.02), M("#1a1a22", 0.6), 0, 0.46, 0); put(Ch, rbox(0.5, 0.6, 0.06, 0.03), M("#e2231a", 0.5), 0, 0.85, -0.24); put(Ch, cyl(0.03, 0.03, 0.42, 8), M("#333", 0.4, 0.6), 0, 0.22, 0); put(Ch, cyl(0.25, 0.25, 0.03, 5), M("#333", 0.4, 0.6), 0, 0.03, 0);
    // bed on the right, shelf with game boxes on the left
    const Bd = grp(R, 2.15, 0, 0.6); put(Bd, rbox(1.5, 0.35, 2.1, 0.04), M("#3a2a20", 0.6), 0, 0.18, 0); put(Bd, rbox(1.45, 0.16, 2.0, 0.08), M("#f2f2f2", 0.8), 0, 0.42, 0); put(Bd, rbox(1.47, 0.12, 1.4, 0.06), M("#2a8aff", 0.8), 0, 0.5, 0.3); put(Bd, rbox(0.6, 0.12, 0.35, 0.06), M("#ffffff", 0.8), 0, 0.55, -0.75);
    const Sh = grp(R, -2.7, 0, 1.4, Math.PI / 2); for (const y of [0.4, 0.9, 1.4]) put(Sh, rbox(1.2, 0.04, 0.3, 0.01), M("#d8c8a8", 0.6), 0, y, 0); for (const sx of [-1, 1]) put(Sh, rbox(0.04, 1.5, 0.3, 0.01), M("#d8c8a8", 0.6), sx * 0.6, 0.75, 0);
    const r = rng(12), cols = ["#e2231a", "#2a6aff", "#ffd23a", "#1aa85a", "#8a3ad8", "#ff8a20"]; for (const y of [0.4, 0.9]) for (let k = 0; k < 7; k++) put(Sh, rbox(0.08, 0.3, 0.22, 0.01), M(cols[Math.floor(r() * 6)], 0.5), -0.48 + k * 0.14, y + 0.17, 0);
    // lights: soft hemi, key from the front, monitor glow on the kid's face, daylight from the window
    this.roomHemi = new THREE.HemisphereLight("#e8f0ff", "#3a3040", 0.6); R.add(this.roomHemi);
    this.roomKey = new THREE.SpotLight("#fff2e2", 70, 12, 0.85, 0.6, 1.5); this.roomKey.position.set(1.4, 2.9, 2.4); this.roomKey.target.position.set(0, 0.9, -2.0); this.roomKey.castShadow = true; this.roomKey.shadow.mapSize.set(2048, 2048); R.add(this.roomKey, this.roomKey.target);
    this.monLight = new THREE.PointLight("#9ac8ff", 4, 2.5, 2); this.monLight.position.set(-0.1, 1.25, -1.85); R.add(this.monLight);
    this.sunLight = new THREE.PointLight("#cfe4ff", 20, 8, 2); this.sunLight.position.set(-2.6, 1.9, -1.3); R.add(this.sunLight);
  }

  // ------------------------------------------------------------------ the challenge arena
  buildArena(R: THREE.Group) {
    put(R, new THREE.PlaneGeometry(80, 80), MP("#15151c", 0.3, { clearcoat: 0.7 }), 0, 0, 0, { rx: -Math.PI / 2, cast: false });
    put(R, new THREE.CylinderGeometry(30, 30, 30, 48, 1, true), M("#07070c", 0.9, 0, { side: THREE.BackSide }), 0, 15, -4, { cast: false });
    // stage
    put(R, cyl(3.2, 3.3, 0.4, 48), MP("#1c1c26", 0.3, { clearcoat: 1 }), 0, 0.2, -2.5);
    const ring = canvas(8, 8, (g) => { g.fillStyle = "#2a8aff"; g.fillRect(0, 0, 8, 8); }); put(R, new THREE.TorusGeometry(3.25, 0.03, 8, 96), glow(ring, 4), 0, 0.4, -2.5, { rx: Math.PI / 2, cast: false });
    // giant portrait LED screen
    this.big = screenMat(1.25); this.big.emissiveMap = bigTex([["", 10]]);
    put(R, rbox(4.7, 6.1, 0.2, 0.05), M("#0a0a0e", 0.4), 0, 4.15, -7.2); put(R, new THREE.PlaneGeometry(4.5, 5.9), this.big, 0, 4.15, -7.08, { cast: false });
    // side truss towers with lamps
    for (const sx of [-1, 1]) { put(R, rbox(0.3, 7.5, 0.3, 0.02), M("#2a2a30", 0.4, 0.8), sx * 3.2, 3.75, -6.6); for (let k = 0; k < 4; k++) put(R, cyl(0.12, 0.16, 0.2, 16), glow(canvas(8, 8, (g) => { g.fillStyle = "#fff4d8"; g.fillRect(0, 0, 8, 8); }), 5), sx * 3.2, 1.6 + k * 1.7, -6.4, { rx: Math.PI / 2, cast: false }); }
    // light beams (additive cones)
    const beamM = new THREE.MeshBasicMaterial({ color: "#6aa8ff", transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.ConeGeometry(0.9, 12, 24, 1, true), k % 2 ? beamM : beamM.clone()); if (k % 2 === 0) (b.material as THREE.MeshBasicMaterial).color.set("#ff6aa8"); b.position.set(-5 + k * 2, 8, -5); b.geometry.translate(0, -6, 0); R.add(b); this.beams.push(b); }
    // crowd: simple bean people around the front of the stage (instanced, animated per frame)
    const n = 900, rr2 = rng(5);
    const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2, 0.5, 4, 10), M("#ffffff", 0.6), n), head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 14, 10), M("#ffffff", 0.55), n), arm = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.05, 0.42, 3, 6), M("#ffffff", 0.6), n * 2);
    const shirts = ["#e2231a", "#2a6aff", "#ffd23a", "#1aa85a", "#8a3ad8", "#ff8a20", "#f4f4f4", "#2ad8d8"], skins = ["#f1c7a2", "#e8b58f", "#a8714f", "#6a4430", "#f3d1b0"];
    for (let i = 0; i < n; i++) {
      let x = (rr2() - 0.5) * 30, z = 1.2 + rr2() * 16; if (Math.abs(x) < 1.6 && z < 5.5) x = (x < 0 ? -1 : 1) * (1.6 + rr2() * 2);   // keep an aisle for the camera
      if (rr2() < 0.35) { const a = Math.PI * (0.55 + rr2() * 0.9) * (rr2() < 0.5 ? 1 : -1); const d = 4.2 + rr2() * 8; x = Math.sin(a) * d; z = -2.5 - Math.cos(a) * d; if (z < -6.5) z = -6.5 + rr2(); }
      this.crowdPos.push({ x, z, ph: rr2() * 7 }); const sc = skins[Math.floor(rr2() * skins.length)];
      body.setColorAt(i, new THREE.Color(shirts[Math.floor(rr2() * shirts.length)])); head.setColorAt(i, new THREE.Color(sc)); arm.setColorAt(2 * i, new THREE.Color(sc)); arm.setColorAt(2 * i + 1, new THREE.Color(sc));
    }
    for (const m of [body, head, arm]) { m.castShadow = false; R.add(m); }
    this.crowdBody = body; this.crowdHead = head; this.crowdArm = arm;
    // falling cash (instanced green bills)
    const bill = canvas(128, 64, (g) => { g.fillStyle = "#7ac87a"; g.fillRect(0, 0, 128, 64); g.strokeStyle = "#2a6a3a"; g.lineWidth = 5; g.strokeRect(5, 5, 118, 54); g.fillStyle = "#2a6a3a"; g.beginPath(); g.arc(64, 32, 16, 0, 7); g.fill(); text(g, "$", 64, 33, 26, "#bfeabf", ANTON); });
    this.cash = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshStandardMaterial({ map: bill, side: THREE.DoubleSide, roughness: 0.7, emissive: "#ffffff", emissiveMap: bill, emissiveIntensity: 0.25 }), 400); this.cash.count = 0; this.cash.castShadow = false; R.add(this.cash);
    R.add(new THREE.HemisphereLight("#6a7aaa", "#0a0a12", 0.55));
    const key = new THREE.SpotLight("#fff2e6", 260, 22, 0.55, 0.5, 1.5); key.position.set(2.5, 9, 5); key.target.position.set(0, 1, -2.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); R.add(key, key.target);
    const p1 = new THREE.PointLight("#ff4a8a", 60, 16, 2); p1.position.set(-5, 4, -3); const p2 = new THREE.PointLight("#3a8aff", 60, 16, 2); p2.position.set(5, 4, -3); const p3 = new THREE.PointLight("#fff0d8", 40, 18, 2); p3.position.set(0, 5, 6); R.add(p1, p2, p3);
  }
  /** crowd bounce: hype 0 = standing, 1 = jumping with arms up */
  crowdAt(t: number, hype: number) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    this.crowdPos.forEach((p, i) => {
      const j = hype * Math.max(0, Math.sin(t * 7 + p.ph)) * 0.25, y = 0.45 + j, face = Math.atan2(-p.x, -2.5 - p.z) + Math.PI;
      q.setFromEuler(e.set(0, face, 0)); m.compose(V(p.x, y, p.z), q, one); this.crowdBody.setMatrixAt(i, m);
      m.compose(V(p.x, y + 0.6, p.z), q, one); this.crowdHead.setMatrixAt(i, m);
      for (const s of [-1, 1]) { const up = hype * (0.5 + 0.5 * Math.sin(t * 9 + p.ph + s)); q.setFromEuler(e.set(0, face, s * (0.35 + up * 2.4), "YXZ")); const ax = Math.cos(face) * s * 0.24, az = -Math.sin(face) * s * 0.24; m.compose(V(p.x + ax, y + 0.2 + up * 0.25, p.z + az), q, one); this.crowdArm.setMatrixAt(2 * i + (s > 0 ? 1 : 0), m); }
    });
    for (const k of [this.crowdBody, this.crowdHead, this.crowdArm]) k.instanceMatrix.needsUpdate = true;
  }
  cashAt(t: number, t0: number) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), r = rng(21), n = 400; this.cash.count = t > t0 ? n : 0;
    for (let k = 0; k < n; k++) { const x = (r() - 0.5) * 9, z = -5 + r() * 9, sp = 0.8 + r() * 0.8, d = (t - t0) - r() * 3; const y = 9 - d * sp * 2.2; const yy = y < 0.42 ? 0.42 + (Math.abs(x) < 3.2 && z < 0.8 && z > -5.8 ? 0 : -0.4) : y;
      q.setFromEuler(new THREE.Euler(r() * 6 + (y > 0.42 ? t * (2 + r() * 3) : 0), r() * 6, y > 0.42 ? Math.sin(t * 3 + k) : Math.PI / 2)); m.compose(new THREE.Vector3(x + Math.sin(t * 1.5 + k) * 0.3 * (y > 0.42 ? 1 : 0), d < 0 ? -5 : yy, z), q, new THREE.Vector3(1, 1, 1)); this.cash.setMatrixAt(k, m); }
    this.cash.instanceMatrix.needsUpdate = true;
  }
}
