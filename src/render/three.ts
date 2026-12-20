import { targetStamp } from "./planting";
import { MAX_STAGE, type CropId } from "../game/model";
import { bed } from "./view";
import * as T from "three";
import { regionOf, type SceneId } from "../game/journey";
import type { GardenView, Viewport } from "./view";
import { paintHorizon } from "./landscape";
import { makeToy, setToyBlink } from "./toys";
import { makeClay } from "./clay";
import { makeGardenLife } from "./garden-life";

function makeTarget(crop: CropId) {
  const root = new T.Group();
  const map = new T.CanvasTexture(targetStamp(crop));
  map.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false, toneMapped: false }));
  sprite.position.y = .32;
  sprite.scale.set(1.12, 1.12, 1);
  root.add(sprite);
  return root;
}

// A painted cyclorama behind the rolling edge of the physical clay model.
function sky(district: SceneId) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  if (district !== "meadow") {
    const region = regionOf(district);
    ctx.fillStyle = district === "fireworks" ? "#494073" : region === "festival" ? "#bd8997" : region === "lake" ? "#7ecacc" : "#8bb995";
    ctx.fillRect(0, 0, 2048, 1024);
    paintHorizon(ctx, district, 2048, 335);
    return texture;
  }
  const blue = ctx.createLinearGradient(0, 0, 0, 340);
  blue.addColorStop(0, "#67c4f1");
  blue.addColorStop(0.66, "#c0eff9");
  blue.addColorStop(1, "#fffae1");
  ctx.fillStyle = blue;
  ctx.fillRect(0, 0, 2048, 1024);
  for (const [x, y, s] of [
    [80, 134, 1.2],
    [473, 69, 0.72],
    [840, 130, 0.6],
    [1315, 64, 1.04],
    [1770, 157, 0.82],
    [2024, 58, 1.04],
  ] as const) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s * 0.88);
    const white = ctx.createLinearGradient(0, -90, 0, 28);
    white.addColorStop(0.45, "#fff");
    white.addColorStop(1, "#dbf6ff");
    ctx.fillStyle = white;
    for (const [cx, cy, r] of [
      [-82, -10, 42],
      [-24, -32, 65],
      [46, -21, 54],
      [98, 1, 31],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 1.18 * r, r, 0, 0, 7);
      ctx.fill();
    }
    ctx.restore();
  }
  for (let i = 0; i < 16; i++) {
    const h = 125 + 55 * Math.sin(3.6 * i);
    const g = ctx.createLinearGradient(0, 360 - h, 0, 365);
    g.addColorStop(0, i % 2 ? "#9bdad2" : "#9be0bf");
    g.addColorStop(1, "#cef0a9");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(147 * i, 365, 185, h, 0, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = "#a4d473";
  ctx.fillRect(0, 365, 2048, 659);
  return texture;
}

export function disposeObjects(roots: Iterable<T.Object3D>) {
  const resources = new Set<T.Material | T.BufferGeometry | T.Texture>();
  for (const root of roots) {
    root.traverse((o) => {
      if (o instanceof T.Sprite) {
        resources.add(o.material);
        if (o.material.map) resources.add(o.material.map);
      } else if (o instanceof T.Mesh || o instanceof T.Line) {
        resources.add(o.geometry);
        for (const m of ([] as T.Material[]).concat(o.material)) {
          resources.add(m);
          for (const map of Object.values(m)) if (map instanceof T.Texture) resources.add(map);
        }
      }
    });
  }
  resources.forEach((r) => r.dispose());
}

// A softbox above and a smaller bounce card give the vinyl broad reflections.
// Keep the clay matte and leave room for the small highlights painted on it.
export function studio() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#263342";
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = "#fffefa";
  ctx.fillRect(56, 18, 53, 26);
  ctx.fillRect(139, 27, 18, 19);
  ctx.fillStyle = "#9ab8c2";
  ctx.fillRect(0, 55, 256, 12);
  const light = new T.CanvasTexture(c);
  light.mapping = T.EquirectangularReflectionMapping;
  light.colorSpace = T.SRGBColorSpace;
  return light;
}

function stamp(wet: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const shadow = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  shadow.addColorStop(0, "#fff");
  shadow.addColorStop(wet ? 0.74 : 0.35, wet ? "#fffffff4" : "#ffffffad");
  shadow.addColorStop(1, "#fff0");
  g.fillStyle = shadow;
  g.fillRect(0, 0, 128, 128);
  if (wet) {
    g.strokeStyle = "rgba(255,255,255,.6)";
    g.lineWidth = 5;
    g.lineCap = "round";
    g.globalCompositeOperation = "destination-out";
    g.beginPath();
    g.arc(64, 64, 37, 3.65, 4.02);
    g.stroke();
  }
  return new T.CanvasTexture(c);
}

