// "Roblox: from a physics class to 138 million players a day", one 60 s short in the reference style (long gliding
// shots, close framing, reacting characters, rim light, glowing screens). 60 fps. Cartoon caricatures; companies named in
// plain text, no logos; blocky players are our own simple design. Facts and sources in projects/roblox-origin60/README.md.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree, useFrame } from "@react-three/fiber";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect } from "postprocessing";
import { N8AOPostPass } from "n8ao";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Toon, Mouth, ArmName, armPts, CharSpec } from "../look/char";
import { rng } from "../look/kit";
import { World, SETS, SetName, screenTex, crtTex, signTex, Line, Blox } from "./sets";
import WORDS from "./words.json";
import TIMING from "./timing.json";

export const RB_FPS = 60;
export const RB_FRAMES = 60 * RB_FPS;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ss = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

// ---------------------------------------------------------------- cast
const P = (o: Partial<CharSpec>): CharSpec => ({ skin: "#f1c7a2", shirt: "#2a2a34", cap: "#000", capLogo: "#000", hair: "#2a1a12", bodyR: 0.21, bodyLen: 0.3, headR: 0.27, legLen: 0.64, hat: "none", shortHair: true, ...o });
const CAST: Record<string, CharSpec> = {
  dave: P({ skin: "#f1c7a2", hair: "#4a3020", shirt: "#2a5aa8" }),
  erik: P({ skin: "#f3d1b0", hair: "#8a6a3a", shirt: "#2a8a5a", glasses: "#1a1a1a" }),
  kid1: P({ skin: "#d9a47e", hair: "#16110e", shirt: "#ffb020", bodyR: 0.16, headR: 0.24, legLen: 0.42, bodyLen: 0.22, hat: "cap", cap: "#e2231a", capLogo: "#ffffff" }),
  kid2: P({ skin: "#f3d1b0", hair: "#c8a060", hairStyle: "bun", shortHair: false, shirt: "#8a3ad8", bodyR: 0.16, headR: 0.24, legLen: 0.42, bodyLen: 0.22 }),
  anchor: P({ skin: "#e8b58f", hair: "#3a2416", hairStyle: "bun", shortHair: false, shirt: "#b8232c", bodyR: 0.19 }),
};

// ---------------------------------------------------------------- acting
// ---------------------------------------------------------------- acting
type Arm = ArmName | "guard" | "phone" | "ear" | "heart" | "behind" | "fist" | "grab" | THREE.Vector3;
type Key = { t: number; L?: Arm; R?: Arm; mouth?: Mouth; yaw?: number; pitch?: number; brow?: number };
const reach = (c: Toon, target: THREE.Vector3, sx: number) => {          // target in WORLD space
  c.root.updateMatrixWorld(true);
  const loc = c.root.worldToLocal(target.clone()), sh = V(sx * c.spec.bodyR * 0.92, c.shoulderY, 0);
  const d = loc.clone().sub(sh); if (d.length() > 0.62) loc.copy(sh).addScaledVector(d.normalize(), 0.62);
  const el = sh.clone().lerp(loc, 0.5).add(V(sx * 0.08, -0.07, 0));
  return [el, loc];
};
const armAt = (c: Toon, a: Arm, sx: number, t: number): THREE.Vector3[] => {
  if (a instanceof THREE.Vector3) return reach(c, a, sx);
  const R = c.spec.bodyR, sh = c.shoulderY, hy = c.head.position.y, hr = c.spec.headR;
  switch (a) {
    case "guard": return [V(sx * (R + 0.08), sh - 0.12, 0.2), V(sx * 0.12, hy - hr * 0.4 + 0.02 * Math.sin(t * 5 + sx), hr + 0.2)];
    case "fist": return [V(sx * (R + 0.1), sh, 0.12), V(sx * (R + 0.06), sh + 0.36 + 0.03 * Math.sin(t * 9), 0.1)];
    case "phone": return [V(sx * (R + 0.06), sh - 0.16, 0.18), V(sx * 0.08, sh + 0.02, R + 0.26)];
    case "ear": return [V(sx * (R + 0.12), sh - 0.08, 0.06), V(sx * (hr + 0.05), hy - 0.02, 0.05)];
    case "heart": return [V(sx * (R + 0.08), sh - 0.14, 0.14), V(sx * 0.06, sh - 0.06, R + 0.06)];
    case "behind": return [V(sx * (R + 0.06), sh - 0.18, -0.12), V(sx * 0.06, sh - 0.3, -R - 0.1)];
    case "grab": return [V(sx * (R + 0.08), sh - 0.02, 0.24), V(sx * 0.16, sh + 0.05 + 0.04 * Math.sin(t * 11 + sx), R + 0.42)];
    default: return armPts(c, a, sx, t);
  }
};
type Opt = { walk?: number; still?: boolean };
const track = (c: Toon, t: number, keys: Key[], o: Opt = {}) => {
  let k = 0; while (k + 1 < keys.length && t >= keys[k + 1].t) k++;
  const cur = keys[k], prev = keys[Math.max(0, k - 1)], u = k === 0 ? 1 : ss(cur.t, cur.t + 0.3, t);
  const L = (n?: Arm) => n ?? "rest";
  const num = (a: number | undefined, b: number | undefined, d = 0) => (a ?? d) + ((b ?? d) - (a ?? d)) * u;
  if (o.walk === undefined && !o.still) { c.root.rotation.y += 0.06 * Math.sin(t * 1.1 + c.spec.headR * 33); c.root.rotation.z += 0.02 * Math.sin(t * 1.7 + c.spec.bodyR * 21); }
  const mix = (a: Arm, b: Arm, sx: number) => { const A = armAt(c, a, sx, t), B = armAt(c, b, sx, t); return A.map((v, i) => v.clone().lerp(B[i], u)); };
  const blinkT = [1.1, 3.7].reduce((b, x) => { const d = Math.abs(((t - x + c.spec.headR * 7) % 4.4 + 4.4) % 4.4); return Math.max(b, 1 - Math.min(1, Math.min(d, 4.4 - d) / 0.08)); }, 0);
  c.pose({
    blink: blinkT, mouth: (u < 0.5 ? prev.mouth : cur.mouth) ?? "flat", brow: num(prev.brow, cur.brow, 0.3),
    headYaw: num(prev.yaw, cur.yaw) + 0.08 * Math.sin(t * 0.9 + c.spec.headR * 50), headPitch: num(prev.pitch, cur.pitch) + 0.035 * Math.sin(t * 1.3 + c.spec.bodyR * 30),
    armL: mix(L(prev.L), L(cur.L), -1), armR: mix(L(prev.R), L(cur.R), 1),
    bob: Math.sin(t * 2.2 + c.spec.headR * 40) * 0.012 + (o.walk !== undefined ? Math.abs(Math.sin(o.walk)) * 0.03 : 0), walk: o.walk,
  });
};


