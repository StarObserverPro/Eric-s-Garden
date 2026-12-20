import { describe, expect, it } from "vitest";
import { emptyDraft } from "../src/game/geometry";
import { spaceJob, wet, profiles } from "../src/game/space-jobs";

describe("farm sprinkler and warehouse", () => {
  for (const zone of ["water", "barn"] as const) {
    for (let i = 0; i < 15; i++) it(`${zone} ${i + 1} can be built and cannot score untouched`, () => {
      const job = spaceJob(zone, Math.floor(i / 3), i % 3);
      const answer = { ...emptyDraft(), ...job.example };
      const saved = JSON.stringify(answer);
      expect(job.check({ ...emptyDraft(), ...job.initial })).not.toBe("");
      expect(job.check(answer)).toBe("");
      expect(JSON.stringify(answer)).toBe(saved);
      expect(job.check({ ...answer, values: [999] })).not.toBe("");
      if (job.numberLabel) {
        expect(job.check({ ...answer, number: "" })).not.toBe("");
        expect(job.check({ ...answer, number: "00" })).not.toBe("");
      }
    });
  }
  it("includes both edge rays even across north", () => {
    expect([0,1,2,3,4,5,6,7].filter(a => wet(a, 7, 2))).toEqual([0,1,7]);
    expect(wet(0, 0, 0)).toBe(true);
    expect(wet(1, 0, 0)).toBe(false);
  });
  it("requires the actual start directions and fan sizes, including the narrowest feasible coverage", () => {
    const expected = [[2,0],[6,0],[1,0], [0,0],[5,0],[7,0], [0,1],[6,2],[1,3]];
    for (let i = 0; i < 15; i++) {
      const job = spaceJob("water", Math.floor(i / 3), i % 3);
      if (job.kind !== "water") throw Error("wrong board");
      const { vegetables, hay } = job.plan;
      const valid: number[][] = [];
      const safe: number[][] = [];
      for (let a = 0; a < 8; a++) for (let w = 0; w <= 4; w++) {
        if (!job.check({ ...emptyDraft(), values: [a, w] })) valid.push([a, w]);
        const sprayed = Array.from({length:w+1}, (_, n) => (a+n)%8);
        if (vegetables.every(n => sprayed.includes(n)) && hay.every(n => !sprayed.includes(n))) safe.push([a,w]);
      }
      if (i < 9) expect(valid).toEqual([expected[i]]);
      else {
        const width = i < 12 ? i - 7 : Math.min(...safe.map(pair => pair[1]!));
        expect(valid).toEqual(safe.filter(([, w]) => w === width));
      }
    }
  });
  it("shows the front row at the left of the right projection", () => {
    expect(profiles({cols:3,rows:2}, [2,0,0, 0,3,1])).toEqual({front:[2,3,1],right:[3,2]});
  });
  it("accepts alternative reconstructions, but rules out a different box count", () => {
    const job = spaceJob("barn", 3, 0);
    const ok = (values:number[]) => job.check({ ...emptyDraft(), values }) === "";
    expect(ok([1,2,2,1])).toBe(true);
    expect(ok([2,1,1,2])).toBe(true);
    expect(ok([2,2,2,1])).toBe(false);
    expect(ok([2,2,1,1])).toBe(false);
  });
  it("matches the true minima and maxima over all buildable stacks", () => {
    for (const step of [0,1,2]) {
      const job = spaceJob("barn", 4, step);
      if (job.kind !== "barn") throw Error("wrong board");
      const {cols, rows, front, right} = job.plan;
      const counts: number[] = [], winners: number[] = [];
      for (let n = 0; n < 4 ** (cols * rows); n++) {
        const values = Array.from({ length:cols * rows }, (_, i) => (n >> (i*2)) & 3);
        const count = values.reduce((s,h)=>s+h,0);
        const a = front!.every((h, i) => Math.max(...values.filter((_, k) => k%cols === i)) === h);
        const b = right!.every((h, i) => Math.max(...values.slice((rows-1-i)*cols,(rows-i)*cols)) === h);
        if (a && b) counts.push(count);
        if (job.check({ ...emptyDraft(), values, number:String(count) }) === "") {
          expect(a && b).toBe(true);
          winners.push(count);
        }
      }
      const optimum = step === 2 ? Math.max(...counts) : Math.min(...counts);
      expect(winners).toEqual(counts.filter(n => n === optimum));
    }
  });
});
