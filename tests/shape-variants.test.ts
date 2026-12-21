import { expect, test } from "vitest";
import { emptyDraft, type JobMaker } from "../src/game/geometry";
import { flowersJob, nurseryJob, orientPiece } from "../src/game/shape-jobs";

const stages = [0,1,2,3,4];
const options = Array.from({length:15},(_,i)=>i);
const key = (cells:number[]) => [...cells].sort((a,b)=>a-b).join();

function checkBank(make:JobMaker,level:number) {
  const items=new Set<string>(), texts=new Set<string>(), layouts=new Set<string>();
  for (const option of options) {
    const job=make(level,option), g=job.grid!;
    const draft={...emptyDraft(), ...job.example};
    const all=[...draft.cells,...g.fixed??[]];
    const context=job.prompt+" ("+option+")";
    expect(new Set(all).size, context).toBe(all.length);
    expect(all.every(i=>Number.isInteger(i)&&i>=0&&i<g.cols*g.rows),context).toBe(true);
    expect(draft.cells.length,context).toBeGreaterThan(0);
    expect(job.check(draft),context).toBe("");
    expect(job.check({...draft,cells:draft.cells.slice(1)}),context).not.toBe("");
    expect(job.check({...draft,cells:[...draft.cells].reverse()}),context).toBe("");
    if (job.numberLabel) {
      expect(job.check({...draft,number:""}),context).not.toBe("");
      expect(job.check({...draft,number:"99"}),context).not.toBe("");
    }
    expect(job.prompt).toMatch(/^[a-zA-Z0-9 .,'?-]+$/);
    texts.add(job.prompt);
    items.add(JSON.stringify([job.prompt,g,job.initial]));
    layouts.add(JSON.stringify([g.cols,g.rows,g.axis,key(g.fixed??[]),g.piece,key(draft.cells)]));
  }
  expect(items.size).toBe(15);
  expect(layouts.size).toBe(15);
  expect(texts.size).toBeGreaterThanOrEqual(5);
}
test.each(stages)("15 distinct nursery tasks at stage %i",level=>checkBank(nurseryJob,level));
test.each(stages)("15 distinct flower tasks at stage %i",level=>checkBank(flowersJob,level));

test.each([2,3,4])("nursery trays at stage %i are reachable with the actual controls",level=>{
  for (const option of options) {
    const job=nurseryJob(level,option);
    const { piece, flip, cols, rows, fixed=[] }=job.grid!;
    const draft={...emptyDraft(), ...job.example};
    let reachable=false;
    for (const flipped of flip ? [false,true] : [false]) for (let rotation=0; rotation<4; rotation++) {
      const coords=orientPiece(piece!,rotation,flipped);
      for (let y=0;y<rows;y++) for (let x=0;x<cols;x++) {
        if (coords.some(([u,v])=>x+u>=cols||y+v>=rows)) continue;
        const cells=coords.map(([u,v])=>(y+v)*cols+x+u);
        if (cells.some(i=>fixed.includes(i))) continue;
        if (job.check({...draft,cells,rotation,flipped})) continue;
        if (level===2) expect(rotation).not.toBe(0);
        if (level===3) expect(flipped).toBe(true);
        if (draft.rotation===rotation && draft.flipped===flipped && key(draft.cells)===key(cells))
          reachable=true;
      }
    }
    expect(reachable,job.prompt+" ("+option+")").toBe(true);
  }
});

test("open beds accept other valid designs, including flowers on a line",()=>{
  for (const [step,cells] of [
    [6,[5,6,9,10]], [10,[6,8,16,18,10,14]], [14,[1,4,25,28,6,11,18,23,13,16]],
  ] as const) {
    const job=flowersJob(4,step);
    expect(job.check({...emptyDraft(),cells:[...cells]})).toBe("");
    expect(job.check({...emptyDraft(),cells:[3,...cells.slice(1)]})).not.toBe("");
  }
});
