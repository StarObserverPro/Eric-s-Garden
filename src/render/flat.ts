import { seedling, targetStamp } from "./planting";
import { MAX_STAGE } from "../game/model";
import { bed } from "./view";
import type { CropId, PlotState, WeatherId } from "../game/model";
import type { GardenView, Viewport } from "./view";
import { regionOf, type SceneId } from "../game/journey";
import { paintHorizon } from "./landscape";

type Brush = CanvasRenderingContext2D;
type Paint = CanvasGradient | string;
type Palette = readonly [string, string, string];
const TAU = 2 * Math.PI;
const green: Palette = ["#dafa62", "#73c939", "#258751"];
const mint: Palette = ["#99ed86", "#37bd70", "#108071"];
const honey: Palette = ["#fff669", "#ffc427", "#f48419"];
const red: Palette = ["#ffac72", "#ff4b3e", "#c8214a"];

// Build the background and small reusable stamps once. A software-only device
// should not have to tessellate a whole landscape for each passing raindrop.
function layer(width: number, height: number, scale: number) {
  const image = document.createElement("canvas");
  image.width = Math.max(1, Math.round(width * scale));
  image.height = Math.max(1, Math.round(height * scale));
  const brush = image.getContext("2d")!;
  brush.scale(image.width / width, image.height / height);
  return brush;
}

function gradient(g: Brush, y1: number, y2: number, ...colors: string[]) {
  const fill = g.createLinearGradient(0, y1, 0, y2);
  colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color));
  return fill;
}

function spot(g: Brush, x: number, y: number, rx: number, ry: number, fill: Paint, angle = 0) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, angle, 0, TAU);
  g.fillStyle = fill;
  g.fill();
}

function pill(g: Brush, x: number, y: number, w: number, h: number, r: number, fill: Paint) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
}

function puff(g: Brush, x: number, y: number, rx: number, ry: number, colors: Palette, angle = 0, gloss = false) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(rx, ry);
  const tint = g.createRadialGradient(-.33, -.46, .06, -.08, -.17, 1.18);
  tint.addColorStop(0, colors[0]);
  tint.addColorStop(.57, colors[1]);
  tint.addColorStop(.91, colors[2]);
  tint.addColorStop(1, colors[1]);
  spot(g, 0, 0, 1, 1, tint);
  if (gloss) {
    spot(g, -.43, -.60, .21, .087, "#fffdeacc", -.61);
    spot(g, -.66, -.33, .066, .065, "#fffdeab8");
  }
  g.restore();
}

function seed(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function flower(g: Brush, x: number, y: number, r: number, pink: boolean) {
  const petals: Palette = pink ? ["#ffe5e5", "#ff8ba7", "#df4783"] : ["#fff", "#fffced", "#ecd9ac"];
  spot(g, x + r * .12, y + r * .54, r, r * .5, "#36662940");
  for (let i = 0; i < 5; i++) {
    const a = TAU * i / 5;
    puff(g, x + Math.sin(a) * r * .61, y - Math.cos(a) * r * .56, r * .43, r * .48, petals, a);
  }
  puff(g, x, y, r * .45, r * .40, honey);
}

function mill(g: Brush, x: number, y: number, scale: number, angle: number) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  spot(g, 8, 46, 38, 10, "#36763255");
  const wall = g.createLinearGradient(-23, 0, 23, 0);
  wall.addColorStop(0, "#ffefd3");
  wall.addColorStop(.27, "#fffdea");
  wall.addColorStop(1, "#efb172");
  g.beginPath();
  g.moveTo(-18, -3);
  g.lineTo(18, -3);
  g.lineTo(24, 39);
  g.bezierCurveTo(28, 55, -28, 55, -24, 39);
  g.fillStyle = wall;
  g.fill();
  pill(g, -8, 27, 16, 23, 5, gradient(g, 26, 51, "#73d9d9", "#307292"));
  spot(g, 4, 39, 1.8, 1.8, "#ffb533");
  puff(g, 0, -18, 5, 5, honey);
  puff(g, 0, -7, 21, 12, red);
  pill(g, -25, -8, 50, 9, 4, gradient(g, -9, 1, "#fd7458", "#d42e30"));
  g.rotate(angle);
  for (let i = 0; i < 4; i++) {
    g.rotate(TAU / 4);
    pill(g, -2, 2, 4, 30, 1.8, "#dd812f");
    pill(g, -5, 13, 10, 24, 2, "#fff7d7");
    pill(g, -5, 30, 10, 3, 1, "#ff9d36");
  }
  puff(g, 0, 0, 7, 7, red);
  puff(g, 0, 0, 5, 5, honey, 0, true);
  g.restore();
}

function horizonAt(v: Viewport) {
  return Math.max(v.height * .16, v.cy - v.span * .435);
}

function lake(g: Brush, width: number, y: number, u: number) {
  g.save();
  g.translate(0, y);
  g.scale(u, u);
  const w = width / u;
  g.fillStyle = gradient(g, -20, 38, "#99d9e1", "#59bfd4", "#7fd7cf");
  g.fillRect(0, -20, w, 57);
  for (let i = 0; i < 46; i++) {
    const x = ((i * .7519) % 1) * w;
    spot(g, x, (i * 13.672 % 47) - 17, 3 + (i % 7), 1, "#ecfffeb3");
  }
  for (let i = 0; i <= w / 25 + 1; i++) {
    const x = i * 25, y = 36 + Math.sin(i * 3.8) * 2;
    spot(g, x, y, 21, 6, "#ffdc9f");
    spot(g, x, y + 4, 25, 6, "#a2d883");
    if (i % 4 === 1) {
      spot(g, x + 7, 19, 13, 5, "#6aa86a");
      for (let k = -1; k <= 1; k++) {
        puff(g, x + 7 + k * 4, 14 + Math.abs(k) * 2, 3, 6, ["#fff5e9", "#ffb9cc", "#e56d8b"], k * .77);
        puff(g, x - 19 + 5 * k, 29, 3, 11, mint, k * .61);
      }
      spot(g, x - 19, 16, 2.8, 6, "#bc7744");
    }
  }
  g.restore();
}

