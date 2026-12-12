import * as THREE from "three";
import { regionOf, type SceneId } from "../game/journey";

export const TAU = Math.PI * 2;
export const GRASS = -.32;
export type Point = [x: number, y: number, z: number];
type Ring = [height: number, radius: number, shade: number];

// The lathe and the pressed pads share the same closed ring construction.
// Pack static shapes directly by finish, with no per-petal Three objects.
export class ClayBatch {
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

  // The forward billow is largest at mid-height. Pin the inner edge to
  // the mast and roll the outside edge back as the sail tapers to its tip.
  sail(side: number, color: number, width: number, height: number) {
    const base = .34;
    this.solid([0, base, 0], color, 16, [
      [0, 0, .75], [0, .92, .82], [.04, 1, .94], [.24, .85, 1],
      [.57, .51, 1], [.94, .105, 1], [1, 0, 1],
    ], (i, t, r) => {
      const a = TAU * i / 16, center = width * (1 - t) / 2;
      const x = side * (.035 + center) + r * width * .5 * Math.cos(a);
      return [x, height * t, .03 + .13 * Math.sin(t * Math.PI) + r * .085 * Math.sin(a)];
    }, [0, 0, 0]);
  }

  // Curve the final section of each ribbon over the lip of the waterfall.
  cascade(center: Point, color: number) {
    this.solid(center, color, 12, [
      [-.12, 0, .64], [0, 1.09, .98], [.52, .97, 1], [1.42, .98, 1], [1.73, .94, 1],
      [1.9, .86, 1], [2.01, .79, 1], [2.1, 0, 1],
    ], (i, h, r) => {
      const a = TAU * i / 12;
      const z = .275 * (1 - h) - 1.41 * Math.max(0, h - 1.58) ** 2;
      return [.18 * r * Math.cos(a), h, z + .173 * r * Math.sin(a)];
    }, [0, 0, 0]);
  }

  // Press a rounded star into the front of a toy lamp. The inner valleys
  // and outer tips have different radii of curvature, like a cookie cutter.
  star(center: Point, size: number, color: number, tilt = 0) {
    this.solid(center, color, 40, [
      [-.22, 0, .58], [-.14, .87, .73], [0, 1, .91], [.15, .87, 1], [.26, 0, 1],
    ], (i, h, r) => {
      const a = TAU * i / 40;
      const distance = size * r * (.56 + .44 * ((1 + Math.cos(5 * a)) * .5) ** 1.7);
      return [distance * Math.sin(a + tilt), h * size, -distance * Math.cos(a + tilt)];
    }, [.96, 0, 0]);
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

  meadow(scene: SceneId) {
    const lake = regionOf(scene) === "lake";
    // Flat where props touch down, gently rising beyond the flower border.
    const n = 84;
    const palette = {
      meadow: [0xaac65f, 0x71b463], orchard: [0xd8d866, 0x76b35b], apiary: [0xf7d477, 0x92c450],
      lake: [0xa0c777, 0x57b998], harbor: [0xb1ce88, 0x57bcb6], lighthouse: [0xf6d491, 0x9cc575],
      valley: [0xb5c986, 0x60ac8c], falls: [0x8ecea7, 0x3a999b], camp: [0xe2bb72, 0x79af6e],
      festival: [0xe4ab69, 0xaeab65], market: [0xd78f6b, 0xe8bd7c], fireworks: [0x8582bf, 0x4f7792],
    } as const;
    const [light, shade] = palette[scene];
    const green = new THREE.Color(shade);
    const sand = new THREE.Color(0xffdb90);
    const coordinate = (k: number) => 9 * (k - n / 2) / 30 + Math.sign(k - n / 2) * .21 * Math.max(0, Math.abs(k - n / 2) - 30) ** 2;
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const x = coordinate(i), z = coordinate(j);
        const wave = Math.sin(x * .43 + z * .61) * Math.sin(z * .59 - x * .17);
        const distance = Math.hypot(x, z);
        const rise = .55 * THREE.MathUtils.smoothstep(distance, 9, 16);
        const edge = Math.max(0, distance - 6.6);
        const shore = lake
          ? THREE.MathUtils.smoothstep(-z + .17 * Math.sin(1.7 * x), 3.21, 3.96) : 0;
        this.tint.setHex(light).lerp(green, .43 + .38 * wave);
        if (shore) this.tint.lerp(sand, 1 - Math.abs(shore - .5) * 2);
        const gap = Math.hypot(Math.max(0, Math.abs(x) - 3.47), Math.max(0, Math.abs(z) - 2.65));
        const y = GRASS + rise * (1 + wave) - Math.min(54, edge * edge * .94) - shore * .52;
        this.vertex(x, y, z, .53 + .47 * THREE.MathUtils.smoothstep(gap, -.15, .64));
        const p = i + (n + 1) * j;
        if (i && j) this.indices.push(p, p - n - 1, p - 1, p - 1, p - n - 1, p - n - 2);
      }
    }
  }
}
