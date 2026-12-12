import type { District } from "./view";

type Brush = CanvasRenderingContext2D;
type Region = Exclude<District, "meadow">;

// Only the distant planes are painted. The near shore, chalet and lanterns
// sit in the physical model and cast shadows like the original windmill.
export function paintHorizon(g: Brush, region: Region, w: number, horizon: number, cloudy = false) {
  const dusk = region === "festival";
  const alpine = region === "valley";
  const unit = Math.min(horizon, w * .42);
  const sky = g.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, dusk ? "#ad92cd" : cloudy ? "#8fc8de" : alpine ? "#74bfed" : "#71d0eb");
  sky.addColorStop(.57, dusk ? "#ffbb9e" : "#ceeffa");
  sky.addColorStop(1, dusk ? "#ffe699" : "#fff7d9");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, horizon + 1);
  const dot = (x: number, y: number, rx: number, ry: number, paint: string | CanvasGradient) => {
    g.fillStyle = paint;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, 7);
    g.fill();
  };
  if (dusk) {
    const x = w * .68, y = horizon * .64;
    const halo = g.createRadialGradient(x, y, unit * .13, x, y, unit * .57);
    halo.addColorStop(0, "#fff5bda6");
    halo.addColorStop(1, "#ffdf8e00");
    dot(x, y, .57 * unit, .57 * unit, halo);
    dot(x, y, .153 * unit, .153 * unit, "#fff6ba");
  }
  for (let i = 0; i < 7; i++) {
    const x = w * ((i + .5) / 7), y = horizon * (.32 + .167 * Math.sin(i * 5.45));
    const s = unit * (.08 + .025 * Math.sin(i * 2.37));
    const color = dusk ? "#ffedd9" : "#f9fffb";
    dot(x, y, s * 1.2, s * .84, color);
    dot(x - s, y + s * .32, s * .89, s * .55, color);
    dot(x + s, y + s * .5, s * 1.63, s * .4, color);
  }
  if (alpine) {
    for (let i = 0; i < 8; i++) {
      const h = unit * (.52 + .24 * Math.sin(i * 2.1)), x = (i + .32) * w / 7;
      const s = Math.max(w / 7, h * .82);
      // Rounded crests with scalloped snow caps.
      g.save();
      g.translate(x, horizon);
      g.scale(s, h);
      const blue = g.createLinearGradient(-.3, -.5, .44, -.8);
      blue.addColorStop(0, "#9acbd0");
      blue.addColorStop(1, "#7aa2c6");
      g.beginPath();
      g.moveTo(-1, .02);
      g.bezierCurveTo(-.33, -.58, -.23, -1, 0, -1);
      g.bezierCurveTo(.23, -1, .37, -.62, 1, .02);
      g.fillStyle = blue;
      g.fill();
      g.clip();
      g.fillStyle = "#f8f9ff";
      g.beginPath();
      g.moveTo(-1, -1.02);
      g.lineTo(1, -1.02);
      g.lineTo(1, -.68);
      g.bezierCurveTo(.05, -.84, .25, -.44, .03, -.68);
      g.bezierCurveTo(-.07, -.79, -.08, -.55, -.3, -.69);
      g.lineTo(-1, -.78);
      g.fill();
      g.restore();
    }
  }
  for (let i = 0; i <= 11; i++) {
    const h = unit * ((alpine ? .23 : .36) + .097 * Math.cos(i * 4.5));
    const shade = g.createLinearGradient(0, horizon - h, 0, horizon);
    shade.addColorStop(0, dusk ? (i % 2 ? "#cd86a1" : "#d9a5a0") : (i % 2 ? "#97d4bb" : "#95caca"));
    shade.addColorStop(1, dusk ? "#a87999" : "#6fb49f");
    dot(w * i / 11, horizon + 1, Math.max(w / 9, h * 1.38), h, shade);
  }
}
