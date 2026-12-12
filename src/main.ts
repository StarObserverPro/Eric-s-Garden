import "../styles.css";
import {
  CROPS,
  LEVELS,
  MAX_STAGE,
  actOnPlot,
  advanceLevel,
  basketOrder,
  currentLevel,
  grow,
  harvestedCount,
  harvestedTotal,
  loadState,
  resetState,
  saveState,
  setTool,
  sharingProgress,
  startSharing,
  putInBasket,
  takeFromBasket,
  restartSharing,
  type ActionResult,
  type CropId,
  type Tool,
} from "./game/model";
import { countCare } from "./game/arithmetic";
import { renderArithmeticCompletion, type SharingAction } from "./ui/arithmetic";
import { cropArt } from "./ui/arithmetic-art";
import { hudArtImage, mountToolArt, type HudArtName } from "./ui/general-hud-art";
import { gardenQuestion } from "./ui/arithmetic-learning";
import { mountPractice } from "./ui/practice";
import { renderLearningQuestion } from "./ui/arithmetic-question";
import { dialogs } from "./ui/dialogs";
import { createRuntime } from "./render/runtime";

mountToolArt();
document.body.insertAdjacentHTML("beforeend", dialogs);
for (const item of document.querySelectorAll<HTMLElement>("[data-icon]")) {
  item.append(hudArtImage(item.dataset.icon as HudArtName));
}

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const element = {
  stats: el<HTMLDialogElement>("statsDialog"),
  statsBody: el("statsBody"),
  statsFoot: el("statsFoot"),
  statsSummary: el("statsSummary"),
  questionBox: el("questionBox"),
  questionButton: el("questionBtn"),
  levelDialog: el<HTMLDialogElement>("levelDialog"),
  completeTitle: el("completeTitle"),
  completeText: el("completeText"),
  reward: el("levelReward"),
  levelQuestion: el("levelQuestion"),
  next: el("nextLevelBtn"),
};
let statsScrollBeforeQuestion = 0;
let state = loadState(localStorage);
const practice = mountPractice(() => state);
const runtime = createRuntime(
  () => state,
  act,
  () => saveState(localStorage, state),
);
const settings = el<HTMLDialogElement>("settingsDialog");
const sound = el<HTMLInputElement>("silent");
const simple = el<HTMLInputElement>("simple");
const tools = document.querySelectorAll<HTMLButtonElement>("[data-tool]");
const preferenceKey = "eric-garden-toy-settings";
const options = (() => {
  try {
    return JSON.parse(localStorage.getItem(preferenceKey) || "{}") || {};
  } catch {
    return {};
  }
})();
sound.checked = options.sound !== false;
simple.checked = options.simple === true || new URLSearchParams(location.search).get("canvas") === "1";
function storeOptions() {
  localStorage.setItem(preferenceKey, JSON.stringify({ sound: sound.checked, simple: simple.checked }));
}
let context: AudioContext | undefined;
function ding(pitch: number) {
  if (!sound.checked || !window.AudioContext) return;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    const t = context.currentTime,
      osc = context.createOscillator(),
      gain = context.createGain();
    osc.frequency.setValueAtTime(pitch * 0.71, t);
    osc.frequency.exponentialRampToValueAtTime(pitch, t + 0.05);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.085, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
    osc.connect(gain).connect(context.destination);
    osc.start();
    osc.stop(t + 0.22);
  } catch {
    /* Audio is optional. */
  }
}

let instruction = "",
  toastTimer = 0;
