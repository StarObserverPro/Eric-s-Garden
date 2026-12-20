import { describe, expect, test } from "vitest";
import { farmErrand, loadOrders, MARKET_KEY, marketRound, saveOrders } from "../src/game/farm-errands";
import { actOnPlot, basketOrder, blankState, grow, LEVELS, MAX_STAGE, plant } from "../src/game/model";
import { answer, expression, focusGroups, type Focus } from "../src/game/practice";
import { creditAnswer, emptyBook, loadBook, saveBook } from "../src/game/practice-book";

function storage() {
  const entries = new Map<string,string>();
  return {
    getItem: (k:string) => entries.get(k) ?? null,
    setItem: (k:string,v:string) => { entries.set(k,v); },
    removeItem: (k:string) => { entries.delete(k); },
  };
}

describe("farm actions", () => {
  test("every order starts with seed preparation, then three growth checks and a live picking count", () => {
    const bag = storage();
    const book = emptyBook();
    for (const [level] of LEVELS.entries()) {
      const state = { ...blankState(),level };
      const sow = farmErrand(state, "sow")!;
      expect(sow.id).toBe(`sow-${level}`);
      expect(farmErrand(state, "grow")).toBeUndefined();
      const p = sow.problem;
      const numbers = expression(p).filter(part => typeof part === "number");
      expect(p.prompt.match(/\d+/g)?.map(Number).sort()).toEqual(numbers.sort());
      const result = answer(p);
      const limit = level < 10 ? basketOrder(state).target : level < 20 ? 20 : level < 30 ? 50 : 99;
      for (const n of [...numbers, result]) expect(Number.isInteger(n) && n >= 0 && n <= limit).toBe(true);
      if (p.first) {
        expect(answer(p.first)).toBe(p.b);
        expect(result).toBe(basketOrder(state).target);
      }
      if (p.op === "×" || p.op === "÷") {
        expect(p.b).toBeGreaterThanOrEqual(2);
        expect(p.b).toBeLessThanOrEqual(9);
        expect(p.op === "×" ? p.a : result).toBeGreaterThanOrEqual(2);
        expect(p.op === "×" ? p.a : result).toBeLessThanOrEqual(9);
      }
      if (!level) expect([p.a,p.op,p.b,result]).toEqual([3,"+",4,7]);
      creditAnswer(book,sow.id);
      expect(state.planted).toBe(false);
      plant(state);
      expect(farmErrand(state, "sow")).toBeUndefined();
      for (let round = 1; round < MAX_STAGE; round++) {
        expect(farmErrand(state, "grow")).toBeUndefined();
        for (const tool of ["water","spray"] as const) {
          state.tool = tool;
          for (const plot of state.plots) if (plot.crop) actOnPlot(state, plot.index);
        }
        const errand = farmErrand(state,"grow")!;
        expect(errand.id).toBe(`grow-${level}-${round}`);
        expect(errand.problem.prompt).toMatch(/\?$/);
        expect(state.round).toBe(round);
        creditAnswer(book, errand.id);
        grow(state);
      }
      expect(farmErrand(state, "grow")).toBeUndefined();
      state.tool = "harvest";
      for (let i=0; i<5; i++) {
        actOnPlot(state, i);
        if (i<3) expect(farmErrand(state,"pick")).toBeUndefined();
      }
      const pick = farmErrand(state,"pick")!;
      expect(pick.id).toBe(`pick-${level}-5`);
      expect(answer(pick.problem)).toBe(basketOrder(state).target-5);
      creditAnswer(book,pick.id);
    }
    saveBook(bag, book);
    const resumed = loadBook(bag);
    expect(resumed.credited).toEqual(book.credited);
    for (const id of book.credited) creditAnswer(resumed,id);
    expect(resumed.flowers).toBe(40 * 5);
  });
});

describe("market orders", () => {
  test("baskets, choices and unfinished attempts survive a trip back to the garden", () => {
    const bag = storage();
    const book = emptyBook();
    const round = marketRound(0,book.settings,false);
    round.settings!.input = "keypad";
    expect(book.settings.input).toBe("choice");
    expect(round.questions[0]).toMatchObject({a:3,op:"+",b:4});
    round.index = 1;
    round.independent.push(true);
    round.attempt.digits = "1";
    round.attempt.hint = true;
    saveOrders(bag,round);
    expect(loadOrders(bag)).toEqual(round);
    round.attempt.solved = true;
    round.independent.push(false);
    saveOrders(bag,round);
    expect(loadOrders(bag)).toEqual(round);
    round.independent.push(true);
    saveOrders(bag,round);
    expect(loadOrders(bag)).toBeUndefined();
    bag.setItem(MARKET_KEY,"{\"questions\":[{}]}");
    expect(loadOrders(bag)).toBeUndefined();
  });

  test("all four ranges of garden orders and custom practice have valid, reloadable arithmetic", () => {
    const bag = storage();
    for (const level of [0, 8, 17, 24, 39]) {
      for (const range of ["garden",20,100] as const) {
        for (const focus of Object.keys(focusGroups) as Focus[]) {
          const round = marketRound(level,{range,focus,input:"choice"},true);
          expect(round.questions.length).toBe(5);
          for (const q of round.questions) {
            expect(q.prompt).not.toMatch(/undefined|NaN/);
            expect(q.choices).toContain(answer(q));
            expect(focusGroups[focus]).toContain(q.op);
          }
          saveOrders(bag, round);
          expect(loadOrders(bag)).toEqual(round);
        }
      }
    }
  });
});
