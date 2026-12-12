import { seedling, targetStamp } from "./planting";
import { MAX_STAGE } from "../game/model";
import { bed } from "./view";
import type { CropId, PlotState, WeatherId } from "../game/model";
import type { District, GardenView, Viewport } from "./view";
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

function boat(g: Brush, x: number, y: number, u: number, t: number) {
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
    g.fillStyle = side > 0 ? gradient(g, -57, -12, ...honey) : gradient(g, -57, -12, "#fff", "#fffce1", "#fbd19d");
    g.fill();
    g.restore();
  }
  g.restore();
}

function highland(g: Brush, width: number, y: number, u: number) {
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

function meadow(v: Viewport, weather: WeatherId, district: District) {
  const { width: w, height: h, cx, cy, span } = v;
  const g = layer(w, h, Math.min(1.5, v.dpr));
  const cloudy = weather === "cloudy" || weather === "partly-cloudy";
  const horizon = horizonAt(v);
  const unit = Math.min(h / 470, w / 680);
  const random = seed(613);
  const cream: Palette = ["#ffffff", "#fffef5", "#c8e2f0"];
  if (district === "meadow") {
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
  } else paintHorizon(g, district, w, horizon, cloudy);
  const turf = {
    meadow: ["#b0dc68", "#d5ed73", "#a8da54", "#71bd50"],
    lake: ["#8ccaa2", "#c8e997", "#8fd489", "#64b68e"],
    valley: ["#76b69b", "#b8dc9b", "#96ce89", "#579e87"],
    festival: ["#e6a769", "#f7ce89", "#e1b879", "#bb9270"],
  };
  g.fillStyle = gradient(g, horizon, h, ...turf[district]);
  g.fillRect(0, horizon, w, h);
  for (let i = 0; i < 37 && district !== "lake"; i++) {
    const x = i * w / 36;
    const radius = Math.min(unit, horizon / 85) * (19 + random() * 24);
    const y = horizon + radius * .14;
    puff(g, x, y, radius * 1.14, radius, i % 3 ? green : mint);
    for (let j = 0; j < 3; j++) spot(g, x - radius * (.5 - random()), y - radius * random() * .73, unit * 2.1, unit * 2.1, "#edffa08c");
  }
  g.fillStyle = district === "festival" ? gradient(g, 0, horizon + 35 * unit, "#ffcebd24", "#ffd38973")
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
  const u = Math.min(h / 470, w / 500);
  if (district === "valley") highland(g, w, horizon + 13 * u, u);
  if (district === "festival") lanterns(g, w, horizon - 19 * u, u);
  if (district === "lake") lake(g, w, horizon, u);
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
  let district: District | undefined;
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
    draw(plots: readonly PlotState[], weather: WeatherId, time: number, angle: number, zoom: number, next: District) {
      if (!field || sky !== weather || district !== next) {
        sky = weather;
        district = next;
        field = meadow(v, sky, district);
      }
      const { cx, cy, width, height, span } = v;
      g.drawImage(field, 0, 0, width, height);
      const millScale = Math.min(span / 315, height / 470);
      if (district === "meadow") mill(g, Math.max(42 * millScale, cx - .64 * span), horizonAt(v) - 3 * millScale,
        millScale, .62 + time * (weather === "breezy" ? .8 : .33));
      if (district === "lake") {
        const u = Math.min(height / 470, width / 500);
        boat(g, width * .238, horizonAt(v) + 14 * u, u, time);
      }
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
