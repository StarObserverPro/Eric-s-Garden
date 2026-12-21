import { describe, expect, test, vi } from "vitest";
import {
  farmErrand, marketRound, openErrand, resetErrands, saveErrand, swapErrand, untouched, type Phase,
} from "../src/game/farm-errands";
import { tierAt } from "../src/game/journey";
import { actOnPlot, basketOrder, blankState, grow, LEVELS, MAX_STAGE, plant } from "../src/game/model";
import { answer, expression, factKey } from "../src/game/practice";
import { emptyBook, isFact, recordSolution } from "../src/game/practice-book";

function memory() {
  const entries = new Map<string,string>();
  return {
    getItem: (k:string) => entries.get(k) ?? null,
    setItem: (k:string,v:string) => { entries.set(k,v); },
    removeItem: (k:string) => { entries.delete(k); },
  };
}

describe("planting, tending and picking variants", () => {
  test("each action starts with the lesson, then draws distinct, solvable problems from the current order", () => {
    for (const [level] of LEVELS.entries()) {
      const state = { ...blankState(), level };
      const limit = [basketOrder(state).target, 20, 50, 99][tierAt(level)]!;
      function check(phase: Phase) {
        const note = `level ${level + 1}, ${phase}, round ${state.round}, picked ${basketOrder(state).collected}`;
        const original = farmErrand(state, phase)!;
        const { deck, round } = openErrand(state, phase, memory())!;
        expect(deck.id).toBe(original.id);
        expect(round.questions[0]!.prompt).toBe(original.problem.prompt);
        expect(deck.pool.length, note).toBeGreaterThanOrEqual(4);
        const seen = new Set<string>();
        let q = round.questions[0]!;
        for (let i = 0; i < deck.pool.length; i++) {
          if (i) q = swapErrand(deck).questions[0]!;
          expect(isFact(q), note).toBe(true);
          expect(seen.has(factKey(q)), note).toBe(false);
          seen.add(factKey(q));
          expect(new Set(q.choices).size).toBe(4);
          expect(q.choices).toContain(answer(q));
          const numbers = expression(q).filter(n => typeof n === "number");
          expect(q.prompt.match(/\d+/g)?.map(Number).sort(), q.prompt).toEqual(numbers.sort());
          expect(Math.max(answer(q), ...numbers), note).toBeLessThanOrEqual(limit);
        }
        expect(factKey(swapErrand(deck).questions[0]!)).not.toBe(factKey(q));
      }
      check("sow");
      plant(state);
      for (let round = 1; round < MAX_STAGE; round++) {
        for (const tool of ["water", "spray"] as const) {
          state.tool = tool;
          for (const p of state.plots) if (p.crop) actOnPlot(state, p.index);
        }
        check("grow");
        grow(state);
      }
      state.tool = "harvest";
      for (const p of state.plots) {
        if (p.crop) actOnPlot(state, p.index);
        const { collected, complete } = basketOrder(state);
        if (collected >= 4 && !complete) check("pick");
      }
    }
  });

  test("page reload redeals only untouched prompts, returning to a draft preserves the child's work", () => {
    const state = blankState(), storage = memory();
    let { deck, round } = openErrand(state, "sow", storage)!;
    for (let i = 0; i < 10; i++) {
      saveErrand(storage, deck, round);
      expect(openErrand(state, "sow", storage)!.round).toEqual(round);
      const previous = factKey(round.questions[0]!);
      ({ deck, round } = openErrand(state, "sow", storage, true)!);
      expect(factKey(round.questions[0]!)).not.toBe(previous);
    }
    round.attempt.digits = "2";
    saveErrand(storage, deck, round);
    expect(openErrand(state, "sow", storage, true)!.round).toEqual(round);
    round = swapErrand(deck);
    saveErrand(storage, deck, round);
    expect(openErrand(state, "sow", storage, true)!.round).toEqual(round);
  });

  test("save restores the unfinished choice order and work, with one reward for the action", () => {
    const state = blankState(), storage = memory(), book = emptyBook();
    const { deck } = openErrand(state, "sow", storage)!;
    const round = swapErrand(deck);
    const question = round.questions[0]!;
    round.attempt.digits = "1";
    round.attempt.hint = true;
    round.attempt.wrong = [question.choices.find(n => n !== answer(question))!];
    saveErrand(storage, deck, round);
    const resumed = openErrand(state, "sow", storage)!;
    expect(resumed.round).toEqual(round);
    expect(resumed.deck.drawn).toEqual(deck.drawn);
    expect(openErrand({ ...state, level: 1 }, "sow", storage)!.round.attempt.digits).toBe("");
    recordSolution(book, question, false, deck.id);
    recordSolution(book, swapErrand(resumed.deck).questions[0]!, true, resumed.deck.id);
    expect(book.flowers).toBe(1);
    round.attempt.solved = true;
    saveErrand(storage, deck, round);
    expect(openErrand(state, "sow", storage)!.deck.drawn).toEqual(["3+4"]);
  });

  test("starting over discards the draft and deals another problem in every level", () => {
    const storage = memory();
    for (const [level] of LEVELS.entries()) {
      const state = { ...blankState(), level };
      const { deck, round } = openErrand(state, "sow", storage)!;
      round.attempt.digits = "9";
      saveErrand(storage, deck, round);
      resetErrands(storage);
      const fresh = openErrand(state, "sow", storage)!;
      expect(fresh.round.attempt.digits).toBe("");
      expect(fresh.deck.drawn).not.toEqual(deck.drawn);
    }
  });

  test("fresh market orders change the first fact even on an identical random draw", () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0.75);
    try {
      const { settings } = emptyBook();
      const first = marketRound(1, settings, true).questions[0]!;
      const next = marketRound(1, settings, true, undefined, first);
      expect(factKey(next.questions[0]!)).not.toBe(factKey(first));
      expect(untouched(next)).toBe(true);
      next.attempt.hint = true;
      expect(untouched(next)).toBe(false);
      next.attempt.hint = false;
      next.index = 1;
      expect(untouched(next)).toBe(false);
      expect(marketRound(1, settings, true, [first], first).questions[0]).toEqual(first);
    } finally { random.mockRestore(); }
  });
});