function boat(g: Brush, x: number, y: number, u: number, t: number, sail: Palette = honey) {
  g.save();
  g.translate(x, y);
  g.scale(u, u);
  spot(g, 0, 3, 42, 6, "#297e9b80");
  g.rotate(.052 * Math.sin(t * 1.51));
  g.translate(0, Math.sin(t * 1.93) * 1.2);
  puff(g, 0, -3, 37, 10, red);
  pill(g, -37, -10, 74, 6, 3, "#ffedaf");
  pill(g, -1.5, -63, 3, 56, 1.5, "#a56835");
  pill(g, 0, -63, 15, 7, 3, "#f16c4b");
  for (const side of [-1, 1]) {
    g.save();
    g.scale(side, side > 0 ? .81 : 1);
    g.beginPath();
    g.moveTo(3, -14);
    g.lineTo(3, -57);
    g.bezierCurveTo(12, -55, 27, -31, 32, -15);
    g.quadraticCurveTo(19, -11, 3, -14);
    g.fillStyle = side > 0 ? gradient(g, -57, -12, ...sail) : gradient(g, -57, -12, "#fff", "#fffce1", "#fbd19d");
    g.fill();
    g.restore();
  }
  g.restore();
}

function highland(g: Brush, width: number, y: number, u: number, scene: SceneId) {
  for (let i = 0; i <= 16; i++) {
    const x = width * i / 16;
    const s = u * (.5 + .68 * Math.cos(i * 2.16) ** 2);
    pill(g, x - 4 * s, y - 20 * s, 8 * s, 36 * s, 3, "#975934");
    for (let j = 0; j < 3; j++) {
      const w = (23 - j * 4) * s, top = y - (26 + j * 13) * s;
      g.beginPath();
      g.moveTo(x - w, top + s * 26);
      g.quadraticCurveTo(x, top - s * 29, x + w, top + s * 26);
      g.quadraticCurveTo(x, top + s * 36, x - w, top + s * 26);
      g.fillStyle = gradient(g, top, top + 32 * s, "#9edfa7", "#47a783", "#277477");
      g.fill();
    }
  }
  if (scene !== "valley") return;
  g.save();
  g.translate(width * .222, y + u * 27);
  g.scale(u, u);
  spot(g, 1, -2, 39, 6, "#296f425e");
  pill(g, -30, -39, 60, 36, 6, gradient(g, -41, -3, "#d37c44", "#ffdd9a", "#dc9946"));
  pill(g, 13, -58, 10, 23, 2, "#9b5f4e");
  puff(g, 0, -35, 29, 18, ["#fff4ad", "#ffd481", "#eda858"]);
  for (const side of [-1, 1]) {
    pill(g, 19 * side - 6, -28, 12, 15, 3, gradient(g, -28, -12, "#75c9d9", "#4182a3"));
    g.save();
    g.translate(0, -59);
    g.rotate(side * .64);
    g.scale(side, 1);
    pill(g, -5, -1, 52, 12, 5, gradient(g, -1, 11, ...red));
    g.restore();
  }
  pill(g, -8, -30, 16, 27, 4, "#9a5330");
  spot(g, 4, -17, 2, 2, "#ffde66");
  g.restore();
}

function lanterns(g: Brush, width: number, y: number, u: number) {
  const count = Math.max(9, Math.round(width / (u * 49)));
  const strand = (t: number) => y + u * (15 - 41 * (2 * t - 1) ** 2);
  g.beginPath();
  g.moveTo(0, strand(0));
  for (let i = 1; i <= 48; i++) g.lineTo(width * i / 48, strand(i / 48));
  g.strokeStyle = "#994c36";
  g.lineWidth = 2 * u;
  g.stroke();
  const pink: Palette = ["#ffe0cc", "#fb92ab", "#d5526e"];
  for (let i = 0; i < count; i++) {
    const t = (i + .5) / count, x = t * width, top = strand(t);
    const halo = g.createRadialGradient(x, top + 12 * u, u, x, top + 12 * u, 29 * u);
    halo.addColorStop(0, "#fff8a8d4");
    halo.addColorStop(1, "#ffcc5500");
    spot(g, x, top + 12 * u, u * 29, u * 29, halo);
    pill(g, x - 5 * u, top - u, 10 * u, 8 * u, 2 * u, "#b96938");
    spot(g, x, top + 27 * u, u * 2, u * 6, "#c46a38");
    puff(g, x, top + 14 * u, 12 * u, 12 * u, [red, honey, pink, mint][i % 4]!);
    pill(g, x - 12 * u, top + 12 * u, 24 * u, 5 * u, 2 * u, "#ffefaa");
  }
}

function landmarks(g: Brush, scene: SceneId, w: number, h: number, horizon: number, u: number, clearance = horizon) {
  const district = regionOf(scene);
  if (district === "valley") highland(g, w, horizon + 13 * u, u, scene);
  if (district === "lake") lake(g, w, horizon, u);
  if (scene === "festival") lanterns(g, w, horizon - 19 * u, u);
  if (scene === "orchard") orchard(g, w, horizon, u);
  if (scene === "apiary") apiary(g, w, horizon, u);
  if (scene === "harbor") pier(g, w, horizon, u);
  if (scene === "lighthouse") {
    // Leave headroom under the order card on shorter phones. The island
    // remains on the same stretch of water even as the tower scales down.
    const size = Math.min(u, Math.max(.56 * u, (clearance + 25 * u) / 108));
    lighthouse(g, w, horizon + 27 * (u - size), size);
  }
  if (scene === "falls") falls(g, w, horizon, u);
  if (scene === "camp") camp(g, w, horizon, u);
  if (scene === "market") market(g, w, horizon, u);
  if (scene === "fireworks") {
    g.fillStyle = "#3c367b44";
    g.fillRect(0, horizon, w, h - horizon);
    starLights(g, w, horizon, u);
  }
}

function movingLandmarks(g: Brush, scene: SceneId, width: number, horizon: number, u: number, time: number) {
  if (scene === "lake") boat(g, width * .238, horizon + 14 * u, u, time);
  if (scene === "lighthouse") boat(g, width * .69, horizon + 10 * u, u * .8, time, ["#ffceb0", "#ff8f77", "#dc595b"]);
  if (scene === "harbor") {
    boat(g, width * .405, horizon + 15 * u, u, time);
    boat(g, width * .71, horizon + 6 * u, .72 * u, time + 1, ["#aff4e5", "#51c7bb", "#2f939e"]);
  }
  if (scene === "apiary") bee(g, width, horizon, u, time);
  if (scene === "falls") spray(g, width, horizon, u, time);
}