// ---------------------------------------------------------------- shots
type CK = [number, THREE.Vector3, THREE.Vector3, number];
type Ctx = { t: number; W: World; C: Record<string, Toon>; O: THREE.Vector3; place: (k: string, x: number, z: number, ry: number, y?: number) => Toon;
  hold: (c: Toon, k: number, obj: THREE.Object3D) => void; seat: (c: Toon, y: number) => void; head: (k: string) => THREE.Vector3; cam: { pos: THREE.Vector3; look: THREE.Vector3; fov: number } };
type Shot = { a: number; b: number; set: SetName; keys: CK[]; act: (x: Ctx) => void };
const S = (k: number) => (k <= 1 ? 0 : (TIMING as { scenes: Record<string, number[]> }).scenes[String(k)][0] - 0.35);
const w = (text: string, n = 0) => (WORDS as { start: number; text: string }[]).filter((x) => x.text.replace(/[^A-Z0-9]/g, "") === text)[n].start;
const pick = <T,>(t: number, list: [number, T][]) => { let r = list[0][1]; for (const [a, v] of list) if (t >= a) r = v; return r; };
const WB = (lines: Line[]) => screenTex(lines, 1024, 576, ["#ffffff", "#eeeeea"], "#e2231a");
const CHALK = (lines: Line[]) => screenTex(lines, 1024, 430, ["#1f3a2a", "#183022"], "");
const RED = "#ff4a4a", YEL = "#ffd23a", GRN = "#7dff9a";

// ------------- sandbox helpers
const T0 = V(0.8, 0, -3.2), HIT = V(T0.x - 0.95, 0.6, T0.z);
/** block i of the tower, dt seconds after the car hits (deterministic little physics: launch, gravity, bounces) */
const crashBlock = (i: number, p0: THREE.Vector3, dt: number, m: THREE.Mesh) => {
  if (dt <= 0) { m.position.copy(p0); m.rotation.set(0, 0, 0); return; }
  const r = rng(100 + i); const d = p0.clone().sub(HIT); d.y *= 0.25; d.normalize();
  const v = d.multiplyScalar(2.6 + r() * 2.2 - p0.y * 0.15).add(V((r() - 0.3) * 1.2, 1.2 + r() * 2.4, (r() - 0.5) * 2.4));
  const p = p0.clone(), h = 1 / 120; let n = Math.min(Math.floor(dt / h), 600);
  while (n-- > 0) { v.y -= 9.8 * h; p.addScaledVector(v, h); if (p.y < 0.25) { p.y = 0.25; v.y = Math.abs(v.y) * 0.32; v.x *= 0.6; v.z *= 0.6; } }
  m.position.copy(p); const spin = Math.min(dt, 0.9 + r() * 0.5) * (3 + r() * 5); m.rotation.set(spin * (r() - 0.5), spin * (r() - 0.5) * 0.6, spin * (r() - 0.5));
};
const crash = (W: World, t: number, hit: number) => {
  W.tower.forEach((b, i) => crashBlock(i, b.p0, t - hit, b.m));
  const x = t < hit ? lerp(-9, HIT.x - 0.75, Math.min(1, Math.max(0, 1 - (hit - t) / 2.2))) : HIT.x - 0.75 + 0.5 * ss(hit, hit + 0.6, t);
  W.car.position.set(x, t < hit ? 0 : 0.06 * Math.sin(Math.min(1, (t - hit) * 3) * Math.PI), T0.z); W.car.rotation.set(0, 0, t > hit ? -0.12 * Math.sin(Math.min(1, (t - hit) * 2.5) * Math.PI) : 0);
};
const hero = (W: World, i: number, x: number, z: number, ry: number, t: number, o: Parameters<Blox["pose"]>[1] = {}) => { const h = W.heroes[i]; h.root.visible = true; h.root.position.set(x, 0, z); h.root.rotation.set(0, ry, 0); h.pose(t, o); return h; };
const crowd = (W: World, n: number) => W.crowd.forEach((m) => (m.count = n));
const sign = (W: World, s: string, sub = "", bg = "#e2231a") => (W.sbSign.emissiveMap = signTex(s, sub, "#ffffff", bg));

