import type { CropId } from "../game/model";

// The same silhouettes are stamped on the empty soil in both renderers.
// No face, opaque skin, cast shadow or ripe marker before sowing.
const targets: Record<CropId, [string, string]> = {
  carrot: ["#ffc168", "M43 34 Q20 27 26 10 Q39 9 44 22 Q40 6 51 5 Q61 9 55 25 Q63 11 77 14 Q77 31 57 34 C94 36 68 75 53 93 Q48 98 43 92 C29 73 6 36 43 34Z"],
  tomato: ["#ff9893", "M44 24 Q29 19 24 26 L33 30 C-4 38 9 93 47 91 C90 95 107 35 66 30 L76 25 Q66 18 55 23 L58 10 Q53 5 47 10Z"],
  corn: ["#ffe073", "M31 57 C21 7 52 -6 64 17 Q74 32 69 57 Q80 44 88 43 Q85 84 50 94 Q17 90 11 43 Q24 49 31 57Z"],
  pumpkin: ["#ffbe64", "M43 28 Q41 16 33 13 Q34 7 44 6 Q53 12 53 22 Q65 10 80 19 Q74 30 61 30 Q73 27 78 36 C102 39 96 89 79 85 Q69 94 60 89 Q50 99 40 89 Q27 94 21 85 C3 85 2 38 22 36 Q29 25 43 28Z"],
  lettuce: ["#c4f694", "M19 45 Q8 16 32 21 Q48 -5 67 21 Q94 18 81 45 Q101 40 88 65 Q92 82 69 84 Q52 100 30 84 Q7 83 12 64 Q1 38 19 45Z"],
  strawberry: ["#ff9dad", "M31 31 Q17 29 17 15 Q32 11 42 19 Q40 6 50 5 Q61 8 58 19 Q73 10 84 17 Q79 31 68 31 C107 41 70 92 50 94 C32 93 -7 40 31 31Z"],
  eggplant: ["#dfb3ff", "M44 30 Q31 18 49 19 L46 10 Q45 6 53 5 Q57 9 58 17 Q79 11 69 26 C92 68 62 97 30 91 C9 88 8 65 23 55 Q45 43 44 30Z"],
  radish: ["#ff9bae", "M43 32 Q18 29 20 12 Q36 8 43 22 Q37 6 49 5 Q61 4 55 23 Q64 9 79 13 Q79 29 57 32 C92 35 87 73 57 80 Q57 89 68 92 Q50 99 44 81 C12 74 8 35 43 32Z"],
  pepper: ["#ffed74", "M45 23 Q43 9 55 5 Q67 6 61 14 Q56 16 56 24 Q90 14 87 49 L80 79 Q76 96 61 89 Q50 100 38 89 Q23 95 20 79 L12 47 Q11 17 45 23Z"],
  cucumber: ["#96f5b5", "M26 20 Q35 8 56 19 Q61 4 83 8 Q86 20 67 27 C68 42 95 80 66 92 Q43 98 41 76 Q40 48 25 37 Q19 28 26 20Z"],
  broccoli: ["#82ecca", "M22 64 Q4 63 7 41 Q9 30 18 29 Q15 12 36 17 Q50 -4 64 16 Q83 11 82 29 Q94 31 94 48 Q94 63 72 63 Q63 67 62 88 Q50 97 36 88 Q37 70 22 64Z"],
  onion: ["#f8ceeb", "M42 30 Q43 20 32 12 Q43 7 49 17 Q53 5 67 5 L55 29 C61 40 88 39 88 64 C88 103 11 103 11 64 C11 40 36 40 42 30Z"],
};

export function targetStamp(crop: CropId) {
  const surface = document.createElement("canvas");
  surface.width = surface.height = 256;
  const ctx = surface.getContext("2d")!;
  ctx.scale(2.56, 2.56);
  const [color, outline] = targets[crop];
  const path = new Path2D(outline);
  const wash = ctx.createLinearGradient(0, 8, 0, 94);
  wash.addColorStop(0, "#fffde378");
  wash.addColorStop(.56, color + "66");
  wash.addColorStop(1, color + "33");
  ctx.fillStyle = wash;
  ctx.fill(path);
  ctx.strokeStyle = "#fffbeaee";
  ctx.lineWidth = 3;
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.setLineDash([5, 5]);
  ctx.stroke(path);
  return surface;
}

