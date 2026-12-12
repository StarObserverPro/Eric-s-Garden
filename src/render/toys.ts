import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, Vector3,
} from "three";
import type { CropId } from "../game/model";

const { PI, sin, cos, sqrt, pow } = Math;
type Surface = (a: number, latitude: number, lift?: number) => Vector3;

// All coordinates are in bed units. The front is +Z. Each inflated part is
// lofted between two poles, with a shared seam and smooth, outward normals.
class Film {
  positions: number[] = [];
  colors: number[] = [];
  indices: number[] = [];

  point(v: Vector3, c: Color, light = 1) {
    this.colors.push(c.r * light, c.g * light, c.b * light);
    this.positions.push(v.x, v.y, v.z);
    return this.positions.length / 3 - 1;
  }

  loft(around: number, rows: number, profile: (a: number, t: number) => number) {
    let previous = [profile(0, 0)];
    for (let row = 1; row <= rows; row++) {
      const t = (1 - cos(PI * row / rows)) / 2;
      const ring = row === rows ? [profile(0, 1)]
        : Array.from({ length: around }, (_, i) => profile(2 * PI * i / around, t));
      for (let i = 0; i < around; ++i) {
        const a = previous[i % previous.length]!, b = previous[(i + 1) % previous.length]!;
        const c = ring[i % ring.length]!, d = ring[(i + 1) % ring.length]!;
        if (a !== b) this.indices.push(a, b, c);
        if (c !== d) this.indices.push(c, b, d);
      }
      previous = ring;
    }
  }

