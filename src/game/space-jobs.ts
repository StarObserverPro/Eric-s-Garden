import type { Draft, Job } from "./geometry";

// Directions run clockwise from north in eighth turns. A spray includes
// both boundary rays. With a closed fan it hits just the nozzle's ray.
export const turn = (angle: number) => ((angle % 8) + 8) % 8;
export const wet = (ray: number, start: number, width: number) => turn(ray - start) <= width;
interface Sprinkler {
  start: number;
  mode: "aim" | "turn" | "angle" | "cover";
  vegetables: number[];
  hay: number[];
}
interface StackPlan {
  cols: number;
  rows: number;
  front?: number[]; // from left to right
  right?: number[]; // from front to back
}
export type SpaceJob = Job & ({ kind: "water"; plan: Sprinkler } | { kind: "barn"; plan: StackPlan });

type Text = [title: string, prompt: string, action: string, hint: string];

function sprinkler(
  [title, prompt, action, hint]: Text,
  plan: Sprinkler,
  example: number[],
  check: (start: number, width: number) => string,
): SpaceJob {
  return {
    kind: "water", title, prompt, action, hint, plan,
    initial: { values: [plan.start, 0] },
    example: { values: example },
    check({ values }) {
      const [start = -1, width = -1] = values;
      if (values.length !== 2 || !Number.isInteger(start) || !Number.isInteger(width)
        || start < 0 || start > 7 || width < 0 || width > 4
        || (plan.mode === "angle" && start !== plan.start)
        || ((plan.mode === "aim" || plan.mode === "turn") && width !== 0)) {
        return "请先调好喷头。";
      }
      return check(start, width);
    },
  };
}

function waterJob(level: number, step: number): SpaceJob {
  if (level === 0) {
    const [start, target, direction] = ([
      [0, 2, "east"], [4, 6, "west"], [6, 1, "northeast"],
    ] as const)[step]!;
    return sprinkler([
      "浇萝卜", `Point the sprinkler ${direction} to water the carrot.`,
      "点方向盘，或按左右转，把水喷到萝卜上。",
      ["N 是北，E 是东。", "地图上北下南，西边在左手。", "东北在北和东的正中间。"][step]!,
    ], { start, mode: "aim", vegetables: [target], hay: [turn(target + 2), turn(target - 1)] },
    [target, 0], (a) => a === target ? "" : "萝卜还没喝到水。让水柱对准它。");
  }
  if (level === 1) {
    const [start, delta, prompt, hint] = ([
      [6, 2, "Turn the sprinkler clockwise a quarter turn.", "一整圈有 8 格。顺着时钟走四分之一圈。"],
      [1, 4, "Turn the sprinkler half a turn.", "半圈后，水柱正好指向起点的对面。"],
      [2, -3, "Turn the sprinkler 135 degrees counterclockwise.", "逆时针转，每格 45°。先算算要转几格。"],
    ] as const)[step]!;
    return sprinkler(["转喷头", prompt, "虚线标出起点。每格转 45°。", hint],
      { start, mode: "turn", vegetables: [], hay: [] }, [turn(start + delta), 0],
      a => a === turn(start + delta) ? "" : "从虚线开始，按题目的方向再数一遍。");
  }
  if (level === 2) {
    const start = [0, 6, 1][step]!;
    const angle = ["an acute angle", "a right angle", "an obtuse angle"][step]!;
    return sprinkler(["调水幕", `Open the spray to make ${angle}.`,
      "调宽或收窄水幕，观察两条边组成的角。",
      ["锐角大于 0°，小于 90°。", "直角和方格的一角一样大。", "钝角比直角大，比平角小。"][step]!,
    ], { start, mode: "angle", vegetables: [], hay: [] }, [start, step + 1],
    (_, w) => w === step + 1 ? "" : !w ? "先张开喷头，试试不同的角度。" :
      `现在是 ${w * 45}°，再${w < step + 1 ? "张开" : "收窄"}一点。`);
  }
  const [vegetables, hay, start, width] = ([
    [[2, 4], [1, 5], 2, 2],
    [[3, 4, 6], [1, 7], 3, 3],
    [[1, 5], [2, 4], 5, 4],
    [[7, 0], [3, 6], 7, 1],
    [[6, 7, 1], [2, 4], 6, 3],
    [[0, 1, 3, 4], [5, 7], 0, 4],
  ] satisfies [number[], number[], number, number][])[3 * (level - 3) + step]!;
  const narrowest = level === 4;
  return sprinkler([
    narrowest ? "省水浇菜" : "避开干草",
    narrowest ? "Use the narrowest spray that waters every carrot and keeps the hay dry."
      : `Use a ${width * 45}-degree spray to water all the carrots. Keep the hay dry.`,
    "转动喷头，再顺时针调宽。两条边也会喷水。",
    narrowest ? "试着把水幕的两条边都对准萝卜，看看还能不能再窄一点。"
      : "把一条边对准萝卜，另一条边顺时针展开。别碰到干草。",
  ], { start: 0, mode: "cover", vegetables, hay }, [start, width], (a, w) => {
    if (hay.some(h => wet(h, a, w))) return "水喷到了干草上，试试转动喷头。";
    if (vegetables.some(v => !wet(v, a, w))) return "还有萝卜没浇到，看看水幕的两条边。";
    if (w !== width) return narrowest ? "都浇到了！再试试更窄的水幕。" : "都浇到了，再对照题目检查角度。";
    return "";
  });
}