// A closer view for the route map. Never creates a game / renderer or holds
// onto a canvas used by the running garden.
export function scenePostcard(scene: SceneId): HTMLCanvasElement {
  const w = 300, h = 108;
  const g = layer(w, h, 1);
  const region = regionOf(scene);
  const horizon = scene === "fireworks" ? 78 : scene === "lighthouse" ? 67 : 60;
  const u = scene === "lighthouse" ? .75 : scene === "fireworks" ? .68 : .92;
  paintHorizon(g, scene, w, horizon);
  const colors = {
    meadow: ["#9bd270", "#d7f281"], lake: ["#74b8ac", "#b0de90"],
    valley: ["#6aa987", "#add391"], festival: ["#b68881", "#f6cf88"],
  };
  g.fillStyle = gradient(g, horizon, h, ...colors[region]);
  g.fillRect(0, horizon, w, h - horizon);
  if (region === "meadow" || scene === "festival") {
    for (let x = 10; x < w; x += 32) pill(g, x, 62, 11, 26, 5, "#e6ac67");
    pill(g, 0, 69, w, 8, 2, "#ffda99");
    for (let x = 3; x < w; x += 29) flower(g, x, 99 + Math.sin(x) * 6, 7, x % 2 === 1);
  }
  landmarks(g, scene, w, h, horizon, u);
  if (scene === "meadow") mill(g, 104, 48, 1.08, .44);
  movingLandmarks(g, scene, w, horizon, u, .68);
  return g.canvas;
}

function meadow(v: Viewport, weather: WeatherId, scene: SceneId) {
  const district = regionOf(scene);
  const night = scene === "fireworks";
  const { width: w, height: h, cx, cy, span } = v;
  const g = layer(w, h, Math.min(1.5, v.dpr));
  const cloudy = weather === "cloudy" || weather === "partly-cloudy";
  const horizon = horizonAt(v);
  const clearance = w < h ? horizon - .38 * w : horizon;
  const unit = Math.min(h / 470, w / 680);
  const random = seed(613);
  const cream: Palette = ["#ffffff", "#fffef5", "#c8e2f0"];
  if (scene === "meadow") {
    g.fillStyle = gradient(g, 0, horizon, cloudy ? "#75c4df" : "#56ccfb", "#cefbfb", "#fff8d3");
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < (cloudy ? 8 : 5); i++) {
      const u = Math.min(unit, horizon / 53) * (.7 + random() * .8);
      const x = w * (i + random() * .45) / (cloudy ? 8 : 5);
      const y = horizon * (.13 + random() * .66);
      for (let j = -1; j <= 1; j++) puff(g, x + 23 * j * u, y + Math.abs(j) * 6 * u, 24 * u, (j ? 13 : 22) * u, cream);
    }
    for (let i = 0; i < 9; i++) {
      const x = (i + .1) * w / 8;
      const radius = Math.min(horizon * .65, w / 5) * (.53 + random() * .6);
      puff(g, x, horizon * 1.1, radius * 1.49, radius, ["#cbf495", "#78c5a3", "#338e85"]);
    }
  } else paintHorizon(g, scene, w, horizon, cloudy, clearance);
  const turf = {
    meadow: ["#b0dc68", "#d5ed73", "#a8da54", "#71bd50"],
    lake: ["#8ccaa2", "#c8e997", "#8fd489", "#64b68e"],
    valley: ["#76b69b", "#b8dc9b", "#96ce89", "#579e87"],
    festival: ["#e6a769", "#f7ce89", "#e1b879", "#bb9270"],
  };
  const lawn = night ? ["#977cba", "#aea0c7", "#8c83b1", "#635d88"]
    : scene === "apiary" ? ["#d6dc7c", "#f3e096", "#bcd674", "#78ba6b"]
    : scene === "camp" ? ["#81ae99", "#bfd298", "#96c48c", "#578885"]
    : turf[district];
  g.fillStyle = gradient(g, horizon, h, ...lawn);
  g.fillRect(0, horizon, w, h);
  for (let i = 0; i < 37 && district !== "lake" && !night; i++) {
    const x = i * w / 36;
    const radius = Math.min(unit, horizon / 85) * (19 + random() * 24);
    const y = horizon + radius * .14;
    puff(g, x, y, radius * 1.14, radius, i % 3 ? green : mint);
    for (let j = 0; j < 3; j++) spot(g, x - radius * (.5 - random()), y - radius * random() * .73, unit * 2.1, unit * 2.1, "#edffa08c");
  }
  g.fillStyle = night ? "#6b609819" : district === "festival" ? gradient(g, 0, horizon + 35 * unit, "#ffcebd24", "#ffd38973")
    : gradient(g, 0, horizon + 35 * unit, "#c3f9ff87", "#e5ffe748");
  g.fillRect(0, 0, w, horizon + 35 * unit);
  const fence = horizon + 9 * unit;
  const rail = (y: number) => pill(g, -5, y, w + 10, unit * 11, unit * 4, gradient(g, y, y + unit * 11, "#ffedac", "#ecac68", "#ba6b42"));
  if (district !== "lake") {
    rail(fence);
    rail(fence + 19 * unit);
  }
  for (let i = 0; district !== "lake" && i < w / (unit * 43) + 1; i++) {
    const x = (i + .32) * unit * 43;
    const y = fence - (15 + random() * 7) * unit;
    g.save();
    g.translate(x, y);
    g.scale(unit, unit);
    g.rotate((random() - .5) * .12);
    pill(g, -9, 0, 18, 56, 7, gradient(g, 0, 56, "#fff4c4", "#ffd797", "#c17b44"));
    pill(g, -7, 5, 2, 32, 1, "#fffbe498");
    spot(g, 0, 22, 2, 2, "#b2764d");
    spot(g, 3, 56, 15, 4, "#60801f35");
    g.restore();
  }
  for (let i = 0; i < 460; i++) {
    const x = random() * w, y = horizon + (h - horizon) * random();
    const r = unit * (1 + random() * 3.4);
    spot(g, x, y, r, r * .54, i % 2 ? "#fffaa567" : "#508c2d32");
  }
  for (let i = 0; i < 98; i++) {
    const x = random() * w, y = horizon + 37 * unit + (h - horizon - 36 * unit) * random();
    if (Math.hypot((x - cx) / span, (y - cy) / span * 1.5) < .56) continue;
    const r = unit * (4 + random() * 6);
    puff(g, x - r * .5, y, r * .49, r * .87, green, -.71);
    puff(g, x + r * .4, y, r * .45, r * .77, mint, .84);
    if (i % 3) flower(g, x, y - r * .8, r, i % 5 < 2);
  }
  for (const side of [-1, 1]) {
    const x = cx + side * Math.min(w * .454, span * .68), y = cy + span * .19;
    for (let i = 0; i < 7; i++) {
      const r = (23 + random() * 18) * unit;
      puff(g, x + side * r * (.7 + Math.sin(i)), y + i * 16 * unit, r * 1.3, r, i % 2 ? green : mint);
    }
    for (let i = 0; i < 2; i++) {
      const u = unit * (i ? .65 : 1.05);
      const tx = x - side * (i ? 39 : 4) * unit, ty = y + (i ? 60 : 51) * unit;
      spot(g, tx, ty, 26 * u, 7 * u, "#45772e63");
      puff(g, tx, ty - 11 * u, 12 * u, 17 * u, cream);
      puff(g, tx, ty - 26 * u, 23 * u, 15 * u, red, side * .13);
      for (const k of [-1, 0, 1]) spot(g, tx + k * 13 * u, ty - (k ? 27 : 34) * u, 4 * u, 3 * u, "#fff9d3");
    }
  }
  landmarks(g, scene, w, h, horizon, Math.min(h / 470, w / 500), clearance);
  // Tone down the cached landscape once. Keep crops and labels at full colour.
  const toned = layer(w, h, Math.min(1.5, v.dpr));
  toned.filter = "saturate(88%)";
  toned.drawImage(g.canvas, 0, 0, w, h);
  return toned.canvas;
}

