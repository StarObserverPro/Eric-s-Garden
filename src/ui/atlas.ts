import { mountDiorama } from "../render/diorama";
import type { Site } from "../render/atlas-model";
import { drawAtlas } from "../render/farm-atlas";
import { labels, places, isZone, mapProgress, type Place, type MapProgress, type AtlasSave, STAGES, STEPS } from "../game/farm-map";
import { hudArtImage } from "./general-hud-art";
import type { GameState } from "../game/model";
import "./atlas.css";

export function mountAtlas(enter: (place: Place) => void) {
  const root = document.createElement("section");
  root.id = "atlas";
  root.setAttribute("aria-label", "农场全景");
  root.innerHTML = `
    <div class="atlas-window">
      <div class="atlas-land"><canvas aria-hidden="true"></canvas></div>
    </div>
    <div class="atlas-hud">
      <output class="atlas-new" hidden></output>
      <span class="atlas-bank pill" title="总星数"><b></b></span>
    </div>
    <div class="map-controls">
      <span>拖动地图 · 选个地方开工</span>
      <button type="button" class="map-turn" aria-label="向左转动地图">↶</button>
      <button type="button" aria-label="缩小地图">−</button>
      <button type="button" aria-label="回到全景">全景</button>
      <button type="button" aria-label="放大地图">+</button>
      <button type="button" class="map-turn" aria-label="向右转动地图">↷</button>
    </div>`;
  document.body.append(root);
  root.querySelector(".atlas-hud")!.prepend(document.querySelector("h1")!.cloneNode(true));
  const news = root.querySelector<HTMLOutputElement>(".atlas-new")!;
  let newsTimer=0, progress:MapProgress, visit:Place|undefined;
  const bank = root.querySelector(".atlas-bank")!;
  bank.prepend(hudArtImage("reward-star"));
  const world = root.querySelector<HTMLElement>(".atlas-land")!;
  const stage = root.querySelector<HTMLElement>(".atlas-window")!;
  const canvas = world.querySelector("canvas")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let w = 0, h = 0, x = 0, y = 0, scale = 1, busy = false;
  let points: {id: Place, x: number, y: number}[] = [];
  let scene:ReturnType<typeof mountDiorama> | undefined;
  let sites:Site[] = [];
  const in3D = () => stage.dataset.engine === "three";
  const links = places.map(id => {
    const btn = document.createElement("button");
    btn.className = "atlas-pin";
    btn.dataset.place = id;
    btn.innerHTML = `<span><b>${labels[id][0]}</b><small>${labels[id][1]}</small></span><i></i>`;
    btn.addEventListener("click", e => {
      if (e.detail === 0 || !(in3D() ? scene?.moved : moved)) focusPlace(id);
    });
    btn.addEventListener("focus", () => {
      if (btn.matches(":focus-visible") && !busy) {
        const rect = btn.getBoundingClientRect();
        if (rect.left < 0 || rect.right > w || rect.bottom > h || rect.top < 0) reset();
      }
    });
    world.append(btn);
    return btn;
  });

  function transform(animate = false, focus = false) {
    if (!focus) {
      const margin = .22;
      x = Math.max(w * (1 - (1 + margin) * scale), Math.min(w * margin * scale, x));
      y = Math.max(h * (1 - (1 + margin) * scale), Math.min(h * margin * scale, y));
    }
    world.style.transition = animate && !reduced.matches ? "transform .4s cubic-bezier(.24,.72,.23,1)" : "";
    world.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale})`;
  }
  function reset(animate = true) {
    scene?.reset();
    x = y = 0; scale = 1;
    transform(animate);
  }
  function drawFallback() {
    if (root.hidden || stage.dataset.engine!=="flat") return;
    const size = parseFloat(world.style.getPropertyValue("--landmark"));
    const dpr = Math.min(2.8, Math.max(1.35,devicePixelRatio), Math.sqrt(7800000 / (3.24*w*h)), 4060/Math.max(w,h)/1.8);
    canvas.width = Math.ceil(w*1.8*dpr); canvas.height = Math.ceil(h*1.8*dpr);
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(dpr,0,0,dpr,.4*w*dpr,.4*h*dpr);
    drawAtlas(ctx,w,h,points,size,progress);
  }
  new MutationObserver(drawFallback).observe(stage,{attributes:true,attributeFilter:["data-engine"]});
  function resize() {
    if (root.hidden || !root.clientWidth || !root.clientHeight) return;
    if (w === root.clientWidth && h === root.clientHeight && scene) return;
    w = root.clientWidth; h = root.clientHeight;
    const tall = w < h * 1.02;
    // Reflow rows as destinations are added. A row never needs horizontal scrolling.
    // Two rows on wide phones leave room between a sign and the toy
    // in the next row. Use the same layout for WebGL and the backup map.
    const wide = w >= 540 && w >= h*1.56 && h <= 560;
    const columns = tall ? 3 : wide ? 5 : 4;
    const rows = Math.ceil(places.length / columns);
    const counts = Array.from({length: rows}, () => columns);
    for (let spare = rows * columns - places.length; spare > 0; spare--) {
      const i = spare % 2 ? rows - Math.ceil(spare/2) : Math.floor(spare/2)-1;
      counts[i]!--;
    }
    const top = Math.max(48, Math.min(h * .105, 102));
    const bottom = Math.max(42, Math.min(h * .083, 78));
    const spacing = (h-top-bottom) / rows;
    const size = Math.min(w/columns*.84, spacing*.94);
    const area = Math.min(w * .965, spacing * columns * 1.62);
    const offset = (w - area)/2;
    points = [];
    sites = [];
    const spread = tall ? 5.72 : wide ? Math.min(6.9,Math.max(5.8,w/h*2.88)) : Math.min(7.25, Math.max(5.7,w/h*4.15));
    const stride = tall ? Math.max(6,Math.min(8.8,h/w*4)) : wide ? Math.max(6.6,Math.min(8.4,h/w*15.5)) : 6.35;
    for (let r=0; r<counts.length; r++) {
      const n = counts[r]!;
      const gap = area / (n + (columns-n)*.42);
      const inset = offset + (area - gap * n)/2;
      for (let c=0; c<n; c++) {
        sites.push({id:places[points.length]!,x:(c-(n-1)/2)*spread*(1+.11*(columns-n)),z:(r-(rows-1)/2)*stride});
        points.push({id:places[points.length]!, x:inset + (c+.5)*gap, y:top + (r+.45)*spacing});
      }
    }
    world.style.setProperty("--landmark",size+"px");
    world.style.setProperty("--tag",Math.min(Math.max(size*.108,13),Math.max(12,w/columns*.134),23)+"px");
    points.forEach(({x,y},i) => {
      links[i]!.style.left = x+"px";
      links[i]!.style.top = y+"px";
    });
    if (!busy) {
      const snapshot={...progress}, inspect=scene?undefined:visit;
      if(scene) for(const z of places) snapshot[z]={...progress[z],previous:progress[z].count};
      scene = mountDiorama(stage, async () => {
        const { makeAtlasModel } = await import("../render/atlas-model");
        return makeAtlasModel(sites,links,focusPlace,snapshot,inspect);
      });
    }
    reset(false);
  }
  function zoom(k: number, cx=w/2, cy=h/2, animate=true) {
    if (busy) return;
    const next = Math.min(2.8, Math.max(1,k));
    x = cx-(cx-x)*next/scale;
    y = cy-(cy-y)*next/scale;
    scale = next;
    transform(animate);
  }

  function focusPlace(id: Place) {
    if (busy) return;
    const p = points.find(pt => pt.id === id);
    if (!p) return;
    busy = true;
    pointers.clear();
    scale = Math.max(2.35, scale*1.32);
    x = w/2-p.x*scale; y = h/2-p.y*scale;
    root.classList.add("arriving");
    const site = sites.find(s => s.id===id);
    if (in3D() && site) scene?.focus(site.x,site.z);
    else transform(true,true);
    window.setTimeout(() => {
      root.hidden = true;
      busy = false;
      root.classList.remove("arriving");
      enter(id);
    },reduced.matches ? 0 : 370);
  }

  const pointers = new Map<number, {x:number, y:number}>();
  let moved = false;
  let startX = 0, startY = 0;
  function pinch() {
    const [a,b] = [...pointers.values()];
    return {x:(a!.x+b!.x)/2, y:(a!.y+b!.y)/2, gap:Math.max(1,Math.hypot(a!.x-b!.x,a!.y-b!.y))};
  }
  stage.onpointerdown = e => {
    if (in3D() || e.button !== 0 || busy || pointers.size >= 2) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    moved = pointers.size > 1;
    startX = e.clientX; startY = e.clientY;
  };
  stage.onpointermove = e => {
    const old = pointers.get(e.pointerId);
    if (!old || busy) return;
    if (!moved && Math.hypot(e.clientX-startX,e.clientY-startY)<6) return;
    moved = true;
    const before = pointers.size === 2 ? pinch() : null;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (before) {
      const after = pinch();
      x += after.x-before.x; y += after.y-before.y;
      zoom(scale*after.gap/before.gap,after.x,after.y,false);
    } else {
      x += e.clientX-old.x; y += e.clientY-old.y;
      transform();
    }
  };
  stage.onlostpointercapture = stage.onpointercancel = stage.onpointerup = e => { pointers.delete(e.pointerId); };
  stage.addEventListener("wheel",e => {
    if (in3D() || e.ctrlKey) return;
    e.preventDefault();
    zoom(scale*Math.exp(-e.deltaY*.0017), e.clientX,e.clientY,false);
  },{passive:false});
  const [left,less,home,more,right] = root.querySelectorAll<HTMLButtonElement>(".map-controls button");
  left!.onclick = () => scene?.turn(-22.5);
  right!.onclick = () => scene?.turn(22.5);
  less!.onclick = () => in3D() ? scene?.zoom(1/1.35) : zoom(scale/1.35);
  home!.onclick = () => { if (!busy) reset(); };
  more!.onclick = () => in3D() ? scene?.zoom(1.35) : zoom(scale*1.35);
  new ResizeObserver(resize).observe(root);
  return {
    hide() { root.hidden = true; scene?.dispose(); scene=undefined; pointers.clear(); },
    show(garden:GameState, data:AtlasSave, inspect?:Place) {
      visit=inspect;
      root.hidden = false;
      bank.querySelector("b")!.textContent = String(garden.stars);
      progress = mapProgress(garden,data);
      window.clearTimeout(newsTimer);
      news.hidden=true;
      const changed=places.filter(z=>progress[z].count>progress[z].previous);
      if (changed.length) {
        const z=changed[0]!, {count,previous}=progress[z];
        news.textContent=changed.length===1
          ? labels[z][0]+" · 新完成 "+(count-previous)+(z==="garden"?" 关":z==="market"?" 单":" 步")
          : "有 "+changed.length+" 处长大了！";
        news.hidden=false;
        newsTimer=window.setTimeout(()=>{
          news.hidden=true;
          links.forEach(b=>b.classList.remove("grown"));
        },3900);
      }
      links.forEach((b,i) => {
        const z = places[i]!;
        const {count,previous,total}=progress[z];
        data.seen[z]=count;
        b.dataset.count=String(count);
        b.classList.toggle("grown",count>previous);
        const done = z === "garden" ? garden.completed : z !== "market" && count === total;
        const status = done ? "✓" : z === "garden" ? `第${garden.level+1}关` : count ? (z==="market" ? String(data.market) : count + "/" + total) : "";
        b.querySelector(".atlas-bars")?.remove();
        if(count && isZone(z)) {
          const bars=document.createElement("span");
          bars.className="atlas-bars";
          bars.setAttribute("aria-hidden","true");
          for(let l=0;l<STAGES;l++) {
            const n=data.topics[z].completed.filter(i=>Math.floor(i/STEPS)===l).length;
            const segment=document.createElement("em");
            segment.style.setProperty("--filled",100*n/STEPS+"%");
            bars.append(segment);
          }
          b.querySelector("span")!.append(bars);
        }
        b.querySelector("i")!.textContent = status;
        b.setAttribute("aria-label", labels[z].join(" · ") + " " + (done ? "已完成" : status));
      });
      resize(); reset(false);
    }
  };
}
