import { describe, expect, test } from "vitest";
import {
  LEVELS, MAX_STAGE, actOnPlot, basketOrder, blankState, plant, putInBasket, sharingProgress, startSharing,
} from "../src/game/model";
import { SCENES, sceneAt } from "../src/game/journey";
import { gardenQuestion } from "../src/ui/arithmetic-learning";
import { hintText, explanation } from "../src/ui/practice-visual";
import {
  answer, deal, expression, factKey, focusGroups, operators, pickingProblem, ROUND_SIZE, withChoices, type Focus, type Range, type Settings,
} from "../src/game/practice";
import {
  BOOK_KEY, creditAnswer, emptyBook, flagForReview, loadBook, recordSolution, reviewQuestions, saveBook,
} from "../src/game/practice-book";

const opts: Settings = { range: "garden", focus: "all", input: "choice" };
function rng(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

describe("garden arithmetic", () => {
  test.each(LEVELS.map((_, i) => i))("level %i always has a playable hand in every focus", level => {
    const state = blankState();
    state.level = level;
    for (const planted of [false, true]) {
      if (planted) plant(state);
      const original = JSON.stringify(state);
      for (const focus of Object.keys(focusGroups) as Focus[]) {
        for (const range of ["garden", 20, 100] as Range[]) {
          for (const random of [() => 0, rng(level + 12)]) {
            const cards = deal(state, { ...opts, range, focus }, random);
            expect(cards).toHaveLength(ROUND_SIZE);
            expect(new Set(cards.map(factKey)).size).toBe(ROUND_SIZE);
            const starter = range === "garden" && focus === "all" && !level && !planted;
            expect(new Set(cards.map(q => q.op))).toEqual(new Set(focusGroups[starter ? "addSub" : focus]));
            for (const q of cards) {
              const result = answer(q);
              expect(q.prompt).toMatch(/^[A-Za-z].*\?$/);
              expect(q.prompt).not.toMatch(/[\u4e00-\u9fff]/);
              const numbers = q.prompt.match(/\d+/g)!.map(Number);
              const expected = q.first ? [q.first.a, q.first.b, q.op === "÷" || q.op === "×" ? q.b : q.a] : [q.a, q.b];
              expect(numbers.sort()).toEqual(expected.sort());
              const gardenMax = level < 10 ? basketOrder(state).target : level < 20 ? 20 : level < 30 ? 50 : 99;
              const max = range === "garden" ? gardenMax : Math.min(range, 99);
              expect(q.a <= max && q.b <= max && result <= max).toBe(true);
              expect(result >= 0 && Number.isInteger(result)).toBe(true);
              expect(q.choices).toContain(result);
              expect(new Set(q.choices).size).toBe(4);
              expect(q.choices.every(x => Number.isSafeInteger(x) && x >= 0 && x <= max)).toBe(true);
              for (const step of q.first ? [q, q.first] : [q]) {
                if (step.op === "÷") {
                  expect(step.a % step.b).toBe(0);
                  expect(step.b >= 2 && answer(step) >= 2 && step.b <= 9 && answer(step) <= 9).toBe(true);
                }
                if (step.op === "×") expect(step.a >= 2 && step.b >= 2 && step.a <= 9 && step.b <= 9).toBe(true);
                expect(answer(step) <= max).toBe(true);
              }
            }
          }
        }
      }
      expect(JSON.stringify(state)).toBe(original);
    }
  });

  test("each stop changes regrouping and table facts inside its range", () => {
    for (let level = 10; level < 40; level++) {
      const stage = level % 10;
      for (const random of [() => 0, rng(level), () => .9999]) {
        const cards = deal({ ...blankState(), level }, opts, random).slice(0, 4);
        const byOp = (op: typeof operators[number]) => cards.find(q => q.op === op)!;
        expect(cards.every(q => q.source === SCENES[sceneAt(level)])).toBe(true);
        const sum = byOp("+"), diff = byOp("−");
        const product = byOp("×"), quotient = byOp("÷");
        for (const [a, b] of [[sum.a, sum.b], [answer(diff), diff.b]] as const) {
          const ones = a % 10 + b % 10;
          if (stage < 3) expect(ones).toBeLessThan(10);
          else if (stage < 6) expect(ones).toBe(10);
          else expect(ones).toBeGreaterThan(10);
        }
        for (const [a, b] of [[product.a, product.b], [answer(quotient), quotient.b]] as const) {
          if (stage < 3) expect(Math.min(a,b)).toBeLessThanOrEqual(level < 20 ? 2 : level < 30 ? 3 : 5);
          if (stage >= 6) expect(Math.min(a,b)).toBeGreaterThanOrEqual(level < 20 ? 3 : level < 30 ? 6 : 7);
        }
        // No subtraction or division can be answered by simply reading
        // its inverse from an earlier story in the same set.
        expect([sum.a, sum.b].sort()).not.toEqual([answer(diff), diff.b].sort());
        expect([product.a, product.b].sort()).not.toEqual([answer(quotient), quotient.b].sort());
      }
    }
  });

  test("all forty picking prompts have different stories at the same milestone", () => {
    const prompts = LEVELS.map((_, level) => {
      const state = { ...blankState(), level, tool: "harvest" as const };
      plant(state);
      state.round = MAX_STAGE;
      for (const plot of state.plots.slice(0, 4)) {
        plot.stage = MAX_STAGE;
        actOnPlot(state, plot.index);
      }
      const story = pickingProblem(state)!;
      expect(story.b).toBe(4);
      expect(story.prompt).toMatch(/^[A-Za-z].*\?$/);
      return story.prompt.replace(/\d+/g, "#");
    });
    expect(new Set(prompts).size).toBe(40);
  });

  test("sowing, full rows, irrigation and harvest supply the first question", () => {
    const state = blankState();
    state.totalHarvest = { carrot: 300, tomato: 11 };
    const first = () => deal(state, opts, rng(1))[0]!;
    expect(first()).toMatchObject({ a: 3, op: "+", b: 4, crop: "carrot", second: "tomato" });
    plant(state);
    expect(first()).toMatchObject({ a: 2, op: "×", b: 4, scene: "rows" });
    state.tool = "water";
    for (let i = 0; i < 10; i++) actOnPlot(state, i);
    expect(first()).toMatchObject({ a: 10, op: "−", b: 10, scene: "water" });
    expect(first().choices).toContain(0);
    state.round = MAX_STAGE;
    state.plots.forEach(plot => plot.stage = MAX_STAGE);
    state.tool = "harvest";
    actOnPlot(state, 0);
    expect(first()).toMatchObject({ a: 10, op: "−", b: 1, source: "正在收菜" });
  });

  test.each(LEVELS.map((_, i) => i))("level %i sharing uses this basket and never alters real placements", level => {
    const state = blankState();
    state.level = level;
    plant(state);
    state.round = MAX_STAGE;
    state.plots.forEach(plot => plot.stage = MAX_STAGE);
    state.plots.forEach((_, i) => actOnPlot(state, i));
    startSharing(state);
    putInBasket(state, 0);
    const before = JSON.stringify(state);
    const p = deal(state, opts, rng(1))[0]!;
    expect(p.op).toBe("÷");
    expect(p.a).toBe(basketOrder(state).collected);
    expect(p.b).toBe(sharingProgress(state).baskets.length);
    expect(answer(p)).toBe(sharingProgress(state).each);
    for (const op of operators) expect(deal(state, { ...opts, focus: op })).toHaveLength(5);
    expect(JSON.stringify(state)).toBe(before);
  });

  test("two-step expressions display the right operands and survive review intact", () => {
    for (const range of ["garden", 20, 100] as Range[]) {
      const cards = deal(blankState(), { ...opts, range, focus: "steps" }, rng(42));
      const book = emptyBook();
      for (const p of cards) {
        const step = p.first!;
        expect(step).toBeDefined();
        if (p.op === "×" || p.op === "÷") {
          expect(answer(step)).toBe(p.a);
          expect(expression(p)).toEqual(["(", step.a, step.op, step.b, ")", p.op, p.b]);
        } else {
          expect(answer(step)).toBe(p.b);
          expect(expression(p)).toEqual([p.a, p.op, step.a, step.op, step.b]);
        }
        flagForReview(book, p);
      }
      const restored = loadBook({ getItem: () => JSON.stringify(book), setItem() {}, removeItem() {} });
      expect(reviewQuestions(restored).map(factKey)).toEqual(cards.map(factKey));
      expect(reviewQuestions(restored).map(answer)).toEqual(cards.map(answer));
    }
  });

  test("zero and 99 have four distinct legal options", () => {
    for (const op of ["+", "−"] as const) {
      const q = withChoices({ a: 50, op, b: op === "+" ? 49 : 50, source: "", prompt: "" }, rng(3));
      expect(q.choices).toContain(op === "+" ? 99 : 0);
      expect(new Set(q.choices).size).toBe(4);
      expect(q.choices.every(x => x >= 0 && x <= 99)).toBe(true);
    }
  });

  test.each(LEVELS.map((_, i) => i).slice(1))("level %i picking stories follow each real harvest", level => {
    const state = { ...blankState(), level };
    expect(pickingProblem(state)).toBeUndefined();
    plant(state);
    state.round = MAX_STAGE;
    state.tool = "harvest";
    for (const plot of state.plots) {
      if (!plot.crop) continue;
      plot.stage = MAX_STAGE;
      const result = actOnPlot(state, plot.index);
      const order = basketOrder(state);
      const story = pickingProblem(state);
      if (order.complete) expect(story).toBeUndefined();
      else {
        expect(result.toast).toBeUndefined();
        expect(story!.prompt).not.toMatch(/[\u4e00-\u9fff]/);
        expect(story!.prompt.match(/\d+/g)!.map(Number).sort()).toEqual([order.target, order.collected].sort());
        expect(answer(story!)).toBe(order.remaining);
      }
    }
  });

  test("the introductory hand uses small sums and differences, then mixed practice opens up", () => {
    const state = blankState();
    const starter = deal(state, opts, rng(2));
    expect(starter[0]).toMatchObject({ a: 3, op: "+", b: 4 });
    expect(starter.every(q => answer(q) <= 10 && (q.op === "+" || q.op === "−"))).toBe(true);
    expect(new Set(deal(state, opts, rng(2), true).map(q => q.op))).toEqual(new Set(operators));
  });

  test("table questions use real counts and rotate the operation after harvest", () => {
    const random = rng(32);
    const places = new Set<number>(), seen = new Set<string | number>();
    for (let level = 0; level < LEVELS.length; level++) {
      const state = { ...blankState(), level };
      const plan = gardenQuestion(state, random);
      state.harvested = { ...LEVELS[level]!.targets };
      const actual = gardenQuestion(state, random);
      if (level >= 5) expect(actual.prompt).not.toBe(plan.prompt);
      for (const q of [plan, actual]) {
        places.add(q.choices.findIndex(c => q.correct.includes(c.value)));
        expect(q.choices).toHaveLength(3);
        expect(q.choices.filter(c => q.correct.includes(c.value))).toHaveLength(1);
        expect(q.prompt).toMatch(/^[A-Za-z].*\?$/);
        expect(q.references.length).toBeGreaterThan(0);
        for (const ref of q.references) expect(ref.count).toBe(state.harvested[ref.crop]);
        if (level < 5) continue;
        const [a, op, b, equal, value] = q.equation;
        expect(equal).toBe("=");
        seen.add(op!);
        const result = answer({ a: Number(a), op: op as typeof operators[number], b: Number(b) });
        expect(Number.isInteger(result) && result >= 0 && result <= 99).toBe(true);
        expect(value).toBe(result);
        expect(q.correct).toEqual([String(result)]);
      }
    }
    expect(seen).toEqual(new Set(operators));
    expect(places).toEqual(new Set([0, 1, 2]));
  });

  test("custom activity hints and explanations take precedence over generic crop units", () => {
    const q = { ...deal(blankState(), opts)[0]!, hint: "先数数水壶。", explanation: "还要两壶水。" };
    expect(hintText(q)).toBe(q.hint);
    expect(explanation(q)).toBe(q.explanation);
  });

  test("choices vary in position across seeds", () => {
    const random = rng(11);
    const positions = new Set<number>();
    for (let i = 0; i < 12; i++) {
      for (const q of deal(blankState(), { ...opts, range: 100 }, random)) positions.add(q.choices.indexOf(answer(q)));
    }
    expect(positions.size).toBe(4);
  });
});

describe("local practice notes", () => {
  test("only correct answers count across sessions, including 10 and 20, with no replay credit", () => {
    let json = JSON.stringify({ flowers: 8 }); // older notebook
    const storage = { getItem: () => json, setItem: (_: string, v: string) => { json = v; }, removeItem: () => {} };
    let book = loadBook(storage);
    const p = deal(blankState(), opts)[0]!;
    flagForReview(book, p);
    expect(book.flowers).toBe(8);
    expect(creditAnswer(book, "table-0-target")).toBe(false);
    saveBook(storage, book);
    book = loadBook(storage);
    expect(creditAnswer(book, "table-0-target")).toBe(false);
    expect(recordSolution(book, p, false, "pick-1-2")).toBe(true);
    expect(recordSolution(book, p, false, "pick-1-2")).toBe(false);
    expect(book.flowers).toBe(10);
    expect(book.tally["+"]).toEqual({ solved: 1, first: 0 });
    for (let i = 11; i < 20; i++) expect(recordSolution(book, p, true)).toBe(false);
    expect(creditAnswer(book, "share-1")).toBe(true);
    expect(creditAnswer(book, "share-1")).toBe(false);
    expect(book.flowers).toBe(20);
  });

  test("a retry never doubles the total, one later independent answer retires the fact", () => {
    const book = emptyBook();
    const q = deal(blankState(), opts)[0]!;
    flagForReview(book, q);
    flagForReview(book, q);
    recordSolution(book, q, false);
    expect(book.tally["+"]).toEqual({ solved: 1, first: 0 });
    expect(book.review).toEqual([{ a: 3, op: "+", b: 4 }]);
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k) };
    saveBook(storage, book);
    expect([...store.keys()]).toEqual([BOOK_KEY]);
    expect(store.get(BOOK_KEY)).not.toContain("prompt");
    const loaded = loadBook(storage);
    expect(loaded).toEqual(book);
    const [retry] = reviewQuestions(loaded);
    expect(retry!.source).toBe("再练一次");
    recordSolution(loaded, retry!, true);
    expect(loaded.tally["+"]).toEqual({ solved: 2, first: 1 });
    expect(loaded.review).toEqual([]);
  });

  test("tolerates bad math, stale preferences, blocked storage and a large review queue", () => {
    const storage = { getItem: () => JSON.stringify({
      settings: { focus: "__proto__", range: 500 }, tally: { "×": { solved: 2, first: 3 } },
      review: [null, { a: 3, op: "÷", b: 0 }, { a: 12, op: "÷", b: 5 }, { a: 3, op: "−", b: 5 }, { a: 9, op: "×", b: 7 }],
    }), setItem: () => { throw Error("denied"); }, removeItem: () => {} };
    const book = loadBook(storage);
    expect(book.settings).toEqual(opts);
    expect(book.tally["×"].first).toBe(2);
    expect(book.review).toEqual([{ a: 9, op: "×", b: 7 }]);
    for (let i = 1; i <= 50; i++) flagForReview(book, { a: i, op: "+", b: 2 });
    expect(book.review).toHaveLength(24);
    expect(reviewQuestions(book)).toHaveLength(5);
    expect(() => saveBook(storage, book)).not.toThrow();
    expect(loadBook({ ...storage, getItem: () => "{" })).toEqual(emptyBook());
  });
});
