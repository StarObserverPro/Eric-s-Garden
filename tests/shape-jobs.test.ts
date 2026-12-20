import { describe, expect, test } from "vitest";
import { emptyDraft, type Job, type Point } from "../src/game/geometry";
import { flowersJob, nurseryJob, orientPiece } from "../src/game/shape-jobs";

const solved = (job: Job) => ({ ...emptyDraft(), ...job.example });
const order = (cells: number[]) => [...cells].sort((a,b) => a-b);
const all = Array.from({length: 15}, (_, i) => [Math.floor(i / 3), i % 3] as const);

describe("working with trays and flowers", () => {
  for (const make of [nurseryJob, flowersJob]) {
    for (const [level, step] of all) {
      const job = make(level, step);
      test(job.title, () => {
        const draft = solved(job);
        const { cols, rows, fixed = [] } = job.grid!;
        const design = [...draft.cells, ...fixed];
        expect(cols).toBeLessThanOrEqual(8);
        expect(rows).toBeLessThanOrEqual(6);
        expect(design.every(i => Number.isInteger(i) && i >= 0 && i < cols * rows)).toBe(true);
        expect(design.length).toBe(new Set(design).size);
        expect(job.check(draft)).toBe("");
        expect(job.check({...draft, cells: [...draft.cells].reverse()})).toBe("");
        expect(job.check({...draft, cells: draft.cells.slice(1)})).not.toBe("");
        expect(job.check({...draft, cells: [...draft.cells, draft.cells[0]!]})).not.toBe("");
        expect(job.check(emptyDraft())).not.toBe("");
        expect(job.prompt).toMatch(/^[a-zA-Z0-9 .,'?-]+$/);
        if (job.numberLabel) {
          expect(Number(draft.number)).toBeGreaterThan(0);
          expect(job.check({...draft, number: ""})).not.toBe("");
          expect(job.check({...draft, number: "0"})).not.toBe("");
        }
      });
    }
  }

  test("straight rows may be vertical but cannot wrap around the board", () => {
    const job = nurseryJob(0,0);
    expect(job.check({...emptyDraft(), cells: [4,9,14]})).toBe("");
    expect(job.check({...emptyDraft(), cells: [4,5,6]})).not.toBe("");
    expect(job.check({...emptyDraft(), cells: [0,1,3]})).not.toBe("");
  });

  test("a slide preserves shape and orientation and applies each direction exactly once", () => {
    const job = nurseryJob(1,2);
    const draft = {...emptyDraft(), cells: [9,10,16,17], number: "8"};
    expect(job.check(draft)).toBe("");
    expect(job.check({...draft, cells: [8,9,15,16]})).not.toBe("");
    expect(job.check({...draft, cells: [10,11,15,16]})).not.toBe("");
  });

  test("turns in screen coordinates rotate clockwise and keep the same footprint after a full turn", () => {
    const piece: Point[] = [[0,0],[0,1],[0,2],[1,2]];
    expect(orientPiece(piece, 1)).toEqual([[2,0],[1,0],[0,0],[0,1]]);
    expect(orientPiece(piece, 1, true)).toEqual([[2,1],[1,1],[0,1],[0,0]]);
    expect(orientPiece(piece, 4)).toEqual(piece);
    expect(orientPiece(orientPiece(piece, 0, true), 0, true)).toEqual(piece);
  });

  test("every tray solution can actually be placed, and every mirror challenge needs a flip", () => {
    for (const [level, step] of all.slice(6)) {
      const job = nurseryJob(level, step);
      const { piece, cols, rows, flip } = job.grid!;
      const draft = solved(job);
      const solutions: {turn: number; mirrored: boolean; cells: number[]}[] = [];
      for (const mirrored of flip ? [false,true] : [false]) {
        for (let turn = 0; turn < 4; turn++) {
          const shape = orientPiece(piece!, turn, mirrored);
          for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
            if (shape.some(([u,v]) => x + u >= cols || y + v >= rows)) continue;
            const cells = shape.map(([u,v]) => (y + v) * cols + x + u);
            if (!job.check({...draft, cells, rotation: turn, flipped: mirrored}))
              solutions.push({turn, mirrored, cells: order(cells)});
          }
        }
      }
      expect(solutions).toContainEqual({turn: draft.rotation, mirrored: draft.flipped, cells: order(draft.cells)});
      if (level === 2) expect(solutions.every(s => s.turn !== 0)).toBe(true);
      if (level === 3) expect(solutions.every(s => s.mirrored)).toBe(true);
      if (level === 4 && step === 0)
        expect(new Set(solutions.map(s => String(s.cells))).size).toBe(2);
    }
  });

  test("mirror lines through existing flowers do not duplicate them", () => {
    const vertical = flowersJob(0,2), horizontal = flowersJob(1,2);
    expect(vertical.check({...emptyDraft(), cells: [8,13,14,18], number: "11"})).toBe("");
    expect(horizontal.check({...emptyDraft(), cells: [7,19,20], number: "3"})).toBe("");
    expect(flowersJob(2,0).check({...emptyDraft(), cells: [4,12,9]})).toBe("");
    expect(flowersJob(2,1).check({...emptyDraft(), cells: [15,7,14,10,13]})).toBe("");
  });

  test("a half turn reverses both coordinates, a quarter turn requires all four positions", () => {
    const half = flowersJob(3,0), quarter = flowersJob(3,2);
    expect(half.check({...emptyDraft(), cells: [15,14,9]})).toBe("");
    expect(half.check({...emptyDraft(), cells: [3,2,5]})).not.toBe("");
    expect(quarter.check({...emptyDraft(), cells: [3,15,12,14,8], number: "5"})).toBe("");
  });

  test("an original design may use the axes, but it must still match both ways", () => {
    const job = flowersJob(4,2);
    expect(job.check({...emptyDraft(), cells: [2,7,10,11,13,14,17,22]})).toBe("");
    expect(job.check({...emptyDraft(), cells: [0,4,5,9,10,14,20,24]})).not.toBe("");
    expect(job.check({...emptyDraft(), cells: [0,1,5,6,15,16,20,21]})).not.toBe("");
  });
});
