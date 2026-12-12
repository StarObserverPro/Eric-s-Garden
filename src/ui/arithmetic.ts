import { fillPrompt } from "./prompt";
import { CROPS, basketOrder, sharingProgress, type GameState } from "../game/model";
import { cropArt, feedbackArt, equation } from "./arithmetic-art";
import { hudArtImage } from "./general-hud-art";
import { harvestEquation } from "./arithmetic-learning";
import "./arithmetic.css";
import "./arithmetic-learning.css";

export type SharingAction =
  | { kind: "start" | "restart" }
  | { kind: "put" | "take"; basket: number };

export function renderArithmeticCompletion(
  container: HTMLElement,
  state: GameState,
  act: (action: SharingAction) => void,
): void {
  const order = basketOrder(state);
  if (!order.complete) { container.replaceChildren(); return; }
  guardCompletionGesture(container);
  const previousFocus = document.activeElement instanceof HTMLButtonElement && container.contains(document.activeElement)
    ? document.activeElement.dataset.focusKey : undefined;
  const view = sharingProgress(state);
  const { task, solved } = view;
  const sameLevel = container.dataset.level === String(state.level);
  const wasSolved = sameLevel && !!container.querySelector('.sharing-result[data-solved="true"]');
  const content = document.createDocumentFragment();
  if (!view.active) {
    const start = actionButton("开始分菜", "start", () => act({ kind: "start" }));
    start.prepend(feedbackArt("basket"));
    start.classList.add("sharing-start");
    content.append(start);
  } else {
    const section = node("section", "sharing-game");
    section.dataset.kind = task.kind;
    section.setAttribute("aria-label", "看题目，把收获分到小篮里");
    const title = node("h3", "sharing-title");
    fillPrompt(title, task.prompt);
    const result = node("div", "sharing-result");
    result.setAttribute("role", "status");
    result.dataset.equal = String(view.equal);
    result.dataset.solved = String(solved);
    const controls = node("div", "sharing-controls");
    const listen = actionButton("听题", "listen", () => speakTask(container, task.prompt, result));
    listen.prepend(hudArtImage("utility-speak"));
    const help = actionButton("提示", "hint", () => {
      help.setAttribute("aria-pressed", String(help.getAttribute("aria-pressed") !== "true"));
      showInstruction();
    });
    const hasHint = sameLevel && !!container.querySelector('[data-focus-key="hint"][aria-pressed="true"]');
    help.setAttribute("aria-pressed", String(hasHint));
    help.prepend(hudArtImage("learning-hint"));
    controls.append(listen);
    if (!solved) controls.append(help);
    controls.append(actionButton("重新分", "restart", () => act({ kind: "restart" })));
    section.append(title, controls);

    const pool = node("div", "sharing-pool");
    pool.append(node("b", "sharing-pool-count", `大筐剩 ${view.unassigned.length} 棵`));
    const tokens = node("div", "sharing-pool-tokens");
    tokens.setAttribute("aria-label", "留在大筐的收获");
    for (const token of view.unassigned) tokens.append(cropToken(view.tokens[token]!, token));
    if (!view.unassigned.length) tokens.append(node("span", "sharing-pool-empty", "都在小篮里啦"));
    pool.append(tokens);
    section.append(pool);

    const baskets = node("div", "sharing-baskets");
    baskets.dataset.baskets = String(view.baskets.length);
    baskets.style.setProperty("--basket-count", String(view.baskets.length));
    view.baskets.forEach((assigned, index) => {
      const name = `${String.fromCharCode(65 + index)} 篮`;
      const basket = node("section", "sharing-basket");
      basket.dataset.basket = String(index);
      basket.dataset.solved = String(solved);
      basket.setAttribute("aria-label", `${name}，${assigned.length} 棵`);
      const caption = node("h4", "sharing-basket-title", name);
      caption.prepend(feedbackArt("basket"));
      caption.append(node("b", "sharing-basket-count", String(assigned.length)));
      const contents = node("div", "sharing-basket-tokens");
      for (const token of assigned) contents.append(cropToken(view.tokens[token]!, token));
      if (!assigned.length) contents.append(node("span", "sharing-empty", "空篮子"));
      const put = actionButton("放 1 棵", `put-${index}`, () => act({ kind: "put", basket: index }));
      put.dataset.shareAction = "put";
      put.setAttribute("aria-label", `给${name}放 1 棵`);
      put.disabled = view.unassigned.length === 0;
      const take = actionButton("拿回 1 棵", `take-${index}`, () => act({ kind: "take", basket: index }));
      take.dataset.shareAction = "take";
      take.setAttribute("aria-label", `从${name}拿回 1 棵`);
      take.classList.add("sharing-take");
      take.disabled = assigned.length === 0;
      basket.append(caption, contents, put, take);
      baskets.append(basket);
    });
    section.append(baskets);

    function showInstruction() {
      if (help.getAttribute("aria-pressed") === "true") result.textContent = task.hint;
      else if (view.unassigned.length < task.remaining) result.textContent = "大筐里还要留几棵？试试从小篮拿回来。";
      else if (!view.unassigned.length) result.textContent = "可以先拿回大筐，再放到另一篮。";
      else if (view.unassigned.length === task.remaining) result.textContent = "数一数，每个篮子都符合题意吗？";
      else result.textContent = "按题目分菜。多放了可以拿回来。";
    }
    if (solved) {
      result.tabIndex = -1;
      const success = node("b", "sharing-success", "分对啦！");
      success.prepend(feedbackArt("correct"));
      const equations = node("div", "sharing-equation");
      for (const parts of task.equations) equations.append(equation(parts));
      result.append(success, node("p", "math-caption", task.explanation), equations);
    } else showInstruction();
    section.append(result);
    content.append(section);
  }

  const receipt = node("details", "order-details");
  receipt.open = sameLevel && !!container.querySelector(".order-details[open]");
  const lines = node("div", "order-receipt");
  for (const line of order.lines) {
    const item = node("span", "order-receipt-item");
    item.append(cropArt(line.crop), node("span", "receipt-name", CROPS[line.crop][0]), node("b", "", String(line.collected)));
    lines.append(item);
  }
  receipt.append(node("summary", "", "看看这篮收获"), lines, equation(harvestEquation(state), "order-recap"));
  content.append(receipt);
  container.dataset.level = String(state.level);
  container.replaceChildren(content);
  if (!sameLevel) container.scrollTop = 0;
  if (solved && !wasSolved) {
    const explanation = container.querySelector<HTMLElement>(".sharing-result");
    explanation?.focus({ preventScroll: true });
    explanation?.scrollIntoView({ block: "nearest" });
  } else if (previousFocus) {
    const buttons = [...container.querySelectorAll<HTMLButtonElement>("[data-focus-key]")];
    const same = buttons.find(item => item.dataset.focusKey === previousFocus && !item.disabled);
    const fallbackKey = previousFocus.startsWith("put-") ? previousFocus.replace("put-", "take-") : "put-0";
    const fallback = buttons.find(item => item.dataset.focusKey === fallbackKey && !item.disabled);
    (same ?? fallback)?.focus({ preventScroll: true });
  }
}

