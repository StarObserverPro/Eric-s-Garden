import type { Grid, Job } from "./geometry";

// Flat row-major cell numbers make the geometry independent of drawing scale.
type Cells = number[];

function box(cells: Cells, w: number) {
  const xs = cells.map(i => i % w), ys = cells.map(i => Math.floor(i / w));
  const width = Math.max(...xs) - Math.min(...xs) + 1;
  const height = Math.max(...ys) - Math.min(...ys) + 1;
  return { width, height, rectangle: !!cells.length && width * height === cells.length };
}

function neighbors(i: number, w: number) {
  return [i - w, i + w, ...(i % w === 0 ? [] : [i - 1]), ...(i % w === w - 1 ? [] : [i + 1])];
}

function joined(cells: Cells, w: number) {
  if (!cells.length) return false;
  const seen = new Set([cells[0]!]);
  for (const i of seen)
    for (const j of neighbors(i, w))
      if (cells.includes(j)) seen.add(j);
  return seen.size === cells.length;
}

// All eight orientations of a polyomino, moved to the same origin.
// A rotated or flipped copy is still the same shape.
function shape(cells: Cells, w: number) {
  return Array.from({ length: 8 }, (_, k) => {
    const points = cells.map(i => {
      const x = (i % w) * (k & 1 ? -1 : 1);
      const y = Math.floor(i / w) * (k & 2 ? -1 : 1);
      return k & 4 ? { x: y, y: x } : { x, y };
    });
    const left = Math.min(...points.map(p => p.x)), top = Math.min(...points.map(p => p.y));
    return points.map(p => [p.x - left, p.y - top].join(",")).sort().join(";");
  }).sort()[0];
}

type Text = Pick<Job, "title" | "prompt" | "action" | "hint">;
type NumberTask = [label: string, answer: number, feedback: string];
type Board = Pick<Grid, "cols" | "rows" | "fixed" | "blocked">;
type Rule = (marked: Cells, rest: Cells) => string;

function range(n: number) {
  return Array.from({ length: n }, (_, i) => i);
}

function rect(w: number, width: number, height: number, x = 0, y = 0) {
  return range(width * height).map(i => (y + Math.floor(i / width)) * w + x + i % width);
}

function count(n: number, goal: number) {
  return n === goal ? "" : `现在选了 ${n} 格，${n < goal ? "再添一些" : "试着少选几格"}。`;
}

function checkNumber(task: NumberTask | undefined, value: string) {
  if (!task) return "";
  if (!/^\d{1,2}$/.test(value)) return `把${task[0]}填进去吧。`;
  return Number(value) === task[1] ? "" : task[2];
}

function paint(board: Board, text: Text, example: Cells, rule: Rule, task?: NumberTask): Job {
  const open = range(board.rows * board.cols).filter(i => !board.fixed?.includes(i) && !board.blocked?.includes(i));
  return {
    ...text, grid: { mode: "paint", ...board },
    numberLabel: task?.[0], example: { cells: example, number: task ? String(task[1]) : "" },
    check({ cells, number }) {
      if (!cells.length) return "先点方格，试着摆一摆。";
      if (cells.some(i => !open.includes(i)) || new Set(cells).size !== cells.length) return "只能选空着的格子，每格只算一次。";
      return rule(cells, open.filter(i => !cells.includes(i))) || checkNumber(task, number);
    },
  };
}

// The symmetric difference of unit edges is the outline. Shared sides disappear.
function outline(cells: Cells, w: number) {
  const edges = new Set<string>();
  for (const i of cells) {
    const x = i % w, y = Math.floor(i / w);
    for (const edge of [`h:${x}:${y}`, `h:${x}:${y + 1}`, `v:${x}:${y}`, `v:${x + 1}:${y}`])
      if (!edges.delete(edge)) edges.add(edge);
  }
  return [...edges];
}

