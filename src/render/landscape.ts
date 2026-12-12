import { regionOf, type SceneId } from "../game/journey";

type Brush = CanvasRenderingContext2D;
type Sky = readonly [high: string, middle: string, low: string];

// Painted once per location, shared by the Three.js sky and the 2D landscape.
const skies: Record<SceneId, Sky> = {
  meadow: ["#76caec", "#ceeffa", "#fff7d9"],
  orchard: ["#9ed5e7", "#ffead1", "#ffeaa8"],
  apiary: ["#92d5ed", "#cff2ed", "#fff1a2"],
  lake: ["#71d0eb", "#ceeffa", "#fff7d9"],
  harbor: ["#79bce8", "#b3ecf2", "#f5f6db"],
  lighthouse: ["#a6b6e6", "#ffd5c2", "#ffe8a9"],
  valley: ["#74bfed", "#ceeffa", "#fff7d9"],
  falls: ["#82bed7", "#ace7ee", "#f4fff5"],
  camp: ["#a98ecc", "#ffbc98", "#ffedaa"],
  festival: ["#ad92cd", "#ffbb9e", "#ffe699"],
  market: ["#8379be", "#e799a8", "#ffcf7e"],
  fireworks: ["#302a62", "#565397", "#c28fc3"],
};

function firework(g: Brush, x: number, y: number, r: number, color: string) {
  g.save();
  g.translate(x, y);
  const halo = g.createRadialGradient(0, 0, 0, 0, 0, r);
  halo.addColorStop(0, color + "94");
  halo.addColorStop(1, color + "00");
  g.fillStyle = halo;
  g.fillRect(-r, -r, 2 * r, 2 * r);
  g.lineCap = "round";
  for (let i = 0; i < 20; i++) {
    g.rotate(Math.PI / 10);
    const s = r * (i % 2 ? .88 : .63);
    g.beginPath();
    g.moveTo(.28 * s, 0);
    g.lineTo(.82 * s, 0);
    g.strokeStyle = i % 2 ? color : "#fffadd";
    g.lineWidth = s * .055;
    g.stroke();
    g.beginPath();
    g.arc(s, 0, s * .049, 0, 7);
    g.fillStyle = "#fffde8";
    g.fill();
  }
  g.restore();
}

export function paintHorizon(g: Brush, scene: SceneId, w: number, horizon: number, cloudy = false, clearance = horizon) {
  const region = regionOf(scene);
  const night = scene === "fireworks";
  const dusk = region === "festival" || scene === "lighthouse" || scene === "camp";
  const alpine = region === "valley";
  const unit = Math.min(horizon, w * .42);
  const [high, middle, low] = skies[scene];
  const sky = g.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, cloudy && !dusk ? "#8fc8de" : high);
  sky.addColorStop(.57, middle);
  sky.addColorStop(1, low);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, horizon + 1);
  const dot = (x: number, y: number, rx: number, ry: number, paint: string | CanvasGradient) => {
    g.fillStyle = paint;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, 7);
    g.fill();
  };
  if (night) {
    for (let i = 0; i < 66; i++) {
      const s = unit * (.003 + .004 * Math.sin(i * 7.2) ** 2);
      dot((i * .618 % 1) * w, (.08 + .7 * Math.cos(i * 3.72) ** 2) * horizon, s, s, "#fff2cbcc");
    }
    // Lower blossoms are still visible below the order bar on short phones.
    const size = Math.min(unit, Math.max(unit * .5, clearance * 2.1));
    firework(g, .16 * w, horizon - .28 * size, .25 * size, "#ffce7b");
    firework(g, .82 * w, horizon - .33 * size, .29 * size, "#ff9eac");
    firework(g, .59 * w, horizon - .46 * size, .2 * size, "#9aeaf9");
    if (w > horizon * 3) firework(g, .35 * w, horizon - .47 * unit, .2 * unit, "#c4ffcd");
  } else if (dusk || scene === "orchard") {
    const x = w * (scene === "lighthouse" ? .54 : .68), y = horizon * .64;
    const halo = g.createRadialGradient(x, y, unit * .13, x, y, unit * .57);
    halo.addColorStop(0, "#fff5bda6");
    halo.addColorStop(1, "#ffdf8e00");
    dot(x, y, .57 * unit, .57 * unit, halo);
    dot(x, y, .153 * unit, .153 * unit, "#fff6ba");
  }
  if (!night) for (let i = 0; i < 7; i++) {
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
  if (scene === "falls") {
    const ribbons = ["#ffc2b3", "#ffe7a0", "#cef4a9", "#a3edf0", "#cfc5f3"];
    g.save();
    g.lineWidth = .034 * unit;
    ribbons.forEach((tint, i) => {
      g.beginPath();
      g.arc(w * .62, horizon, unit * (.63 - .031 * i), Math.PI, 2 * Math.PI);
      g.strokeStyle = tint + "cf";
      g.stroke();
    });
    g.restore();
  }
  for (let i = 0; i <= 11; i++) {
    const h = unit * ((night ? .107 : alpine ? .23 : .36) + .085 * Math.cos(i * 4.5));
    const shade = g.createLinearGradient(0, horizon - h, 0, horizon);
    shade.addColorStop(0, night ? "#8867a6" : dusk ? (i % 2 ? "#cd86a1" : "#d9a5a0")
      : region === "meadow" ? (i % 2 ? "#c5df91" : "#b2d588") : (i % 2 ? "#97d4bb" : "#95caca"));
    shade.addColorStop(1, night ? "#634f90" : dusk ? "#a87999" : "#6fb49f");
    dot(w * i / 11, horizon + 1, Math.max(w / 9, h * 1.38), h, shade);
  }
  if (scene === "harbor" || scene === "lighthouse") {
    g.save();
    g.lineCap = "round";
    g.lineWidth = unit * .014;
    g.strokeStyle = "#6281a6";
    for (let i = 0; i < 3; i++) {
      const x = w * (.4 + .08 * i), y = horizon - unit * (.4 + .095 * Math.cos(i * 3.85));
      const s = unit * (i === 1 ? .055 : .037);
      g.beginPath();
      g.moveTo(x - s, y - .24 * s);
      g.quadraticCurveTo(x - .55 * s, y - .45 * s, x, y);
      g.quadraticCurveTo(x + .36 * s, y - .65 * s, x + s, y - .45 * s);
      g.stroke();
    }
    g.restore();
  }
}
