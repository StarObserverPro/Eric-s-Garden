import type { Draft, Grid, Job, JobMaker, Point } from "./geometry";

// All transforms act on the centers of unit squares. In screen coordinates
// x increases to the right and y increases downwards.
type Transform = "leftRight" | "topBottom" | "diagonal" | "otherDiagonal" | "half" | "quarter";
function transform(i: number, w: number, h: number, kind: Transform) {
  const x = i % w, y = Math.floor(i / w);
  switch (kind) {
    case "leftRight": return y * w + (w - 1 - x);
    case "topBottom": return (h - 1 - y) * w + x;
    case "half": return w * h - 1 - i;
    // These three transforms are only used on square boards.
    case "diagonal": return x * w + y;
    case "otherDiagonal": return (w - 1 - x) * w + (w - 1 - y);
    case "quarter": return x * w + (w - 1 - y);
  }
}

// Close the design under the specified symmetries. A flower on an axis
// belongs to its own reflection and must not be counted twice.
function complete(given: number[], w: number, h: number, transforms: Transform[]) {
  const design = new Set(given);
  for (const i of design)
    for (const t of transforms) design.add(transform(i, w, h, t));
  return [...design].filter(i => !given.includes(i));
}

function same(a: number[], b: number[]) {
  return a.length === b.length && a.every(i => b.includes(i));
}

function footprint(points: Point[], w: number, x = 0, y = 0) {
  return points.map(([u, v]) => (y + v) * w + x + u);
}

function coordinates(cells: number[], w: number): Point[] {
  return cells.map(i => [i % w, Math.floor(i / w)]);
}

// The preview and grader use the same convention. First reflect the original
// tray from left to right, then turn it clockwise in quarter turns.
export function orientPiece(piece: Point[], rotation = 0, flipped = false): Point[] {
  const points = piece.map<Point>(([x, y]) => {
    if (flipped) x = -x;
    for (let k = 0; k < ((rotation % 4) + 4) % 4; k++) [x, y] = [-y, x];
    return [x, y];
  });
  const minX = Math.min(...points.map(p => p[0]));
  const minY = Math.min(...points.map(p => p[1]));
  return points.map(([x, y]) => [x - minX, y - minY]);
}

function matches(piece: Point[], cells: number[], w: number) {
  // Compare offsets, not flattened indices. An overhanging tray may otherwise
  // wrap to the next row and look like a valid placement.
  const shape = orientPiece(coordinates(cells, w));
  return piece.length === shape.length &&
    piece.every(([x, y]) => shape.some(([u, v]) => u === x && v === y));
}

type Text = Pick<Job, "title" | "prompt" | "action" | "hint">;
type Count = { label: string; value: number; retry: string };

function task(
  text: Text, grid: Grid, example: Partial<Draft>,
  evaluate: (cells: number[]) => string, count?: Count,
): Job {
  return {
    ...text, grid, numberLabel: count?.label,
    example: count ? { ...example, number: String(count.value) } : example,
    check({ cells, number }) {
      if (!cells.length) return grid.mode === "piece" ? "先把育苗盘放进苗圃。" : "先在空格里种一株试试。";
      if (new Set(cells).size !== cells.length ||
          cells.some(i => !Number.isInteger(i) || i < 0 || i >= grid.cols * grid.rows ||
            grid.fixed?.includes(i) || grid.blocked?.includes(i))) return "每个空格只能种一次，原来的植物要留着。";
      const feedback = evaluate(cells);
      if (feedback) return feedback;
      if (count && (!/^\d+$/.test(number) || Number(number) !== count.value)) return count.retry;
      return "";
    },
  };
}

function total(value: number, object: string): Count {
  return { label: object + "总数", value, retry: "位置都对了。把原来的和新添的合起来数一数。" };
}

// Nursery 1. Free drawings are checked up to translation and rotation.
const lines: (Text & { piece: Point[] })[] = [
  { title: "排成一行", prompt: "Plant 3 seedlings in a straight row or column with no gaps.",
    action: "点空格种苗，横着或竖着排。", hint: "让每棵苗都挨着下一棵，中间不留空。",
    piece: [[0,0],[1,0],[2,0]] },
  { title: "拐个弯", prompt: "Plant 3 seedlings in an L shape.",
    action: "用三棵苗种出一个直角。", hint: "先种两棵挨着的苗，再从一头拐个直角。",
    piece: [[0,0],[0,1],[1,1]] },
  { title: "十字苗床", prompt: "Make a plus sign with 5 seedlings.",
    action: "种出一个加号。", hint: "从中间那棵出发，向上、下、左、右各走一格。",
    piece: [[1,0],[0,1],[1,1],[2,1],[1,2]] },
];

