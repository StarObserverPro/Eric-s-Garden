import {expect,it} from "vitest";
import * as T from "three";
import { makeFirstLandmark } from "../src/render/atlas-buildings";
import { makeSecondLandmark } from "../src/render/atlas-village";
import { makeGardenLife } from "../src/render/garden-life";
import { makeFieldModel } from "../src/render/field-model";
import { makeSpaceModel } from "../src/render/space-model";
import { makeMarketModel } from "../src/render/market-model";
import { places } from "../src/game/farm-map";
import { ROUTES } from "../src/game/journey";
import { emptyDraft,zones } from "../src/game/geometry";
import { plotJob } from "../src/game/plot-jobs";
import { flowersJob,nurseryJob } from "../src/game/shape-jobs";
import { spaceJob } from "../src/game/space-jobs";
import { marketRound } from "../src/game/farm-errands";
import { emptyBook } from "../src/game/practice-book";
import { blankState } from "../src/game/model";
import { visiblePlots } from "../src/render/view";

function pose(group:T.Group) {
  const values:number[]=[];
  group.updateMatrixWorld();
  group.traverse(o=>{
    if (o instanceof T.Mesh) values.push(...o.matrixWorld.elements,Number(o.visible));
  });
  expect(values.length).toBeGreaterThan(0);
  expect(values.every(Number.isFinite)).toBe(true);
  return values.map(x=>Math.round(x*1e5)).join(",");
}

it.each(places)("%s moves on its own and responds to attention without moving the entrance",id=>{
  const root = ["garden","market","nursery","field","fence"].includes(id)
    ? makeFirstLandmark(id) : makeSecondLandmark(id);
  const sample=(t:number,a:number)=>{
    root.userData.tick(t,a);
    expect(root.position.toArray()).toEqual([0,0,0]);
    return pose(root);
  };
  const idle=new Set<string>();
  let responsive=false;
  for(let i=0;i<19;i++) {
    const p=sample(.56*i,0);
    idle.add(p);
    if(sample(.56*i,1)!==p) responsive=true;
  }
  expect(idle.size).toBeGreaterThan(1);
  expect(responsive).toBe(true);
  expect(sample(0,0)).toEqual([...idle][0]);
});

it("all twelve garden stops react to tending a plot and settle for reduced motion",()=>{
  for (const {stops} of ROUTES) for (const scene of stops) {
    const a = new T.Group(), b = new T.Group(), plots=visiblePlots(blankState());
    const run=makeGardenLife(a,scene), control=makeGardenLife(b,scene);
    control(.4,0,false,plots);
    run(.1,0,false,plots);
    expect(pose(a)).not.toBe(pose(b));
    plots[0]!.watered=true;
    run(.4,0,false,plots);
    run(.8,0,false,plots);
    control(.8,0,false,visiblePlots(blankState()));
    expect(pose(a)).not.toBe(pose(b));
    run(1,0,true,plots);
    control(5,0,true,plots);
    expect(pose(a)).toBe(pose(b));
  }
});

it.each(zones)("%s keeps the draft and solution intact across idle and reduced-motion frames",zone=>{
  const draft=emptyDraft();
  const job=zone==="water" || zone==="barn" ? spaceJob(zone,0,0)
    : zone==="nursery" ? nurseryJob(0,0) : zone==="flowers" ? flowersJob(0,0) : plotJob(zone,0,0);
  Object.assign(draft,structuredClone(job.initial));
  const model="kind" in job
    ? makeSpaceModel(job as ReturnType<typeof spaceJob>,draft.values,()=>{throw Error("unexpected edit");})
    : makeFieldModel(zone,job.grid!,draft);
  const sample=(t:number,still=false)=>{
    model.tick!(t,still);
    return pose(model.group);
  };
  const original=structuredClone(draft);
  expect(new Set([sample(1),sample(1.8),sample(2.3),sample(3.7)]).size).toBeGreaterThan(1);
  expect(draft).toEqual(original);
  const solution=structuredClone(job.example);
  draft.values.splice(0,draft.values.length,...(solution.values??[]));
  Object.assign(draft,{...solution,values:draft.values});
  model.update!();
  const solved=structuredClone(draft);
  sample(3.8);
  expect(sample(4,true)).toBe(sample(6,true));
  expect(draft).toEqual(solved);
  expect(job.check(draft)).toBe("");
});

it("moves only actual goods and settles the last transfer on the scale",()=>{
  const question=marketRound(0,emptyBook().settings,false).questions[0]!;
  const order={question,count:0,completed:0,size:5,solved:false};
  const model=makeMarketModel(()=>order,()=>{throw Error("unexpected transfer");});
  const tray=model.group.getObjectByName("weighing pan")!.children[0]!;
  for(const count of [1,2,3,2,1,0,1]) {
    order.count=count;
    model.update!();
    model.tick!(count*.01);
    expect(tray.children.length).toBe(count);
  }
  model.tick!(2,true);
  const still=pose(model.group);
  expect(Math.abs(tray.children[0]!.position.x)).toBeLessThan(.6);
  model.tick!(4.8,true);
  expect(pose(model.group)).toBe(still);
  expect(order.count).toBe(1);
});

it.each(places)("%s builds up in stages and settles to a stable model",id=>{
  const make=["garden","market","nursery","field","fence"].includes(id) ? makeFirstLandmark : makeSecondLandmark;
  const total=id==="garden"?40:45;
  let last=-1;
  for(const count of [0,1,9,total]) {
    const obj=make(id,{count,previous:Math.max(0,count-1),total});
    let vertices=0;
    obj.traverse(o=>{if(o instanceof T.Mesh) vertices+=o.geometry.attributes.position!.count;});
    expect(vertices).toBeGreaterThan(last);
    last=vertices;
    const size=(arrival:number)=>{
      obj.userData.tick(0,0,arrival);
      let area=0;
      obj.traverse(o=>{
        if(!(o instanceof T.Mesh)) return;
        const xyz=o.geometry.attributes.position!.array;
        for(let i=0;i<xyz.length;i++) area+=xyz[i]!*xyz[i]!;
      });
      return area;
    };
    const start=size(0), end=size(1.3);
    expect(Number.isFinite(end)).toBe(true);
    if(count) expect(start).not.toBeCloseTo(end,6);
    expect(size(Infinity)).toBeCloseTo(end,6);
  }
});
