import * as THREE from "three";
import { regionOf, type SceneId } from "../game/journey";
import { ClayBatch, GRASS, TAU, type Point } from "./clay-batch";
import { apiary, camp, falls, harbor, lighthouse, market, orchard } from "./miniatures";

const landmarkX = -3.23, landmarkZ = -4.62;

// Clay grain, including short thumbprints. Red carries relief; the compressed
// ridges in the same pattern are a little smoother in the green channel.
export function thumbprints(random: () => number) {
  const size = 256, data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = i / size, v = j / size;
      const x = (u - .5) * 4, y = (v - .5) * 3 + x * .19;
      const r = Math.hypot(x + .11 * y * y, y);
      const print = Math.max(0, 1 - r * r) * Math.sin(r * 86 + .2 * Math.sin(20 * x));
      const grain = random() - .5;
      const pores = random() < .038 ? -.28 : 0;
      const idx = 4 * (j * size + i);
      data[idx] = 131 + 93 * grain + 64 * print + 180 * pores;
      data[idx + 1] = 222 + 19 * grain - 20 * print - 64 * pores;
      data[idx + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    vertexColors: true, roughnessMap: texture, bumpMap: texture, bumpScale: .92,
  });
}

// The axle faces the beds; everything on the rotor is in hub coordinates.
function windmill(group: THREE.Group, material: THREE.Material) {
  const tower = new ClayBatch(), fan = new ClayBatch();
  const white = 0xffefd0, red = 0xe9543d, blue = 0x4390aa;
  tower.turn([0, 0, 0], white, [[-.04, 0, .55], [-.04, .75, .62], [.08, .81, .84],
    [.28, .8, 1], [1.52, .58, 1], [1.65, .53, .85], [1.65, 0, .8]], 24);
  tower.turn([0, 0, 0], red, [[1.56, 0, .5], [1.57, .72, .54], [1.63, .84, .86], [1.75, .84, 1],
    [1.83, .76, 1], [2.23, .38, 1], [2.34, .18, 1], [2.35, 0, .9]], 32);
  tower.ball([0, 2.37, 0], [.14, .14, .14], 0xffb32b, [0, 0, 0], 14);
  tower.pad([0, .32, .77], [.48, .76, .16], .067, blue, [-.12, 0, 0]);
  tower.ball([.12, .37, .86], [.047, .047, .04], 0xffcc51);
  for (let side = 1; side <= 3; side++) {
    const a = side * TAU / 4;
    const windowAt = (dy: number, depth: number): Point => [depth * Math.sin(a), dy, depth * Math.cos(a)];
    tower.ball(windowAt(.95, .7), [.26, .26, .08], red, [0, a, 0], 14);
    tower.ball(windowAt(.95, .74), [.195, .195, .06], 0x46758d, [0, a, 0], 14);
    tower.pad(windowAt(.95, .79), [.042, .4, .04], .017, white, [0, a, 0]);
    tower.pad(windowAt(.95, .79), [.4, .042, .04], .017, white, [0, a, 0]);
  }
  tower.ball([0, 1.59, .83], [.14, .14, .21], 0xa8532d);
  const mill = tower.mesh(group, material, "Strawberry windmill");
  mill.position.set(landmarkX, GRASS, landmarkZ);
  mill.rotation.y = .29;
  for (let i = 0; i < 4; i++) {
    const angle = i * TAU / 4;
    const point = (r: number, depth: number): Point => [-Math.sin(angle) * r, Math.cos(angle) * r, depth];
    fan.pad(point(.52, 0), [.125, 1.02, .11], .04, 0xf8b15e, [0, 0, angle]);
    fan.pad(point(.84, .034), [.34, .75, .115], .055, 0xfff9e4, [0, 0, angle]);
    fan.pad(point(1.035, .095), [.32, .087, .035], .016, 0xff9f38, [0, 0, angle]);
  }
  fan.ball([0, 0, .066], [.232, .232, .115], red, [0, 0, 0], 16);
  fan.ball([0, 0, .14], [.157, .157, .101], 0xffcd37, [0, 0, 0], 16);
  const rotor = fan.mesh(mill, material, "Turning sails");
  rotor.position.set(0, 1.59, 1);
  return rotor;
}

