import { countCare } from "./arithmetic";
import { basketOrder, CROPS, MAX_STAGE, sharingProgress, type CropId, type GameState } from "./model";

export const operators = ["+", "−", "×", "÷"] as const;
export type Operator = typeof operators[number];
export type Range = "garden" | 20 | 100;
export type Focus = "all" | "steps" | "addSub" | "mulDiv" | Operator;
export interface Settings { range: Range; focus: Focus; input: "choice" | "keypad" }
export interface Calculation { a: number; op: Operator; b: number }
// For a two-step problem the first calculation replaces the left operand
// inside parentheses, or the right operand when multiplication/division binds.
export interface Fact extends Calculation { first?: Calculation }
export interface Problem extends Fact {
  source: string;
  prompt: string;
  crop?: CropId;
  second?: CropId;
  // One concrete interpretation for both the drawing and the explanation.
  scene?: "water" | "compare" | "rows" | "other";
}
export interface Question extends Problem { choices: number[] }
export const ROUND_SIZE = 5;
export const focusGroups: Record<Focus, readonly Operator[]> = {
  all: operators, steps: operators, addSub: ["+", "−"], mulDiv: ["×", "÷"],
  "+": ["+"], "−": ["−"], "×": ["×"], "÷": ["÷"],
};

export function answer({ a, op, b }: Fact): number {
  switch (op) {
    case "+": return a + b;
    case "−": return a - b;
    case "×": return a * b;
    case "÷": return a / b;
  }
}

export function expression({ a, op, b, first }: Fact): (number | Operator | "(" | ")")[] {
  if (!first) return [a, op, b];
  if (op === "×" || op === "÷") return ["(", first.a, first.op, first.b, ")", op, b];
  return [a, op, first.a, first.op, first.b];
}

export function factKey(fact: Fact): string { return expression(fact).join(""); }

type Random = () => number;

