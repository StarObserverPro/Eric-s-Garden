import { cropLabels } from "../game/english";
import { sceneAt, stageInTier, tierAt } from "../game/journey";
import { basketOrder, CROPS, type CropId, type GameState } from "../game/model";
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
  const tier = tierAt(state.level);
  const limit = [order.target, 20, 50, 99][tier]!;
  const source: LearningQuestion["source"] = order.complete ? "collected" : "target";
  const counts = order.lines.map(line => ({ crop: line.crop, count: source === "collected" ? line.collected : line.target }));
  const get = (crop: CropId): number => counts.find(line => line.crop === crop)?.count ?? 0;
  const chooseCrops = (crops: CropId[]): LearningChoice[] => crops.map(crop => ({ value: crop, label: cropLabels[crop], crop }));
  const reference = (crops: CropId[]) => counts.filter(line => crops.includes(line.crop));
  const numericChoices = (answer: number): LearningChoice[] => {
    const nearby = [1, -1, 2, -2, 3, -3].map(d => answer + d).filter(n => n >= 0 && n <= limit);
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

  const place = {
    meadow: "the windmill", orchard: "the orchard", apiary: "the flower field",
    lake: "the lake", harbor: "the dock", lighthouse: "the lighthouse",
    valley: "the cabin", falls: "the waterfall", camp: "the campsite",
    festival: "the fair", market: "the market", fireworks: "the fireworks show",
  }[sceneAt(state.level)];
  const stage = stageInTier(state.level);
  // Planting plan on the left, actual harvest on the right. The numbers
  // stay fixed if the child closes the table and returns to the same puzzle.
  const kind = [
    ["sum", "difference"], ["bring", "cups"], ["pots", "price"],
    ["cups", "bring"], ["price", "pots"], ["sum", "price"],
    ["difference", "cups"], ["price", "pots"], ["bring", "costEach"], ["cups", "trays"],
  ][stage]![order.complete ? 1 : 0];
  const sorted = [...counts].sort((l, r) => r.count - l.count);
  const big = sorted[0]!, small = sorted.at(-1)!;
  const name = (crop: CropId) => CROPS[crop][0];
  const result = (prompt: string, references: ReferenceCount[], a: number, op: "+" | "−" | "×" | "÷",
      b: number, n: number, explanation: string): LearningQuestion => ({
    ...base, prompt, references, choices: numericChoices(n), correct: [String(n)],
    equation: [a, op, b, "=", n], explanation,
  });
  if (kind === "sum") {
    const first = counts[0]!, second = counts[1]!;
    const sum = first.count + second.count;
    return result(`We take the ${first.crop} and ${second.crop} plants to ${place}. How many plants do we take?`,
      [first, second], first.count, "+", second.count, sum,
      `把 ${first.count} 棵${name(first.crop)}和 ${second.count} 棵${name(second.crop)}合起来，一共 ${sum} 棵。`);
  }
  if (kind === "difference") {
    const gap = big.count - small.count;
    return result(`How many more ${big.crop} plants than ${small.crop} plants do we have?`,
      [big, small], big.count, "−", small.count, gap,
      `${name(big.crop)}有 ${big.count} 棵，${name(small.crop)}有 ${small.count} 棵。它们相差 ${gap} 棵。`);
  }

  // In the last part of a district, read two rows before doing the
  // calculation. Keep the grouped factor and its partner single-digit.
  const pair = tier > 0 && stage >= 7;
  const firstRow = kind === "trays" ? 1 : 0;
  const references = sorted.slice(firstRow, firstRow + (pair ? 2 : 1));
  const plants = references.reduce((sum, item) => sum + item.count, 0);
  const rows = references.map(item => `${item.count} 棵${name(item.crop)}`);
  const countText = pair ? `${rows.join("和 ")}合起来是 ${plants} 棵。` : `表里有 ${rows[0]}。`;
  if (kind === "bring") {
    // Move across a ten in the later puzzles.
    const start = pair ? [0, 9, 39, 89][tier]! : [5, 11, 32, 72][tier]!;
    return result(`We have ${start} plants at ${place}. We add the plants shown here. How many do we have now?`,
      references, start, "+", plants, start + plants,
      `${countText}加上原来的 ${start} 棵，现在有 ${start + plants} 棵。`);
  }
  if (kind === "pots") {
    const pots = pair ? [order.target, 11, 41, 91][tier]! : [order.target, 15, 36, 86][tier]!;
    return result(`We have ${pots} empty pots at ${place}. Use one pot per plant shown here. How many pots stay empty?`,
      references, pots, "−", plants, pots - plants,
      `${countText}每棵用一个花盆，用掉 ${plants} 个，还剩 ${pots - plants} 个空盆。`);
  }
  const factor = Math.max(2, 2 * tier + (stage < 3 ? 1 : stage >= 7 ? 3 : 2));
  const each = Math.min(factor, Math.floor(limit / plants));
  const total = plants * each;
  if (kind === "price" && order.complete) {
    return result(`We sell these plants for ${each} coins each at ${place}. How many coins do we earn?`,
      references, plants, "×", each, total,
      `${countText}每棵卖 ${each} 枚金币，卖完一共收到 ${total} 枚。`);
  }
  if (kind === "price") {
    return result(`At ${place}, each plant costs ${each} coins. How much do all the plants shown here cost?`,
      references, plants, "×", each, total,
      `${countText}每棵卖 ${each} 枚金币，买下这些菜苗要花 ${total} 枚。`);
  }
  if (kind === "costEach") {
    return result(`These plants cost ${total} coins in all. They all cost the same. How much does one plant cost?`,
      references, total, "÷", plants, each,
      `${countText}每棵菜苗的价钱一样，把 ${total} 枚金币分成 ${plants} 份，每份 ${each} 枚。`);
  }
  if (kind === "trays") {
    return result(`We need ${each} trays for ${place}. Each tray holds the plants shown here. How many plants in all?`,
      references, plants, "×", each, total,
      `${countText}一盘装 ${plants} 棵，装满 ${each} 盘要用 ${total} 棵。`);
  }
  return result(`At ${place}, split ${total} cups of water equally among these plants. How many cups per plant?`,
    references, total, "÷", plants, each,
    `${countText}把 ${total} 杯水平分给这 ${plants} 棵菜，每棵能分到 ${each} 杯。`);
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