// A soft contact under small objects survives even when the shadow map is
// disabled. These marks belong to the grass only, never to the moving toys.
function groundContacts(group: THREE.Group, marks: [number, number, number, number][]) {
  const positions: number[] = [], colors: number[] = [], triangles: number[] = [];
  for (const [x, z, width, depth] of marks) {
    const center = positions.length / 3;
    positions.push(x, GRASS + .004, z);
    colors.push(1, 1, 1, .56);
    for (let i = 0; i < 12; i++) {
      const t = i * TAU / 12;
      positions.push(x + width * Math.cos(t), GRASS + .004, z + depth * Math.sin(t));
      colors.push(1, 1, 1, 0);
      triangles.push(center, center + 1 + (i + 1) % 12, center + i + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(triangles);
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  const shade = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    color: 0x506528, transparent: true, vertexColors: true, depthWrite: false,
  }));
  shade.name = "Pressed grass contacts";
  group.add(shade);
}

export function makeClay(scene: SceneId = "meadow") {
  const district = regionOf(scene);
  const group = new THREE.Group();
  group.name = "Modelling clay garden";
  let seed = 371;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const pick = (colors: number[]) => colors[Math.floor(random() * colors.length)]!;
  const soil = new ClayBatch(), grass = new ClayBatch(), props = new ClayBatch();
  const clay = thumbprints(random);
  const contacts: [number, number, number, number][] = [];
  const lake = district === "lake";
  grass.meadow(scene);
  grass.mesh(group, clay, "Pressed meadow", false);
  soil.pad([0, -.22, 0], [7.03, .31, 5.38], .44, 0xffaf57, [0, 0, 0], true);
  soil.pad([0, -.14, 0], [6.62, .16, 4.98], .32, 0x854429, [0, 0, 0], true);
  for (let j = 0; j < 12; j++) {
    const x = (j % 4 - 1.5) * 1.65, z = (Math.floor(j / 4) - 1) * 1.65;
    soil.pad([x, -.12, z], [1.634, .24, 1.634], .235, pick([0xc27c50, 0xc87e4e, 0xbf7447]), [0, 0, 0], true);
    // Let the crop and the wet patch own the middle of each bed.
    for (let k = 0; k < 9; k++) {
      const a = k * TAU / 9 + random() * .38;
      const r = (.54 + random() * .12) / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)));
      const size = .022 + random() * .045;
      soil.ball([x + r * Math.cos(a), -.008, z + r * Math.sin(a)], [size, size * .68, size * .86],
        pick([0xe7a869, 0xbc6437, 0x9b5635, 0xe79558]), [0, a, 0], 7);
    }
  }
  soil.mesh(group, clay, "Rolled edging and twelve beds");

  function fence(x: number, z: number, count: number, yaw: number) {
    const at = (along: number, y: number, front = 0): Point => [
      x + Math.cos(yaw) * along + Math.sin(yaw) * front, GRASS + y,
      z - Math.sin(yaw) * along + Math.cos(yaw) * front,
    ];
    for (const h of [.26, .59]) {
      props.pad(at(0, h, -.109), [.49 * count, .16, .146], .059, 0xc8793b, [0, yaw, 0]);
    }
    for (let k = 0; k < count; k++) {
      const t = (k - (count - 1) / 2) * .49;
      const foot = at(t, 0);
      contacts.push([foot[0], foot[2], .39, .4]);
      const h = .86 + random() * .19;
      props.pad(at(t, h / 2 - .03), [.313, h, .18], .08,
        pick([0xffd18a, 0xffc075, 0xfebe77]), [0, yaw, (random() - .5) * .087]);
      props.ball(at(t, .59, .086), [.042, .042, .025], 0xae643b, [0, yaw, 0], 6);
    }
  }
  if (!lake && scene !== "market") {
    if (scene === "falls" || scene === "camp") fence(-.12, -4.19, 4, .12);
    else fence(-.79, -4.19, 6, .12);
    if (scene !== "orchard") fence(2.71, -4.17, 6, -.105);
  }
  fence(5.08, -2.26, 5, -1.34);
  fence(5.36, .82, 5, -1.65);
  fence(-5.44, -.45, 8, 1.52);
  fence(-4.97, 3.55, 4, 2.19);
  fence(4.34, 4.29, 6, -2.8);
  fence(-2.68, 4.67, 5, 3.07);

  // End the trail on the flat top, before the curved edge of the meadow.
  for (let i = 0; i < 6; i++) {
    const x = .38 + .82 * Math.sin(i * .58), z = 3.15 + i * .62;
    contacts.push([x, z, .81, .46]);
    props.ball([x, GRASS - .03, z], [.59, .12, .31], pick([0xffd190, 0xffe6a7, 0xf4c48a]),
      [0, (random() - .5) * .5, 0], 18);
  }

  function tuft(x: number, z: number, h: number) {
    contacts.push([x, z, h * .76, h * .76]);
    const tilt = random() * TAU;
    for (let k = -1; k <= 1; k++) {
      const yaw = tilt + k * .62;
      const d = h * k * .26;
      props.ball([x + d * Math.cos(yaw), GRASS + h * .28, z - d * Math.sin(yaw)], [h * .16, h * .47, h * .105],
        pick([0x569c3c, 0x9cd53f, 0x70bd32, 0x94c61b]), [.29, yaw, -k * .74], h > .41 ? 9 : 6);
    }
  }
  function bloom(x: number, z: number, r: number, color: number) {
    contacts.push([x, z, r * 1.64, r * 1.64]);
    const b = GRASS + r * 1.22, tilt = random() * TAU;
    props.ball([x, GRASS + r * .64, z], [.022, r * .75, .022], 0x5f9e39, [0, 0, 0], 6);
    for (let i = 0; i < 5; i++) {
      const a = tilt + TAU * i / 5;
      props.ball([x + .56 * r * Math.sin(a), b, z + .56 * r * Math.cos(a)],
        [r * .41, r * .29, r * .51], color, [.22, a, 0], 8);
    }
    props.ball([x, b + r * .23, z], [r * .45, r * .32, r * .45], 0xffb621, [0, 0, 0], 7);
  }
  function toadstool(x: number, z: number, s: number) {
    contacts.push([x, z, s * .4, s * .4]);
    props.ball([x, GRASS + .15 * s, z], [.14 * s, .22 * s, .14 * s], 0xffe8bc, [0, 0, 0], 10);
    props.ball([x, GRASS + .36 * s, z], [.29 * s, .21 * s, .29 * s], 0xf44937, [0, 0, 0], 14);
    for (let j = 0; j < 5; j++) {
      const a = j * TAU / 5;
      props.ball([x + .186 * s * Math.sin(a), GRASS + .51 * s, z + .186 * s * Math.cos(a)],
        [.048 * s, .024 * s, .061 * s], 0xffefca, [.56, a, 0], 6);
    }
    props.ball([x, GRASS + .559 * s, z], [.074 * s, .023 * s, .074 * s], 0xffefda, [0, 0, 0], 7);
  }
  // Vary patch size and colour grouping. Keep the front corners low so
  // neither the tool shelf nor any plot is competing with a tall prop.
  const patches: Point[] = [[-4.1, 3.08, 1.23], [4.26, -3.06, 1.1], [-4.2, -1.71, .8],
    [3.95, 2.46, .8], [-2.38, -3.56, .75], [2.88, 3.63, 1.12]];
  const clearForProps = (x: number, z: number) =>
    (scene === "falls" || scene === "camp") && x < -.66 && z < -2.86
    || scene === "market" && Math.abs(x) > 1 && z < -3.06;
  for (const [x, z, s] of patches) {
    if (clearForProps(x, z) || (scene === "apiary" && z < -2.97)) continue;
    if (lake && z < -2.7) continue;
    toadstool(x, z, s);
    toadstool(x - s * .32, z + s * .26, s * .66);
    tuft(x - .19, z + .36, .44);
  }
  for (let i = 0; i < 23; i++) {
    const a = TAU * (i + random() * .47) / 23;
    const dist = 1 / Math.max(Math.abs(Math.cos(a)) / 4.32, Math.abs(Math.sin(a)) / 3.45);
    const x = Math.cos(a) * dist, z = Math.sin(a) * dist;
    if (clearForProps(x, z) || (lake && z < -2.92)) continue;
    if (z > 2.68 && Math.abs(x - .61) < 1.18) continue;
    const color = pick([0xffffff, 0xffdf57, 0xff91a7, 0xfff8ed]);
    tuft(x - .23, z, .48 + .28 * random());
    bloom(x, z, .175 + random() * .087, color);
    bloom(x + .28, z + .21, .14, i % 3 ? color : 0xffffff);
    props.ball([x + .01, GRASS, z + .32], [.13, .10, .11], pick([0xf5d89c, 0xbda890, 0xffdfa3]));
  }
  for (let i = 0; i < 110; i++) {
    const a = TAU * random(), r = 3.25 + random() * 3.08;
    const x = r * Math.cos(a), z = r * Math.sin(a);
    if (clearForProps(x, z) || (lake && z < -2.98)) continue;
    if (Math.abs(x) < 3.76 && Math.abs(z) < 2.93) continue;
    if (z > 2.68 && Math.abs(x - .38 - .82 * Math.sin((z - 3.15) * .94)) < .74) continue;
    tuft(x, z, .13 + .28 * random());
  }
  // Behind the fence, groups of overlapping scallops with a few light buds.
  for (let i = 0; i < 32; i++) {
    const a = TAU * i / 32;
    if (Math.sin(a) > 0 && Math.abs(Math.cos(a)) < .26) continue;
    const r = 7.46 + random() * .83;
    const x = Math.cos(a) * r, z = Math.sin(a) * r * .82;
    if (lake && z < -2.45) continue;
    const h = .76 + random() * .62;
    const base = GRASS - .53;
    const leaves = scene === "fireworks" ? [0x367d83, 0x4b7ba6, 0x456996] : [0x3d9958, 0x4aae6a, 0x45a752];
    props.ball([x, base, z], [1.5, h, 1.42], pick(leaves), [0, -a, 0], 16);
    // Small pressed leaves form clusters along the inner face of the hedge.
    const yaw = Math.PI * 1.5 - a;
    const leafCount = (i * 7) % 5;
    for (let k = 0; k < leafCount; k++) {
      const side = (k - 1) * .16, inward = (k % 2 ? .86 : .71) + .21 * Math.sin(i * 21);
      const dy = h * Math.sqrt(1 - (inward / 1.5) ** 2 - (side / 1.42) ** 2);
      const slope = Math.atan(h * h * inward / (1.5 * 1.5 * dy));
      props.ball([x - Math.cos(a) * inward + Math.sin(a) * side, base + dy - .031,
        z - Math.sin(a) * inward - Math.cos(a) * side], [.103, .075, .146],
        k === 0 ? 0x8cca46 : 0x75c94c, [slope, yaw, 0], 7);
    }
    for (let j = -1; j <= 1; j++) {
      const bx = .87 * x - j * .68 * Math.sin(a), bz = .87 * z + j * .68 * Math.cos(a);
      if (Math.hypot(bx, bz) < 5.55) contacts.push([bx, bz, 1.02, 1.04]);
      const ht = h * (.41 + .31 * random());
      const nearLandmark = Math.hypot(bx - landmarkX, bz - landmarkZ) < 1.5
        || scene === "orchard" && Math.hypot(bx - 2.76, bz + 4.35) < 1.6;
      props.ball([bx, GRASS - .2, bz], [.78, ht * (nearLandmark ? .45 : 1), .82],
        pick(scene === "fireworks" ? [0x40979c, 0x5d99b5, 0x4e84a5] : [0x6db661, 0x71af47, 0x82c15a, 0x96c648]), [0, a, 0], 12);
    }
  }
  let update = (_seconds: number) => {};
  if (lake) update = lakeside(scene, group, props, clay);
  else if (district === "valley") {
    highland(props, scene);
    if (scene === "falls") update = falls(group, props, clay);
    if (scene === "camp") update = camp(group, props);
  } else if (district === "festival") {
    if (scene === "market") market(props);
    update = festival(group, props, scene);
  } else if (scene === "orchard") orchard(props);
  else if (scene === "apiary") update = apiary(group, props, clay);
  else {
    const rotor = windmill(group, clay);
    update = seconds => { rotor.rotation.z = .53 - seconds * .53; };
  }
  props.mesh(group, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 }), "Flowers, path and rails");
  // Wider soft contacts keep the larger pieces seated on the clay when
  // direct sunlight is weak. The lake miniatures stand in water instead.
  if (scene === "orchard") contacts.push([-2.97, -4.63, .89, .68], [2.76, -4.35, .78, .66], [-1.28, -3.59, .9, .51]);
  if (scene === "apiary") contacts.push([-2.98, -4.29, 1.34, .92]);
  if (scene === "camp") contacts.push([-3.03, -4.62, 1.51, 1.27], [-1.26, -3.54, .81, .76]);
  if (scene === "market") contacts.push([-2.49, -4.34, 1.68, .93], [2.36, -4.34, 1.68, .93]);
  groundContacts(group, contacts);
  return { group, update };
}

