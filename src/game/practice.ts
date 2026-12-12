import { countCare, type BasketOrder } from "./arithmetic";
import { amount } from "./english";
import { basketOrder, MAX_STAGE, sharingProgress, type CropId, type GameState } from "./model";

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
  item?: "water" | "pest" | "leaf";
  second?: CropId;
  hint?: string;
  explanation?: string;
  perTurn?: (turns: number) => string;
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

export function shuffle<T>(values: readonly T[], random: Random): T[] {
  const copy = values.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

// Give similar numbers a chance to appear on either side of the answer.
// Include a neighbouring row/group for × and ÷, and a place-value slip for tens.
export function withChoices(problem: Problem, random: Random = Math.random, max = 99): Question {
  const correct = answer(problem);
  const step = problem.op === "×" ? problem.b : problem.op === "÷" ? 1 : problem.a > 10 ? 10 : 2;
  const offsets = [...new Set([1, -1, step, -step, 2, -2, 3, -3])];
  const others = shuffle(offsets, random).map(n => n + correct).filter(n => n >= 0 && n <= Math.min(99, max));
  return { ...problem, choices: shuffle([correct, ...others.slice(0, 3)], random) };
}

// Freeze the two real counts for the duration of a single picking question.
export function pickingProblem(state: GameState): Problem | undefined {
  const { target: a, collected: b, complete } = basketOrder(state);
  if (complete || !b) return;
  const picked = `${b} ${b === 1 ? "item" : "items"}`;
  const prompts = [
    `Pick ${a} vegetables. You have ${b}. How many more do you need?`,
    `Mom needs ${a} veggies for soup. I picked ${b}. How many more do I need?`,
    `I packed ${picked} for our picnic. We need ${a}. How many more should I pack?`,
    `A shop wants ${a} veggies. I have ${b} in my basket. How many more should I pick?`,
    `Our team needs ${a} snacks. I packed ${b}. How many more do we need?`,
    `Our boat can carry ${a} plants. I loaded ${b}. How many more will fit?`,
    `We picked ${b} of the ${a} plants by the lake. How many are still growing?`,
    `The ferry needs ${a} snacks. I packed ${b}. How many are missing?`,
    `A boat brought ${a} plants. I took ${b} off. How many are still on the boat?`,
    `I need ${a} plants for the pond. I dug up ${b}. How many more should I dig up?`,
    `We need ${a} snacks for a hike. I packed ${b}. How many more do we need?`,
    `The hill has ${a} plants. I picked ${b}. How many are left on the hill?`,
    `I need ${a} snacks for camp. I have ${b} in my pack. How many more do I need?`,
    `Our cart holds ${a} plants. I loaded ${b}. How many more will fit?`,
    `I had ${a} plants by the trail. I loaded ${b} on a truck. How many are left?`,
    `Our fair booth needs ${a} plants. I brought ${b}. How many more do we need?`,
    `I packed ${b} of our ${a} prizes. How many prizes still need wrapping?`,
    `I have ${a} pots for the parade. I filled ${b} with plants. How many are empty?`,
    `We need ${a} snacks for the show. I made ${b}. How many more should I make?`,
    `I picked ${b} of the ${a} plants for our feast. How many are still in the garden?`,
  ];
  return { a, op: "−", b, source: "正在收菜", prompt: prompts[state.level]!,
    explanation: `总数减去已经有的部分，剩下 ${a - b}。${b} + ${a - b} = ${a}。` };
}

// The 100 setting is kept for saved preferences. New problems and choices
// stop at 99, even in two-step problems.
function limitFor(state: GameState, range: Range) {
  if (range !== "garden") return Math.min(99, range);
  if (state.level < 5) return basketOrder(state).target;
  return state.level < 10 ? 20 : state.level < 15 ? 50 : 99;
}

// Nearby gardens, shops and visitors let the math grow past the twelve plots.
// Keep this garden's counts distinct from the fictional supplies in each story.
function tripProblems(state: GameState, order: BasketOrder, random: Random): Problem[] {
  if (state.level < 5) return [];
  const area = Math.floor(state.level / 5) - 1;
  const source = ["湖边野餐", "山谷远足", "晚霞庆典"][area]!;
  const limit = limitFor(state, "garden");
  const pick = (min: number, max: number) => min + Math.floor(random() * (max - min + 1));
  const crops = shuffle(order.lines, random).map(line => line.crop);
  const extra = crops[0]!, sold = crops[1]!, packed = crops[2]!, shared = crops[3]!;
  const first = order.target;
  const more = pick(2, limit - first);
  const stock = pick(Math.max(first, Math.ceil(limit / 2)), limit);
  const used = pick(2, stock - 2);
  const groups = pick(2, Math.min(9, 4 + 3 * area));
  const each = pick(2, Math.min(9, Math.floor(limit / groups)));
  const baskets = pick(2, Math.min(9, 5 + 2 * area));
  const total = baskets * pick(2, Math.min(9, Math.floor(limit / baskets)));
  const cards: Problem[] = [
    { a: first, op: "+", b: more, source, second: extra,
      prompt: [
        `Our boat has ${first} plants. We load ${more} ${extra} plants. How many plants are on board now?`,
        `We carry ${first} plants up the hill. Dad brings ${more} ${extra} plants. How many do we have now?`,
        `We have ${first} plants for the fair. A friend brings ${more} ${extra} plants. How many can we sell?`,
      ][area]! },
    { a: stock, op: "−", b: used, source, crop: sold,
      prompt: [
        `We had ${amount(stock, sold)} on the dock. We loaded ${used}. How many are still on the dock?`,
        `We brought ${amount(stock, sold)} to camp. We used ${used} for dinner. How many are left?`,
        `Our stand had ${amount(stock, sold)}. We sold ${used}. How many can we still sell?`,
      ][area]! },
    { a: groups, op: "×", b: each, source, crop: packed,
      prompt: [
        `Each of ${groups} boats carries ${amount(each, packed)}. How many are on all the boats?`,
        `We have ${groups} packs with ${amount(each, packed)} in each. How many did we pack in all?`,
        `There are ${groups} stalls. Each has ${amount(each, packed)}. How many are for sale in all?`,
      ][area]! },
    { a: total, op: "÷", b: baskets, source, crop: shared,
      prompt: [
        `Split ${amount(total, shared)} evenly into ${baskets} picnic baskets. How many go in each?`,
        `Split ${amount(total, shared)} evenly into ${baskets} baskets for hikers. How many go in each?`,
        `We pack ${amount(total, shared)} equally into ${baskets} prize baskets. How many go in each?`,
      ][area]! },
  ];
  // Rotate the leading operation. The rest of the hand still covers all four.
  return cards.slice(state.level % 4).concat(cards.slice(0, state.level % 4));
}

function gardenPool(state: GameState, random: Random): Problem[] {
  const order = basketOrder(state);
  const care = countCare(state.plots, MAX_STAGE);
  const share = sharingProgress(state);
  const label = order.complete ? "这篮收获" : "本关目标";
  const pool: Problem[] = [];
  if (!state.planted && state.level > 0 && state.level < 5) {
    const total = order.target;
    const baskets = share.baskets.length;
    if (state.level === 1) {
      const tomatoes = order.lines.find(line => line.crop === "tomato")!.target;
      pool.push({ a: total, op: "−", b: tomatoes, source: label, scene: "other", crop: "tomato",
        prompt: `Mom needs ${total} veggies for soup. We have ${tomatoes} tomatoes. How many more veggies do we need?` });
    } else if (state.level === 2) {
      pool.push({ a: total, op: "÷", b: baskets, source: label,
        prompt: `We split ${total} veggies equally into ${baskets} picnic baskets. How many go in each basket?` });
    } else if (state.level === 3) {
      pool.push({ a: baskets, op: "×", b: total / baskets, source: label,
        prompt: `A shop needs ${baskets} bags of veggies. Each bag holds ${total / baskets} veggies. How many veggies do we need?` });
    } else {
      const berries = order.lines.find(line => line.crop === "strawberry")!.target;
      const carrots = order.lines.find(line => line.crop === "carrot")!.target;
      pool.push({ a: berries, op: "+", b: carrots, crop: "strawberry", second: "carrot", source: label,
        prompt: `I packed ${amount(berries, "strawberry")} and ${amount(carrots, "carrot")} for a snack. How many pieces did I pack?` });
    }
  } else if (order.complete && share.each) {
    const b = share.baskets.length;
    const total = order.collected;
    const prompts = [
      `Share ${total} items equally among ${b} baskets. How many go in each?`,
      `Pack ${total} snacks evenly into ${b} baskets for a boat trip. How many per basket?`,
      `Our hikers split ${total} snacks equally into ${b} baskets. How many are in each?`,
      `Fill ${b} prize baskets with ${total} items in all. Each gets the same number. How many in each?`,
    ];
    pool.push({ a: total, op: "÷", b, source: "收菜分篮", prompt: prompts[Math.floor(state.level / 5)]! });
    if (share.equal) pool.push({ a: b, op: "×", b: share.each, source: "分好的菜篮",
      prompt: `I have ${b} baskets with ${share.each} items in each. How many items in all?` });
  } else if (order.collected && state.level === 0) {
    // Later levels have a separate, one-off card for each picking count.
    pool.push(pickingProblem(state)!);
  } else if (care.watered) {
    pool.push({ a: care.total, op: "−", b: care.watered, source: "这轮浇水", scene: "water",
      prompt: `I watered ${care.watered} of my ${care.total} plots. How many still need water?` });
  }

  pool.push(...tripProblems(state, order, random));
  const rows = [0, 4, 8].filter(start =>
    [0, 1, 2, 3].every(offset => {
      const plot = state.plots[start + offset];
      return plot?.crop && !plot.harvested;
    }));
  if (rows.length > 1) pool.push({ a: rows.length, op: "×", b: 4, scene: "rows", source: "看看菜地",
    prompt: `There are ${rows.length} full rows of 4 plants each. How many plants are in the full rows?` });

  for (const line of order.lines) {
    if (!order.complete && line.collected && line.remaining) {
      pool.push({ a: line.target, op: "−", b: line.collected, source: "正在收菜", crop: line.crop,
        prompt: `I need ${amount(line.target, line.crop)} for lunch. I have ${line.collected}. How many more do I need?` });
    }
  }
  for (let i = 0; i < order.lines.length; i++) {
    for (const line of order.lines.slice(i + 1)) {
      const left = order.lines[i]!;
      const a = order.complete ? left.collected : left.target;
      const b = order.complete ? line.collected : line.target;
      const l = amount(a, left.crop), r = amount(b, line.crop);
      pool.push({ a, op: "+", b, source: label, crop: left.crop, second: line.crop,
        prompt: [
          `I picked ${l} and ${r}. How many did I pick in all?`,
          `I put ${l} and ${r} in a bag. How many things are in the bag?`,
          `We need ${l} and ${r}. How many things should we pick?`,
        ][(i + state.level) % 3]! });
      pool.push({ a: Math.max(a, b), op: "−", b: Math.min(a, b), source: label, scene: "compare",
        crop: a >= b ? left.crop : line.crop, second: a >= b ? line.crop : left.crop,
        prompt: `I picked ${l} and ${r}. What is the difference between the two counts?` });
    }
  }

  // A single operation can be practised for a full round, even when the
  // garden contains four varieties of only two different sizes.
  for (const { crop, target, collected } of order.lines) {
    const n = order.complete ? collected : target;
    pool.push({ a: order.target, op: "−", b: n, source: label, crop, scene: "other",
      prompt: `I grew ${order.target} plants, including ${n} ${crop} ${n === 1 ? "plant" : "plants"}. How many are other kinds?` });
    pool.push({ a: n, op: "+", b: order.target - n, source: label, crop, scene: "other",
      prompt: `I grew ${n} ${crop} ${n === 1 ? "plant" : "plants"} and ${order.target - n} other plants. How many plants in all?` });
  }
  // Prefix totals let Eric combine real groups even on the 2,2,2,2,4 level.
  let subtotal = 0;
  for (const [i, line] of order.lines.entries()) {
    const n = order.complete ? line.collected : line.target;
    if (i >= 2) {
      pool.push({ a: subtotal, op: "+", b: n, source: label, second: line.crop,
        prompt: `I have ${subtotal} items in my basket. I add ${amount(n, line.crop)}. How many items are there now?` });
      pool.push({ a: order.target, op: "−", b: subtotal, source: label,
        prompt: `I need ${order.target} plants. I have ${subtotal} so far. How many more do I need?` });
    }
    subtotal += n;
  }
  // A uniform harvest (e.g. four crops with two plants each) otherwise
  // has only four distinct addition and subtraction facts.
  pool.push({ a: 1, op: "+", b: order.target - 1, source: label,
    prompt: `I have 1 plant. I get ${order.target - 1} more. How many do I have now?` });
  pool.push({ a: order.target, op: "−", b: 1, source: label,
    prompt: `Of my ${order.target} plants, I give 1 to a friend. How many are left?` });
  for (let total = order.target; total >= 4; total--) {
    for (let baskets = 2; baskets * 2 <= total; baskets++) {
      if (total % baskets) continue;
      const each = total / baskets;
      const source = order.complete ? "试着分篮" : "计划分篮";
      pool.push({ a: baskets, op: "×", b: each, source,
        prompt: `We want ${baskets} baskets with ${each} items in each. How many items do we need?` });
      pool.push({ a: total, op: "÷", b: baskets, source,
        prompt: `Share ${total} items equally among ${baskets} baskets. How many go in each?` });
    }
  }
  return pool;
}

export function twoStepProblem(fact: Fact, source: string, crop: CropId = "carrot"): Problem {
  const { a, op, b, first } = fact;
  if (!first) throw Error("Missing first calculation");
  const x = first.a, y = first.b;
  let prompt: string;
  if (op === "÷") prompt = `I pick ${amount(x, crop)}, then ${y} more. I split them equally into ${b} bags. How many in each?`;
  else if (op === "×") prompt = `Each row has ${amount(x, crop)}. I pick ${y} from each row. How many are left in ${b} rows?`;
  else if (op === "−") prompt = `I have ${amount(a, crop)}. I fill ${x} bags with ${y} in each. How many are left?`;
  else if (first.op === "÷") prompt = `I have ${amount(a, crop)}. ${y} of us share ${x} more equally. How many do I have now?`;
  else prompt = `I have ${amount(a, crop)}. Mom gives me ${x} bags with ${amount(y, crop)} each. How many do I have now?`;
  return { ...fact, prompt, source };
}

function twoSteps(state: GameState, range: Range, random: Random): Question[] {
  const order = basketOrder(state);
  const limit = limitFor(state, range);
  const table = extraPool(limit, "×");
  const take = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));
  const [packed, brought, rows] = shuffle(table.filter(f => answer(f) < limit), random);
  // Eight plots give only three multiplication facts below eight.
  const shared = table[take(0, table.length - 1)]!;
  const split = range === "garden" ? sharingProgress(state).baskets.length : shared.a;
  const total = range === "garden" ? order.target : answer(shared);
  const x = range === "garden" ? order.lines[0]!.target : take(1, total - 1);
  const picked = take(1, Math.min(4, limit - rows!.a));
  const facts: Fact[] = [
    { a: total, op: "÷", b: split, first: { a: x, op: "+", b: total - x } },
    { a: limit, op: "−", b: answer(packed!), first: packed! },
    { a: take(1, limit - answer(brought!)), op: "+", b: answer(brought!), first: brought! },
    { a: rows!.a, op: "×", b: rows!.b, first: { a: rows!.a + picked, op: "−", b: picked } },
    { a: take(1, limit - shared.b), op: "+", b: shared.b, first: { a: answer(shared), op: "÷", b: shared.a } },
  ];
  const source = range === "garden" ? "菜园两步题" : `两步 · ${limit} 以内`;
  return shuffle(facts, random).map((f, i) =>
    withChoices(twoStepProblem(f, source, order.lines[i % order.lines.length]!.crop), random, limit));
}

