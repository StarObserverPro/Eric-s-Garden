import * as THREE from "three";

const TAU = Math.PI * 2;
const GRASS = -0.32;
type Point = [x: number, y: number, z: number];
type Ring = [height: number, radius: number, shade: number];

// Clay grain, including short thumbprints. Red carries relief; the compressed
// ridges in the same pattern are a little smoother in the green channel.
function thumbprints(random: () => number) {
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

// The lathe and the pressed pads share the same closed ring construction.
// Pack static shapes directly by finish, with no per-petal Three objects.
class ClayBatch {
  xyz: number[] = [];
  rgb: number[] = [];
  uv: number[] = [];
  indices: number[] = [];
  private point = new THREE.Vector3();
  private tint = new THREE.Color();
  private rotation = new THREE.Quaternion();

  vertex(x: number, y: number, z: number, shade: number) {
    this.xyz.push(x, y, z);
    this.uv.push((x + .38 * y) / 2.63, (z - .51 * y) / 2.63);
    this.rgb.push(this.tint.r * shade, this.tint.g * shade, this.tint.b * shade);
  }

  private solid(center: Point, color: number, segments: number, rings: Ring[],
    side: (i: number, h: number, r: number) => Point, angles: Point) {
    this.tint.setHex(color);
    this.rotation.setFromEuler(new THREE.Euler(...angles, "YXZ"));
    let lower = 0;
    for (let k = 0; k < rings.length; k++) {
      const [h, radius, shade] = rings[k]!;
      const start = this.xyz.length / 3;
      const count = radius ? segments : 1;
      for (let i = 0; i < count; i++) {
        const p = this.point.set(...side(i, h, radius)).applyQuaternion(this.rotation);
        this.vertex(p.x + center[0], p.y + center[1], p.z + center[2], shade);
      }
      if (k) {
        for (let i = 0; i < segments; i++) {
          const next = (i + 1) % segments;
          if (k === 1) this.indices.push(lower, start + i, start + next);
          else if (count === 1) this.indices.push(lower + i, start, lower + next);
          else this.indices.push(lower + i, start + i, lower + next, lower + next, start + i, start + next);
        }
      }
      lower = start;
    }
  }

  turn(center: Point, color: number, rings: Ring[], segments: number, angles: Point = [0, 0, 0]) {
    this.solid(center, color, segments, rings, (i, h, r) =>
      [r * Math.cos(TAU * i / segments), h, r * Math.sin(TAU * i / segments)], angles);
  }

  ball(center: Point, axes: Point, color: number, angles: Point = [0, 0, 0], segments = 8) {
    const [w, height, d] = axes;
    const rows = Math.ceil(segments * .58);
    const rings: Ring[] = [[-height, 0, .53]];
    for (let j = 1; j < rows; j++) {
      const t = j * Math.PI / rows;
      rings.push([-height * Math.cos(t), Math.sin(t), .84 - .19 * Math.cos(t)]);
    }
    rings.push([height, 0, 1]);
    this.solid(center, color, segments, rings, (i, h, r) =>
      [w * r * Math.cos(TAU * i / segments), h, d * r * Math.sin(TAU * i / segments)], angles);
  }

  // Each rounded corner has its own arc. Insert extra samples along the long
  // edges so a low-amplitude, continuous hand-rolled wobble survives there.
  pad(center: Point, size: Point, corner: number, color: number,
    angles: Point = [0, 0, 0], rolled = false) {
    const [w, h, d] = size.map(n => n / 2) as Point;
    const outline: [number, number][] = [];
    for (let q = 0; q < 4; q++) {
      const sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1;
      const steps = rolled ? 4 : 2;
      for (let n = 0; n <= steps; n++) {
        const t = (q + n / steps) * TAU / 4;
        outline.push([sx * (w - corner) + corner * Math.cos(t), sz * (d - corner) + corner * Math.sin(t)]);
      }
      if (rolled) {
        const extra = Math.ceil((q % 2 ? d : w) * 4);
        for (let n = 1; n < extra; n++) {
          const f = 1 - 2 * n / extra;
          outline.push(q % 2 ? [sx * w, sz * f * (d - corner)] : [sx * f * (w - corner), sz * d]);
        }
      }
    }
    const uvStart = this.uv.length;
    const bevel = Math.min(.12, w * .45, d * .45, h * .76);
    const rings: Ring[] = [[-h, 0, .45], [-h, .1, .56], [-h + bevel, 1, .65],
      [h - bevel, 1, .8], [h - .29 * bevel, .72, .95], [h - .04 * bevel, .33, 1],
      [h, .03, 1], [h, 0, 1]];
    this.solid(center, color, outline.length, rings, (i, y, r) => {
      if (!r) return [0, y, 0];
      const [x, z] = outline[i]!;
      const roll = rolled ? .013 * Math.sin(5 * (center[0] + x) + 3 * (z + center[2])) : 0;
      const pinch = roll - bevel * (1 - r);
      return [x * (1 + pinch / w), y + roll * .21, z * (1 + pinch / d)];
    }, angles);
    if (rolled) {
      // Change the angle and offset of each thumbprint around the grid.
      const a = Math.sin(7 * center[0] + 3 * center[2]) * 2.7;
      const c = Math.cos(a), s = Math.sin(a);
      for (let i = uvStart; i < this.uv.length; i += 2) {
        const u = this.uv[i]!, v = this.uv[i + 1]!;
        this.uv[i] = c * u - s * v;
        this.uv[i + 1] = s * u + c * v;
      }
    }
  }

  mesh(group: THREE.Object3D, material: THREE.Material, name: string, castShadow = true) {
    const geo = new THREE.BufferGeometry();
    geo.setIndex(this.indices);
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.xyz, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(this.rgb, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  meadow() {
    // Flat where props touch down, gently rising beyond the flower border.
    const n = 84;
    const green = new THREE.Color(0x71b463);
    const coordinate = (k: number) => 9 * (k - n / 2) / 30 + Math.sign(k - n / 2) * .21 * Math.max(0, Math.abs(k - n / 2) - 30) ** 2;
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const x = coordinate(i), z = coordinate(j);
        const wave = Math.sin(x * .43 + z * .61) * Math.sin(z * .59 - x * .17);
        const rise = .55 * THREE.MathUtils.smoothstep(Math.hypot(x, z), 9, 16);
        this.tint.setHex(0xaac65f).lerp(green, .43 + .38 * wave);
        const gap = Math.hypot(Math.max(0, Math.abs(x) - 3.47), Math.max(0, Math.abs(z) - 2.65));
        this.vertex(x, GRASS + rise * (1 + wave), z, .53 + .47 * THREE.MathUtils.smoothstep(gap, -.15, .64));
        const p = i + (n + 1) * j;
        if (i && j) this.indices.push(p, p - n - 1, p - 1, p - 1, p - n - 1, p - n - 2);
      }
    }
  }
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
  mill.position.set(-4.52, GRASS, -4.29);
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

export function makeClay() {
  const group = new THREE.Group();
  group.name = "Modelling clay garden";
  let seed = 371;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const pick = (colors: number[]) => colors[Math.floor(random() * colors.length)]!;
  const soil = new ClayBatch(), grass = new ClayBatch(), props = new ClayBatch();
  const clay = thumbprints(random);
  const contacts: [number, number, number, number][] = [];
  grass.meadow();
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
  fence(-1.28, -4.19, 8, .12);
  fence(2.71, -4.17, 6, -.105);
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
  for (const [x, z, s] of patches) {
    toadstool(x, z, s);
    toadstool(x - s * .32, z + s * .26, s * .66);
    tuft(x - .19, z + .36, .44);
  }
  for (let i = 0; i < 23; i++) {
    const a = TAU * (i + random() * .47) / 23;
    const dist = 1 / Math.max(Math.abs(Math.cos(a)) / 4.32, Math.abs(Math.sin(a)) / 3.45);
    const x = Math.cos(a) * dist, z = Math.sin(a) * dist;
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
    const h = .76 + random() * .62;
    const base = GRASS - .53;
    props.ball([x, base, z], [1.5, h, 1.42], pick([0x3d9958, 0x4aae6a, 0x45a752]), [0, -a, 0], 16);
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
      const nearMill = Math.hypot(bx + 4.54, bz + 4.46) < 1.5;
      props.ball([bx, GRASS - .2, bz], [.78, ht * (nearMill ? .45 : 1), .82],
        pick([0x6db661, 0x71af47, 0x82c15a, 0x96c648]), [0, a, 0], 12);
    }
  }
  props.mesh(group, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 }), "Flowers, path and rails");
  groundContacts(group, contacts);
  const rotor = windmill(group, clay);
  return { group, update(seconds: number) { rotor.rotation.z = .53 - seconds * .53; } };
}