function showToast(text: string, ms = 1500) {
  clearTimeout(toastTimer);
  el("message").textContent = text.replace(/^[^\p{L}\d]+/u, "").replaceAll("喷药", "赶虫");
  toastTimer = window.setTimeout(() => (el("message").textContent = instruction), ms);
}
function update() {
  const order = basketOrder(state);
  const care = countCare(state.plots, MAX_STAGE);
  el("levelBadge").textContent = `第 ${state.level + 1} 关`;
  el("progress").textContent = `${order.collected}/${order.target}`;
  el("fill").style.width = (100 * order.collected) / order.target + "%";
  el("stars").textContent = String(state.stars);
  el("orderList").replaceChildren(
    ...order.lines.map((line) => {
      const span = document.createElement("div");
      span.dataset.full = String(line.remaining === 0);
      span.setAttribute(
        "aria-label",
        `${CROPS[line.crop][0]} 已收 ${line.collected} 棵，目标 ${line.target} 棵`,
      );
      const count = document.createElement("b");
      count.textContent = `${line.collected}/${line.target}`;
      span.append(cropArt(line.crop), count);
      return span;
    }),
  );
  const done = order.complete;
  instruction = !state.planted
    ? "虚线里是要种的菜，点「播种」吧！"
    : done
      ? state.completed
        ? "五关都收好啦！"
        : "这一篮装满啦！"
      : care.remaining
        ? `还要浇 ${care.remaining} 块地`
        : care.pests
          ? `还有 ${care.pests} 块地有虫，点「赶小虫」`
          : care.total
            ? "浇好啦，点「长大」吧！"
            : state.level === 0 && order.collected
              ? `再摘 ${order.remaining} 棵就满啦`
              : "菜熟啦！点闪光的菜收进篮子吧。";
  el("message").textContent = instruction;
  el("growLabel").textContent = !state.planted
    ? "播种"
    : done
      ? "看收成"
      : state.round === MAX_STAGE
        ? "摘一排"
        : care.remaining
          ? "浇一排"
          : care.pests
            ? "赶小虫"
            : "长大";
  const icon = done
    ? "reward-star"
    : state.round === MAX_STAGE
      ? "tool-harvest"
      : care.remaining
        ? "tool-water"
        : care.pests
          ? "tool-protect"
          : "tool-grow";
  const holder = el("growBtn").querySelector<HTMLElement>("[data-icon]")!;
  if (holder.dataset.icon !== icon) {
    holder.dataset.icon = icon;
    holder.replaceChildren(hudArtImage(icon));
  }
  const next = !state.planted ? "sow" : done ? "done" : state.round === MAX_STAGE ? "pick"
    : care.remaining ? "water" : care.pests ? "protect" : "grow";
  el("growBtn").dataset.step = next;
  el("growBtn").classList.toggle("ready", !care.remaining && !care.pests);
  for (const button of tools) {
    const active = state.planted && !done && state.tool === button.dataset.tool;
    button.setAttribute("aria-pressed", String(active));
  }
  document.body.dataset.preview = String(!state.planted);
  practice.refresh();
  runtime.refresh();
  if (element.levelDialog.open) renderArithmeticCompletion(element.levelQuestion, state, shareAction);
}

function act(index: number, last = true) {
  if (!state.planted) {
    const btn = runtime.targets[index]!;
    btn.animate(
      [
        { transform: "translate(-50%,-50%) scale(.75)", background: "#fff7" },
        { transform: "translate(-50%,-50%) scale(1.1)", background: "transparent" },
      ],
      { duration: 300 },
    );
    showToast("虚线是种植目标，点「播种」吧！");
    ding(470 + index * 22);
    return;
  }
  const p = state.plots[index];
  if (!p?.crop || p.harvested) return;
  const before = [p.watered, p.pest, p.harvested].join();
  const result = actOnPlot(state, index);
  if (before !== [p.watered, p.pest, p.harvested].join()) {
    if (last) ding(p.harvested ? 680 + harvestedTotal(state) * 31 : 435 + index * 19);
    const target = runtime.targets[index]!;
    const burst = document.createElement("span");
    burst.className = "burst";
    if (p.harvested) burst.append(cropArt(p.crop));
    else burst.append(hudArtImage(state.tool === "spray" ? "status-protected" : "status-water"));
    target.append(burst);
    setTimeout(() => burst.remove(), 620);
    if (
      state.round < MAX_STAGE &&
      !countCare(state.plots, MAX_STAGE).remaining &&
      countCare(state.plots, MAX_STAGE).pests
    )
      state.tool = "spray";
  }
  if (last || result.finished) commit(result);
}
function shareAction(action: SharingAction): void {
  if (action.kind === "start") commit(startSharing(state));
  else if (action.kind === "restart") commit(restartSharing(state));
  else if (action.kind === "put") {
    const result = putInBasket(state, action.basket);
    commit(result);
    if (sharingProgress(state).equal) practice.credit(`share-${state.level}`);
  }
  else if (action.kind === "take") commit(takeFromBasket(state, action.basket));
}

