import { countCare } from "./arithmetic";
import { amount } from "./english";
import { errandVariants, seedCount } from "./errand-variants";
import { growthProblem } from "./growth-problems";
import { tierAt } from "./journey";
import { basketOrder, blankState, MAX_STAGE, type CropId, type GameState, type StorageLike } from "./model";
import { answer, deal, factKey, focusGroups, pickingProblem, ROUND_SIZE, withChoices, type Fact, type Problem, type Question, type Settings } from "./practice";
import { isFact } from "./practice-book";

export type Phase = "sow" | "grow" | "pick";

// Use the two crops in this order. Larger quantities are supplies kept
// outside the garden, not extra items to plant on the 12 visible plots.
function sowProblem(state: GameState): Problem {
  const { lines, target } = basketOrder(state);
  const left = lines[state.level % lines.length]!;
  const right = lines[(state.level + 1) % lines.length]!;
  const { crop, target: a } = left;
  const b = right.target;
  const source = "备种";
  const style = state.level % 4;
  if (style === 0 && state.level >= 20) {
    const bags = Math.floor(state.level / 4) - 2;
    const each = state.level < 30 ? 5 : 8;
    const total = target + bags * each;
    return {
      a: total, op: "−", b: bags * each, first: { a: bags, op: "×", b: each }, source,
      prompt: `We have ${total} seeds. Save ${bags} bags of ${each} seeds for next year. How many can we plant now?`,
      hint: "先算出留到明年用的种子有多少粒，再从总数里减掉。",
      explanation: `留出 ${bags * each} 粒，剩下 ${target} 粒，正好够这次播种。`,
    };
  }
  if (style === 1 && state.level >= 10) {
    const stock = state.level < 20 ? state.level + 1 : state.level < 30 ? state.level + 14 : state.level + 52;
    return {
      a: stock, op: "−", b: target, source,
      prompt: `We have ${stock} seeds. Plant one seed in each of our ${target} plots. How many seeds will be left?`,
      hint: "每块地放一粒，种完以后还剩多少粒？",
      explanation: `拿出 ${target} 粒播种，袋里还剩下 ${stock - target} 粒。`,
    };
  }
  if (style === 1) return {
    a: target, op: "−", b: a, source, crop, scene: "other",
    prompt: `We need ${target} seeds. We have ${seedCount(a, crop)}. How many more seeds do we need?`,
    hint: "从全部要种的数量里，减去准备好的种子。",
    explanation: `一共要种 ${target} 粒，备好了 ${a} 粒，再备 ${target - a} 粒就够了。`,
  };
  if (style === 2) {
    const rows = Math.floor(target / 4);
    return {
      a: rows, op: "×", b: 4, source, scene: "rows",
      prompt: `Plant ${rows} full rows of 4 seeds each. How many seeds go in the full rows?`,
      hint: "只数种满的行。每行放 4 粒。",
      explanation: `每行 4 粒，种满 ${rows} 行要 ${rows * 4} 粒。`,
    };
  }
  if (style === 3) {
    const packs = [3, 2, 5].find(n => target % n === 0);
    if (packs) return {
      a: target, op: "÷", b: packs, source,
      prompt: `We have ${target} seedlings in ${packs} equal baskets. How many are in each basket?`,
      hint: "每轮给每篮放一棵苗。",
      explanation: `每篮 ${target / packs} 棵，${packs} 篮正好有 ${target} 棵苗。`,
    };
  }
  return {
    a, op: "+", b, source, crop, second: right.crop,
    prompt: `Let's plant ${seedCount(a, crop)} and ${seedCount(b, right.crop)}. How many seeds is that?`,
    hint: "只数这两种种子，合起来有多少粒？",
    explanation: `两种种子合在一起是 ${a + b} 粒。现在可以播种了！`,
  };
}

function firstGrowth(state: GameState): Problem | undefined {
  const care = countCare(state.plots, MAX_STAGE);
  if (!state.planted || !care.total || care.remaining || care.pests || state.round >= MAX_STAGE) return;
  const stories: Problem[] = [
    { source: "看苗", a: 4, op: "−", b: 1, crop: "tomato",
      prompt: "I have 4 tomato plants. I checked 1 for bugs. How many more do I need to check?",
      hint: "划掉检查过的那棵，数数剩下几棵。",
      explanation: "4 棵番茄苗已经检查了 1 棵，还剩 3 棵。" },
    { source: "数菜苗", a: 4, op: "−", b: 3, crop: "tomato", second: "carrot", scene: "compare",
      prompt: "I see 4 tomato plants and 3 carrot plants. How many more tomato plants are there?" },
    { source: "数叶子", a: 3, op: "×", b: 2, scene: "rows", item: "leaf",
      prompt: "I see 3 plants with 2 leaves each. How many leaves do I see?",
      hint: "每棵苗有 2 片叶子。三个 2 加起来是多少？",
      explanation: "3 棵苗，每棵 2 片叶，合起来有 6 片。"},
  ];
  return stories[state.round - 1];
}