// Small stencils spell out the intended free drawings. A child may build a
// mirror image of an L or a rotated rectangle anywhere on the soil.
function stencil(...rows: string[]): Point[] {
  return rows.flatMap((row,y) => [...row].flatMap<Point>((mark,x) => mark === "#" ? [[x,y]] : []));
}
const sketches: [string, string, string, Point[]][] = [
  ["挨着种", "Plant 2 seedlings in squares that share a side.", "让两格共用一条边，只碰角不行。", stencil("##")],
  ["小正方形", "Make a square with 4 seedlings.", "种两排，每排两棵。", stencil("##","##")],
  ["一列小苗", "Plant 4 seedlings in one straight row or column. Leave no gaps.", "从一端开始，一格挨一格地种。", stencil("####")],
  ["长腿的 L", "Plant 4 seedlings in an L shape.", "连续种三棵，再从一端拐弯种一棵。", stencil("#.","#.","##")],
  ["短腿的 T", "Make a T with 4 seedlings.", "先种一排三棵，在中间那棵下面加一棵。", stencil("###",".#.")],
  ["小花盆", "Make a U with 5 seedlings.", "底下一排三棵，两端各往上添一棵。", stencil("#.#","###")],
  ["小长方形", "Fill a 2 by 3 rectangle with seedlings.", "把两排苗对齐，别漏掉中间的格子。", stencil("###","###")],
  ["一样长的两边", "Make an L with 5 seedlings. Both arms must be the same length.", "从拐角向两个方向各添两棵。", stencil("#..","#..","###")],
  ["长腿的 T", "Make a T with 5 seedlings. Use 3 in each line.", "从横排的中间那棵往下再种两棵。", stencil("###",".#.",".#.")],
  ["两排手拉手", "Make an H with 7 seedlings.", "两边各一列三棵，中间用一棵连起来。", stencil("#.#","###","#.#")],
  ["空心方框", "Plant a square frame with 8 seedlings. Leave the center empty.", "围一圈，每条边有三棵，角上的苗只种一次。", stencil("###","#.#","###")],
  ["大正方形", "Fill a square with 9 seedlings.", "先种三棵，再种两排一样长的。", stencil("###","###","###")],
];

function drawTray(step: number) {
  if (step>=3) {
    const [title,prompt,hint,piece]=sketches[step-3]!;
    return task({title,prompt,hint,action:"点空格种苗，种错了再点一下。"},
      {mode:"paint",cols:5,rows:4}, {cells:footprint(piece,5,1,1)}, cells=>{
        if (cells.length!==piece.length) return `种了 ${cells.length} 棵，需要 ${piece.length} 棵。`;
        return [0,1,2,3].some(k=>matches(orientPiece(piece,k),cells,5) ||
          matches(orientPiece(piece,k,true),cells,5)) ? "" : hint;
      });
  }
  const {piece, ...text} = lines[step]!;
  return task(text, { mode: "paint", cols: 5, rows: 4 }, { cells: footprint(piece, 5, 1, 1) }, cells => {
    if (cells.length !== piece.length) return `现在种了 ${cells.length} 棵，需要 ${piece.length} 棵。`;
    return [0,1,2,3].some(k => matches(orientPiece(piece, k), cells, 5)) ? "" : text.hint;
  });
}

// Nursery 2. Copy rather than move the original so both positions are visible.
const slides: (Text & { fixed: number[]; dx: number; dy: number })[] = [
  { title: "向右平移", prompt: "Plant a copy of the pair 3 squares to the right.",
    action: "在右边种出同样的一对苗。", hint: "从每棵苗右侧的第一格开始数，向右走三格。",
    fixed: [6,12], dx: 3, dy: 0 },
  { title: "向下平移", prompt: "Copy the L shape 3 squares down.",
    action: "在下面再种一个同方向的 L 形。", hint: "从拐角向下数三格，新的拐角就种在那里。",
    fixed: [1,7,8], dx: 0, dy: 3 },
  { title: "换排育苗", prompt: "Copy the tray 3 squares right and 2 up. How many seedlings are there now?",
    action: "先向右再向上，种好后数两盘苗。", hint: "挑一棵苗，先向右数三格，再向上数两格。其他苗也这样走。",
    fixed: [18,19,25,26], dx: 3, dy: -2 },
];