function face(g: Brush, y: number, spread: number) {
  g.save();
  g.translate(0, y);
  g.scale(spread, spread);
  for (const side of [-1, 1]) {
    spot(g, side * 19, 4, 5.2, 3.1, "#f5546999");
    spot(g, side * 12, -1, 3.2, 4.7, "#47252d");
    spot(g, side * 12 - .83, -2.9, 1.25, 1.26, "#fffef7");
  }
  g.strokeStyle = "#5d2531";
  g.lineWidth = 2.6;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(-4.1, 3);
  g.bezierCurveTo(-2.9, 8.4, 3.3, 8.4, 4.1, 3);
  g.stroke();
  g.restore();
}

function fruit(g: Brush, crop: CropId) {
  switch (crop) {
    case "eggplant":
      vinyl(g, "M7-71C37-78 45-15 4-5C-33 6-48-25-20-41Q-7-46-4-61Q-4-69 7-71Z",
        ["#dfadff", "#a05be9", "#6525ac"]);
      puff(g, 4, -73, 5, 13, green, -.42);
      for (const s of [-1, 0, 1]) puff(g, 8 + s * 11, -62, 7.4, 13, s ? mint : green, s * -.99);
      spot(g, -21, -34, 7, 3, "#fff9f6cb", -.65);
      face(g, -28, 1.02);
      break;
    case "radish": {
      const path = new Path2D("M0-62C-44-64-40-22-8-12Q2-4 16-3Q7-8 8-13C42-26 44-64 0-62Z");
      g.fillStyle = gradient(g, -34, -5, "#fff4fc", "#fffcdf", "#ebb191");
      g.fill(path);
      g.save();
      g.clip(path);
      puff(g, 0, -43, 35, 24, ["#ff9da4", "#fc345a", "#bf1750"], 0, true);
      g.restore();
      for (const i of [-1, 1, 0]) puff(g, i * 12, i ? -67 : -73, 9, 16, i ? green : mint, i * .89, true);
      face(g, -37, 1);
      break;
    }
    case "pepper":
      puff(g, 4, -70, 6, 14, green, .47);
      for (const s of [-1, 1, 0]) puff(g, s * 17.5, s ? -36 : -35, 19.2, s ? 29.5 : 33, honey, s * .128, true);
      for (const s of [-1, 1]) puff(g, s * 7, -65, 10, 5.1, green, s * -.32);
      face(g, -34, 1.1);
      break;
    case "cucumber":
      vinyl(g, "M-8-80C9-85 26-54 23-23C21 4-15 5-15-19C-14-40-21-47-24-56Q-31-74-8-80Z",
        ["#bbff89", "#43c36d", "#148358"]);
      for (const s of [-1, 1]) {
        for (const i of [0, 2]) {
          spot(g, s * 10 + 3 - i * 5, -17 - i * 22, 1.8, 2.3, "#ddfa8e");
          spot(g, s * 14 + 2 - i * 5, -23 - i * 22, 1.2, 1.6, "#138554");
        }
      }
      puff(g, 3, -80, 14, 7.5, green, -.43, true);
      for (let i = 0; i < 5; i++) {
        const a = i * TAU / 5;
        puff(g, -7 + 5 * Math.sin(a), -78 - 5 * Math.cos(a), 3.5, 4.4, honey, a);
      }
      spot(g, -7, -78, 3, 3, "#fffdd5");
      spot(g, -16, -61, 2.6, 6.2, "#fffadfc7", -.12);
      g.save();
      g.translate(2, -42);
      g.rotate(-.18);
      face(g, 0, .81);
      g.restore();
      break;
    case "broccoli":
      pill(g, -12, -50, 24, 47, 10, gradient(g, -48, -3, "#399946", "#c1ed6d", "#92c83b"));
      for (const s of [-1, 1]) {
        puff(g, s * 17, -27, 8, 19, green, s * .79);
        puff(g, s * 22, -47, 19, 18, mint);
        puff(g, s * 17, -62, 18, 17, mint, 0, true);
      }
      puff(g, 0, -67, 21, 18, mint, 0, true);
      puff(g, 0, -43, 27, 21, ["#c0f57c", "#62d552", "#24a24f"], 0, true);
      face(g, -43, .95);
      break;
    case "onion":
      vinyl(g, "M0-70C-3-54-36-52-36-29C-36 7 36 7 36-29C36-52 3-54 0-70Z",
        ["#ffdeee", "#ec98c7", "#b65289"]);
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(0, -64);
        g.bezierCurveTo(s * 7, -50, s * 42, -28, s * 11, -5);
        g.strokeStyle = "#fff9ca6e";
        g.lineWidth = 2.5;
        g.stroke();
        puff(g, s * 5.6, -72 + (s < 0 ? 5 : 0), 5.3, 14, green, s * .5, true);
      }
      spot(g, -14, -44, 6.1, 2.7, "#fff5eecc", -.84);
      face(g, -29, 1.02);
      break;
    case "tomato":
      puff(g, 0, -33, 37, 31, red, 0, true);
      for (const i of [-1, 1]) {
        puff(g, i * 12, -62, 14, 6, green, i * .23);
        puff(g, i * 6, -57, 10, 5.1, mint, i * .95);
      }
      puff(g, 1, -67, 4.7, 11, green, .32);
      face(g, -31, 1.1);
      break;
    case "pumpkin":
      puff(g, 2, -57, 7, 13, ["#e3df62", "#92ac39", "#677029"], .35);
      for (const i of [-2, 2, -1, 1, 0]) {
        puff(g, i * 11.8, -30, 19.6, 29 - Math.abs(i) * 2.3, ["#ffdf6b", "#ff9714", "#d15018"], i * -.071, true);
      }
      face(g, -28, 1.15);
      break;
    case "lettuce":
      for (const side of [-1, 1]) {
        puff(g, side * 18, -33, 21, 30, mint, side * .78);
        puff(g, side * 14, -44, 18, 24, green, side * .53, true);
      }
      puff(g, 0, -46, 20, 24, ["#fff777", "#b5df33", "#54a836"], 0, true);
      puff(g, 0, -30, 30, 26, green);
      for (const side of [-1, 1]) puff(g, side * 19, -15, 21, 11, mint, -side * .52, true);
      face(g, -34, 1.02);
      break;
    case "corn":
      puff(g, 0, -42, 26, 40, honey, 0, true);
      for (let j = 0; j < 6; j++) {
        const u = 1 - Math.abs(j - 2.5) * .092;
        for (let i = -2; i <= 2; i++) {
          puff(g, i * 10 * u, -72 + j * 10 + i * i, 5.6 * u, 5.6, honey);
        }
      }
      for (const side of [-1, 1]) {
        puff(g, side * 21, -23, 9.8, 28, green, side * .67, true);
        puff(g, side * 8, -11, 9.5, 17, mint, side * 1.13);
      }
      face(g, -44, .98);
      break;
    case "strawberry":
    case "carrot": {
      const berry = crop === "strawberry";
      const cap = berry ? 37 : 27;
      const top = berry ? -67 : -61;
      const fill = g.createRadialGradient(-13, -45, 1, -8, -38, 46);
      fill.addColorStop(0, berry ? "#ff8f91" : "#ffcc6e");
      fill.addColorStop(.54, berry ? "#fc3652" : "#ff8419");
      fill.addColorStop(.91, berry ? "#c80443" : "#e6480f");
      fill.addColorStop(1, berry ? "#ff5d71" : "#ff9329");
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(0, top);
      g.bezierCurveTo(-cap * 1.65, top - 3, -cap * .52, -2, 0, -2);
      g.bezierCurveTo(cap * .52, -2, cap * 1.65, top - 3, 0, top);
      g.fill();
      spot(g, -cap * .46, top + 10, 5.1, 2.2, "#fff5cbdd", -.62);
      spot(g, -cap * .64, top + 16, 1.7, 1.9, "#fff5cbdd");
      if (berry) {
        for (const side of [-1, 1]) {
          for (const j of [0, 1, 2]) {
            spot(g, side * (24 - j * 4), -45 + j * 10, 1.5, 2.4, "#ffe979", side * .35);
            spot(g, side * (4 + j * 7), -53 + j, 1.5, 2.4, "#ffe979");
          }
          spot(g, side * 5, -17, 1.6, 2.4, "#ffe979");
          puff(g, side * 10, -65, 14, 5.6, green, side * -.27, true);
        }
        puff(g, 0, -65, 5, 11, mint, -.22);
      } else {
        for (let j = 0; j < 3; j++) spot(g, (j % 2 ? 1 : -1) * (9.7 - j * 3), -22 + j * 6, 4 - .5 * j, 1.4, "#b9370e66", -.13);
        for (const i of [-1, 1, 0]) puff(g, i * 11.7, i ? -68 : -73, 7.8, 15, i ? mint : green, i * .89, true);
      }
      face(g, berry ? -37 : -38, berry ? .92 : .76);
      break;
    }
  }
}