export function makeThree(canvas: HTMLCanvasElement): GardenView {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "low-power" });
  if (!gl) throw Error("WebGL2 unavailable");
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(38, 1, 0.3, 38);
  const reflection = studio();
  scene.environment = reflection;
  scene.environmentIntensity = 0.44;
  const sun = new T.DirectionalLight(0xfff3da, 2.1);
  sun.position.set(-5, 8, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, bottom: -8, top: 8, near: 0.1, far: 28 });
  sun.shadow.normalBias = 0.021;
  sun.shadow.bias = -0.00035;
  sun.shadow.radius = 3.5;
  const fill = new T.HemisphereLight(0xfffaff, 0xffd4be, 1.57);
  scene.add(sun, fill);
  let district: SceneId | undefined;
  let clay: ReturnType<typeof makeClay> | undefined;
  let life: ReturnType<typeof makeGardenLife>;
  let backdrop: T.CanvasTexture | undefined;
  function fitSky() {
    if (!backdrop) return;
    backdrop.repeat.x = Math.min(1, vp.width / (1.8 * vp.height));
    backdrop.offset.x = 0.58 * (1 - backdrop.repeat.x);
  }
  // Rebuild the disposable diorama only at district boundaries. Keep the
  // WebGL context, camera, plot transforms and cached crop meshes alive.
  function visit(next: SceneId) {
    if (clay) {
      scene.remove(clay.group);
      disposeObjects([clay.group]);
    }
    backdrop?.dispose();
    backdrop = sky(next);
    scene.background = backdrop;
    fitSky();
    const region = regionOf(next);
    const warm = next === "camp" || next === "lighthouse" || region === "festival";
    sun.color.setHex(next === "fireworks" ? 0xffdfc5 : warm ? 0xffdcc2 : region === "valley" ? 0xfff8eb : 0xfff3da);
    fill.color.setHex(next === "fireworks" ? 0xd6d8ff : region === "lake" ? 0xe3faff : warm ? 0xffeaff : 0xfffaff);
    clay = makeClay(next);
    life = makeGardenLife(clay.group,next);
    scene.add(clay.group);
    district = next;
  }
  const seedlingShade = new T.MeshBasicMaterial({
    map: stamp(false),
    color: 0x47210e,
    opacity: 0.76,
    transparent: true,
    depthWrite: false,
  });
  const water = new T.MeshBasicMaterial({
    map: stamp(true),
    color: 0x4b2330,
    opacity: 0.58,
    transparent: true,
    depthWrite: false,
  });
  const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const cells = Array.from({ length: 12 }, (_, i) => {
    const group = new T.Group(),
      shadow = new T.Mesh(plane, seedlingShade),
      patch = new T.Mesh(plane, water);
    group.position.set(((bed(i) % 4) - 1.5) * 1.65, 0, (Math.floor(i / 4) - 1) * 1.65);
    patch.position.y = 0.009;
    shadow.position.y = 0.016;
    shadow.renderOrder = 2;
    group.add(shadow, patch);
    scene.add(group);
    return { group, shadow, patch, id: "", toy: new T.Group(), changed: -1, wetAt: -1, x: 0, y: 0, size: 0 };
  });
  const stock = new Map<string, T.Group>();
  const projected = new T.Vector3();
  let vp: Viewport;
  let lastPose = "";
  // Reproject the real fruit centres for DOM input and keyboard focus.
  function project(angle: number, zoom: number) {
    const { width, height, span, cx, cy } = vp;
    const distance = 13.5,
      pitch = 0.745;
    const scale = zoom / (1 + 0.2 * Math.abs(Math.sin(angle * 2)));
    const focal = ((span * distance) / 6.6) * scale;
    camera.aspect = width / height;
    camera.fov = (2 * Math.atan(height / (2 * focal)) * 180) / Math.PI;
    camera.position.set(
      Math.sin(angle) * distance * Math.cos(pitch),
      distance * Math.sin(pitch) + 0.28,
      Math.cos(angle) * distance * Math.cos(pitch),
    );
    camera.lookAt(0, 0.28, 0);
    camera.setViewOffset(width, height, width / 2 - cx, height / 2 - cy, width, height);
    camera.updateMatrixWorld();
  }
  const rain = new T.BufferGeometry();
  const drops = new T.BufferAttribute(new Float32Array(120 * 6), 3);
  rain.setAttribute("position", drops);
  const shower = new T.LineSegments(
    rain,
    new T.LineBasicMaterial({ color: 0xdafaff, transparent: true, opacity: 0.64 }),
  );
  shower.frustumCulled = false;
  scene.add(shower);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  return {
    resize(next) {
      vp = next;
      lastPose = "";
      fitSky();
      renderer.setPixelRatio(vp.dpr);
      renderer.setSize(vp.width, vp.height, false);
    },
    point(i) {
      return cells[i]!;
    },
    draw(plots, weather, t, angle, zoom, next) {
      if (gl.isContextLost()) throw Error("WebGL2 context lost");
      if (district !== next) visit(next);
      const pose = angle + "/" + zoom;
      if (lastPose !== pose) {
        project(angle, zoom);
        lastPose = pose;
      }
      const cloudy = weather === "cloudy";
      sun.intensity = cloudy ? 1.35 : weather === "sunshower" ? 1.8 : 2.12;
      fill.intensity = cloudy ? 1.89 : 1.56;
      scene.backgroundIntensity = cloudy ? 0.87 : 1;
      clay!.update(reduce.matches ? 0 : t);
      life(t,angle,reduce.matches,plots);
      shower.visible = weather === "sunshower";
      if (shower.visible) {
        for (let n = 0; n < drops.count; n += 2) {
          const y = 6 - ((n * 1.229 + t * 6.3) % 6);
          const x = ((n * 4.816) % 12) - 6 + y * 0.16,
            z = ((n * 6.326) % 10) - 5;
          drops.setXYZ(n, x, y, z);
          drops.setXYZ(n + 1, x + 0.036, y + 0.23, z);
        }
        drops.needsUpdate = true;
      }
      const still = reduce.matches;
      for (const [index, cell] of cells.entries()) {
        const p = plots[index]!;
        const id = p.crop && !p.harvested ? p.crop + p.stage : "";
        if (cell.id !== id) {
          cell.group.remove(cell.toy);
          if (id && p.crop) {
            if (!stock.has(id)) stock.set(id, p.stage ? makeToy(p.crop, p.stage) : makeTarget(p.crop));
            cell.toy = stock.get(id)!.clone();
            cell.group.add(cell.toy);
          }
          cell.id = id;
          cell.changed = t;
        }
        const { group, shadow, toy, patch } = cell;
        if (p.watered && !patch.visible) cell.wetAt = t;
        patch.visible = p.watered && !p.harvested;
        if (patch.visible)
          patch.scale.setScalar(1.64 * (still ? 1 : Math.min(1, 0.12 + (t - cell.wetAt) * 3.4)));
        shadow.visible = !id || p.stage > 0;
        if (!id) shadow.scale.set(0.59, 1, 0.43);
        if (id && p.stage) {
          const age = t - cell.changed;
          const phase = t * 2.4 + index * 5.2;
          const wave = Math.sin(phase);
          const pop = still ? 0 : Math.exp(-age * 7) * Math.sin(18 * age - 1) * 0.29;
          const v = still ? 0 : wave * 0.018;
          toy.position.y = !still && p.stage === MAX_STAGE ? .025 * (1 + wave) : 0;
          toy.rotation.order = "YXZ";
          toy.rotation.y = angle + 0.11 * Math.sin(index * 68) - group.position.x * 0.026;
          toy.rotation.z = 0.055 * Math.sin(index * 47) + v * (weather === "breezy" ? 4 : 1);
          const height = p.crop === "corn" ? 0.84 : p.crop === "carrot" ? 0.92 : 1;
          toy.scale.set(1 + pop * 0.7 - v * 0.4, (1 + pop + v) * height, 1 + pop * 0.7 - v * 0.4);
          setToyBlink(toy, !still && (t + 0.93 * index) % (3.7 + 0.23 * (index % 5)) < 0.125);
          shadow.scale.setScalar(0.44 + 0.26 * p.stage + v);
        }
        projected.copy(group.position);
        projected.y = p.stage ? p.stage * 0.14 : 0.32;
        projected.project(camera);
        cell.x = (projected.x + 1) * vp.width * 0.5;
        cell.y = (1 - projected.y) * vp.height * 0.5;
      }
      for (const a of cells) {
        let d = Infinity;
        for (const b of cells)
          if (a !== b) d = Math.min(d, Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)));
        a.size = Math.max(12, d * 0.99);
      }
      renderer.render(scene, camera);
    },
    dispose() {
      disposeObjects([scene, ...stock.values()]);
      backdrop?.dispose();
      reflection.dispose();
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