// The signs are in board coordinates. Keep the original bed and its
// translated copy separate, even when the shift runs along two axes.
const shifts: [number[], number, number][] = [
  [[4,10],-2,0], [[18,19,20],0,-2], [[0,1,6],2,1],
  [[8,9,14],0,2], [[7,8,13,14],3,0], [[23,28,29],-3,-2],
  [[0,6,7,12],4,0], [[16,21,22,23],0,-2], [[12,13,19],2,-2],
  [[3,4,10,11],-3,0], [[2,7,8,9],0,3], [[4,5,9,10],-2,3],
];
function shiftedTray(step:number) {
  const [fixed,dx,dy]=shifts[step-3]!;
  const h=dx>0 ? "right" : "left", v=dy>0 ? "down" : "up";
  const by=(n:number,dir:string)=> n && `${Math.abs(n)} ${Math.abs(n)===1?"square":"squares"} ${dir}`;
  const move=[by(dx,h),by(dy,v)].filter(Boolean);
  const direction=[dx && `向${dx>0?"右":"左"}数 ${Math.abs(dx)} 格`,dy && `向${dy>0?"下":"上"}数 ${Math.abs(dy)} 格`].filter(Boolean);
  const question=step%3===2 ? " How many seedlings in all?" : "";
  return {
    title:dx && dy ? "拐弯平移" : dx ? "横着移" : "竖着移",
    prompt:`Copy the seedlings ${move.join(" and ")}.${question}`,
    action:question ? "平移种一份，再数两份一共多少棵。" : "照着原样再种一份，不转方向。",
    hint:`从每棵苗旁的第一格开始，${direction.join("，再")}。`, fixed,dx,dy,
  };
}

function slide(step: number) {
  const { fixed, dx, dy, ...text } = step<3 ? slides[step]! : shiftedTray(step);
  const target = fixed.map(i => i + dy * 6 + dx);
  return task(text, { mode: "paint", cols: 6, rows: 5, fixed }, { cells: target }, cells => {
    if (cells.length !== fixed.length) return "新种的苗和原来的苗要一样多。";
    if (!matches(orientPiece(coordinates(fixed, 6)), cells, 6)) return "平移时，苗盘的形状和朝向都不变。";
    return same(cells, target) ? "" : text.hint;
  }, step%3 === 2 ? total(2 * fixed.length, "菜苗") : undefined);
}

const elbow: Point[] = [[0,0],[0,1],[0,2],[1,2]];
const stair: Point[] = [[1,0],[2,0],[0,1],[1,1]];
const twig: Point[] = [[1,0],[2,0],[0,1],[1,1],[1,2]];

// Nursery 3 and 4. Every shape in the second group needs a reflection.
// A dashed outline indicates a destination, never an extra plant.
const fits: (Text & { piece: Point[]; rotation: number; flipped: boolean })[] = [
  { title: "转动长苗盘", prompt: "Turn the long tray to fit the tall space.",
    action: "转一转苗盘，再对准虚线放下。", hint: "长边现在横着，转四分之一圈试试。",
    piece: [[0,0],[1,0],[2,0]], rotation: 1, flipped: false },
  { title: "倒过来的苗盘", prompt: "Turn the T-shaped tray to match the outline.",
    action: "把 T 形苗盘放进虚线框。", hint: "看 T 的短腿，怎样能让它朝向相反的一边？",
    piece: [[0,0],[1,0],[2,0],[1,1]], rotation: 2, flipped: false },
  { title: "找准拐角", prompt: "Fit the L-shaped tray. How many quarter turns make one full turn?",
    action: "转动苗盘放好，再算转一整圈要几次。", hint: "每次转四分之一圈。数数要转几次，长边和短边才会回到起初的方向。",
    piece: elbow, rotation: 3, flipped: false },
  { title: "苗盘翻面", prompt: "Flip the tray to fit the new corner.",
    action: "左右翻面，让短边伸向另一侧。", hint: "看看图里最下面一格凸在哪一边。",
    piece: elbow, rotation: 0, flipped: true },
  { title: "翻转小台阶", prompt: "Fit the steps into the outline. You can turn and flip the tray.",
    action: "让台阶的两端都落在虚线里。", hint: "先翻面，再把苗盘竖起来，看看上面一段向哪边错开。",
    piece: stair, rotation: 1, flipped: true },
  { title: "树枝苗盘", prompt: "Fit the branch into its new space. How many squares does it cover?",
    action: "把苗盘放进虚线，再数它占了多少格。", hint: "留意伸出来的短枝。转不进去时，试试翻面。",
    piece: twig, rotation: 3, flipped: true },
];