// Curved silhouettes for fruit whose profile changes from base to tip.
function vinyl(g: Brush, outline: string, colors: Palette) {
  const tint = g.createRadialGradient(-13, -50, 1, -7, -39, 43);
  tint.addColorStop(0, colors[0]);
  tint.addColorStop(.6, colors[1]);
  tint.addColorStop(1, colors[2]);
  g.fillStyle = tint;
  g.fill(new Path2D(outline));
}

function cropStamp(crop: CropId, stage: number) {
  if (stage === 0) return targetStamp(crop);
  const g = layer(100, 100, 2.5);
  g.translate(50, 95);
  if (stage < 3) {
    const { top, leaves } = seedling(crop, stage === 2);
    pill(g, -3, -top * 66 - 2, 6, top * 66 + 3, 3, "#338d44");
    for (const l of leaves) {
      const dx = Math.sin(l.angle) * l.reach * 65;
      const dy = l.rise * 64 - Math.cos(l.angle) * l.reach * 14;
      puff(g, dx / 2, -l.base * 66 - dy / 2, Math.hypot(dx, dy) * .6, l.width * 55,
        ["#e2ff95", "#" + l.color.toString(16).padStart(6, "0"), "#217e3e"], Math.atan2(-dy, dx), true);
    }
    if (stage === 2 && (crop === "strawberry" || crop === "tomato")) flower(g, 0, -top * 66, 7, true);
  } else {
    const scale = stage === 3 ? .70 : 1;
    g.scale(scale, scale);
    fruit(g, crop);
  }
  return g.canvas;
}

function plotStamp(wet: boolean) {
  const g = layer(100, 100, 2.25);
  const roll: Palette = wet ? ["#a97958", "#80482f", "#613121"] : ["#f4b879", "#c47747", "#a35636"];
  pill(g, 1, 1, 98, 98, 17, gradient(g, 1, 91, ...roll));
  pill(g, 4, 4, 92, 92, 15, gradient(g, 0, 106, wet ? "#935838" : "#d7905d", roll[1]));
  const random = seed(41);
  for (let i = 0; i < 85; i++) {
    const x = random() * 79 + 10, y = random() * 79 + 10;
    const r = i % 8 ? random() * 1.05 + .35 : 2.3 + random() * 1.2;
    spot(g, x, y + 1.2, r * 1.3, r, "#ffeba733", -.40);
    spot(g, x, y, r * 1.3, r, "#6b311f40", -.40);
  }
  if (wet) {
    for (const x of [12, 24, 83]) puff(g, x, 17 + (x % 7), 4.4, 5, ["#f0ffff", "#91dedf", "#548ca8"], -.3, true);
  }
  return g.canvas;
}

