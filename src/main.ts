import "../styles.css";
import {
  CROPS,
  SAVE_KEY,
  LEVELS,
  LEVEL_GOAL,
  awardAnswer,
  canAdvance,
  MAX_STAGE,
  actOnPlot,
  advanceLevel,
  basketOrder,
  currentLevel,
  districtName,
  nextOrder,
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
import { openMap } from "./ui/route-map";
import { sprinkle } from "./ui/watering";
import { loadBook, creditAnswer, saveBook } from "./game/practice-book";
import { countCare } from "./game/arithmetic";
import { renderArithmeticCompletion, type SharingAction } from "./ui/arithmetic";
import { cropArt } from "./ui/arithmetic-art";
import { hudArtImage, mountToolArt, type HudArtName } from "./ui/general-hud-art";
import { gardenQuestion } from "./ui/arithmetic-learning";
import { mountPractice } from "./ui/practice";
import { renderLearningQuestion } from "./ui/arithmetic-question";
import { dialogs } from "./ui/dialogs";
import { loadAtlas, saveAtlas, MAP_KEY, isZone, type Place } from "./game/farm-map";
import { mountAtlas } from "./ui/atlas";
import { mountWorkshop } from "./ui/workshop";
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
const notebook = loadBook(localStorage);
let state = loadState(localStorage, notebook.flowers);
const mapData = loadAtlas(localStorage);
const practice = mountPractice(() => state, notebook, onCorrect, goToNextLevel, advanceGrowth, () => {
  mapData.market++;
  saveAtlas(localStorage, mapData);
  creditOutsideGarden();
});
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
function updateScore() {
  const left = Math.max(LEVEL_GOAL - state.levelCorrect, state.harvestAnswered ? 0 : 1);
  const last = state.level === LEVELS.length - 1;
  const next = el<HTMLButtonElement>("gardenNext");
  next.textContent = last ? "完成闯关" : nextOrder(state) === state.level + 1 ? "下一关" : `去第 ${nextOrder(state) + 1} 关`;
  next.hidden = !canAdvance(state);
  el("farmTally").textContent = state.levelCorrect + "/" + LEVEL_GOAL;
  el("stars").textContent = String(state.stars);
  el("stars").parentElement!.setAttribute("aria-label", `答题共获得 ${state.stars} 颗星`);
  element.next.hidden = !canAdvance(state);
  element.next.textContent = next.textContent;
  element.completeText.textContent = state.completed ? `${LEVELS.length} 关都通过啦！` : left
    ? `再答对 ${left} 题就能${last ? "通关" : "过关"}！`
    : `第 ${state.level + 1} 关的星星集齐啦！`;
  el("harvestPractice").textContent = canAdvance(state) || state.completed ? "继续答题" : "做口算题";
  element.reward.replaceChildren(
    rewardPill("reward-star", `答对 ${state.levelCorrect} / ${LEVEL_GOAL}`),
    rewardPill("tool-harvest", `${harvestedTotal(state)} 棵`),
  );
  const total = element.statsSummary.querySelector("div:last-child b");
  if (total) total.textContent = String(state.stars);
}

// Credit only accepted, newly solved problems. Farming never enters this path.
function onCorrect() {
  awardAnswer(state);
  saveState(localStorage, state);
  updateScore();
  ding(canAdvance(state) ? 980 : 790);
}

function goToNextLevel() {
  if (!canAdvance(state)) return;
  const result = advanceLevel(state);
  if (element.levelDialog.open) element.levelDialog.close();
  if (element.stats.open) element.stats.close();
  clearTimeout(toastTimer);
  commit(result);
  if (!state.completed) showToast(`第 ${state.level + 1} 关 · ${currentLevel(state).title}`, 2200);
  ding(state.completed ? 1080 : 880);
}

function update() {
  const order = basketOrder(state);
  const care = countCare(state.plots, MAX_STAGE);
  el("levelBadge").textContent = `第 ${state.level + 1} 关`;
  const area = document.createElement("small");
  area.textContent = districtName(state.level);
  el("levelBadge").append(area);
  el("levelBadge").title = `${currentLevel(state).title} · 共 ${LEVELS.length} 关 · 查看菜园地图`;
  el("levelBadge").setAttribute("aria-label", `第 ${state.level + 1} 关 ${area.textContent}，查看菜园地图`);
  el("progress").textContent = `${order.collected}/${order.target}`;
  el("fill").style.width = (100 * order.collected) / order.target + "%";
  updateScore();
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
  const left = Math.max(LEVEL_GOAL - state.levelCorrect, state.harvestAnswered ? 0 : 1);
  instruction = state.completed ? `${LEVELS.length} 关都通过啦！还可以继续练习。`
    : canAdvance(state) ? "这一关的星星集齐啦！"
    : done ? `分菜或做口算，再答对 ${left} 题！`
    : !state.planted ? state.levelCorrect >= LEVEL_GOAL ? "去播种，收齐后再答一题！"
      : "点播种，先备好种子！"
    : care.remaining ? `还要浇 ${care.remaining} 块地`
    : care.pests ? `还有 ${care.pests} 块地有虫，点「赶虫」`
    : care.total ? state.level ? "点「长大」，算一算！" : "浇好啦，点「长大」吧！"
    : state.level === 0 && order.collected ? `再摘 ${order.remaining} 棵就满啦`
    : "菜熟啦！点闪光的菜收进篮子吧。";
  el("message").textContent = instruction;
  el("growLabel").textContent = !state.planted
    ? "播种"
    : done
      ? "分菜"
      : state.round === MAX_STAGE
        ? "摘一排"
        : care.remaining
          ? "浇一排"
          : care.pests
            ? "赶小虫"
            : "长大";
  const icon = done
    ? "tool-harvest"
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
  el("growBtn").classList.toggle("ready", next === "grow");
  for (const button of tools) {
    const active = state.planted && !done && state.tool === button.dataset.tool;
    button.setAttribute("aria-pressed", String(active));
  }
  document.body.dataset.preview = String(!state.planted);
  practice.refresh();
  runtime.refresh();
  if (element.levelDialog.open) renderArithmeticCompletion(element.levelQuestion, state, shareAction);
}

function act(index: number, last = true, pickedBefore = harvestedTotal(state)) {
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
    if (state.tool === "water") sprinkle(target);
    else {
      const burst = document.createElement("span");
      burst.className = "burst";
      burst.append(p.harvested ? cropArt(p.crop) : hudArtImage("status-protected"));
      target.append(burst);
      setTimeout(() => burst.remove(), 620);
    }
    if (
      state.round < MAX_STAGE &&
      !countCare(state.plots, MAX_STAGE).remaining &&
      countCare(state.plots, MAX_STAGE).pests
    )
      state.tool = "spray";
  }
  if (last || result.finished) {
    // Count the entire row first. Don't reveal the remainder underneath the problem.
    const ask = p.harvested && pickedBefore < 4 && harvestedTotal(state) >= 4 && !result.finished;
    commit(ask ? {} : result);
    if (ask) practice.offerStory("pick");
  }
}
function shareAction(action: SharingAction): void {
  if (action.kind === "start") commit(startSharing(state));
  else if (action.kind === "restart") commit(restartSharing(state));
  else if (action.kind === "put" || action.kind === "take") {
    const before = sharingProgress(state).solved;
    const result = action.kind === "put" ? putInBasket(state, action.basket) : takeFromBasket(state, action.basket);
    commit(result);
    if (!before && sharingProgress(state).solved) practice.credit(`share-${state.level}`);
  }
}

