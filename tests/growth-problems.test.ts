import { describe, expect, test } from "vitest";
import { blankState, LEVELS, plant, grow, actOnPlot, MAX_STAGE, awardAnswer, basketOrder, canAdvance } from "../src/game/model";
import { growthProblem } from "../src/game/growth-problems";
import { emptyBook, loadBook, saveBook, creditAnswer } from "../src/game/practice-book";
import { answer, operators, pickingProblem, withChoices } from "../src/game/practice";

describe("math from gardening", () => {
  test("the first level stays guided, subsequent gardens get four interruptions plus a harvest problem", () => {
    const book = emptyBook();
    for (const [level] of LEVELS.entries()) {
      const state = { ...blankState(), level };
      const ops = new Set<string>();
      expect(growthProblem(state)).toBeUndefined();
      plant(state);
      for (let round = 1; round < MAX_STAGE; round++) {
        expect(growthProblem(state)).toBeUndefined();
        for (const tool of ["water","spray"] as const) {
          state.tool = tool;
          for (const plot of state.plots) if (plot.crop) actOnPlot(state, plot.index);
        }
        const problem = growthProblem(state);
        if (level === 0) expect(problem).toBeUndefined();
        else {
          expect(problem).toBeTruthy();
          const q = withChoices(problem!);
          expect(q.prompt.match(/\d+/g)?.map(Number).sort()).toEqual([q.a,q.b].sort());
          expect(q.prompt).not.toMatch(/undefined|NaN/);
          expect(new Set(q.choices).size).toBe(4);
          expect(q.choices).toContain(answer(q));
          expect(q.choices.every(n => Number.isInteger(n) && n >= 0 && n < 100)).toBe(true);
          if (q.op === "÷" || q.op === "×") {
            for (const n of [q.b, q.op === "÷" ? answer(q) : q.a]) expect(n >= 2 && n <= 9).toBe(true);
          }
          ops.add(q.op);
          creditAnswer(book, `grow-${level}-${round}`);
          awardAnswer(state);
        }
        grow(state);
      }
      expect(growthProblem(state)).toBeUndefined();
      state.tool = "harvest";
      for (const plot of state.plots) {
        if (!plot.crop) continue;
        actOnPlot(state, plot.index);
        if (level && basketOrder(state).collected === 4) {
          const q = pickingProblem(state)!;
          expect(answer(q)).toBe(basketOrder(state).remaining);
          creditAnswer(book, `pick-${level}-4`);
          awardAnswer(state);
          ops.add(q.op);
        }
      }
      if (!level) continue;
      expect(ops.size).toBeGreaterThanOrEqual(3);
      expect([...ops].every(op => operators.includes(op as typeof operators[number]))).toBe(true);
      expect(canAdvance(state)).toBe(false);
      expect(state.levelCorrect).toBe(4);
      creditAnswer(book, `share-${level}`);
      awardAnswer(state);
      expect(canAdvance(state)).toBe(true);
    }
    let value = "";
    const store = { getItem: () => value, setItem: (_:string, v:string) => {value = v;}, removeItem: () => {} };
    saveBook(store, book);
    const resumed = loadBook(store);
    expect(resumed.credited).toEqual(book.credited);
    for (const id of book.credited) creditAnswer(resumed,id);
    expect(resumed.flowers).toBe(19 * 5);
  });
});