function shuffle<T>(values: readonly T[], random: Random): T[] {
  const copy = values.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

// Give similar numbers a chance to appear on either side of the answer.
// Include a neighbouring row/group for × and ÷, and a place-value slip for tens.
export function withChoices(problem: Problem, random: Random = Math.random, max = 100): Question {
  const correct = answer(problem);
  const step = problem.op === "×" ? problem.b : problem.op === "÷" ? 1 : problem.a > 10 ? 10 : 2;
  const offsets = [...new Set([1, -1, step, -step, 2, -2, 3, -3])];
  const others = shuffle(offsets, random).map(n => n + correct).filter(n => n >= 0 && n <= max);
  return { ...problem, choices: shuffle([correct, ...others.slice(0, 3)], random) };
}

/** Snapshot the quantities in play, never the lifetime column. Incomplete
 * orders may be split on paper, but the wording always calls that a plan. */
function gardenPool(state: GameState): Problem[] {
  const order = basketOrder(state);
  const care = countCare(state.plots, MAX_STAGE);
  const share = sharingProgress(state);
  const label = order.complete ? "这篮收获" : "本关目标";
  const pool: Problem[] = [];
  if (order.complete && share.each) {
    const b = share.baskets.length;
    pool.push({ a: order.collected, op: "÷", b, source: "收菜分篮",
      prompt: `刚摘了 ${order.collected} 棵菜，平均分到 ${b} 篮。每篮几棵？` });
    if (share.equal) pool.push({ a: b, op: "×", b: share.each, source: "分好的菜篮",
      prompt: `${b} 篮菜，每篮 ${share.each} 棵。一共有几棵？` });
  } else if (order.collected) {
    pool.push({ a: order.target, op: "−", b: order.collected, source: "正在收菜",
      prompt: `要摘 ${order.target} 棵，已经摘了 ${order.collected} 棵。还差几棵？` });
  } else if (care.watered) {
    pool.push({ a: care.total, op: "−", b: care.watered, source: "这轮浇水", scene: "water",
      prompt: `共 ${care.total} 块地，浇好了 ${care.watered} 块。还有几块没浇？` });
  }

  const rows = [0, 4, 8].filter(start =>
    [0, 1, 2, 3].every(offset => {
      const plot = state.plots[start + offset];
      return plot?.crop && !plot.harvested;
    }));
  if (rows.length > 1) pool.push({ a: rows.length, op: "×", b: 4, scene: "rows", source: "看看菜地",
    prompt: `只数种满的 ${rows.length} 排，每排 4 棵。共几棵？` });

  for (const line of order.lines) {
    if (!order.complete && line.collected && line.remaining) {
      pool.push({ a: line.target, op: "−", b: line.collected, source: "正在收菜", crop: line.crop,
        prompt: `要摘 ${line.target} 棵${CROPS[line.crop][0]}，已摘 ${line.collected} 棵。还差几棵？` });
    }
  }
  for (let i = 0; i < order.lines.length; i++) {
    for (const line of order.lines.slice(i + 1)) {
      const left = order.lines[i]!;
      const a = order.complete ? left.collected : left.target;
      const b = order.complete ? line.collected : line.target;
      const l = CROPS[left.crop][0], r = CROPS[line.crop][0];
      pool.push({ a, op: "+", b, source: label, crop: left.crop, second: line.crop,
        prompt: `${a} 棵${l}和 ${b} 棵${r}，合起来有几棵？` });
      pool.push({ a: Math.max(a, b), op: "−", b: Math.min(a, b), source: label, scene: "compare",
        crop: a >= b ? left.crop : line.crop, second: a >= b ? line.crop : left.crop,
        prompt: `${a} 棵${l}和 ${b} 棵${r}，相差几棵？` });
    }
  }

  // A single operation can be practised for a full round, even when the
  // garden contains four varieties of only two different sizes.
  for (const { crop, target, collected } of order.lines) {
    const n = order.complete ? collected : target;
    pool.push({ a: order.target, op: "−", b: n, source: label, crop, scene: "other",
      prompt: `一共 ${order.target} 棵菜，${CROPS[crop][0]}有 ${n} 棵。其他菜有几棵？` });
    pool.push({ a: n, op: "+", b: order.target - n, source: label, crop, scene: "other",
      prompt: `${CROPS[crop][0]}有 ${n} 棵，其他菜有 ${order.target - n} 棵。一共几棵？` });
  }
  // Prefix totals let Eric combine real groups even on the 2,2,2,2,4 level.
  let subtotal = 0;
  for (const [i, line] of order.lines.entries()) {
    const n = order.complete ? line.collected : line.target;
    if (i >= 2) {
      const name = CROPS[line.crop][0];
      pool.push({ a: subtotal, op: "+", b: n, source: label, second: line.crop,
        prompt: `前 ${i} 种菜有 ${subtotal} 棵，再算上 ${n} 棵${name}。共几棵？` });
      pool.push({ a: order.target, op: "−", b: subtotal, source: label,
        prompt: `共有 ${order.target} 棵菜，前 ${i} 种有 ${subtotal} 棵。其余有几棵？` });
    }
    subtotal += n;
  }
  for (let total = order.target; total >= 4; total--) {
    for (let baskets = 2; baskets * 2 <= total; baskets++) {
      if (total % baskets) continue;
      const each = total / baskets;
      const source = order.complete ? "试着分篮" : "计划分篮";
      pool.push({ a: baskets, op: "×", b: each, source,
        prompt: `想装 ${baskets} 篮，每篮放 ${each} 棵菜。要准备几棵？` });
      pool.push({ a: total, op: "÷", b: baskets, source,
        prompt: `${order.complete ? "取出" : "准备好"} ${total} 棵菜，平均装进 ${baskets} 个篮子。每篮几棵？` });
    }
  }
  return pool;
}

export function twoStepProblem(fact: Fact, source: string): Problem {
  const { a, op, b, first } = fact;
  if (!first) throw Error("Missing first calculation");
  const x = first.a, y = first.b;
  let prompt: string;
  if (op === "÷") prompt = `先摘 ${x} 棵菜，再摘 ${y} 棵。平均装进 ${b} 篮，每篮几棵？`;
  else if (op === "×") prompt = `每排种 ${x} 棵菜，每排摘走 ${y} 棵。${b} 排一共还剩几棵？`;
  else if (op === "−") prompt = `有 ${a} 棵菜，装了 ${x} 篮，每篮 ${y} 棵。还剩几棵？`;
  else if (first.op === "÷") prompt = `我有 ${a} 棵菜。另把 ${x} 棵平分成 ${y} 份。我再拿一份，共有几棵？`;
  else prompt = `桌上有 ${a} 棵菜，又搬来 ${x} 篮，每篮 ${y} 棵。共有几棵？`;
  return { ...fact, prompt, source };
}

function twoSteps(state: GameState, range: Range, random: Random): Question[] {
  const order = basketOrder(state);
  const limit = range === "garden" ? order.target : range;
  const table = extraPool(limit, "×");
  const take = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));
  const [packed, brought, rows, shared] = shuffle(table.filter(f => answer(f) < limit), random);
  const split = range === "garden" ? sharingProgress(state).baskets.length : shared!.a;
  const total = range === "garden" ? order.target : answer(shared!);
  const x = range === "garden" ? order.lines[0]!.target : take(1, total - 1);
  const picked = take(1, Math.min(4, limit - rows!.a));
  const facts: Fact[] = [
    { a: total, op: "÷", b: split, first: { a: x, op: "+", b: total - x } },
    { a: limit, op: "−", b: answer(packed!), first: packed! },
    { a: take(1, limit - answer(brought!)), op: "+", b: answer(brought!), first: brought! },
    { a: rows!.a, op: "×", b: rows!.b, first: { a: rows!.a + picked, op: "−", b: picked } },
    { a: take(1, limit - shared!.b), op: "+", b: shared!.b, first: { a: answer(shared!), op: "÷", b: shared!.a } },
  ];
  const source = range === "garden" ? "菜园两步题" : `两步 · ${limit} 以内`;
  return shuffle(facts, random).map(f => withChoices(twoStepProblem(f, source), random, limit));
}