export function farmErrand(state: GameState, phase: Phase) {
  if (state.completed) return;
  if (phase === "sow" && !state.planted) return { id: `sow-${state.level}`, problem: sowProblem(state) };
  if (phase === "grow") {
    const problem = state.level ? growthProblem(state) : firstGrowth(state);
    if (problem) return { id: `grow-${state.level}-${state.round}`, problem };
  }
  if (phase === "pick" && state.round === MAX_STAGE) {
    const problem = pickingProblem(state);
    if (problem && problem.b >= 4) return { id: `pick-${state.level}-${problem.b}`, problem };
  }
}

export const MARKET_KEY = "eric-garden-market-v1";
export function newAttempt() {
  return { hint: false, wrong: [] as number[], turns: 0, digits: "", solved: false, notice: "" };
}
export function startRound(questions: Question[], review = false, guided = false, settings?: Settings) {
  return { questions, review, guided, settings, index: 0, independent: [] as boolean[], attempt: newAttempt() };
}
export type OrderRound = ReturnType<typeof startRound>;

export function untouched(round: OrderRound) {
  const { digits, hint, turns, wrong, solved } = round.attempt;
  return !round.review && !round.index && !solved && !digits && !hint && !turns && !wrong.length;
}

function validChoices(choices: number[], problem: Fact, limit = 99) {
  return Array.isArray(choices) && choices.length === 4 &&
    choices.every(n => Number.isInteger(n) && n >= 0 && n <= limit) &&
    new Set(choices).size === 4 && choices.includes(answer(problem));
}

function restoreAttempt(current: Question, attempt: OrderRound["attempt"]) {
  const restored = newAttempt();
  restored.solved = attempt.solved === true;
  restored.hint = attempt.hint === true;
  if (Array.isArray(attempt.wrong)) restored.wrong = attempt.wrong.filter(
    n => Number.isInteger(n) && n >= 0 && n <= 999 && n !== answer(current));
  if (typeof attempt.digits === "string" && /^\d{0,3}$/.test(attempt.digits)) restored.digits = attempt.digits;
  if (current.op === "÷" && Number.isInteger(attempt.turns) && attempt.turns >= 0 && attempt.turns <= answer(current))
    restored.turns = attempt.turns;
  return restored;
}

const ERRAND_KEY = "eric-garden-errand-v1";
const REPLAY_KEY = "eric-garden-deal-v1";
export function replayNumber(storage: StorageLike) {
  try {
    const n = Number(storage.getItem(REPLAY_KEY));
    return Number.isSafeInteger(n) && n > 0 ? n : 0;
  } catch { return 0; }
}

export interface ErrandDeck {
  id: string;
  phase: Phase;
  pool: Problem[];
  drawn: string[];
  chosen: boolean;
  limit: number;
}

// Swapping changes the arithmetic but never the action's credit ID.
function draw(deck: ErrandDeck, p: Problem) {
  deck.drawn.push(factKey(p));
  return startRound([withChoices(p, Math.random, deck.limit)]);
}

export function swapErrand(deck: ErrandDeck, chosen = true) {
  deck.chosen = chosen;
  if (deck.drawn.length === deck.pool.length) deck.drawn = deck.drawn.slice(-1);
  const available = deck.pool.filter(p => !deck.drawn.includes(factKey(p)));
  return draw(deck, available[Math.floor(Math.random() * available.length)]!);
}

export function openErrand(state: GameState, phase: Phase, storage: StorageLike, reloaded = false) {
  const story = farmErrand(state, phase);
  if (!story) return;
  const pool = errandVariants(state, phase, story.problem);
  const limit = [12, 20, 50, 99][tierAt(state.level)]!;
  const deck: ErrandDeck = { id: story.id, phase, pool, drawn: [], chosen: false, limit };
  const replay = replayNumber(storage);
  const first = replay && pool.length > 1
    ? pool[1 + (replay + state.level + state.round) % (pool.length - 1)]! : story.problem;
  try {
    const saved = JSON.parse(storage.getItem(ERRAND_KEY) ?? "null");
    if (saved?.id === deck.id && Array.isArray(saved.drawn) && saved.drawn.length <= pool.length &&
        new Set(saved.drawn).size === saved.drawn.length && saved.attempt?.solved === false) {
      const keys = pool.map(factKey);
      const problem = pool[keys.indexOf(saved.drawn.at(-1))];
      if (problem && saved.drawn.every((key: string) => keys.includes(key)) && validChoices(saved.choices, problem, limit)) {
        deck.drawn = saved.drawn;
        deck.chosen = saved.chosen === true;
        const q = { ...problem, choices: saved.choices };
        const round = startRound([q]);
        round.attempt = restoreAttempt(q, saved.attempt);
        if (reloaded && !deck.chosen && untouched(round) && pool.length > 1)
          return { deck, round: swapErrand(deck, false) };
        return { deck, round };
      }
    }
  } catch { /* Start this action afresh if the draft is unavailable. */ }
  return { deck, round: draw(deck, first) };
}