export function makeFlat(canvas: HTMLCanvasElement): GardenView {
  const g = canvas.getContext("2d", { alpha: false })!;
  const crops = new Map<string, HTMLCanvasElement>();
  const soil = [plotStamp(false), plotStamp(true)];
  let field: HTMLCanvasElement | undefined;
  let sky: WeatherId | undefined;
  let scene: SceneId | undefined;
  let v: Viewport;
  const points = Array.from({ length: 12 }, () => ({ x: 0, y: 0, size: 0 }));
  return {
    resize(next: Viewport) {
      v = next;
      canvas.width = Math.max(1, Math.round(v.width * v.dpr));
      canvas.height = Math.max(1, Math.round(v.height * v.dpr));
      g.setTransform(canvas.width / v.width, 0, 0, canvas.height / v.height, 0, 0);
      field = undefined;
    },
    draw(plots: readonly PlotState[], weather: WeatherId, time: number, angle: number, zoom: number, next: SceneId) {
      if (!field || sky !== weather || scene !== next) {
        sky = weather;
        scene = next;
        field = meadow(v, sky, scene);
      }
      const { cx, cy, width, height, span } = v;
      g.drawImage(field, 0, 0, width, height);
      const millScale = Math.min(span / 315, height / 470);
      if (scene === "meadow") mill(g, Math.max(42 * millScale, cx - .64 * span), horizonAt(v) - 3 * millScale,
        millScale, .62 + time * (weather === "breezy" ? .8 : .33));
      movingLandmarks(g, scene, width, horizonAt(v), Math.min(height / 470, width / 500), time);
      const c = Math.cos(angle), s = Math.sin(angle);
      const fit = Math.min(1, 4.33 / (4 * Math.abs(c) + 3 * Math.abs(s)), 3.88 / (4 * Math.abs(s) + 3 * Math.abs(c)));
      const unit = span * zoom * fit / 4.25;
      const pitch = .664;
      // Rotate the clay slab and its footprints together. Toys stand upright
      // on those footprints, so camera movement never skews their faces.
      g.save();
      g.translate(cx, cy);
      g.scale(unit / 100, unit / 100);
      for (let i = 3; i >= 0; i--) {
        g.save();
        g.translate(0, [0, 6, 11, 16][i]!);
        g.scale(1, pitch);
        g.rotate(angle);
        pill(g, -214, -164, 428, 328, 32, ["#ffc67c", "#b0653b", "#844431", "#467e3077"][i]!);
        if (!i) {
          pill(g, -204, -154, 408, 308, 22, "#85492f");
          for (const plot of plots) {
            g.drawImage(soil[plot.watered ? 1 : 0]!, (bed(plot.index) % 4 - 2) * 100, (Math.floor(plot.index / 4) - 1.5) * 100, 100, 100);
          }
        }
        g.restore();
      }
      // All plants grow together. Keep the same hit plane on harvested
      // plots, so the neighbouring targets never shrink as the rows empty.
      const lift = plots.reduce((height, plot) => Math.max(height, plot.stage), 0) * 4.8 || 16;
      const ordered = plots.map(plot => {
        const col = bed(plot.index) % 4 - 1.5, row = Math.floor(plot.index / 4) - 1;
        const x = (col * c - row * s) * 100, y = (col * s + row * c) * 100 * pitch;
        const p = points[plot.index]!;
        p.x = cx + x * unit / 100;
        p.y = cy + (y - lift) * unit / 100;
        return { plot, x, y };
      }).sort((a, b) => a.y - b.y);
      for (const { plot, x, y } of ordered) {
        const p = points[plot.index]!;
        // The nearest Chebyshev distance bounds non-overlapping square hit
        // targets even when a tall plant sits behind an empty plot.
        p.size = .96 * Math.min(unit * .86, ...points.map(q => q === p ? Infinity : Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y))));
        if (!plot.crop || plot.harvested) {
          spot(g, x, y + 2, 18, 9, "#ffc18955");
          spot(g, x, y, 18, 9, gradient(g, y - 9, y + 9, "#8c482f", "#bb6b41"));
          continue;
        }
        const key = plot.crop + plot.stage;
        let image = crops.get(key);
        if (!image) {
          image = cropStamp(plot.crop, plot.stage);
          crops.set(key, image);
        }
        if (!plot.stage) {
          g.drawImage(image, x - 35, y - 51, 70, 70);
          continue;
        }
        const r = 12 + plot.stage * 5;
        spot(g, x + 4, y + 9, r, r * .34, "#682b204a");
        spot(g, x, y + 8, r * .74, r * .24, "#4b1a1661");
        g.save();
        const phase = time * 2.6 + plot.index * 2.12;
        g.translate(x, y + 11 - (plot.stage === MAX_STAGE ? 1.5 * (1 + Math.sin(phase)) : 0));
        g.rotate(.047 * Math.sin(plot.index * 4) + (weather === "breezy" ? .079 : .022) * Math.sin(phase));
        g.scale(.91, .87 + .014 * Math.cos(phase));
        g.drawImage(image, -50, -95, 100, 100);
        g.restore();
      }
      g.restore();
      if (weather === "sunshower") {
        for (let i = 0; i < 65; i++) {
          const t = (time * .53 + i * .427) % 1;
          spot(g, ((i * .3421 - t * .057 + 1) % 1) * width, t * height, 1.3, 6, "#ffffff85", .13);
        }
      }
    },
    point(index: number) { return { ...points[index]! }; },
    dispose() { crops.clear(); soil.length = 0; field = undefined; },
  };
}

// Landmark positions use the same horizon as the sky layer. Keep a low base
// just above the board so the main silhouettes survive a short viewport.
function local(g: Brush, x: number, y: number, size: number, paint: () => void) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  paint();
  g.restore();
}

