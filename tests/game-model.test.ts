import { describe, expect, test } from "vitest";

import {
  LEVEL_GOAL,
  LEVELS,
  MAX_STAGE,
  SAVE_KEY,
  actOnPlot,
  advanceLevel,
  awardAnswer,
  blankState,
  canAdvance,
  clearedOrder,
  startSharing,
  takeFromBasket,
  sharingProgress,
  grow,
  loadState,
  plant,
  saveState,
  setTool,
  type StorageLike,
} from "../src/game/model";

import { BOOK_KEY, loadBook, saveBook } from "../src/game/practice-book";

class MemoryStorage implements StorageLike {
  readonly values = new Map<string, string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, value); }
  removeItem(key: string): void { this.values.delete(key); }
}

describe("garden game model", () => {
  test("keeps the original first-level planting contract", () => {
    const state = blankState();
    plant(state);
    expect(state.plots).toHaveLength(12);
    expect(state.plots.filter((plot) => plot.crop)).toHaveLength(10);
    expect(state.round).toBe(1);
    expect(state.plots.map((plot) => plot.crop).filter(Boolean)).toEqual([
      "carrot", "carrot", "carrot",
      "tomato", "tomato", "tomato", "tomato",
      "corn",
      "pumpkin", "pumpkin",
    ]);
  });

  test("wetness gates growth without changing crop identity", () => {
    const state = blankState();
    plant(state);
    const before = state.plots.map((plot) => plot.crop);
    expect(grow(state).toast).toContain("没浇水");
    setTool(state, "water");
    for (let index = 0; index < 10; index += 1) actOnPlot(state, index);
    grow(state);
    expect(state.round).toBe(2);
    expect(state.plots.slice(0, 10).every((plot) => plot.stage === 2 && !plot.watered)).toBe(true);
    expect(state.plots.map((plot) => plot.crop)).toEqual(before);
  });

  test("harvesting fills the basket without awarding a star or unlocking the next level", () => {
    const state = blankState();
    plant(state);
    state.tool = "harvest";
    for (const plot of state.plots) if (plot.crop) plot.stage = MAX_STAGE;
    let finished = false;
    for (let index = 0; index < 10; index += 1) finished = Boolean(actOnPlot(state, index).finished);
    expect(finished).toBe(true);
    expect(state.stars).toBe(0);
    expect(state.levelCorrect).toBe(0);
    expect(canAdvance(state)).toBe(false);
    expect(advanceLevel(state).toast).toContain("答对 5 题");
    expect(state.level).toBe(0);
  });

  test("migrates the compact R2 log shape without changing the save key", () => {
    const storage = new MemoryStorage();
    storage.setItem("eric-secret-garden-r2", JSON.stringify({
      level: 1,
      log: [{ i: "💧", t: "旧记录", x: "仍然能读。" }],
      camera: { angle: 0.2, zoom: 1.1 },
    }));
    const state = loadState(storage);
    expect(state.level).toBe(1);
    expect(state.log[0]).toEqual({ icon: "💧", title: "旧记录", text: "仍然能读。" });
    expect(state.camera).toEqual({ angle: 0.2, zoom: 1.1 });
  });
});