const SHOTS: Shot[] = [
  // 1a. a 1980s computer lab: a science program for school kids
  { a: 0, b: w("HELPED") - 0.25, set: "lab", keys: [[0, V(0.4, 1.7, 3.4), V(0, 1.45, -2.4), 48], [1, V(0.15, 1.4, 1.7), V(0, 1.45, -2.6), 48]],
    act: ({ t, place, W }) => {
      W.board.map = CHALK([["SCIENCE CLASS", 120, "#f4f2ec"], ["1989", 80, YEL]]);
      W.labMons.forEach((m, i) => (m.emissiveMap = crtTex("INTERACTIVE", "PHYSICS", "ramp", Math.round(((t * 40 + i * 30) % 120)))));
      lab(t, place, false);
    } },
  // 1b. ...one of the biggest games on Earth: a crowd of blocky players
  { a: w("HELPED") - 0.25, b: S(2), set: "sandbox", keys: [[0, V(0, 2.2, 4.5), V(0, 2.4, -6), 50], [1, V(0, 5.5, 8.0), V(0, 3.0, -9), 52]],
    act: ({ t, W }) => {
      crowd(W, 700); sign(W, "ONE OF THE BIGGEST", "GAMES ON EARTH");
      hero(W, 0, -0.9, 0.6, 0.2, t, { wave: true }); hero(W, 1, 0.9, 0.4, -0.2, t, { cheer: true, jump: Math.abs(Math.sin(t * 6)) * 0.3 });
    } },
  // 2a. 1989: David Baszucki builds Interactive Physics
  { a: S(2), b: w("SOFTWARE") - 0.3, set: "office", keys: [[0, V(0.3, 1.9, 2.8), V(0.0, 1.6, -3.0), 48], [1, V(0.0, 1.7, 1.7), V(-0.1, 1.5, -3.0), 46]],
    act: ({ t, place, W }) => {
      W.wb.emissiveMap = W.wb.map = pick(t, [[0, WB([["1989", 170, "#e2231a"]])], [w("INTERACTIVE") - 0.1, WB([["INTERACTIVE", 120, "#1a1a1a"], ["PHYSICS", 120, "#e2231a"]])]]);
      W.mon.emissiveMap = crtTex("INTERACTIVE", "PHYSICS", "ramp", Math.round((t * 50) % 120));
      track(place("dave", -0.35, -1.75, -0.35), t, [{ t: 0, L: "rest", R: "rest", mouth: "smile", yaw: -0.5 }, { t: w("BASZUCKI") - 0.1, L: "rest", R: "wave", mouth: "grin", yaw: 0 }, { t: w("INTERACTIVE"), L: "rest", R: "point", mouth: "talk", yaw: -0.6 }]);
    } },
  // 2b. students run experiments on the computer
  { a: w("SOFTWARE") - 0.3, b: S(3), set: "lab", keys: [[0, V(-0.9, 1.45, 2.0), V(0, 1.45, -2.6), 48], [1, V(0.5, 1.4, 1.8), V(0, 1.5, -2.7), 48]],
    act: ({ t, place, W }) => {
      W.board.map = CHALK([["EXPERIMENT:", 90, "#f4f2ec"], ["GRAVITY", 130, YEL]]);
      W.labMons.forEach((m, i) => (m.emissiveMap = crtTex("EXPERIMENT", "GRAVITY", "ramp", Math.round(((t * 40 + i * 30) % 120)))));
      lab(t, place, false);
    } },
  // 3a. but the kids didn't stick to homework
  { a: S(3), b: w("THEY") - 0.25, set: "lab", keys: [[0, V(0.6, 1.45, 1.9), V(0, 1.5, -2.6), 48], [1, V(0.1, 1.4, 1.4), V(0, 1.5, -2.6), 46]],
    act: ({ t, place, W }) => {
      W.board.map = pick(t, [[0, CHALK([["HOMEWORK", 115, "#f4f2ec"]])], [w("HOMEWORK") - 0.1, CHALK([["HOMEWORK", 115, "#f4f2ec"], ["?!", 100, RED]])]]);
      W.labMons.forEach((m) => (m.emissiveMap = crtTex("CRASH!", "", "crash")));
      lab(t, place, true);
    } },
  // 3b. they crashed cars and knocked down towers
  { a: w("THEY") - 0.25, b: S(4), set: "sandbox", keys: [[0, V(-4.5, 1.1, 3.0), V(-0.5, 0.9, -3.2), 46], [0.45, V(-2.6, 1.3, 2.6), V(0.4, 1.0, -3.2), 46], [1, V(-1.0, 2.2, 4.4), V(0.6, 0.8, -3.4), 50]],
    act: ({ t, W }) => {
      crash(W, t, w("TOWERS") - 0.35); sign(W, "CRASH TEST", "JUST FOR FUN", "#2a6aff");
      const fun = t > w("TOWERS"); hero(W, 0, -1.4, -5.4, 0.4, t, { cheer: fun, jump: fun ? Math.abs(Math.sin(t * 7)) * 0.35 : 0 }); hero(W, 2, 2.4, -5.6, -0.5, t, { cheer: fun });
    } },
  // 4a. 2004: Baszucki and Erik Cassel start DynaBlocks
  { a: S(4), b: w("A", 3) - 0.3, set: "office", keys: [[0, V(0.6, 2.0, 2.9), V(0.3, 1.6, -3.0), 48], [0.5, V(0.35, 1.75, 1.8), V(0.3, 1.5, -2.5), 46], [1, V(0.3, 1.6, 1.15), V(0.3, 1.4, -2.0), 46]],
    act: ({ t, place, W }) => {
      W.wb.emissiveMap = W.wb.map = pick(t, [[0, WB([["NOTICED...", 120, "#1a1a1a"]])], [w("2004") - 0.1, WB([["2004", 170, "#e2231a"]])], [w("ERIK") - 0.1, WB([["DAVID BASZUCKI", 90, "#1a1a1a"], ["+", 70, "#e2231a"], ["ERIK CASSEL", 90, "#1a1a1a"]])], [w("DYNABLOCKS") - 0.1, WB([["DYNABLOCKS", 150, "#2a6aff"], ["NEW PROJECT", 70, "#1a1a1a"]])]]);
      W.mon.emissiveMap = crtTex("DYNABLOCKS", "v0.1", "crash");
      track(place("dave", -0.4, -1.55, 0.5), t, [{ t: 0, L: "rest", R: "rest", mouth: "smile", yaw: 0.3, brow: 1 }, { t: w("NOTICED"), L: "rest", R: "point", mouth: "grin", yaw: 0.6 }, { t: w("DYNABLOCKS") - 0.2, L: "point", R: "rest", mouth: "talk", yaw: 0.5 }]);
      track(place("erik", 0.95, -1.5, -0.5), t, [{ t: 0, L: "rest", R: "rest", mouth: "smile", yaw: -0.3 }, { t: w("ERIK"), L: "rest", R: "wave", mouth: "grin" }, { t: w("DYNABLOCKS"), L: "cheer", R: "cheer", mouth: "laugh" }]);
    } },
  // 4b. a world where players could build anything: the house builds itself
  { a: w("A", 3) - 0.3, b: S(5), set: "sandbox", keys: [[0, V(-1.0, 1.6, 2.0), V(-3.0, 1.2, -3.6), 46], [1, V(-1.9, 2.4, 3.4), V(-3.2, 1.4, -3.6), 48]],
    act: ({ t, W }) => {
      const a0 = w("A", 3), n = W.house.length;
      W.house.forEach((b, k) => { const s0 = a0 + (k / n) * 2.0, u = ss(s0, s0 + 0.45, t); b.m.visible = t > s0 - 0.5; b.m.position.copy(b.from).lerp(b.p0, u); b.m.rotation.set((1 - u) * 3, (1 - u) * 2, 0); });
      sign(W, "BUILD ANYTHING", "", "#1aa85a");
      hero(W, 0, -1.9, -2.6, 1.0, t, { build: true }); hero(W, 3, -4.9, -2.4, -0.9, t, { build: t < w("ANYTHING"), cheer: t > w("ANYTHING") + 0.3 });
    } },
  // 5. renamed Roblox: robots + blocks; launched 2006; growth was slow
  { a: S(5), b: S(6), set: "office", keys: [[0, V(0.6, 1.8, 1.9), V(0.6, 1.75, -3.9), 46], [0.5, V(0.4, 1.75, 1.6), V(0.4, 1.6, -3.4), 46], [0.75, V(-1.1, 1.6, 0.6), V(-1.1, 1.15, -2.65), 44], [1, V(-1.4, 1.5, 0.1), V(-1.1, 1.1, -2.65), 42]],
    act: ({ t, place, W }) => {
      W.wb.emissiveMap = W.wb.map = pick(t, [[0, WB([["ROBLOX", 190, "#e2231a"]])], [w("ROBOTS") - 0.1, WB([["ROBOTS", 110, "#1a1a1a"], ["+ BLOCKS", 110, "#2a6aff"], ["= ROBLOX", 120, "#e2231a"]])], [w("2006") - 0.1, WB([["LAUNCH", 110, "#1a1a1a"], ["2006", 170, "#e2231a"]])]]);
      W.mon.emissiveMap = crtTex(t > w("2006") ? "PLAYERS" : "ROBLOX", t > w("2006") ? "GROWTH: SLOW" : "BETA", t > w("2006") ? "graph" : "none", Math.round(ss(w("YEARS"), w("SLOW") + 1.0, t) * 20) / 50);
      const slow = t > w("SLOW") - 0.2;
      track(place("dave", -0.4, -1.55, 0.4), t, [{ t: 0, L: "rest", R: "point", mouth: "talk", yaw: 0.5 }, { t: w("2006"), L: "cheer", R: "cheer", mouth: "laugh" }, { t: w("YEARS"), L: "rest", R: "rest", mouth: "flat", yaw: -0.4 }, { t: w("SLOW") - 0.2, L: "shrug", R: "shrug", mouth: "dazed", brow: 1, yaw: -0.2 }]);
      track(place("erik", 0.95, -1.5, -0.5), t, [{ t: 0, L: "rest", R: "rest", mouth: "smile" }, { t: w("2006"), L: "cheer", R: "cheer", mouth: "grin" }, { t: w("YEARS"), L: "rest", R: "rest", mouth: "flat", yaw: 0.3 }, { t: w("SLOW") - 0.2, L: "hip", R: "rest", mouth: slow ? "flat" : "smile", brow: 1 }]);
    } },
  // 6. the secret: players made the games, and some earned real money
  { a: S(6), b: S(7), set: "sandbox", keys: [[0, V(1.0, 1.6, 2.6), V(2.6, 1.8, -5.0), 46], [0.5, V(0.6, 2.4, 1.6), V(3.2, 2.6, -8.0), 48], [1, V(-0.4, 1.9, 2.6), V(1.6, 1.6, -4.0), 48]],
    act: ({ t, W }) => {
      W.tower.forEach((b) => (b.m.visible = false)); W.signG.position.x = 3.0;
      sign(W, ...pick(t, [[0, ["THE SECRET?", ""] as [string, string]], [w("MADE") - 0.1, ["MADE BY PLAYERS", ""] as [string, string]], [w("MONEY") - 0.15, ["REAL MONEY", "FOR PLAYER CREATORS"] as [string, string]]]), "#8a3ad8");
      // a hero hops along the obstacle course
      const hop = Math.min(6, Math.max(0, (t - S(6) - 0.3) * 1.3)), i = Math.floor(hop), f = hop - i;
      const pt = (k: number) => V(3.2 + Math.sin(k * 1.3) * 1.2, 0.6 + k * 0.45, -5.0 - k * 0.9);
      const a = pt(i), b = pt(Math.min(6, i + 1)), pp = a.clone().lerp(b, f); pp.y += Math.sin(Math.PI * f) * 0.7;
      const h = hero(W, 1, pp.x, pp.z, Math.PI * 0.9, t, { walk: f * 6 }); h.root.position.y = pp.y;
      hero(W, 0, 1.4, -3.2, -0.3, t, { build: t < w("MONEY"), cheer: t > w("MONEY") });
      hero(W, 2, 0.2, -3.8, 0.4, t, { wave: t > w("MADE") });
      // coins pop up around the creators
      const m0 = w("MONEY") - 0.1; W.coins.count = t > m0 ? 80 : 0;
      const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(); const r = rng(9);
      for (let k = 0; k < 80; k++) { const d = t - m0 - r() * 0.8; const x = 1.6 + (r() - 0.5) * 2.6, z = -3.4 + (r() - 0.5) * 2.0; const y = d > 0 ? Math.max(0.1, 0.2 + 5.5 * d - 4.9 * d * d) + 1.2 : -5; q.setFromEuler(new THREE.Euler(Math.PI / 2, t * 4 + k, 0)); M4.compose(V(x, y, z), q, V(1, 1, 1)); W.coins.setMatrixAt(k, M4); }
      W.coins.instanceMatrix.needsUpdate = true;
    } },
  // 7a. 2021: Roblox goes public
  { a: S(7), b: w("TODAY") - 0.3, set: "studio", keys: [[0, V(-1.0, 1.5, 1.2), V(0, 1.7, -3.6), 50], [1, V(0.3, 1.7, 0.6), V(0, 2.3, -5.4), 50]],
    act: ({ t, place, W }) => {
      W.tv.emissiveMap = screenTex(pick(t, [[0, [["2021", 110, YEL], ["ROBLOX", 150, "#ffffff"], ["GOES PUBLIC", 110, RED]]], [w("45BILLION") - 0.15, [["ROBLOX", 120, "#ffffff"], ["VALUED AT ABOUT", 70, "#ffffff"], ["$45 BILLION", 150, GRN]]]]) as Line[]);
      track(place("anchor", 0, -3.25, 0), t, [{ t: 0, L: "rest", R: "point", mouth: "talk", yaw: -0.3 }, { t: w("45BILLION"), L: "shrug", R: "rest", mouth: "o", brow: 1, yaw: 0.3 }]);
    } },
  // 7b. today: ~138 million people play every day
  { a: w("TODAY") - 0.3, b: w("ALL") - 0.3, set: "sandbox", keys: [[0, V(0, 2.0, 3.0), V(0, 2.2, -8), 48], [1, V(0, 9.5, 11.0), V(0, 2.0, -14), 54]],
    act: ({ t, W }) => {
      crowd(W, Math.round(lerp(150, 700, ss(w("TODAY") - 0.3, w("138MILLION") + 0.5, t))));
      sign(W, ...pick(t, [[0, ["TODAY", ""] as [string, string]], [w("138MILLION") - 0.15, ["138 MILLION", "PLAYERS EVERY DAY · Q3 2026"] as [string, string]]]));
      hero(W, 0, -0.8, 0.2, 0.2, t, { cheer: true, jump: Math.abs(Math.sin(t * 6)) * 0.3 }); hero(W, 3, 0.8, 0.0, -0.2, t, { wave: true });
    } },
  // 7c. all because some kids wanted to crash cars
  { a: w("ALL") - 0.3, b: 60, set: "sandbox", keys: [[0, V(-4.2, 1.1, 2.8), V(-0.4, 0.9, -3.2), 46], [0.3, V(-2.6, 1.4, 2.8), V(0.4, 1.0, -3.2), 46], [0.65, V(-1.2, 4.0, 7.5), V(0.4, 1.4, -4.5), 50], [1, V(0, 9.0, 15.0), V(0, 2.4, -8), 52]],
    act: ({ t, W }) => {
      crash(W, t, w("CRASH") + 0.15); crowd(W, 700);
      sign(W, ...pick(t, [[0, ["CRASH TEST", "JUST FOR FUN"] as [string, string]], [w("CRASH") + 1.6, ["BUILT BY PLAYERS", "SINCE 2006"] as [string, string]]]), "#2a6aff");
      const fun = t > w("CRASH") + 0.2;
      hero(W, 0, -1.4, -5.4, 0.4, t, { cheer: fun, jump: fun ? Math.abs(Math.sin(t * 7)) * 0.35 : 0 }); hero(W, 2, 2.4, -5.6, -0.5, t, { cheer: fun }); hero(W, 1, -2.8, -4.4, 0.6, t, { wave: fun });
    } },
];
/** the lab: two kids behind the computer (which faces them), side computers + chalkboard visible */
function lab(t: number, place: Ctx["place"], naughty: boolean) {
  const k1 = place("kid1", -0.8, -2.2, 0.3), k2 = place("kid2", 0.8, -2.2, -0.3);
  if (!naughty) {
    track(k1, t, [{ t: 0, L: "counter", R: "counter", mouth: "smile", pitch: 0.0, yaw: 0.3 }, { t: 7, L: "counter", R: "point", mouth: "talk", pitch: 0.0 }]);
    track(k2, t, [{ t: 0, L: "rest", R: "rest", mouth: "smile", pitch: 0.0, yaw: -0.3 }, { t: 8, L: "rest", R: "rest", mouth: "o", pitch: 0.0, yaw: -0.4 }]);
  } else {
    track(k1, t, [{ t: 0, L: "counter", R: "counter", mouth: "flat", pitch: 0.0, yaw: 0.3 }, { t: w("HOMEWORK") - 0.3, L: "counter", R: "counter", mouth: "grin", brow: 1, yaw: -0.3 }]);
    track(k2, t, [{ t: 0, L: "rest", R: "rest", mouth: "smile", yaw: -0.3 }, { t: w("HOMEWORK") - 0.3, L: "rest", R: "point", mouth: "laugh", yaw: 0.5 }]);
  }
}
let C_: Record<string, Toon> = {};
let head: (k: string) => THREE.Vector3 = () => new THREE.Vector3();
void C_; void head;