function speakTask(container: HTMLElement, text: string, feedback: HTMLElement) {
  const unavailable = () => {
    if (feedback.dataset.solved !== "true") feedback.textContent = "暂时读不了题，可以点提示。";
  };
  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return unavailable();
  const dialog = container.closest("dialog");
  const stop = () => window.speechSynthesis.cancel();
  const done = () => dialog?.removeEventListener("close", stop);
  try {
    const voice = new SpeechSynthesisUtterance(text);
    voice.lang = "en-US";
    voice.rate = .84;
    voice.onend = done;
    voice.onerror = event => {
      done();
      if (event.error !== "canceled" && event.error !== "interrupted") unavailable();
    };
    stop();
    dialog?.addEventListener("close", stop, { once: true });
    window.speechSynthesis.speak(voice);
  } catch { done(); unavailable(); }
}

function cropToken(crop: keyof typeof CROPS, token: number): HTMLElement {
  const item = node("span", "sharing-token");
  item.append(cropArt(crop));
  item.dataset.token = String(token);
  item.setAttribute("aria-label", CROPS[crop][0]);
  return item;
}

function actionButton(text: string, key: string, click: () => void): HTMLButtonElement {
  const button = node("button", "sharing-action", text);
  button.type = "button";
  button.dataset.focusKey = key;
  button.addEventListener("click", click);
  return button;
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// Scene actions finish on pointerup. A newly opened dialog must not consume
// the trailing click from that same gesture (especially on touch screens).
const completionPresses = new WeakMap<HTMLDialogElement, { beganInside: boolean }>();
function guardCompletionGesture(container: HTMLElement): void {
  const dialog = container.closest("dialog");
  if (!dialog) return;
  let press = completionPresses.get(dialog);
  if (!press) {
    const boundary = { beganInside: false };
    completionPresses.set(dialog, boundary);
    press = boundary;
    dialog.addEventListener("pointerdown", () => { boundary.beganInside = true; }, { capture: true });
    dialog.addEventListener("click", (event) => {
      // detail=0 includes keyboard and assistive activation, not pointer clicks.
      if (event.detail > 0 && !boundary.beganInside) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, { capture: true });
  }
  if (!dialog.open) press.beganInside = false;
}
