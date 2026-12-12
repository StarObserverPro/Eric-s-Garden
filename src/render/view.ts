import { basketOrder, type PlotState, type GameState, type WeatherId } from "../game/model";

const districts = ["meadow", "lake", "valley", "festival"] as const;
export type District = typeof districts[number];
export function districtAt(level: number): District {
  return districts[Math.floor(level / 5)] ?? "meadow";
}

export interface Viewport {
  width: number;
  height: number;
  dpr: number;
  cx: number;
  cy: number;
  span: number;
}

export interface GardenView {
  resize(view: Viewport): void;
  draw(plots: readonly PlotState[], weather: WeatherId, time: number, angle: number, zoom: number, district: District): void;
  point(index: number): { x: number; y: number; size: number };
  dispose(): void;
}

// Before planting show the yield of this order. This projection never
// participates in growing, counting, question generation or persistence.
export function visiblePlots(state: GameState): PlotState[] {
  const order = basketOrder(state);
  const preview = order.lines.flatMap((line) => Array(line.target).fill(line.crop));
  return Array.from({ length: 12 }, (_, index): PlotState => {
    const crop = state.planted ? null : (preview[index] ?? null);
    return (
      state.plots[index] ?? {
        index,
        crop,
        stage: 0, // A plan on empty soil, never a live harvest.
        harvested: false,
        watered: false,
        pest: false,
      }
    );
  });
}

export function viewport(width: number, height: number, dpr: number): Viewport {
  const portrait = width / height < 1.08;
  const span = portrait ? Math.min(width * 0.82, height * 0.71) : Math.min(width * 0.56, height * 0.78);
  const cy = height * (portrait ? 0.475 : 0.465);
  return {
    width,
    height,
    dpr: Math.min(dpr, 1.8, Math.sqrt(2_400_000 / (width * height))),
    cx: width / 2,
    cy,
    span,
  };
}

// Only permute columns within a row. Harvest IDs and the number of
// completely filled rows in multiplication problems must never change.
export function bed(index: number) {
  return [0, 1, 2, 3, 4, 6, 7, 5, 9, 10, 8, 11][index]!;
}
