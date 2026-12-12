import { basketOrder, MAX_STAGE, weatherIdForState, type GameState } from "./model";
import { countCare } from "./arithmetic";
import { amount } from "./english";
import { sceneAt, type SceneId } from "./journey";
import type { Problem } from "./practice";

// These locations are also spoken aloud. Each one describes the current view.
const places: Record<SceneId, string> = {
  meadow: "the windmill", orchard: "the apple trees", apiary: "the beehives",
  lake: "the lake", harbor: "the dock", lighthouse: "the lighthouse",
  valley: "the cabin", falls: "the waterfall", camp: "the tents",
  festival: "the lanterns", market: "the market", fireworks: "the fireworks show",
};

// Use the actual order for tasks about this plot. Bigger quantities are
// deliveries, supplies or visitors' gardens, never extra items on the board.
function stories(state: GameState, total: number): [Problem, Problem, Problem] {
  const { level } = state;
  const place = places[sceneAt(level)];
  const { lines } = basketOrder(state);
  const { crop, target } = lines.find(item => item.target >= 2)!;
  const other = lines.find(item => item.crop !== crop)!;

  function water(): Problem {
    if (weatherIdForState(state) === "sunshower") {
      return { source: "太阳雨", a: total, op: "−", b: 4, scene: "water",
        prompt: `Rain watered 4 of our ${total} plots. How many did I water by hand?`,
        hint: "有水滴的地是雨水浇的。剩下几块需要自己浇？",
        explanation: `雨水浇了 4 块，你浇了 ${total - 4} 块，正好是 ${total} 块。` };
    }
    return { source: "浇水", item: "water", a: target, op: "+", b: total - target,
      prompt: `I watered ${target} plots by ${place}. Mom watered ${total - target} more. How many did we water?`,
      hint: "把两个人浇过的地合起来数。", explanation: `你浇了 ${target} 块，妈妈浇了 ${total - target} 块，合起来是 ${total} 块。` };
  }

  function spareSeeds(a: number): Problem {
    return { source: "数种子", a, op: "−", b: total,
      prompt: `We had ${a} seeds. We planted a seed in each of our ${total} plots. How many seeds are left?`,
      hint: "每块地用一粒种子，把用掉的划去。",
      explanation: `种了 ${total} 块地，用掉 ${total} 粒种子，还剩 ${a - total} 粒。` };
  }

  function pair(): Problem {
    return { source: "认菜苗", a: target, op: "+", b: other.target, crop, second: other.crop,
      prompt: `We planted ${amount(target, crop)} and ${amount(other.target, other.crop)}. How many plants in all?`,
      hint: "只数题目里提到的两种苗。", explanation: `两种苗合起来是 ${target + other.target} 棵。` };
  }

  function rows(): Problem {
    const a = Math.floor(total / 4);
    return { source: "数菜苗", a, op: "×", b: 4, scene: "rows",
      prompt: `I see ${a} full rows of 4 plants by ${place}. How many plants are in the full rows?`,
      hint: "只数种满的那几排，每排一样多。", explanation: `每排有 4 棵苗，${a} 排共有 ${a * 4} 棵。` };
  }

  function leaves(b: number): Problem {
    return { source: "数叶子", item: "leaf", a: target, op: "×", b, scene: "rows",
      prompt: `I checked ${target} plants. Each had ${b} leaves. How many leaves did I count?`,
      hint: `每棵苗都长了 ${b} 片叶子，数数有几棵苗。`,
      explanation: `${target} 棵苗，每棵 ${b} 片叶，一共 ${target * b} 片。` };
  }

  function bugs(a: number, b: number): Problem {
    return { source: "捉小虫", item: "pest", a, op: "÷", b,
      prompt: `I put ${a} bugs into ${b} jars, the same number in each. How many bugs are in each jar?`,
      perTurn: n => `每瓶 ${n} 只，还有 ${a - b * n} 只没装。`,
      explanation: `${b} 个瓶子，每瓶 ${a / b} 只，共有 ${a} 只小虫。` };
  }

  function flowers(a: number, b: number): Problem {
    return { source: "花丛里的小虫", item: "pest", a, op: "÷", b,
      prompt: `${a} bugs land on ${b} flowers. Each flower has the same number. How many bugs per flower?`,
      perTurn: n => `每朵花上 ${n} 只，还有 ${a - b * n} 只在飞。`,
      explanation: `每朵花上 ${a / b} 只小虫，${b} 朵花上正好有 ${a} 只。` };
  }

  function seeds(a: number, b: number): Problem {
    return { source: "准备种子", a, op: "×", b, scene: "rows",
      prompt: `I plant ${b} seeds in each of ${a} pots by ${place}. How many seeds do I use?`,
      hint: `每盆放 ${b} 粒种子，数数一共有几盆。`,
      explanation: `${a} 盆，每盆 ${b} 粒，一共用了 ${a * b} 粒种子。` };
  }

  function seedPacks(a: number, b: number): Problem {
    return { source: "种子小礼物", a, op: "×", b,
      prompt: `Each of ${a} guests gets ${b} seeds to plant at home. How many seeds do we hand out?`,
      hint: `每个人都领 ${b} 粒种子，一共有几个人？`,
      explanation: `${a} 人，每人 ${b} 粒，一共发了 ${a * b} 粒种子。` };
  }

  function delivery(a: number, b: number): Problem {
    return { source: "接货", a, op: "+", b, crop,
      prompt: `We had ${amount(a, crop)} by ${place}. A cart brought ${b} more. How many do we have now?`,
      hint: "把原来的和刚送到的加起来。", explanation: `原有 ${a} 棵，又送来 ${b} 棵，现在有 ${a + b} 棵。` };
  }

  function arrive(a: number, b: number, from: string): Problem {
    return { source: "接货", a, op: "+", b, crop,
      prompt: `${from} sent ${amount(a, crop)} at noon and ${b} more at dusk. How many arrived today?`,
      explanation: `中午送到 ${a} 棵，傍晚又送来 ${b} 棵，今天一共收到 ${a + b} 棵。` };
  }

  function gifts(a: number, b: number): Problem {
    return { source: "交换蔬菜", a, op: "+", b, crop, second: other.crop,
      prompt: `I brought ${amount(a, crop)}. Sam brought ${amount(b, other.crop)}. How many did we bring in all?`,
      explanation: `两个人带来的菜合起来有 ${a + b} 棵。` };
  }

  function left(a: number, b: number): Problem {
    return { source: "卖菜", a, op: "−", b, crop,
      prompt: `We took ${amount(a, crop)} to ${place}. We sold ${b}. How many did we take home?`,
      explanation: `带去 ${a} 棵，卖掉 ${b} 棵，剩下 ${a - b} 棵带回家。` };
  }

  function picnic(a: number, b: number): Problem {
    return { source: "野餐", a, op: "−", b, crop,
      prompt: `We brought ${amount(a, crop)} to our picnic. We ate ${b} of them. How many are left?`,
      explanation: `带来 ${a} 棵，吃掉 ${b} 棵，剩下 ${a - b} 棵。` };
  }

  function need(a: number, b: number): Problem {
    return { source: "备餐", a, op: "−", b, crop,
      prompt: `The cook needs ${amount(a, crop)} for ${crop === "strawberry" ? "dessert" : "dinner"}. We sent ${b}. How many more should we send?`,
      explanation: `已经送了 ${b} 棵，再送 ${a - b} 棵就够了。` };
  }

  function packs(a: number, b: number, unit: string): Problem {
    return { source: "装菜", a, op: "×", b, crop,
      prompt: `We filled ${a} ${unit} with ${amount(b, crop)} each. How many did we pack in all?`,
      explanation: `一份有 ${b} 棵，装了 ${a} 份，一共装了 ${a * b} 棵。` };
  }

  function tables(a: number, b: number): Problem {
    return { source: "布置餐桌", a, op: "×", b, crop,
      prompt: `Each table needs ${amount(b, crop)}. How many do we need for ${a} tables?`,
      explanation: `每桌摆 ${b} 棵，${a} 桌一共要 ${a * b} 棵。` };
  }

  function share(a: number, b: number, who: string): Problem {
    return { source: "分菜", a, op: "÷", b, crop,
      prompt: `${b} ${who} share ${amount(a, crop)} equally. How many does each get?`,
      perTurn: n => `每份 ${n} 棵，还剩 ${a - b * n} 棵。`,
      explanation: `平均分成 ${b} 份，每份 ${a / b} 棵，正好分完。` };
  }

  function sameSize(a: number, b: number, unit: string): Problem {
    return { source: "分装", a, op: "÷", b, crop,
      prompt: `Split ${amount(a, crop)} evenly into ${b} ${unit}. How many go in each?`,
      perTurn: n => `每份 ${n} 棵，还剩 ${a - b * n} 棵。`,
      explanation: `平均分成 ${b} 份，每份 ${a / b} 棵。` };
  }

  function load(a: number, b: number, unit: string): Problem {
    return { source: "送菜", a, op: "÷", b, crop,
      prompt: `We load ${amount(a, crop)} evenly onto ${b} ${unit}. How many go on each?`,
      perTurn: n => `每份 ${n} 棵，还有 ${a - b * n} 棵没装。`,
      explanation: `每份装 ${a / b} 棵，${b} 份合起来正好 ${a} 棵。` };
  }

  // Each two-step story stores its intermediate result in the same operand
  // used by expression(), the hint strip and the review notebook.
  function combine(a: number, b: number, groups: number, who: string): Problem {
    return { source: "合起来再分", a: a + b, op: "÷", b: groups, crop, first: { a, op: "+", b },
      prompt: `We pick ${amount(a, crop)}, then ${b} more. We share them equally among ${groups} ${who}. How many each?`,
      hint: "把两次摘的菜合起来，再按人数平均分。",
      explanation: `一共摘了 ${a + b} 棵，${groups} 人平分，每人 ${(a + b) / groups} 棵。` };
  }

  function reserve(a: number, bags: number, each: number): Problem {
    return { source: "留菜", a, op: "−", b: bags * each, crop, first: { a: bags, op: "×", b: each },
      prompt: `We have ${amount(a, crop)}. We pack ${bags} bags with ${each} in each. How many are left?`,
      hint: "先算装进袋子里的总数，再从原来的数里减掉。",
      explanation: `装走 ${bags * each} 棵，剩下 ${a - bags * each} 棵。` };
  }

  function extra(a: number, boxes: number, each: number): Problem {
    return { source: "补货", a, op: "+", b: boxes * each, crop, first: { a: boxes, op: "×", b: each },
      prompt: `We have ${amount(a, crop)}. Mom brings ${boxes} boxes with ${each} in each. How many do we have now?`,
      hint: "先算几箱一共送来多少，再和原来的合起来。",
      explanation: `新送到 ${boxes * each} 棵，加上原来的 ${a} 棵，现在有 ${a + boxes * each} 棵。` };
  }

  // One row per day, in growth order. Change the operation order as well
  // as the operands, so the position of a question never gives away the sign.
  switch (level + 1) {
    // Windmill, orchard and apiary. Keep supplies countable one by one.
    case 2: return [water(), rows(), bugs(6, 2)];
    case 3: return [water(), share(8, 2, "friends"), leaves(2)];
    case 4: return [pair(), seeds(3, 2), share(9, 3, "apple pickers")];
    case 5: return [leaves(3), delivery(5, 3), bugs(10, 2)];
    case 6: return [rows(), share(8, 4, "neighbors"), gifts(5, 5)];
    case 7: return [delivery(6, 4), flowers(12, 3), seeds(2, 5)];
    case 8: return [water(), packs(3, 2, "lunch bags"), share(4, 2, "beekeepers")];
    case 9: return [rows(), gifts(5, 4), flowers(9, 3)];
    case 10: return [share(12, 4, "friends"), delivery(7, 5), packs(5, 2, "gift bags")];

    // Lakeshore, harbor and lighthouse. Cross ten, then work back through it.
    case 11: return [rows(), delivery(12, 3), load(12, 2, "boats")];
    case 12: return [pair(), sameSize(10, 2, "picnic baskets"), seeds(3, 4)];
    case 13: return [gifts(11, 7), packs(5, 3, "picnic bags"), bugs(12, 4)];
    case 14: return [spareSeeds(18), load(14, 2, "sailboats"), leaves(4)];
    case 15: return [delivery(8, 6), share(15, 3, "sailors"), seeds(4, 4)];
    case 16: return [packs(2, 7, "crates"), left(16, 9), load(18, 3, "ferries")];
    case 17: return [bugs(16, 4), gifts(7, 9), seeds(3, 6)];
    case 18: return [seeds(5, 4), share(18, 6, "visitors"), need(14, 8)];
    case 19: return [left(20, 7), tables(6, 3), load(20, 4, "boats")];
    case 20: return [load(18, 2, "carts"), delivery(9, 8), packs(4, 5, "baskets")];

    // Valley, falls and camp. Add and subtract tens before mixing both places.
    case 21: return [delivery(24, 10), seeds(4, 5), sameSize(24, 6, "crates")];
    case 22: return [packs(5, 5, "boxes"), need(35, 12), sameSize(30, 5, "soup pots")];
    case 23: return [spareSeeds(33), share(20, 4, "climbers"), packs(6, 4, "lunch bags")];
    case 24: return [gifts(17, 8), seeds(5, 6), load(28, 4, "rafts")];
    case 25: return [share(32, 4, "campers"), picnic(32, 16), packs(7, 4, "crates")];
    case 26: return [seeds(6, 6), delivery(19, 13), combine(15, 9, 4, "guides")];
    case 27: return [need(42, 18), packs(6, 7, "crates"), sameSize(35, 5, "soup pots")];
    case 28: return [load(40, 8, "carts"), gifts(18, 27), reserve(44, 6, 4)];
    case 29: return [packs(8, 5, "boxes"), share(42, 7, "campers"), picnic(50, 27)];
    case 30: return [seeds(7, 7), need(45, 26), combine(28, 17, 5, "hikers")];

    // Lanterns, market and fireworks. Use the upper half of the times table
    // and bring both operations together for the last few deliveries.
    case 31: return [arrive(42, 20, "The farm"), tables(6, 8), share(35, 7, "dancers")];
    case 32: return [load(48, 6, "carts"), gifts(53, 24), seedPacks(7, 6)];
    case 33: return [need(87, 45), share(54, 9, "drummers"), tables(7, 7)];
    case 34: return [packs(8, 7, "crates"), left(71, 34), load(45, 5, "trucks")];
    case 35: return [delivery(38, 27), share(56, 8, "vendors"), reserve(75, 7, 6)];
    case 36: return [seedPacks(6, 9), gifts(48, 36), load(63, 7, "carts")];
    case 37: return [left(80, 46), tables(8, 8), sameSize(72, 9, "prize baskets")];
    case 38: return [share(64, 8, "friends"), need(93, 57), extra(26, 9, 7)];
    case 39: return [arrive(57, 38, "The market"), load(81, 9, "carts"), packs(8, 9, "boxes")];
    case 40: return [seedPacks(9, 9), gifts(49, 37), combine(44, 28, 8, "friends")];
    default: throw Error("Missing growth tasks for level " + (level + 1));
  }
}

// Reopening a question before answering must keep its numbers and credit key.
export function growthProblem(state: GameState): Problem | undefined {
  if (!state.level || !state.planted || state.round < 1 || state.round >= MAX_STAGE) return;
  const care = countCare(state.plots, MAX_STAGE);
  if (!care.total || care.remaining || care.pests) return;
  return stories(state, care.total)[state.round - 1];
}