const trays = {
  corner:stencil("#.","##"), T:stencil("###",".#."), cup:stencil("#.#","###"),
  V:stencil("#..","#..","###"), L:elbow, steps:stair, branch:twig,
  P:stencil("##","##","#."), zigzag:stencil("##.",".#.",".##"),
};
type Tray = keyof typeof trays;
// Each target has one valid placement. Quarter-turn counts are asked
// only for pieces with no rotational symmetry.
const turns: [Tray, number, number, number][] = [
  ["corner",1,0,2], ["cup",2,2,0], ["T",3,1,1],
  ["V",2,0,1], ["P",1,1,3], ["L",2,3,1],
  ["branch",1,2,1], ["T",1,0,2], ["corner",3,2,2],
  ["L",1,1,0], ["cup",3,2,1], ["V",1,1,2],
];
const mirrors: [Tray, number, number, number][] = [
  ["steps",0,0,1], ["P",0,3,1], ["zigzag",1,0,2],
  ["branch",0,2,1], ["L",1,1,0], ["P",2,2,2],
  ["zigzag",0,1,1], ["branch",2,0,2], ["L",3,2,3],
  ["P",3,0,1], ["steps",1,2,0], ["branch",1,1,0],
];

function newFit(step:number, flipped:boolean) {
  const [name,rotation,x,y]=(flipped?mirrors:turns)[step-3]!;
  const extra=step%3===2;
  const piece=trays[name];
  const turned=orientPiece(piece,rotation,flipped);
  const width=Math.max(...turned.map(([u])=>u))+1;
  const askTurns=extra && !flipped && step%2===1;
  const askWidth=extra && !askTurns && step%2===0;
  const ask=askTurns ? " How many clockwise quarter turns?" : askWidth ?
    " How many columns does it touch?" : extra ? " How many squares does it cover?" : "";
  const count:Count|undefined = !extra ? undefined :
    askTurns ? { label:"最少几次", value:rotation, retry:"从最初的方向开始数，每按一次转四分之一圈。" } :
    askWidth ? { label:"占几列", value:width, retry:"沿横排看一看，有几列放了苗盘的格子？" } :
      { label:"占地格数", value:piece.length, retry:"数数盘里有几棵苗，缺口不算。" };
  const instruction=flipped ? rotation ? "Flip and turn" : "Flip" : "Turn";
  const action=askTurns ? "顺时针转到虚线里，填最少次数。" :
    askWidth ? "放进虚线框，再数苗盘占了几列。" :
    extra ? "把苗盘摆好，再数它占了几格。" :
    flipped ? "试试左右翻面，让凸出的角对上虚线。" : "转动苗盘，把每棵苗都放进虚线。";
  return { piece,rotation,flipped,x,y,count, title:flipped?"镜子里的苗盘":"转动苗盘",
    prompt:`${instruction} the tray to fit the outline.${ask}`,
    action,hint:flipped ? "先翻面，找出凸出的一角。转动时，盯着这个角看。" :
      "先找一个凸出的角，看看它转到哪里才能对齐。" };
}

function fit(level:number, step:number) {
  const index=(level-2)*3+step;
  const spec=step<3 ? {...fits[index]!, x:1, y:1, count:undefined} : newFit(step,level===3);
  const { piece, rotation, flipped, x, y, count:question, ...text } = spec;
  const turned = orientPiece(piece, rotation, flipped);
  const cells = footprint(turned, 5, x, y);
  const count = step>=3 ? question : index === 2
    ? { label: "转一整圈的次数", value: 4, retry: "苗盘放对了。每次转四分之一圈，几次能转满一整圈？" }
    : index === 5
      ? { label: "占地格数", value: piece.length, retry: "方向正确。只数苗盘占到的格子，别把缺口算进去。" }
      : undefined;
  return task(text, { mode: "piece", piece, flip: flipped, cols: 5, rows: 5, target: cells },
    { cells, rotation, flipped }, placed => {
      if (same(placed, cells)) return "";
      if (matches(turned, placed, 5)) return "朝向对了，平移到虚线里就好。";
      if (flipped && [0,1,2,3].some(k => matches(orientPiece(piece, k), placed, 5)))
        return "这个苗盘还要翻个面。";
      return "再转一转，让长边和短边都对齐。";
    }, count);
}