const shotCam = (s: Shot, t: number, cv: Map<Shot, { p: THREE.CatmullRomCurve3; l: THREE.CatmullRomCurve3 }>) => {
  if (!cv.has(s)) { const ext = (i: number) => s.keys.map((k) => k[i] as THREE.Vector3); cv.set(s, { p: new THREE.CatmullRomCurve3(ext(1), false, "centripetal"), l: new THREE.CatmullRomCurve3(ext(2), false, "centripetal") }); }
  const c = cv.get(s)!, K = s.keys;
  const g = Math.min(1, Math.max(0, (t - s.a) / (s.b - s.a))), w = g * g * (3 - 2 * g) * 0.08 + g * 0.92;
  let i = 0; while (i + 2 < K.length && w >= K[i + 1][0]) i++;
  const fr = Math.min(1, Math.max(0, (w - K[i][0]) / (K[i + 1][0] - K[i][0]))), u = (i + fr) / (K.length - 1);
  const o = SETS[s.set];
  return { pos: c.p.getPoint(u).add(o), look: c.l.getPoint(u).add(o), fov: K[i][3] + (K[i + 1][3] - K[i][3]) * fr };
};

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const { gl, scene, camera, size } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const S = useMemo(() => {
    gl.toneMapping = THREE.NoToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
    scene.background = new THREE.Color("#07080d");
    const W = new World(); scene.add(W.root);
    const C: Record<string, Toon> = {}; for (const k of Object.keys(CAST)) C[k] = new Toon(W.root, CAST[k], 0, 0, 0);
    const rim = new THREE.DirectionalLight("#7fb6ff", 2.6), rim2 = new THREE.DirectionalLight("#ff9a5a", 1.6); scene.add(rim, rim.target, rim2, rim2.target);
    return { W, C, rim, rim2, curves: new Map() };
  }, [gl, scene]);
  const fx = useMemo(() => {
    const composer = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    composer.addPass(new RenderPass(scene, cam));
    const ao = new N8AOPostPass(scene, cam, size.width, size.height);
    Object.assign(ao.configuration, { aoRadius: 0.5, distanceFalloff: 1.0, intensity: 2.0, halfRes: true, aoSamples: 16, denoiseSamples: 8, denoiseRadius: 12, gammaCorrection: false });
    composer.addPass(ao);
    composer.addPass(new EffectPass(cam, new BloomEffect({ intensity: 0.9, luminanceThreshold: 1.1, luminanceSmoothing: 0.3, mipmapBlur: true, radius: 0.7 }), new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }), new VignetteEffect({ darkness: 0.55, offset: 0.28 })));
    composer.setSize(size.width, size.height);
    return { composer };
  }, [gl, scene, cam, size.width, size.height]);
  useEffect(() => () => fx.composer.dispose(), [fx]);

  const s = SHOTS.find((x) => t >= x.a && t < x.b) ?? SHOTS[SHOTS.length - 1];
  const { W, C } = S; const O = SETS[s.set]; C_ = C;
  W.show(s.set);
  Object.values(C).forEach((c) => { c.root.visible = false; c.held.forEach((h) => h?.parent?.remove(h)); c.held = [null, null]; c.legs.forEach((l) => (l.rotation.x = 0)); c.root.rotation.set(0, 0, 0); });
  W.signG.position.x = 0; W.tower.forEach((b) => { b.m.visible = true; b.m.position.copy(b.p0); b.m.rotation.set(0, 0, 0); }); W.car.position.set(-30, 0, -3.2); W.house.forEach((b) => { b.m.visible = true; b.m.position.copy(b.p0); b.m.rotation.set(0, 0, 0); }); W.coins.count = 0; W.crowd.forEach((m) => (m.count = 0)); W.heroes.forEach((h) => (h.root.visible = false));
  const place = (k: string, x: number, z: number, ry: number, y = 0) => { const c = C[k]; c.root.visible = true; c.root.position.set(O.x + x, O.y + y, O.z + z); c.root.rotation.set(0, ry, 0); c.root.updateMatrixWorld(true); return c; };
  const hold = (c: Toon, k: number, obj: THREE.Object3D) => { c.held[k] = obj; c.root.add(obj); obj.visible = true; };
  const seat = (c: Toon, y: number) => { c.root.position.y = O.y + y - c.spec.legLen; c.legs.forEach((l) => (l.rotation.x = -Math.PI / 2)); };
  head = (k: string) => { C[k].root.updateMatrixWorld(true); return C[k].head.getWorldPosition(new THREE.Vector3()); };
  const camState = shotCam(s, t, S.curves);
  s.act({ t, W, C, O, place, hold, seat, head, cam: camState });
  Object.values(C).forEach((c) => c.held.forEach((h, k) => {
    if (!h) return; h.position.copy(c.hands[k].position); h.position.y += 0.02;
    h.rotation.set(-0.3, 0, 0); h.position.z += 0.03;
  }));
  cam.fov = camState.fov; cam.near = 0.03; cam.far = 400; cam.position.copy(camState.pos); cam.lookAt(camState.look); cam.updateProjectionMatrix();
  const sky = W.g.sandbox.getObjectByName("sky"); if (sky) sky.position.copy(cam.position).sub(SETS.sandbox);
  const back = camState.look.clone().sub(camState.pos).setY(0).normalize();
  S.rim.position.copy(camState.look).addScaledVector(back, 8).add(V(0, 5, 0)); S.rim.target.position.copy(camState.look);
  S.rim2.position.copy(camState.look).addScaledVector(back, 6).add(V(back.z * 5, 2.5, -back.x * 5)); S.rim2.target.position.copy(camState.look);
  // overlap check (characters vs characters, camera vs heads) -> console warnings in the stills log
  const vis = Object.entries(C).filter(([, ch]) => ch.root.visible);
  for (let i = 0; i < vis.length; i++) {
    const [ka, a] = vis[i];
    for (let j = i + 1; j < vis.length; j++) { const [kb, b] = vis[j]; const d = Math.hypot(a.root.position.x - b.root.position.x, a.root.position.z - b.root.position.z); if (d < a.spec.bodyR + b.spec.bodyR + 0.05 && Math.abs(a.root.position.y - b.root.position.y) < 0.8) console.warn(`OVERLAP t=${t.toFixed(2)} ${ka}~${kb}`); }
    const hp = new THREE.Vector3(); a.head.getWorldPosition(hp); if (hp.distanceTo(cam.position) < a.spec.headR + 0.2) console.warn(`OVERLAP t=${t.toFixed(2)} camera~${ka}`);
  }
  useFrame(() => { fx.composer.render(); }, 1);
  return null;
};

