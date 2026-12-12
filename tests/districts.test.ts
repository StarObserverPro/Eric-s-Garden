import { describe, expect, test } from "vitest";
import { type BufferGeometry, Mesh } from "three";
import { LEVELS } from "../src/game/model";
import { makeClay } from "../src/render/clay";
import { SCENES, ROUTES, regionOf, sceneAt, stageInTier, tierAt } from "../src/game/journey";

describe("garden districts", () => {
  const scenes = ROUTES.flatMap(route => route.stops);
  test("each ten-level band visits three different stops", () => {
    expect(new Set(scenes).size).toBe(12);
    expect(Object.keys(SCENES)).toEqual(scenes);
    expect(LEVELS.map((_, level) => sceneAt(level))).toEqual(
      scenes.flatMap((id, i) => Array(i % 3 === 2 ? 4 : 3).fill(id)),
    );
    LEVELS.forEach((_, i) => {
      expect(stageInTier(i)).toBe(i % 10);
      expect(tierAt(i)).toBe(Math.floor(i / 10));
      expect(regionOf(sceneAt(i))).toBe(ROUTES[tierAt(i)]!.region);
    });
  });

  test.each(scenes)("%s keeps the same twelve-bed slab and valid meshes", name => {
    const garden = makeClay(name);
    garden.update(0);
    garden.update(12.5);
    garden.group.updateMatrixWorld(true);
    const slab = garden.group.getObjectByName("Rolled edging and twelve beds");
    if (!(slab instanceof Mesh)) throw Error("missing bed slab");
    slab.geometry.computeBoundingBox();
    const box = slab.geometry.boundingBox;
    expect(box.min.x).toBeCloseTo(-3.515, 1);
    expect(box.max.x).toBeCloseTo(3.515, 1);
    expect(box.min.z).toBeCloseTo(-2.69, 1);
    expect(box.max.z).toBeCloseTo(2.69, 1);
    garden.group.traverse(object => {
      if (!(object instanceof Mesh)) return;
      expect(object.matrixWorld.elements.every(Number.isFinite)).toBe(true);
      const geo: BufferGeometry = object.geometry;
      const count = geo.getAttribute("position").count;
      for (const attr of Object.values(geo.attributes)) {
        expect(attr.array.every(Number.isFinite)).toBe(true);
        expect(attr.count).toBe(count);
      }
      expect(geo.index!.array.every(index => index < count)).toBe(true);
      geo.dispose();
    });
  });
});