function lakeside(scene: SceneId, group: THREE.Group, props: ClayBatch, clay: THREE.Material) {
  const water = GRASS - .14;
  props.pad([0, water - .091, -5.5], [15, .18, 5.3], .92, 0x6bccdc);
  // A scalloped distant bank closes the edge of the water from wide angles.
  for (let i = -6; i <= 6; i++) {
    props.ball([1.18 * i, water - .4, -7.92 + .26 * Math.sin(i * 1.7)],
      [1.17, .96 + .22 * Math.cos(i * 2.26), .99], i % 2 ? 0x69b6a0 : 0x82c59c, [0, 0, 0], 14);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      props.ball([side * (6.47 + i * .27), water - .41, -3.35 - 1.08 * i],
        [1.26, 1.24 - .1 * i, 1.18], i % 2 ? 0x63b685 : 0x85c36c, [0, 0, 0], 14);
    }
  }
  for (let i = 0; i < 39; i++) {
    const x = 6.55 * Math.sin(i * 12.821), z = -3.84 - (i * .711) % 3.76;
    props.ball([x, water, z], [.11 + (i % 5) * .056, .014, .035], i % 3 ? 0xaceef0 : 0xe8fcfb);
  }
  for (const x of scene === "lake" ? [-4.63, -.3, 2.3, 4.09] : [-4.63, 1.3, 4.09]) {
    const z = -3.62 + .18 * Math.sin(1.7 * x);
    for (let i = 0; i < 4; i++) {
      const h = .28 + i * .096, dx = x + i * .12;
      props.ball([dx, water + .22 * h, z], [.055, .88 * h, .053], 0x659947, [0, 0, .51 - i * .22]);
    }
    props.ball([x + .435, water + .59, z], [.082, .18, .086], 0xae5727, [0, 0, -.16]);
    props.ball([x - .5, water + .011, z - .56], [.32, .035, .27], 0x77b95b);
    for (let j = 0; j < 5; j++) {
      const a = TAU * j / 5;
      props.ball([x - .5 + .065 * Math.sin(a), water + .112, z - .56 + .065 * Math.cos(a)],
        [.066, .135, .05], 0xffb1c8, [.61, a, 0]);
    }
  }
  if (scene === "harbor") {
    harbor(props, water);
    const big = sailboat(group, clay, -1.43, water, -4.94, 1, 0xffbd32);
    const small = sailboat(group, clay, 2.07, water, -5.56, .8, 0x34aab9);
    return (seconds: number) => { big(seconds); small(seconds + 1.08); };
  }
  if (scene === "lighthouse") {
    const glow = lighthouse(group, props, water);
    const boat = sailboat(group, clay, 2, water, -5.3, .68, 0xf7887a);
    return (seconds: number) => { glow(seconds); boat(seconds); };
  }
  return sailboat(group, clay, -2.98, water, -4.82, 1, 0xffbb32);
}

