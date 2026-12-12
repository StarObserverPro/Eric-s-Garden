import type { CropId } from "./model";

const nouns: Record<CropId, [string, string]> = {
  carrot: ["carrot", "carrots"],
  tomato: ["tomato", "tomatoes"],
  pumpkin: ["pumpkin", "pumpkins"],
  corn: ["ear of corn", "ears of corn"],
  strawberry: ["strawberry", "strawberries"],
  lettuce: ["head of lettuce", "heads of lettuce"],
};

export function amount(n: number, crop: CropId) {
  return `${n} ${nouns[crop][n === 1 ? 0 : 1]}`;
}

export const cropLabels: Record<CropId, string> = {
  carrot: "Carrots", tomato: "Tomatoes", pumpkin: "Pumpkins", corn: "Corn",
  strawberry: "Strawberries", lettuce: "Lettuce",
};
