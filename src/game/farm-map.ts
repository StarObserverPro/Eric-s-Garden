import { emptyDraft, zones, type Draft, type Job, type Zone } from "./geometry";
import { canAdvance, clearedOrder, LEVELS, type GameState, type StorageLike } from "./model";

export const places = ["garden", "market", ...zones] as const;
export type Place = typeof places[number];
export const labels: Record<Place, [string, string]> = {
  garden: ["种菜", "四则运算"], market: ["赶集", "口算订单"], nursery: ["育苗", "图形拼搭"],
  field: ["开田", "面积"], fence: ["搭围栏", "周长"], flowers: ["栽花", "对称旋转"],
  road: ["铺路", "组合图形"], water: ["浇灌", "方向与角"], share: ["分地", "分数"], barn: ["装箱", "立体空间"]
};
export const STAGES = 5, GROUP = 3, STEPS = 3 * GROUP, POOL = 15, TASKS = STAGES * STEPS;
export interface LandmarkProgress { count:number; previous:number; total:number }
export type MapProgress = Record<Place, LandmarkProgress>;
export const MAP_KEY = "eric-farm-map-v1";
export type Topic = {
  position: number;
  // Construction and stars are permanent. Clearing a new round only resets the practice marks.
  completed: number[];
  awards: Record<number,number>;
  cleared: number[];
  decks: Record<number,number[]>;
  drafts: Record<number, Draft>;
};
export interface AtlasSave {
  version: 2;
  seen: Partial<Record<Place,number>>;
  topics: Record<Zone, Topic>;
  market: number;
}
export const isZone = (id: string): id is Zone => zones.some(z => z === id);
function position(n: unknown): n is number {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < TASKS;
}
function cleanDraft(raw: Partial<Draft>): Draft {
  const unique = <T>(a: T[]) => Array.from(new Set(a));
  const numbers = (a: unknown, limit: number) => Array.isArray(a) ?
    a.filter(n => Number.isSafeInteger(n) && Math.abs(n) <= 1000).slice(0,limit) as number[] : [];
  return {
    cells: unique(numbers(raw.cells, 64)),
    edges: Array.isArray(raw.edges) ? unique(raw.edges.filter(e => typeof e === "string" && /^[hv]:\d:\d$/.test(e)).slice(0,128)) : [],
    number: typeof raw.number === "string" && /^\d{0,2}$/.test(raw.number) ? raw.number : "",
    values: numbers(raw.values, 64),
    rotation: [0,1,2,3].includes(raw.rotation!) ? raw.rotation : 0,
    flipped: raw.flipped === true,
  };
}
function isCard(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 0 && n < POOL;
}
export function loadAtlas(storage: StorageLike): AtlasSave {
  let data: Partial<AtlasSave> = {};
  try { data = JSON.parse(storage.getItem(MAP_KEY) || "{}") ?? {}; } catch { /* Old garden data stays separate. */ }
  const topics = {} as AtlasSave["topics"];
  for (const zone of zones) {
    const raw = data.topics?.[zone];
    // The first three cards of every level still describe the original boards.
    const legacy = data.version !== 2;
    const convert = (n:unknown) => !position(n) || (legacy && n>=STAGES*3) ? -1 : legacy ? Math.floor(n/3)*STEPS + n%3 : n;
    const slots = (a?:number[]) => [...new Set(Array.isArray(a) ? a.map(convert).filter(position) : [])];
    const completed = slots(raw?.completed);
    const decks:Topic["decks"] = {}, awards:Topic["awards"] = {};
    for (let l=0;l<STAGES;l++) {
      const deck=raw?.decks?.[l];
      if (!legacy && Array.isArray(deck) && deck.length===STEPS && deck.every(isCard) && new Set(deck).size===STEPS)
        decks[l]=deck;
    }
    for (const i of completed) {
      const card = raw?.awards?.[i];
      awards[i] = !legacy && isCard(card) ? card : i%STEPS;
    }
    const cleared = legacy ? [...completed] : slots(raw?.cleared).filter(i=>completed.includes(i));
    const drafts: Topic["drafts"] = {};
    for (const [key, d] of Object.entries(raw?.drafts ?? {})) {
      const i = convert(Number(key));
      if (position(i) && d && typeof d === "object") drafts[i] = cleanDraft(d);
    }
    topics[zone] = { position: Math.max(0,convert(raw?.position)), completed, cleared, awards, decks, drafts };
  }
  const seen:AtlasSave["seen"] = {};
  for (const z of places) {
    const count = data.seen?.[z];
    if (typeof count==="number" && Number.isSafeInteger(count) && count>=0) seen[z]=count;
  }
  return {version:2, seen, topics, market: Number.isSafeInteger(data.market) && data.market! >= 0 ? data.market! : 0};
}
export function saveAtlas(storage: StorageLike, data: AtlasSave) {
  try { storage.setItem(MAP_KEY, JSON.stringify(data)); } catch { /* keep session usable */ }
}
export function draftFor(topic: Topic, job: Job, reset = false) {
  const i = topic.position;
  const d = topic.drafts[i];
  if (d && !reset) {
    const g = job.grid;
    if (g) {
      d.cells = d.cells.filter(n => n >= 0 && n < g.cols*g.rows && !g.fixed?.includes(n) && !g.blocked?.includes(n));
      if (!g.flip) d.flipped = false;
    }
    return d;
  }
  return topic.drafts[i] = cleanDraft({...emptyDraft(), ...job.initial});
}
export function nextTask(topic: Topic, passed=topic.completed) {
  for (let delta=1; delta<=TASKS; delta++) {
    const i = (topic.position + delta) % TASKS;
    if (!passed.includes(i)) return i;
  }
  return -1;
}
export function checkTask(topic: Topic, job: Job, draft: Draft) {
  const error = job.check(draft);
  const earned = !error && !topic.completed.includes(topic.position);
  if (!error && !topic.cleared.includes(topic.position)) topic.cleared.push(topic.position);
  if (earned) {
    topic.completed.push(topic.position);
    topic.awards[topic.position] = cardAt(topic,topic.position);
  }
  return { error, earned };
}