// Nursery 5. The target outline is gone. Accept any whole rectangle of
// the requested size that contains the old plants and the new tray.
const beds: (Text & {
  fixed: number[]; piece: Point[]; width: number; height: number;
  x: number; y: number; rotation: number; flipped: boolean;
})[] = [
  { title: "加一排苗", prompt: "Make a rectangle 3 squares wide and 2 tall. Keep all the old plants.",
    action: "把两盘苗拼成长方形。", hint: "原来的一排有三棵。它的上面和下面都有地方。",
    fixed: [11,12,13], piece: [[0,0],[0,1],[0,2]], width: 3, height: 2,
    x: 1, y: 1, rotation: 1, flipped: false },
  { title: "拼方形苗床", prompt: "Fit the L around the old plants to make a 3 by 3 square.",
    action: "用 L 形苗盘补成正方形。", hint: "在原来的苗旁边添一整列，把苗盘的长边放在这里。",
    fixed: [6,7,11,12,16], piece: elbow, width: 3, height: 3,
    x: 2, y: 1, rotation: 0, flipped: true },
  { title: "装满大苗床", prompt: "Make a rectangle 4 squares wide and 3 tall. How many plants fit in it?",
    action: "用这盘苗补齐长方形，再算总株数。", hint: "先找到长方形的四个角，看看里面缺哪一块。",
    fixed: [5,8,10,11,15,16,18], piece: twig, width: 4, height: 3,
    x: 1, y: 1, rotation: 0, flipped: true },
];

// Build from a finished bed and lift out one connected tray. This
// guarantees the opening is reachable with the rotations on the toolbar.
const openings: [Tray, number, number, number, number, number, boolean][] = [
  ["corner",3,2,0,0,0,false], ["T",3,3,0,1,2,false], ["cup",3,2,0,0,2,false],
  ["L",2,4,0,1,2,true], ["steps",3,3,0,0,0,true], ["V",3,3,0,0,1,false],
  ["P",3,3,1,0,2,true], ["corner",4,2,2,0,3,false], ["branch",3,4,0,0,3,false],
  ["T",4,3,1,0,1,false], ["zigzag",3,3,0,0,1,true], ["L",4,4,2,1,0,true],
];
function newBed(step:number) {
  const [name,width,height,col,row,rotation,flipped]=openings[step-3]!;
  const piece=trays[name], originX=step%(6-width), originY=(step+1)%(6-height);
  const x=originX+col, y=originY+row;
  const empty=footprint(orientPiece(piece,rotation,flipped),5,x,y);
  const fixed=Array.from({length:width*height},(_,i)=>
    (Math.floor(i/width)+originY)*5+originX+i%width).filter(i=>!empty.includes(i));
  const shape=width===height ? `a ${width} by ${width} square` : `a rectangle ${width} wide and ${height} tall`;
  const count=step%3===2;
  return {piece,width,height,x,y,rotation,flipped,fixed,
    title:width===height?"补齐正方形":"合成苗床",
    prompt:`Use the tray to make ${shape}.${count?" How many plants in all?":""}`,
    action:count?"把缺口补好，再数所有的苗。":"保留原来的苗，用苗盘补齐四条边。",
    hint:`先找出 ${width} 列、${height} 行的位置，再看苗盘缺口朝哪边。`};
}

function finishBed(step: number) {
  const { fixed, piece, width, height, x, y, rotation, flipped, ...text } = step<3 ? beds[step]! : newBed(step);
  const cells = footprint(orientPiece(piece, rotation, flipped), 5, x, y);
  const flip = step > 0;
  return task(text, { mode: "piece", piece, fixed, flip, cols: 5, rows: 5 },
    {cells, rotation, flipped}, placed => {
      if (![0,1,2,3].some(k => matches(orientPiece(piece, k), placed, 5) ||
          (flip && matches(orientPiece(piece, k, true), placed, 5)))) return "检查一下苗盘的形状。";
      const all = orientPiece(coordinates([...placed, ...fixed], 5));
      return all.every(([u,v]) => u < width && v < height) ? "" : text.hint;
    }, step%3 === 2 ? total(width * height, "菜苗") : undefined);
}

export const nurseryJob: JobMaker = (level, step) => {
  if (level === 0) return drawTray(step);
  if (level === 1) return slide(step);
  if (level < 4) return fit(level, step);
  return finishBed(step);
};

