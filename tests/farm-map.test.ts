import { describe, expect, it } from "vitest";
import { checkTask, draftFor, loadAtlas, nextTask, saveAtlas, TASKS, MAP_KEY, places } from "../src/game/farm-map";
import { plotJob } from "../src/game/plot-jobs";
import { spaceJob } from "../src/game/space-jobs";
import { nurseryJob } from "../src/game/shape-jobs";
import { blankState, loadState, saveState } from "../src/game/model";

function store() {
  const s = new Map<string, string>();
  return { getItem: (k:string) => s.get(k) ?? null, setItem:(k:string,v:string)=>s.set(k,v), removeItem:(k:string)=>s.delete(k) };
}
describe("farm map",()=>{
  it("restores separate drafts when changing location, level, and task",()=>{
    const storage=store();
    const garden=blankState();
    garden.stars=41; garden.level=7; garden.levelCorrect=2;
    saveState(storage,garden);
    const data=loadAtlas(storage);
    expect(places).toHaveLength(10);
    const t=data.topics;
    const bed=plotJob("field",0,0);
    draftFor(t.field,bed).cells.push(2,3);
    draftFor(t.field,bed).number="6";
    t.field.position=14;
    draftFor(t.field,plotJob("field",4,2)).cells.push(4);
    draftFor(t.fence,plotJob("fence",0,0)).edges.push("h:1:1");
    draftFor(t.barn,spaceJob("barn",0,0)).values[0]=2;
    t.nursery.position=10;
    const d=draftFor(t.nursery,nurseryJob(3,1));
    d.rotation=3; d.flipped=true;
    saveAtlas(storage,data);
    const restored=loadAtlas(storage);
    expect(restored).toEqual(data);
    expect(loadState(storage)).toEqual(garden);
    restored.topics.field.position=0;
    expect(draftFor(restored.topics.field,bed)).toMatchObject({cells:[2,3],number:"6"});
  });
  it("checks geometry and number together, even on a replay",()=>{
    const storage=store(), data=loadAtlas(storage);
    const t=data.topics.field, job=plotJob("field",0,0);
    const draft=draftFor(t,job);
    draft.number="6";
    expect(checkTask(t,job,draft).earned).toBe(false);
    draft.cells=[5,6,7,9,10,11];
    expect(checkTask(t,job,draft)).toEqual({error:"",earned:true});
    expect(nextTask(t)).toBe(1);
    saveAtlas(storage,data);
    const other=loadAtlas(storage).topics.field;
    expect(checkTask(other,job,draft)).toEqual({error:"",earned:false});
    expect(draftFor(other,job,true).cells).toHaveLength(0);
    expect(other.completed).toEqual([0]);
  });
  it("wraps around skipped levels without a prerequisite from another activity",()=>{
    const topic=loadAtlas(store()).topics.water;
    topic.position=TASKS-1;
    topic.completed=Array.from({length:TASKS},(_,i)=>i);
    expect(nextTask(topic)).toBe(-1);
    topic.completed.splice(6,1);
    expect(nextTask(topic)).toBe(6);
  });
  it("recovers safely from a broken or out-of-range save",()=>{
    const storage=store();
    storage.setItem(MAP_KEY,"{");
    expect(loadAtlas(storage).market).toBe(0);
    storage.setItem(MAP_KEY,JSON.stringify({topics:{barn:{position:-2,completed:[3,3,88,-1]}}}));
    expect(loadAtlas(storage).topics.barn).toMatchObject({position:0,completed:[3]});
  });
});
