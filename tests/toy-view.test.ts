import { Box3, BufferGeometry, Mesh, Vector3 } from "three";
import { describe, expect, test } from "vitest";
import { blankState, CROPS, LEVELS, MAX_STAGE, plant, type CropId } from "../src/game/model";
import { seedling } from "../src/render/planting";
import { makeToy } from "../src/render/toys";
import { bed, viewport, visiblePlots } from "../src/render/view";

describe("toy garden projection", () => {
  test("preview shows the actual order without planting, awarding or persisting any fruit", () => {
    for (const [level, { targets }] of LEVELS.entries()) {
      const state = { ...blankState(), level };
      const before = structuredClone(state);
      const preview = visiblePlots(state);
      expect(state).toEqual(before);
      expect(preview).toHaveLength(12);
      const counts: Partial<Record<CropId, number>> = {};
      for (const { crop, stage } of preview) {
        expect(stage).toBe(0);
        if (crop) counts[crop] = (counts[crop] ?? 0) + 1;
      }
      expect(counts).toEqual(targets);
      plant(state);
      expect(visiblePlots(state)).toEqual(state.plots);
      expect(state.plots.map(p => p.crop)).toEqual(preview.map(p => p.crop));
      expect(preview[0]?.stage).toBe(0);
    }
  });

  test("every crop has a different leaf silhouette, independent of color", () => {
    for (const tall of [false, true]) {
      const forms = Object.keys(CROPS).map(crop => seedling(crop as CropId, tall).leaves
        .map(l => [l.angle, l.base, l.width, l.reach, l.rise]));
      expect(new Set(forms.map(form => JSON.stringify(form))).size).toBe(Object.keys(CROPS).length);
    }
  });

  test("each row retains four distinct physical beds for row-count problems", () => {
    for (let row = 0; row < 3; row++) {
      const ids = Array.from({ length: 4 }, (_, col) => 4 * row + col);
      expect(ids.map(bed).sort((a, b) => a - b)).toEqual(ids);
    }
  });

  test.each([[320, 568, 3], [844, 390, 2], [1280, 800, 1], [3840, 2160, 2]])(
    "the board fits %i×%i and the backing surface stays within budget at DPR %i", (w, h, ratio) => {
      const { cx, cy, span, dpr } = viewport(w, h, ratio);
      expect(span).toBeGreaterThan(0);
      expect(span / 2).toBeLessThanOrEqual(Math.min(cx, w - cx, cy, h - cy));
      expect(dpr).toBeGreaterThan(0);
      expect(dpr).toBeLessThanOrEqual(ratio);
      expect(w * h * dpr * dpr).toBeLessThanOrEqual(2_400_001);
    },
  );

  test.each(Object.keys(CROPS) as CropId[])("%s has finite geometry at all four stages", crop => {
    let previousHeight = 0;
    for (let stage = 1; stage <= MAX_STAGE; stage++) {
      const toy = makeToy(crop, stage);
      const size = new Box3().setFromObject(toy).getSize(new Vector3());
      expect(size.y).toBeGreaterThan(previousHeight);
      expect(Math.max(size.x, size.z)).toBeLessThanOrEqual(1.65);
      previousHeight = size.y;
      toy.traverse(child => {
        if (!(child instanceof Mesh)) return;
        const geometry: BufferGeometry = child.geometry;
        const count = geometry.getAttribute("position").count;
        expect(count).toBeGreaterThan(2);
        for (const attribute of Object.values(geometry.attributes)) {
          expect(attribute.array.every(Number.isFinite)).toBe(true);
          expect(attribute.count).toBe(count);
        }
        if (geometry.index) {
          expect(geometry.index.count % 3).toBe(0);
          expect(geometry.index.array.every(i => i >= 0 && i < count)).toBe(true);
        }
        geometry.dispose();
        child.material.dispose();
      });
    }
  });
});