function commit(result: ActionResult): void {
  saveState(localStorage, state);
  update();
  if (result.toast && el("growBtn").dataset.step !== "grow") showToast(result.toast, result.toastMs);
  if (result.finished) showLevelComplete();
}

function showLevelComplete(): void {
  const last = state.level === LEVELS.length - 1;
  if (element.stats.open) element.stats.close();
  element.levelDialog.querySelector(".celebration-icon")?.replaceChildren(hudArtImage("reward-star"));
  element.completeTitle.textContent = last ? "秘密菜园大丰收！" : "这一篮收好啦！";
  element.completeText.textContent = last
    ? "五关的菜都收齐了！"
    : `第 ${state.level + 1} 关完成，得到 3 颗星。`;
  element.reward.replaceChildren(
    rewardPill("reward-star", "+3"),
    rewardPill("tool-harvest", `${harvestedTotal(state)} 棵`),
  );
  renderArithmeticCompletion(element.levelQuestion, state, shareAction);
  element.next.textContent = last ? "看看我的菜园 →" : "下一关 →";
  if (!element.levelDialog.open) element.levelDialog.showModal();
}

function showStats(): void {
  if (element.levelDialog.open) element.levelDialog.close();
  endQuestion(false);
  const cropIds = (Object.keys(CROPS) as CropId[]).filter(
    (crop) => currentLevel(state).targets[crop] || state.totalHarvest[crop],
  );
  let sum = 0;
  let target = 0;
  let left = 0;
  element.statsBody.replaceChildren(
    ...cropIds.map((crop) => {
      const harvested = harvestedCount(state, crop);
      const cropTarget = currentLevel(state).targets[crop] ?? 0;
      const remaining = Math.max(0, cropTarget - harvested);
      sum += harvested;
      target += cropTarget;
      left += remaining;
      const row = document.createElement("tr");
      const cropCell = tableCell(CROPS[crop][0]);
      cropCell.prepend(cropArt(crop));
      row.append(
        cropCell,
        tableCell(String(harvested)),
        tableCell(cropTarget ? String(cropTarget) : "—"),
        tableCell(cropTarget ? String(remaining) : "—"),
      );
      return row;
    }),
  );
  const totalRow = document.createElement("tr");
  totalRow.append(
    tableCell("合计"),
    tableCell(String(sum)),
    tableCell(String(target)),
    tableCell(String(left)),
  );
  element.statsFoot.replaceChildren(totalRow);
  const lifetime = Object.values(state.totalHarvest).reduce<number>(
    (acc, count) => acc + (Number(count) || 0),
    0,
  );
  element.statsSummary.replaceChildren(
    summaryCell(sum, "本关已摘"),
    summaryCell(lifetime, "总共摘过"),
    summaryCell(state.stars, "星星"),
  );
  element.questionBox.hidden = true;
  if (!element.stats.open) element.stats.showModal();
  element.stats.querySelector(".dialog-shell")?.scrollTo(0, 0);
}

function endQuestion(restoreFocus = true): void {
  element.questionBox.hidden = true;
  element.questionBox.replaceChildren();
  delete element.stats.dataset.learning;
  if (restoreFocus) {
    element.stats.querySelector(".dialog-shell")?.scrollTo(0, statsScrollBeforeQuestion);
    element.questionButton.focus({ preventScroll: true });
  }
}

function startQuestion(): void {
  statsScrollBeforeQuestion = element.stats.querySelector(".dialog-shell")?.scrollTop ?? 0;
  element.stats.dataset.learning = "true";
  element.questionBox.hidden = false;
  const question = gardenQuestion(state);
  renderLearningQuestion(element.questionBox, question, () => endQuestion(),
    () => practice.credit(`table-${state.level}-${question.source}`));
  // The needed column is copied into the question surface before unrelated
  // statistics are collapsed. Start at the title, not the old table scroll.
  element.stats.querySelector(".dialog-shell")?.scrollTo(0, 0);
}

