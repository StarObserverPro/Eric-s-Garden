import * as THREE from "three";
import { ClayBatch, GRASS, TAU } from "./clay-batch";

// Everything fixed goes into the common scenery mesh. Only moving or
// self-lit parts get a separate draw call, with a local origin for motion.
function apple(p: ClayBatch, x: number, y: number, z: number, r: number, color: number) {
  p.ball([x, y, z], [r, r, .93 * r], color, [0, 0, 0], 12);
  p.ball([x + .27 * r, y + r, z], [.59 * r, .23 * r, .34 * r], 0x4d9036, [0, 0, .64]);
  p.ball([x - .37 * r, y + .64 * r, z + .62 * r], [.18 * r, .22 * r, .13 * r], 0xffdac0);
}

export function orchard(p: ClayBatch) {
  for (const [x, z, s] of [[-2.97, -4.63, 1], [2.76, -4.35, .87]] as const) {
    p.turn([x, GRASS, z], 0xb6693b, [
      [-.09, 0, .6], [0, .32, .8], [.35, .2, 1], [1.21, .15, .88], [1.47, 0, .68],
    ], 12);
    for (const sign of [-1, 1]) {
      p.ball([x + sign * .29, GRASS + .95, z], [.12, .61, .12], 0xa26435, [0, 0, -.8 * sign]);
      p.ball([x + sign * .57 * s, GRASS + 1.46 * s, z],
        [.59 * s, .62 * s, .64 * s], sign < 0 ? 0x63ae48 : 0x75b83a, [0, 0, -.19 * sign], 16);
    }
    p.ball([x, GRASS + 1.83 * s, z], [.79 * s, .72 * s, .74 * s], 0x91c940, [0, 0, .18], 18);
    p.ball([x - .06, GRASS + 1.36 * s, z + .28 * s], [.67 * s, .49 * s, .56 * s], 0x6aae3d, [0, 0, 0], 14);
    // Attach apples to the visible crown, not to the trunk centreline.
    for (const [dx, h, dz] of [[-.83, 1.41, .56], [-.37, 2.24, .49], [.33, 2.02, .61],
      [.8, 1.53, .58], [.28, 1.28, .76], [-.35, 1.68, .69]] as const) {
      apple(p, x + dx * s, GRASS + h * s, z + dz * s, .204 * s, dx > .5 ? 0xffad1d : 0xef4336);
    }
  }
  const cx = -1.28, z = -3.59;
  p.pad([cx, GRASS + .19, z], [1.07, .4, .65], .08, 0x995832);
  for (const y of [.105, .315]) p.pad([cx, GRASS + y, z + .323], [1.15, .17, .08], .036, 0xffb967);
  for (let i = -1; i <= 1; i++) apple(p, cx + i * .335, GRASS + .46, z, .184, i ? 0xed4034 : 0xffad25);
}