// The top row of the tapping pad is the back of the room. From the right,
// the nearest row appears on the left. Columns in a projection hide each
// other, so the outline is a maximum along each viewing ray, not a sum.
export function profiles({ cols, rows }: StackPlan, heights: number[]) {
  const front = Array<number>(cols).fill(0);
  const right = Array<number>(rows).fill(0);
  heights.forEach((height, i) => {
    const x = i % cols;
    const side = rows - 1 - Math.floor(i / cols);
    front[x] = Math.max(front[x]!, height);
    right[side] = Math.max(right[side]!, height);
  });
  return { front, right };
}
const total = (heights: number[]) => heights.reduce((n, h) => n + h, 0);
const match = (a: number[], b: number[]) => a.every((h, i) => h === b[i]);

function crates(
  [title, prompt, action, hint]: Text,
  plan: StackPlan,
  solution: number[],
  test: (heights: number[]) => string,
  numberLabel?: string,
): SpaceJob {
  const count = plan.cols * plan.rows;
  return {
    kind: "barn", title, prompt, action, hint, plan, numberLabel,
    initial: { values: Array<number>(count).fill(0) },
    example: { values: solution, number: numberLabel ? String(total(solution)) : "" },
    check({ values, number }: Draft) {
      if (values.length !== count || values.some(h => !Number.isInteger(h) || h < 0 || h > 3)) {
        return "请在货位上搭箱子，每格最多 3 箱。";
      }
      const error = test(values);
      if (error) return error;
      return numberLabel && (!/^\d{1,2}$/.test(number) || Number(number) !== total(values))
        ? "箱子摆好了。再数一数，别漏掉挡在后面的箱子。" : "";
    },
  };
}