describe("math progression", () => {
  function collectAll(state: ReturnType<typeof blankState>) {
    plant(state);
    setTool(state, "harvest");
    for (const plot of state.plots) if (plot.crop) {
      plot.stage = MAX_STAGE;
      actOnPlot(state, plot.index);
    }
  }

  test("all forty levels need a full harvest and an answer after it, even with five stars upfront", () => {
    const state = blankState();
    expect(LEVELS).toHaveLength(40);
    expect(LEVEL_GOAL).toBe(5);
    for (let level = 0; level < LEVELS.length; level++) {
      expect(state).toMatchObject({level, levelCorrect: 0, completed: false, planted: false, harvestAnswered: false});
      for (let count = 0; count < LEVEL_GOAL; count++) {
        expect(canAdvance(state)).toBe(false);
        expect(advanceLevel(state).toast).toContain(`答对 ${LEVEL_GOAL - count} 题`);
        awardAnswer(state);
      }
      expect(canAdvance(state)).toBe(false);
      expect(advanceLevel(state).toast).toContain("收齐");
      collectAll(state);
      expect(state.stars).toBe(level * 6 + 5);
      expect(canAdvance(state)).toBe(false);
      expect(advanceLevel(state).toast).toContain("一道题");
      awardAnswer(state);
      expect(canAdvance(state)).toBe(true);
      expect(state).toMatchObject({ level, levelCorrect: LEVEL_GOAL, completed: false, harvestAnswered: true });
      advanceLevel(state);
    }
    expect(state).toMatchObject({ level: 39, levelCorrect: 5, completed: true, stars: 240 });
    expect(canAdvance(state)).toBe(false);
    advanceLevel(state);
    awardAnswer(state);
    expect(state).toMatchObject({ level: 39, levelCorrect: 5, completed: true, stars: 241 });
  });

  test("a finished 20-level save plays exactly the 20 new orders, with no lost or duplicated stars", () => {
    const store = new MemoryStorage();
    store.setItem(SAVE_KEY, JSON.stringify({ level: 19, stars: 100, levelCorrect: 5, completed: true,
      harvestAnswered: true, harvested: { onion: 1 }, totalHarvest: { carrot: 56 } }));
    const played: number[] = [];
    let state = loadState(store);
    expect(state).toMatchObject({level: 5, completed: false, totalHarvest: { carrot: 56 }, harvested: {}, stars: 100});
    for (let i = 0; i < 20; i++) {
      played.push(state.level + 1);
      expect(LEVELS.filter((_, j) => clearedOrder(state, j))).toHaveLength(20 + i);
      expect(clearedOrder(state, state.level)).toBe(false);
      collectAll(state);
      for (let n = 0; n < LEVEL_GOAL; n++) awardAnswer(state);
      expect(canAdvance(state)).toBe(true);
      advanceLevel(state);
      saveState(store, state);
      state = loadState(store);
    }
    expect(played).toEqual([6,7,8,9,10,16,17,18,19,20,26,27,28,29,30,36,37,38,39,40]);
    expect(state).toMatchObject({level: 39, stars: 200, completed: true});
  });

  test("the old lake picnic resumes with the same basket and credit IDs, then visits new stops", () => {
    const store = new MemoryStorage();
    const state = { ...blankState(), level: 13, stars: 44, levelCorrect: 4 };
    collectAll(state);
    startSharing(state);
    takeFromBasket(state, 0);
    const { journeySize, priorOrders, ...legacy } = state;
    store.setItem(SAVE_KEY, JSON.stringify({ ...legacy, level: 8 }));
    store.setItem(BOOK_KEY, JSON.stringify({ flowers: 44,
      credited: ["grow-8-1", "table-8-target", "share-7", "pick-8-4", "grow-39-3", "share-40"] }));
    const book = loadBook(store);
    expect(book.credited).toEqual(["grow-13-1","table-13-target","share-12","pick-13-4"]);
    saveBook(store, book);
    expect(loadBook(store)).toEqual(book);
    const loaded = loadState(store);
    expect(loaded.level).toBe(13);
    expect(sharingProgress(loaded)).toEqual(sharingProgress(state));
    expect(LEVELS.filter((_, i) => clearedOrder(loaded, i))).toHaveLength(8);
    expect(clearedOrder(loaded, 5)).toBe(false);
    expect(canAdvance(loaded)).toBe(false);
    awardAnswer(loaded);
    advanceLevel(loaded);
    expect(loaded).toMatchObject({level: 5, stars: 45, levelCorrect: 0});
    for (let i = 0; i < 5; i++) {
      collectAll(loaded);
      for (let n = 0; n < LEVEL_GOAL; n++) awardAnswer(loaded);
      advanceLevel(loaded);
    }
    expect(loaded.level).toBe(14);
  });

  test("earned stars survive reload and extra answers do not count toward the next level", () => {
    const store = new MemoryStorage();
    let state = blankState();
    for (let i = 0; i < 4; i++) awardAnswer(state);
    saveState(store, state);
    state = loadState(store, 50);
    expect(state).toMatchObject({ stars: 4, levelCorrect: 4 });
    expect(canAdvance(state)).toBe(false);
    collectAll(state);
    for (let i = 0; i < 3; i++) awardAnswer(state);
    saveState(store, state);
    state = loadState(store);
    expect(state).toMatchObject({ stars: 7, levelCorrect: 5 });
    expect(canAdvance(state)).toBe(true);
    advanceLevel(state);
    expect(state).toMatchObject({ level: 1, stars: 7, levelCorrect: 0 });
    expect(canAdvance(state)).toBe(false);
  });

  test("migration keeps the old garden and credits only historical answers as stars", () => {
    const store = new MemoryStorage();
    const state = { ...blankState(), level: 2 };
    plant(state);
    state.plots[0]!.stage = MAX_STAGE;
    actOnPlot(state, 0);
    const { levelCorrect: _, ...legacy } = state;
    store.setItem(SAVE_KEY, JSON.stringify({ ...legacy, stars: 6 }));
    expect(loadState(store)).toEqual(state);
    const migrated = loadState(store, 17);
    expect(migrated).toEqual({ ...state, stars: 17, levelCorrect: 0 });
    expect(canAdvance(migrated)).toBe(false);
    awardAnswer(migrated);
    saveState(store, migrated);
    expect(loadState(store)).toMatchObject({ stars: 18, levelCorrect: 1 });
    store.setItem(SAVE_KEY, JSON.stringify({ level: 4, stars: 15, completed: true }));
    expect(loadState(store, 2)).toMatchObject({ stars: 2, level: 5, completed: false, levelCorrect: 0 });
    store.setItem(SAVE_KEY, JSON.stringify({level: 4, stars: 32, levelCorrect: 5, completed: true, totalHarvest: {tomato: 5}}));
    expect(loadState(store, 32)).toMatchObject({ stars: 32, level: 5, completed: false, levelCorrect: 0, totalHarvest: {tomato: 5} });
    const ready = { ...blankState(), level: 4 };
    collectAll(ready);
    const { harvestAnswered: _ignored, ...old } = ready;
    store.setItem(SAVE_KEY, JSON.stringify({ ...old, levelCorrect: 5, stars: 30 }));
    const resumed = loadState(store, 30);
    expect(canAdvance(resumed)).toBe(false);
    awardAnswer(resumed);
    expect(canAdvance(resumed)).toBe(true);
  });

  test("bad saved counts cannot unlock a level with fewer than five stars", () => {
    const store = new MemoryStorage();
    store.setItem(SAVE_KEY, JSON.stringify({ level: 1, stars: 1, levelCorrect: 100, completed: true }));
    const loaded = loadState(store);
    expect(loaded).toMatchObject({ level: 1, stars: 1, levelCorrect: 1, completed: false });
    expect(canAdvance(loaded)).toBe(false);
  });
});
