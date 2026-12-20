import { mountDiorama } from "../render/diorama";
import type { Draft, Grid, Zone, Point } from "../game/geometry";
import { orientPiece } from "../game/shape-jobs";
import { cropArt } from "./arithmetic-art";
import { hudArtImage } from "./general-hud-art";
import "./field-board.css";

function footprint(points: Point[], x:number, y:number, g:Grid) {
  const result:number[]=[];
  for (const [u,v] of points) {
    const i = (y+v)*g.cols+x+u;
    if (x+u < 0 || x+u>=g.cols || y+v < 0 || y+v>=g.rows || g.fixed?.includes(i)) return [];
    result.push(i);
  }
  return result;
}

export function fieldBoard(host:HTMLElement, zone:Zone, g:Grid, d:Draft, changed:()=>void, tip:(s:string)=>void) {
  const { rows,cols,mode,axis }=g;
  const field = document.createElement("div");
  field.className = "geo-grid " + mode;
  field.dataset.zone = zone;
  field.style.setProperty("--nx",String(cols));
  field.style.setProperty("--ny",String(rows));
  const area = document.createElement("div");
  area.className = "field-fit";
  area.append(field);
  host.append(area);
  const view = mountDiorama(area, async () => {
    const { makeFieldModel } = await import("../render/field-model");
    const model = makeFieldModel(zone,g,d);
    return {
      ...model, width:cols+1.09, depth:rows+1.34, height:.94, yaw:-6, elevation:58, centerY:.08,
      project(project,scale) {
        model.project(project,scale);
        // The buttons are invisible accessible hit regions in the exact plane
        // of the soil. Three points fully specify an orthographic projection.
        const o=project(-cols/2,0,-rows/2);
        const u=project(1-cols/2,0,-rows/2), v=project(-cols/2,0,1-rows/2);
        const matrix=[(u.x-o.x)/100,(u.y-o.y)/100,(v.x-o.x)/100,(v.y-o.y)/100,o.x,o.y];
        field.style.setProperty("--project","matrix("+matrix.join(",")+")");
      }
    };
  });
  const tiles:HTMLButtonElement[]=[];
  const edges = new Map<string,HTMLButtonElement>();
  let drag: { add:boolean; visited:Set<string>; dx:number; dy:number; pointer:number; pending?:string; x:number; y:number } | undefined;

  function sync() {
    tiles.forEach((b,i) => b.setAttribute("aria-pressed",String(d.cells.includes(i))));
    edges.forEach((b,key) => b.setAttribute("aria-pressed",String(d.edges.includes(key))));
    view.update();
    changed();
  }
  function locate(i:number, dx=0, dy=0) {
    const shape = orientPiece(g.piece!,d.rotation,d.flipped);
    const tx = i%cols-dx, ty = Math.floor(i/cols)-dy;
    // Snap the nearest occupied square to a tap, including trays with an empty corner.
    const first = [...shape].sort(([a,b],[x,y]) => b-y || a-x)[0]!;
    const anchors:Point[] = dx || dy ? [[0,0]] : [first,[0,0],...shape];
    for (const [u,v] of anchors) {
      const cells = footprint(shape,tx-u,ty-v,g);
      if (cells.length) { d.cells = cells; sync(); return; }
    }
    tip("这里放不下，换个位置或转一转。");
  }
  function mark(key:string, add:boolean) {
    if (key.includes(":")) {
      d.edges = d.edges.filter(e => e !== key);
      if (add) d.edges.push(key);
    } else {
      const n=Number(key);
      if (mode === "piece") return locate(n,drag?.dx,drag?.dy);
      d.cells = d.cells.filter(i => i !== n);
      if (add) d.cells.push(n);
    }
    sync();
  }
  function bind(b:HTMLButtonElement, key:string) {
    b.setAttribute("aria-pressed",String(key.includes(":") ? d.edges.includes(key) : d.cells.includes(Number(key))));
    b.onclick = e => {
      if (!e.detail) mark(key,b.getAttribute("aria-pressed") !== "true");
    };
    b.onpointerdown = e => {
      if (drag || e.button!==0) return;
      e.preventDefault();
      field.setPointerCapture(e.pointerId);
      let dx=0,dy=0;
      const add=b.getAttribute("aria-pressed") !== "true";
      if (mode==="piece" && !add) {
        dx=Number(key)%cols - Math.min(...d.cells.map(i=>i%cols));
        dy=Math.floor(Number(key)/cols)-Math.min(...d.cells.map(i=>Math.floor(i/cols)));
      }
      const pending = e.pointerType==="touch" && area.dataset.engine==="three" ? key : undefined;
      drag = {add,visited:new Set([key]),dx,dy,pointer:e.pointerId,pending,x:e.clientX,y:e.clientY};
      if (!pending) mark(key,add);
    };
  }
  function visit(e:PointerEvent) {
    if (!drag || drag.pointer!==e.pointerId) return;
    const b=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLButtonElement>(".geo-tile,.geo-edge");
    if (!b || b.disabled || !field.contains(b)) return;
    const key=b.dataset.cell ?? b.dataset.edge!;
    if (drag.visited.has(key)) return;
    if (mode==="piece") drag.visited.clear();
    drag.visited.add(key);
    mark(key,drag.add);
  }
  area.addEventListener("multitouch", () => { drag=undefined; });
  field.onpointermove = e => {
    if (drag?.pointer===e.pointerId && drag.pending) {
      if (Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7) return;
      mark(drag.pending,drag.add);
      drag.pending=undefined;
    }
    const updates = e.getCoalescedEvents?.() ?? [];
    for (const p of updates) visit(p);
    visit(e);
  };
  field.onpointerup = field.onpointercancel = field.onlostpointercapture = e => {
    if (drag?.pointer!==e.pointerId) return;
    if (e.type==="pointerup" && drag.pending) mark(drag.pending,drag.add);
    drag=undefined;
  };
  for (let i=0;i<cols*rows;i++) {
    const b=document.createElement("button");
    b.type="button"; b.className="geo-tile"; b.dataset.cell=String(i);
    const fixed=g.fixed?.includes(i), blocked=g.blocked?.includes(i);
    const label=blocked ? "石头" : fixed ? "已放好" : g.target?.includes(i) ? "虚线" : "地块";
    b.setAttribute("aria-label",`第${Math.floor(i/cols)+1}行第${i%cols+1}列 · ${label}`);
    if (blocked) b.classList.add("rock");
    else {
      if (fixed) b.classList.add("planted");
      if (g.target?.includes(i)) b.classList.add("destination");
      if (zone==="flowers") b.innerHTML='<i class="petals"></i>';
      else if (zone==="road") b.innerHTML='<i class="paver"></i>';
      else if (zone === "nursery" || fixed) b.append(hudArtImage("brand-sprout"));
      else b.append(cropArt("carrot"));
    }
    if (fixed || blocked || mode==="edges") b.disabled=true;
    else bind(b,String(i));
    field.append(b); tiles.push(b);
  }
  if (mode==="edges") {
    for (let y=0;y<=rows;y++) for (let x=0;x<=cols;x++) for (const dir of ["h","v"]) {
      const horizontal=dir==="h";
      if (horizontal ? x===cols : y===rows) continue;
      const b=document.createElement("button");
      const key=dir+":"+x+":"+y;
      b.type="button"; b.dataset.edge=key;
      b.className="geo-edge "+dir;
      b.style.left=(100*x/cols)+"%"; b.style.top=(100*y/rows)+"%";
      b.setAttribute("aria-label",`${horizontal?"横":"竖"}栏 · 第${y+1}行第${x+1}列`);
      bind(b,key); edges.set(key,b); field.append(b);
    }
  }
  if (axis) {
    const lines = { vertical:"M50 0V100",horizontal:"M0 50H100",diagonal:"M0 0L100 100",
      anti:"M0 100L100 0",both:"M50 0V100 M0 50H100", center:"" };
    field.insertAdjacentHTML("beforeend",`<svg aria-hidden="true" class="geo-axis" viewBox="0 0 100 100" preserveAspectRatio="none">
      <path d="${lines[axis]}" fill="none" stroke="#fff" stroke-width="1.35"/>
      <path d="${lines[axis]}" stroke="#963b80" stroke-width=".92" stroke-dasharray="2.45 1.46"/>
      ${axis==="center"?'<circle cx="50" cy="50" r="2" fill="#933a7c" stroke="#fff" stroke-width=".8"/>':""}</svg>`);
  }
  if (mode==="piece") {
    const row=document.createElement("div");
    row.className="piece-controls";
    const miniature=document.createElement("div");
    miniature.className="geo-piece";
    function preview() {
      const points = orientPiece(g.piece!,d.rotation,d.flipped);
      miniature.innerHTML = points.map(([u,v]) => `<i style="grid-area:${v+1}/${u+1}"></i>`).join("");
    }
    function turn(flip:boolean) {
      const rot=d.rotation ?? 0;
      d.rotation = flip ? (4-rot)%4 : (rot+1)%4;
      if (flip) d.flipped=!d.flipped;
      if (d.cells.length) {
        const x=Math.min(...d.cells.map(i=>i%cols));
        const y=Math.min(...d.cells.map(i=>Math.floor(i/cols)));
        d.cells=footprint(orientPiece(g.piece!,d.rotation,d.flipped),x,y,g);
      }
      preview(); sync();
      if (!d.cells.length) tip("点格子放下苗盘，再拖动它调位置。");
    }
    row.append(miniature);
    for (const flip of g.flip?[false,true]:[false]) {
      const b=document.createElement("button");
      b.textContent=flip?"左右翻面":"转 90°";
      b.onclick=()=>turn(flip);
      row.append(b);
    }
    const note=document.createElement("span");
    note.textContent="点格子放苗盘";
    row.append(note);
    preview(); host.append(row);
  }
}