const cards = Array.from({length:POOL},(_,i)=>i);
function mix(ids:number[], random:()=>number) {
  for(let i=ids.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1));
    [ids[i],ids[j]]=[ids[j]!,ids[i]!];
  }
  return ids;
}

export function deckFor(topic:Topic, level:number, random=Math.random) {
  // Old saves may have drawings in any of the three original slots.
  return topic.decks[level] ??= [0,1,2,...mix(cards.slice(3),random).slice(0,STEPS-3)];
}
export function cardAt(topic:Topic, slot:number) {
  return deckFor(topic,Math.floor(slot/STEPS))[slot%STEPS]!;
}
export function resetDrawing(topic:Topic, pos:number) {
  delete topic.drafts[pos];
  topic.cleared=topic.cleared.filter(i=>i!==pos);
}
export function restartStage(topic:Topic, level:number, random=Math.random) {
  const previous=deckFor(topic,level,random);
  const base=level*STEPS, deck:number[]=[];
  const paid=previous.map((_,i)=>topic.awards[base+i]);
  // Use all six unseen cards, changing even the positions of returning cards.
  // Fill unpaid slots first so a previously rewarded puzzle cannot pay twice.
  const pool=[...mix(cards.filter(i=>!previous.includes(i)),random), ...mix(previous.slice(),random)];
  for (const replay of [false,true]) {
    for(let i=0;i<STEPS;i++) {
      if((paid[i]!==undefined)!==replay) continue;
      const index=pool.findIndex(n=>n!==previous[i] && (replay || !paid.includes(n)));
      deck[i]=pool.splice(index,1)[0]!;
      resetDrawing(topic,base+i);
    }
  }
  topic.decks[level]=deck;
  topic.position=base;
}
export function changeCard(topic:Topic, random=Math.random) {
  const pos=topic.position, level=Math.floor(pos/STEPS);
  const deck=deckFor(topic,level,random);
  const paid=deck.map((_,i)=>topic.awards[level*STEPS+i]);
  const outside=mix(cards.filter(n=>!deck.includes(n)),random);
  const free=outside.find(n=>!paid.includes(n));
  if(free===undefined && topic.awards[pos]===undefined) {
    // After many replays the only fresh cards may belong to finished slots.
    // A completed slot with no drawing can lend its card. Never overwrite another draft.
    const donor=deck.findIndex((n,i)=>paid[i]!==undefined && !paid.includes(n) && !topic.drafts[level*STEPS+i]);
    if(donor<0) return false;
    deck[pos%STEPS]=deck[donor]!;
    deck[donor]=outside[0]!;
  } else deck[pos%STEPS]=free ?? outside[0]!;
  resetDrawing(topic,pos);
  return true;
}
export function untouched(topic:Topic,job:Job) {
  const draft=topic.drafts[topic.position];
  return !draft || JSON.stringify(cleanDraft(draft))===JSON.stringify(cleanDraft({...emptyDraft(),...job.initial}));
}

export function mapProgress(garden:GameState,data:AtlasSave) {
  const progress={} as MapProgress;
  const finished=LEVELS.filter((_,i)=>clearedOrder(garden,i)).length + Number(canAdvance(garden));
  for (const z of places) {
    const total=z==="garden"?LEVELS.length:TASKS;
    const count=Math.min(total,z==="garden"?finished:z==="market"?data.market:data.topics[z].completed.length);
    progress[z]={count,previous:Math.min(data.seen[z]??0,count),total};
  }
  return progress;
}