function orchard(g: Brush, w: number, y: number, u: number) {
  for (const [x, s] of [[.09, .75], [.245, 1.1], [.73, .9], [.90, 1.04]] as const) {
    local(g, x * w, y + 37 * u, u * s, () => {
      spot(g, 5, 0, 32, 6, "#44703263");
      pill(g, -7, -46, 14, 46, 5, gradient(g, -42, 0, "#984f33", "#d5924e"));
      puff(g, -13, -42, 25, 22, mint);
      puff(g, 15, -38, 23, 21, green);
      puff(g, 1, -55, 26, 23, green);
      for (const [dx, dy] of [[-23, -42], [6, -53], [22, -33], [-5, -29], [-10, -62]] as const) {
        puff(g, dx, dy, 6, 6, red, 0, true);
        puff(g, dx + 2, dy - 6, 4, 2, mint, -.38);
      }
    });
  }
  local(g, w * .36, y + 38 * u, u, () => {
    spot(g, 3, 0, 26, 4, "#975b334e");
    for (let k = -2; k <= 2; k++) puff(g, 8 * k, -15 - 3 * (k % 2), 6, 6, red, 0, true);
    for (let j = 0; j < 2; j++) pill(g, -21, -16 + j * 8, 42, 8, 2, gradient(g, -16 + j * 8, -8 + j * 8, "#ffe4a2", "#cc7c41"));
    for (const side of [-1, 1]) pill(g, side * 16 - 2, -16, 4, 16, 2, "#aa5636");
  });
}

function apiary(g: Brush, w: number, y: number, u: number) {
  for (let i = 0; i <= 13; i++) {
    const x = w * i / 13;
    local(g, x, y + (37 + 5 * Math.cos(i)) * u, u * (.83 + .21 * Math.sin(i * 1.84)), () => {
      pill(g, -2, -29, 4, 30, 2, "#609640");
      puff(g, -7, -8, 10, 4, mint, .53);
      puff(g, 7, -14, 10, 4, green, -.53);
      flower(g, 0, -32, 15, i % 4 === 0);
    });
  }
  local(g, w * .22, y + 37 * u, u, () => {
    spot(g, 4, 1, 40, 7, "#69853566");
    pill(g, -36, -8, 72, 9, 4, gradient(g, -8, 0, "#dd9b52", "#99492a"));
    for (let i = 0; i < 5; i++) {
      const r = 28 - i * i;
      pill(g, -r, -21 - i * 11, r * 2, 15, 7, gradient(g, -21 - i * 11, -6 - i * 11, ...honey));
    }
    pill(g, -8, -25, 16, 18, 7, "#85452f");
  });
}

function bee(g: Brush, w: number, y: number, u: number, t: number) {
  const x = w * .52 + Math.sin(t * .76) * 48 * u;
  local(g, x, y - (9 + 13 * Math.sin(1.54 * t)) * u, u, () => {
    g.scale(Math.cos(t * .76) > 0 ? 1 : -1, 1);
    const tilt = .5 + .28 * Math.sin(12 * t);
    for (const side of [-1, 1]) puff(g, side * 4 - 2, -10, 4.5, 8, ["#fff", "#cdf6fb", "#78c4d3"], side * tilt);
    puff(g, 0, 0, 12, 8, honey, 0, true);
    for (const x of [-7, -1]) pill(g, x - 1.5, x === -1 ? -8 : -6, 3, x === -1 ? 16 : 12, 1.5, "#69432e");
    spot(g, 6, -2, 1.8, 2, "#573224");
    spot(g, 7, 2, 2.5, 1.5, "#f69780");
  });
}

function pier(g: Brush, w: number, y: number, u: number) {
  local(g, 0, y, u, () => {
    const end = w * .25 / u;
    for (let k = 0; k < 3; k++) {
      const x = k * end * .44;
      pill(g, x, -9, 13, 42, 5, gradient(g, -9, 33, "#fbd58a", "#975537"));
      pill(g, x, -2, 13, 4, 1, "#fff2b9");
      spot(g, x + 6, 33, 17, 1.8, "#48888e6b");
    }
    pill(g, -5, 10, end + 5, 15, 5, gradient(g, 10, 24, "#ffe298", "#bb6b37"));
    for (let j = 0; j < end - 21; j += 21) pill(g, j, 9, 19, 7, 2, "#fecb83");
    puff(g, end * .52, 24, 12, 12, red);
    spot(g, end * .52, 24, 6, 6, "#975537");
    for (const side of [-1, 1]) pill(g, end * .52 - 3, 21 + side * 8, 6, 6, 1, "#fff8d7");
  });
}

function lighthouse(g: Brush, w: number, y: number, u: number) {
  local(g, w * .29, y + 27 * u, u, () => {
    spot(g, 6, 1, 55, 5, "#287a9260");
    puff(g, 0, -5, 45, 13, ["#bbd6ca", "#85a9a7", "#4a7386"]);
    for (let i = 0; i < 4; i++) {
      const half = 23 - i * 2;
      const top = -24 - i * 14;
      const wall = g.createLinearGradient(-half, top, half, top);
      wall.addColorStop(0, i % 2 ? "#ffdabb" : "#ff634d");
      wall.addColorStop(.27, i % 2 ? "#fffde6" : "#ff9268");
      wall.addColorStop(1, i % 2 ? "#cab19f" : "#ca3542");
      pill(g, -half, top, half * 2, 16, 3, wall);
    }
    pill(g, -6, -25, 12, 16, 4, "#754641");
    for (let j = 0; j < 2; j++) puff(g, 0, -44 - 13 * j, 4, 5, ["#d3f7fc", "#4da1cc", "#215181"]);
    pill(g, -22, -73, 44, 10, 4, "#5b607c");
    pill(g, -15, -92, 30, 20, 5, "#90573d");
    for (const x of [-12, 1]) pill(g, x, -89, 11, 15, 3, "#fffbab");
    puff(g, 0, -93, 20, 9, red);
    puff(g, 0, -103, 4, 4, honey);
    const beam = g.createRadialGradient(0, -82, 3, 0, -82, 43);
    beam.addColorStop(0, "#fffca4c9");
    beam.addColorStop(1, "#ffea7e00");
    spot(g, 0, -82, 43, 43, beam);
    puff(g, -24, -9, 13, 10, mint);
  });
}

