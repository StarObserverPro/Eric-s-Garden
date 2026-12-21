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

// Bearings stay in world coordinates when a child turns the camera.
const compass = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
const bearingHints = [
  "N 指向北。", "东北在北和东的正中间。", "N 是北，E 是东。", "东南在东和南的正中间。",
  "S 是南，和北正好相对。", "西南在南和西的正中间。", "W 是西，和东正好相对。", "西北在西和北的正中间。",
];

function aim(step: number) {
  // The first eight stops put one carrot on each of the eight compass
  // points in turn. Then choose the named carrot from a pair.
  const [start, target, other] = ([
    [0, 2], [4, 6], [6, 1], [2, 0], [7, 4], [0, 3], [3, 5], [4, 7],
    [5, 0, 4], [0, 4, 1], [7, 2, 6], [3, 6, 2], [4, 1, 7], [6, 3, 5], [2, 7, 3],
  ] satisfies [number, number, number?][])[step]!;
  const direction = compass[target]!;
  const choices = other !== undefined;
  const vegetables = choices ? [target, other] : [target];
  const hay = [2, -1, -2].map(d => turn(target + d)).filter(h => h !== other).slice(0, 2);
  return sprinkler([
    "浇萝卜", choices ? `Water only the carrot to the ${direction}.` : `Point the sprinkler ${direction} to water the carrot.`,
    choices ? "看方向，选中题目里说的那棵萝卜。" : "点方向盘，或按左右转，把水喷到萝卜上。",
    step === 1 ? "地图上北下南，西边在左手。" : bearingHints[target]!,
  ], { start, mode: "aim", vegetables, hay }, [target, 0],
  a => a === target ? "" : a === other ? "浇到另一棵了。再看一下方向。" : "萝卜还没喝到水。让水柱对准它。");
}

function rotate(step: number) {
  const [start, delta, prompt, hint] = ([
    [6, 2, "Turn the sprinkler clockwise a quarter turn.", "一整圈有 8 格。顺着时钟走四分之一圈。"],
    [1, 4, "Turn the sprinkler half a turn.", "半圈后，水柱正好指向起点的对面。"],
    [2, -3, "Turn the sprinkler 135 degrees counterclockwise.", "逆时针转，每格 45°。先算算要转几格。"],
    [7, 1, "Turn clockwise 1 step.", "沿着时针走的方向，跨过一格。"],
    [0, -1, "Turn counterclockwise 1 step.", "和时针转的方向相反。"],
    [3, -2, "Turn a quarter turn counterclockwise.", "从虚线起，逆时针数一圈的四分之一。"],
    [5, 3, "Turn clockwise 135 degrees.", "先转一个直角，再多走一格。"],
    [4, 2, "Turn clockwise 90 degrees.", "顺时针转，直角里有几个 45°？"],
    [7, -4, "Turn 180 degrees from the dotted line.", "从虚线起，转出一个平角。"],
    [1, -2, "Turn counterclockwise 90 degrees.", "从虚线开始，往时针相反的方向转一个直角。"],
    [0, 3, "Turn clockwise 3 steps.", "先找起点，再沿时针方向数三格。"],
    [4, -1, "Turn 45 degrees counterclockwise.", "逆时针转，每格是 45°。"],
    [2, 6, "Turn clockwise three quarters of a turn.", "先算四分之一圈有几格，再数三次。"],
    [6, -3, "Turn 3 steps counterclockwise.", "从虚线起，逆时针走三格。"],
    [5, 1, "Turn clockwise one eighth of a turn.", "方向盘的一整圈分成了八等份。"],
  ] satisfies [number, number, string, string][])[step]!;
  return sprinkler(["转喷头", prompt, "虚线标出起点。每格转 45°。", hint],
    { start, mode: "turn", vegetables: [], hay: [] }, [turn(start + delta), 0],
    a => a === turn(start + delta) ? "" : "从虚线开始，按题目的方向再数一遍。");
}

