/** The task is determined by the order. Only the location of each real item
 * is saved, so reopening a partly packed basket never rerolls the question. */
type SharingKind = "share" | "split" | "top-up" | "save" | "pack" | "difference" | "pattern" | "multiple" | "balance";
type Calculation = [number, "+" | "−" | "×" | "÷", number, "=", number];

export interface SharingTask {
  kind: SharingKind;
  prompt: string;
  hint: string;
  explanation: string;
  initial: readonly number[];
  targets: readonly number[];
  remaining: number;
  equations: readonly Calculation[];
}

function plan(
  kind: SharingKind, targets: number[], prompt: string, hint: string, explanation: string,
  equations: Calculation[], { initial = targets.map(() => 0), remaining = 0 }: { initial?: number[]; remaining?: number } = {},
): SharingTask {
  return { kind, targets, prompt, hint, explanation, equations, initial, remaining };
}

function equalSplit(total: number, baskets: number): SharingTask {
  if (!baskets) return plan("share", [], "", "", "", [], { remaining: total });
  const each = total / baskets;
  return plan("share", Array<number>(baskets).fill(each),
    `Share ${total} snacks equally between ${baskets} friends. How many does each get?`,
    "每个小篮轮流放一棵，看看能放几轮。", `分了 ${baskets} 篮，每篮 ${each} 棵。`,
    [[total, "÷", baskets, "=", each], [baskets, "×", each, "=", total]]);
}

