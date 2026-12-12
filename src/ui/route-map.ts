import { clearedOrder, currentLevel, LEVELS, returningToNewStops, type GameState } from "../game/model";
import { ROUTES, SCENES, sceneAt, type SceneId } from "../game/journey";
import { scenePostcard } from "../render/flat";
import { el } from "./practice-visual";
import "./route-map.css";

// A postcard is a tiny still from the existing scenery. No extra WebGL
// context or animation loop, and no drawing until the map is opened.
const postcards = new Map<SceneId, HTMLCanvasElement>();

export function openMap(state: GameState) {
  const dialog = document.querySelector<HTMLDialogElement>("#routeDialog")!;
  const body = dialog.querySelector<HTMLElement>("#routeBody")!;
  const passed = LEVELS.filter((_, i) => clearedOrder(state, i)).length;
  dialog.querySelector("#routeProgress")!.textContent = `已过 ${passed} / ${LEVELS.length} 关`;
  const current = sceneAt(state.level);
  let row: HTMLElement | undefined;
  body.replaceChildren();
  for (const route of ROUTES) {
    const group = el("section", "route-group");
    const region = SCENES[route.region];
    group.append(el("h3", "", `${region} · ${route.label}`));
    for (const id of route.stops) {
      const card = el("div", "route-stop");
      const image = postcards.get(id) ?? scenePostcard(id);
      postcards.set(id, image);
      image.setAttribute("aria-hidden", "true");
      const labels = el("div", "route-levels");
      LEVELS.forEach((_, i) => {
        if (sceneAt(i) !== id) return;
        const here = !state.completed && i === state.level;
        const done = clearedOrder(state, i);
        const mark = el("span", done ? "passed" : "", String(i + 1));
        if (here) mark.setAttribute("aria-current", "step");
        mark.setAttribute("aria-label", `第 ${i + 1} 关${here ? "，正在玩" : done ? "，已过关" : ""}`);
        labels.append(mark);
      });
      if (!state.completed && current === id) {
        card.classList.add("here");
        row = group;
      }
      card.append(image, el("b", "", SCENES[id]), labels);
      group.append(card);
    }
    body.append(group);
  }
  const caption = dialog.querySelector<HTMLElement>("#routeNote")!;
  caption.textContent = state.completed ? `${LEVELS.length} 关全都通过啦！`
    : returningToNewStops(state) ? "先完成这一关，再去第 6 关玩新题。绿色的关卡已经通过啦。"
    : `第 ${state.level + 1} 关 · ${currentLevel(state).title}${state.priorOrders ? "　已过关的会自动跳过" : ""}`;
  dialog.showModal();
  body.scrollTop = 0;
  row?.scrollIntoView({ block: "nearest" });
}