function sailboat(group: THREE.Group, clay: THREE.Material, x: number, water: number, z: number, scale: number, accent: number) {
  const vessel = new ClayBatch();
  vessel.ball([0, .096, 0], [1.04, .292, .468], 0xe76a4c, [0, 0, 0], 24);
  vessel.ball([0, .226, 0], [1.02, .145, .467], 0xffebac, [0, 0, 0], 24);
  vessel.ball([0, .843, 0], [.049, 1.04, .049], 0xbd7441);
  vessel.sail(-1, 0xfffcdf, .855, 1.38);
  vessel.sail(1, accent, .706, 1.04);
  vessel.ball([.14, 1.75, 0], [.2, .092, .055], 0xed583c, [0, 0, -.12], 12);
  const boat = vessel.mesh(group, clay, "Apricot sailboat");
  boat.position.set(x, water, z);
  boat.scale.setScalar(scale);
  boat.rotation.y = x > 0 ? .24 : -.19;
  return (seconds: number) => {
    boat.position.y = water + .028 * Math.sin(seconds * 1.93);
    boat.rotation.z = .06 * Math.sin(seconds * 1.51);
  };
}

function highland(props: ClayBatch, scene: SceneId) {
  // Mountain feet disappear into the rounded outer edge of the meadow.
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 2, h = 1.99 + .6 * Math.sin(4.83 * i);
    const z = -7.8 + .25 * Math.cos(5.14 * i);
    props.turn([x, GRASS, z], i % 2 ? 0x87acbd : 0x759baf,
      [[-1.3, 0, .8], [-1.3, 2.56, .85], [.31 * h, 1.23, .96], [.68 * h, .57, 1], [.82 * h, 0, 1]], 14);
    props.turn([x, GRASS, z], 0xeefaff, [
      [.58 * h, 0, .85], [.58 * h, .81, .91], [.61 * h, .86, 1], [.7 * h, .62, 1],
      [.93 * h, .24, 1], [h, .12, 1], [h, 0, 1],
    ], 14);
  }
  for (const [x, z, h] of [
    [-5.6, -2.96, 1.85], [-5.1, -3.61, 1.27], [-4.82, -4.54, 2.38],
    [-2.16, -4.84, 1.25], [-1.62, -5.47, 1.82], [1.32, -4.83, 1.6],
    [2.76, -5.2, 2.23], [3.55, -4.93, 1.94], [3.98, -4.45, 1.33],
    [5.62, -.78, 1.76], [5.83, .22, 1.22], [-5.58, 1.53, 1.28],
  ] as const) {
    if (scene !== "valley" && x > -4.5 && x < 0) continue;
    props.pad([x, GRASS + .21, z], [.2, .5, .2], .07, 0x8d5938);
    for (let i = 0; i < 3; i++) {
      const w = h * (.28 - i * .04);
      props.turn([x, GRASS + .26 + .211 * i * h, z], [0x317c74, 0x419586, 0x62ae8a][i]!, [
        [-.05, 0, .55], [0, w * .92, .79], [.083, w, .93], [.115, w * .98, 1],
        [.412 * h, w * .23, 1], [.44 * h, 0, 1],
      ], 12);
    }
  }
  if (scene !== "valley") return;
  const x = landmarkX, z = landmarkZ;
  props.pad([x, GRASS + .53, z], [1.48, 1.12, 1.18], .136, 0xffce7e);
  props.pad([x + .51, GRASS + 1.47, z - .26], [.31, .85, .31], .058, 0xad6b49);
  for (const side of [-1, 1]) {
    props.pad([x + side * .45, GRASS + 1.36, z], [1.29, .22, 1.6], .11, 0xde6147, [0, 0, -.65 * side]);
    props.pad([x + side * .46, GRASS + .61, z + .59], [.29, .37, .07], .032, 0x517e9d);
  }
  props.pad([x, GRASS + .34, z + .59], [.4, .73, .125], .06, 0x995333);
  props.ball([x + .116, GRASS + .34, z + .666], [.041, .041, .038], 0xffc72e);
  props.ball([x, GRASS + 1.05, z], [.68, .493, .58], 0xffce7e, [0, 0, 0], 16);
}

