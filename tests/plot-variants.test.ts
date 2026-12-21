import { expect, test } from "vitest";
import { emptyDraft } from "../src/game/geometry";
import { plotJob } from "../src/game/plot-jobs";

const steps = Array.from({ length: 15 }, (_, i) => i);

test("every plot lesson has 15 different, playable tasks", () => {
  const prompts = new Set<string>();
  for (const zone of ["field", "fence", "road", "share"] as const) {
    for (let level = 0; level < 5; ++level) {
      const variants = new Set<string>();
      for (const step of steps) {
        const job = plotJob(zone, level, step), grid = job.grid!;
        variants.add(JSON.stringify([job.prompt, grid, job.initial]));
        prompts.add(job.prompt);
        expect(job.prompt.length).toBeLessThan(125);
        expect(grid.cols <= 8 && grid.rows <= 6).toBe(true);
        const answer = { ...emptyDraft(), ...job.example };
        expect(job.check(answer), job.prompt).toBe("");
        expect(job.check({ ...answer, cells: [...answer.cells].reverse(), edges: [...answer.edges].reverse() })).toBe("");
        expect(job.check({ ...emptyDraft(), number: answer.number }), job.prompt).toBeTruthy();
        if (job.numberLabel) {
          expect(answer.number).toMatch(/^\d{1,2}$/);
          expect(job.check({ ...answer, number: "" })).toBeTruthy();
          expect(job.check({ ...answer, number: "0" })).toBeTruthy();
        }
        const cells = [...(grid.fixed ?? []), ...(grid.blocked ?? []), ...answer.cells];
        expect(new Set(cells).size).toBe(cells.length);
        expect(cells.every(n => Number.isInteger(n) && n >= 0 && n < grid.cols * grid.rows)).toBe(true);
        if (grid.mode === "edges") {
          for (const edge of answer.edges) {
            expect(edge).toMatch(/^[hv]:\d+:\d+$/);
            const [dir, x, y] = edge.split(":");
            expect(Number(x)).toBeLessThan(grid.cols + Number(dir === "v"));
            expect(Number(y)).toBeLessThan(grid.rows + Number(dir === "h"));
          }
          expect(job.check({ ...answer, edges: answer.edges.slice(1) })).toBeTruthy();
          expect(job.check({ ...answer, edges: answer.edges.concat(answer.edges[0]!) })).toBeTruthy();
        } else {
          expect(job.check({ ...answer, cells: answer.cells.concat(answer.cells[0]!) })).toBeTruthy();
          expect(job.check({ ...answer, cells: answer.cells.concat(grid.cols * grid.rows) })).toBeTruthy();
        }
      }
      expect(variants.size, zone + " level " + level).toBe(15);
    }
  }
  expect(prompts.size).toBe(300);
});

test("children can choose either part of a split path or field", () => {
  for (const [zone, level] of [["road", 1], ["share", 3], ["share", 4]] as const) {
    for (const step of steps) {
      const job = plotJob(zone, level, step), grid = job.grid!;
      const cells = Array.from({ length: grid.rows * grid.cols }, (_, i) => i)
        .filter(i => !grid.blocked?.includes(i) && !job.example.cells!.includes(i));
      expect(job.check({ ...emptyDraft(), ...job.example, cells }), job.prompt).toBe("");
    }
  }
});

test("the best fence fits the board and all tied rectangles count", () => {
  for (const level of [3, 4]) for (const step of steps) {
    const job = plotJob("fence", level, step), { cols, rows } = job.grid!;
    if (!job.prompt.includes("shortest") && !job.prompt.includes("largest")) continue;
    const target = Number(job.prompt.match(/\d+/)![0]);
    const number = Number(job.example.number);
    for (let w = 1; w <= cols; ++w) for (let h = 1; h <= rows; ++h) {
      const area = w * h, perimeter = 2 * (w + h);
      if ((level === 3 ? area : perimeter) !== target) continue;
      const score = level === 3 ? perimeter : area;
      expect(level === 3 ? score >= number : score <= number).toBe(true);
      const cells = Array.from({ length: area }, (_, i) => i % w + Math.floor(i / w) * cols);
      expect(job.check({ ...emptyDraft(), cells, number: String(number) }) === "", job.prompt).toBe(score === number);
    }
  }
});