export function apiary(group: THREE.Group, p: ClayBatch, clay: THREE.Material) {
  const x = -2.98, z = -4.29;
  for (const dx of [-.52, .52]) p.pad([x + dx, GRASS + .14, z], [.25, .4, .74], .103, 0x9a5739);
  p.pad([x, GRASS + .39, z], [1.94, .23, 1.45], .11, 0xc47337);
  for (let i = 0; i < 5; i++) {
    const r = .84 - .023 * i * i - .013 * i;
    p.ball([x, GRASS + .615 + i * .318, z], [r, .31, .86 * r], i % 2 ? 0xf9a421 : 0xffc127, [0, 0, 0], 22);
  }
  p.ball([x, GRASS + .80, z + .672], [.27, .33, .107], 0xde801c, [0, 0, 0], 14);
  p.ball([x, GRASS + .79, z + .721], [.2, .24, .102], 0x613626, [0, 0, 0], 14);
  p.pad([x, GRASS + .52, z + .75], [.75, .103, .49], .089, 0xffb953);
  for (const [dx, dz, height] of [[1.4, -3.76, 1.03], [2.3, -3.67, 1.54],
    [3.14, -3.45, 1.08], [-4.12, -3.54, .8], [-1.81, -3.58, .76]] as const) {
    const r = .36 * height;
    p.ball([dx, GRASS + height * .45, dz], [.061, height * .58, .061], 0x61a135);
    for (const side of [-1, 1]) {
      p.ball([dx + .16 * side, GRASS + .42 * height, dz], [.095, .296, .14], 0x86c440, [0, 0, -.96 * side]);
    }
    for (let i = 0; i < 9; i++) {
      const a = TAU * i / 9;
      p.ball([dx - .59 * r * Math.sin(a), GRASS + height + .59 * r * Math.cos(a), dz],
        [.23 * r, .48 * r, .274 * r], 0xfff9dc, [.36, 0, a]);
    }
    p.ball([dx, GRASS + height, dz + r * .055], [.49 * r, .49 * r, .45 * r], 0xffab1c, [0, 0, 0], 12);
  }
  const bee = new ClayBatch();
  bee.ball([0, 0, 0], [.37, .247, .234], 0xffc830, [0, 0, 0], 16);
  for (const sign of [-1, 1]) {
    bee.ball([.124 * sign, 0, 0], [.084, .248, .235], 0x5b3725, [0, 0, 0], 12);
    bee.ball([.382, .05, .165 * sign], [.049, .062, .047], 0x45251d);
    bee.ball([.13 * sign, .244, -.077], [.123, .25, .087], 0xe2f7ff, [0, 0, -.69 * sign], 12);
  }
  bee.ball([.29, -.013, 0], [.191, .207, .183], 0xffcb39, [0, 0, 0], 12);
  const insect = bee.mesh(group, clay, "Bee among daisies");
  return (t: number) => {
    const a = t * .8;
    insect.position.set(.22 + 1.95 * Math.sin(a), 1.22 + .23 * Math.sin(3 * a), -3.67 + .32 * Math.cos(a));
    insect.rotation.y = -Math.PI / 2 + 1.23 * Math.tanh(5 * Math.cos(a));
    insect.rotation.z = .11 * Math.sin(5 * a);
  };
}

export function harbor(p: ClayBatch, water: number) {
  const x = -3.22;
  for (let i = 0; i < 8; i++) {
    p.pad([x, water + .216, -3.28 - i * .338], [1.36, .179, .316], .075, i % 2 ? 0xf5c28c : 0xe59954);
  }
  for (const dx of [-.61, .61]) {
    for (const z of [-3.53, -4.53, -5.54]) {
      const foot: [number, number, number] = [x + dx, water, z];
      p.turn(foot, 0xa65f36, [[-.28, 0, .7], [-.27, .119, .75], [.595, .128, .98], [.6, 0, 1]], 10);
      p.ball([x + dx, water + .596, z], [.144, .075, .144], 0xfff0bb);
    }
  }
  // Small red-and-white striped mooring buoys.
  for (const [bx, bz] of [[-.05, -4.42], [.56, -5.28], [3.02, -4.66]] as const) {
    p.ball([bx, water, bz], [.26, .291, .26], 0xff5a4c, [0, 0, 0], 14);
    p.ball([bx, water + .083, bz], [.27, .101, .27], 0xfff7e2, [0, 0, 0], 14);
  }
  p.pad([x, water + .53, -4.32], [.72, .46, .54], .057, 0xe5843d);
  for (const dx of [-.21, .21]) p.pad([x + dx, water + .53, -4.32], [.098, .49, .58], .032, 0xffdf8c);
}

