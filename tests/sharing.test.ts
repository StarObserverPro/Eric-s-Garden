import { describe, expect, test } from "vitest";
import {
  blankState, LEVELS, putInBasket, takeFromBasket, startSharing, restartSharing, sharingProgress,
} from "../src/game/model";
import { countOrder, countSharing, initialPlacements, normalizeSharing } from "../src/game/arithmetic";

const orders = LEVELS.map(({ targets }) => countOrder(targets, targets));

describe("harvest stories", () => {
  test("all 40 orders use distinct English problems, real supplies and valid calculations", () => {
    const prompts = new Set<string>();
    const operations = Array.from({ length: 4 }, () => new Set<string>());
    expect(orders).toHaveLength(40);
    for (const [level, order] of orders.entries()) {
      const initial = initialPlacements(order.target, level);
      const view = countSharing(order, { placements: initial }, level);
      expect(view.solved).toBe(false);
      expect(view.task.prompt).toMatch(/^[A-Z].+\?$/);
      expect(view.task.prompt.match(/\d+/g)!.length).toBeGreaterThanOrEqual(2);
      expect(view.task.prompt.length).toBeLessThanOrEqual(100);
      prompts.add(view.task.prompt);
      expect(initial).toHaveLength(order.target);
      expect(view.baskets.map(items => items.length)).toEqual(view.task.initial);
      expect(view.task.targets.reduce((sum, n) => sum + n, view.task.remaining)).toBe(order.target);
      expect(view.task.targets.length).toBeGreaterThanOrEqual(2);
      expect(view.task.targets.length).toBeLessThanOrEqual(4);
      expect(order.target % view.baskets.length).toBe(0);
      for (const [a, op, b, , result] of view.task.equations) {
        operations[Math.floor(level / 10)]!.add(op);
        expect({ "+": a + b, "−": a - b, "×": a * b, "÷": a / b }[op]).toBe(result);
        expect(Number.isInteger(result) && result >= 0 && result < 100).toBe(true);
        if (op === "÷" || op === "×") {
          for (const n of [b, op === "÷" ? result : a]) expect(n > 0 && n < 10).toBe(true);
        }
      }
    }
    expect(prompts.size).toBe(orders.length);
    for (const band of operations) expect(band).toEqual(new Set(["+", "−", "×", "÷"]));
  });

  test("the new story clues each determine exactly one packable arrangement", () => {
    // Restate the clues without using the answer key. Try every allocation
    // including zero, items left over and uneven or overfilled baskets.
    const clues: Record<number, (left: number, a: number, b: number, c: number, d: number) => boolean> = {
      6: (left, a) => left === 0 && a === 3,
      7: (_, a, b, c) => a === 3 && b === 3 && c === 3,
      8: (_, a, b) => a === 2 && b === 3 * a,
      9: (left, a, b, c) => left === 0 && b === 1 && a === c,
      10: (left, a, b, c, d) => left === 0 && a === 2 && c === 2 && b === d,
      16: (left, a, b) => left === 0 && a === b + 2,
      17: (left, a, b) => left === 2 && a === 2 && b === 2,
      18: (_, a, b, c, d) => a === 1 && d === 1 && b === 2 * a && c === 2 * d,
      19: (left, a, b, c) => left === 0 && a === b && b === c,
      20: (left, a, b, c) => left === 0 && a === b + 3 && c === b + 3,
      26: (left, a, b) => left === 1 && b === 2 * a,
      27: (left, a, b, c) => left === 0 && b === a + 2 && c === b + 2,
      28: (left, a, b, c, d) => left === 0 && a === b && c === 3 * a && d === 3 * b,
      29: (left, a, b, c) => left === 0 && b === a + 3 && b === c + 3,
      30: (_, a, b, c) => a === 3 && b === 2 * a && c === a - 1,
      36: (left, a, b) => left === 0 && b === 4 * a,
      37: (left, a, b, c) => left === 3 && b === a + 2 && c === b + 2,
      38: (left, a, b, c, d) => left === 0 && b === 2 && d === 2 && c === a + 2,
      39: (left, a, b, c) => left === 0 && b === a - 1 && c === 2 * b,
      40: (left, a, b, c, d) => left === 2 && a === 1 && c === 1 && d === 3 * b,
    };
    for (const [day, fits] of Object.entries(clues)) {
      const level = Number(day) - 1;
      const order = orders[level]!;
      const { targets, remaining } = countSharing(order, null, level).task;
      const solutions: number[][] = [];
      function distribute(left: number, counts: number[]) {
        if (counts.length < targets.length) {
          for (let n = 0; n <= left; n++) distribute(left - n, [...counts, n]);
        } else if (fits(left, counts[0]!, counts[1]!, counts[2] ?? 0, counts[3] ?? 0)) {
          solutions.push([left, ...counts]);
        }
      }
      distribute(order.target, []);
      expect(solutions, "level " + day).toEqual([[remaining, ...targets]]);
    }
  });

  test.each(orders.map((_, i) => i))("level index %i can be solved, adjusted, resumed and restarted", level => {
    const order = orders[level]!;
    const state = { ...blankState(), level, harvested: { ...LEVELS[level]!.targets } };
    const original = { ...state.harvested };
    startSharing(state);
    const start = sharingProgress(state);
    const { targets, remaining } = start.task;
    // Return extras first. Some baskets start overfull and the source can be empty.
    for (const [basket, items] of start.baskets.entries()) {
      for (let n = items.length; n > targets[basket]!; n--) takeFromBasket(state, basket);
    }
    for (const [basket, items] of sharingProgress(state).baskets.entries()) {
      for (let n = items.length; n < targets[basket]!; n++) putInBasket(state, basket);
    }
    const end = sharingProgress(state);
    expect(end.solved).toBe(true);
    expect(end.unassigned).toHaveLength(remaining);
    expect(end.baskets.map(items => items.length)).toEqual(targets);
    expect(end.equal).toBe(remaining === 0 && new Set(targets).size === 1);
    const saved = JSON.parse(JSON.stringify(state.sharing));
    expect(countSharing(order, normalizeSharing(saved, order, level), level)).toEqual(end);
    takeFromBasket(state, 0);
    expect(sharingProgress(state).solved).toBe(false);
    putInBasket(state, 0);
    expect(sharingProgress(state).solved).toBe(true);
    restartSharing(state);
    expect(sharingProgress(state)).toEqual(start);
    expect(state.harvested).toEqual(original);
    expect(state.stars).toBe(0);
  });

  test("two equal baskets do not solve the soup and salad order", () => {
    const order = orders[1]!;
    const placements = [0,0,0,0,0,1,1,1,1,1];
    expect(countSharing(order, { placements }, 1)).toMatchObject({ equal: true, solved: false });
    placements[4] = 1;
    expect(countSharing(order, { placements }, 1)).toMatchObject({ equal: false, solved: true });
  });

  test("saving four for later can finish by taking an extra item back", () => {
    const state = { ...blankState(), level: 3, harvested: { ...LEVELS[3]!.targets } };
    startSharing(state);
    for (const basket of [0,0,0,1,1,2,2,3,3]) putInBasket(state, basket);
    expect(sharingProgress(state).solved).toBe(false);
    takeFromBasket(state, 0);
    expect(sharingProgress(state)).toMatchObject({ solved: true, equal: false });
    expect(sharingProgress(state).unassigned).toHaveLength(4);
  });
});
