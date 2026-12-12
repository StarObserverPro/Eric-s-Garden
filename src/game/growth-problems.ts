import { basketOrder, MAX_STAGE, weatherIdForState, type GameState } from "./model";
import { countCare } from "./arithmetic";
import { amount } from "./english";
import { type Problem } from "./practice";

// The stage and the order fix the question. Leaving the dialog or reloading
// before answering must not change either the numbers or the credit key.
export function growthProblem(state: GameState): Problem | undefined {
  if (!state.level || !state.planted || state.round < 1 || state.round >= MAX_STAGE) return;
  const care = countCare(state.plots, MAX_STAGE);
  if (!care.total || care.remaining || care.pests) return;
  const total = care.total;
  const level = state.level;
  const region = Math.floor(level / 5);
  const line = basketOrder(state).lines.find(item => item.target >= 2)!;
  const groups = [2, 3, 4, 5, 6].filter(b => total % b === 0 && total / b >= 2);
  const teams = groups[(level - 1) % groups.length]!;
  const each = total / teams;
  const place = ["the windmill", "the lake", "the cabin", "the lanterns"][region]!;
  if (state.round === 1) {
    const rain = weatherIdForState(state) === "sunshower";
    const first = rain ? 4 : line.target;
    const more = total - first;
    if (!rain && (level % 3 === 0 || level === 1)) {
      return { source: "浇水", item: "water", a: first, op: "+", b: more,
        prompt: `I watered ${first} plots by ${place}. Mom watered the other ${more}. How many did we water in all?`,
        hint: "把两个人浇过的地合起来数。", explanation: `你浇了 ${first} 块，妈妈浇了 ${more} 块，合起来是 ${total} 块。` };
    }
    if (!rain && level % 3 === 1) {
      return { source: "浇水", item: "water", a: teams, op: "×", b: each, scene: "rows",
        prompt: `I filled my can ${teams} times. Each can watered ${each} plots. How many plots did I water?`,
        hint: `一壶浇 ${each} 块，数一数 ${teams} 壶。`, explanation: `${teams} 壶水，正好浇完 ${total} 块地。` };
    }
    return { source: "浇水", a: total, op: "−", b: first, scene: "water",
      prompt: rain ? `Rain watered ${first} of our ${total} plots. How many did I water by hand?`
        : `There are ${total} plots by ${place}. Dad watered ${first}. I watered the rest. How many did I water?`,
      explanation: `去掉${rain ? "雨水" : "爸爸"}浇过的 ${first} 块，自己浇了 ${more} 块。` };
  }
  if (state.round === 2) {
    // The order stays small enough to fit the board. Neighbouring gardens
    // and deliveries allow larger quantities without inventing more plots.
    if (level >= 5 && level % 4 === 3) {
      const a = 2 + region + (level % 5 === 4 ? 2 : 0);
      const b = 3 + region;
      return { source: "送菜", a, op: "×", b, crop: line.crop,
        prompt: [
          `Each of ${a} boats brings ${amount(b, line.crop)}. How many arrive at the dock?`,
          `Our cabin gets ${a} boxes with ${amount(b, line.crop)} in each. How many did we get?`,
          `We put ${amount(b, line.crop)} on each of ${a} tables. How many do we need in all?`,
        ][region - 1]!,
        explanation: `每份 ${b} 棵，${a} 份合起来是 ${a * b} 棵。` };
    }
    if (level % 2) {
      const rows = Math.floor(total / 4);
      return { source: "数菜苗", a: rows, op: "×", b: 4, scene: "rows",
        prompt: `I see ${rows} full rows of 4 plants by ${place}. How many plants are in the full rows?`,
        hint: "只数种满的那几排，每排一样多。", explanation: `只看种满的 ${rows} 排，共有 ${rows * 4} 棵小苗。` };
    }
    if (region && level % 4 === 0) {
      const a = [0, 14, 36, 63][region]!;
      const b = [0, 2, 6, 7][region]!;
      return { source: "分菜", a, op: "÷", b, crop: line.crop,
        prompt: [
          `Put ${amount(a, line.crop)} into ${b} boats, with the same number in each. How many per boat?`,
          `We split ${amount(a, line.crop)} equally among ${b} hikers. How many does each hiker get?`,
          `We share ${amount(a, line.crop)} equally among ${b} stalls. How many go to each stall?`,
        ][region - 1]!,
        perTurn: n => `每份 ${n} 棵，还剩 ${a - b * n} 棵。`,
        explanation: `平均分成 ${b} 份，每份 ${a / b} 棵，刚好分完。` };
    }
    return { source: "数菜苗", a: total, op: "÷", b: teams,
      prompt: `Our ${teams} helpers each care for the same number of plants. We have ${total} plants. How many per helper?`,
      perTurn: n => `每人照顾 ${n} 棵，还有 ${total - teams * n} 棵待分。`,
      explanation: `${teams} 个人，每人照顾 ${each} 棵，刚好是 ${total} 棵。` };
  }
  if (level % 2) {
    if (region && level % 4 === 1) {
      const b = 2 + region + (level % 3);
      const each = 2 * region + 1;
      const a = b * each;
      return { source: "准备收菜", a, op: "÷", b, crop: line.crop,
        prompt: [
          `Share ${amount(a, line.crop)} equally among ${b} picnic baskets. How many per basket?`,
          `We pack ${amount(a, line.crop)} into ${b} equal lunch bags. How many go in each bag?`,
          `The prize table has ${amount(a, line.crop)} in ${b} equal piles. How many in each pile?`,
        ][region - 1]!,
        perTurn: n => `每份 ${n} 棵，剩下 ${a - b * n} 棵。`,
        explanation: `每份 ${each} 棵，${b} 份合起来正好有 ${a} 棵。` };
    }
    const bugs = teams * (2 + level % 5 + region);
    return { source: "护苗", item: "pest", a: bugs, op: "÷", b: teams,
      prompt: `We moved ${bugs} bugs into ${teams} jars. Each jar has the same number. How many bugs are in each jar?`,
      perTurn: n => `每瓶 ${n} 只，还要安置 ${bugs - teams * n} 只。`,
      explanation: `${teams} 个瓶子，每瓶 ${bugs / teams} 只，共有 ${bugs} 只小虫。` };
  }
  if (level % 4 === 2) {
    const tags = 2 + region * 2;
    return { source: "护苗", item: "leaf", a: line.target, op: "×", b: tags, scene: "rows",
      prompt: `I checked ${line.target} plants. Each had ${tags} leaves. How many leaves did I count?`,
      hint: `一棵长 ${tags} 片叶，想想有几棵。`,
      explanation: `${line.target} 棵苗，每棵长 ${tags} 片叶，一共 ${line.target * tags} 片。` };
  }
  const saved = [3, 15, 39, 76][region]!;
  return { source: "护苗", a: saved, op: "+", b: line.target, crop: line.crop,
    prompt: `I saved ${amount(saved, line.crop)} yesterday and ${line.target} more today. How many did I save in all?`,
    hint: "把昨天和今天保护好的果蔬加起来。", explanation: `两天合起来，一共保护了 ${saved + line.target} 棵。` };
}