export function lighthouse(group: THREE.Group, p: ClayBatch, water: number) {
  const x = -2.75, z = -4.94;
  p.ball([x, water - .038, z], [1.29, .336, .89], 0xa0bfc0, [0, 0, 0], 18);
  for (let i = 0; i < 9; i++) {
    const a = TAU * i / 9;
    p.ball([x + 1.07 * Math.sin(a), water + .046, z + .727 * Math.cos(a)],
      [.354, i % 3 ? .22 : .353, .27], i % 2 ? 0x769cb0 : 0xaac5c3, [0, a, 0], 12);
  }
  for (let i = 0; i < 4; i++) {
    const r = .67 - .062 * i;
    p.turn([x, water + .194 + i * .39, z], i % 2 ? 0xe74339 : 0xfff7df, [
      [-.025, 0, .7], [-.025, r - .025, .9], [.01, r, 1],
      [.38, r - .058, 1], [.41, r - .078, .86], [.41, 0, .8],
    ], 20);
  }
  p.ball([x, water + .56, z + .571], [.211, .335, .114], 0x346684, [0, 0, 0], 14);
  p.ball([x, water + 1.35, z + .474], [.138, .146, .074], 0x346684, [0, 0, 0], 14);
  p.ball([x, water + 1.72, z], [.689, .125, .689], 0x37677a, [0, 0, 0], 20);
  for (let i = 0; i < 6; i++) {
    const a = TAU * (i + .5) / 6;
    p.pad([x + .43 * Math.sin(a), water + 1.999, z + .43 * Math.cos(a)], [.071, .51, .071], .028, 0x446481);
  }
  p.turn([x, water + 2.215, z], 0xf04d37, [[0, 0, .6], [0, .53, .86], [.08, .588, 1],
    [.151, .528, 1], [.405, .12, 1], [.416, 0, 1]], 20);
  p.ball([x, water + 2.652, z], [.104, .122, .104], 0xffb12a);
  const lamp = new ClayBatch();
  lamp.turn([x, water + 1.76, z], 0xffe886, [[0, 0, 1], [0, .407, 1], [.478, .407, 1], [.478, 0, 1]], 18);
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  lamp.mesh(group, glow, "Beacon", false);
  return (t: number) => { glow.color.setScalar(.94 + .43 * Math.cos(t * 1.71) ** 6); };
}

export function falls(group: THREE.Group, p: ClayBatch, clay: THREE.Material) {
  const x = -2.72;
  const water = 0x5ac8eb;
  p.ball([x, GRASS, -3.875], [1.56, .109, 1.016], water, [0, 0, 0], 22);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const h = 1.4 - .34 * i + .12 * side;
      p.ball([x + side * (.84 + .17 * i), GRASS + h - .61, -5.32 + i * .391],
        [.66, .87, .67], i % 2 ? 0x599497 : 0x74b4ac, [0, side * .15, side * .39], 12);
      p.ball([x + side * (.674 + .17 * i), GRASS + h + .088, -5.279 + i * .391],
        [.54, .2, .53], 0x80bf6d);
    }
    for (let i = 0; i < 3; i++) {
      p.ball([x + side * (1.27 - i * .313), GRASS + .056, -3.32 + i * .136],
        [.273, .191 - .035 * i, .205], i % 2 ? 0x6ba1ac : 0x98b9b7);
    }
  }
  // Fold overlapping turquoise ribbons over the lip. Following the fall
  // down over the rocks keeps its silhouette readable from either side.
  p.pad([x, GRASS + .959, -5.6], [1.49, 1.98, 1.44], .278, 0x66aeb6);
  p.pad([x, GRASS + 1.98, -5.62], [1.53, .158, 1.48], .294, 0x71e3ef);
  for (let i = -2; i <= 2; i++) {
    const dx = x + i * .269;
    const z = -4.62 - .026 * i * i;
    p.cascade([dx, GRASS, z], i % 2 ? 0x90e7ef : water);
    const h = .975 + .43 * Math.sin(i * 3.86);
    p.ball([dx, GRASS + h, z + .17 + (1 - h) * .275],
      [.04, .292, .049], 0xd7fbfe, [-.262, 0, 0]);
  }
  const spray = new ClayBatch();
  for (let i = -4; i <= 4; i++) {
    const r = .217 + .075 * Math.cos(2.44 * i);
    spray.ball([i * .231, 0, -.03 * i * i], [r, r, r], 0xeaffff, [0, 0, 0], 10);
    spray.ball([i * .198, .26 + .101 * Math.cos(i * 4), -.038 * i * i], [.069, .086, .069], 0xefffff);
  }
  const foam = spray.mesh(group, clay, "Foam at the foot of the falls", false);
  foam.position.set(x, GRASS + .182, -4.045);
  return (t: number) => {
    foam.scale.y = 1 + .12 * Math.sin(4.89 * t);
    foam.position.z = -4.045 + .052 * Math.sin(t * 3.3);
  };
}

