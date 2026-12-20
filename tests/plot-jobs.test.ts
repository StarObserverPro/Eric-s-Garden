import { describe, expect, test } from "vitest";
import { emptyDraft, type Job } from "../src/game/geometry";
import { plotJob } from "../src/game/plot-jobs";

function result(job: Job, cells: number[], number = "") {
  return job.check({ ...emptyDraft(), cells, number });
}

describe("farm plots", () => {
  test("60 distinct jobs need an actual construction, and accept their sample in either order", () => {
    const titles = new Set<string>();
    for (const zone of ["field", "fence", "road", "share"] as const) {
      for (let level = 0; level < 5; level++) for (let step = 0; step < 3; step++) {
        const job = plotJob(zone, level, step), g = job.grid!;
        titles.add(job.prompt);
        expect(job.prompt.length).toBeLessThan(125);
        expect(g.cols <= 8 && g.rows <= 6).toBe(true);
        const answer = { ...emptyDraft(), ...job.example };
        const cells = [...answer.cells, ...(g.fixed ?? []), ...(g.blocked ?? [])];
        expect(cells.every(n => n >= 0 && n < g.rows * g.cols)).toBe(true);
        expect(new Set(cells).size).toBe(cells.length);
        for (const edge of answer.edges) {
          const [direction, xs, ys] = edge.split(":");
          expect(Number(xs)).toBeLessThan(g.cols + Number(direction === "v"));
          expect(Number(ys)).toBeLessThan(g.rows + Number(direction === "h"));
        }
        expect(job.check(answer), job.prompt).toBe("");
        expect(job.check({ ...answer, cells: [...answer.cells].reverse(), edges: [...answer.edges].reverse() })).toBe("");
        expect(job.check({ ...emptyDraft(), number: answer.number }), job.prompt).toBeTruthy();
        if (job.numberLabel) {
          expect(answer.number).toMatch(/^\d{1,2}$/);
          expect(job.check({ ...answer, number: "" })).toBeTruthy();
          expect(job.check({ ...answer, number: "0" })).toBeTruthy();
        }
        if (g.mode === "paint") {
          expect(job.check({ ...answer, cells: [...answer.cells, answer.cells[0]!] })).toBeTruthy();
          expect(job.check({ ...answer, cells: [...answer.cells, g.cols * g.rows] })).toBeTruthy();
        } else {
          expect(job.check({ ...answer, edges: answer.edges.slice(1) })).toBeTruthy();
          expect(job.check({ ...answer, edges: answer.edges.concat("h:0:0") })).toBeTruthy();
        }
      }
    }
    expect(titles.size).toBe(60);
  });

  test("area requires a solid rectangle but no particular location", () => {
    const job = plotJob("field", 0, 0);
    expect(result(job, [5, 6, 7, 9, 10, 11], "6")).toBe("");
    expect(result(job, [0, 1, 2, 3, 4, 5], "6")).toBeTruthy();
    expect(result(job, [0, 1, 4, 5, 8, 9], "6")).toBeTruthy(); // wrong orientation
    expect(result(job, [0, 1, 2, 4, 5, 6], "5")).toBeTruthy();
  });

  test("allow ties when rocks leave several largest rectangles", () => {
    const job = plotJob("field", 4, 1);
    expect(result(job, [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23], "12")).toBe("");
    const third = plotJob("field", 4, 2);
    expect(result(third, [0, 1, 6, 7, 12, 13, 18, 19], "8")).toBe("");
    expect(result(third, [4, 5, 10, 11, 16, 17, 22, 23], "8")).toBe("");
  });

  test("same number of missing squares, different outlines and shared boundaries", () => {
    const versions = [0, 1, 2].map(step => plotJob("fence", 1, step));
    expect(versions.map(v => v.grid!.fixed!.length)).toEqual([12, 11, 11]);
    expect(versions.map(v => v.example.edges!.length)).toEqual([14, 14, 16]);
    expect(versions[0]!.check({ ...emptyDraft(), ...versions[1]!.example })).toBeTruthy();
    expect([0, 1, 2].map(step => plotJob("fence", 2, step).example.edges!.length)).toEqual([14, 17, 24]);
  });

  test("same area may use more fence, same fence may enclose less area", () => {
    const beds = [0, 1, 2].map(step => plotJob("fence", 3, step));
    expect(beds.map(j => j.example.number)).toEqual(["16", "14", "14"]);
    expect(beds[2]!.check({ ...emptyDraft(), ...beds[0]!.example })).toBeTruthy();
    expect(result(beds[2]!, [0, 1, 2, 6, 7, 8, 12, 13, 14, 18, 19, 20], "14")).toBe("");
    const equalFence = [0, 1, 2].map(step => plotJob("fence", 4, step));
    expect(equalFence.map(j => j.example.number)).toEqual(["12", "15", "16"]);
    expect(equalFence[2]!.check({ ...emptyDraft(), ...equalFence[1]!.example })).toBeTruthy();
  });

  test("multiple shortest routes, no diagonals, row wrap, shortcuts through rocks or detours", () => {
    const job = plotJob("road", 4, 0);
    expect(result(job, [0, 1, 2, 3, 4], "5")).toBe("");
    expect(result(job, [6, 11, 12, 13, 8], "5")).toBe("");
    expect(result(job, [6, 7, 8], "5")).toBeTruthy();
    expect(result(job, [1, 2, 3, 4, 11], "5")).toBeTruthy();
    expect(result(job, [10], "5")).toBeTruthy();
    expect(result(job, [0, 1, 2, 3, 4, 8], "5")).toBeTruthy();
    expect([0, 1, 2].map(step => plotJob("road", 4, step).example.number)).toEqual(["5", "10", "13"]);
  });

  test("both cuts of the L work, either half can be marked", () => {
    const job = plotJob("road", 1, 0);
    for (const half of [[8, 9, 10, 11], [0, 1, 4, 5], [10, 11], [0, 1, 4, 5, 8, 9]])
      expect(result(job, half, "8")).toBe("");
    expect(result(job, [0, 1], "8")).toBeTruthy();
  });

  test("equal shares can look different, and a half turn preserves a shape", () => {
    const same = plotJob("share", 4, 0), different = plotJob("share", 4, 1);
    const shape = [0, 4, 5, 6, 8, 9];
    const complement = [1, 2, 3, 7, 10, 11];
    for (const partition of [shape, complement]) {
      expect(result(same, partition)).toBeTruthy();
      expect(result(different, partition)).toBe("");
    }
    // Two equal rectangles, then two halves related by a half turn.
    for (const partition of [[0, 1, 4, 5, 8, 9], [0, 1, 2, 3, 4, 5]]) {
      expect(result(same, partition)).toBe("");
      expect(result(different, partition)).toBeTruthy();
    }
    expect(result(different, [0, 2, 4, 6, 8, 10])).toBeTruthy();
    expect(result(plotJob("share", 0, 0), [0, 2, 5, 7], "4")).toBe(""); // no connectivity rule in early jobs
  });
});
