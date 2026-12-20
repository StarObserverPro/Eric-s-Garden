import type { Draft, Job } from "../game/geometry";
import { turn, wet, type SpaceJob } from "../game/space-jobs";
import { mountDiorama } from "../render/diorama";
import "./space-board.css";

type WaterPlan = Extract<SpaceJob, { kind: "water" }>["plan"];
type BarnPlan = Extract<SpaceJob, { kind: "barn" }>["plan"];
const compassNames = ["北", "东北", "东", "东南", "南", "西南", "西", "西北"];
const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const rays = directions.map((_, n) => n);

function point(n: number, radius: number) {
  const angle = n * Math.PI / 4;
  return [radius * Math.sin(angle), -radius * Math.cos(angle)] as const;
}

const carrot = `<g transform="rotate(23)" stroke-linejoin="round" stroke-linecap="round">
  <path d="M0-3 Q-19-16-11-19 Q-8-22-4-12 Q-6-24 0-24 Q5-24 4-13 Q12-24 14-17 Q15-12 0-3" fill="#63b436" stroke="#398344" stroke-width="2.5"/>
  <path d="M0 20 Q-8 18-13-3 Q-14-12 0-12 T13-3 Q8 18 0 20" fill="#f98c24" stroke="#b45624" stroke-width="2.5"/>
  <path d="M-8-5 Q-7-9 2-8" stroke="#ffce72" stroke-width="4" fill="none"/>
  <path d="M6-1h5M-9 5h6M2 11h4" stroke="#ce6221" stroke-width="2.5"/>
</g>`;
const hay = `<g stroke-linecap="round">
  <rect x="-19" y="-14" width="38" height="28" fill="#f4b744" rx="7" stroke="#9d611b" stroke-width="2.6"/>
  <path d="M-15-7h30M-19 0h14M2 4h16M-10 8h15" stroke="#ffea8b" stroke-width="3.5"/>
  <path d="M-9-14v28M9-14v28" stroke="#9b592d" stroke-width="4.5"/>
</g>`;

function compass(plan: WaterPlan, a: number, w: number) {
  const fan = w ? `<path d="M0 0 L${point(a, 122)} A122 122 0 0 1 ${point(a + w, 122)}Z" fill="#77e0fc" fill-opacity=".85" stroke="#27a5d2" stroke-width="3"/>
    <path d="M${point(a, 54)} A54 54 0 0 1 ${point(a + w, 54)}" fill="none" stroke="#1682b4" stroke-width="4"/>` : "";
  const line = (n: number) => `<path d="M0 0 L${point(n, 112)}" stroke="#1081bd" stroke-width="10" stroke-linecap="round"/>
    <path class="sb-stream" d="M0 0 L${point(n, 112)}" stroke="#bbf4ff" stroke-width="5" stroke-linecap="round" stroke-dasharray="9 14"/>`;
  const objects = rays.map(n => {
    const veg = plan.vegetables.includes(n), dry = plan.hay.includes(n);
    const on = wet(n, a, w);
    const [x, y] = point(n, 143);
    const badge = veg || dry ? `<g transform="translate(${point(n, 97)})">
      <circle cy="3" r="26" fill="#48653b" opacity=".25"/>
      <circle r="25" fill="${on ? dry ? "#ffc0a9" : "#d8fcff" : "#fff6ca"}" stroke="${on ? dry ? "#c6533b" : "#0597cb" : "#f9ffdf"}" stroke-width="4"/>
      ${veg ? carrot : hay}
    </g>` : on ? `<circle cx="${point(n, 111)[0]}" cy="${point(n, 111)[1]}" r="6" fill="#fff" stroke="#30aed4" stroke-width="3"/>` : "";
    return `${badge}<text x="${x}" y="${y + 6}" font-family="Nunito,sans-serif" font-size="${n % 2 ? 18 : 20}" font-weight="900" fill="${on ? "#026ba1" : "#426444"}" text-anchor="middle">${directions[n]}</text>`;
  }).join("");
  const origin = plan.mode === "turn" ? `<path d="M0 0 L${point(plan.start, 125)}" stroke="#795229" stroke-width="5" stroke-dasharray="8 6"/>
    <circle cx="${point(plan.start, 124)[0]}" cy="${point(plan.start, 124)[1]}" r="6" fill="#795229"/>` : "";
  return `<circle cy="5" r="157" fill="#99b66b"/>
    <circle r="157" fill="#fff8d6" stroke="#e5cf8e" stroke-width="3"/>
    <circle r="126" fill="#bce384" stroke="#86bf65" stroke-width="4"/>
    <circle r="96" fill="none" stroke="#ceec9c" stroke-width="35"/>
    ${rays.map(n => `<g transform="rotate(${n * 45})">
       <path d="M0-34V-124" stroke="#75b960" stroke-width="3" stroke-dasharray="3 6"/>
       <path d="M27-85l-7-7M28-85l4-10M30-85l7-5" stroke="#8ac658" stroke-width="4" stroke-linecap="round"/>
       <circle cx="56" cy="-99" r="3" fill="#fffbd2"/>
    </g>`).join("")}
    ${fan}${line(a)}${w ? line(a + w) : ""}${objects}${origin}
    <circle r="32" cy="5" fill="#507039" opacity=".35"/>
    <g transform="rotate(${a * 45})">
      <rect x="-10" y="-50" width="20" height="39" rx="6" stroke="#8c5222" stroke-width="4" fill="#ffbb37"/>
      <rect x="-16" y="-55" width="32" height="11" rx="4" stroke="#8c5222" stroke-width="3" fill="#ffdc82"/>
      <circle r="28" fill="#ff9d31" stroke="#a55f20" stroke-width="4"/>
      <circle r="20" fill="#ffcf57" stroke="#ffeaa1" stroke-width="3"/>
      <circle r="9" fill="#3996b5" stroke="#236784" stroke-width="3"/>
    </g>`;
}