// Basket labels match both the spoken problem and the visible controls.
// The first five basket counts also preserve the indices in older saves.
const tasks: readonly SharingTask[] = [
  equalSplit(10, 2),
  plan("split", [4, 6],
    "We picked 10 veggies. Put 4 in A for soup. How many go in B for salad?",
    "先装好做汤的那篮，剩下的都用来拌沙拉。", "给 A 篮装 4 棵，剩下 6 棵都给 B 篮。",
    [[10, "−", 4, "=", 6], [4, "+", 6, "=", 10]]),
  plan("top-up", [4, 4, 4],
    "We have 12 snacks for 3 teams. Some are packed. How many more does each team need for a fair share?",
    "先算平均每队有多少，再看看每个篮里已经有几棵。", "每队分 4 棵。A、B、C 三篮分别再放 3、2、1 棵。",
    [[12, "÷", 3, "=", 4], [4, "−", 1, "=", 3], [4, "−", 2, "=", 2], [4, "−", 3, "=", 1]], { initial: [1, 2, 3] }),
  plan("save", [2, 2, 2, 2],
    "Save 4 of our 12 snacks. Share the rest equally among 4 friends. How many does each get?",
    "留在大筐里的不用分，先算能分几棵。", "大筐留 4 棵，把另外 8 棵分成 4 篮，每篮 2 棵。",
    [[12, "−", 4, "=", 8], [8, "÷", 4, "=", 2]], { remaining: 4 }),
  plan("pack", [4, 4, 4],
    "We have 12 treats for the picnic. Pack 4 per basket. How many baskets can we fill?",
    "每次装满一篮，再装下一篮。", "每篮装 4 棵，12 棵正好装满 3 篮。",
    [[12, "÷", 4, "=", 3], [3, "×", 4, "=", 12]]),

  plan("difference", [3, 5],
    "Pack all 8 snacks for a boat trip. B needs 2 more than A. How many go in each?",
    "先在 B 篮放好多出来的那一份，再把剩下的平分。", "从 8 棵里拿出 2 棵给 B，另 6 棵平分。A 有 3 棵，B 有 5 棵。",
    [[8, "−", 2, "=", 6], [6, "÷", 2, "=", 3], [3, "+", 2, "=", 5]]),
  plan("pattern", [2, 3, 4],
    "Pack 9 snacks for the boats. A gets 2, then each boat gets 1 more. How many go in B and C?",
    "从左往右数，每一篮都比前一篮多一棵。", "A 有 2 棵，B 就有 3 棵，C 有 4 棵。加起来正好 9 棵。",
    [[2, "+", 1, "=", 3], [3, "+", 1, "=", 4]]),
  plan("multiple", [4, 8],
    "Our 2 stands need 12 veggies in all. Stand B needs twice as many as A. How many for each stand?",
    "A 拿一份，B 拿同样的两份，想想一共分成几份。", "12 棵先分 3 份。A 拿一份是 4 棵，B 拿两份是 8 棵。",
    [[12, "÷", 3, "=", 4], [4, "×", 2, "=", 8]]),
  plan("balance", [5, 5],
    "A started with 7 snacks and B had 3. How many must move from A to B to make them even?",
    "从多的那篮拿回一棵，再放进少的那篮。看看差距缩小了多少。", "每挪一棵，差距就少 2 棵。挪 2 棵后，两篮都是 5 棵。",
    [[7, "−", 3, "=", 4], [4, "÷", 2, "=", 2]], { initial: [7, 3] }),
  plan("split", [3, 3, 6],
    "Of 12 snacks, 6 go in C for the crew. Split the rest evenly between A and B. How many in each?",
    "先给船员装好 C 篮，再把剩下的分成两份。", "船员拿 6 棵，剩下 6 棵。A 和 B 各分 3 棵。",
    [[12, "−", 6, "=", 6], [6, "÷", 2, "=", 3]]),

  plan("pattern", [1, 3, 1, 3],
    "A has 1 snack and B has 3. Make C match A and D match B. How many more snacks do we need?",
    "让 C 和 A 一样多，D 和 B 一样多。", "一对篮子装 4 棵，第二对也要 4 棵。两对共装 8 棵。",
    [[1, "+", 3, "=", 4], [2, "×", 4, "=", 8]], { initial: [1, 3, 0, 0] }),
  plan("top-up", [3, 3, 3, 3],
    "Each of 4 soup pots needs 3 veggies. How many more go in each basket?",
    "先找已经装满的篮子，想想其他篮子还差几棵。", "A 已装满。B、C、D 还要补 2、1、3 棵，共补 6 棵。",
    [[4, "×", 3, "=", 12], [12, "−", 6, "=", 6]], { initial: [3, 1, 2, 0] }),
  plan("save", [2, 2, 2],
    "We packed all 9 snacks. Take 3 back for camp. Can you leave equal shares for 3 hikers?",
    "先把营地的那份拿回大筐，再调整三位队员的篮子。", "营地要 3 棵，剩 6 棵。三位队员每人有 2 棵。",
    [[9, "−", 3, "=", 6], [6, "÷", 3, "=", 2]], { initial: [5, 0, 4], remaining: 3 }),
  plan("split", [2, 3, 7],
    "We have 12 snacks. Pack 2 for breakfast in A and 3 for lunch in B. How many are left for dinner in C?",
    "把早饭和午饭的数量加起来，再从总数里减掉。", "早饭和午饭共用 5 棵，晚饭还可以吃 7 棵。",
    [[2, "+", 3, "=", 5], [12, "−", 5, "=", 7]]),
  plan("multiple", [6, 2],
    "We have 10 snacks. Pack 2 in B and 3 times as many in A. How many stay at camp?",
    "A 要装和 B 一样的三份。营地的那份就留在大筐里。", "A 有 6 棵，B 有 2 棵。装走 8 棵，给营地留下 2 棵。",
    [[3, "×", 2, "=", 6], [6, "+", 2, "=", 8], [10, "−", 8, "=", 2]], { remaining: 2 }),

  plan("multiple", [2, 2, 4, 4],
    "Pack 2 snacks each for A and B. C and D each need twice that many. Can you pack all 12 for the fair?",
    "先装前两篮。后两篮每篮要装前一组每篮的两倍。", "前两篮共装 4 棵，后两篮各装 4 棵，合起来正好 12 棵。",
    [[2, "×", 2, "=", 4], [2, "×", 4, "=", 8], [4, "+", 8, "=", 12]]),
  plan("balance", [6, 2],
    "All 8 snacks are packed. Move some from B to A until A has 4 more than B. How many will you move?",
    "每次从 B 篮拿回一棵，放到 A 篮。比较两篮相差几棵。", "从 B 挪 5 棵到 A，A 有 6 棵，B 有 2 棵，正好相差 4 棵。",
    [[1, "+", 5, "=", 6], [7, "−", 5, "=", 2], [6, "−", 2, "=", 4]], { initial: [1, 7] }),
  plan("pattern", [1, 2, 4],
    "We have 9 treats. Pack 1 in A, double that in B, then double B in C. How many treats are left?",
    "B 装 A 的两倍，C 再装 B 的两倍，剩下的留在大筐里。", "三篮各装 1、2、4 棵，共 7 棵。大筐还剩 2 棵。",
    [[1, "×", 2, "=", 2], [2, "×", 2, "=", 4], [9, "−", 7, "=", 2]], { remaining: 2 }),
  plan("difference", [5, 4, 3],
    "For dinner, B needs 4 veggies. A needs 1 more than B, and C needs 1 fewer. Can you pack all 12?",
    "以 B 篮为准，一边多一棵，另一边少一棵。", "A 有 5 棵，B 有 4 棵，C 有 3 棵，合起来正好 12 棵。",
    [[4, "+", 1, "=", 5], [4, "−", 1, "=", 3]]),
  plan("pattern", [1, 2, 3, 4],
    "Save 2 of 12 treats for the finale. A gets 1. Each basket gets 1 more than the last. How many go in D?",
    "把最后要用的留在大筐里，从 A 到 D 每篮多一棵。", "A 到 D 依次装 1、2、3、4 棵，用掉 10 棵，正好留了 2 棵。",
    [[12, "−", 2, "=", 10], [3, "+", 1, "=", 4]], { remaining: 2 }),
];

export function sharingTask(total: number, level: number): SharingTask {
  const task = tasks[level];
  if (task && task.targets.reduce((sum, count) => sum + count, task.remaining) === total) return task;
  // Standalone arithmetic callers may supply an order unrelated to this level.
  const baskets = [2, 3, 4, 6].find(count => total >= count && total % count === 0) ?? 0;
  return equalSplit(total, baskets);
}

export function initialPlacements(total: number, level: number): number[] {
  const { initial } = sharingTask(total, level);
  const slots = initial.flatMap((count, index) => Array<number>(count).fill(index));
  return slots.concat(Array<number>(total - slots.length).fill(-1));
}
