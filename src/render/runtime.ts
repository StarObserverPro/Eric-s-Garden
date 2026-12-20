import { stopDiorama } from "./diorama";
import { CROPS, MAX_STAGE, weatherIdForState, type GameState } from "../game/model";
import { makeFlat } from "./flat";
import { sceneAt } from "../game/journey";
import { visiblePlots, viewport, type GardenView } from "./view";
import { hudArtImage } from "../ui/general-hud-art";

export function createRuntime(
  getState: () => GameState,
  act: (index: number) => void,
  saveCamera: () => void,
) {
  const stage = document.querySelector<HTMLElement>("#gardenStage")!;
  const canvas = document.querySelector<HTMLCanvasElement>("#gardenCanvas")!;
  const flat = document.querySelector<HTMLCanvasElement>("#flatCanvas")!;
  const overlay = document.querySelector<HTMLElement>("#plots")!;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let scene: GardenView | undefined,
    serial = 0,
    frame = 0,
    time = 0,
    last = 0;
  let active = false,
    dirty = true,
    frozen = false,
    closing = false;
  let plots = visiblePlots(getState());
  const targets = plots.map((_, i) => {
    const button = document.createElement("button");
    button.dataset.plot = String(i);
    const mark = document.createElement("span");
    button.append(mark);
    button.onclick = (event) => {
      if (!event.detail) act(i);
    };
    overlay.append(button);
    return button;
  });

  function refresh() {
    const state = getState();
    document.body.dataset.district = sceneAt(state.level);
    plots = visiblePlots(state);
    plots.forEach((p, i) => {
      const btn = targets[i]!;
      const crop = p.crop ? CROPS[p.crop][0] : "空地";
      const status = !state.planted
        ? "收成预览"
        : p.harvested
          ? "已收"
          : !p.crop
            ? ""
            : p.stage === MAX_STAGE
              ? "已成熟"
              : (p.watered ? "浇过水" : "待浇水") + (p.pest ? "，有虫" : "");
      btn.setAttribute("aria-label", `第 ${i + 1} 块 · ${crop} ${status}`);
      btn.classList.toggle("ripe", !!p.crop && state.planted && !p.harvested && p.stage === MAX_STAGE);
      const marker = !p.harvested && p.crop && state.planted ? (p.pest ? "bug" : p.watered ? "wet" : "") : "";
      if (btn.dataset.mark !== marker) {
        btn.dataset.mark = marker;
        const mark = btn.firstElementChild!;
        mark.replaceChildren();
        if (marker) mark.append(hudArtImage(marker === "bug" ? "status-pest" : "status-water"));
      }
    });
    dirty = true;
    schedule();
  }
  function resize() {
    if (!scene) return;
    scene.resize(viewport(stage.clientWidth, stage.clientHeight, devicePixelRatio));
    dirty = true;
    schedule();
  }
  function switchScene(next: GardenView, kind: "three" | "canvas", failure = false) {
    scene?.dispose();
    scene = next;
    flat.hidden = kind !== "canvas";
    canvas.hidden = kind !== "three";
    document.body.dataset.renderer = kind;
    document.getElementById("renderInfo")!.textContent =
      kind === "three"
        ? "立体彩泥 · Three.js"
        : failure
          ? "立体画面暂时不可用，已切换到兼容画面。"
          : "兼容画面 · Canvas";
    document.querySelector<HTMLInputElement>("#simple")!.checked = kind === "canvas";
    resize();
  }
  function fallback() {
    if (closing) return;
    serial++;
    switchScene(makeFlat(flat), "canvas", true);
  }
  async function start(simple: boolean) {
    const token = ++serial;
    if (simple) {
      switchScene(makeFlat(flat), "canvas");
      return;
    }
    try {
      const { makeThree } = await import("./three");
      if (token !== serial || closing) return;
      const view = makeThree(canvas);
      switchScene(view, "three");
    } catch {
      if (token === serial) fallback();
    }
  }
  function onLoss(e: Event) {
    e.preventDefault();
    if (scene && !canvas.hidden) fallback();
  }
  canvas.addEventListener("webglcontextlost", onLoss);
  function schedule() {
    if (active && !frame && !frozen && !closing && !document.hidden && scene) frame = requestAnimationFrame(tick);
  }
  function tick(ms: number) {
    frame = 0;
    if (!active || !scene || document.hidden || frozen) return;
    if (!dirty && (ms - last < 32 || document.querySelector("dialog[open]"))) {
      if (!document.querySelector("dialog[open]")) schedule();
      return;
    }
    if (!reduce.matches) time += Math.min(0.066, (ms - last) * 0.001);
    last = ms;
    const state = getState();
    try {
      scene.draw(plots, weatherIdForState(state), time, state.camera.angle, state.camera.zoom, sceneAt(state.level));
    } catch (e) {
      if (canvas.hidden) throw e;
      console.warn("Three.js 暂时不可用", e);
      fallback();
      return;
    }
    if (dirty) {
      targets.forEach((button, i) => {
        const { x, y, size } = scene!.point(i);
        button.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
      });
      dirty = false;
      document.getElementById("loading")?.remove();
    }
    if (!reduce.matches) schedule();
  }

  const touches = new Map<number, { x: number; y: number }>();
  let turn:
    | { x: number; y: number; angle: number; origin: number; paint: boolean; moved: boolean }
    | undefined;
  let pinch: { length: number; zoom: number } | undefined;
  const visited = new Set<number>();
  function distance() {
    const [a, b] = [...touches.values()];
    return Math.hypot(a!.x - b!.x, a!.y - b!.y);
  }
  function find(x: number, y: number) {
    let closest = -1,
      best = Infinity;
    if (scene)
      for (let i = 0; i < targets.length; i++) {
        const p = scene.point(i);
        const d = Math.hypot(x - p.x, y - p.y);
        if (d <= p.size * 0.76 && d < best && plots[i]?.crop && !plots[i]?.harvested) {
          best = d;
          closest = i;
        }
      }
    return closest;
  }
  function paint(i: number) {
    if (i < 0 || visited.has(i) || plots[i]?.watered || plots[i]?.harvested) return;
    visited.add(i);
    act(i);
  }
  function zoom(value: number) {
    getState().camera.zoom = Math.min(1.35, Math.max(0.76, value));
    dirty = true;
    schedule();
  }
  stage.onpointerdown = (e) => {
    if (e.button !== 0 || !scene) return;
    stage.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 1) {
      const origin = find(e.clientX, e.clientY),
        state = getState();
      turn = {
        x: e.clientX,
        y: e.clientY,
        angle: state.camera.angle,
        origin,
        paint: origin >= 0 && state.planted && state.tool === "water" && state.round < MAX_STAGE,
        moved: false,
      };
      visited.clear();
    } else if (touches.size === 2) {
      pinch = { length: Math.max(1, distance()), zoom: getState().camera.zoom };
      turn = undefined;
    }
  };
  stage.onpointermove = (e) => {
    if (!touches.has(e.pointerId)) return;
    const previous = touches.get(e.pointerId)!;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size === 2) {
      zoom((pinch.zoom * distance()) / pinch.length);
      return;
    }
    if (!turn) return;
    const dx = e.clientX - turn.x,
      dy = e.clientY - turn.y;
    if (!turn.moved && Math.hypot(dx, dy) < 8) return;
    if (turn.paint) {
      paint(turn.origin);
      const steps = Math.ceil(Math.hypot(e.clientX - previous.x, e.clientY - previous.y) / 10);
      for (let step = 1; step <= steps; step++) {
        const t = step / steps;
        paint(find(previous.x + (e.clientX - previous.x) * t, previous.y + (e.clientY - previous.y) * t));
      }
    } else {
      getState().camera.angle = turn.angle - dx * 0.009;
      dirty = true;
      schedule();
    }
    turn.moved = true;
  };
  stage.onpointerup = stage.onpointercancel = (e) => {
    if (!touches.delete(e.pointerId)) return;
    if (e.type === "pointerup" && turn && !turn.moved && turn.origin >= 0) act(turn.origin);
    if (pinch || (turn?.moved && !turn.paint)) saveCamera();
    turn = pinch = undefined;
  };
  stage.addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      zoom(getState().camera.zoom * Math.exp(-0.001 * e.deltaY));
      saveCamera();
    },
    { passive: false },
  );
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  document.addEventListener("visibilitychange", schedule);
  document.addEventListener("close", schedule, true);
  reduce.addEventListener("change", refresh);
  window.addEventListener("pagehide", (e) => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    frozen = true;
    if (!e.persisted) {
      stopDiorama();
      closing = true;
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onLoss);
      scene?.dispose();
      scene = undefined;
    }
  });
  window.addEventListener("pageshow", () => {
    frozen = false;
    resize();
  });
  function setActive(value:boolean) {
    stopDiorama();
    active=value;
    if (active) resize();
    else {
      if (frame) cancelAnimationFrame(frame);
      frame=0;
      touches.clear();
      turn=pinch=undefined;
    }
  }
  return { start, refresh, targets, setActive };
}