function falls(g: Brush, w: number, y: number, u: number) {
  local(g, w * .315, y + 28 * u, u, () => {
    const stone: Palette = ["#a7dfcb", "#68ac9d", "#467788"];
    puff(g, 0, -7, 98, 21, ["#baf6f5", "#69d4dd", "#458bb8"]);
    for (let i = 0; i < 3; i++) {
      const offset = 59 - 13 * i, top = -46 - 12 * i;
      pill(g, -offset, top, 2 * offset, -13 - top, 16, gradient(g, top, -13, ...stone));
    }
    for (let i = -3; i <= 3; i++) {
      const x = i * 7;
      pill(g, x - 5, -69, 10, 58 + 3 * Math.cos(i), 5, gradient(g, -69, -8, "#c8f8fc", i % 2 ? "#64c5e6" : "#9ae1ee", "#f0ffff"));
      puff(g, x * 1.5, -11, 11, 6 + 3 * Math.cos(i), ["#fff", "#eaffff", "#99e0f7"]);
    }
    for (const side of [-1, 1]) {
      puff(g, 46 * side, -51, 18, 11, mint);
      puff(g, 33 * side, -65, 12, 9, green);
      puff(g, 69 * side, -9, 19, 13, stone);
      puff(g, 53 * side, 1, 13, 9, stone);
    }
  });
}

function spray(g: Brush, w: number, y: number, u: number, t: number) {
  local(g, w * .315, y + 28 * u, u, () => {
    for (let i = 0; i < 7; i++) {
      const phase = (t * 1.05 + .37 * i) % 1;
      spot(g, (i - 3) * 7, -64 + 46 * phase, 1.6, 3 + 8 * phase, "#fff9");
      spot(g, (i - 3) * (9 + phase * 6), -13 - 72 * phase * (1 - phase), 2, 2, "#e8ffff");
    }
  });
}

function camp(g: Brush, w: number, y: number, u: number) {
  for (const [x, size] of [[.68, .79], [.235, 1.05]] as const) {
    local(g, w * x, y + 39 * u, u * size, () => {
      spot(g, 1, 0, 68, 7, "#64553855");
      pill(g, -19, -73, 3, 21, 1, "#775947");
      pill(g, -16, -73, 22, 11, 4, "#f9604e");
      g.beginPath();
      g.moveTo(-18, -59);
      g.lineTo(26, -56);
      g.quadraticCurveTo(33, -56, 60, -7);
      g.quadraticCurveTo(63, -1, 56, -1);
      g.lineTo(-12, 0);
      g.fillStyle = gradient(g, -58, 0, "#ffe08d", "#f59444", "#b4522e");
      g.fill();
      for (const scale of [1, .64]) {
        g.beginPath();
        g.moveTo(-18 - 37 * scale, 0);
        g.quadraticCurveTo(-18 - 45 * scale, 0, -18 - 7 * scale, -53 * scale);
        g.quadraticCurveTo(-18, -65 * scale, -18 + 7 * scale, -53 * scale);
        g.quadraticCurveTo(-18 + 45 * scale, 0, -18 + 37 * scale, 0);
        g.fillStyle = scale === 1 ? gradient(g, -60, 0, "#fff5aa", "#ffbf45") : "#914842";
        g.fill();
      }
      pill(g, -26, -14, 16, 14, 4, "#fff5a6");
      pill(g, -28, -17, 20, 5, 2, "#e66a3b");
    });
  }
  local(g, w * .443, y + 42 * u, u, () => {
    spot(g, 0, 0, 25, 5, "#77392252");
    for (const side of [-1, 1]) {
      puff(g, 4 * side, -2, 20, 5, ["#fcbe72", "#bd6736", "#7b3e31"], side * .26);
      puff(g, 6 * side, -15, 8, 13, red, side * .42);
    }
    puff(g, 0, -19, 8, 17, honey, .2);
    puff(g, -2, -12, 5, 7, ["#ffffde", "#fff599", "#ffa332"]);
  });
}

function market(g: Brush, w: number, y: number, u: number) {
  for (const [x, size] of [[.2, 1.04], [.49, .76], [.76, .94]] as const) {
    local(g, w * x, y + 35 * u, u * size, () => {
      spot(g, 5, 1, 62, 8, "#945a3d52");
      pill(g, -42, -58, 84, 55, 5, gradient(g, -55, -15, "#9a5044", "#ffd58b"));
      for (const side of [-1, 1]) {
        pill(g, side * 43 - 3, -58, 7, 58, 3, "#96533d");
        pill(g, side * 31 - 2, -43, 4, 12, 1, "#815047");
        puff(g, side * 31, -32, 6, 8, ["#ffffdd", "#ffec88", "#ffa642"]);
      }
      for (let i = -4; i <= 4; i++) {
        const color = i % 2 ? ["#fffdec", "#fff3bb", "#efc06c"] as const
          : x === .49 ? ["#8fede4", "#42b2b1", "#377586"] as const : red;
        pill(g, i * 12 - 6, -69, 13, 27, 5, gradient(g, -69, -42, ...color));
        puff(g, i * 12, -44, 6.5, 6, color);
      }
      for (let i = -3; i <= 3; i++) puff(g, 11 * i, -20, 7, 7, [red, green, honey][(i + 3) % 3]!, 0, true);
      pill(g, -45, -15, 90, 15, 4, gradient(g, -15, 0, "#ef9e55", "#ac5732"));
      pill(g, -49, -18, 98, 7, 3, "#ffdb95");
    });
  }
}

function starLights(g: Brush, w: number, y: number, u: number) {
  for (let i = 0; i <= 12; i++) {
    const big = i === 3 || i === 9;
    const x = i * w / 12, offset = 15 + 11 * Math.sin(Math.PI * i / 12);
    local(g, x, y + u * (big ? 0 : offset), u * (big ? 1 : .3), () => {
      if (big) pill(g, -3, 4, 6, 36, 3, "#955f4e");
      const halo = g.createRadialGradient(0, 0, 5, 0, 0, 48);
      halo.addColorStop(0, "#ffe281f2");
      halo.addColorStop(1, "#ffba5700");
      spot(g, 0, 0, 48, 48, halo);
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const theta = Math.PI * k / 5, size = k % 2 ? 12 : 22;
        g.lineTo(size * Math.sin(theta), -size * Math.cos(theta));
      }
      g.closePath();
      g.lineJoin = "round";
      g.lineWidth = 5;
      g.strokeStyle = "#ffbb50";
      g.stroke();
      g.fillStyle = gradient(g, -22, 19, "#fffedf", "#fff698", "#ffd05a");
      g.fill();
    });
  }
}