const areaTip = "每行的格数乘以行数，就是整块菜地的面积。";
const fenceTip = "从一个角出发，沿边走完一圈。每走一格边就用一段围栏。";
const solid = "把边拉直，四个角围住的格子都要种满。";
const separate = "斜着碰到一个角还不算连上，要让相邻两格贴着一条边。";
const area = (n: number): NumberTask => ["面积（格）", n, areaTip];
const perimeter = (n: number): NumberTask => ["围栏段数", n, fenceTip];

function field(level: number, step: number): Job {
  if (level === 0) {
    const [width, height] = [[3, 2], [4, 3], [5, 3]][step]! as [number, number];
    const cols = width + 1;
    return paint({ cols, rows: height + 1 }, {
      title: "开新菜地", prompt: `Plant a bed ${width} squares wide and ${height} rows tall. What is its area?`,
      action: "点格子种菜，再填面积。", hint: "先从左往右种好一行。下面每一行都种得和第一行一样长。",
    }, rect(cols, width, height), cells => {
      const b = box(cells, cols);
      if (!b.rectangle) return solid;
      if (b.width !== width) return `从左往右数，每行要有 ${width} 格。`;
      return b.height === height ? "" : `从上往下数，需要 ${height} 行。`;
    }, area(width * height));
  }
  if (level === 1) {
    const side = step + 2;
    const cols = side + 2;
    return paint({ cols, rows: side + 1 }, {
      title: "种方形菜畦", prompt: `Make a square bed with ${side * side} plants. How long is each side?`,
      action: "一格种一棵，种出正方形，再填边长。", hint: "一行有几棵，就应该种几行。先试两行，再看看够不够。",
    }, rect(cols, side, side), cells => {
      const b = box(cells, cols);
      if (!b.rectangle || b.height !== b.width) return "正方形的四条边一样长，里面也要种满。";
      return count(cells.length, side * side);
    }, ["边长（格）", side, "只数正方形的一条边，看看它跨过几格。"]);
  }
  if (level === 2) {
    const [width, height, oldWidth, oldHeight] = [[4, 3, 3, 3], [5, 4, 5, 2], [6, 4, 4, 3]][step]! as [number, number, number, number];
    const cols = width + 1, fixed = rect(cols, oldWidth, oldHeight);
    const added = rect(cols, width, height).filter(i => !fixed.includes(i));
    return paint({ cols, rows: height + 1, fixed }, {
      title: "扩建菜地", prompt: `Expand this bed to ${width} squares wide and ${height} rows tall. How many new plants do you need?`,
      action: "保留原有菜苗，点空地补种。", hint: "先补齐每一行，再接着往下种。新菜苗的数量等于新面积减去原来的面积。",
    }, added, cells => {
      const b = box([...fixed, ...cells], cols);
      if (!b.rectangle) return solid;
      return b.width === width && b.height === height ? "" : `扩建后每行要有 ${width} 格，一共 ${height} 行。`;
    }, ["新种棵数", added.length, "这次只数新种的部分，原来有的菜苗不用买。"]);
  }
  if (level === 3) {
    const [total, rows] = [[12, 3], [12, 2], [18, 3]][step]! as [number, number];
    return paint({ cols: 7, rows: 4 }, {
      title: "按订单播种", prompt: `Plant ${total} seedlings in a rectangle with ${rows} rows. How many go in each row?`,
      action: "每格一棵，每行一样多。", hint: "把所有菜苗平分到每一行，让每行的两头都对齐。",
    }, rect(7, total / rows, rows), cells => {
      const b = box(cells, 7);
      if (!b.rectangle) return solid;
      return b.height === rows ? count(cells.length, total) : `这次只需要 ${rows} 行。`;
    }, ["每行棵数", total / rows, "数一数第一行的菜苗，或用总数除以行数。"]);
  }

  const cols = 6, rows = 4;
  const blocked = [[2], [8, 9], [8, 15]][step]!;
  // Consider every clear rectangle, including ties at different positions.
  let best: Cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++)
    for (let w = 1; w <= cols - x; w++) for (let h = 1; h <= rows - y; h++) {
      const candidate = rect(cols, w, h, x, y);
      if (candidate.length > best.length && !candidate.some(i => blocked.includes(i))) best = candidate;
    }
  const prompt = [
    "A rock is in the way! Plant the largest clear rectangle. What is its area?",
    "Two rocks block the field. Find a rectangle with the most plants. What is its area?",
    "The rocks moved! Plant the biggest rectangle you can. How many squares did you plant?",
  ][step]!;
  return paint({ cols, rows, blocked }, {
    title: "绕开石头", prompt, action: "避开石头，找面积最大的长方形。", hint: "试一试窄而高的地，再试宽而矮的地。比较它们各能种多少格。",
  }, best, cells => !box(cells, cols).rectangle ? solid : cells.length === best.length ? "" :
    `这块地能种 ${cells.length} 格。换个位置或长宽，还能种得更多。`, area(best.length));
}

