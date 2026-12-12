import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { CROPS, LEVELS, blankState, plant, actOnPlot, MAX_STAGE, basketOrder } from "../src/game/model";
import { gardenQuestion, harvestEquation } from "../src/ui/arithmetic-learning";
import { equationText } from "../src/ui/arithmetic-art";

describe("question / action / visible mathematics use the same quantities", () => {
  test.each([
    [0, "tomato", "4 > 3"], [1, "corn", "3 > 2"],
    [2, "lettuce", "1 + 1 + 1 + 1 = 4"], [3, "2", "3 − 1 = 2"], [4, "6", "3 + 3 = 6"],
  ])("level %i names its column and derives its answer", (level, answer, equation) => {
    const state = blankState(); state.level = Number(level); plant(state);
    const before = JSON.stringify(state);
    const question = gardenQuestion(state);
    expect(question.source).toBe("target");
    expect(question.sourceLabel).toContain("不是已摘");
    expect(question.correct).toContain(answer);
    expect(question.choices.some(choice => question.correct.includes(choice.value))).toBe(true);
    for (const ref of question.references) expect(ref.count).toBe(basketOrder(state).lines.find(line => line.crop === ref.crop)?.target);
    expect(equationText(question.equation)).toBe(equation);
    expect(JSON.stringify(state)).toBe(before);

    // Complete via canonical harvest actions, then the displayed source changes
    // to actual collected counts, not an unrelated lifetime or target column.
    state.round = MAX_STAGE; state.tool = "harvest";
    state.plots.forEach(plot => { if (plot.crop) { plot.stage = MAX_STAGE; plot.pest = false; } });
    state.plots.forEach((_, index) => actOnPlot(state, index));
    const completed = JSON.stringify(state);
    const result = gardenQuestion(state);
    expect(result.source).toBe("collected");
    for (const ref of result.references) expect(ref.count).toBe(state.harvested[ref.crop]);
    expect(equationText(result.equation)).toBe(equation);
    const parts = harvestEquation(state);
    expect(parts.at(-1)).toBe(basketOrder(state).collected);
    expect(JSON.stringify(state)).toBe(completed);
  });

  test("both table columns use the displayed quantities within each route's range", () => {
    const prompts = new Set<string>();
    expect(LEVELS).toHaveLength(40);
    for (let level = 5; level < LEVELS.length; level++) {
      const state = { ...blankState(), level };
      const limit = [basketOrder(state).target, 20, 50, 99][Math.floor(level / 10)]!;
      for (const source of ["target", "collected"]) {
        if (source === "collected") state.harvested = { ...LEVELS[level]!.targets };
        const q = gardenQuestion(state);
        expect(q.source).toBe(source);
        expect(q.prompt).not.toMatch(/undefined|NaN|[一-龥]/);
        expect(prompts.has(q.prompt), q.prompt).toBe(false);
        prompts.add(q.prompt);
        const [a, op, b, , result] = q.equation.map(String);
        const counts = q.references.map(item => item.count);
        const sum = counts.reduce((total, value) => total + value, 0);
        const given = q.prompt.match(/\d+/g)?.map(Number) ?? [];
        // A story either compares the two rows directly or combines all
        // visible rows with exactly one number in the English question.
        if (!given.length) expect([Number(a), Number(b)]).toEqual(counts);
        else if (op === "×") expect([Number(a), Number(b)]).toEqual([sum, ...given]);
        else expect([Number(a), Number(b)]).toEqual([...given, sum]);
        if (op === "×" || op === "÷") {
          for (const factor of [Number(b), Number(op === "×" ? a : result)]) {
            expect(Number.isInteger(factor) && factor >= 2 && factor <= 9).toBe(true);
          }
        }
        for (const value of [Number(a), Number(b), ...q.choices.map(c => Number(c.value))]) {
          expect(Number.isInteger(value) && value >= 0 && value <= limit).toBe(true);
        }
        if (level >= 10 && level % 10 >= 7) expect(counts).toHaveLength(2);
      }
    }
  });

  test.each([10, 20, 30])("the route after level %i adds carrying and borrowing toward the end", start => {
    const plan = { ...blankState(), level: start + 8 };
    const [base, add, extra] = gardenQuestion(plan).equation;
    expect(add).toBe("+");
    expect(Number(base) % 10 + Number(extra)).toBeGreaterThanOrEqual(10);
    const harvest = { ...blankState(), level: start + 7, harvested: { ...LEVELS[start + 7]!.targets } };
    const [pots, subtract, plants] = gardenQuestion(harvest).equation;
    expect(subtract).toBe("−");
    expect(Number(pots) % 10).toBeLessThan(Number(plants));
  });

  test("a partial harvest never masquerades as the target or cumulative harvest", () => {
    const state = blankState(); plant(state);
    state.harvested = {carrot: 1}; state.totalHarvest = {carrot: 200, tomato: 100};
    expect(equationText(harvestEquation(state))).toBe("1 + 0 + 0 + 0 = 1");
    expect(gardenQuestion(state).references.find(line => line.crop === "carrot")?.count).toBe(3);
    expect(gardenQuestion(state).source).toBe("target");
  });

  test("archived arithmetic art still matches its recorded provenance", async () => {
    const root = new URL("../src/ui/art/arithmetic-r1/", import.meta.url);
    const provenance = JSON.parse(readFileSync(new URL("provenance.json", root), "utf8")) as {
      sourceSha256: Record<string, string>; runtimeSha256: string;
    };
    const sha256 = async (path: string): Promise<string> => {
      const bytes = new TextEncoder().encode(readFileSync(new URL(path, root), "utf8"));
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
    };
    expect(Object.keys(provenance.sourceSha256)).toHaveLength(4);
    for (const [name, hash] of Object.entries(provenance.sourceSha256)) expect(await sha256(`source/${name}`)).toBe(hash);
    expect(await sha256("runtime.svg")).toBe(provenance.runtimeSha256);
  });

  test("the inline toy sprite resolves its local symbols and distinguishes ÷ from =", () => {
    const sprite = readFileSync(new URL("../src/ui/arithmetic-toys.svg", import.meta.url), "utf8");
    const ids = [...sprite.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
    for (const [, ref] of sprite.matchAll(/(?:href="|url\()#([\w-]+)/g)) expect(ids).toContain(ref);
    for (const crop of Object.keys(CROPS)) expect(ids).toContain(`toy-crop-${crop}`);
    const divide = sprite.match(/<symbol id="toy-op-divide"[\s\S]*?<\/symbol>/)?.[0] ?? "";
    const equals = sprite.match(/<symbol id="toy-op-equals"[\s\S]*?<\/symbol>/)?.[0] ?? "";
    expect(divide.match(/href="#toy-bar"/g)).toHaveLength(1);
    expect(equals.match(/href="#toy-bar"/g)).toHaveLength(2);
    const dots = [...divide.matchAll(/<circle[^>]*cy="([\d.]+)"/g)].map(m => Number(m[1]));
    expect(dots).toHaveLength(2);
    expect(Math.min(...dots)).toBeLessThan(50);
    expect(Math.max(...dots)).toBeGreaterThan(50);
    expect(sprite).not.toMatch(/<script|<foreignObject|https?:\/\/(?!www.w3.org)/);
  });
});
