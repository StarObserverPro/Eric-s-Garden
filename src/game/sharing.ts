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
// At the start of each ten-level band, retain the original five arrangements
// so migrated games can continue with the very same items in each basket.
const tasks: readonly SharingTask[] = [
  // 1–10 · Meadow, orchard and beehives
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
    "Save 4 of our 12 snacks. Split the rest evenly among 4 apple pickers. How many does each get?",
    "留在大筐里的不用分，先算能分几棵。", "大筐留 4 棵，把另外 8 棵分成 4 篮，每篮 2 棵。",
    [[12, "−", 4, "=", 8], [8, "÷", 4, "=", 2]], { remaining: 4 }),
  plan("pack", [4, 4, 4],
    "We have 12 treats for our orchard picnic. Pack 4 per basket. How many baskets can we fill?",
    "每次装满一篮，再装下一篮。", "每篮装 4 棵，12 棵正好装满 3 篮。",
    [[12, "÷", 4, "=", 3], [3, "×", 4, "=", 12]]),

  plan("top-up", [3, 7],
    "The apple pickers need 10 snacks. A has 3 and B has 4. How many more should we put in B?",
    "先数数两篮已经装了多少，再往 B 篮里补。", "两篮一共装了 7 棵，还差 3 棵。把它们放进 B 篮就够了。",
    [[3, "+", 4, "=", 7], [10, "−", 7, "=", 3]], { initial: [3, 4] }),
  plan("save", [3, 3, 3],
    "We have 12 snacks. Pack 3 for each of 3 beekeepers. How many will we have left?",
    "每位养蜂人拿一篮。装好三篮，再看看大筐。", "每篮装 3 棵，三篮共用 9 棵，大筐里还剩 3 棵。",
    [[3, "×", 3, "=", 9], [12, "−", 9, "=", 3]], { remaining: 3 }),
  plan("multiple", [2, 6],
    "The bee club has 8 snacks. Put 2 in A and 3 times as many in B. How many go in B?",
    "B 篮要装三份，每份和 A 篮一样多。", "A 篮装 2 棵，B 篮装 3 个 2，也就是 6 棵。两篮正好 8 棵。",
    [[3, "×", 2, "=", 6], [2, "+", 6, "=", 8]], { initial: [2, 0] }),
  plan("split", [4, 1, 4],
    "Of 9 veggies, put 1 in B. Split the rest evenly between A and C. How many go in C?",
    "先给 B 篮留一棵，其余的轮流放进 A 篮和 C 篮。", "B 篮装 1 棵，还剩 8 棵。A 篮和 C 篮各装 4 棵。",
    [[9, "−", 1, "=", 8], [8, "÷", 2, "=", 4]]),
  plan("pattern", [2, 4, 2, 4],
    "Of 12 snacks, A and C get 2 each. B and D split the rest evenly. How many go in B?",
    "先把 A 和 C 装好。B 和 D 平分剩下的菜。", "A 和 C 共装 4 棵，另外 8 棵由 B 和 D 平分，每篮 4 棵。",
    [[2, "×", 2, "=", 4], [12, "−", 4, "=", 8], [8, "÷", 2, "=", 4]], { initial: [0, 2, 0, 2] }),

  // 11–20 · Lake, harbor and lighthouse
  plan("difference", [3, 5],
    "Pack all 8 snacks for a boat trip. B needs 2 more than A. How many go in each?",
    "先在 B 篮放好多出来的那一份，再把剩下的平分。", "从 8 棵里拿出 2 棵给 B，另 6 棵平分。A 有 3 棵，B 有 5 棵。",
    [[8, "−", 2, "=", 6], [6, "÷", 2, "=", 3], [3, "+", 2, "=", 5]]),
  plan("pattern", [2, 3, 4],
    "Pack 9 snacks. Boat A gets 2. Each boat gets 1 more than the last. How many go in B and C?",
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

  plan("difference", [6, 4],
    "Pack all 10 lunches. Boat A needs 2 more than boat B. How many go on each boat?",
    "先把 A 船多要的两份留出来，再把剩下的平分。", "给 A 留出 2 份，另外 8 份两船平分。A 有 6 份，B 有 4 份。",
    [[10, "−", 2, "=", 8], [8, "÷", 2, "=", 4], [4, "+", 2, "=", 6]], { initial: [3, 3] }),
  plan("save", [2, 2, 6],
    "Save 2 of our 12 snacks for the lighthouse keeper. Put 2 each in A and B. How many go in C?",
    "灯塔看守人的那份留在大筐里。还要扣掉哪两篮？", "留出 2 棵，A 和 B 共装 4 棵，余下的 6 棵都放进 C 篮。",
    [[12, "−", 2, "=", 10], [2, "×", 2, "=", 4], [10, "−", 4, "=", 6]], { remaining: 2 }),
  plan("multiple", [1, 2, 2, 1],
    "We have 8 snacks. A and D each get 1. B and C each get twice that. How many are left?",
    "中间两篮一样多，每篮都是旁边那篮的两倍。", "两边各装 1 棵，中间各装 2 棵。四篮一共装 6 棵，剩下 2 棵。",
    [[2, "×", 2, "=", 4], [4, "+", 2, "=", 6], [8, "−", 6, "=", 2]], { remaining: 2 }),
  plan("balance", [3, 3, 3],
    "At the pier, 3 crews share 9 snacks equally. How many do we move from A to B? From A to C?",
    "先算每队应该分到几棵，再看 B 和 C 各缺几棵。", "每队分 3 棵。从 A 拿出 3 棵，给 B 补 2 棵，给 C 补 1 棵。",
    [[9, "÷", 3, "=", 3], [3, "−", 1, "=", 2], [3, "−", 2, "=", 1]], { initial: [6, 1, 2] }),
  plan("difference", [5, 2, 5],
    "Pack all 12 snacks for the lighthouse tour. A and C each get 3 more than B. How many go in B?",
    "先给 A 和 C 各放好多出的那一份。剩下的菜分成三等份。", "A 和 C 各多 3 棵，合起来多 6 棵。余下 6 棵平分，B 分到 2 棵，A 和 C 各有 5 棵。",
    [[2, "×", 3, "=", 6], [12, "−", 6, "=", 6], [6, "÷", 3, "=", 2], [2, "+", 3, "=", 5]]),

  // 21–30 · Valley, falls and campsite
  plan("pattern", [1, 3, 1, 3],
    "A has 1 snack and B has 3. Make C match A and D match B. How many snacks go in C and D together?",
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
    "Of 12 snacks, pack 2 in A for breakfast and 3 in B for lunch. How many go in C for dinner?",
    "把早饭和午饭的数量加起来，再从总数里减掉。", "早饭和午饭共用 5 棵，晚饭还可以吃 7 棵。",
    [[2, "+", 3, "=", 5], [12, "−", 5, "=", 7]]),
  plan("multiple", [6, 2],
    "We have 10 snacks. Pack 2 in B and 3 times as many in A. How many are left for our picnic?",
    "A 要装和 B 一样的三份。野餐要吃的留在大筐里。", "A 有 6 棵，B 有 2 棵。装走 8 棵，给野餐留下 2 棵。",
    [[3, "×", 2, "=", 6], [6, "+", 2, "=", 8], [10, "−", 8, "=", 2]], { remaining: 2 }),

  plan("multiple", [3, 6],
    "Save 1 of 10 snacks for the hike back. B gets twice as many as A. How many go in each?",
    "留出回程的点心。把 A 篮看成一份，B 篮就是两份。", "去掉 1 棵，9 棵分成 3 份，每份 3 棵。A 装 3 棵，B 装 6 棵。",
    [[10, "−", 1, "=", 9], [9, "÷", 3, "=", 3], [3, "×", 2, "=", 6]], { remaining: 1 }),
  plan("pattern", [2, 4, 6],
    "Pack all 12 trail snacks. B gets 2 more than A, and C gets 2 more than B. How many go in each bag?",
    "试着先平分，再从 A 篮挪几棵给 C 篮。", "平分时每篮 4 棵。把 A 的 2 棵挪给 C，三篮就有 2、4、6 棵。",
    [[12, "÷", 3, "=", 4], [4, "−", 2, "=", 2], [4, "+", 2, "=", 6]], { initial: [4, 4, 4] }),
  plan("balance", [1, 1, 3, 3],
    "Pack all 8 snacks. Tents A and B get the same. C and D each get 3 times as many. How many per tent?",
    "A 和 B 各拿一份，C 和 D 各拿三份。先数一共有几份。", "一共有 8 份，每份 1 棵。从 A 和 B 各拿回 1 棵，给 C 和 D 各补 1 棵。",
    [[2, "×", 3, "=", 6], [6, "+", 2, "=", 8], [8, "÷", 8, "=", 1]], { initial: [2, 2, 2, 2] }),
  plan("balance", [2, 5, 2],
    "Each bag has 3 snacks. Move some from A and C to B so B has 3 more than each. How many will B have?",
    "A 和 C 最后要一样多。试试从这两篮各拿一棵给 B。", "先扣掉 B 多出的 3 棵，剩下的 6 棵平分。A 和 C 各有 2 棵，B 有 5 棵。",
    [[3, "×", 3, "=", 9], [9, "−", 3, "=", 6], [6, "÷", 3, "=", 2], [2, "+", 3, "=", 5]], { initial: [3, 3, 3] }),
  plan("save", [3, 6, 2],
    "Of 12 snacks, A gets 3. B gets twice as many as A. C gets 1 fewer than A. How many are left?",
    "B 和 C 都要跟 A 比。三篮都装好了，再看看大筐。", "A 和 B 共装 9 棵，还有 3 棵。再给 C 装 2 棵，剩下 1 棵。",
    [[3, "×", 2, "=", 6], [3, "−", 1, "=", 2], [12, "−", 9, "=", 3], [3, "−", 2, "=", 1]], { remaining: 1 }),

  // 31–40 · Sunset fair, night market and fireworks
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
    "Save 2 of 12 treats for the vendors. A gets 1. Each basket gets 1 more than the last. How many in D?",
    "给摊主的点心留在大筐里，从 A 到 D 每篮多一棵。", "A 到 D 依次装 1、2、3、4 棵，用掉 10 棵，正好留了 2 棵。",
    [[12, "−", 2, "=", 10], [3, "+", 1, "=", 4]], { remaining: 2 }),
  plan("multiple", [2, 8],
    "The stalls sold 10 snacks in all. B sold 4 times as many as A. How many did each stall sell?",
    "把 A 卖出的看成一份。B 卖出四份，合起来有几份？", "两家一共卖出 5 份，每份 2 棵。A 卖了 2 棵，B 卖了 8 棵。",
    [[1, "+", 4, "=", 5], [10, "÷", 5, "=", 2], [4, "×", 2, "=", 8]], { initial: [4, 6] }),
  plan("pattern", [1, 3, 5],
    "Save 3 of 12 treats for the show. B gets 2 more than A. C gets 2 more than B. How many go in A?",
    "先留出看烟花时要吃的。其余的先平分，再从 A 挪给 C。", "留出 3 棵后，9 棵平分是每篮 3 棵。从 A 挪 2 棵给 C，就成了 1、3、5 棵。",
    [[12, "−", 3, "=", 9], [9, "÷", 3, "=", 3], [3, "−", 2, "=", 1], [3, "+", 2, "=", 5]], { remaining: 3 }),
  plan("difference", [1, 2, 3, 2],
    "Pack all 8 treats. B and D get 2 each. C gets 2 more than A. How many go in A and C?",
    "扣掉 B 和 D 的点心。再给 C 留出多的那份，剩下的平分。", "B 和 D 用去 4 棵。余下 4 棵里，先给 C 放 2 棵，另 2 棵平分。A 有 1 棵，C 有 3 棵。",
    [[2, "×", 2, "=", 4], [8, "−", 4, "=", 4], [4, "−", 2, "=", 2], [2, "÷", 2, "=", 1]], { initial: [3, 0, 2, 3] }),
  plan("multiple", [3, 2, 4],
    "Pack all 9 treats. B gets 1 fewer than A. C gets twice as many as B. How many go in each?",
    "让 B 拿一份，A 就多拿一棵。先扣掉这棵，看看剩下的要分成几份。", "A 比 B 多 1 棵。扣掉它，8 棵分成 4 份。B 拿 2 棵，A 拿 3 棵，C 拿 4 棵。",
    [[9, "−", 1, "=", 8], [8, "÷", 4, "=", 2], [2, "+", 1, "=", 3], [2, "×", 2, "=", 4]], { initial: [2, 4, 3] }),
  plan("multiple", [1, 2, 1, 6],
    "Save 2 of 12 treats for the finale. A and C get 1 each. D gets 3 times as many as B. How many in D?",
    "留出压轴烟花时要吃的，再装好 A 和 C。把 B 看成一份，D 就是三份。", "大筐留 2 棵，A 和 C 各装 1 棵。还剩 8 棵，分成 4 份，B 装 2 棵，D 装 6 棵。",
    [[12, "−", 2, "=", 10], [10, "−", 2, "=", 8], [8, "÷", 4, "=", 2], [3, "×", 2, "=", 6]], { initial: [3, 3, 3, 3], remaining: 2 }),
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