function makeButton(text: string, click: () => void) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.onclick = click;
  return button;
}

function spaceView(parent:HTMLElement, job:SpaceJob, values:number[], choose:(index:number)=>void) {
  const stage = document.createElement("div");
  stage.className = "sb-stage";
  parent.append(stage);
  return mountDiorama(stage, async () => {
    const { makeSpaceModel } = await import("../render/space-model");
    return makeSpaceModel(job, values, choose);
  });
}

function mountWater(root: HTMLElement, job: Extract<SpaceJob, {kind:"water"}>, values: number[], changed: () => void) {
  const plan = job.plan;
  const rotating = plan.mode !== "angle";
  const fanning = plan.mode === "angle" || plan.mode === "cover";
  root.innerHTML = `<div class="sb-viewport"><svg class="sb-dial" role="img" viewBox="-165 -165 330 333"></svg></div>
    <div class="sb-controls"><output aria-live="polite"></output></div>`;
  const dial = root.querySelector("svg")!;
  const viewport = root.querySelector<HTMLElement>(".sb-viewport")!;
  viewport.setAttribute("role","group");
  dial.setAttribute("aria-hidden","true");
  const controls = root.querySelector<HTMLElement>(".sb-controls")!;
  const status = root.querySelector("output")!;
  const narrower = makeButton("收窄", () => adjust(1, -1));
  const wider = makeButton("调宽", () => adjust(1, 1));
  if (rotating) {
    controls.append(makeButton("左转", () => adjust(0, -1)), makeButton("右转", () => adjust(0, 1)));
    dial.classList.add("sb-tappable");
    dial.addEventListener("click", event => {
      const matrix = dial.getScreenCTM();
      if (!matrix) return;
      const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      if (Math.hypot(x, y) > 30) adjust(0, Math.round(Math.atan2(x, -y) * 4 / Math.PI) - values[0]!);
    });
  }
  if (fanning) controls.append(narrower, wider);
  const view = spaceView(viewport,job,values,ray => {
    if (rotating) adjust(0, ray - values[0]!);
    else {
      const span = turn(ray - values[0]!);
      adjust(1, Math.min(span, 8 - span) - values[1]!);
    }
  });
  function adjust(index: number, delta: number) {
    values[index] = index === 0 ? turn(values[0]! + delta) : Math.min(4, Math.max(0, values[1]! + delta));
    paint();
    view.update();
    changed();
  }
  function paint() {
    const a = values[0]!, w = values[1]!;
    dial.innerHTML = compass(plan, a, w);
    const state = [rotating ? compassNames[a] : "", fanning ? `${w * 45}°` : ""].filter(Boolean).join(" ");
    status.textContent = state;
    viewport.setAttribute("aria-label", [
      `喷头朝${compassNames[a]}，水幕宽 ${w * 45} 度`,
      plan.mode === "turn" ? `起点在${compassNames[plan.start]}` : "",
      ...plan.vegetables.map(v => `${compassNames[v]}边有萝卜`),
      ...plan.hay.map(h => `${compassNames[h]}边有干草`),
    ].filter(Boolean).join("，"));
    narrower.disabled = !w;
    wider.disabled = w === 4;
  }
  paint();
}

const crate = `<g stroke-linejoin="round" stroke-linecap="round">
  <path d="M-43-47L0-25L43-47V-3L0 19L-43-3Z" fill="#ac592a" stroke="#864920" stroke-width="2.5"/>
  <path d="M-42-46L0-25V17L-42-4Z" fill="#eb983c"/>
  <path d="M-37-37L-5-21V9L-37-7Z" fill="#d67e2b" stroke="#ffbe59" stroke-width="3"/>
  <path d="M5-21L37-37V-7L5 9Z" fill="#b7652b" stroke="#dc8c3d" stroke-width="3"/>
  <path d="M-35-9L-7-18" stroke="#ffbf5f" stroke-width="5"/>
  <path d="M7-18L35-9" stroke="#eda144" stroke-width="5"/>
  <path d="M-43-47L0-69L43-47L0-25Z" fill="#ffce70" stroke="#ad652b" stroke-width="2.5"/>
  <path d="M-26-51L10-33M-13-58L24-40" stroke="#ebb054" stroke-width="3"/>
  <path d="M-37-46L0-28L37-46" fill="none" stroke="#ffe396" stroke-width="3"/>
</g>`;

