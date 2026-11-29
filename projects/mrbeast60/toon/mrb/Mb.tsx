// "MrBeast: five years of nobody watching", one 60 s short in the reference style (gliding shots, close framing,
// reacting characters, rim light, glowing screens). 60 fps. Cartoon caricature; names in plain text, no logos, no real
// website interface. Facts and sources in projects/mrbeast60/README.md.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree, useFrame } from "@react-three/fiber";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect } from "postprocessing";
import { N8AOPostPass } from "n8ao";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Toon, Mouth, ArmName, armPts, CharSpec } from "../look/char";
import { INTER } from "../look/kit";
import { World, SETS, SetName, pageTex, corkTex, bigTex, raceTex, Line, Pic } from "./sets";
import WORDS from "./words.json";
import TIMING from "./timing.json";

export const MB_FPS = 60;
export const MB_FRAMES = 60 * MB_FPS;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ss = (a: number, b: number, t: number) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };

// ---------------------------------------------------------------- cast
const P = (o: Partial<CharSpec>): CharSpec => ({ skin: "#f1c7a2", shirt: "#2a2a34", cap: "#000", capLogo: "#000", hair: "#2a1a12", bodyR: 0.21, bodyLen: 0.3, headR: 0.27, legLen: 0.64, hat: "none", shortHair: true, ...o });
const CAST: Record<string, CharSpec> = {
  kid: P({ skin: "#f3d1b0", hair: "#5a3a22", shirt: "#2a8aff", bodyR: 0.17, headR: 0.25, legLen: 0.44, bodyLen: 0.24 }),
  jimmy: P({ skin: "#f3d1b0", hair: "#5a3a22", shirt: "#2a8aff", bodyR: 0.22, legLen: 0.66 }),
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
  seat: (c: Toon, y: number) => void };
type Shot = { a: number; b: number; set: SetName; keys: CK[]; act: (x: Ctx) => void };
const S = (k: number) => (k <= 1 ? 0 : (TIMING as { scenes: Record<string, number[]> }).scenes[String(k)][0] - 0.35);
const w = (text: string, n = 0) => (WORDS as { start: number; text: string }[]).filter((x) => x.text.replace(/[^A-Z0-9]/g, "") === text)[n].start;
const pick = <T,>(t: number, list: [number, T][]) => { let r = list[0][1]; for (const [a, v] of list) if (t >= a) r = v; return r; };
const YEL = "#ffd23a", RED = "#e2231a", BLU = "#2a6aff", GRN = "#7dff9a";
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

// ------------- room helpers: the kid sits between the desk and the back wall, turned toward the monitor (left of him)
const KX = 0.25, KZ = -2.25, KRY = -0.5;
type KK = { t: number; L?: Arm; R?: Arm; mouth?: Mouth; yaw?: number; pitch?: number; brow?: number };
const kid = (x: Ctx, keys: KK[]) => { const c = x.place("kid", KX, KZ, KRY); x.seat(c, 0.5); track(c, x.t, keys as Key[], { still: true }); x.seat(c, 0.5); return c; };
const typing: KK = { t: 0, L: "counter", R: "counter", mouth: "flat", yaw: 0, pitch: 0.1 };
// camera presets (room-local)
const FRONT: CK[] = [[0, V(0.7, 1.35, 0.9), V(0.15, 1.25, -2.3), 42], [1, V(0.6, 1.3, 0.2), V(0.15, 1.25, -2.3), 40]];
const OVER = (z0 = -2.95, z1 = -2.75): CK[] => [[0, V(-0.05, 1.42, z0 - 0.15), V(-0.45, 1.02, -1.4), 56], [1, V(-0.1, 1.38, z1 - 0.15), V(-0.45, 1.0, -1.4), 53]];
const page = (W: World, title: string, views: string, pic: Pic = "game", k = 0, col = "#ffffff") => (W.mon.emissiveMap = pageTex(title, "MrBeast6000", views, pic, k, col));
const cork = (W: World, lines: Line[]) => (W.cork.map = W.cork.emissiveMap = corkTex(lines));
// ------------- arena helpers
const star = (x: Ctx, keys: KK[]) => track(x.place("jimmy", 0, -2.5, 0, 0.4), x.t, keys as Key[]);
const big = (W: World, lines: Line[]) => (W.big.emissiveMap = bigTex(lines));