// Ceramic poles and a sagging thread hung with pleated paper lanterns.
// A shared unlit batch gives all the bulbs a gentle pulse in one draw call.
function festival(group: THREE.Group, props: ClayBatch, scene: SceneId) {
  const bulbs = new ClayBatch();
  const night = scene === "fireworks", stalls = scene === "market";
  const z = stalls ? -4.2 : -3.92;
  const span = stalls ? 1.28 : 4;
  const sag = stalls ? .208 : night ? .067 : .046;
  const wire = (x: number) => GRASS + (stalls ? 1.61 : night ? 1.55 : 1.28) + sag * x * x;
  const post = wire(span) - GRASS;
  for (const x of [-span, span]) {
    props.pad([x, GRASS + post * .5, z], [.124, post + .17, .124], .05, 0xae5b37);
    props.ball([x, wire(x) + .075, z], [.186, .18, .186], 0xffc055);
  }
  const segments = stalls ? 16 : 44;
  for (let i = 0; i < segments; i++) {
    const x = (i + .5) * 2 * span / segments - span;
    props.pad([x, wire(x), z], [.215, .034, .034], .014, 0x92553c, [0, 0, Math.atan(2 * sag * x)]);
  }
  const count = stalls ? 5 : 11;
  for (let i = 0; i < count; i++) {
    const x = stalls ? (i - 2) * .413 : (i - 5) * .71, y = wire(x) - .074;
    if (stalls) {
      props.ball([x, y + .021, z], [.069, .087, .07], 0xba5b36);
      bulbs.ball([x, y - .114, z], [.128, .153, .13], i % 2 ? 0xffbf66 : 0xffe9ae, [0, 0, 0], 12);
      continue;
    }
    if (night) {
      const size = i === 1 || i === 9 ? .61 : i % 2 ? .39 : .21;
      props.pad([x, y, z], [.045, .22, .045], .02, 0xeec582);
      const tilt = Math.sin(i * 2.3) * .23;
      props.star([x, y - .19, z], size, 0xffa23d, tilt);
      bulbs.star([x, y - .19 + .075 * size, z + .108 * size], size * .81, i % 2 ? 0xffec8c : 0xffbebe, tilt);
      continue;
    }
    const color = [0xf77355, 0xffb631, 0xe9637f, 0x4ac3b4][i % 4]!;
    props.pad([x, y, z], [.186, .155, .185], .045, 0xbd7336);
    props.turn([x, y, z], color, [
      [-.49, 0, .7], [-.478, .128, .81], [-.41, .211, .94], [-.297, .267, 1],
      [-.19, .267, 1], [-.09, .211, 1], [-.02, .127, .97], [-.02, 0, .86],
    ], 14);
    bulbs.ball([x, y - .246, z], [.272, .107, .272], 0xffeb96, [0, 0, 0], 14);
    props.ball([x, y - .532, z], [.056, .126, .056], 0xf5a13b);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = side * (3.97 + .27 * i), z = .8 + .76 * i;
      props.pad([x, GRASS + .15, z], [.32, .32, .32], .09, 0xab562e);
      bulbs.ball([x, GRASS + .47, z], [.214, .232, .214], 0xffdf82, [0, 0, 0], 12);
      props.ball([x, GRASS + .69, z], [.252, .097, .252], 0xe35544);
    }
  }
  const light = new THREE.MeshBasicMaterial({ vertexColors: true });
  bulbs.mesh(group, light, "Peach festival lamps", false);
  return (seconds: number) => { light.color.setScalar(1.14 + .13 * Math.sin(seconds * 2.34)); };
}
