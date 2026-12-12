import { amount } from "./english";
import { ROUTES, SCENES, sceneAt, tierAt, type SceneId } from "./journey";
import type { CropId } from "./model";
import type { Problem } from "./practice";

// Use both counts from the current order, including when a whole row was
// picked at once. The sign may also show a question after a single tap.
const stories: ((total: number, picked: number) => string)[] = [
  (total, picked) => `Pick ${total} vegetables. You have ${picked}. How many more do you need?`,
  (total, picked) => `Mom needs ${total} veggies for soup. I picked ${picked}. How many more do I need?`,
  (total, picked) => `We need ${total} snacks for our picnic. I packed ${picked}. How many more should I pack?`,
  (total, picked) => `The orchard shop wants ${total} veggies. My basket has ${picked}. How many more should I pick?`,
  (total, picked) => `We have ${total} snack bags under the apple tree. I filled ${picked}. How many are empty?`,
  (total, picked) => `I set out ${picked} of our ${total} plates for lunch. How many are still in the box?`,
  (total, picked) => `I counted ${total} bees on the flowers. ${picked} flew home. How many stayed?`,
  (total, picked) => `A basket holds ${total} flowers. I put in ${picked}. How many more will fit?`,
  (total, picked) => `There are ${total} pots near the hive. I planted seeds in ${picked}. How many pots are empty?`,
  (total, picked) => `We need ${total} cups for the picnic. I have ${picked}. How many more should I bring?`,

  (total, picked) => `Our boat can carry ${total} plants. I loaded ${picked}. How many more will fit?`,
  (total, picked) => `We picked ${picked} of the ${total} plants by the lake. How many are still growing?`,
  (total, picked) => `The stand by the lake had ${total} snacks. We sold ${picked}. How many can we still sell?`,
  (total, picked) => `Our crew needs ${total} lunches. I packed ${picked}. How many more do we need?`,
  (total, picked) => `Of the ${total} boats in the race, ${picked} came back. How many are still out?`,
  (total, picked) => `A boat brought ${total} plants. I took ${picked} off. How many are still on the boat?`,
  (total, picked) => `I took ${picked} of our ${total} boxes up to the lighthouse. How many are still below?`,
  (total, picked) => `The lighthouse keeper wants ${total} veggies for lunch. I have ${picked}. How many am I short?`,
  (total, picked) => `We have room for ${total} crates on deck. I loaded ${picked}. How many more will fit?`,
  (total, picked) => `I saw ${total} lights in the bay. ${picked} went out. How many are still on?`,

  (total, picked) => `The hill has ${total} plants. I picked ${picked}. How many are left on the hill?`,
  (total, picked) => `We need ${total} bowls of soup at the cabin. I served ${picked}. How many more should I serve?`,
  (total, picked) => `I packed ${picked} of the ${total} lunches for our hike. How many more should I pack?`,
  (total, picked) => `We had ${total} plants for sale by the falls. A hiker bought ${picked}. How many are left?`,
  (total, picked) => `Our picnic blanket has room for ${total}. We have ${picked} ${picked === 1 ? "guest" : "guests"}. How many more can sit down?`,
  (total, picked) => `We carried ${picked} of the ${total} bags across the bridge. How many are still on this side?`,
  (total, picked) => `Our campers need ${total} tents. We put up ${picked}. How many tents are still in their bags?`,
  (total, picked) => `I need ${total} veggies for our camp stew. I chopped ${picked}. How many still need chopping?`,
  (total, picked) => `My pack holds ${total} snacks. I ate ${picked} from a full pack. How many do I have left?`,
  (total, picked) => `Our camp has ${total} seats. We filled ${picked}. How many more friends can join us?`,

  (total, picked) => `We have ${total} lanterns for the fair. I lit ${picked}. How many still need a light?`,
  (total, picked) => `I set out ${picked} ${picked === 1 ? "plate" : "plates"}. We expect ${total} guests. How many more plates do I need?`,
  (total, picked) => `There are ${total} floats in the parade. ${picked} passed us. How many are still coming?`,
  (total, picked) => `I need ${total} veggies for dinner. I washed ${picked}. How many still need washing?`,
  (total, picked) => `The market has ${total} stalls. ${picked} just opened. How many are still closed?`,
  (total, picked) => `We took ${picked} of our ${total} baskets to the market. How many are still at the farm?`,
  (total, picked) => `The long table seats ${total}. We have ${picked} ${picked === 1 ? "chair" : "chairs"}. How many more should I bring?`,
  (total, picked) => `I made ${picked} ${picked === 1 ? "snack" : "snacks"} for the show. We need ${total}. How many more should I make?`,
  (total, picked) => `We have ${total} gifts for our guests. I wrapped ${picked}. How many are still unwrapped?`,
  (total, picked) => `I picked ${picked} of the ${total} plants for our feast. How many are still in the garden?`,
];

export function pickingPrompt(level: number, total: number, picked: number): string {
  return stories[level]!(total, picked);
}

type Pair = [number, number];

