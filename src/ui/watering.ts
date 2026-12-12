import { hudArtImage } from "./general-hud-art";
import "./watering.css";

// All measurements are relative to the projected plot, just like the wet marker.
// Leave the first child alone: the runtime owns it, including during a drag.
const spray = document.createElement("template");
spray.innerHTML = `
  <svg class="garden-spray" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <g fill="none" stroke-linecap="round" stroke-width="4">
      <path pathLength="100" d="M25 4 Q36 12 30 69" stroke="#a8f5ff"/>
      <path pathLength="100" d="M28 4 Q47 9 44 75" stroke="#43c5ff"/>
      <path pathLength="100" d="M31 3 Q56 12 59 72" stroke="#edffff"/>
      <path pathLength="100" d="M34 2 Q69 12 73 67" stroke="#6ddfff"/>
    </g>
    <g transform="translate(51 71)">
      <ellipse rx="38" ry="12" fill="#73ebff47" stroke="#befbff" stroke-width="2"/>
      <circle r="4"/>
      <circle r="3"/>
      <circle r="3.5"/>
      <circle r="3"/>
    </g>
    <g transform="translate(76 61)">
      <path d="M0-13 Q1-1 10 0 Q1 1 0 13 Q-1 1-10 0 Q-1-1 0-13" fill="white"/>
    </g>
  </svg>`;

const pending = new Set<HTMLElement>();
let can: HTMLElement | undefined;

export function sprinkle(target: HTMLElement): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Row watering and fast finger strokes can touch several plots in one turn.
  if (!pending.size) queueMicrotask(pour);
  pending.add(target);
}

function pour() {
  const plots = [...pending].map(target => ({
    target, x: parseFloat(target.style.left) || 0, y: parseFloat(target.style.top) || 0,
  }));
  pending.clear();
  // The second row's logical and visual order differ. Sweep along the longer
  // projected axis so a rotated row is still watered end to end.
  const span = (axis: "x" | "y") => Math.max(...plots.map(p => p[axis])) - Math.min(...plots.map(p => p[axis]));
  const axis = span("x") >= span("y") ? "x" : "y";
  plots.sort((a, b) => a[axis] - b[axis]);
  const first = plots[0]!;
  const stride = 152;
  const duration = plots.length === 1 ? 480 : 330 + stride * (plots.length - 1);
  const travel: Keyframe[] = [];
  plots.forEach(({ target, x, y }, i) => {
    const stream = spray.content.firstElementChild!.cloneNode(true) as SVGSVGElement;
    const delay = i * stride;
    stream.style.setProperty("--pour-delay", delay + "ms");
    if (plots.length > 1) stream.classList.add("quick-pour");
    target.append(stream);
    setTimeout(() => stream.remove(), delay + 820);

    const transform = `translate(${x - first.x}px, ${y - first.y}px)`;
    // Keep the nozzle still during emission. Move to the next plant while
    // the last beads are in flight, before its first drops are released.
    travel.push({ offset: i ? (delay + 62) / duration : 0, transform },
      { offset: (delay + 158) / duration, transform });
  });

  // Only one can is visible even when the child drags across the whole bed.
  can?.remove();
  const holder = document.createElement("span");
  holder.className = "garden-can";
  holder.setAttribute("aria-hidden", "true");
  holder.style.setProperty("--pour-time", duration + "ms");
  holder.append(hudArtImage("tool-water"));
  first.target.append(holder);
  can = holder;
  travel.push({ offset: 1, transform: travel.at(-1)!.transform });
  holder.animate(travel, { duration, fill: "forwards" }).onfinish = () => {
    holder.remove();
    if (can === holder) can = undefined;
  };
}