// Blade azimuth, reach, rise and half-width in bed units. Stage two
// unfurls an extra tier. Keeping heights below the first fruit avoids shrinkage.
type Blade = [angle: number, length: number, rise: number, width: number];
const buds: Record<CropId, { stem: number; tints: [number, number]; blades: Blade[] }> = {
  carrot: { stem: .16, tints: [0x46b73d, 0x8bd82d], blades: [
    [-1.69,.37,.34,.115], [2.88,.15,.51,.106], [1.43,.33,.33,.122],
  ] },
  tomato: { stem: .25, tints: [0x35af53, 0x87d235], blades: [
    [-1.46,.47,.16,.18], [1.57,.42,.25,.17],
  ] },
  corn: { stem: .09, tints: [0x77bd21, 0xb5da2b], blades: [
    [-1.75,.24,.58,.118], [1.37,.34,.34,.115],
  ] },
  pumpkin: { stem: .17, tints: [0x5cbe35, 0xa0da32], blades: [
    [-1.7,.48,.17,.285], [1.22,.47,.25,.263],
  ] },
  lettuce: { stem: .075, tints: [0x7fcc30, 0xc0e841], blades: [
    [-1.8,.43,.22,.23], [2.98,.27,.36,.215], [1.65,.43,.18,.215], [.14,.32,.165,.19],
  ] },
  strawberry: { stem: .235, tints: [0x219d54, 0x49c357], blades: [
    [-1.35,.39,.175,.207], [3.09,.23,.36,.21], [1.3,.39,.185,.2],
  ] },
  eggplant: { stem: .21, tints: [0x258763, 0x79ca49], blades: [
    [-1.65,.49,.21,.24], [1.54,.39,.39,.23], [.42,.29,.13,.16],
  ] },
  radish: { stem: .12, tints: [0x4ab439, 0x9ade34], blades: [
    [-1.4,.38,.29,.135], [-2.24,.18,.5,.19], [1.93,.34,.42,.16], [1,.46,.18,.13],
  ] },
  pepper: { stem: .31, tints: [0x3ba64f, 0x8bc841], blades: [
    [-1.6,.35,.24,.14], [1.22,.48,.11,.17], [2.51,.19,.31,.1],
  ] },
  cucumber: { stem: .13, tints: [0x16ac67, 0x6cc742], blades: [
    [-1.82,.28,.42,.26], [1.45,.48,.16,.29],
  ] },
  broccoli: { stem: .17, tints: [0x258967, 0x55c890], blades: [
    [-1.71,.49,.17,.19], [-2.77,.32,.36,.23], [2.25,.42,.28,.24], [1.01,.45,.11,.22],
  ] },
  onion: { stem: .08, tints: [0x34b96e, 0x8eda46], blades: [
    [-1.54,.31,.42,.086], [-2.84,.11,.6,.085], [1.65,.18,.52,.076], [.98,.37,.26,.092],
  ] },
};

export function seedling(crop: CropId, tall: boolean) {
  const { stem, tints, blades } = buds[crop];
  const scale = tall ? 1.23 : 1;
  const top = stem * scale + (tall ? .055 : 0);
  const leaves = blades.map(([angle, reach, rise, width], i) => ({
    angle, base: top, reach: reach * scale, rise: rise * (tall ? 1.14 : 1),
    width: width * scale, color: tints[i % 2]!,
  }));
  if (tall) {
    for (const sign of [-1, 1]) {
      const upright = crop === "corn" || crop === "onion";
      leaves.unshift({ angle: sign * (upright ? 1.44 : .93),
        base: top * .44, reach: upright ? .39 : .55,
        rise: upright ? .28 : .12, width: crop === "onion" ? .08 : crop === "carrot" ? .115 : .177,
        color: tints[sign < 0 ? 0 : 1] });
    }
  }
  return { top, leaves };
}