function fence(level: number, step: number): Job {
  if (level < 3) {
    const [width, height] = (level === 0 ? [[2, 2], [3, 2], [3, 3]] :
      level === 1 ? [[4, 3], [4, 3], [4, 3]] : [[4, 2], [3, 4], [6, 3]])[step]! as [number, number];
    const cols = width + 2, rows = height + 2;
    const skip = level === 1 ? [-1, cols + 1, cols + 2][step] : -1;
    const fixed = rect(cols, width, height, 1, 1).filter(i => i !== skip);
    const border = outline(fixed, cols);
    const partitions = level !== 2 ? [] : step === 1
      ? range(width).map(i => `h:${i + 1}:3`)
      : range(height).flatMap(i => range(width / 2 - 1).map(j => `v:${3 + 2 * j}:${i + 1}`));
    const edges = [...border, ...partitions];
    const prompt = [
      [`Fence the ${width} by ${height} bed. How many rails go around it?`],
      ["Fence the whole bed before we move the water tank. How many rails do you need?",
        "The tank now sits in a corner. Fence the remaining bed. How many rails now?",
        "The tank moved along the top edge. Fence the bed, including the notch. How many rails now?"],
      ["Fence 2 side-by-side pens, each 2 by 2. How many rails, counting the shared fence once?",
        "Fence 2 pens, one above the other. Each is 3 wide and 2 tall. How many rails in all?",
        "Fence 3 side-by-side pens, each 2 wide and 3 tall. How many rails in all?"],
    ][level]![level === 0 ? 0 : step]!;
    return {
      title: ["围好菜地", "给水箱让位", "合用围栏"][level]!,
      prompt, action: level === 2 ? "先围外圈，再加隔栏。每段只搭一次。" : "点菜地的边搭围栏，再数一圈。",
      hint: level === 2 ? "两块地挨着的地方，搭一排围栏就能同时挡住两边。" :
        level === 1 ? "沿着每条外露的边走，留意凹进去的地方多了几条边。" : fenceTip,
      grid: { mode: "edges", cols, rows, fixed }, numberLabel: "围栏段数", example: { edges, number: String(edges.length) },
      check({ edges: selected, number }) {
        if (new Set(selected).size !== selected.length || selected.some(edge => !edges.includes(edge)))
          return level === 2 ? "有一段位置不对，看看每个小围栏的长和宽。" : "只围外露的边，检查有没有把栏杆搭在菜地里面或远处。";
        if (border.some(edge => !selected.includes(edge))) return "外圈还有缺口，沿着菜地检查一圈。";
        if (partitions.some(edge => !selected.includes(edge))) return "外圈围好了，里面还要分出小围栏。";
        return checkNumber(["围栏段数", edges.length, level === 2 ? "先数外圈，再把中间的每段隔栏加一次。" : fenceTip], number);
      },
    };
  }
  if (level === 3) {
    const [w, h] = [[6, 2], [4, 3], [4, 3]][step]! as [number, number];
    const total = w * h;
    return paint({ cols: 6, rows: 5 }, {
      title: "比较围栏用量",
      prompt: step < 2 ? `Plant ${total} squares in a rectangle ${h} rows tall. How many rails go around it?`
        : "Make a rectangle of 12 squares with the shortest fence. How many rails will it take?",
      action: "点格子划出菜地，算出围栏段数。",
      hint: step < 2 ? "先把格子均分成指定的行数，再沿外圈数边。" : "把 12 分成几行，让长和宽尽量接近。",
    }, rect(6, w, h), cells => {
      const b = box(cells, 6);
      if (!b.rectangle) return solid;
      if (step < 2 && b.height !== h) return `这次需要 ${h} 行。`;
      return count(cells.length, total) || (outline(cells, 6).length === 2 * (w + h) ? "" : "试试让长和宽更接近一些。");
    }, perimeter(2 * (w + h)));
  }

  const [w, h] = [[6, 2], [5, 3], [4, 4]][step]! as [number, number];
  return paint({ cols: 6, rows: 5 }, {
    title: "用足 16 段围栏", prompt: step < 2 ?
      `Use 16 rails for a rectangular bed ${h} rows tall. How many squares fit inside?` :
      "Use 16 rails for a rectangle with the largest area. How many squares fit inside?",
    action: "点格子划出菜地，围一圈正好用 16 段。", hint: step < 2 ?
      "先留出左右两条边的栏杆，剩下的平均分给上边和下边。" : "一边缩短一格，另一边加一格。怎样才能多种些菜？",
  }, rect(6, w, h), cells => {
    const b = box(cells, 6);
    if (!b.rectangle) return solid;
    if (step < 2 && b.height !== h) return `这次要种 ${h} 行。`;
    const n = outline(cells, 6).length;
    if (n !== 16) return `围起来需要 ${n} 段，想想怎么调成 16 段。`;
    return step < 2 || cells.length === 16 ? "" : "围栏用得刚好。试着把长和宽调得更接近，还能多种一些。";
  }, area(w * h));
}

