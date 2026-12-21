import type { MapProgress, Place } from "../game/farm-map";
import { apple, jade, pine, chalk, sun, ruby, blush, grape, blue, type Studio } from "./farm-atlas-clay";

// One model spans roughly 100 units. The road goes through its origin and
// the name plate starts just below its front edge at y = 23.
export function landmarks(brush: Studio, progress?: MapProgress) {
  const { move, blend, oval, soft, clay, block, path, sprout, blossom, tree } = brush;
  const cream = "#fff4d6", beam = "#834431";
  const soil = () => blend(-7, 15, "#efae6b", "#b76538", "#804131");

  // Convert each place's own work to an independent set of painted pieces.
  // A completed order is visible even if a route has more jobs than props.
  function pieces(id: Place, capacity = 45) {
    const entry = progress?.[id];
    return entry ? Math.min(capacity, Math.ceil(capacity * entry.count / Math.max(1, entry.total))) : capacity;
  }
  function bed(x: number, y: number, w: number, h: number) {
    block(x, y + 2, w, h, 4, "#90452c");
    block(x, y, w, h, 4, blend(y, y + h, "#ffc780", "#e7954c", "#ffb864"));
    block(x + 2, y + 1.5, w - 4, h - 4, 3, blend(y, y + h, "#6e3727", "#b86034", "#9d4e2e"));
  }
  function garden() {
    tree(-26, 3, 32, apple);
    tree(24, 3, 39, jade, true);
    soft(0, 4, 35, 8);
    path("M-13 -27L13 -27L17 2Q0 9 -17 2Z", blend(-26, 5, "#efac70", "#fff8de", "#f9d598"));
    path("M-16 -27Q0 -54 16 -27Z", blend(-41, -27, ...ruby));
    block(-17, -30, 34, 6, 3, blend(-30, -24, "#ff8561", "#be2547"));
    block(-5, -11, 10, 16, 4, "#92492e");
    block(-4, -10, 8, 15, 4, blend(-10, 4, "#6dcbbf", "#19798b"));
    move(0, -24, 1, () => {
      for (let i = 0; i < 4; i++) {
        move(0, 0, 1, () => {
          block(-1.65, -24, 3.3, 24, 1.5, beam);
          block(-4.8, -26, 9.6, 17, 2.3, "#ac6b40");
          block(-4.8, -27, 9.6, 17, 2.3, blend(-27, -10, "#fff", "#fff4ca"));
          block(-4.8, -24, 9.6, 3, .7, "#ff8248");
        }, i * Math.PI / 2 + .74);
      }
      clay(0, 0, 6, 6, ruby);
      clay(0, 0, 4, 4, sun, 0, true);
    });
    bed(-34, 1, 32, 14);
    bed(2, 1, 32, 14);
    const grown = pieces("garden", 40);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        move(18 * side - 10 + i * 10, i === 1 ? 7 : 5, 1, () => {
          soft(0, 4, 7, 3, "#401e20de");
          const start = 5 * (i * 2 + Number(side > 0));
          const phase = Math.min(5, grown - Math.floor(grown / 4) - start);
          if (phase <= 0) return;
          if (phase === 1) { clay(0, 3, 3.9, 2.1, sun); return; }
          if (phase === 2) { sprout(0, 5, .86); return; }
          if (phase === 3) { sprout(0, 5, 1.1, apple); blossom(0, 0, 3.6, chalk); return; }
          if (phase === 4) { sprout(0, 3, .94); clay(0, 2, 3.8, 3.7, side === -1 ? sun : ruby); return; }
          if (side === -1) {
            sprout(0, -3, .83, jade);
            path("M-5 0C-6 -8 6 -8 5 0L2 6Q0 8 -2 6Z", blend(-6, 6, "#ffdf65", "#ff9033", "#f15619"));
            block(-4, -.2, 4, 1.5, 1, "#ffeead");
          } else {
            clay(0, 0, 5.8, 5.5, ruby, 0, true);
            sprout(0, -4, .52);
          }
        });
      }
    }
    for (let j = 0; j < Math.floor(grown / 4); j++) {
      const x = (j % 2 ? 1 : -1) * (6 + Math.floor(j / 2) * 6.1);
      blossom(x, 15.7, 2.92, j % 3 ? chalk : blush);
    }
  }
  function market() {
    tree(29, 2, 28, jade);
    soft(1, 11, 41, 9);
    block(-28, -25, 56, 30, 2, blend(-25, 6, "#84462f", "#db8251"));
    for (const x of [-30, 25]) block(x, -33, 5, 46, 2, "#b56331");
    block(-32, -1, 64, 15, 4, blend(-1, 15, "#ffcb75", "#d6772e", "#a7482f"));
    block(-34, -3, 68, 5, 2, blend(-3, 2, "#ffedb2", "#f6a852"));
    const goods = pieces("market");
    for (let i = 0; i < 5; i++) {
      const x = 11.7 * (i - 2);
      const palette = [apple, ruby, sun, grape, blush][i]!;
      for (let j = 0; j < 9 && i * 9 + j < goods; j++) {
        clay(x + 3.6 * (j % 3 - 1), -5 - Math.floor(j / 3) * 3.7, 2.18, 2.29, palette, 0, true);
      }
      block(x - 5.7, -3.2, 11.4, 5.5, 2, blend(-4, 2, "#ffe49a", "#c56b34"));
    }
    block(-29, -37, 58, 7, 3, "#ab4935");
    for (let i = 0; i < 7; i++) {
      const left = (i - 3.5) * 10;
      const shade = i % 2 ? chalk : ruby;
      path(`M${left} -20L${left * .8} -37L${(left + 10) * .8} -37L${left + 10.3} -20Z`, blend(-39, -18, ...shade));
      block(left, -22, 10.1, 8, 3, blend(-25, -14, ...shade));
    }
    clay(0, -34, 12, 12, sun);
    clay(0, -34, 10, 10, chalk);
    sprout(0, -28, 1.1, jade);
    for (let i = 0; i < 3; i++) block(-25 + 18 * i, 6, 14, 2.4, 1, "#ffc975");
    move(-31, 7, .82, crate);
    clay(31, 10, 8, 6, sun);
    clay(31, 10, 4, 6.6, sun);
    sprout(31, 4, .52);
  }
  function nursery() {
    tree(-29, 3, 35, pine, true);
    soft(0, 10, 39, 9);
    path("M-27 -22L-7 -38L13 -22V11H-27Z", blend(-40, 10, "#d8fff4", "#89e3df", "#43b89b"));
    path("M13 -22L31 -29V3L13 11Z", blend(-31, 10, "#45b6c8", "#a4f4ed", "#399989"));
    path("M-7 -38L10 -44L31 -29L13 -22Z", blend(-44, -22, "#8ae2ec", "#d1fff8", "#72cbd9"));
    for (let i = 0; i < 6; i++) sprout(-21 + i * 8, 6, 1.33 + .36 * (i % 2), i % 2 ? apple : jade);
    path("M-26 6L-11 -24L-4 -24L-19 6ZM17 0L27 -28L31 -28L21 0Z", "#ffffff75");
    path("M-27 -22V11H13L31 3V-29M13 -22V11M-27 -22H13L31 -29M-6 -38V-22", "#258c85", 4.5);
    path("M-27 -22V10H13L31 2V-29M13 -22V10M-27 -22H13L31 -29M-6 -38V-22M22 5V-26L2 -41", cream, 2.3);
    path("M-29 -22L-7 -39L10 -45L33 -29M-7 -39L14 -22", "#158b8e", 5);
    path("M-29 -23L-7 -40L10 -46L33 -30M-7 -40L14 -23", "#eefff8", 2.5);
    block(-14, -14, 14, 25, 2, cream);
    block(-12, -12, 10, 23, 2, blend(-12, 11, "#1e938e", "#236b74"));
    oval(-4, 1, 1.5, 1.5, "#ffe871");
    const starts = pieces("nursery");
    for (let i = 0; i < 9; i++) {
      const x = -31 + i * 7.8, stage = starts - i * 5;
      if (stage < 1) continue;
      if (stage >= 2) sprout(x, 11, stage === 2 ? .49 : .94, i % 2 ? jade : apple);
      if (stage >= 4) blossom(x, 2, stage === 4 ? 2.1 : 3.86, [blush, chalk, sun][i % 3]!);
      block(x - 3.6, 10, 7.2, 7, 2, blend(10, 17, "#c95137", "#ff9850", "#aa492d"));
      block(x - 3.9, 9, 7.8, 2.7, 1, "#ffbb69");
    }
  }
  function field() {
    soft(0, 4, 41, 14);
    bed(-34, -13, 68, 28);
    const grown = pieces("field");
    for (let i = -2; i <= 2; i++) {
      path(`M${i * 10} -7L${i * 13} 10`, soil(), 8.5);
      for (let j = 0; j < 3; j++) {
        const x = i * (10 + 1.5 * j), y = -6 + j * 8;
        soft(x, y, 7, 2.5);
        const phase = grown - 3 * ((2 - j) * 5 + i + 2);
        if (phase >= 1) clay(x, y, 3.8, 1.88, sun);
        if (phase >= 2) sprout(x, y, .54 + j * .16, (j + i) % 2 ? jade : apple);
        if (phase >= 3) clay(x, y, 3.7, 3.5, i % 2 ? ruby : sun, 0, true);
      }
    }
    move(0, -10, .81, () => {
      block(-2, -25, 4, 30, 2, beam);
      path("M-18 -20Q0 -17 18 -22", "#ad622e", 4);
      path("M-15 -20L-6 -21L5 -21L15 -23", "#1b7eb7", 7.5);
      path("M-6 -22H6L10 -7Q0 -5 -10 -7Z", blend(-21, -7, "#5ac8f4", "#1772ad"));
      path("M-6 -23Q0 -20 8 -23L12 -13L3 -20Q0 -16 -6 -23", ruby[1], 2.7);
      clay(0, -29, 10, 9, chalk);
      for (const s of [-1, 1]) oval(4.2 * s, -29, 1.4, 1.7, "#452735");
      path("M-2 -25Q0 -23 2 -25", beam, 1);
      clay(-1, -39, 9.8, 8, sun);
      block(-11, -39, 20, 5, 2, "#c03e36");
      clay(-1, -35, 16, 3, sun, -.07);
      blossom(-8, -39, 3.6, chalk);
    });
  }
  function sheep(x: number, y: number, scale: number) {
    move(x, y, scale, () => {
      soft(1, 1, 22, 6);
      for (const leg of [-9, -5, 6, 10]) block(leg - 1.8, -11, 3.6, 12, 2, "#544052");
      clay(0, -12, 16, 11, chalk);
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * i * 2 / 9;
        clay(Math.cos(a) * 11.5, -13 + Math.sin(a) * 7.5, 6.5, 5.5, chalk);
      }
      clay(0, -14, 13, 9, chalk);
      for (const s of [-1, 1]) {
        oval(-10 + s * 8, -18, 5.2, 3.3, "#503549", -.43 * s);
        oval(-10 + s * 9, -18, 3, 1.6, "#fcaa87", -.43 * s);
      }
      clay(-10, -14, 8.5, 9, ["#805867", "#5f4252", "#35263e"]);
      for (const s of [-1, 1]) {
        oval(-10 + s * 3.6, -14, 1.25, 1.6, "#ffffff");
        clay(-10 + s * 4, -21, 4.4, 3.5, chalk);
      }
      clay(-10, -22, 4.6, 4.3, chalk);
      oval(-10, -9, 1.75, 1.1, "#e7987b");
    });
  }
  function fence() {
    tree(-25, -6, 40, apple);
    tree(26, -8, 28, jade);
    oval(0, 6, 36, 12, "#91bd44");
    sheep(16, -1, .7);
    sheep(-6, 7, 1.14);
    sprout(28, 10, 1);
    blossom(27, 2, 5.5, blush);
    blossom(-30, 7, 4, chalk);
    const built = pieces("fence");
    for (let i = 0; i < 15; i++) {
      const stage = built - i * 3;
      move((i - 7) * 5, 17 - .119 * (i - 7) ** 2, 1, () => {
        oval(0, 0, 2.4, 1.4, "#477628");
        if (stage < 1) return;
        path("M-2 0V-12L0 -15L2 -12V0Z", blend(-15, 0, "#ffefbb", "#bb6a37"));
        if (stage >= 2) block(-3, -7, 5.9, 4, 1, "#84442d");
        if (stage >= 3) {
          path("M-2 0V-12L0 -15L2 -12V0Z", blend(-15, 0, "#fff", "#ffdb91"));
          oval(0, -5.6, .9, .9, "#a2663f");
        }
      });
    }
  }
  function flowers() {
    clay(0, 4, 33, 13, jade);
    const planted = pieces("flowers");
    [0, -1, 1, -2, 2].forEach((i, j) => {
      const y = -34 + 11 * Math.abs(i), x = i * 14, stage = planted - 9 * j;
      if (stage >= 1) path(`M${x} ${y}L${x * .77} 9`, "#238548", 3);
      sprout(x * .77, 11, 1.4, Math.abs(i) % 2 ? jade : apple);
      if (stage >= 1) blossom(x, y, 13 - Math.abs(i) * 2, i === 0 ? sun : Math.abs(i) === 1 ? blush : grape, i ? sun : ruby);
      if (stage >= 2) blossom(i * 11.4, 5, 5.4, i % 2 ? blush : chalk);
      for (let b = 0; b < 7 && b + 3 <= stage; b++) {
        const x = i * 12.3 + (b < 3 ? (b - 1) * 4.5 : (b - 4.5) * 3.2);
        const y = b < 3 ? -3.55 : 15 - x * x * .003;
        clay(x, y, b < 3 ? 2.4 : 1.77, 2.3, [blush, sun, chalk][b % 3]!, .22, true);
      }
    });
    for (const s of [-1, 1]) {
      move(28 * s, -33, .76, () => {
        for (const wing of [-1, 1]) {
          clay(wing * 4, -3, 3.9, 5.7, s === 1 ? blue : sun, .6 * wing);
          clay(wing * 3, 3, 3, 3, s === 1 ? blue : sun);
        }
        block(-1.3, -4, 2.6, 9, 1.5, "#693545");
      }, .49 * s);
    }
  }
  function road() {
    tree(-26, -2, 34, jade);
    move(0, -12, .77, () => {
      path("M-14 -7L-9 4L-6 -8M14 -7L-28 -15", "#643743", 3.5);
      path("M-32 -17L-22 -14", "#dd7344", 5);
      clay(12, -1, 8, 8, ["#927881", "#5b5162", "#432b45"]);
      clay(12, -1, 4.7, 4.7, sun);
      path("M-21 -23H22L11 -7H-15Z", blend(-23, -7, ...ruby));
      clay(-10, -23, 9, 6, chalk);
      clay(9, -23, 7, 6, chalk);
      clay(0, -26, 7, 6, ["#f7eae3", "#afa0a3", "#716879"]);
      block(-23, -24, 47, 5.5, 3, blend(-24, -18, ...sun));
      path("M8 -27L19 -43M16 -45L22 -41", beam, 3);
      move(29, -3, .93, () => {
        path("M-7 2L-2 -16Q0 -20 2 -16L7 2Z", "#f9651c");
        path("M-5 -6L-3.5 -11H3.5L5 -6Z", chalk[1]);
        block(-9, 0, 18, 4, 2, "#b74725");
      });
    });
    const laid = pieces("road");
    // The same nine courses as the arched bridge. The curb is fitted
    // only once its two adjoining posts are in place.
    let step = 0;
    for (let i = 0; i < 9; i++) {
      const x = (i - 4) * 8, y = 5 + (i - 4) ** 2 * .24;
      block(x - 4.2, y - 8, 8.4, 17.5, 1.8, "#8b5845");
      for (const j of [0, 1, -1]) {
        if (++step > laid) continue;
        const top = y + 5 * j - 2.6;
        block(x - 3.86, top, 7.72, 4.8, 1.6, blend(top, top + 5,
          j === 0 ? "#ffffe7" : "#ffcf93", i % 2 ? "#e49d60" : "#f0b86d"));
      }
      if (i % 2) continue;
      for (const s of [-1, 1]) {
        if (++step > laid) continue;
        block(x - 1.9, y + s * 8 - 5, 3.8, 6.3, 1.5, "#c64d28");
        clay(x, y + s * 8 - 5, 2.4, 2.4, sun);
      }
      if (!i) continue;
      for (const s of [-1, 1]) {
        if (++step > laid) continue;
        const top = 2 + s * 8;
        path(`M${x - 16} ${top + (i - 6) ** 2 * .24}L${x} ${top + (i - 4) ** 2 * .24}`, "#f0603b", 2.5);
      }
    }
  }
  function water() {
    tree(-30, 2, 29, jade);
    tree(28, -3, 34, pine, true);
    oval(11, 9, 26, 9, "#e1a95e");
    oval(11, 9, 26, 8, blend(1, 17, "#248ca4", "#41c9ed", "#aadfee"));
    path("M-24 7L-20 -21M-4 7L-7 -21M-22 4L-7 -11M-7 5L-21 -10", "#8b5439", 4);
    path("M-5 -16H8Q17 -16 17 -9V-5", "#72695a", 6.8);
    path("M-5 -17H8Q17 -17 17 -9V-5", "#ffe5a2", 4.4);
    block(12, -8, 10, 5, 2, "#be864b");
    block(14, -4, 6, 14, 3, blend(-4, 10, "#41a4eb", "#bbffff"));
    oval(17, 10, 10, 2, "#bbfffd");
    block(-29, -34, 31, 23, 5, blend(-34, -11, ...blue));
    block(-30, -15, 33, 4, 2, cream);
    path("M-31 -34Q-13 -57 4 -34Z", blend(-45, -34, ...ruby));
    block(-32, -35, 37, 4, 2, "#b44039");
    path("M-14 -30C-28 -12 0 -12 -14 -30Z", "#f7fff7");
    const watered = pieces("water");
    for (let i = 0; i < 15; i++) {
      const x = -32 + i % 5 * 7, y = 4 + Math.floor(i / 5) * 6.2;
      const stage = watered - 3 * i;
      if (stage < 1) break;
      block(x - 3.4, y - 2.1, 6.8, 5.4, 2.6, "#98512d");
      clay(x, y, 2.6, 1.5, blue);
      if (stage >= 2) sprout(x, y + 1, .64, apple);
      if (stage >= 3) clay(x, y - 2.7, 2.9, 3, [sun, ruby, blush][i % 3]!, 0, true);
    }
    sprout(33, 6, 1.05);
    blossom(32, 1, 4.4, chalk);
  }
  function share() {
    tree(24, -9, 31, jade);
    const allotment = pieces("share");
    for (const s of [-1, 1]) {
      move(17.5 * s, 0, 1, () => {
        bed(-16, -17, 32, 31);
        if (s > 0) block(-15, -2, 30, 2, 1, "#fbc169");
        for (let i = 0; i < 8; i++) {
          const x = (i % 2 ? 1 : -1) * 6.45, y = 9 - Math.floor(i / 2) * 6.94;
          const pair = i * 5;
          const done = (n: number) => allotment >= pair + n + Math.floor((pair + n - 1) / 8);
          soft(x, y + 2, 7, 2);
          if (done(s < 0 ? 1 : 2)) sprout(x, y + 1, .77, jade);
          if (done(s < 0 ? 3 : 4)) {
            clay(x, y, 5.2, 3.71, s < 0 ? sun : i < 4 ? ruby : grape, .14, true);
          }
          if (s < 0 && done(5)) sprout(x + 2, y, .48, apple);
        }
      });
    }
    path("M0 -39Q12 -34 26 -38", cream, 1.5);
    for (let j = 0; j < Math.floor(allotment / 9); j++) {
      const x = 2 + j * 5;
      path(`M${x} -37h5l-2 7Z`, [sun, ruby, blue, chalk, blush][j]![1]);
    }
    block(-1.6, -41, 3.2, 54, 1.5, "#a45932");
    block(-2.4, -42, 4.8, 4.8, 2, "#ffe391");
    path("M-1 -40Q-11 -44 -22 -37L-17 -33L-22 -27Q-10 -31 -1 -27Z", blend(-42, -27, ...ruby));
    path("M-11 -31Q-19 -32 -16 -37Q-10 -37 -11 -31M-11 -31Q-11 -39 -5 -38Q-4 -32 -11 -31", cream);
  }
  function crate() {
    block(-9, -8, 18, 16, 2, blend(-8, 8, "#ffe19a", "#e49242", "#ae5728"));
    block(-7, -6, 14, 10, 1, "#bb6b2f");
    path("M-6 -5L6 4M6 -5L-6 4", "#ffcb71", 2);
  }
  function barn() {
    tree(29, 2, 29, jade);
    soft(2, 10, 43, 10);
    block(-26, -24, 53, 36, 3, blend(-24, 12, "#b22937", "#ff6045", "#ca3535"));
    path("M-26 -22L-5 -42L15 -22Z", "#db3e38");
    path("M15 -22L27 -27V9L15 12Z", "#992838");
    for (let i = 0; i < 7; i++) block(-23 + 6 * i, -22, 2, 34, 1, "#ad243a70");
    path("M-5 -42L9 -46L25 -38L31 -25L17 -21L9 -33Z", blend(-46, -21, "#758398", "#39455f"));
    path("M-29 -21L-21 -34L-5 -42L10 -34L18 -21", "#763537", 7);
    path("M-29 -23L-21 -36L-5 -44L10 -36L18 -23", cream, 4.4);
    block(-11, -33, 12, 9, 1, cream);
    block(-9, -31, 8, 5, 1, "#573641");
    block(-19, -17, 28, 30, 2, cream);
    block(-16, -14, 22, 26, 1, "#b02b2e");
    path("M-16 -13L6 11M-16 11L6 -13", cream, 3);
    block(-6, -14, 2, 26, 1, cream);
    move(20, -6, .91, crate);

    sprout(-28, 12, 1.28, jade);
    blossom(-29, 3, 5, sun, ruby);
    const packed = pieces("barn");
    [-29, 29, -14.5, 14.5, 0].forEach((x, i) => {
      const stage = packed - i * 9;
      if (stage < 1) return;
      const y = 11 - .002 * x * x;
      block(x - 7, y - 6, 14, 13, 2, blend(y - 6, y + 7, "#ffc663", "#9b4b29"));
      block(x - 6, y - 5, 12, 9, 1, "#72382c");
      for (let k = 0; k < 8 && k + 1 < stage; k++) {
        const r = k === 0 || k === 7 ? 0 : 4, a = k * Math.PI / 3;
        clay(x + r * Math.sin(a), y + r * Math.cos(a) - (k === 7 ? 5 : 1),
          2.4, 2.5, [ruby, sun, grape, apple, blush][i]!, 0, true);
      }
      block(x - 6.5, y + 3.1, 13, 2.4, 1, "#ffc362");
    });
  }
  return new Map(Object.entries({ garden, market, nursery, field, fence, flowers, road, water, share, barn }));
}
