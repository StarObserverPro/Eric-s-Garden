import { describe, expect, test } from "vitest";
import { type BufferGeometry, Mesh } from "three";
import { LEVELS } from "../src/game/model";
import { makeClay } from "../src/render/clay";
import { districtAt } from "../src/render/view";

describe("garden districts", () => {
  test("every group of five levels has its own landscape", () => {
    expect(LEVELS.map((_, level) => districtAt(level))).toEqual(
      ["meadow", "lake", "valley", "festival"].flatMap(name => Array(5).fill(name)),
    );
  });

  test.each(["meadow", "lake", "valley", "festival"] as const)("%s keeps the same twelve-bed slab and valid meshes", name => {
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