function barnJob(level: number, step: number): SpaceJob {
  const tap = "点俯视图叠箱子。每格叠到 3 箱后再点清空。";
  if (level === 0) {
    const [cols, rows, solution, prompt, hint] = ([
      [1, 1, [3], "Build a stack of 3 crates.", "每点一下，箱子就往上多一层。"],
      [3, 1, [3, 2, 1], "Stack 3, 2 and 1 crates from left to right.", "站在蓝边这一侧看，左边最高。"],
      [2, 2, [2, 2, 1, 1], "Put 1 crate on each front square and 2 on each back square.", "俯视图下方的蓝边是正面，靠近蓝边的是前排。"],
    ] satisfies [number, number, number[], string, string][])[step]!;
    return crates(["码菜箱", prompt, tap, hint], { cols, rows }, solution,
      h => match(solution, h) ? "" : "对照题目，检查每个货位的高度。");
  }
  if (level === 1) {
    const [cols, rows, layers] = [[3, 2, 1], [2, 2, 2], [3, 2, 3]][step]! as [number, number, number];
    return crates(["装满仓库", `Fill the floor with ${layers} full ${layers === 1 ? "layer" : "layers"} of crates. How many crates in all?`,
      "点俯视图叠满每一层，再填总箱数。", "先数一层有几排，每排几箱，再乘层数。"],
    { cols, rows }, Array<number>(cols * rows).fill(layers),
    h => h.every(n => n === layers) ? "" : "每个货位都要一样高，检查有没有空位或多叠。", "总箱数");
  }
  if (level === 2) {
    const [plan, solution, prompt, hint] = ([
      [{ cols: 3, rows: 2, front: [1, 3, 2] }, [1, 3, 2, 0, 0, 0],
        "Build stacks to match the front view.", "从蓝边看，每一列只能看到最高的箱子堆。"],
      [{ cols: 2, rows: 3, right: [2, 1, 3] }, [3, 0, 1, 0, 2, 0],
        "Match the right view. The front row is on the left.", "从橙边看，前排在左，后排在右。"],
      [{ cols: 3, rows: 2, front: [1, 3, 2], right: [3, 2] }, [0, 0, 2, 1, 3, 0],
        "Build one stack on each of 3 squares. Match both views.", "最高的一摞要同时对准两幅图里最高的位置。"],
    ] satisfies [StackPlan, number[], string, string][])[step]!;
    return crates(["照图堆箱", prompt, "点俯视图，摆出和目标图一致的轮廓。", hint], plan, solution, h =>
      viewCheck(plan, h) || (step === 2 && h.filter(Boolean).length !== 3 ? "这次只用 3 个货位。" : ""));
  }
  if (level === 3) {
    const solution = [[2, 1, 1, 2], [2, 2, 1, 2], [2, 2, 2, 2]][step]!;
    const plan = { cols: 2, rows: 2, front: [2, 2], right: [2, 2] };
    return crates(["变换堆法", `Use exactly ${6 + step} crates. Cover all 4 squares and match both views.`,
      "每格至少 1 箱，两个方向都要看起来一样高。",
      ["先铺满底层，再试试把上层两箱放在对角。", "第二层可以空出一个角。", "每个方向都只有两层高。"][step]!,
    ], plan, solution, h => viewCheck(plan, h) || (h.includes(0) ? "每个货位都要有箱子。" :
      total(h) !== 6 + step ? `两个方向都对了，现在用了 ${total(h)} 箱。再检查总数。` : ""));
  }
  const [front, right, solution] = ([
    [[2, 2], [2, 2], [2, 0, 0, 2]],
    [[1, 3, 2], [3, 2], [0, 0, 2, 1, 3, 0]],
    [[1, 3, 2], [3, 2], [1, 2, 2, 1, 3, 2]],
  ] satisfies [number[], number[], number[]][])[step]!;
  const plan = { cols: front.length, rows: right.length, front, right };
  const fewest = step !== 2;
  return crates([fewest ? "最少几箱" : "最多几箱",
    `Match both views with the ${fewest ? "fewest" : "most"} crates possible. How many crates?`,
    "可以留空。摆好后，填出总箱数。", fewest ? "一摞箱子可以同时出现在两幅图里。试试去掉被挡住的箱子。"
      : "每个货位叠多高，要看两个方向允许的高度中较低的那个。"],
  plan, solution, h => viewCheck(plan, h) || (total(h) !== total(solution)
    ? `两个方向都对了，还可以${fewest ? "减少" : "增加"}箱子。` : ""), "总箱数");
}

function viewCheck(plan: StackPlan, heights: number[]) {
  const { front, right } = profiles(plan, heights);
  if (plan.front && !match(plan.front, front)) return "从蓝边向里看，各列的最高处和正面图还不同。";
  if (plan.right && !match(plan.right, right)) return "从橙边向里看，检查每排的最高处。前排在左。";
  return "";
}

export function spaceJob(zone: "water" | "barn", level: number, step: number): SpaceJob {
  return zone === "water" ? waterJob(level, step) : barnJob(level, step);
}