export function saveErrand(storage: StorageLike, deck: ErrandDeck, round: OrderRound) {
  try {
    if (round.attempt.solved) return storage.removeItem(ERRAND_KEY);
    storage.setItem(ERRAND_KEY, JSON.stringify({ id: deck.id, drawn: deck.drawn, chosen: deck.chosen, choices: round.questions[0]!.choices,
      attempt: { ...round.attempt, notice: "" } }));
  } catch { /* Keep the current action playable without storage. */ }
}

export function resetErrands(storage: StorageLike) {
  storage.removeItem(ERRAND_KEY);
  // A reset keeps only a deal number. Move by one or two so the next
  // starting problem changes even for a small deck of four questions.
  const previous = replayNumber(storage);
  const replay = previous ? previous + 1 + Math.floor(Math.random() * 2)
    : 1 + Math.floor(Math.random() * 10000);
  storage.setItem(REPLAY_KEY, String(replay));
}

const goods: CropId[] = ["carrot", "tomato", "cucumber", "strawberry", "pepper"];
// Only the arithmetic and answer order are stored. Rebuild the shopping
// story deterministically, even when the actual garden has since changed.
function marketOrder({a, op, b, first, choices}: Fact & {choices:number[]}, i:number): Question {
  const crop = goods[i % goods.length]!;
  const source = "集市装货";
  if (first) {
    const { a: x, b: y } = first;
    const prompt = op === "÷" ? `We pack ${amount(x, crop)} and ${y} more into ${b} equal bags. How many per bag?`
      : op === "×" ? `Each box has ${amount(x, crop)}. Take out ${y} per box. How many are left in ${b} boxes?`
      : op === "−" ? `We have ${amount(a, crop)}. We pack ${x} bags with ${y} in each. How many are left?`
      : first.op === "÷" ? `I have ${amount(a, crop)}. We split ${x} more evenly among ${y} sellers, including me. How many do I have now?`
      : `I packed ${amount(a, crop)}, then ${x} bags of ${y} more each. How many did I pack?`;
    return { a, op, b, first, choices, crop, prompt, source };
  }
  const second = op === "+" ? goods[(i + 1) % goods.length]! : undefined;
  const prompt = {
    "+": `Pack ${amount(a, crop)} and ${amount(b, second ?? crop)}. How many items go in the bag?`,
    "−": `The stall has ${amount(a, crop)}. Pack ${b} for a customer. How many will be left?`,
    "×": `Fill ${a} baskets with ${amount(b, crop)} each. How many do we need in all?`,
    "÷": `Divide ${amount(a, crop)} equally among ${b} baskets. How many go in each?`,
  }[op];
  return { a, op, b, choices, crop, second, prompt, source };
}

export function marketRound(level: number, settings: Settings, again: boolean, review?: Question[], previous?: Question) {
  const questions = review ?? deal({ ...blankState(), level }, settings, Math.random, again);
  if (again && !review && previous && factKey(previous) === factKey(questions[0]!))
    questions.push(questions.shift()!);
  return startRound(questions.map(marketOrder), !!review, level === 0, {...settings});
}

export function saveOrders(storage: StorageLike, round: OrderRound) {
  try {
    const questions = round.questions.map(({a, op, b, first, choices}) => ({a, op, b, first, choices}));
    storage.setItem(MARKET_KEY, JSON.stringify({ ...round, questions, attempt: { ...round.attempt, notice:"" } }));
  } catch { /* The in-memory round is still available. */ }
}

export function loadOrders(storage: StorageLike): OrderRound | undefined {
  try {
    const data = JSON.parse(storage.getItem(MARKET_KEY) ?? "null") as OrderRound | null;
    if (!data) return;
    const {questions, index, independent, attempt} = data;
    if (!Array.isArray(questions) || !questions.length || questions.length > ROUND_SIZE ||
        !questions.every(q => isFact(q) && validChoices(q.choices, q))) return;
    if (!Number.isInteger(index) || index < 0 || index > questions.length ||
        !Array.isArray(independent) || !independent.every(bit => typeof bit === "boolean") ||
        typeof attempt?.solved !== "boolean" || independent.length !== index + Number(attempt.solved)) return;
    const settings = data.settings;
    if (!settings || !["garden", 20, 100].includes(settings.range) ||
        typeof settings.focus !== "string" || !Object.hasOwn(focusGroups, settings.focus) ||
        (settings.input !== "choice" && settings.input !== "keypad")) return;
    const round = startRound(questions.map(marketOrder), data.review === true, data.guided === true, settings);
    round.index = index;
    round.independent = independent;
    const current = questions[index];
    if (current) round.attempt = restoreAttempt(current, attempt);
    return round;
  } catch { return; }
}