export function camp(group: THREE.Group, p: ClayBatch) {
  const x = -3.03, z = -4.62;
  // Triangular cross-sections face along the ridge. A pair of thick sloping
  // pads folds over the back and side walls to soften the edges of the tent.
  p.turn([x, GRASS + .494, z], 0xffbd39, [
    [-.765, 0, .75], [-.75, 1, .8], [.745, 1, 1], [.781, 0, 1],
  ], 3, [0, Math.PI / 2, Math.PI / 2]);
  p.turn([x, GRASS + .343, z + .782], 0x543656, [
    [0, 0, .7], [0, .67, .8], [.028, .67, 1], [.028, 0, 1],
  ], 3, [0, Math.PI / 2, Math.PI / 2]);
  for (const side of [-1, 1]) {
    const tilt: [number, number, number] = [0, 0, -side * Math.PI / 3];
    p.pad([x + side * .461, GRASS + .763, z], [1.965, .158, 1.804], .11, 0xff813e, tilt);
    p.pad([x + side * .46, GRASS + .755, z + .861], [1.971, .189, .147], .063, 0xffe193, tilt);
    p.ball([x + side * .31, GRASS + .53, z + .846], [.069, .64, .073], 0xf9dd8b, [0, 0, side * Math.PI / 6]);
  }
  p.pad([x, GRASS + 1.47, z], [.115, .7, .11], .045, 0x903e2b);
  p.ball([x + .235, GRASS + 1.784, z], [.298, .136, .054], 0xff5541, [0, 0, -.153], 12);
  const fireX = -1.26, fireZ = -3.54;
  for (let i = 0; i < 9; i++) {
    const a = i * TAU / 9;
    p.ball([fireX + .428 * Math.sin(a), GRASS + .075, fireZ + .43 * Math.cos(a)],
      [.159, .14, .12], i % 2 ? 0x7d827e : 0x918a84, [0, a, 0]);
  }
  for (const angle of [-.69, .69]) {
    p.pad([fireX, GRASS + .124, fireZ], [.784, .176, .186], .084, 0x834636, [0, angle, 0]);
  }
  const fire = new ClayBatch();
  for (const sign of [-1, 1]) {
    fire.turn([sign * .11, 0, -.036], 0xff7223, [
      [-.07, 0, .73], [.025, .186, .92], [.21, .182, 1], [.61 + .133 * sign, 0, 1],
    ], 12, [0, 0, -sign * .235]);
  }
  fire.turn([0, 0, .086], 0xffdf66, [
    [-.047, 0, .95], [.068, .18, 1], [.217, .132, 1], [.5, 0, 1],
  ], 12);
  const flame = fire.mesh(group, new THREE.MeshBasicMaterial({ vertexColors: true }), "Little campfire", false);
  flame.position.set(fireX, GRASS + .21, fireZ);
  return (t: number) => {
    flame.rotation.z = .085 * Math.sin(t * 3.8);
    flame.scale.y = 1 + .09 * Math.sin(t * 5.8) + .061 * Math.sin(t * 8.3);
  };
}

export function market(p: ClayBatch) {
  for (const x of [-2.49, 2.36]) {
    const z = -4.55;
    const accent = x < 0 ? 0xf04b45 : 0x16abac;
    for (const side of [-1, 1]) {
      p.pad([x + side * .973, GRASS + .878, z], [.144, 1.8, .18], .057, 0xa85a35);
    }
    for (const side of [-1, 1]) {
      p.pad([x + side * 1.133, GRASS + 1.341, z + .38], [.047, .48, .046], .018, 0x9e4c3f);
      p.ball([x + side * 1.133, GRASS + 1.099, z + .38], [.142, .17, .146], 0xffda5c, [0, 0, 0], 12);
    }
    p.pad([x, GRASS + .281, z + .214], [2.19, .659, .97], .118, 0xc5753e);
    p.pad([x, GRASS + .61, z + .218], [2.301, .135, 1.019], .114, 0xffcc7f);
    for (let i = -3; i <= 3; i++) {
      const dx = x + i * .355, color = i % 2 ? accent : 0xffefd1;
      p.pad([dx, GRASS + 1.85, z + .03], [.38, .222, 1.56], .102, color, [.456, 0, 0]);
      p.ball([dx, GRASS + 1.49, z + .677], [.193, .206, .11], color, [0, 0, 0], 12);
    }
    // Three small heaps of fruit under each striped awning.
    for (const i of [-1, 0, 1]) {
      const color = [0xf06538, 0xffc527, 0x95cf4b][i + 1]!;
      const dx = x + .634 * i;
      for (const side of [-1, 1]) {
        p.ball([dx + .16 * side, GRASS + .79, z + .492], [.172, .161, .162], color);
      }
      apple(p, dx, GRASS + .965, z + .385, .165, color);
    }
  }
}