// Each stop changes the kind of calculation, even when the ceiling stays
// the same. Store canonical pairs so reversed operations don't give away
// each other's answers. Building the pools once keeps watering taps cheap.
const pools = new Map<string, { sums: Pair[]; products: Pair[] }>();
function practicePairs(level: number, limit: number) {
  const tier = tierAt(level);
  const scene = sceneAt(level);
  const stop = ROUTES[tier]!.stops.findIndex(id => id === scene);
  const key = `${scene}/${limit}`;
  const cached = pools.get(key);
  if (cached) return cached;
  const sums: Pair[] = [], products: Pair[] = [];
  for (let a = 2; a <= limit / 2; a++) {
    for (let b = a; a + b <= limit; b++) {
      const ones = a % 10 + b % 10;
      if (!tier) {
        // Work toward a full basket in the first ten gardens.
        if (a + b < limit - 2) continue;
      } else {
        if ((tier === 2 && b < 10) || (tier === 3 && a < 10)) continue;
        if (stop === 0 && (ones >= 10 || (tier < 3 && a >= 10))) continue;
        if (stop === 1 && ones !== 10) continue;
        if (stop === 2 && (ones <= 10 || (tier >= 2 && a < 10))) continue;
      }
      sums.push([a, b]);
    }
  }
  // Raise the smaller factor first, then bring in the harder table facts.
  // Division uses these same pairs read in reverse, so there is no remainder.
  const low = [[2, 2, 2], [2, 3, 3], [2, 4, 6], [4, 5, 7]][tier]![stop]!;
  const high = [[6, 6, 6], [2, 4, 4], [3, 5, 7], [5, 6, 9]][tier]![stop]!;
  for (let a = low; a <= high; a++) {
    for (let b = a; b <= 9 && a * b <= limit; b++) {
      if (!tier && a * b < limit - 2) continue;
      if (tier === 1 && ((stop === 0 && b > 5) || (stop === 2 && a * b < 15))) continue;
      products.push([a, b]);
    }
  }
  pools.set(key, { sums, products });
  return { sums, products };
}

const places: Record<SceneId, [string, string, string]> = {
  meadow: ["by the windmill", "wagons", "the farm"],
  orchard: ["in the orchard", "carts", "our lunch"],
  apiary: ["by the hives", "crates", "the beekeepers"],
  lake: ["by the lake", "boats", "our picnic"],
  harbor: ["on the dock", "sailboats", "the race"],
  lighthouse: ["at the lighthouse", "ships", "the crew"],
  valley: ["in the valley", "wagons", "the hikers"],
  falls: ["by the falls", "packs", "the trail"],
  camp: ["at camp", "coolers", "the campers"],
  festival: ["at the fair", "tables", "the parade"],
  market: ["at the market", "stalls", "the vendors"],
  fireworks: ["at the party", "trays", "the show"],
};

// The deliveries are separate from the twelve plots. Randomize the stories'
// quantities without reusing the same fact for addition and subtraction.
export function tripProblems(level: number, limit: number, crops: CropId[], random: () => number): Problem[] {
  const { sums, products } = practicePairs(level, limit);
  function draw(pairs: Pair[]): [Pair, Pair] {
    const i = Math.floor(random() * pairs.length);
    const j = (i + 1 + Math.floor(random() * (pairs.length - 1))) % pairs.length;
    const turn = ([a, b]: Pair): Pair => random() < .5 ? [a, b] : [b, a];
    return [turn(pairs[i]!), turn(pairs[j]!)];
  }
  const [[first, more], [left, used]] = draw(sums);
  const [[groups, each], [baskets, perBasket]] = draw(products);
  const stock = left + used, total = baskets * perBasket;
  const scene = sceneAt(level);
  const source = SCENES[scene];
  const [place, carriers, destination] = places[scene];
  const wording = (direct: string, alternate: string) => random() < .5 ? direct : alternate;
  const cards: Problem[] = [
    { a: first, op: "+", b: more, source, crop: crops[0]!,
      prompt: wording(
        `We have ${amount(first, crops[0]!)} ${place}. A friend brings ${more} more. How many do we have now?`,
        `I sent ${amount(first, crops[0]!)} for ${destination}, then ${more} more. How many did I send in all?`) },
    { a: stock, op: "−", b: used, source, crop: crops[1]!,
      prompt: wording(
        `I brought ${amount(stock, crops[1]!)} for ${destination}. I gave away ${used}. How many do I have left?`,
        `I packed ${used} of the ${amount(stock, crops[1]!)} ${place}. How many are still unpacked?`) },
    { a: groups, op: "×", b: each, source, crop: crops[2]!,
      prompt: wording(
        `Each of ${groups} ${carriers} holds ${amount(each, crops[2]!)}. How many are there in all?`,
        `I packed ${amount(each, crops[2]!)} for each of ${groups} ${carriers}. How many did I pack?`) },
    { a: total, op: "÷", b: baskets, source, crop: crops[3]!,
      prompt: wording(
        `Split ${amount(total, crops[3]!)} evenly into ${baskets} baskets for ${destination}. How many per basket?`,
        `We filled ${baskets} baskets equally with ${amount(total, crops[3]!)} in all. How many are in each basket?`) },
  ];
  return cards.slice(level % 4).concat(cards.slice(0, level % 4));
}