const useFonts = () => {
  const [ok, setOk] = useState(false);
  const [h] = useState(() => delayRender("fonts"));
  useEffect(() => {
    const faces = [new FontFace("Anton", `url(${staticFile("fonts/anton-latin-400-normal.woff2")})`),
      new FontFace("Inter", `url(${staticFile("fonts/inter-latin-800-normal.woff2")})`, { weight: "800" }),
      new FontFace("Inter", `url(${staticFile("fonts/inter-latin-400-normal.woff2")})`, { weight: "400" })];
    Promise.all(faces.map((x) => x.load())).then((fs) => { fs.forEach((x) => (document.fonts as unknown as { add: (f: FontFace) => void }).add(x)); setOk(true); continueRender(h); });
  }, [h]);
  return ok;
};

type Word = { start: number; end: number; text: string; emph?: boolean };
const PROPER = ["ROBLOX", "DAVID", "BASZUCKI", "INTERACTIVE", "PHYSICS", "ERIK", "CASSEL", "DYNABLOCKS", "EARTH"];
const showW = (s: string) => (s.startsWith("$") || /^[0-9]/.test(s) ? s.replace("BILLION", "billion").replace("MILLION", "million") : PROPER.includes(s) ? s[0] + s.slice(1).toLowerCase() : s.toLowerCase());
const Captions: React.FC<{ t: number; list: Word[] }> = ({ t, list }) => {
  let cur: Word | null = null;
  for (let i = 0; i < list.length; i++) { const x = list[i], n = list[i + 1]; if (t >= x.start - 0.03 && t < (n ? Math.min(n.start, x.end + 0.45) : x.end + 0.6)) { cur = x; break; } }
  const age = cur ? t - cur.start : 0, e = Math.min(1, Math.max(0, age / 0.12));
  return (
    <>
      {cur && (
        <div style={{ position: "absolute", top: 1160, left: 0, right: 0, textAlign: "center", opacity: 0.4 + 0.6 * e, transform: `scale(${0.85 + 0.15 * e}) translateY(${(1 - e) * 14}px)` }}>
          <span style={{ fontFamily: "Inter, Arial, sans-serif", fontWeight: 800, fontSize: 96, color: cur.emph ? "#ffd23a" : "#ffffff", WebkitTextStroke: "12px #0d0b10", paintOrder: "stroke fill", textShadow: "0 4px 10px rgba(0,0,0,0.55)" }}>{showW(cur.text)}</span>
        </div>
      )}
      <div style={{ position: "absolute", bottom: 30, left: 45, right: 45, textAlign: "center", fontFamily: "Inter, Arial, sans-serif", fontWeight: 400, fontSize: 19, lineHeight: 1.35, color: "rgba(255,255,255,0.8)", textShadow: "0 1px 3px rgba(0,0,0,0.9)" }}>
        Cartoon recreation · sources: TechCrunch, Stanford Magazine, Bloomberg, CNBC, Roblox Q3 2026 results
      </div>
    </>
  );
};
export const RbShort: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fonts = useFonts();
  if (!fonts) return null;
  return (
    <AbsoluteFill style={{ background: "#07080d" }}>
      <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 50, near: 0.03, far: 400 }}>
        <Inner />
      </ThreeCanvas>
      <Captions t={f / fps} list={WORDS as Word[]} />
      <Audio src={staticFile("rbx/mix.wav")} />
    </AbsoluteFill>
  );
};
