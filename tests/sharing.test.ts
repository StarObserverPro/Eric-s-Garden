import { describe, expect, test } from "vitest";
import {
  blankState, LEVELS, putInBasket, takeFromBasket, startSharing, restartSharing, sharingProgress,
} from "../src/game/model";
import { countOrder, countSharing, initialPlacements, normalizeSharing } from "../src/game/arithmetic";

const orders = LEVELS.map(({ targets }) => countOrder(targets, targets));

describe("harvest stories", () => {
  test("all 20 orders use distinct English problems, real supplies and valid calculations", () => {
    const prompts = new Set<string>();
    const operations = new Set<string>();
    for (const [level, order] of orders.entries()) {
      const initial = initialPlacements(order.target, level);
      const view = countSharing(order, { placements: initial }, level);
      expect(view.solved).toBe(false);
      expect(view.task.prompt).toMatch(/^[A-Z].+\?$/);
      expect(view.task.prompt.match(/\d+/g)!.length).toBeGreaterThanOrEqual(2);
      prompts.add(view.task.prompt);
      expect(view.baskets.map(items => items.length)).toEqual(view.task.initial);
      expect(view.task.targets.reduce((sum, n) => sum + n, view.task.remaining)).toBe(order.target);
      expect(view.task.targets.length).toBeGreaterThanOrEqual(2);
      expect(view.task.targets.length).toBeLessThanOrEqual(4);
      expect(order.target % view.baskets.length).toBe(0);
      for (const [a, op, b, , result] of view.task.equations) {
        operations.add(op);
        expect({ "+": a + b, "−": a - b, "×": a * b, "÷": a / b }[op]).toBe(result);
        expect(Number.isInteger(result) && result >= 0 && result < 100).toBe(true);
      }
    }
    expect(prompts.size).toBe(20);
    expect(operations).toEqual(new Set(["+", "−", "×", "÷"]));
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
