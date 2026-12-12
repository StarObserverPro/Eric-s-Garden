import { answer, type Problem } from "../game/practice";
import type { CropId } from "../game/model";
import { cropArt, feedbackArt } from "./arithmetic-art";
import { hudArtImage } from "./general-hud-art";

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function button(label: string, className: string, action: () => void): HTMLButtonElement {
  const node = el("button", className, label);
  node.type = "button";
  node.addEventListener("click", action);
  return node;
}

function counter(crop?: CropId, item?: Problem["item"]) {
  if (item === "pest") return hudArtImage("status-pest", "arithmetic-art");
  if (item === "water") return feedbackArt("water");
  if (item === "leaf") {
    const ns = "http://www.w3.org/2000/svg";
    const leaf = document.createElementNS(ns, "svg");
    leaf.setAttribute("class", "arithmetic-art");
    leaf.setAttribute("viewBox", "0 0 32 32");
    const blade = document.createElementNS(ns, "path");
    blade.setAttribute("d", "M5 25 Q1 7 28 3 Q30 30 5 25Z");
    blade.setAttribute("fill", "#83d04a");
    blade.setAttribute("stroke", "#327942");
    blade.setAttribute("stroke-width", "2");
    const veins = document.createElementNS(ns, "path");
    veins.setAttribute("d", "M3 28L22 10M11 21L11 15M15 17L21 17");
    veins.setAttribute("fill", "none");
    veins.setAttribute("stroke", "#327942");
    veins.setAttribute("stroke-linecap", "round");
    veins.setAttribute("stroke-width", "2");
    leaf.append(blade, veins);
    return leaf;
  }
  return crop ? cropArt(crop) : feedbackArt("seed");
}

// A packed ten has an explicit numeral. Never use a single unlabelled crop
// to stand for a whole bunch, even on the narrowest phone.
function tray(count: number, crop: CropId | undefined, pack: boolean, item?: Problem["item"]): HTMLElement {
  const items = el("span", "count-tray");
  let singles = count;
  if (pack && singles >= 10) {
    const tens = Math.floor(singles / 10);
    items.classList.add("has-tens");
    items.append(el("b", "ten-pack", tens === 1 ? "10" : `${tens} 个十`));
    singles %= 10;
  }
  for (let i = 0; i < singles; i++) {
    items.append(counter(crop, item));
  }
  if (!count) items.append(el("b", "empty-tray", "0"));
  return items;
}

function groups(p: Problem, filled: number): HTMLElement {
  const isDivision = p.op === "÷";
  const count = isDivision ? p.b : p.a;
  const row = el("div", "count-groups");
  row.style.setProperty("--group-count", String(count));
  row.dataset.dense = String(count > 5 || filled > 5);
  row.dataset.packed = String(count * filled > 20);
  for (let i = 0; i < count; i++) {
    const group = el("div", p.scene === "rows" ? "count-bed" : "count-basket");
    if (count * filled > 20) {
      group.append(counter(p.crop, p.item), el("b", "", String(filled)));
    } else if (filled) {
      for (let k = 0; k < filled; k++) group.append(counter(p.crop, p.item));
    } else group.append(el("b", "", "·"));
    row.append(group);
  }
  return row;
}

/** Kept on the same page as the operands and controls. Division is a dry run,
 * independent of the order's actual placements. */