function rewardPill(art: HudArtName, text: string): HTMLElement {
  const pill = document.createElement("span");
  pill.className = "reward-pill";
  pill.append(hudArtImage(art), document.createTextNode(" " + text));
  return pill;
}

function summaryCell(value: number, label: string): HTMLElement {
  const cell = document.createElement("div");
  cell.className = "summary-cell";
  const amount = document.createElement("b");
  amount.textContent = String(value);
  const name = document.createElement("span");
  name.textContent = label;
  cell.append(amount, name);
  return cell;
}

function tableCell(text: string): HTMLTableCellElement {
  const cell = document.createElement("td");
  cell.textContent = text;
  return cell;
}

for (const btn of tools)
  btn.onclick = () => {
    if (!state.planted) return showToast("先播种，小苗就会冒出来！");
    if (basketOrder(state).complete) return showLevelComplete();
    ding(450);
    commit(setTool(state, btn.dataset.tool as Tool));
  };
el("growBtn").onclick = () => {
  if (basketOrder(state).complete) return showLevelComplete();
  const care = countCare(state.plots, MAX_STAGE);
  const tool = state.round === MAX_STAGE ? "harvest" : care.remaining ? "water" : care.pests ? "spray" : null;
  if (tool) {
    const eligible = state.plots.filter(
      (p) =>
        p.crop &&
        !p.harvested &&
        (tool === "water"
          ? !p.watered && p.stage < MAX_STAGE
          : tool === "spray"
            ? p.pest
            : p.stage === MAX_STAGE),
    );
    if (!eligible.length) return;
    const row = Math.floor(eligible[0]!.index / 4);
    const group = eligible.filter((p) => Math.floor(p.index / 4) === row);
    state.tool = tool;
    group.forEach((p, i) => act(p.index, i === group.length - 1));
    return;
  }
  const previous = state.round;
  const result = grow(state);
  if (state.round !== previous) {
    ding(540 + state.round * 95);
    if (state.round < MAX_STAGE) state.tool = "water";
  }
  commit(result);
};
el("viewBtn").onclick = () => {
  state.camera = { angle: -0.08, zoom: 1 };
  saveState(localStorage, state);
  runtime.refresh();
};
el("statsBtn").onclick = showStats;
element.questionButton.onclick = startQuestion;
element.stats.onclose = () => endQuestion(false);
element.next.onclick = () => {
  const result = advanceLevel(state);
  element.levelDialog.close();
  commit(result);
};
el("settingsBtn").onclick = () => {
  el("weather").textContent =
    `第 ${state.level + 1} 关 · ${currentLevel(state).weather} · 生长 ${state.round}/4`;
  el("journal").replaceChildren(
    ...state.log.map((row) => {
      const li = document.createElement("li");
      li.textContent = row.title + " · " + row.text;
      return li;
    }),
  );
  settings.showModal();
};
simple.onchange = () => {
  storeOptions();
  void runtime.start(simple.checked);
};
sound.onchange = () => {
  storeOptions();
  ding(660);
};
el("resetBtn").onclick = () => {
  if (!window.confirm("从第 1 关重新开始吗？菜园进度和口算记录都会清空。")) return;
  settings.close();
  state = resetState(localStorage);
  practice.reset();
  update();
  showToast("已回到第一关。");
};
el("speakBtn").onclick = () => {
  if (!("speechSynthesis" in window)) return showToast("这个浏览器暂时不能朗读。");
  speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance(
    `第${state.level + 1}关。${instruction}。${!state.planted ? "点播种开始，或者点菜园口算，试试加减乘除。" : ""}`,
  );
  line.lang = "zh-CN";
  line.rate = 0.87;
  line.onerror = (e) => {
    if (!["canceled", "interrupted"].includes(e.error)) showToast("没有找到中文语音。");
  };
  speechSynthesis.speak(line);
};
update();
void runtime.start(simple.checked);