function commit(result: ActionResult): void {
  saveState(localStorage, state);
  update();
  if (result.toast && el("growBtn").dataset.step !== "grow") showToast(result.toast, result.toastMs);
  if (result.finished) showBasket();
}

function showBasket(): void {
  if (element.stats.open) element.stats.close();
  element.levelDialog.querySelector(".celebration-icon")?.replaceChildren(hudArtImage("tool-harvest"));
  element.completeTitle.textContent = "分一分";
  if (!state.sharing) {
    startSharing(state);
    saveState(localStorage, state);
  }
  updateScore();
  renderArithmeticCompletion(element.levelQuestion, state, shareAction);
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
    summaryCell(state.stars, "答题得星"),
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
    if (basketOrder(state).complete) return showBasket();
    ding(450);
    commit(setTool(state, btn.dataset.tool as Tool));
  };
el("growBtn").onclick = () => {
  if (basketOrder(state).complete) return showBasket();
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
    const pickedBefore = harvestedTotal(state);
    group.forEach((p, i) => act(p.index, i === group.length - 1, pickedBefore));
    return;
  }
  if (!practice.offerStory(state.planted ? "grow" : "sow")) advanceGrowth();
};
function advanceGrowth() {
  const previous = state.round;
  const result = grow(state);
  if (state.round !== previous) {
    ding(540 + state.round * 95);
    if (state.round < MAX_STAGE) state.tool = "water";
  }
  commit(result);
}
el("viewBtn").onclick = () => {
  state.camera = { angle: -0.08, zoom: 1 };
  saveState(localStorage, state);
  runtime.refresh();
};
el("statsBtn").onclick = showStats;
element.questionButton.onclick = startQuestion;
element.stats.onclose = () => { endQuestion(false); update(); };
element.levelDialog.addEventListener("close", update);
el("practiceDialog").addEventListener("close", update);
element.next.onclick = goToNextLevel;
el("gardenNext").onclick = goToNextLevel;
el("levelBadge").onclick = el("showRoute").onclick = () => openMap(state);
el("settingsBtn").onclick = () => {
  el("weather").textContent =
    `第 ${state.level + 1} / ${LEVELS.length} 关 · ${districtName(state.level)} · ${currentLevel(state).title} · ${currentLevel(state).weather}`;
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
  if (!window.confirm("清空种菜、集市、全部几何任务和星星记录吗？")) return;
  settings.close();
  state = resetState(localStorage);
  practice.reset();
  localStorage.removeItem(MAP_KEY);
  Object.assign(mapData, loadAtlas(localStorage));
  update();
  showToast("已回到第一关。");
};
el("speakBtn").onclick = () => {
  if (!("speechSynthesis" in window)) return showToast("这个浏览器暂时不能朗读。");
  speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance(
    `第${state.level + 1}关。${instruction}。${!state.planted ? "点播种，先数数要准备多少种子。" : ""}`,
  );
  line.lang = "zh-CN";
  line.rate = 0.87;
  line.onerror = (e) => {
    if (!["canceled", "interrupted"].includes(e.error)) showToast("没有找到中文语音。");
  };
  speechSynthesis.speak(line);
};
// Each task owns a draft. Only the shared star total and reward counter
// cross activity boundaries, never the current crop order's pass conditions.
function creditOutsideGarden() {
  state.stars++;
  saveState(localStorage, state);
  updateScore();
  ding(830);
}
const atlas = mountAtlas(enter);
const workshop = mountWorkshop(mapData, () => saveAtlas(localStorage,mapData), () => {
  const milestone = creditAnswer(notebook);
  saveBook(localStorage,notebook);
  creditOutsideGarden();
  if (milestone) {
    el("flowerTitle").textContent = `你已经答对 ${notebook.flowers} 道题啦！`;
    el<HTMLDialogElement>("flowerDialog").showModal();
  }
}, overview);
const activeKey="eric-active-place";
let started=false;
function setPlace(id: Place | "atlas") {
  window.speechSynthesis?.cancel();
  document.body.dataset.activity=id;
  runtime.setActive(id==="garden");
  try { sessionStorage.setItem(activeKey,id==="market" ? "atlas" : id); } catch { /* No tab restoration. */ }
}
function overview(visit?:Place) {
  setPlace("atlas");
  atlas.show(state,mapData,visit);
  if (Object.values(mapData.seen).some(Boolean)) saveAtlas(localStorage,mapData);
}
function enter(place:Place, reloaded=false) {
  atlas.hide();
  setPlace(place);
  if (place==="garden") {
    if (!localStorage.getItem(SAVE_KEY)) saveState(localStorage,state);
    if (!started) {
      started=true;
      void runtime.start(simple.checked);
    }
    update();
  } else if (place==="market") {
    practice.market(overview);
  } else workshop.open(place,reloaded);
}
el("toAtlas").onclick=()=>overview();
let last="";
try { last=sessionStorage.getItem(activeKey) ?? ""; } catch { /* start in the overview */ }
update();
if (last==="garden" && localStorage.getItem(SAVE_KEY)) enter(last);
else if (isZone(last) && localStorage.getItem(MAP_KEY)) {
  const navigation=performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming|undefined;
  enter(last,navigation?.type==="reload");
}
else overview();