type Pattern = Text & {
  cols: number; rows: number; fixed: number[]; axis: NonNullable<Grid["axis"]>;
  transforms: Transform[]; count?: "all" | "added";
};

const patterns: Pattern[] = [
  { title: "花的倒影", prompt: "Copy each flower to its mirror spot on the right.",
    action: "在右边种花，让两边对折后重合。", hint: "花和它的倒影在同一行，离竖线一样远。",
    cols: 4, rows: 3, fixed: [0,5], axis: "vertical", transforms: ["leftRight"] },
  { title: "向左照镜子", prompt: "Copy the flowers from the right to their mirror spots on the left.",
    action: "看右边的花，在左边补种。", hint: "从中线往右数第几格，就在左边同一行数第几格。",
    cols: 6, rows: 4, fixed: [4,9,10,17,22], axis: "vertical", transforms: ["leftRight"] },
  { title: "竖线上的花", prompt: "Add the missing mirror flowers. How many flowers are there in all?",
    action: "只补缺少的花，再数花朵总数。", hint: "正好长在竖线上的花，对折后还在原地。",
    cols: 5, rows: 5, fixed: [2,6,10,11,12,16,22], axis: "vertical", transforms: ["leftRight"], count: "all" },

  { title: "池塘倒影", prompt: "Plant the reflection below the line.",
    action: "向下对折，把倒影种出来。", hint: "倒影和原来的花在同一列，离横线一样远。",
    cols: 4, rows: 4, fixed: [0,2,5], axis: "horizontal", transforms: ["topBottom"] },
  { title: "倒着开的花", prompt: "Reflect the bottom 2 rows across the line.",
    action: "看下面两行，把上面两行补齐。", hint: "最下面一行的花，倒影落在最上面一行。",
    cols: 5, rows: 4, fixed: [10,11,13,16,17,19], axis: "horizontal", transforms: ["topBottom"] },
  { title: "找回花瓣", prompt: "Fill only the missing reflections. How many flowers did you add?",
    action: "上下两边都找一找，只数新种的花。", hint: "有的花已经成对了。横线上的花自己和自己重合。",
    cols: 5, rows: 5, fixed: [0,3,6,9,12,16,17,23], axis: "horizontal", transforms: ["topBottom"], count: "added" },

  { title: "斜着对折", prompt: "Mirror the flowers across the diagonal line.",
    action: "沿斜线对折，补上另一边的花。", hint: "从左上角看，第 1 行第 2 格的倒影在第 2 行第 1 格。",
    cols: 4, rows: 4, fixed: [1,3,6], axis: "diagonal", transforms: ["diagonal"] },
  { title: "换条斜线", prompt: "The mirror runs from top right to bottom left. Add each reflection.",
    action: "斜线换了方向，再试一次。", hint: "从右上角开始，一边向左数，另一边向下数。",
    cols: 4, rows: 4, fixed: [0,2,4,5,8], axis: "anti", transforms: ["otherDiagonal"] },
  { title: "斜线上的花", prompt: "Add the missing reflections across the diagonal. How many flowers in all?",
    action: "对折补齐花坛，再数总数。", hint: "检查每一对花，斜线上的花只数一次。",
    cols: 5, rows: 5, fixed: [0,2,6,8,9,12,15,19], axis: "diagonal", transforms: ["diagonal"], count: "all" },

  { title: "转半圈", prompt: "For each flower, plant a copy half a turn around the center.",
    action: "绕中心转半圈，种出另一半。", hint: "左上角转到右下角。左右和上下的位置都变了。",
    cols: 4, rows: 4, fixed: [0,1,6], axis: "center", transforms: ["half"] },
  { title: "转动花环", prompt: "Fill the gaps so the flowers match after half a turn. Use as few as you can.",
    action: "只补缺少的花，让花环转半圈还能重合。", hint: "花坛中心的花不会动。有些花已经配好对了。",
    cols: 5, rows: 5, fixed: [1,5,8,12,14,16,20], axis: "center", transforms: ["half"] },
  { title: "花风车", prompt: "Make the garden look the same after a quarter turn. How few flowers can you add?",
    action: "每转四分之一圈都要重合，尽量少种。", hint: "看一朵花转到哪儿，再转第二次、第三次，空着的地方补上。",
    cols: 4, rows: 4, fixed: [0,1,7], axis: "center", transforms: ["quarter"], count: "added" },

  { title: "四角花坛", prompt: "Make the garden symmetric across both lines. Add as few flowers as you can.",
    action: "沿两条线对折都能重合，尽量少种。", hint: "先检查左右，再检查上下。新花也要有倒影。",
    cols: 4, rows: 4, fixed: [0,5], axis: "both", transforms: ["leftRight","topBottom"] },
  { title: "花心与花瓣", prompt: "Mirror the flowers across both lines. How many new flowers do you need?",
    action: "补齐两条线两边的倒影，数数最少要补几朵。", hint: "在两条线交点上的花不用配对。其余的花要分别沿两条线对折。",
    cols: 5, rows: 5, fixed: [2,6,10,12,18], axis: "both", transforms: ["leftRight","topBottom"], count: "added" },
];