// Paths consist of edge-adjacent tiles. Breadth-first search gives one
// shortest example, but the player can take any route of the same length.
function route(cols: number, rows: number, start: number, end: number, rocks: Cells) {
  const queue = [[start]], seen = new Set([start, ...rocks]);
  for (const path of queue) {
    for (const n of neighbors(path[path.length - 1]!, cols)) {
      if (n === end) return path.slice(1);
      if (n < 0 || n >= cols * rows || seen.has(n)) continue;
      seen.add(n);
      queue.push([...path, n]);
    }
  }
  throw new Error("Unreachable gate");
}

function road(level: number, step: number): Job {
  if (level === 0) {
    const [cols, rows, fixed] = ([
      [4, 3, [0, 4, 8, 9, 10, 11]],
      [5, 3, [0, 1, 2, 3, 4, 7, 12]],
      [5, 4, [0, 4, 5, 9, 10, 14, 15, 16, 17, 18, 19]],
    ] as [number, number, Cells][])[step]!;
    const missing = range(cols * rows).filter(i => !fixed.includes(i));
    return paint({ cols, rows, fixed }, {
      title: "补齐石板路", prompt: `Turn this ${["L", "T", "U"][step]} into a full rectangle. How many tiles will you add?`,
      action: "把原来的路补成长方形，算算新铺了几格。", hint: "先算整个长方形有几格，再减去已经铺好的部分。",
    }, missing, cells => cells.length === missing.length ? "" : "长方形里还有空地，再铺几块。",
    ["新铺块数", missing.length, "把原来的路扣掉，只数这次新铺的格子。"]);
  }
  if (level === 1) {
    const [cols, rows, blocked, marked] = ([
      [4, 3, [2, 3, 6, 7], [8, 9, 10, 11]],
      [5, 3, [5, 6, 8, 9, 10, 11, 13, 14], [7, 12]],
      [5, 4, [0, 1, 15, 16], [2, 3, 4, 7, 8, 9, 12, 13, 14, 17, 18, 19]],
    ] as [number, number, Cells, Cells][])[step]!;
    return paint({ cols, rows, blocked }, {
      title: "把路分成两段", prompt: `Split the ${["L", "T", "sideways T"][step]} into 2 rectangles. Mark one. How many tiles cover the whole path?`,
      action: "铺出一个长方形，剩余空地也要是长方形。", hint: "沿着凹角直直地切开。两块面积加在一起，别把石头算进去。",
    }, marked, (cells, rest) => {
      if (!box(cells, cols).rectangle) return "铺好的部分要拼成一个完整的长方形。";
      return box(rest, cols).rectangle ? "" : "看看没铺的空地，它也得是长方形。";
    }, ["总块数", cols * rows - blocked.length, "把两个长方形的格数加起来，不计石头。"]);
  }
  if (level === 3) {
    const [cols, rows, vertical] = ([[5, 3, true], [4, 5, false], [7, 4, true]] as const)[step]!;
    const example = vertical ? rect(cols, 1, rows, (cols - 1) / 2, 0) : rect(cols, cols, 1, 0, (rows - 1) / 2);
    return paint({ cols, rows }, {
      title: "铺一条田间小路", prompt: `Divide the ${cols} by ${rows} field equally. Run a path 1 square wide ${vertical ? "top to bottom" : "left to right"}. How many squares on each side?`,
      action: `${vertical ? "从上往下" : "从左往右"}铺一条直路，两边的田要一样大。`, hint: "路也要占地方。先从总面积里减去路的面积，再平分剩下的地。",
    }, example, cells => {
      const b = box(cells, cols);
      if (!b.rectangle || b.width !== (vertical ? 1 : cols) || b.height !== (vertical ? rows : 1))
        return "小路只有一格宽，要一直通到对面的边。";
      return example.every(i => cells.includes(i)) ? "" : "量一量小路两边，看看哪一边的地更宽。";
    }, ["每块田的格数", (cols * rows - example.length) / 2, "小路上不用种菜，只数其中一边的田。"]);
  }
  const [cols, rows, start, end, blocked] = ([
    [5, 3, 5, 9, []],
    [4, 3, 0, 11, []],
    [5, 4, 0, 19, [2, 7, 12]],
    [5, 3, 5, 9, [7]],
    [6, 4, 0, 5, [2, 8, 14]],
    [7, 5, 14, 20, [2, 9, 16, 23, 11, 18, 25, 32]],
  ] as [number, number, number, number, Cells][])[(level === 2 ? 0 : 3) + step]!;
  const example = route(cols, rows, start, end, blocked);
  const story = ["Join the gates.", "Connect the corners.", "Go around the wall.",
    "Pass the rock on either side.", "Go around the long wall.", "Wind between the walls."];
  return paint({ cols, rows, fixed: [start, end], blocked }, {
    title: "铺最短的路", prompt: `${story[(level === 2 ? 0 : 3) + step]} Move only up, down, left or right. How few tiles can you add to connect the ends?`,
    action: "用最少的格子连通两个端点，不能斜着走。", hint: "横着或竖着铺。两头已铺好，试着省掉绕远的几格。",
  }, example, cells => {
    if (!joined([start, end, ...cells], cols)) return separate;
    return cells.length === example.length ? "" : "已经连起来了。能少用几块石板吗？";
  }, ["新铺块数", example.length, "只数连接两头的新石板，两个端点不算。"]);
}