function angleJob(step: number) {
  const [start, width, prompt, hint] = ([
    [0, 1, "Open the spray to make an acute angle.", "锐角大于 0°，小于 90°。"],
    [6, 2, "Open the spray to make a right angle.", "直角和方格的一角一样大。"],
    [1, 3, "Open the spray to make an obtuse angle.", "钝角比直角大，比平角小。"],
    [2, 4, "Open the spray to make a straight angle.", "平角的两条边在一条直线上，方向相反。"],
    [4, 1, "Make a 45-degree angle.", "一整圈有 8 格，每格 45°。"],
    [3, 2, "Open the spray to 90 degrees.", "每格 45°。数一数，几格是 90°？"],
    [7, 3, "Make a 135-degree angle.", "先张到直角，再走一格。"],
    [5, 4, "Open the spray to 180 degrees.", "从起点张到正对面。"],
    [1, 1, "Make half of a right angle.", "把直角的度数分成相等的两份。"],
    [7, 2, "Spray a quarter of the circle.", "一圈有 8 格，分成相同的四份。"],
    [6, 3, "Make an angle 45 degrees wider than a right angle.", "先找到直角，再多张开一格。"],
    [0, 4, "Spray half of the circle.", "沿圆周从起点张开半圈。"],
    [5, 1, "Spray from southwest to west.", "从西南出发，顺时针张到西。"],
    [2, 2, "Spray from east to south.", "先找东，再顺时针张到南。"],
    [4, 3, "Spray from south to northwest.", "先找南，再顺时针张到西北。"],
  ] satisfies [number, number, string, string][])[step]!;
  return sprinkler(["调水幕", prompt, "调宽或收窄水幕，观察两条边组成的角。", hint],
    { start, mode: "angle", vegetables: [], hay: [] }, [start, width],
    (_, w) => w === width ? "" : !w ? "先张开喷头，试试不同的角度。" :
      `现在是 ${w * 45}°，再${w < width ? "张开" : "收窄"}一点。`);
}

// The first bearing and span give one possible solution. A fixed spray may
// have several safe bearings. For a narrowest spray the outermost carrots
// sit on its two boundaries, at most a half turn apart.
type Layout = [vegetables: number[], hay: number[], bearing: number, width: number];
const fixedSprays: Layout[] = [
  [[2, 4], [1, 5], 2, 2],
  [[3, 4, 6], [1, 7], 3, 3],
  [[1, 5], [2, 4], 5, 4],
  [[5, 6], [3, 7], 5, 1],
  [[7, 0, 1], [5, 2], 7, 2],
  [[4, 5], [1, 7], 3, 2],
  [[2, 3], [4, 7], 1, 2],
  [[6, 0], [2, 5], 6, 3],
  [[0, 3], [4, 5], 0, 3],
  [[1, 2, 4], [0, 6], 1, 3],
  [[1, 3, 5], [6, 7], 1, 4],
  [[5, 7, 0], [3, 4], 5, 4],
  [[4, 5, 7, 0], [1, 3], 4, 4],
  [[1, 2], [3, 6], 1, 1],
  [[0, 2, 3], [5, 6], 7, 4],
];
const narrowSprays: Layout[] = [
  [[7, 0], [3, 6], 7, 1],
  [[6, 7, 1], [2, 4], 6, 3],
  [[0, 1, 3, 4], [5, 7], 0, 4],
  [[2, 3], [1, 6], 2, 1],
  [[5, 6, 7], [1, 4], 5, 2],
  [[3, 5], [2, 7], 3, 2],
  [[1, 3], [4, 6], 1, 2],
  [[4, 7], [2, 3], 4, 3],
  [[7, 1, 2], [4, 6], 7, 3],
  [[2, 3, 4, 5], [1, 6], 2, 3],
  [[3, 4, 5, 6, 7], [1, 2], 3, 4],
  [[2, 4, 6], [0, 7], 2, 4],
  [[1, 5], [6, 7], 1, 4],
  [[6, 0, 1, 2], [3, 5], 6, 4],
  [[4, 5, 6, 0], [1, 2], 4, 4],
];

