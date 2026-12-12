import illustrations from "./tool-toys.svg?raw";

export function mountToolArt() {
  document.body.insertAdjacentHTML("beforeend", illustrations);
}

export type HudArtName =
  | "reward-star"
  | "tool-harvest"
  | "settings"
  | "tool-grow"
  | "utility-speak"
  | "tool-protect"
  | "tool-water"
  | "utility-notebook"
  | "status-pest"
  | "status-water"
  | keyof typeof hudArtUrls;
const hudArtUrls = {
  "brand-sprout": new URL("./art/general-hud-r1/webp/2x/brand-sprout-2x.webp", import.meta.url).href,
  "learning-hint": new URL("./art/general-hud-r1/webp/2x/learning-hint-2x.webp", import.meta.url).href,
  "status-protected": new URL("./art/general-hud-r1/webp/2x/status-protected-2x.webp", import.meta.url).href,
  "utility-stats": new URL("./art/general-hud-r1/webp/2x/utility-stats-2x.webp", import.meta.url).href,
};

export function hudArtUrl(name: keyof typeof hudArtUrls): string {
  return hudArtUrls[name];
}

export function hudArtImage(name: HudArtName, className = "hud-art") {
  if (Object.hasOwn(hudArtUrls, name)) {
    const image = document.createElement("img");
    image.className = className;
    image.src = hudArtUrl(name as keyof typeof hudArtUrls);
    image.alt = "";
    image.dataset.hudArt = name;
    return image;
  }
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", className);
  svg.dataset.hudArt = name;
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", "#" + name);
  svg.append(use);
  return svg;
}