type Layout = [cols:number,rows:number,fixed:number[]];
// Reading these designs from the other axis gives an equally small
// horizontal bed. Several pairs are complete, so copying every square
// a second time cannot pass the later challenges.
const reflections: Layout[] = [
  [4,3,[1,4,8]], [4,4,[2,6,11,14]], [5,4,[0,6,7,11,15]],
  [4,4,[0,1,4,10,15]], [6,3,[0,7,8,14]], [5,5,[3,4,9,12,13,23]],
  [6,4,[4,5,9,10,16,23]], [5,5,[1,3,5,12,16,20,24]], [4,5,[0,5,6,9,15,18]],
  [5,4,[0,4,8,10,11,12,18]], [6,5,[0,2,10,12,15,21,24,29]], [5,5,[2,5,6,8,10,12,17,21,23]],
];
const sloping: Layout[] = [
  [4,4,[1,6]], [4,4,[0,1,5]], [4,4,[0,1,3,10]],
  [5,5,[0,5,6,7,10]], [5,5,[5,10,16,23]], [4,4,[0,3,6,10,15]],
  [5,5,[1,5,6,8,14,22]], [5,5,[0,4,7,10,12]], [4,4,[2,4,5,8,11,12]],
  [5,5,[1,2,4,8,10,15]], [5,5,[2,7,8,9,12,16]], [5,5,[0,1,4,8,12,15,16,24]],
];
const spinning: Layout[] = [
  [4,4,[0,6]], [4,4,[2,4,5,8]], [5,5,[0,1,7,12]],
  [4,4,[0,3,4,5,15]], [5,5,[2,5,8,12,18,22]], [5,5,[1,3,7,9,15,19,21]],
  [4,4,[0,3]], [5,5,[2,6,12]], [4,4,[1,7,8,10]],
  [5,5,[1,4,9,20,23]], [4,4,[0,2,5,10,15]], [5,5,[2,5,7,10,12,17,22]],
];
const doubleFold: Layout[] = [
  [4,4,[1,4]], [5,4,[2,5,7]], [4,5,[0,5,8]],
  [4,4,[]], [5,5,[0,7,11,12,17]], [4,4,[0,1,5,10,14]],
  [5,5,[1,3,10,11,13,17,23]], [5,5,[12]], [6,4,[0,5,7,10,15,18,22]],
  [5,5,[0,2,6,9,10,12,18,20]], [5,5,[2,7,11,12,17,21,23]], [6,5,[14,15]],
];