export function picture(p: Problem, hint: boolean, solved: boolean, turns: number): HTMLElement {
  const { a, op, b, crop, second } = p;
  const figure = el("div", "practice-picture");
  figure.setAttribute("aria-hidden", "true"); // the prompt names both quantities
  if (p.first) {
    const step = p.first;
    const bracket = op === "×" || op === "÷";
    const label = bracket ? "先算括号里的数" : step.op === "×" ? "先算乘法" : "先算除法";
    const strip = el("div", "count-steps");
    strip.append(feedbackArt(bracket ? "basket" : "seed"), el("b", "", hint || solved
      ? `${step.a} ${step.op} ${step.b} = ${answer(step)}` : label));
    if (hint || solved) strip.append(el("span", "", `→  ${a} ${op} ${b}`));
    figure.append(strip);
  } else if (op === "÷" || op === "×") {
    const filled = op === "×" ? b : solved ? answer(p) : turns;
    if (op === "÷" && !solved && !turns) {
      const supply = el("div", "count-supply");
      supply.append(p.item ? counter(undefined, p.item) : feedbackArt("basket"),
        el("b", "", `待分 ${a} ${p.item === "pest" ? "只" : "棵"}`));
      figure.append(supply);
    }
    figure.append(groups(p, filled));
  } else if (p.scene === "water") {
    const beds = el("div", "count-water");
    for (let i = 0; i < a; i++) {
      const plot = el("span", i < b ? "wet" : "dry");
      if (i < b) plot.append(feedbackArt("water"));
      beds.append(plot);
    }
    figure.append(beds);
  } else if (p.scene === "compare") {
    const stack = el("div", "count-compare");
    stack.append(tray(a, crop, false), tray(b, second, false));
    if (hint || solved) stack.style.setProperty("--matched", String(b));
    figure.append(stack);
  } else if (op === "−" && a <= 20) {
    const line = tray(a, p.scene === "other" ? undefined : crop, false);
    line.classList.add("count-subtract");
    [...line.children].slice(a - b).forEach(item => {
      if (p.scene === "other" && crop) {
        const removed = cropArt(crop);
        item.replaceWith(removed);
        item = removed;
      }
      item.classList.add("taken");
    });
    figure.append(line);
  } else {
    const pack = a >= 10 || b >= 10;
    figure.append(tray(a, crop, pack, p.item), el("span", "count-sign", op),
      tray(b, p.scene === "other" ? undefined : second ?? crop, pack, p.item));
  }
  return figure;
}

export function hintText(p: Problem): string {
  const { a, op, b } = p;
  if (p.hint) return p.hint;
  if (p.first) return `现在只要算 ${a} ${op} ${b} 了。`;
  if (p.scene === "water") return "水滴表示浇过了。数数还没有水滴的格子。";
  if (p.scene === "compare") return "上下各一棵，配成一对。看看多出几棵。";
  if (op === "÷") return "每轮给每个篮子放一棵。分完用了几轮？";
  if (op === "×") {
    if (a <= 4) return `把 ${a} 个 ${b} 加起来。试试 ${Array(a).fill(b).join(" + ")}。`;
    return `先算 ${a > 5 ? 5 : 4} × ${b}，再加上 ${a > 5 ? a - 5 : 1} 个 ${b}。`;
  }
  const nextTen = 10 - a % 10;
  if (op === "+" && a % 10 && b > nextTen) return `先给 ${a} 加 ${nextTen}，凑到 ${a + nextTen}，再加 ${b - nextTen}。`;
  if (op === "−" && a % 10 && b > a % 10 && a >= 10) return `先减 ${a % 10} 到 ${a - a % 10}，再减 ${b - a % 10}。`;
  if (b % 10 === 0) return `从 ${a} 开始，${op === "+" ? "加" : "减"} ${b / 10} 个十。`;
  if (b > 10) return `先${op === "+" ? "加" : "减"} ${b - b % 10}，再${op === "+" ? "加" : "减"} ${b % 10}。`;
  return op === "+" ? `从 ${a} 开始，往后数 ${b} 个数。` : `从 ${a} 开始，往回数 ${b} 个数。`;
}

export function explanation(p: Problem): string {
  const { a, op, b } = p;
  const n = answer(p);
  if (p.explanation) return p.explanation;
  if (p.first) return `第二步算对了，${a} ${op} ${b} = ${n}。`;
  if (p.source === "正在收菜") return `已经摘了 ${b} 棵，还要摘 ${n} 棵。${b} + ${n} = ${a}。`;
  if (p.scene === "water") return `浇过 ${b} 块，还剩 ${n} 块。合起来正好是 ${a} 块地。`;
  if (p.scene === "compare") return n ? `配成 ${b} 对，多出 ${n} 棵。` : "一棵配一棵，刚好一样多，所以相差 0 棵。";
  switch (op) {
    case "+": return `合起来是 ${n} 棵。拿走 ${b} 棵，还剩 ${a} 棵。`;
    case "−": return `把 ${b} 棵放回去验算，${n} + ${b} = ${a}。`;
    case "×": return `${a} 个 ${b} 是 ${n}，反过来算，${n} ÷ ${a} = ${b}。`;
    case "÷": return `每篮 ${n} 棵。把 ${b} 篮合起来，${b} × ${n} = ${a}。`;
  }
}