function waterJob(level: number, step: number): SpaceJob {
  if (level === 0) return aim(step);
  if (level === 1) return rotate(step);
  if (level === 2) return angleJob(step);
  const narrowest = level === 4;
  const [crops, bales, start, width] = (narrowest ? narrowSprays : fixedSprays)[step]!;
  const vegetables = [...crops], hay = [...bales];
  const prompt = step < 3
    ? narrowest ? "Use the narrowest spray that waters every carrot and keeps the hay dry."
      : `Use a ${width * 45}-degree spray to water all the carrots. Keep the hay dry.`
    : narrowest ? `Water all ${vegetables.length} carrots with the smallest angle. Keep the hay dry.`
      : `Water ${vegetables.length} carrots with a ${width * 45}-degree spray. Keep the hay dry.`;
  return sprinkler([
    narrowest ? "省水浇菜" : "避开干草", prompt,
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
  initial?: number[],
): SpaceJob {
  const count = plan.cols * plan.rows;
  return {
    kind: "barn", title, prompt, action, hint, plan, numberLabel,
    initial: { values: initial ?? Array<number>(count).fill(0) },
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

function stackJob(step: number) {
  const [cols, rows, solution, prompt, hint] = ([
    [1, 1, [3], "Build a stack of 3 crates.", "每点一下，箱子就往上多一层。"],
    [3, 1, [3, 2, 1], "Stack 3, 2 and 1 crates from left to right.", "站在蓝边这一侧看，左边最高。"],
    [2, 2, [2, 2, 1, 1], "Put 1 crate on each front square and 2 on each back square.", "俯视图下方的蓝边是正面，靠近蓝边的是前排。"],
    [2, 1, [1, 2], "Put 1 crate on the left and 2 on the right.", "从蓝边看，右边高一层。"],
    [2, 1, [3, 1], "Put 3 crates on the left and 1 on the right.", "看俯视图，最左边那格堆得高。"],
    [1, 2, [3, 2], "Stack 2 crates in front and 3 in back.", "蓝边在前，远离蓝边的那格在后。"],
    [1, 2, [1, 3], "Stack 3 crates in front and 1 in back.", "靠近蓝边的那格最高。"],
    [3, 1, [1, 2, 3], "Build steps from left to right. Start at 1 and go up by 1.", "从左边开始，每次多一箱。"],
    [3, 1, [1, 3, 1], "Put 3 crates in the middle and 1 at each end.", "两边一样高，中间高两层。"],
    [3, 1, [2, 0, 2], "Stack 2 crates at each end. Leave the middle empty.", "最左和最右各放两箱。"],
    [2, 2, [1, 1, 3, 3], "Put 3 crates on each front square and 1 on each back square.", "前排靠近蓝边。后排只铺一层。"],
    [2, 2, [1, 2, 1, 2], "Put 1 crate on each left square and 2 on each right square.", "俯视图右边一列靠近橙边。"],
    [2, 2, [3, 1, 3, 1], "Put 3 crates on each left square and 1 on each right square.", "两排的摆法一样。每排都是左高右低。"],
    [2, 2, [0, 2, 2, 0], "Stack 2 crates at front left and 2 at back right. Use only 4.", "找靠蓝边的左角，再找和它相对的角。"],
    [2, 2, [1, 0, 0, 3], "Put 1 crate at back left and 3 at front right. Use only 4.", "蓝边和橙边相遇的地方是右前角。"],
  ] satisfies [number, number, number[], string, string][])[step]!;
  return crates(["码菜箱", prompt, "点俯视图叠箱子。每格叠到 3 箱后再点清空。", hint], { cols, rows }, solution,
    h => match(solution, h) ? "" : "对照题目，检查每个货位的高度。");
}

function fillJob(step: number) {
  // Late tasks start with a partly filled warehouse. Count all the crates,
  // including the ones already on the pallet.
  const [cols, rows, layers, placed] = ([
    [3, 2, 1], [2, 2, 2], [3, 2, 3], [2, 1, 2], [3, 1, 2], [1, 2, 3],
    [2, 2, 1], [2, 3, 1], [2, 1, 3], [3, 1, 3, [1, 2, 1]], [1, 3, 2, [1, 0, 1]],
    [2, 2, 3, [2, 1, 1, 2]], [3, 2, 2, [1, 2, 1, 0, 1, 0]],
    [2, 3, 2, [1, 1, 2, 2, 0, 0]], [2, 3, 3, [2, 2, 1, 2, 2, 1]],
  ] satisfies [number, number, number, number[]?][])[step]!;
  const prompt = placed ? `Finish ${layers} full layers. How many crates in all?`
    : `Fill the floor with ${layers} full ${layers === 1 ? "layer" : "layers"} of crates. How many crates in all?`;
  return crates(["装满仓库", prompt,
    placed ? "把每格补到指定层数，填上总箱数。" : "点俯视图叠满每一层，再填总箱数。",
    placed ? "原有的箱子也要数进去。每层装满后，箱数都一样。" : "先数一层有几排，每排几箱，再乘层数。"],
  { cols, rows }, Array<number>(cols * rows).fill(layers),
  h => h.every(n => n === layers) ? "" : "每个货位都要一样高，检查有没有空位或多叠。", "总箱数", placed);
}

function silhouetteJob(step: number) {
  const [cols, solution, view] = ([
    [3, [1, 3, 2, 0, 0, 0], "front"],
    [2, [3, 0, 1, 0, 2, 0], "right"],
    [3, [0, 0, 2, 1, 3, 0], "both"],
    [2, [1, 0, 0, 2], "front"],
    [2, [1, 0, 0, 3], "right"],
    [3, [2, 0, 0, 0, 0, 2], "front"],
    [2, [2, 0, 0, 0, 0, 3], "right"],
    [3, [0, 2, 0, 1, 0, 3], "front"],
    [2, [0, 1, 0, 3, 2, 0], "right"],
    [2, [2, 0, 0, 1], "both"],
    [2, [0, 3, 2, 0], "both"],
    [2, [3, 0, 0, 2, 0, 1], "both"],
    [3, [0, 1, 0, 3, 0, 2], "both"],
    [3, [2, 0, 2, 0, 3, 0], "both"],
    [2, [3, 0, 0, 2, 2, 1], "both"],
  ] satisfies [number, number[], "front" | "right" | "both"][])[step]!;
  const plan: StackPlan = { cols, rows: solution.length / cols };
  const target = profiles(plan, solution);
  if (view !== "right") plan.front = target.front;
  if (view !== "front") plan.right = target.right;
  const used = solution.filter(Boolean).length;
  const prompt = view === "front" ? "Build stacks to match the front view."
    : view === "right" ? "Match the right view. The front row is on the left."
      : `Build one stack on each of ${used} squares. Match both views.`;
  const hint = view === "front" ? "从蓝边看，每一列只能看到最高的箱子堆。"
    : view === "right" ? "从橙边看，前排在左，后排在右。"
      : "最高的一摞要同时对准两幅图里最高的位置。";
  return crates(["照图堆箱", prompt, "点俯视图，摆出和目标图一致的轮廓。", hint], plan, solution, h =>
    viewCheck(plan, h) || (view === "both" && h.filter(Boolean).length !== used ? `这次只用 ${used} 个货位。` : ""));
}

function rebuildJob(step: number) {
  const [cols, solution] = ([
    [2, [2, 1, 1, 2]], [2, [2, 2, 1, 2]], [2, [2, 2, 2, 2]],
    [2, [1, 2, 1, 1]], [2, [2, 1, 2, 1]], [2, [1, 1, 3, 2]],
    [2, [3, 1, 1, 3]], [2, [3, 2, 1, 3]], [2, [2, 2, 3, 2]],
    [3, [1, 2, 1, 2, 1, 1]], [2, [2, 1, 1, 1, 1, 3]],
    [3, [1, 1, 2, 1, 3, 2]], [2, [2, 3, 1, 1, 2, 2]],
    [3, [1, 2, 3, 3, 2, 1]], [3, [2, 3, 2, 2, 1, 3]],
  ] satisfies [number, number[]][])[step]!;
  const shape = { cols, rows: solution.length / cols };
  const plan = { ...shape, ...profiles(shape, solution) };
  const count = total(solution);
  return crates(["变换堆法", `Use exactly ${count} crates. Cover all ${solution.length} squares and match both views.`,
    step < 3 ? "每格至少 1 箱，两个方向都要看起来一样高。" : "每格至少 1 箱，核对正面和右侧的图。",
    ["先铺满底层，再试试把上层两箱放在对角。", "第二层可以空出一个角。", "每个方向都只有两层高。"][step]
      ?? "先在每格放一箱，再对照两幅图找最高的那一摞。"],
  plan, solution, h => viewCheck(plan, h) || (h.includes(0) ? "每个货位都要有箱子。" :
    total(h) !== count ? `两个方向都对了，现在用了 ${total(h)} 箱。再检查总数。` : ""));
}

// For each given pair of views the sparse layout uses as few crates as
// possible. For the matching maximum, fill each slot to the lower of its
// two visible outlines, accounting for the reversed row order on the pad.
function extremeJob(step: number) {
  const [cols, sparse, fewest] = ([
    [2, [2, 0, 0, 2], true],
    [3, [0, 0, 2, 1, 3, 0], true], [3, [0, 0, 2, 1, 3, 0], false],
    [2, [1, 0, 0, 2], true], [2, [1, 0, 0, 2], false],
    [2, [0, 3, 3, 0], true], [2, [0, 3, 3, 0], false],
    [3, [2, 0, 2, 0, 1, 0], true], [3, [2, 0, 2, 0, 1, 0], false],
    [2, [0, 2, 3, 0, 0, 1], true], [2, [0, 2, 3, 0, 0, 1], false],
    [2, [2, 0, 0, 1, 2, 0], true], [2, [2, 0, 0, 1, 2, 0], false],
    [3, [0, 2, 1, 3, 0, 0], true], [3, [0, 2, 1, 3, 0, 0], false],
  ] satisfies [number, number[], boolean][])[step]!;
  const shape = { cols, rows: sparse.length / cols };
  const { front, right } = profiles(shape, sparse);
  const solution = fewest ? sparse : sparse.map((_, i) =>
    Math.min(front[i % cols]!, right[shape.rows - 1 - Math.floor(i / cols)]!));
  const count = total(solution);
  const prompt = step < 3 ? `Match both views with the ${fewest ? "fewest" : "most"} crates possible. How many crates?`
    : `Match both views. What is the ${fewest ? "smallest" : "largest"} number of crates you can use?`;
  return crates([fewest ? "最少几箱" : "最多几箱", prompt,
    "可以留空。摆好后，填出总箱数。", fewest ? "一摞箱子可以同时出现在两幅图里。试试去掉被挡住的箱子。"
      : "每个货位叠多高，要看两个方向允许的高度中较低的那个。"],
  { ...shape, front, right }, solution, h => viewCheck({ ...shape, front, right }, h) || (total(h) !== count
    ? `两个方向都对了，还可以${fewest ? "减少" : "增加"}箱子。` : ""), "总箱数");
}

function barnJob(level: number, step: number): SpaceJob {
  return [stackJob, fillJob, silhouetteJob, rebuildJob, extremeJob][level]!(step);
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
