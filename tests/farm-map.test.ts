import { describe, expect, it } from "vitest";
import { checkTask, draftFor, loadAtlas, nextTask, saveAtlas, TASKS, MAP_KEY, places,
  cardAt, deckFor, changeCard, restartStage, mapProgress, STEPS, POOL, untouched } from "../src/game/farm-map";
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
    expect(loadAtlas(storage).topics.barn).toMatchObject({position:0,completed:[9]});
  });
});

describe("rounds, rewards and construction",()=>{
  it("moves every old board into its own level without resetting an order",()=>{
    const storage=store();
    storage.setItem(MAP_KEY,JSON.stringify({
      topics:{fence:{position:14, completed:[1,3,11,13], drafts:{14:{edges:["v:1:2"],number:"7"}}}},
      market:12
    }));
    const data=loadAtlas(storage), t=data.topics.fence;
    expect(t.position).toBe(38);
    expect(t.completed).toEqual([1,9,29,37]);
    expect(t.cleared).toEqual(t.completed);
    expect(t.drafts[38]).toMatchObject({edges:["v:1:2"],number:"7"});
    expect(cardAt(t,t.position)).toBe(2);
    expect(data.market).toBe(12);
    saveAtlas(storage,data);
    expect(loadAtlas(storage)).toEqual(data);
  });

  it("redraws all nine slots, including six cards outside the old deck, for every pattern of paid slots",()=>{
    for (let mask=0;mask<1<<STEPS;mask++) {
      const t=loadAtlas(store()).topics.road;
      const initial=deckFor(t,0,()=>0);
      for(let i=0;i<STEPS;i++) if(mask & 1<<i) {
        t.completed.push(i);
        t.awards[i]=initial[i]!;
      }
      let old=initial;
      for (const random of [()=>0,()=>.999,()=>.356]) {
        restartStage(t,0,random);
        const deck=deckFor(t,0);
        expect(new Set(deck).size).toBe(STEPS);
        expect(deck.every((n,i)=>n!==old[i] && n>=0 && n<POOL)).toBe(true);
        expect(deck.filter(n=>!old.includes(n)).length).toBe(POOL-STEPS);
        expect(deck.every((n,i)=>t.completed.includes(i)||!Object.values(t.awards).includes(n))).toBe(true);
        old=deck;
      }
    }
  });
  it("keeps another level's drawing, and rewards only the still-unbuilt steps",()=>{
    const storage=store(), data=loadAtlas(storage), t=data.topics.field;
    t.position=9;
    draftFor(t,plotJob("field",1,0)).cells.push(2);
    t.position=0;
    const solve=()=>{
      const job=plotJob("field",0,cardAt(t,t.position));
      const d=draftFor(t,job);
      Object.assign(d,job.example);
      return checkTask(t,job,d);
    };
    expect(solve()).toEqual({error:"",earned:true});
    restartStage(t,0);
    expect(t.cleared).toEqual([]);
    expect(t.completed).toEqual([0]);
    expect(t.drafts[0]).toBeUndefined();
    expect(t.drafts[9]!.cells).toEqual([2]);
    expect(solve()).toEqual({error:"",earned:false});
    t.position=1;
    const id=cardAt(t,1), job=plotJob("field",0,id);
    const d=draftFor(t,job);
    expect(untouched(t,job)).toBe(true);
    d.number="2";
    expect(untouched(t,job)).toBe(false);
    expect(changeCard(t)).toBe(true);
    expect(cardAt(t,1)).not.toBe(id);
    expect(t.drafts[1]).toBeUndefined();
    expect(solve()).toEqual({error:"",earned:true});
    expect(t.cleared).toEqual([0,1]);
    data.seen.field=1;
    saveAtlas(storage,data);
    const after=loadAtlas(storage);
    expect(after).toEqual(data);
    const progress=mapProgress(blankState(),after);
    expect(progress.field).toEqual({count:2,previous:1,total:45});
    expect(progress.fence).toEqual({count:0,previous:0,total:45});
  });
  it("keeps the visible work independent of stars and market overflow",()=>{
    const s=blankState(), data=loadAtlas(store());
    s.level=7; s.stars=333; data.market=92; data.seen.market=42;
    expect(mapProgress(s,data).garden).toEqual({count:7,total:40,previous:0});
    expect(mapProgress(s,data).market).toEqual({count:45,total:45,previous:42});
    expect(data.market).toBe(92);
  });
});
