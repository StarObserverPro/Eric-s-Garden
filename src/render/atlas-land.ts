import * as THREE from "three";
import { ClayBatch, TAU, type Point } from "./clay-batch";
import type { Place } from "../game/farm-map";

type Site = { id: Place; x: number; z: number };
type Plan = { x: number; z: number };
const { smoothstep, lerp } = THREE.MathUtils;
const { sin, cos, abs, hypot, max, min, PI } = Math;
const still = [0, 0, 0] satisfies Point;
const ink = new THREE.Color();

// Continuous strips share the same packed attributes as the other clay
// solids, so paths and grass can share a draw call and receive real shadows.
function strip(batch: ClayBatch, rows: number, columns: number,
  sample: (row: number, column: number) => void, reverse = false) {
  const first = batch.xyz.length / 3;
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) {
    sample(r, c);
    if (!r || !c) continue;
    const i = first + r * columns + c;
    if (reverse) batch.indices.push(i, i - 1, i - columns, i - 1, i - columns - 1, i - columns);
    else batch.indices.push(i, i - columns, i - 1, i - 1, i - columns, i - columns - 1);
  }
}
function vertex(batch: ClayBatch, x: number, y: number, z: number, color: THREE.Color, shade = 1) {
  batch.xyz.push(x, y, z);
  batch.rgb.push(color.r * shade, color.g * shade, color.b * shade);
  batch.uv.push(x, z);
}

