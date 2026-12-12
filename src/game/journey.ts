// A route is a difficulty band. A stop changes the scenery without
// resetting the score, arithmetic range or the child's practice settings.
export const ROUTES = [
  { region: "meadow", label: "菜园里的数", stops: ["meadow", "orchard", "apiary"] },
  { region: "lake", label: "20 以内", stops: ["lake", "harbor", "lighthouse"] },
  { region: "valley", label: "50 以内", stops: ["valley", "falls", "camp"] },
  { region: "festival", label: "99 以内", stops: ["festival", "market", "fireworks"] },
] as const;

export type SceneId = typeof ROUTES[number]["stops"][number];
export type Region = typeof ROUTES[number]["region"];
export const SCENES: Record<SceneId, string> = {
  meadow: "风车草地", orchard: "苹果园", apiary: "蜜蜂花田",
  lake: "湖畔", harbor: "帆船码头", lighthouse: "灯塔湾",
  valley: "山谷", falls: "瀑布溪谷", camp: "松林营地",
  festival: "晚霞庆典", market: "灯火集市", fireworks: "烟花夜",
};

export const TIER_LENGTH = 10;
export const JOURNEY_LENGTH = TIER_LENGTH * ROUTES.length;
export const tierAt = (level: number) => Math.floor(level / TIER_LENGTH);
export const stageInTier = (level: number) => level % TIER_LENGTH;

export function sceneAt(level: number): SceneId {
  const stage = stageInTier(level);
  return ROUTES[tierAt(level)]?.stops[stage < 3 ? 0 : stage < 6 ? 1 : 2] ?? "meadow";
}
export function regionOf(scene: SceneId): Region {
  return ROUTES.find(route => route.stops.some(id => id === scene))!.region;
}

// In the 20-level edition each route contained only its first five orders.
export const oldOrderIndex = (index: number) => Math.floor(index / 5) * TIER_LENGTH + index % 5;