function newPattern(level:number, step:number):Pattern {
  const [cols,rows,fixed]=(level<2?reflections:level===2?sloping:level===3?spinning:doubleFold)[step-3]!;
  const count=([undefined,"added","all"] as const)[step%3];
  const question=count==="all" ? " How many flowers in all?" : count==="added" ? " How many did you add?" : "";
  const measure=count==="all" ? "再数花朵总数。" : count==="added" ? "只数新种的花。" : "";
  const design={cols,rows,fixed,count};
  if (level<2) {
    const vertical=level===0;
    const leftOnly=fixed.every(i=>(i%cols)*2<=cols-1);
    const rightOnly=fixed.every(i=>(i%cols)*2>=cols-1);
    const side=leftOnly ? (vertical?"on the right":"below the line") :
      rightOnly ? (vertical?"on the left":"above the line") : "";
    const instruction=side ? `Plant the reflections ${side}.` : "Add just the missing mirror flowers.";
    return {
      ...design, ...(vertical?{}:{
        cols:rows,rows:cols,fixed:fixed.map(i=>(i%cols)*rows+Math.floor(i/cols)),
      }),
      title:vertical?"左右配对":"上下配对",
      prompt:`${instruction}${question}`,
      action:`沿${vertical?"竖":"横"}线对折，只补缺的花。${measure}`,
      hint:`在同一${vertical?"行":"列"}找，离线一样远的两朵花刚好配对。`,
      axis:vertical?"vertical":"horizontal", transforms:[vertical?"leftRight":"topBottom"],
    };
  }
  if (level===2) {
    const anti=step%2===0;
    return {...design,title:anti?"从右上角对折":"从左上角对折",
      prompt:`Fill the gaps across the diagonal.${question}`,
      action:`沿斜线对折，补上缺少的花。${measure}`,
      hint:`从${anti?"右":"左"}上角开始，横着和竖着数的格数互换。`,
      axis:anti?"anti":"diagonal",transforms:[anti?"otherDiagonal":"diagonal"]};
  }
  if (level===3) {
    const quarter=step>=9;
    return {...design,title:quarter?"风车花瓣":"绕花心转半圈",
      prompt:`Fill the gaps so the flowers match after a ${quarter?"quarter":"half"} turn.${question}`,
      action:`绕中心转${quarter?"四分之一圈":"半圈"}，只补缺的花。${measure}`,
      hint:quarter?"挑一朵花，沿同一个方向连转三次，把路过的空位补上。":
        "看花心对面的格子。左上角的花转半圈会落到右下角。",
      axis:"center",transforms:[quarter?"quarter":"half"]};
  }
  return {...design,title:"花坛对折两次",
    prompt:`Add just the missing flowers to match across both lines.${question}`,
    action:`让花坛上下、左右都对称。${measure}`,
    hint:"先把左右配齐。新种的花也算，再把上下配齐。",
    axis:"both",transforms:["leftRight","topBottom"]};
}

const designs = new Map<number,number[]>([
  [6,[0,3,12,15]], [10,[0,4,20,24,2,22]], [14,[0,5,24,29,7,10,19,22,12,17]],
]);

export const flowersJob: JobMaker = (level, step) => {
  // The final flower bed is an open design. The example is just one of
  // many placements and is never used for grading.
  if (level === 4 && step === 2) {
    return task({
      title: "设计自己的花坛", prompt: "Add 8 flowers. Make a design that is symmetric across both lines.",
      action: "围绕花心添八朵花，上下、左右都对称。", hint: "在一个角落试种一朵，它在另外三个角落都有伙伴。还可以沿中线种。",
    }, { mode: "paint", cols: 5, rows: 5, fixed: [12], axis: "both" },
    { cells: [0,4,20,24,6,8,16,18] }, cells => {
      if (cells.length !== 8) return `现在新种了 ${cells.length} 朵，花心不算在八朵里面。`;
      if (complete(cells, 5, 5, ["leftRight"]).length) return "沿竖线对折，有的花还找不到伙伴。";
      if (complete(cells, 5, 5, ["topBottom"]).length) return "左右对称了，再检查一下上下两边。";
      return "";
    });
  }
  const { cols, rows, fixed, axis, transforms, count, ...text } = step<3 ? patterns[level*3+step]! : newPattern(level,step);
  const design = level===4 && designs.get(step);
  if (design) {
    return task({
      title:"设计花窗", prompt:`Add ${design.length} flowers. Match the flowers across both lines.`,
      action:`新种 ${design.length} 朵花，上下、左右都要对称。`,
      hint:"四个角可以凑成一组。也可以在两条线旁挑四个对称的位置。",
    }, {mode:"paint", cols, rows, fixed, axis}, {cells:design}, cells=>{
      if (cells.length!==design.length) return `还要检查朵数，新种的花要有 ${design.length} 朵。`;
      const all=[...fixed,...cells];
      if (complete(all,cols,rows,["leftRight"]).length) return "沿竖线对折，找找左右不一样的地方。";
      return complete(all,cols,rows,["topBottom"]).length ? "再沿横线对折，看看上下能不能重合。" : "";
    });
  }
  const missing = complete(fixed, cols, rows, transforms);
  const question = count === "all" ? total(fixed.length + missing.length, "花朵")
    : count === "added" ? { label: "新种的花", value: missing.length, retry: "图案对了，这次只数新种的花。" }
    : undefined;
  return task(text, { mode: "paint", cols, rows, fixed, axis }, { cells: missing }, cells => {
    if (same(cells, missing)) return "";
    if (cells.every(i => missing.includes(i))) return "已经种对的先留着，再找找哪里还空着。";
    if (missing.every(i => cells.includes(i))) return "缺的花补齐了。把另外多种的花收回去。";
    return text.hint;
  }, question);
};
