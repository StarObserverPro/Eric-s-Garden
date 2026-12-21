import { describe, expect, it } from "vitest";
import { emptyDraft } from "../src/game/geometry";
import { spaceJob } from "../src/game/space-jobs";

const slots = Array.from({length: 15}, (_, i) => i);
const levels = [0, 1, 2, 3, 4];

describe("sprinkler and warehouse question banks", () => {
  for (const zone of ["water", "barn"] as const) {
    it.each(levels)(zone + " level %i offers distinct, playable questions", level => {
      const jobs = slots.map(i => spaceJob(zone, level, i));
      const layouts = jobs.map(j => JSON.stringify([j.prompt, j.plan, j.initial]));
      expect(new Set(layouts).size).toBe(slots.length);
      expect(new Set(jobs.map(j => j.prompt)).size).toBeGreaterThan(2);
      for (const job of jobs) {
        const initial = {...emptyDraft(), ...job.initial};
        const solution = {...emptyDraft(), ...job.example};
        const snapshot = structuredClone(solution);
        expect(job.check(initial)).not.toBe("");
        expect(job.check(solution)).toBe("");
        expect(solution).toEqual(snapshot);
        expect(job.check({...solution, values: solution.values.map(() => -1)})).not.toBe("");
        if (job.numberLabel) {
          expect(job.check({...solution, number: ""})).not.toBe("");
          expect(job.check({...solution, number: "99"})).not.toBe("");
        }
      }
    });
  }

  it("accepts all safe positions with the requested or minimum width", () => {
    let multiple = 0;
    const positions = Array.from({length: 40}, (_, i) => [i % 8, Math.floor(i / 8)] as const);
    for (const level of levels) for (const slot of slots) {
      const job = spaceJob("water", level, slot);
      if (job.kind !== "water") throw Error("wrong board");
      const {vegetables, hay} = job.plan;
      const rays = [...vegetables, ...hay];
      expect(rays.every(n => Number.isInteger(n) && n >= 0 && n < 8)).toBe(true);
      expect(new Set(rays).size).toBe(rays.length);
      const allowed = positions.filter(([a, w]) => !job.check({...emptyDraft(), values: [a, w]}));
      if (level < 3) {
        expect(allowed).toEqual([job.example.values]);
        continue;
      }
      const safe = positions.filter(([a, w]) => {
        const sprayed = Array.from({length: w + 1}, (_, i) => (a + i) % 8);
        return vegetables.every(n => sprayed.includes(n)) && !hay.some(n => sprayed.includes(n));
      });
      const width = level === 4 ? Math.min(...safe.map(([, w]) => w)) : Number(job.prompt.match(/(\d+)-degree/)![1]) / 45;
      expect(allowed).toEqual(safe.filter(([, w]) => w === width));
      if (allowed.length > 1) multiple++;
    }
    expect(multiple).toBeGreaterThan(0);
  });

  it("checks every possible stack against the requested views, count and extrema", () => {
    // Independent of profiles() and of the example placement. In the right
    // view the first column of the picture is the front row of the pallet.
    for (const level of [2, 3, 4]) for (const slot of slots) {
      const job = spaceJob("barn", level, slot);
      if (job.kind !== "barn") throw Error("wrong board");
      const {cols, rows, front, right} = job.plan;
      const n = cols * rows;
      expect(n).toBeLessThanOrEqual(6);
      const required = Number(job.prompt.match(/\d+/)?.[0]);
      const accepted: number[] = [], matches: [number, number][] = [];
      for (let code = 0; code < 4 ** n; code++) {
        const values = Array.from({length:n}, (_, i) => (code >> (i * 2)) & 3);
        const total = values.reduce((sum, h) => sum + h, 0);
        if (!job.check({...emptyDraft(), values, number:String(total)})) accepted.push(code);
        if (front && !front.every((h, i) => h === Math.max(...values.filter((_, k) => k % cols === i)))) continue;
        if (right && !right.every((h, i) => h === Math.max(...values.slice((rows - i - 1) * cols, (rows - i) * cols)))) continue;
        if (level === 2 && front && right && values.filter(Boolean).length !== required) continue;
        if (level === 3 && (total !== required || values.includes(0))) continue;
        matches.push([code, total]);
      }
      const optimum = /fewest|smallest/.test(job.prompt) ? Math.min : Math.max;
      const best = optimum(...matches.map(([, total]) => total));
      expect(accepted).toEqual(matches.filter(([, n]) => level !== 4 || n === best).map(([code]) => code));
    }
  });
});
