import { cropLabels } from "../game/english";
import { basketOrder, CROPS, sharingProgress, type CropId, type GameState } from "../game/model";
import { shuffle } from "../game/practice";
import type { MathPart } from "./arithmetic-art";

export interface ReferenceCount { crop: CropId; count: number }
export interface LearningChoice { value: string; label: string; crop?: CropId; count?: number }
export interface LearningQuestion {
  source: "target" | "collected";
  sourceLabel: string;
  prompt: string;
  references: ReferenceCount[];
  choices: LearningChoice[];
  correct: string[];
  equation: MathPart[];
  explanation: string;
}

/** Freeze ONE explicitly named column for the whole question. Never ask about
 * future targets while presenting zero harvested counts as the reference. */
export function gardenQuestion(state: GameState, random = Math.random): LearningQuestion {
  const question = tableQuestion(state, random);
  return { ...question, choices: shuffle(question.choices, random) };
}

function tableQuestion(state: GameState, random: () => number): LearningQuestion {
  const order = basketOrder(state);
  const source: LearningQuestion["source"] = order.complete ? "collected" : "target";
  const counts = order.lines.map(line => ({ crop: line.crop, count: source === "collected" ? line.collected : line.target }));
  const get = (crop: CropId): number => counts.find(line => line.crop === crop)?.count ?? 0;
  const chooseCrops = (crops: CropId[]): LearningChoice[] => crops.map(crop => ({ value: crop, label: cropLabels[crop], crop }));
  const reference = (crops: CropId[]) => counts.filter(line => crops.includes(line.crop));
  const numericChoices = (answer: number): LearningChoice[] => {
    const nearby = [1, -1, 2, -2, 3, -3].map(d => answer + d).filter(n => n >= 0 && n <= 99);
    return [answer, ...shuffle(nearby, random).slice(0, 2)]
      .map(count => ({ value: String(count), label: String(count), count }));
  };
  const base = { source, sourceLabel: source === "collected" ? "看这一篮收获 · 单位：棵" : "看本关目标 · 不是已摘数量" };

  switch (state.level) {
    case 0: {
      const sorted = [...counts].sort((a,b) => b.count - a.count);
      const first = sorted[0]!;
      const next = sorted[1]!;
      return { ...base, prompt: "Which crop has the most plants?", references: counts,
        choices: chooseCrops(sorted.slice(0, 3).map(line => line.crop)),
        correct: sorted.filter(line => line.count === first.count).map(line => line.crop),
        equation: [first.count, first.count === next.count ? "=" : ">", next.count],
        explanation: first.count === next.count ? "它们一样多，都是最多的。" : `${CROPS[first.crop][0]} ${first.count} 棵，比第二多的${CROPS[next.crop][0]} ${next.count} 棵还多。` };
    }
    case 1: {
      const a = get("corn"), b = get("carrot");
      return { ...base, prompt: "Which has more plants, corn or carrots?", references: reference(["corn", "carrot"]),
        choices: [...chooseCrops(["corn", "carrot"]), { value: "same", label: "Same" }],
        correct: [a === b ? "same" : a > b ? "corn" : "carrot"],
        equation: [a, a === b ? "=" : a > b ? ">" : "<", b],
        explanation: `玉米 ${a} 棵，胡萝卜 ${b} 棵。${a === b ? "一样多。" : `${a > b ? "玉米" : "胡萝卜"}更多。`}` };
    }
    case 2: {
      const amount = get("lettuce");
      const parts: MathPart[] = [];
      for (let i = 0; i < amount; i += 1) { if (i) parts.push("+"); parts.push(1); }
      if (!parts.length) parts.push(0);
      parts.push("=", amount);
      const correct = counts.filter(line => line.count === amount).map(line => line.crop);
      return { ...base, prompt: `Which crop has exactly ${amount} plants?`, references: counts,
        choices: chooseCrops(["lettuce", "tomato", "corn"]), correct,
        equation: parts, explanation: `一棵一棵数，一共 ${amount} 棵。` };
    }
    case 3: {
      const a = get("tomato"), b = get("pumpkin"), difference = Math.abs(a-b);
      return { ...base, prompt: `How many more ${a >= b ? "tomatoes than pumpkins" : "pumpkins than tomatoes"} are there?`, references: reference(["tomato", "pumpkin"]),
        choices: numericChoices(difference), correct: [String(difference)],
        equation: [Math.max(a,b), "−", Math.min(a,b), "=", difference],
        explanation: `多的减去少的，相差 ${difference} 棵。` };
    }
    case 4: {
      const a = get("strawberry"), b = get("lettuce"), sum = a+b;
      return { ...base, prompt: "How many strawberry and lettuce plants are there in all?", references: reference(["strawberry", "lettuce"]),
        choices: numericChoices(sum), correct: [String(sum)], equation: [a, "+", b, "=", sum],
        explanation: `${a} 棵草莓，加上 ${b} 棵生菜，一共 ${sum} 棵。` };
    }
  }

  // Before picking, read the plan. After picking, ask a different question
  // about the actual harvest, without relying on any totals from past levels.
  const place = state.level < 10 ? "the lake" : state.level < 15 ? "camp" : "the fair";
  const kind = (state.level + (order.complete ? 1 : 0)) % 4;
  const sorted = [...counts].sort((l, r) => r.count - l.count);
  const big = sorted[0]!, small = sorted.at(-1)!;
  const plants = (crop: CropId) => `${crop} plants`;
  const name = (crop: CropId) => CROPS[crop][0];
  const result = (prompt: string, references: ReferenceCount[], a: number, op: "+" | "−" | "×" | "÷",
      b: number, n: number, explanation: string): LearningQuestion => ({
    ...base, prompt, references, choices: numericChoices(n), correct: [String(n)],
    equation: [a, op, b, "=", n], explanation,
  });
  if (kind === 0) {
    const first = counts[0]!, second = counts[1]!;
    const sum = first.count + second.count;
    return result(`We take all the ${plants(first.crop)} and ${plants(second.crop)} to ${place}. How many plants do we take?`,
      [first, second], first.count, "+", second.count, sum,
      `把 ${first.count} 棵${name(first.crop)}和 ${second.count} 棵${name(second.crop)}合起来，一共 ${sum} 棵。`);
  }
  if (kind === 1) {
    const gap = big.count - small.count;
    return result(`How many more ${plants(big.crop)} than ${plants(small.crop)} do we have?`,
      [big, small], big.count, "−", small.count, gap,
      `${name(big.crop)}有 ${big.count} 棵，${name(small.crop)}有 ${small.count} 棵。它们相差 ${gap} 棵。`);
  }
  if (kind === 2) {
    const pots = 2 + state.level % 3;
    const total = big.count * pots;
    return result(`Each ${big.crop} plant needs ${pots} cups of water. How many cups do we need for all of them?`,
      [big], big.count, "×", pots, total,
      `每棵要 ${pots} 杯，${big.count} 棵${name(big.crop)}共要 ${total} 杯水。`);
  }
  const baskets = sharingProgress(state).baskets.length;
  const total = counts.reduce((sum, item) => sum + item.count, 0);
  return result(`Share all the plants in the table equally among ${baskets} teams at ${place}. How many does each team get?`,
    counts, total, "÷", baskets, total / baskets,
    `先把表里的棵数加起来，得到 ${total} 棵。平分给 ${baskets} 队，每队有 ${total / baskets} 棵。`);
}

/** Actual harvest, not the prefilled order total. */
export function harvestEquation(state: GameState): MathPart[] {
  const counts = basketOrder(state).lines.map(line => line.collected);
  const parts: MathPart[] = [];
  counts.forEach((count, index) => { if (index) parts.push("+"); parts.push(count); });
  if (!parts.length) parts.push(0);
  parts.push("=", counts.reduce((a,b) => a+b, 0));
  return parts;
}
