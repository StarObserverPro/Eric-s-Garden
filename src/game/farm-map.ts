import { emptyDraft, zones, type Draft, type Job, type Zone } from "./geometry";
import type { StorageLike } from "./model";

export const places = ["garden", "market", ...zones] as const;
export type Place = typeof places[number];
export const labels: Record<Place, [string, string]> = {
  garden: ["种菜", "四则运算"], market: ["赶集", "口算订单"], nursery: ["育苗", "图形拼搭"],
  field: ["开田", "面积"], fence: ["搭围栏", "周长"], flowers: ["栽花", "对称旋转"],
  road: ["铺路", "组合图形"], water: ["浇灌", "方向与角"], share: ["分地", "分数"], barn: ["装箱", "立体空间"]
};
export const STAGES = 5, STEPS = 3, TASKS = STAGES * STEPS;
export const MAP_KEY = "eric-farm-map-v1";
type Topic = {
  position: number;
  completed: number[];
  drafts: Record<number, Draft>;
};
export interface AtlasSave {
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
export function loadAtlas(storage: StorageLike): AtlasSave {
  let data: Partial<AtlasSave> = {};
  try { data = JSON.parse(storage.getItem(MAP_KEY) || "{}") ?? {}; } catch { /* Old garden data stays separate. */ }
  const topics = {} as AtlasSave["topics"];
  for (const zone of zones) {
    const raw = data.topics?.[zone];
    const completed = new Set(Array.isArray(raw?.completed) ? raw.completed.filter(position) : []);
    const drafts: Topic["drafts"] = {};
    for (const [key, d] of Object.entries(raw?.drafts ?? {})) {
      const i = Number(key);
      if (position(i) && d && typeof d === "object") drafts[i] = cleanDraft(d);
    }
    topics[zone] = { position: position(raw?.position) ? raw.position : 0, completed: [...completed], drafts };
  }
  return {topics, market: Number.isSafeInteger(data.market) && data.market! >= 0 ? data.market! : 0};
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
export function nextTask(topic: Topic) {
  for (let delta=1; delta<=TASKS; delta++) {
    const i = (topic.position + delta) % TASKS;
    if (!topic.completed.includes(i)) return i;
  }
  return -1;
}
export function checkTask(topic: Topic, job: Job, draft: Draft) {
  const error = job.check(draft);
  const earned = !error && !topic.completed.includes(topic.position);
  if (earned) topic.completed.push(topic.position);
  return { error, earned };
}