function share(level: number, step: number): Job {
  if (level < 2) {
    const [cols, rows, part, whole] = ([
      [4, 2, 1, 2], [3, 3, 1, 3], [4, 3, 1, 4],
      [4, 3, 2, 4], [6, 2, 3, 6], [4, 4, 4, 8],
    ] as const)[level * 3 + step]!;
    const goal = cols * rows * part / whole;
    const fraction = [["half", "one third", "one quarter"], ["two quarters", "three sixths", "four eighths"]][level]![step];
    return paint({ cols, rows }, {
      title: level === 0 ? "分一块地" : "换个分法", prompt: `Plant ${fraction} of the field. How many squares will you plant?`,
      action: `种满菜地的 ${part}/${whole}，算算种了几格。`,
      hint: `先把整块地平均分成 ${whole} 份，再取其中的 ${part} 份。`,
    }, range(goal), cells => count(cells.length, goal), ["种下格数", goal, "只数已经种上的格子。"]);
  }
  if (level === 2) {
    const [cols, rows, part, whole, name] = ([
      [6, 2, 2, 3, "two thirds"], [4, 4, 3, 4, "three quarters"], [5, 4, 3, 5, "three fifths"],
    ] as const)[step]!;
    const goal = cols * rows * part / whole;
    return paint({ cols, rows }, {
      title: "留地种豆子", prompt: `Use ${name} of the field for carrots. How many squares are left for beans?`,
      action: `把 ${part}/${whole} 的地种上胡萝卜，剩下的留空。`,
      hint: `把地平均分成 ${whole} 份，看看种下 ${part} 份以后还剩几份。`,
    }, range(goal), cells => count(cells.length, goal), ["剩余格数", cols * rows - goal, "这次要数留给豆子的空格。"]);
  }
  if (level === 3) {
    const [cols, rows, blocked, marked] = ([
      [4, 3, [3, 7], [0, 1, 2, 4, 5]],
      [5, 3, [2, 7, 12], [0, 1, 5, 6, 10, 11]],
      [5, 4, [1, 3, 11, 13], [0, 2, 4, 5, 6, 7, 8, 9]],
    ] as [number, number, Cells, Cells][])[step]!;
    const goal = (cols * rows - blocked.length) / 2;
    return paint({ cols, rows, blocked }, {
      title: "石头旁边分田", prompt: `Skip the ${blocked.length} rocks. Split the land into 2 connected halves. Mark one. How many squares per half?`,
      action: "选一半能种的地，两半各自要连成一片。", hint: "石头不算。先算出每人能分几格，再让每个人的格子都能沿着边连起来。",
    }, marked, (cells, rest) => {
      if (cells.length !== goal) return "除去石头，种上的格子和剩下的格子要一样多。";
      if (!joined(cells, cols)) return "选中的格子要能连成一片，不能只碰着角。";
      return joined(rest, cols) ? "" : "剩下的空地也要能连成一片，不能只碰着角。";
    }, ["每份格数", goal, "每份只占能种菜的地的一半，石头不算。"]);
  }

  const [cols, rows, widths] = ([[4, 3, [2, 2, 2]], [4, 3, [1, 3, 2]], [5, 4, [1, 2, 4, 3]]] as const)[step]!;
  const same = step === 0;
  return paint({ cols, rows }, {
    title: same ? "形状一样的两半" : "形状不同的两半",
    prompt: `Split ${cols * rows} squares into 2 connected halves with ${same ? "the same shape" : "different shapes"}. Mark one half.`,
    action: `点出一半，两半各自连成一片，形状要${same ? "相同" : "不同"}。`,
    hint: same ? "想想沿哪条直线分开，两块田能叠在一起。" : "让分界线拐几次弯。能转一转、翻一翻就重合的两块地，形状还是相同的。",
  }, widths.flatMap((width, y) => rect(cols, width, 1, 0, y)), (cells, rest) => {
    if (cells.length !== rest.length) return "先让两块田的格子一样多。";
    if (!joined(cells, cols) || !joined(rest, cols)) return "两块田都要各自连成一片，只碰着角不行。";
    return (shape(cells, cols) === shape(rest, cols)) === same ? "" :
      same ? "两块地虽然一样大，形状还不一样。" : "转动或翻面后，这两块地还能重合。试着改变分界线。";
  });
}

export function plotJob(zone: "field" | "fence" | "road" | "share", level: number, step: number): Job {
  return { field, fence, road, share }[zone](level, step);
}