const SHOTS: Shot[] = [
  // 1a. the most subscribed YouTuber on Earth: a giant stage, a roaring crowd
  { a: 0, b: w("STARTED") - 0.2, set: "arena", keys: [[0, V(0, 2.3, 5.4), V(0, 3.2, -6), 50], [1, V(0, 1.9, 2.2), V(0, 2.1, -3), 44]],
    act: (x) => { const { t, W } = x; W.crowdAt(t, 1); W.cashAt(t, -2); big(W, [["MOST", 150, "#ffffff"], ["SUBSCRIBED", 120, YEL], ["ON EARTH", 110, "#ffffff"]]);
      star(x, [{ t: 0, L: "cheer", R: "cheer", mouth: "laugh" }]); } },
  // 1b. ...started as a 13-year-old in his bedroom
  { a: w("STARTED") - 0.2, b: w("NOBODY") - 0.25, set: "room", keys: FRONT,
    act: (x) => { const { t, W } = x; W.day(0.15); W.clock(t * 0.02 + 9); page(W, "my gaming video", "0 views"); cork(W, [["AGE 13", 150, RED]]);
      kid(x, [{ ...typing, mouth: "smile" }, { t: w("THIRTEEN"), L: "counter", R: "wave", mouth: "grin", yaw: 0.6 }]); } },
  // 1c. ...that nobody watched: 0 views
  { a: w("NOBODY") - 0.25, b: w("THIS") - 0.25, set: "room", keys: OVER(),
    act: (x) => { const { t, W } = x; W.day(0.15); page(W, "my gaming video", "0 views", "game", 0, RED); cork(W, [["AGE 13", 150, RED]]); kid(x, [{ ...typing }, { t: w("WATCHED"), L: "shrug", R: "shrug", mouth: "flat", brow: 1, pitch: 0.1 }]); } },
  // 1d. this is how MrBeast was made
  { a: w("THIS") - 0.25, b: S(2), set: "room", keys: [[0, V(0.3, 1.5, 0.6), V(0.05, 2.0, -3.2), 44], [1, V(0.2, 1.7, -0.3), V(0.0, 2.1, -3.2), 42]],
    act: (x) => { const { W } = x; W.day(0.15); cork(W, [["HOW", 90, "#1a1a1a"], ["MRBEAST", 150, RED], ["WAS MADE", 90, "#1a1a1a"]]); kid(x, [{ t: 0, L: "point", R: "rest", mouth: "grin", yaw: 0.5, pitch: -0.3 }]); } },
  // 2a. 2012: Jimmy Donaldson, first video
  { a: S(2), b: w("MRBEAST6000") - 0.3, set: "room", keys: [[0, V(-0.6, 1.4, 0.8), V(0.1, 1.5, -2.6), 44], [1, V(0.2, 1.35, 0.1), V(0.15, 1.45, -2.6), 42]],
    act: (x) => { const { t, W } = x; W.day(0.7); W.clock(10 + t * 0.03); page(W, "MY FIRST VIDEO", "0 views");
      cork(W, pick(t, [[0, [["2012", 190, RED]] as Line[]], [w("JIMMY") - 0.1, [["JIMMY", 120, "#1a1a1a"], ["DONALDSON", 120, BLU], ["AGE 13", 70, RED]] as Line[]]]));
      kid(x, [{ t: 0, L: "counter", R: "counter", mouth: "smile", yaw: -0.2 }, { t: w("JIMMY") - 0.1, L: "rest", R: "wave", mouth: "grin", yaw: 0.6 }, { t: w("UPLOADED"), L: "counter", R: "point", mouth: "talk", yaw: -0.3 }]); } },
  // 2b. ...as MrBeast6000
  { a: w("MRBEAST6000") - 0.3, b: w("GAMING") - 0.25, set: "room", keys: OVER(-3.0, -2.7),
    act: (x) => { const { W } = x; W.day(0.7); page(W, "MY FIRST VIDEO", "0 views"); kid(x, [{ ...typing, mouth: "grin" }]); } },
  // 2c. gaming videos, a cheap setup (a phone on a stack of books), almost no views
  { a: w("GAMING") - 0.25, b: S(3), set: "room", keys: [[0, V(-0.15, 1.45, -2.9), V(-0.42, 1.2, -1.45), 44], [0.35, V(1.3, 1.1, -0.6), V(0.55, 0.95, -1.6), 36], [0.62, V(0.9, 1.05, -0.4), V(0.45, 1.0, -1.7), 36], [1, V(0.9, 1.35, 0.5), V(0.2, 1.2, -2.2), 42]],
    act: (x) => { const { t, W } = x; W.day(0.7); page(W, "EPIC GAMING #7", t > w("ALMOST") ? "4 views" : "2 views", "game", t, t > w("ALMOST") ? RED : "#ffffff"); cork(W, [["2012", 190, RED]]);
      kid(x, [{ ...typing, mouth: "smile" }, { t: w("ALMOST"), L: "shrug", R: "shrug", mouth: "dazed", brow: 1, yaw: 0.5 }]); } },
  // 3a. for five years he studied what made people click (calendar flips, clock races, night and day)
  { a: S(3), b: w("MOST", 1) - 0.25, set: "room", keys: [[0, V(-0.5, 1.6, 1.3), V(0.0, 1.7, -3.0), 44], [1, V(0.3, 1.5, 0.4), V(0.1, 1.55, -3.0), 42]],
    act: (x) => { const { t, W } = x; const yr = 2012 + Math.min(4, Math.floor(ss(S(3) + 0.2, w("STUDIED") - 0.05, t) * 4.999));
      W.day(0.5 + 0.5 * Math.sin(t * 9)); W.clock(t * 6);
      cork(W, t < w("STUDIED") ? [[String(yr), 190, RED]] : [["WHAT MAKES", 100, "#1a1a1a"], ["PEOPLE CLICK?", 110, BLU]]);
      page(W, ["TITLES?", "THUMBNAILS?", "RETENTION?", "IDEAS?"][Math.floor(t * 2.5) % 4], `${Math.floor(t * 7) % 40} views`, "graph", 0.2);
      kid(x, [{ ...typing }, { t: w("STUDIED"), L: "counter", R: "point", mouth: "talk", yaw: -0.2 }]); } },
  // 3b. most people would have quit
  { a: w("MOST", 1) - 0.25, b: S(4), set: "room", keys: [[0, V(0.55, 1.3, -0.6), V(0.2, 1.25, -2.25), 40], [1, V(0.45, 1.28, -1.0), V(0.22, 1.25, -2.25), 38]],
    act: (x) => { const { t, W } = x; W.day(0); W.clock(2.5 + t * 0.01); page(W, "VIDEO #312", "6 views", "graph", 0.1, RED); cork(W, [["2016", 190, RED]]);
      kid(x, [{ t: 0, L: "shrug", R: "shrug", mouth: "dazed", brow: 1, pitch: 0.2, yaw: 0.3 }, { t: w("QUIT") + 0.15, L: "fist", R: "counter", mouth: "flat", brow: 0, pitch: 0, yaw: 0.2 }]); } },
  // 4a. January 2017: something ridiculous
  { a: S(4), b: w("COUNTED") - 0.25, set: "room", keys: [[0, V(0.9, 1.4, 1.1), V(0.1, 1.45, -2.6), 44], [0.6, V(0.6, 1.35, 0.2), V(0.15, 1.45, -2.6), 42], [1, V(0.5, 1.3, -0.4), V(0.2, 1.35, -2.4), 40]],
    act: (x) => { const { t, W } = x; W.day(0.75); W.clock(11 + t * 0.03); page(W, "NEW IDEA...", "", "none");
      cork(W, pick(t, [[0, [["JANUARY", 110, "#1a1a1a"], ["2017", 180, RED]] as Line[]], [w("RIDICULOUS") - 0.1, [["COUNT TO", 110, "#1a1a1a"], ["100,000 ?!", 150, RED]] as Line[]]]));
      kid(x, [{ ...typing }, { t: w("TRIED") - 0.1, L: "rest", R: "raise", mouth: "o", brow: 1, yaw: 0.4 }, { t: w("RIDICULOUS"), L: "cheer", R: "point", mouth: "laugh", yaw: 0.6 }]); } },
  // 4b. he counted to 100,000 on camera (the number races up on the monitor)
  { a: w("COUNTED") - 0.25, b: w("CAMERA") - 0.2, set: "room", keys: OVER(-2.95, -2.65),
    act: (x) => { const { t, W } = x; W.day(0.75); const n = 1 + Math.pow(ss(w("COUNTED") - 0.2, S(5), t), 1.6) * 99999; page(W, fmt(n), "LIVE", "count", 0, RED); kid(x, [{ t: 0, L: "rest", R: "rest", mouth: "talk", yaw: 0, pitch: 0 }]); } },
  // 4c. ...for over forty hours: days and nights fly by, he's exhausted
  { a: w("CAMERA") - 0.2, b: S(5), set: "room", keys: [[0, V(0.9, 1.35, 0.3), V(0.3, 1.2, -2.2), 40], [1, V(0.7, 1.3, -0.5), V(0.25, 1.25, -2.25), 38]],
    act: (x) => { const { t, W } = x; W.day(0.5 + 0.5 * Math.sin(t * 5)); W.clock(t * 8); page(W, "", "", "none");
      cork(W, pick(t, [[0, [["COUNTING...", 120, "#1a1a1a"]] as Line[]], [w("40HOURS") - 0.1, [["40+", 160, RED], ["HOURS", 120, "#1a1a1a"]] as Line[]]]));
      kid(x, [{ t: 0, L: "rest", R: "rest", mouth: "talk", yaw: 0.5 }, { t: w("40HOURS"), L: "rest", R: "rest", mouth: "dazed", brow: 1, pitch: 0.25, yaw: 0.5 }]); } },
  // 5a. five million views in five days
  { a: S(5), b: w("BIGGER") - 0.25, set: "room", keys: OVER(-3.0, -2.8),
    act: (x) => { const { t, W } = x; W.day(0.75); const k = ss(S(5) + 0.1, w("DAYS"), t); page(W, "I COUNTED TO 100,000!", `${fmt(5000000 * k)} views`, "graph", k, k > 0.98 ? YEL : "#ffffff");
      kid(x, [{ t: 0, L: "rest", R: "rest", mouth: "o", yaw: 0, brow: 1 }, { t: w("5MILLION") + 0.4, L: "cheer", R: "cheer", mouth: "laugh", yaw: 0.2 }]); } },
  // 5b. so he went bigger: giving away money, huge challenges
  { a: w("BIGGER") - 0.25, b: S(6), set: "arena", keys: [[0, V(1.2, 1.2, 1.6), V(0, 1.6, -2.5), 42], [0.5, V(0.0, 1.5, 1.8), V(0, 1.9, -2.5), 46], [1, V(-1.0, 2.6, 4.0), V(0, 2.6, -4), 50]],
    act: (x) => { const { t, W } = x; W.crowdAt(t, t > w("MONEY") ? 1 : 0.4); W.cashAt(t, w("MONEY") - 0.5);
      big(W, pick(t, [[0, [["GO", 170, "#ffffff"], ["BIGGER", 170, YEL]] as Line[]], [w("GIVING") - 0.1, [["GIVING", 130, "#ffffff"], ["AWAY", 130, "#ffffff"], ["MONEY", 170, GRN]] as Line[]], [w("CHALLENGES") - 0.1, [["HUGE", 170, "#ffffff"], ["CHALLENGES", 130, RED]] as Line[]]]));
      star(x, [{ t: 0, L: "rest", R: "point", mouth: "talk", yaw: 0 }, { t: w("MONEY"), L: "cheer", R: "cheer", mouth: "laugh" }, { t: w("CHALLENGES"), L: "hip", R: "point", mouth: "grin", yaw: -0.3 }]); } },
  // 6a. June 2024: he passes T-Series (race bars on the giant screen)
  { a: S(6), b: w("TODAY") - 0.3, set: "arena", keys: [[0, V(0, 1.9, 4.6), V(0, 4.0, -7), 48], [0.55, V(0.2, 2.2, 3.2), V(0, 4.1, -7), 50], [1, V(0.3, 1.8, 2.2), V(0, 2.4, -4), 48]],
    act: (x) => { const { t, W } = x; const u = ss(w("PASSED") - 0.4, w("TSERIES") + 0.7, t); W.crowdAt(t, t > w("TSERIES") + 0.5 ? 1 : 0.2); W.big.emissiveMap = raceTex(Math.round(u * 120) / 120);
      star(x, [{ t: 0, L: "rest", R: "rest", mouth: "smile", yaw: 0 }, { t: w("TSERIES") + 0.5, L: "cheer", R: "cheer", mouth: "laugh" }]); } },
  // 6b. today: over 528 million subscribers
  { a: w("TODAY") - 0.3, b: S(7), set: "arena", keys: [[0, V(-0.8, 1.6, 2.4), V(0, 2.6, -6), 46], [1, V(0, 3.4, 6.0), V(0, 3.6, -6), 50]],
    act: (x) => { const { t, W } = x; W.crowdAt(t, 1); W.cashAt(t, w("TODAY") - 2.5); const n = 500e6 + 28e6 * ss(w("TODAY"), w("528MILLION") + 0.3, t);
      big(W, [["TODAY", 100, "#ffffff"], [`${Math.floor(n / 1e6)},${String(Math.floor(n / 1e3) % 1000).padStart(3, "0")},${String(Math.floor(n) % 1000).padStart(3, "0")}`, 96, YEL], ["SUBSCRIBERS", 100, "#ffffff"], ["NOV 2026", 60, "#9aa0b8", INTER]]);
      star(x, [{ t: 0, L: "cheer", R: "cheer", mouth: "laugh" }]); } },
  // 7a. the secret? he never stopped uploading
  { a: S(7), b: w("FIVE", 2) - 0.25, set: "room", keys: OVER(-2.95, -2.7),
    act: (x) => { const { t, W } = x; W.day(0.3); page(W, "VIDEO #1", "", "upload", ss(w("NEVER"), w("FIVE", 2) - 0.3, t)); cork(W, [["NEVER STOP", 120, "#1a1a1a"], ["UPLOADING", 130, RED]]); kid(x, [{ ...typing, mouth: "grin" }]); } },
  // 7b. five years of nobody watching (alone at night, the clock spinning)
  { a: w("FIVE", 2) - 0.25, b: w("THEN", 1) - 0.2, set: "room", keys: [[0, V(-0.4, 1.7, 1.2), V(0.1, 1.5, -2.6), 46], [1, V(0.2, 1.45, 0.0), V(0.2, 1.35, -2.4), 42]],
    act: (x) => { const { t, W } = x; W.day(0.5 + 0.5 * Math.sin(t * 8)); W.clock(t * 7); page(W, "VIDEO #" + (300 + Math.floor(t * 9)), "0 views", "game", t, RED); cork(W, [["2012 - 2016", 120, "#1a1a1a"], ["NOBODY WATCHING", 90, RED]]); kid(x, [{ ...typing }]); } },
  // 7c. then, the whole world: the arena erupts, crane out
  { a: w("THEN", 1) - 0.2, b: 60, set: "arena", keys: [[0, V(0, 1.7, 2.0), V(0, 2.0, -3), 44], [0.35, V(0.6, 2.4, 4.0), V(0, 2.6, -4), 48], [1, V(0, 8.5, 16), V(0, 3.0, -6), 52]],
    act: (x) => { const { t, W } = x; W.crowdAt(t, 1); W.cashAt(t, w("THEN", 1) - 0.5);
      big(W, pick(t, [[0, [["THE WHOLE", 120, "#ffffff"], ["WORLD", 190, YEL]] as Line[]], [w("WORLD") + 1.6, [["NEVER", 150, "#ffffff"], ["STOP", 150, "#ffffff"], ["UPLOADING", 140, RED]] as Line[]]]));
      star(x, [{ t: 0, L: "cheer", R: "cheer", mouth: "laugh" }, { t: w("WORLD") + 2.5, L: "wave", R: "wave", mouth: "grin" }]); } },
];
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
  const { W, C } = S; const O = SETS[s.set];
  W.show(s.set);
  Object.values(C).forEach((c) => { c.root.visible = false; c.held.forEach((h) => h?.parent?.remove(h)); c.held = [null, null]; c.legs.forEach((l) => (l.rotation.x = 0)); c.root.rotation.set(0, 0, 0); });
  W.cash.count = 0; W.day(1); W.clock(10.2);
  const place = (k: string, x: number, z: number, ry: number, y = 0) => { const c = C[k]; c.root.visible = true; c.root.position.set(O.x + x, O.y + y, O.z + z); c.root.rotation.set(0, ry, 0); c.root.updateMatrixWorld(true); return c; };
  const seat = (c: Toon, y: number) => { c.root.position.y = O.y + y - c.spec.legLen; c.legs.forEach((l) => (l.rotation.x = -Math.PI / 2)); };
  const camState = shotCam(s, t, S.curves);
  s.act({ t, W, C, O, place, seat });
  Object.values(C).forEach((c) => c.held.forEach((h, k) => {
    if (!h) return; h.position.copy(c.hands[k].position); h.position.y += 0.02;
    h.rotation.set(-0.3, 0, 0); h.position.z += 0.03;
  }));
  cam.fov = camState.fov; cam.near = 0.03; cam.far = 400; cam.position.copy(camState.pos); cam.lookAt(camState.look); cam.updateProjectionMatrix();
  W.beams.forEach((b, i) => b.rotation.set(0.35 * Math.sin(t * 0.7 + i), 0, 0.45 * Math.sin(t * 0.9 + i * 1.7)));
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
const PROPER = ["MRBEAST", "MRBEAST6000", "JIMMY", "DONALDSON", "EARTH", "JANUARY", "JUNE", "YOUTUBE", "YOUTUBER", "T-SERIES"];
const showW = (s: string) => (s.startsWith("$") || /^[0-9]/.test(s) ? s.replace("BILLION", "billion").replace("MILLION", "million").replace("HOURS", "hours") : s.startsWith("MRBEAST") ? "MrBeast" + s.slice(7) : s === "YOUTUBE" ? "YouTube" : s === "YOUTUBER" ? "YouTuber" : s === "T-SERIES" ? "T-Series" : PROPER.includes(s) ? s[0] + s.slice(1).toLowerCase() : s.toLowerCase());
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
        Cartoon recreation · sources: Wikipedia, Business Insider, Tubefilter, vidIQ (Nov 2026)
      </div>
    </>
  );
};
export const MbShort: React.FC = () => {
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
      <Audio src={staticFile("mrb/mix.wav")} />
    </AbsoluteFill>
  );
};