  addTo(root: Group, name: string, gloss = false) {
    if (!this.indices.length) return;
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute("color", new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    if (gloss) geometry.computeVertexNormals();
    const material = gloss
      ? new MeshPhysicalMaterial({
        vertexColors: true, roughness: .32, clearcoat: .42, clearcoatRoughness: .23,
      })
      : new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = gloss;
    root.add(mesh);
  }
}

// The same parametric skin drives the vinyl shell and all printed features.
// Radius, height, pigment, eye latitude and width of the eye spacing.
const shapes = {
  carrot: [.489, 1.24, 0xff700d, .49, .36],
  tomato: [.665, 1.12, 0xff3925, .41, .36],
  pumpkin: [.68, 1.11, 0xff9214, .37, .37],
  corn: [.478, 1.55, 0xffce28, .30, .41],
  lettuce: [.54, 1.14, 0xc4ec39, .46, .38],
  strawberry: [.59, 1.22, 0xff2751, .43, .36],
} as const;

function kernels(a: number, h: number) {
  const outside = Math.min(1, Math.max(0, (1 - cos(a)) * 3 + (h - .30) ** 2 * 6 - .78));
  const trough = (angle: number) => pow((1 - cos(angle)) / 2, 2);
  return (trough(12 * a) + trough(23 * h)) * outside;
}

function inflate(film: Film, crop: CropId): Surface {
  const [width, height, pigment] = shapes[crop];
  const color = new Color(pigment), groove = new Color(0xd8750a), shade = new Color();
  const skin: Surface = (a, lat, lift = 0) => {
    const h = sin(lat), c = Math.max(0, cos(lat));
    let r = c, y = h, x = 0;
    switch (crop) {
      case "carrot":
        r = pow(c, 1.08) * (.90 + .56 * h);
        x = .033 * (1 - h) * (1 - h) - .02;
        break;
      case "pumpkin":
        r = pow(c, .79) * (.953 + .06 * cos(8 * a) - .016 * cos(16 * a));
        y *= 1 - .18 * h ** 14 + .035 * cos(8 * a) * c;
        break;
      case "tomato":
        r = pow(c, .90) * (1 + .09 * h + .023 * cos(6 * a));
        y *= 1 - .145 * Math.max(h, 0) ** 12;
        break;
      case "corn": {
        // Rounded kernels fade into a smooth panel for the printed face.
        r = pow(c, .68) * (1 - .13 * h) * (1 - .068 * kernels(a, h));
        break;
      }
      case "lettuce":
        r = c * (1 + .037 * cos(5 * a) * c);
        break;
      case "strawberry":
        r = c * (.92 + .48 * h);
        y *= 1 - .12 * Math.max(h, 0) ** 12;
    }
    if (crop === "pumpkin") y -= .06 * (1 - h);
    const radius = width * r + c * lift;
    return new Vector3(x + sin(a) * radius, height * .5 * (1 + y) + h * lift, cos(a) * radius);
  };
  const around = crop === "corn" ? 60 : crop === "pumpkin" ? 64 : 40;
  film.loft(around, crop === "corn" ? 54 : 24, (a, t) => {
    const h = 2 * t - 1;
    const tint = crop === "corn" ? shade.copy(color).lerp(groove, .35 * kernels(a, h)) : color;
    return film.point(skin(a, Math.asin(h)), tint, .67 + .38 * t);
  });
  return skin;
}

// Inflated leaf following a quadratic midrib. The elliptical section turns
// with the tangent. A curved crease separates two softly padded halves.
function leaf(film: Film, hue: number, angle: number, base: number, reach: number,
  rise: number, arch: number, width: number, thickness: number, ruffle = 0) {
  const color = new Color(hue);
  film.loft(ruffle ? 24 : 16, 13, (a, t) => {
    const u = sin(a), v = cos(a);
    const bell = 2 * sqrt(t * (1 - t));
    const slope = rise + arch * 4 * (1 - 2 * t);
    const length = Math.hypot(slope, reach);
    const scallop = 1 + ruffle * t * cos(PI * u * 2);
    const w = width * u * bell * (.59 + .8 * t) * scallop;
    const d = thickness * bell * (v * (1 - .28 * v ** 10) - .42 * u * u);
    const y = base + rise * t + 4 * arch * t * (1 - t) - d * reach / length
      + ruffle * .39 * bell * t * cos(PI * u * 2.5);
    const r = reach * t + d * slope / length;
    return film.point(new Vector3(sin(angle) * r + cos(angle) * w, y,
      cos(angle) * r - sin(angle) * w), color, (.52 + .56 * t) * (1 + .19 * v ** 10));
  });
}

function stem(film: Film, y: number, h: number, w: number, curve: number) {
  const green = new Color(0x7ab528);
  film.loft(14, 10, (a, t) => {
    const r = w * pow(4 * t * (1 - t), .19) * (1 + .075 * cos(6 * a) - .28 * t);
    return film.point(new Vector3(curve * t * t + sin(a) * r, y + h * t, cos(a) * r),
      green, .50 + .55 * t);
  });
}

function crown(body: Film, crop: CropId) {
  switch (crop) {
    case "pumpkin":
      stem(body, .91, .44, .112, -.145);
      leaf(body, 0x91cd24, 1.78, 1.09, .54, .03, .075, .20, .089);
      break;
    case "carrot":
      leaf(body, 0x65c52d, -1.88, 1.09, .47, .48, .09, .226, .117, .12);
      leaf(body, 0x35b748, 3.03, 1.12, .31, .636, .048, .175, .135, .11);
      leaf(body, 0xa0da26, 1.55, 1.10, .52, .41, .09, .22, .123, .15);
      break;
    case "tomato":
    case "strawberry": {
      const berry = crop === "strawberry";
      stem(body, berry ? 1.05 : .97, .34, .074, berry ? .085 : -.08);
      for (let i = 0; i < 6; ++i) {
        leaf(body, i % 2 ? 0x6cc72d : 0x42b840, (i + .28) * PI / 3,
          berry ? 1.12 : 1.01, berry ? .43 : .478, -.047 + .055 * sin(i * 4),
          .085, berry ? .143 : .109, .066);
      }
      break;
    }
    case "corn":
      for (const s of [-1, 1]) {
        leaf(body, 0x42b42e, s * 1.86, .09, .695, 1.04, -.216, .316, .12);
        leaf(body, 0x92d838, s * .92, .06, .68, .60, -.172, .315, .115);
      }
      break;
    case "lettuce":
      for (let i = 0; i < 8; i++) {
        const a = i * PI / 4;
        leaf(body, i % 2 ? 0x42b449 : 0x80cf24, a, .127, .655, .764 - .36 * cos(a),
          -.133, .32, .14, .185);
      }
      break;
  }
}

const dark = 0x371c28;
function printFace(root: Group, crop: CropId, skin: Surface) {
  const ink = new Film(), eyes = new Film(), blink = new Film();
  const [, , , level, spacing] = shapes[crop];

  // Thin, conformal lettering avoids flat stickers cutting through the ribs.
  function patch(batch: Film, hue: number, x: number, y: number, w: number, h: number,
    bend = 0, tilt = 0, layer = .012, steps = 9) {
    const color = new Color(hue);
    let prev = 0;
    for (let i = 0; i <= steps; i++) {
      const u = -cos(i / steps * PI);
      const lat = y + bend * u * u + tilt * u;
      const delta = h * sin(i / steps * PI);
      const lo = batch.point(skin(x + w * u, lat - delta, layer), color);
      const hi = i === 0 || i === steps ? lo : batch.point(skin(x + w * u, lat + delta, layer), color);
      if (i > 0) batch.indices.push(prev, lo, i === 1 ? hi : prev + 1);
      if (i > 1 && i < steps) batch.indices.push(prev + 1, lo, hi);
      prev = lo;
    }
  }

  const wide = crop === "corn" || crop === "carrot";
  for (const s of [-1, 1]) {
    const x = spacing * s;
    patch(eyes, dark, x, level, wide ? .125 : .103, wide ? .118 : .138);
    patch(eyes, 0xfffaf4, x - .026, level + .033, .033, .031, 0, 0, .021);
    patch(blink, dark, x, level - .006, .128, .032, -.046);
    patch(ink, 0xff8591, x * 1.62, level - .172, .145, .073);
    // Long heat seals join the front and back halves near the silhouette.
    const seam = new Color(shapes[crop][2]).lerp(new Color(0xffffff), .21);
    let last = 0;
    for (let i = 0; i <= 36; i++) {
      const lat = -1.29 + i * 2.67 / 36;
      const left = ink.point(skin(s * 1.40 - .020, lat, .007), seam);
      const right = ink.point(skin(s * 1.40 + .020, lat, .007), seam);
      if (i > 0) ink.indices.push(last, last + 1, left, left, last + 1, right);
      last = left;
    }
  }
  patch(ink, dark, 0, level - .16, .132, .037, .084);
  patch(ink, 0xfff3cb, -.91, .68, .101, .143, 0, .028);
  patch(ink, 0xfffff7, -.98, .46, .045, .041);

  if (crop === "carrot") {
    for (const s of [-1, 1]) {
      patch(ink, 0xd94804, s * .88, .115, .26, .024, .015);
      patch(ink, 0xd94107, s * .63, -.20, .31, .041, .01);
    }
    patch(ink, 0xda440a, -.20, -.494, .38, .04);
  } else if (crop === "strawberry") {
    for (let row = 0; row < 6; ++row) {
      for (let i = 0; i < 13; ++i) {
        const a = (i + (row % 2) * .5) * 2 * PI / 13, lat = -.86 + row * .338;
        if ((lat > -.04 && lat < .66 && cos(a) > .60) || (sin(a) < -.62 && lat > .37 && cos(a) > 0)) continue;
        patch(ink, 0xffed96, a, lat, .06, .089, 0, 0, .011, 6);
      }
    }
  }
  ink.addTo(root, "print");
  eyes.addTo(root, "eyes");
  blink.addTo(root, "blink");
  setToyBlink(root, false);
}

export function makeToy(crop: CropId, stage: number): Group {
  const root = new Group(), film = new Film();
  root.name = crop;
  if (stage <= 2) {
    const tall = stage === 2, y = tall ? .397 : .238;
    stem(film, 0, y + .05, .063, 0);
    for (const s of [-1, 1]) {
      leaf(film, s < 0 ? 0x62c52a : 0xa1de2c, s * 1.48, y, tall ? .62 : .44,
        .244 + s * .05, .082, tall ? .29 : .20, tall ? .133 : .101);
      if (tall) leaf(film, s < 0 ? 0x42b443 : 0x7ad92a, s * 2.59 + .16, y, .493, .36, .042, .19, .105);
    }
  } else {
    const skin = inflate(film, crop);
    crown(film, crop);
    printFace(root, crop, skin);

  }
  film.addTo(root, "vinyl", true);
  // Leave the root transform free for the garden's pop and breathing motion.
  if (stage === 3) {
    for (const child of root.children) {
      if (child instanceof Mesh) child.geometry.scale(.675, .675, .675);
    }
  }
  return root;
}

export function setToyBlink(toy: Group, closed: boolean) {
  for (const mesh of toy.children) {
    if (mesh.name === "eyes") mesh.visible = !closed;
    if (mesh.name === "blink") mesh.visible = closed;
  }
}