function warehouse({ cols, rows }: BarnPlan, heights: number[]) {
  // Render back rows before front rows. The plan beside the drawing keeps
  // covered squares reachable even behind tall stacks.
  const stage = heights.map((h, i) => {
    const x = i % cols, y = Math.floor(i / cols);
    return `<g transform="translate(${(x - y) * 46} ${(x + y + 1) * 23})" data-stack="${i}">
      <path d="M-46 0L0-23L46 0L0 23Z" fill="#f9e7ba" stroke="#c6a069" stroke-width="2.5"/>
      ${Array.from({ length: h }, (_, k) => `<g transform="translate(0 ${-44 * k})">${crate}</g>`).join("")}
    </g>`;
  });
  const width = 46 * (cols + rows), height = width / 2;
  return `<svg class="sb-warehouse sb-tappable" viewBox="${-46 * rows - 10} -140 ${width + 20} ${height + 171}"
    role="img" aria-label="箱堆，蓝边是正面，橙边是右侧">
    <path d="M${-46 * rows} ${23 * rows}l${46 * cols} ${23 * cols}v16l${-46 * cols} ${-23 * cols}Z" fill="#228cc9"/>
    <path d="M${46 * cols} ${23 * cols}l${-46 * rows} ${23 * rows}v16l${46 * rows} ${-23 * rows}Z" fill="#f38727"/>
    ${stage.join("")}
  </svg>`;
}

function silhouette(label: string, outline: number[], color: string) {
  const boxes = outline.map((h, x) => [1, 2, 3].map(y =>
    `<rect x="${x * 24 + 1}" y="${73 - y * 24}" width="22" height="22" rx="4"
      fill="${y <= h ? color : "#ede9d6"}"/>`).join("")).join("");
  return `<div class="sb-target"><span>${label}</span>
    <svg role="img" aria-label="${label}，从左到右高度 ${outline.join("、")}" viewBox="0 0 ${outline.length * 24} 72">${boxes}</svg></div>`;
}

function mountBarn(root: HTMLElement, job: Extract<SpaceJob, {kind:"barn"}>, values: number[], changed: () => void) {
  const plan = job.plan;
  const { cols, rows, front, right } = plan;
  root.innerHTML = `<div class="sb-viewport"><div class="sb-model"></div></div>
    <div class="sb-editor"><span>俯视图</span><div class="sb-pad" style="--sx:${cols};--sy:${rows}"></div>
      <small>也能点箱子叠放</small></div>`;
  if (front || right) root.insertAdjacentHTML("beforeend", `<div class="sb-goals">
    ${front ? silhouette("目标正面", front, "#228cc9") : ""}
    ${right ? silhouette("目标右侧", right, "#ea8227") : ""}</div>`);
  const viewport = root.querySelector<HTMLElement>(".sb-viewport")!;
  viewport.setAttribute("role","group");
  viewport.setAttribute("aria-label","装卸台，蓝边是正面，橙边是右侧。点货位叠箱。");
  const view = spaceView(viewport,job,values,cycle);
  const model = root.querySelector<HTMLElement>(".sb-model")!;
  const pad = root.querySelector<HTMLElement>(".sb-pad")!;
  const cells = values.map((_, i) => makeButton("", () => cycle(i)));
  pad.append(...cells);
  model.addEventListener("click", e => {
    const stack = (e.target as Element).closest<SVGGElement>("[data-stack]");
    if (stack) cycle(Number(stack.dataset.stack));
  });
  function cycle(i: number) {
    values[i] = (values[i]! + 1) % 4;
    paint();
    view.update();
    changed();
  }
  function paint() {
    model.innerHTML = warehouse(plan, values);
    cells.forEach((button, i) => {
      const h = values[i]!;
      button.dataset.height = String(h);
      button.textContent = String(h);
      button.setAttribute("aria-label", `从前往后第 ${rows - Math.floor(i / cols)} 排，第 ${i % cols + 1} 列，${h} 箱`);
    });
  }
  paint();
}

export function renderSpaceBoard(host: HTMLElement, job: Job, draft: Draft, onChange: () => void): void {
  const space = job as SpaceJob;
  const { kind } = space;
  const initial = job.initial!.values!;
  if (draft.values.length !== initial.length || draft.values.some((v, i) =>
    !Number.isInteger(v) || v < 0 || v > (kind === "barn" ? 3 : i ? 4 : 7))) draft.values = [...initial];
  const root = document.createElement("div");
  root.className = `space-board sb-${kind}`;
  host.append(root);
  if (kind === "water") mountWater(root, space, draft.values, onChange);
  else mountBarn(root, space, draft.values, onChange);
}
