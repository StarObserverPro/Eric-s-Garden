// Shared materials for the landscape and the model buildings. Draw in local
// coordinates so the same artwork can be recached at a higher magnification.
type Fill = CanvasGradient | string;
type Palette = readonly [string, string, string];
export const apple: Palette = ["#ecff85", "#99d83d", "#438538"];
export const jade: Palette = ["#b2f780", "#52bd57", "#157264"];
export const pine: Palette = ["#9be781", "#41b578", "#0a7363"];
export const chalk: Palette = ["#ffffff", "#fff6d7", "#cda986"];
export const sun: Palette = ["#fff290", "#ffc12c", "#e07a1a"];
export const ruby: Palette = ["#ffb076", "#ff5741", "#b82b45"];
export const blush: Palette = ["#ffece6", "#ff89a3", "#c93c73"];
export const grape: Palette = ["#f5caf9", "#a977d6", "#64429c"];
export const blue: Palette = ["#abfaff", "#38c2e0", "#2462ad"];
const turns = Math.PI * 2;

export function studio(g: CanvasRenderingContext2D) {
  function move(x: number, y: number, scale: number, draw: () => void, turn = 0) {
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    if (turn) g.rotate(turn);
    draw();
    g.restore();
  }
  function blend(y1: number, y2: number, ...colors: string[]) {
    const paint = g.createLinearGradient(0, y1, 0, y2);
    colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color));
    return paint;
  }
  function oval(x: number, y: number, w: number, h: number, color: Fill, rotation = 0) {
    g.beginPath();
    g.ellipse(x, y, w, h, rotation, 0, turns);
    g.fillStyle = color;
    g.fill();
  }
  function soft(x: number, y: number, w: number, h: number, color = "#26443080") {
    g.save();
    g.translate(x, y);
    g.scale(w, h);
    const dusk = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    dusk.addColorStop(0, color);
    dusk.addColorStop(1, color.slice(0, 7) + "00");
    oval(0, 0, 1, 1, dusk);
    g.restore();
  }
  function clay(x: number, y: number, w: number, h: number, colors: Palette, turn = 0, gloss = false) {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.scale(w, h);
    const paint = g.createRadialGradient(-.34, -.52, .05, -.08, -.14, 1.18);
    paint.addColorStop(0, colors[0]);
    paint.addColorStop(.56, colors[1]);
    paint.addColorStop(.93, colors[2]);
    paint.addColorStop(1, colors[1]);
    oval(0, 0, 1, 1, paint);
    if (gloss) oval(-.46, -.56, .21, .09, "#fffdecbd", -.55);
    g.restore();
  }
  function block(x: number, y: number, w: number, h: number, r: number, paint: Fill) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = paint;
    g.fill();
  }
  function path(d: string, paint: Fill, width?: number) {
    const shape = new Path2D(d);
    if (width) {
      g.strokeStyle = paint;
      g.lineWidth = width;
      g.stroke(shape);
    } else {
      g.fillStyle = paint;
      g.fill(shape);
    }
  }
  function sprout(x: number, y: number, scale: number, leaves = jade) {
    move(x, y, scale, () => {
      clay(0, -6, 2.8, 6, leaves, -.04);
      clay(-3.7, -4, 2.8, 5.8, leaves, -.78);
      clay(3.1, -3.2, 2.6, 5.4, leaves, .83);
    });
  }
  function blossom(x: number, y: number, r: number, petal: Palette, pollen = sun) {
    for (let i = 0; i < 6; i++) {
      const theta = turns * i / 6;
      clay(x + r * .62 * Math.sin(theta), y - r * .62 * Math.cos(theta), r * .4, r * .47, petal, theta);
    }
    clay(x, y, .43 * r, .42 * r, pollen, 0, true);
  }
  function tree(x: number, y: number, h: number, hue = jade, tall = false) {
    move(x, y, h / 40, () => {
      soft(3, 0, 21, 5);
      oval(5, 0, 15, 3.4, "#2862313d");
      block(-2.5, -18, 5, 19, 2, "#9c5732");
      block(-2, -14, 1.6, 13, 1, "#e6a055");
      if (tall) {
        for (let i = 0; i < 3; i++) {
          move(0, -7 - i * 8, 1 - i * .19, () => {
            const shape = "M-14 -4 Q-9 -17 -4 -22 Q0 -27 4 -22 Q10 -14 14 -4 C18 4 -17 4 -14 -4Z";
            path(shape, blend(-21, 2, ...hue));
          });
        }
      } else {
        clay(-2, -23, 14, 16, hue);
        clay(-9, -17, 8, 9, hue);
        clay(7, -20, 11, 12, hue);
        clay(-2, -29, 11.5, 12, hue, 0, true);
        oval(-4, -16, 2.1, 1.2, "#e6ff92a0", .53);
        oval(1, -19, 1.4, 2.2, "#f5ffb47a", .45);
      }
      sprout(3, 1.6, .64, apple);
    });
  }
  return { move, blend, oval, soft, clay, block, path, sprout, blossom, tree };
}

export type Studio = ReturnType<typeof studio>;
