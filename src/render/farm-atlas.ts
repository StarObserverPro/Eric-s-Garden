import { apple, blush, chalk, jade, pine, studio, sun } from "./farm-atlas-clay";
import type { MapProgress } from "../game/farm-map";
import { landmarks } from "./farm-atlas-landmarks";

type Place = { id: string; x: number; y: number };
type Point = Pick<Place, "x" | "y">;
const TAU = Math.PI * 2;

// The road junctions, stream and bridges are all inferred from the places
// after layout. Widths are in hundredths of a landmark, never screen pixels.
export function drawAtlas(ctx: CanvasRenderingContext2D, width: number, height: number, places: Place[], size: number,
  progress?: MapProgress) {
  if (width <= 0 || height <= 0 || size <= 0 || places.length === 0) return;
  const scale = size / 100;
  const w = width / scale, h = height / scale;
  const brush = studio(ctx);
  const { move, blend, oval, soft, clay, path, block, tree, sprout, blossom } = brush;
  const models = landmarks(brush, progress);
  const rows: Place[][] = [];
  const nodes = places.map(p => ({ ...p, x: p.x / scale, y: p.y / scale })).sort((a, b) => a.y - b.y || a.x - b.x);
  for (const p of nodes) {
    const row = rows.at(-1);
    if (row && Math.abs(row[0]!.y - p.y) < 6) row.push(p);
    else rows.push([p]);
  }
  const xMin = -.41 * w, xMax = 1.41 * w, yMin = -.41 * h, yMax = 1.41 * h;
  const horizon = Math.min(nodes[0]!.y - 21, .131 * h);
  let seed = 5078;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const choose = <T,>(list: T[]) => list[Math.floor(rand() * list.length)]!;
  ctx.save();
  ctx.scale(scale, scale);
  ctx.lineCap = ctx.lineJoin = "round";

  // Atmospheric distance: sky, clouds, three rows of progressively warmer hills.
  ctx.fillStyle = blend(-.11 * h, horizon, "#52bce8", "#95e2f6", "#fff7d3");
  ctx.fillRect(xMin, yMin, xMax - xMin, yMax - yMin);
  for (let x = xMin; x < xMax; x += 82 + rand() * 31) {
    move(x, horizon * (.38 + rand() * .29), .65 + rand() * .68, () => {
      oval(0, 0, 22, 4, "#fffcde");
      oval(-10, -2, 9, 6, "#fffef4");
      oval(0, -4, 9, 9, "#fffef4");
      oval(10, -1, 7, 6, "#fffee8");
    });
  }
  for (let i = 0; i < 3; i++) {
    for (let x = xMin; x < xMax + 40; x += 33 + rand() * 39) {
      const y = horizon + 6 + i * 2, r = Math.min(horizon * .75, (22 + rand() * 18) * (1 - .21 * i));
      const top = ["#7ec4ca", "#7acc9e", "#9ed16c"][i]!;
      oval(x, y, 56 + rand() * 31, Math.max(3, r), blend(y - r, y, top, "#cde591"));
    }
  }
  ctx.fillStyle = blend(horizon, yMax, "#c7e787", "#9fd866", "#8dd45f", "#68b75f");
  ctx.fillRect(xMin, horizon, xMax - xMin, yMax - horizon);
  for (let x = xMin; x < xMax; x += 8 + rand() * 12) {
    const r = 5 + rand() * 7;
    oval(x, horizon, r * 1.5, r * .69, "#accf69");
    oval(x, horizon + 1, r * 1.6, r * .64, "#c7e787");
  }

  // Irregular meadow patches, shadows and small accents are seeded so a
  // resize / zoom does not make the grass flicker.
  const density = Math.min(w * h, 320_000);
  for (let i = 0; i < density / 950; i++) {
    const x = xMin + rand() * (xMax - xMin), y = horizon + 14 + rand() * (yMax - horizon);
    const r = 7 + rand() * 37;
    oval(x, y, r, r * (.14 + .22 * rand()), i % 3 ? "#f7ff8d24" : "#3ea46d21", -.35 + .7 * rand());
  }
  for (let i = 0; i < density / 160; i++) {
    const x = xMin + rand() * (xMax - xMin), y = horizon + 4 + rand() * (yMax - horizon);
    if (i % 7 || x < -12 || x > w + 12 || y > h + 12) {
      oval(x, y, 1.2 + rand() * 2.5, .6 + rand() * .4, i % 2 ? "#f9fea35c" : "#439a4638", -.33);
      oval(x + 3.6, y + 1.4, 1.4, .6, "#fafca55c", -.33);
    } else {
      sprout(x, y, .27 + rand() * .3, rand() < .67 ? apple : jade);
      if (i % 3) blossom(x, y - 3, 1.7 + rand(), choose([chalk, blush, sun]));
    }
  }

  // Cross the map at the last gap of each row. Centering the bends between
  // rows leaves dry ground for new locations even as a row gains a landmark.
  const bridges = rows.map(row => {
    const last = row.at(-1)!, other = row.at(-2);
    return { x: other ? (other.x + last.x) / 2 : last.x + 70, y: last.y + 3 };
  });
  const riverControls = [
    { x: bridges[0]!.x - 32, y: horizon - 1 },
    ...bridges,
    { x: bridges.at(-1)!.x + 24, y: h * 1.10 },
    { x: bridges.at(-1)!.x - 65, y: yMax + 35 },
  ].sort((a, b) => a.y - b.y);
  function waterX(y: number) {
    const i = Math.max(1, riverControls.findIndex(p => p.y >= y));
    const a = riverControls[i - 1]!, b = riverControls[i]!;
    const t = Math.min(1, Math.max(0, (y - a.y) / Math.max(1, b.y - a.y)));
    const sway = (b.y - a.y) * (i % 2 ? .082 : -.087);
    return a.x + (b.x - a.x) * t * t * (3 - 2 * t) + Math.sin(TAU * t) * Math.sin(Math.PI * t) * sway;
  }
  function radius(y: number) {
    const near = Math.min(1, Math.max(0, (y - horizon) / 47));
    return near * (9.5 + 1.8 * Math.sin(y * .064) + 1.65 * Math.cos(y * .019) + 2 * y / h);
  }

  const roads: Point[][] = [];
  rows.forEach((row, i) => {
    const bridge = bridges[i]!;
    const junctions = row.map(p => ({ x: p.x, y: p.y + 3 }));
    const points: Point[] = [];
    for (let j = 1; j < junctions.length; j++) {
      const a = junctions[j - 1]!, b = junctions[j]!;
      const bend = j === junctions.length - 1 ? 0 : ((j + i) % 2 ? 13 : -13);
      for (let step = 0; step <= 40; step++) {
        const t = step / 40;
        const x = a.x + t * (b.x - a.x);
        points.push({ x, y: bridge.y + Math.sin(t * Math.PI) ** 2 * bend });
      }
    }
    roads.push(points);
    const prev = rows[i - 1];
    if (!prev) return;
    for (const side of [0, -1]) {
      const a = prev.at(side)!, b = row.at(side)!;
      const points: Point[] = [];
      for (let step = 0; step <= 30; step++) {
        const t = step / 30;
        const bulge = (side ? 1 : -1) * Math.sin(t * Math.PI) * Math.min(49, Math.abs(b.y - a.y) * .38);
        points.push({ x: a.x + (b.x - a.x) * t * t * (3 - 2 * t) + bulge, y: a.y + (b.y - a.y) * t });
      }
      roads.push(points);
    }
  });
  for (const [thickness, shade] of [[16, "#628d3a50"], [14.4, "#d9a461"], [12.8, "#ffdf98"], [9, "#fbd48a"]] as const) {
    ctx.beginPath();
    for (const line of roads) {
      if (!line.length) continue;
      ctx.moveTo(line[0]!.x, line[0]!.y);
      for (const p of line) ctx.lineTo(p.x, p.y);
    }
    ctx.lineWidth = thickness;
    ctx.strokeStyle = shade;
    ctx.stroke();
  }
  for (const line of roads) for (let k = 1; k < line.length; k += 3) {
    const p = line[k]!;
    oval(p.x + rand() * 6 - 3, p.y + rand() * 6 - 3, rand() * 1.5 + .7, .94, k % 2 ? "#cc854659" : "#fff7cd9e");
  }

  for (const [edge, shade] of [
    [5, "#7db34d"], [3, "#f4ca79"], [1.3, "#b48c51"], [0, "#2d9ea9"],
    [-1.6, "#53ccd7"], [-3, "#55cde9"], [-6, "#50bee7"],
  ] as const) {
    ctx.fillStyle = shade;
    ctx.beginPath();
    for (const side of [1, -1]) {
      for (let y = side > 0 ? horizon : yMax; y >= horizon && y <= yMax; y += 2 * side) {
        const spread = Math.max(.4, radius(y) + edge * Math.min(1, (y - horizon) / 16));
        ctx.lineTo(waterX(y) + side * spread, y);
      }
    }
    ctx.closePath();
    ctx.fill();
  }
  for (let y = horizon + 6; y < yMax; y += 3.5 + 6 * rand()) {
    const x = waterX(y), r = radius(y), sign = rand() > .5 ? 1 : -1;
    oval(x + .57 * sign * r, y, .29 * r, .67, "#d0fffcc7", -.18);
    if (rand() < .4) oval(x - .35 * sign * r, y - 2, .26 * r, .6, "#9fecfd", -.18);
    if (rand() < .2) {
      clay(x + sign * (r + 3), y, 4.7, 3.5, ["#ebe4cc", "#bcb99d", "#617b6d"]);
      sprout(x + sign * (r + 7), y + 2, .64);
    }
  }
  for (const b of bridges) move(b.x, b.y, 1, () => {
    soft(2, 9, 25, 8, "#185d838f");
    path("M-20 7Q0 2 20 7", "#824b34", 7);
    for (let j = -4; j <= 4; j++) {
      const y = -10 + .18 * j * j;
      block(j * 5 - 2.5, y, 5, 15, 1.4, blend(y, y + 16, "#ba6339", "#f9bd66", "#db8e48"));
      block(j * 5 - 2, y + 1, 1.4, 13, .6, "#ffe19f");
    }
    for (const side of [-1, 1]) {
      for (const x of [-18, 18]) {
        block(x - 2.5, 7 * side - 8, 5, 12, 2, "#a45b30");
        oval(x, 7 * side - 8, 2.5, 1.5, "#ffe3a3");
      }
      move(0, 7 * side - 6, 1, () => {
        path("M-18 1Q0 -4 18 1", "#b46c30", 3.5);
        path("M-18 0Q0 -5 18 0", "#ffdc7e", 1.6);
      });
    }
  });

  // Groves cluster around the farm edges; leave paths, models and labels clear.
  const groves: { x: number; y: number; height: number }[] = [];
  for (let y = horizon + 5; y < yMax; y += 18) {
    for (let x = xMin; x < xMax; x += 18) {
      const px = x + rand() * 14, py = y + rand() * 14;
      const border = Math.min(px, w - px, h - py, py - horizon);
      // Reserve most of the detail for the visible field. The less dense
      // woodland beyond it also leaves expansion room when panning.
      const ratio = border < -18 ? .18 : border < 14 ? .68 : border < 34 ? .4 : .115;
      if (rand() > ratio * density / (w * h)) continue;
      if (Math.abs(px - waterX(py)) < radius(py) + 13) continue;
      if (nodes.some(p => Math.abs(p.x - px) < 55 && py - p.y < 68 && py - p.y > -35)) continue;
      if (roads.some(line => line.some(p => Math.hypot(p.x - px, p.y - py) < 19))) continue;
      const height = Math.min(16 + rand() * (border < 10 ? 33 : 19), py - horizon + 13);
      groves.push({ x: px, y: py, height });
    }
  }
  for (const t of groves.sort((a, b) => a.y - b.y)) {
    tree(t.x, t.y, t.height, choose([apple, jade, pine]), rand() < .31);
  }

  for (const p of nodes) {
    move(p.x, p.y, 1, () => {
      soft(2, 10, 52, 18, "#385140ae");
      oval(0, 5, 43, 17.3, "#599241");
      oval(0, 2, 43, 17.5, blend(-16, 20, "#9bd442", "#e3ef76", "#9fd442"));
      oval(-4, 0, 36, 13, "#e8f38295");
      for (const s of [-1, 1]) {
        sprout(36 * s, 8, .86, s === 1 ? jade : apple);
        blossom(33 * s, 10, 3.2, s === 1 ? chalk : sun);
      }
      models.get(p.id)?.();
    });
  }
  ctx.restore();
}