// Measured in units of the local toy village, with the planting surface at
// zero. The caller can rearrange the districts without supplying a new mesh.
export function makeAtlasLand(points: readonly Site[], unit: number): THREE.Group {
  const land = new THREE.Group();
  land.name = "Eric's valley";
  if (!points.length || !(unit > 0)) return land;
  land.scale.setScalar(unit);
  const sites = points.map(p => ({ id: p.id, x: p.x / unit, z: p.z / unit }))
    .sort((a, b) => a.z - b.z || a.x - b.x);
  const rows: Site[][] = [];
  for (const p of sites) {
    const last = rows.at(-1);
    if (last && abs(last[0]!.z - p.z) < .35) last.push(p);
    else rows.push([p]);
  }
  let state = 121947;
  const rnd = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const one = (colors: number[]) => colors[Math.floor(rnd() * colors.length)]!;
  const dx = max(7, ...sites.map(p => abs(p.x))) + 2.9;
  const dz = max(6, ...sites.map(p => abs(p.z))) + 2.6;
  const grass = new ClayBatch(), stream = new ClayBatch(), props = new ClayBatch(), forest = new ClayBatch();
  const nearest = (x: number, z: number) => {
    let d = Infinity;
    for (const p of sites) d = min(d, (p.x - x) ** 2 + (p.z - z) ** 2);
    return Math.sqrt(d);
  };

  // Keep one channel all the way across the valley. Near a crossing the
  // banks run straight under the deck, then swing out through the meadows.
  const bridges = rows.map(row => {
    const last = row.at(-1)!, prev = row.at(-2);
    return { z: last.z, x: prev ? (prev.x + last.x) / 2 : last.x + 3.4 };
  });
  const river = (z: number) => {
    const k = bridges.findIndex(b => b.z > z);
    if (k < 1) {
      const b = bridges[k === 0 ? 0 : bridges.length - 1]!;
      const t = z - b.z;
      return b.x + smoothstep(abs(t), 1, 5) * (2.8 * sin(.39 * t) + 1.3 * sin(.88 * t));
    }
    const a = bridges[k - 1]!, b = bridges[k]!;
    const t = smoothstep(z, a.z + .85, b.z - .85);
    return lerp(a.x, b.x, t) + .28 * sin(TAU * t) * sin(PI * t);
  };
  const width = (z: number) => {
    const free = min(...bridges.map(b => abs(z - b.z)));
    const variation = smoothstep(free, .75, 2.4);
    const wanted = .65 + variation * (.23 + .16 * sin(1.42 * z) + .1 * sin(z * 3.12));
    return min(wanted + .78 * smoothstep(free, 4, 13), max(.31, nearest(river(z), z) - 2.04));
  };
  const relief = (x: number, z: number) => {
    const edge = hypot(max(0, abs(x) - dx), max(0, abs(z) - dz));
    const rise = smoothstep(edge, 0, 6) * 1.6 + smoothstep(edge, 6, 18) * 4.1;
    return rise * (.61 + .3 * sin(.48 * x + .16 * z) * cos(.37 * z - .24 * x)
      + .26 * cos(.77 * z + .29 * x) + .11 * sin(.86 * x - .49 * z));
  };

  // Place the trees and hedgerows before meshing, so their contact darkening
  // is part of the actual grass fabric. No floating decals on the hillside.
  const shade: { x: number; z: number; r: number; amount: number }[] = [];
  const roads: Plan[] = [];
  function path(a: Plan, b: Plan, bend: number) {
    const length = hypot(b.x - a.x, b.z - a.z);
    if (length < .3) return;
    const n = Math.ceil(length / .185);
    const ux = (b.x - a.x) / length, uz = (b.z - a.z) / length;
    const offsets = [-1.09, -1, -.86, -.68, 0, .68, .86, 1, 1.09];
    const colors = [0x7ba844, 0xcb974e, 0xe8ad64, 0xffd892, 0xffdf9d, 0xffd78d, 0xefbb72, 0xbf934d, 0x7ba844];
    strip(grass, n + 1, offsets.length, (j, i) => {
      const t = j / n;
      const sweep = sin(PI * t) ** 2 * bend;
      const cx = lerp(a.x, b.x, t) - uz * sweep, cz = lerp(a.z, b.z, t) + ux * sweep;
      const turn = Math.atan2(uz, ux) + Math.atan(PI * bend * sin(TAU * t) / length);
      const f = offsets[i]!;
      const w = .425 + .027 * sin(cx * 2 + cz * 1.7) + .017 * sin(cz * 3 - cx * 4);
      const x = cx - sin(turn) * w * f, z = cz + cos(turn) * w * f;
      if (!i) roads.push({ x: cx, z: cz });
      const y = .039 - .051 * f ** 4 - .054 * (1 - smoothstep(nearest(x, z), .74, 1.49));
      vertex(grass, x, y, z, ink.setHex(colors[i]!), .94 + .06 * sin(3 * x + z) ** 2);
    }, true);
  }
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!, bridge = bridges[i]!;
    for (let k = 1; k < row.length; k++) {
      const a = row[k - 1]!, b = row[k]!;
      if (k === row.length - 1) {
        path(a, { x: bridge.x - .99, z: bridge.z }, .083);
        path({ x: bridge.x + .99, z: bridge.z }, b, -.083);
      } else path(a, b, .43 * ((i + k) % 2 ? 1 : -1));
    }
    const prev = rows[i - 1];
    if (prev) {
      path(prev[0]!, row[0]!, 1.03);
      if (row.length > 1 && prev.length > 1) path(prev.at(-1)!, row.at(-1)!, -.79);
    }
    if (row.length < 2) continue;
    const { x, z } = bridge;
    const crown = (d: number) => .175 * (1 - (d / 1.24) ** 2);
    for (let j = -5; j <= 5; j++) {
      const d = j * .222;
      props.pad([x + d, crown(d), z], [.217, .112, 1.15 + rnd() * .04], .034,
        one(i % 2 ? [0xd98648, 0xed994b, 0xe28943] : [0xf4a958, 0xe7a253, 0xf6b966, 0xefab59]), [0, 0, -.224 * d]);
    }
    for (const s of [-1, 1]) {
      for (const j of [-1, 0, 1]) {
        const d = j * .96;
        const y = crown(d) + .45;
        props.turn([x + d, 0, z + .52 * s], 0x975833,
          [[-.4, 0, .51], [-.4, .08, .7], [y, .08, 1], [y + .035, .054, 1], [y + .035, 0, 1]], 8);
        props.ball([x + d, y + .041, z + .52 * s], [.099, .066, .099], 0xffd681);
      }
      for (const j of [-1, 1]) props.pad([x + .48 * j, .468, z + .52 * s],
        [1.03, .09, .1], .039, 0xffba62, [0, 0, -.107 * j]);
    }
  }
  function nearRoad(x: number, z: number, margin: number) {
    return roads.some(b => abs(b.x - x) < margin && hypot(x - b.x, z - b.z) < margin);
  }
  const heightAt = (x: number, z: number) => {
    const bank = abs(x - river(z)) - width(z);
    return relief(x, z) * smoothstep(bank, .08, 3.2);
  };
  const open = (x: number, z: number, r: number) => nearest(x, z) > 1.84 + r
    && abs(x - river(z)) > width(z) + .29 + r && !nearRoad(x, z, .44 + r);
  const twig = [0x70b53b, 0x92cd32, 0x6faa36, 0x60bb54, 0x469e46];
  function tree(x: number, z: number, h: number, far: boolean) {
    const y = heightAt(x, z);
    const batch = far ? forest : props;
    const green = one([0x218c57, 0x339f57, 0x72b544, 0x409f47, 0x629f34, 0x8db52f]);
    const angle = rnd() * TAU;
    const r = h * (.25 + rnd() * .08);
    shade.push({ x, z, r: r * 1.56, amount: .44 });
    batch.turn([x, y, z], 0xae673e, [[-.22, 0, .45], [-.22, r * .28, .56],
      [h * .47, r * .18, 1], [h * .52, 0, .8]], 6);
    if (rnd() < .38) {
      for (let j = 0; j < (far ? 1 : 2); j++) {
        const start = h * (.25 + j * .24), d = r * (1.1 - .27 * j);
        const len = h * (far ? .75 : .5);
        batch.turn([x, y + start, z], j ? 0x68c15d : green, [
          [0, 0, .56], [.01, d * .83, .62], [.11 * len, d, .86],
          [.29 * len, .91 * d, .97], [.92 * len, .25 * d, 1], [len, 0, 1],
        ], far ? 7 : 10);
      }
    } else {
      batch.ball([x, y + h * .635, z], [r, h * .37, r * .96], green, [.08, angle, .06], far ? 7 : 10);
      if (!far) {
        for (const s of [-1, 1]) batch.ball([x + cos(angle) * r * .65 * s, y + h * (.55 + s * .067),
          z + sin(angle) * r * .65 * s], [r * .61, r * .76, r * .61], s === 1 ? one(twig) : green, still, 8);
        if (rnd() < .39) for (let i = 0; i < 5; i++) {
          const t = angle + i * TAU / 5;
          batch.ball([x + cos(t) * r * .91, y + h * (.71 + .07 * sin(i * 7)), z + sin(t) * r * .91],
            [.113, .116, .113], 0xff593b, still, 6);
        }
      }
    }
  }
  for (let i = 0; i < 182; i++) {
    const t = TAU * i / 182;
    const r = 1 / max(abs(cos(t)) / dx, abs(sin(t)) / dz) + 1.25 + rnd() * 7.5;
    const x = r * cos(t), z = r * sin(t);
    if (open(x, z, .5)) tree(x, z, 1.56 + rnd() * 2.23, true);
  }
  for (let i = 0; i < 52; i++) {
    const t = TAU * i / 52 + .052 * rnd();
    const r = 1 / max(abs(cos(t)) / dx, abs(sin(t)) / dz) + rnd() * 1.95 - .92;
    const x = r * cos(t), z = r * sin(t);
    if (open(x, z, .7)) tree(x, z, 1.18 + rnd() * 1.45, false);
  }
  const flower = (x: number, z: number, s: number, hue: number) => {
    const turn = rnd() * TAU;
    props.ball([x, s * .56, z], [s * .12, s * .72, s * .12], 0x518a2f, still, 5);
    for (let i = 0; i < 5; i++) {
      const a = turn + i * TAU / 5;
      props.ball([x + .5 * s * sin(a), s * 1.17, z + .5 * s * cos(a)], [.38 * s, .33 * s, .5 * s],
        hue, [.12, a, 0], 5);
    }
    props.ball([x, s * 1.39, z], [s * .39, s * .29, s * .39], 0xffb32d, still, 6);
  };
  function clump(x: number, z: number, r: number) {
    const tint = one(twig);
    shade.push({ x, z, r: r * 1.74, amount: .4 });
    for (let j = -1; j <= 1; j++) {
      const cx = x + r * j * .77, cz = z + r * (rnd() - .5) * .61;
      const u = r * (1.04 - abs(j) * .29);
      props.ball([cx, heightAt(cx, cz) + u * .4, cz], [u, u * (1.02 + .26 * rnd()), u],
        j === 1 ? one(twig) : tint, still, 7);
    }
  }
  for (let i = 0; i < 162; i++) {
    const x = (rnd() * 2 - 1) * (dx + 1.4), z = (rnd() * 2 - 1) * (dz + 1.4);
    if (!open(x, z, .28)) continue;
    if (i % 3 === 0 && open(x, z, .48)) clump(x, z, .22 + rnd() * .26);
    else if (abs(x) < dx && abs(z) < dz) {
      const a = rnd() * TAU, h = .12 + rnd() * .18;
      for (let j = -1; j <= 1; j++) {
        props.ball([x + cos(a) * j * h * .27, h * .43, z - sin(a) * j * h * .27],
          [h * .18, h * .54, h * .12], one(twig), [.24, a, -.65 * j], 5);
      }
      if (i % 2) flower(x, z, .118 + .049 * rnd(), one([0xffffff, 0xffc832, 0xff94b7, 0xffefe8]));
    }
  }
  for (let i = 0; i < 95; i++) {
    const p = roads[Math.floor(rnd() * roads.length)];
    if (!p) break;
    const x = p.x + (rnd() - .5) * .68, z = p.z + (rnd() - .5) * .68;
    if (nearest(x, z) < 1.8 || abs(x - river(z)) < width(z) + .58 || !nearRoad(x, z, .35)) continue;
    const r = .035 + rnd() * .06;
    props.ball([x, .031, z], [r, .032, .68 * r], one([0xffecbd, 0xffefc0, 0xeab374]), [0, rnd() * PI, 0], 5);
  }

  // Garden borders follow a few short sections of each lawn rather than
  // surrounding each building with a separate ring of identical props.
  for (const p of sites) {
    const start = rnd() * TAU;
    for (let j = 0; j < 3; j++) {
      const a = start + j * 2.19, r = 2.09 + rnd() * .24;
      const x = p.x + r * cos(a), z = p.z + r * sin(a);
      if (!open(x, z, .21)) continue;
      if (j === 0 && open(x, z, .36)) {
        tree(x, z, 1.03 + .46 * rnd(), false);
        continue;
      }
      const color = one([0xff8056, 0xff92b6, 0xffebb9, 0xffed76, 0xb793e9]);
      for (let k = -1; k <= 1; k++) {
        const fx = x - .294 * sin(a) * k, fz = z + .294 * cos(a) * k;
        if (!open(fx, fz, .122)) continue;
        const radius = .117 + rnd() * .076;
        props.ball([fx, .052, fz], [.16, .116, .166], one(twig), still, 6);
        flower(fx, fz, radius + .064, k === 1 ? 0xfffbdd : color);
      }
    }
  }

  // Allocate samples near the banks and under the playable area, then
  // stretch the same surface to form the distant wooded ridges.
  const extent = Math.ceil((dz + 1.6) * 4), n = extent + 17;
  const across = Math.ceil((dx + 6) * 3.5), m = across + 15;
  const crossZ = (i: number) => .25 * i + Math.sign(i) * .18 * max(0, abs(i) - extent) ** 2;
  const sand = new THREE.Color(0xffd18a), pale = new THREE.Color(0xc0da62);
  const sky = new THREE.Color(0x82c9bd), wet = new THREE.Color(0x529963);
  const banks = [0, .06, .14, .26, .39];
  for (const p of sites) shade.push({ x: p.x, z: p.z, r: 2.06, amount: .43 });
  // Bucket the contacts by scan line; far hills need no per-object work.
  const sections = Array.from({ length: n * 2 + 1 }, (_, i) => {
    const z = crossZ(i - n);
    return { z, center: river(z), w: width(z), marks: shade.filter(p => abs(p.z - z) < p.r) };
  });
  strip(grass, sections.length, 2 * m + 1, (i, j) => {
    const { z, center, w, marks } = sections[i]!;
    const k = abs(j - m);
    const bank = k < 2 ? w * (k * .36 - 1) : k === 2 ? -.12
      : k < 8 ? banks[k - 3]! : .39 + (k - 7) * .286 + max(0, k - across) ** 2 * .23;
    const x = center + Math.sign(j - m) * (bank + w);
    const distance = hypot(max(0, abs(x) - dx), max(0, abs(z) - dz));
    const y = relief(x, z) * smoothstep(bank, .08, 3.2)
      + (k < 8 ? [-.46, -.37, -.28, -.152, -.086, -.022, .019, 0][k]! : 0);
    const v = .51 + .22 * sin(.82 * x + .51 * z) + .18 * sin(1.2 * z - .48 * x) + .09 * cos(x * 2 + z * 2.54);
    ink.setHex(0x80be4e).lerp(pale, v).lerp(wet, .62 * smoothstep(distance, .8, 7));
    ink.lerp(sky, smoothstep(distance, 5, 19) * .76);
    if (k < 7) ink.lerp(sand, 1 - smoothstep(bank, .04, .26)).multiplyScalar(.52 + .48 * smoothstep(y, -.27, .04));
    let dark = 1;
    for (const p of marks) {
      const q = 1 - ((x - p.x) ** 2 + (z - p.z) ** 2) / (p.r * p.r);
      if (q > 0) dark *= 1 - q * q * p.amount;
    }
    vertex(grass, x, y, z, ink, max(.45, dark));
  });

  const waterline = -.13;
  const shoal = new THREE.Color(0x6ce9de);
  strip(stream, sections.length, 11, (i, j) => {
    const { z, center, w } = sections[i]!;
    const f = (j - 5) / 5;
    const x = center + (w + .042) * f;
    const wave = .55 * sin(x * 5 + z * 3) + .45 * sin(z * 6 - x * 3);
    ink.setHex(0x35b7dc).lerp(shoal, f * f * .88 + .06 * wave);
    vertex(stream, x, waterline + .013 * wave, z, ink, .96 + .04 * wave);
  });
  for (let i = 0; i < 81; i++) {
    const z = (rnd() * 2 - 1) * (dz + 4);
    if (bridges.some(b => abs(b.z - z) < .74)) continue;
    const x = river(z), w = width(z), s = rnd() > .5 ? -1 : 1;
    if (i % 2) {
      const r = .059 + rnd() * .101;
      const px = x + s * (w + .05);
      props.ball([px, -.074, z], [r, r * .81, r * 1.29], one([0xe9c58f, 0x94948c, 0xcfb292, 0xb2aba0]),
        [0, .68 * rnd(), 0], 7);
      if (i % 3 && abs(z) < dz) for (const d of [-1, 0, 1]) {
        const h = .19 + .14 * rnd();
        props.ball([px + s * .18 + d * .057, h * .42, z], [.041, h * .69, .058],
          one([0xa8c332, 0x69b541, 0x428e43]), [d * .23, .44, d * .33], 6);
      }
    } else {
      stream.ball([x + .66 * s * w * rnd(), waterline + .011, z],
        [.072 + rnd() * .116, .013, .036], 0xb7f9ec, [0, .42 * rnd(), 0], 7);
    }
  }
  const clay = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:.86 });
  // An arc-length path makes the ducklings follow the same wake even
  // through the hairpin turns. Leave space for both bridge approaches.
  if (bridges.length>1 && bridges[1]!.z - bridges[0]!.z > 4.5) {
    const start = bridges[0]!.z, gap = bridges[1]!.z - start;
    const orbit = new THREE.CatmullRomCurve3(Array.from({length:56},(_,i)=>{
      const a = TAU*i/56;
      const z = start + gap/2 + (gap/2-1.18)*cos(a);
      const x = river(z)+min(.41,width(z)-.238)*sin(a);
      return new THREE.Vector3(x,waterline,z);
    }),true);
    const distance = orbit.getLength(), pos = new THREE.Vector3(), dir = new THREE.Vector3();
    const flotilla = [1,.68,.59].map((size,i)=>{
      const body = new ClayBatch(), down = i ? 0xffd635 : 0xfff3d1;
      body.ball([0,.054,0],[.163,.14,.227],down,still,10);
      body.ball([0,.202,-.124],[.135,.139,.13],down,still,10);
      body.ball([0,.177,-.263],[.081,.038,.075],0xff8a21,still,8);
      body.ball([0,.122,.18],[.071,.053,.124],down,[-.47,0,0],8);
      for (const s of [-1,1]) {
        body.ball([.091*s,.239,-.209],[.024,.025,.023],0x482c2a,still,6);
        body.ball([.182*s,.014,.133],[.024,.016,.155],0xb7fbff,[0,.33*s,0],6);
      }
      const duck = body.mesh(land,clay,"Brook duck "+i,false);
      duck.scale.setScalar(size);
      return duck;
    });
    land.userData.tick = (t:number) => {
      flotilla.forEach((duck,i)=>{
        const u = (.35+(t*.42+.054*sin(t*2.3-i)-i*.62)/distance)%1;
        orbit.getPointAt(u,pos);
        orbit.getTangentAt(u,dir);
        duck.position.copy(pos);
        duck.position.y += .008*sin(4.2*t-i);
        duck.rotation.set(0,Math.atan2(-dir.x,-dir.z),.048*sin(t*5-2*i),"YXZ");
      });
    };
    land.userData.tick(0);
  }
  grass.mesh(land, clay, "Sculpted meadow and sand tracks", false);
  forest.mesh(land, clay, "Hillside orchard", false);
  props.mesh(land, clay, "Wooden bridges, hedges and wildflowers");
  stream.mesh(land, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .27 }), "Brook", false);
  return land;
}
