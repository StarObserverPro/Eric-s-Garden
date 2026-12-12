import type { CropId } from "./model";

const nouns: Record<CropId, [string, string]> = {
  carrot: ["carrot", "carrots"],
  tomato: ["tomato", "tomatoes"],
  pumpkin: ["pumpkin", "pumpkins"],
  corn: ["ear of corn", "ears of corn"],
  strawberry: ["strawberry", "strawberries"],
  lettuce: ["head of lettuce", "heads of lettuce"],
  eggplant: ["eggplant", "eggplants"],
  radish: ["radish", "radishes"],
  pepper: ["bell pepper", "bell peppers"],
  cucumber: ["cucumber", "cucumbers"],
  broccoli: ["head of broccoli", "heads of broccoli"],
  onion: ["onion", "onions"],
};

export function amount(n: number, crop: CropId) {
  return `${n} ${nouns[crop][n === 1 ? 0 : 1]}`;
}

export const cropLabels: Record<CropId, string> = {
  carrot: "Carrots", tomato: "Tomatoes", pumpkin: "Pumpkins", corn: "Corn",
  strawberry: "Strawberries", lettuce: "Lettuce",
  eggplant: "Eggplants", radish: "Radishes", pepper: "Bell peppers",
  cucumber: "Cucumbers", broccoli: "Broccoli", onion: "Onions",
};