export function extraProblem(fact: Fact, source: string, crop: CropId = "tomato"): Problem {
  const { a, op, b } = fact;
  const prompt = {
    "+": `I picked ${amount(a, crop)} and then ${b} more. How many did I pick in all?`,
    "−": `I had ${amount(a, crop)}. I gave away ${b}. How many do I have left?`,
    "×": `I planted ${a} rows of ${crop} plants with ${b} in each row. How many plants in all?`,
    "÷": `I packed ${amount(a, crop)} equally into ${b} baskets. How many are in each basket?`,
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
  const garden = range === "garden" ? gardenPool(state, random) : [];
  const limit = limitFor(state, range);
  const crops = basketOrder(state).lines.map(line => line.crop);
  const starter = !again && range === "garden" && focus === "all" && !state.planted && state.level === 0 && !state.levelCorrect;
  const allowed = starter ? focusGroups.addSub : focusGroups[focus];
  const first = garden.find(problem => allowed.includes(problem.op));
  const ops = shuffle(allowed, random);
  if (first && !again) ops.unshift(...ops.splice(ops.indexOf(first.op), 1));
  const questions: Question[] = [];
  const pools = new Map<Operator, Fact[]>();
  const used = new Set<string>(), families = new Set<string>();
  for (let i = 0; i < ROUND_SIZE; i++) {
    const op = ops[i % ops.length]!;
    if (!pools.has(op)) {
      const candidates = range === "garden" ? garden.filter(p => p.op === op) : extraPool(limit, op);
      const ordered = shuffle(candidates, random);
      if (range === "garden" && (!again || state.level >= 5) && candidates.length) ordered.unshift(candidates[0]!);
      pools.set(op, ordered);
    }
    const candidates = pools.get(op)!;
    const picked = candidates.find(p => !families.has(family(p))) ?? candidates.find(p => !used.has(factKey(p)));
    if (!picked) throw new Error(`Insufficient distinct ${op} problems for level ${state.level + 1}`);
    const problem = range === "garden" ? picked as Problem
      : extraProblem(picked, `练习田 · ${limit} 以内`, crops[i % crops.length]);
    questions.push(withChoices(problem, random, limit));
    used.add(factKey(picked));
    families.add(family(picked));
  }
  return questions;
}