export function extraProblem(fact: Fact, source: string, crop: CropId = "tomato"): Problem {
  const { a, op, b } = fact;
  const name = CROPS[crop][0];
  const prompt = {
    "+": `先摘 ${a} 棵${name}，再摘 ${b} 棵。共摘了几棵？`,
    "−": `有 ${a} 棵${name}，送出 ${b} 棵。还剩几棵？`,
    "×": `种 ${a} 排${name}，每排 ${b} 棵。共种几棵？`,
    "÷": `把 ${a} 棵${name}平均分到 ${b} 个篮子里。每篮几棵？`,
  }[op];
  return { a, op, b, source, crop, prompt, scene: op === "×" ? "rows" : undefined };
}

// Bounded candidate sets keep even a constant test RNG from causing a retry loop.
function extraPool(limit: number, op: Operator): Calculation[] {
  const pool: Calculation[] = [];
  if (op === "×" || op === "÷") {
    for (let rows = 2; rows <= 9; rows++) {
      for (let each = 2; each <= 9 && rows * each <= limit; each++) {
        pool.push(op === "×" ? { a: rows, op, b: each } : { a: rows * each, op, b: rows });
      }
    }
  } else {
    // Include both bridging and non-bridging tens. Sample across the whole range.
    for (let total = limit === 20 ? 5 : 21; total <= limit; total++) {
      for (let b = 2; b <= total - 2; b++) {
        pool.push({ a: op === "+" ? total - b : total, op, b });
      }
    }
  }
  return pool;
}

function family(fact: Fact): string {
  const { a, b, op } = fact;
  // Avoid giving away the next question via an inverse or a swapped pair.
  return (op === "+" || op === "−" ? "+" : "×") + [a, b, answer(fact)].sort((x,y) => x-y).join("/");
}

export function deal(state: GameState, settings: Settings, random: Random = Math.random, again = false): Question[] {
  const { range, focus } = settings;
  if (focus === "steps") return twoSteps(state, range, random);
  const garden = range === "garden" ? gardenPool(state) : [];
  const crops = basketOrder(state).lines.map(line => line.crop);
  const allowed = focusGroups[focus];
  const first = garden.find(problem => allowed.includes(problem.op));
  const ops = shuffle(allowed, random);
  if (first && !again) ops.unshift(...ops.splice(ops.indexOf(first.op), 1));
  const questions: Question[] = [];
  const pools = new Map<Operator, Fact[]>();
  const used = new Set<string>(), families = new Set<string>();
  for (let i = 0; i < ROUND_SIZE; i++) {
    const op = ops[i % ops.length]!;
    if (!pools.has(op)) {
      const candidates = range === "garden" ? garden.filter(p => p.op === op) : extraPool(range, op);
      const ordered = shuffle(candidates, random);
      if (!again && range === "garden" && candidates.length) ordered.unshift(candidates[0]!);
      pools.set(op, ordered);
    }
    const candidates = pools.get(op)!;
    const picked = candidates.find(p => !families.has(family(p))) ?? candidates.find(p => !used.has(factKey(p)));
    if (!picked) throw new Error(`Insufficient distinct ${op} problems for level ${state.level + 1}`);
    const problem = range === "garden" ? picked as Problem
      : extraProblem(picked, `练习田 · ${range} 以内`, crops[i % crops.length]);
    questions.push(withChoices(problem, random, range === "garden" ? 20 : range));
    used.add(factKey(picked));
    families.add(family(picked));
  }
  return questions;
}
