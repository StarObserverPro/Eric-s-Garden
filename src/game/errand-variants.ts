import { amount } from "./english";
import type { Phase } from "./farm-errands";
import { tierAt } from "./journey";
import { basketOrder, type CropId, type GameState } from "./model";
import { factKey, type Problem } from "./practice";

const plantName = (crop: CropId) => crop === "pepper" ? "bell pepper" : crop;
const plantCount = (n: number, crop: CropId) =>
  `${n} ${plantName(crop)} ${n === 1 ? "plant" : "plants"}`;
export const seedCount = (n: number, crop: CropId) =>
  `${n} ${plantName(crop)} ${n === 1 ? "seed" : "seeds"}`;

// Quantities on the field always come from the current order. For larger
// numbers, vary supplies in the shed or drops of water per plant instead.
export function errandVariants(state: GameState, phase: Phase, original: Problem) {
  const { lines, target, collected, remaining } = basketOrder(state);
  const tier = tierAt(state.level);
  const limit = [target, 20, 50, 99][tier]!;
  const pool = new Map<string, Problem>();
  function add(p: Problem) {
    if (!pool.has(factKey(p))) pool.set(factKey(p), p);
  }
  add(original);
  if (phase === "pick") {
    add({ source: "数收成", a: collected, op: "+", b: remaining,
      prompt: `I picked ${collected} plants. There are ${remaining} left to pick. How many plants did we grow?`,
      hint: "把已经摘的和还在地里的合起来。",
      explanation: `摘了 ${collected} 棵，地里还有 ${remaining} 棵，一共种了 ${target} 棵。` });
    for (const line of lines) {
      const { crop, target: a, collected: b } = line;
      if (b) add({ source: "对订单", a, op: "−", b, crop,
        prompt: `We need ${amount(a, crop)}. I've picked ${b}. How many more do I need?`,
        hint: "只看这种菜，把已经摘的划去。",
        explanation: line.remaining ? `需要 ${a} 棵，摘了 ${b} 棵，还要摘 ${line.remaining} 棵。` : "这种菜已经摘齐了，还要摘 0 棵。" });
      if (b && b < collected) add({ source: "数菜篮", a: collected, op: "−", b, crop, scene: "other",
        prompt: `My basket holds ${collected} items, including ${amount(b, crop)}. How many are other kinds?`,
        hint: "只数篮子里的菜，去掉题里说的这一种。",
        explanation: `篮里有 ${collected} 棵，去掉这 ${b} 棵，别的菜有 ${collected - b} 棵。` });
      if (line.remaining && line.remaining < remaining) add({
        source: "数菜地", a: remaining, op: "−", b: line.remaining, crop, scene: "other",
        prompt: `There are ${remaining} plants left, including ${plantCount(line.remaining, crop)}. How many are other kinds?`,
        hint: "只看地里还没摘的菜，去掉题里说的这一种。",
        explanation: `地里还有 ${remaining} 棵，去掉这 ${line.remaining} 棵，还有 ${remaining - line.remaining} 棵别的菜。` });
    }
  } else {
    for (const [i, { crop, target: a }] of lines.entries()) {
      const { crop: second, target: b } = lines[(i + 1) % lines.length]!;
      if (phase === "sow") {
        add({ source: "备种", a, op: "+", b, crop, second,
          prompt: `Pack ${seedCount(a, crop)} and ${seedCount(b, second)}. How many seeds do we need for these two crops?`,
          hint: "把这两种种子的数量加起来。", explanation: `这两种菜一共要用 ${a + b} 粒种子。` });
        add({ source: "备种", a: target, op: "−", b: a, crop, scene: "other",
          prompt: `We need ${target} seeds, including ${seedCount(a, crop)}. How many seeds are for other crops?`,
          hint: "从种子总数里减去这一种的数量。", explanation: `一共 ${target} 粒，除去这 ${a} 粒，其他菜还要用 ${target - a} 粒。` });
      } else {
        add({ source: "数菜苗", a, op: "+", b, crop, second,
          prompt: `We watered ${plantCount(a, crop)} and ${plantCount(b, second)}. How many plants is that?`,
          hint: "只算这两种苗，合在一起有几棵？", explanation: `这两种苗合起来浇了 ${a + b} 棵。` });
        add({ source: "看苗", a: target, op: "−", b: a, crop, scene: "other",
          prompt: `We have ${target} plants, including ${plantCount(a, crop)}. How many are other kinds?`,
          hint: "从全部菜苗里去掉这一种。", explanation: `一共 ${target} 棵，去掉这 ${a} 棵，其他苗有 ${target - a} 棵。` });
        if (a >= 2) {
          const drops = Math.min(9, Math.floor(limit / a), state.round + 1 + tier * 2);
          add({ source: "浇水", a, op: "×", b: drops, item: "water", scene: "rows",
            prompt: `Give each of the ${a} ${plantName(crop)} plants ${drops} drops of water. How many drops in all?`,
            hint: `每棵都浇 ${drops} 滴，数一数有几棵。`,
            explanation: `每棵 ${drops} 滴，${a} 棵一共要浇 ${a * drops} 滴。` });
          if (tier >= 2) {
            const stock = limit - state.round;
            add({ source: "浇水", a: stock, op: "−", b: a * drops, first: { a, op: "×", b: drops },
              prompt: `We have ${stock} cups of water. Give each of ${a} plants ${drops} cups. How many cups are left?`,
              hint: "先算一共浇了几杯，再算水还剩几杯。",
              explanation: `浇了 ${a * drops} 杯，水桶里还剩 ${stock - a * drops} 杯。` });
          }
        }
      }
    }
  }
  if (phase === "sow") {
    for (const baskets of [2, 3, 4, 5]) {
      if (target % baskets || target / baskets < 2) continue;
      const each = target / baskets;
      add({ source: "备种", a: baskets, op: "×", b: each,
        prompt: `We have ${baskets} bags with ${each} seeds each. How many seeds can we plant?`,
        hint: `每袋有 ${each} 粒，数数有多少袋。`,
        explanation: `${baskets} 袋一共 ${target} 粒，正好每块地放一粒。` });
      add({ source: "备苗", a: target, op: "÷", b: baskets,
        prompt: `Divide ${target} seedlings equally among ${baskets} baskets. How many go in each basket?`,
        hint: "每轮给每个篮子放一棵苗。",
        explanation: `平均分成 ${baskets} 篮，每篮 ${target / baskets} 棵，正好分完。` });
    }
    if (tier) {
      const stock = limit - state.level % 5;
      add({ source: "备种", a: stock, op: "−", b: target,
        prompt: `There are ${stock} seeds in a bag. Take ${target} for our plots. How many stay in the bag?`,
        hint: "从袋里拿走要播种的种子。", explanation: `用掉 ${target} 粒，还剩下 ${stock - target} 粒。` });
    }
    if (tier >= 2) {
      const packs = 3 + state.level % 4;
      const each = tier === 2 ? 6 : 9;
      const stock = target + packs * each;
      add({ source: "备种", a: stock, op: "−", b: packs * each, first: { a: packs, op: "×", b: each },
        prompt: `We have ${stock} seeds. Give away ${packs} packs of ${each} seeds. How many can we plant?`,
        hint: "先算送出去多少粒，再算还剩多少粒。", explanation: `送出 ${packs * each} 粒，剩下 ${target} 粒，刚好够播种。` });
    }
  }
  return [...pool.values()];
}
