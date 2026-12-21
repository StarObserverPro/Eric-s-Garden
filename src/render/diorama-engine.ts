import * as T from "three";
import { disposeObjects, studio } from "./three";
import type { DioramaModel, Project } from "./diorama";

// All ten destinations use one drawing surface. Switching jobs only replaces
// the scene graph and its controls, never allocates another WebGL context.
let renderer:T.WebGLRenderer | undefined;
let light:T.Texture | undefined;
let unavailable = false;
export function available() {
  if (unavailable) return false;
  if (renderer) return true;
  const canvas = document.createElement("canvas");
  canvas.className = "diorama-canvas";
  canvas.setAttribute("aria-hidden","true");
  const context = canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"low-power"});
  if (!context) return false;
  renderer = new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  light = studio();
  canvas.addEventListener("webglcontextlost", () => { unavailable = true; });
  canvas.addEventListener("webglcontextrestored", () => { unavailable = false; });
  return true;
}

export function release(group:T.Group) {
  group.traverse(obj => { if (obj instanceof T.InstancedMesh) obj.dispose(); });
  disposeObjects([group]);
}

const {sin,cos,abs,min,max,PI} = Math;
const degree = PI/180;
const clamp = T.MathUtils.clamp;
export function openScene(host:HTMLElement, model:DioramaModel, fail:(error:unknown)=>void) {
  const gl = renderer!, canvas = gl.domElement;
  const gpu = gl.getContext() as WebGL2RenderingContext;
  let pending:WebGLSync|null = null;
  function clearFence() {
    if (pending) gpu.deleteSync(pending);
    pending = null;
  }
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1,1,1,-1,.1,145);
  const small = model.compact, map = !!model.mapScale;
  const sun = new T.DirectionalLight(0xfff3da,2.1);
  const reach = map ? 20 : max(5.4,model.width*.85,model.depth*.85);
  sun.position.set(-5,8,4).multiplyScalar(reach*.21);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(map ? 1536 : 1024);
  Object.assign(sun.shadow.camera, {left:-reach,right:reach,bottom:-reach,top:reach,near:.2,far:reach*4});
  sun.shadow.normalBias = map ? .039 : .016;
  sun.shadow.bias = -.00031;
  sun.shadow.radius = map ? 2.1 : 3;
  gl.shadowMap.needsUpdate = true;
  scene.environment = light!;
  scene.environmentIntensity = .44;
  scene.add(model.group,sun,new T.HemisphereLight(0xfffaff,0xffd4be,1.57));
  const ac = new AbortController(), {signal} = ac;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const ray = new T.Raycaster(), floor = new T.Plane(new T.Vector3(0,1,0),0);
  const point = new T.Vector3();
  const project:Project = (x,y,z) => {
    point.set(x,y,z).project(camera);
    return {x:(point.x+1)*w*.5,y:(1-point.y)*h*.5};
  };
  host.prepend(canvas);
  const pad = document.createElement("div");
  pad.className = "orbit-pad";
  function button(label:string,text:string,click:()=>void) {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label",label);
    b.title = label;
    b.textContent = text;
    b.onclick = click;
    pad.append(b);
    return b;
  }
  if (!map) {
    if (!small) {
      button("向左转动视角","↶",()=>turn(-30));
      button("向右转动视角","↷",()=>turn(30));
      button("从上往下看","俯视",()=>{ pitch = 89.98; yaw = 0; resetPan(); });
    }
    button("还原视角",small ? "⟲" : "复位",reset);
    host.append(pad);
  }
  let settleAt = model.idle===false ? .6 : Infinity;
  let w = 0,h = 0,scale = 1,frame = 0,last = 0,time = 0;
  let yaw = model.yaw ?? 0, pitch = model.elevation ?? 52;
  let dx = 0, dy = 0, magnify = 1, dirty = true, changed = true;
  let travel:{x:number;y:number;zoom:number;start:number;fromX:number;fromY:number}|undefined;
  // “回去看” opens on the new work. The ordinary overview always starts fully framed.
  let reveal = reduced.matches ? undefined : model.reveal;
  let revealStart:number|undefined;
  if (reduced.matches) time = 1;
  function frameCamera() {
    const a = yaw*degree, e = pitch*degree;
    const sx = abs(sin(a)), cx = abs(cos(a));
    const top = map ? clamp(h*.093,46,96) : 0;
    const bottom = map ? clamp(h*.087,46,80) : small ? 0 : min(h*.16,42);
    const width = cx*model.width + sx*model.depth;
    const depth = cx*model.depth + sx*model.width;
    const height = depth*sin(e) + model.height*cos(e);
    const room = max(h*.47,h-top-bottom);
    const fit = model.mapScale?.(a,e,w,room) ?? min(w/width,room/height);
    const mid = model.centerY ?? model.height*.35;
    if (reveal) {
      const hold = reduced.matches ? 0 : 1-T.MathUtils.smoothstep(time,1.03,1.97);
      const close = clamp(min(w,h)*.61 / (4.1*fit),1.65,2.7);
      magnify = 1 + (close-1)*hold;
      const {x,z}=reveal;
      dx = -(x*cos(a)-z*sin(a))*fit*magnify*hold;
      dy = -((x*sin(a)+z*cos(a))*sin(e)-(.62-mid)*cos(e))*fit*magnify*hold;
      if (!hold) reveal=undefined;
    }
    scale = fit*magnify;
    const offX = w/2+dx, offY = (h+top-bottom)/2+dy;
    camera.left = -offX/scale; camera.right = (w-offX)/scale;
    camera.top = offY/scale; camera.bottom = (offY-h)/scale;
    camera.position.set(60*sin(a)*cos(e),mid+60*sin(e),60*cos(a)*cos(e));
    camera.lookAt(0,mid,0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    model.project?.(project,scale);
    changed = false;
  }
  function draw() {
    if (signal.aborted) return;
    try {
      const width = host.clientWidth, height = host.clientHeight;
      if (!width || !height) return;
      if (width !== w || height !== h) {
        w = width; h = height;
        gl.setPixelRatio(min(devicePixelRatio,2,Math.sqrt(2350000/(w*h))));
        gl.setSize(w,h,false);
        changed = true;
      }
      if (changed) frameCamera();
      model.tick?.(time,reduced.matches);
      if (time >= settleAt) {
        gl.shadowMap.needsUpdate = true;
        settleAt = Infinity;
      }
      clearFence();
      gl.render(scene,camera);
      if (!reduced.matches && model.tick) pending = gpu.fenceSync(gpu.SYNC_GPU_COMMANDS_COMPLETE,0);
      dirty = false;
      if (model.tick && !reduced.matches && (model.idle!==false || settleAt<Infinity) || travel) schedule();
    } catch(error) { fail(error); }
  }
  function tick(ms:number) {
    frame = 0;
    if (signal.aborted || document.hidden) return;
    if (travel) {
      const p = 1 - (1-clamp((ms-travel.start)/350,0,1))**3;
      magnify = travel.zoom*(1+1.6*p);
      dx = travel.fromX + p*(travel.x*2.6-travel.fromX);
      dy = travel.fromY + p*(travel.y*2.6-travel.fromY);
      if (p === 1) travel = undefined;
      changed = dirty = true;
    }
    // Don't queue idle frames behind a busy GPU. Camera, resize and
    // puzzle input can still draw immediately, including during a pinch.
    if (!dirty && (ms-last<40 || pending && gpu.clientWaitSync(pending,0,0)===gpu.TIMEOUT_EXPIRED)) return schedule();
    if (reveal) {
      // Wall time bounds the close-up even on a slow GPU. The next pointer
      // action takes ownership of the exact camera shown on the last frame.
      revealStart ??= ms;
      time = (ms-revealStart)/1000;
      changed = true;
    } else if (!reduced.matches) time += min(.08,(ms-last)/1000);
    last = ms;
    draw();
  }
  function schedule() {
    if (!frame && !signal.aborted && !document.hidden) frame=requestAnimationFrame(tick);
  }
  function move() {
    changed = dirty = true;
    schedule();
  }
  // A second input can arrive before the next animation frame. A turn or
  // preset must commit its projection before another hit is resolved.
  function commitCamera() {
    if (w && h && changed) frameCamera();
  }
  function update() {
    try {
      model.update?.();
      if (reduced.matches) time += 1;
      else settleAt = time + .54;
      gl.shadowMap.needsUpdate = dirty = true;
      schedule();
    } catch(error) { fail(error); }
  }
  function resetPan() { reveal=undefined; dx = dy = 0; magnify = 1; move(); commitCamera(); }
  function reset() { yaw = model.yaw ?? 0; pitch = model.elevation ?? 52; resetPan(); }
  function turn(angle:number) { reveal=undefined; yaw += angle; move(); commitCamera(); }
  function contain() {
    const k = map ? .37 : .14;
    dx = clamp(dx,-w*(magnify-1+k)*.66,w*(magnify-1+k)*.66);
    dy = clamp(dy,-h*(magnify-1+k)*.66,h*(magnify-1+k)*.66);
  }
  function zoom(factor:number,x=w/2,y=h/2) {
    reveal=undefined;
    const next = clamp(magnify*factor,1,map ? 3.3 : 2.2);
    const s = next/magnify;
    dx = (dx+w/2-x)*s+x-w/2;
    dy = (dy+h/2-y)*s+y-h/2;
    magnify = next;
    contain(); move();
  }
  function focus(x:number,z:number) {
    reveal=undefined;
    model.point?.(new T.Vector3(x,0,z));
    if (reduced.matches) return;
    const p = project(x,.65,z);
    travel = {x:w/2-p.x+dx,y:h/2-p.y+dy,zoom:magnify,start:performance.now(),fromX:dx,fromY:dy};
    schedule();
  }
  function tap(x:number,y:number) {
    if (!model.tap || !w || !h || host.closest("[data-locked]")) return;
    const rect = host.getBoundingClientRect();
    commitCamera();
    model.group.updateMatrixWorld();
    ray.setFromCamera(new T.Vector2((x-rect.left)*2/rect.width-1,1-(y-rect.top)*2/rect.height),camera);
    const hits = ray.intersectObject(model.group,true).filter(hit => {
      for (let obj:T.Object3D|null = hit.object; obj; obj = obj.parent) if (!obj.visible) return false;
      return true;
    });
    model.tap(hits,ray.ray.intersectPlane(floor,new T.Vector3()));
  }
  // A hovering pointer only needs a plane intersection. Reserve the full
  // triangle pass (including animated parts) for an actual selection.
  const at = new T.Vector3(), cursor = new T.Vector2();
  const landmarkPlane = new T.Plane(new T.Vector3(0,1,0),-.52);
  function pointAt(e:PointerEvent) {
    if (!model.point || !w || !h || travel) return;
    const plate = (e.target as Element).closest<HTMLElement>("[data-place]");
    if (plate) return model.point(null,plate.dataset.place);
    const rect = host.getBoundingClientRect();
    cursor.set((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height);
    ray.setFromCamera(cursor,camera);
    model.point(ray.ray.intersectPlane(landmarkPlane,at));
  }
  function clearPoint() { if (!travel) model.point?.(null); }
  if (model.point) {
    host.addEventListener("focusin",e=>{
      if ((e.target as Element).matches(":focus-visible")) model.point?.(null,(e.target as HTMLElement).dataset.place);
    },{signal});
    host.addEventListener("focusout",clearPoint,{signal});
    host.addEventListener("pointerleave",clearPoint,{signal});
  }
  const touches = new Map<number,T.Vector2>();
  let moved = false, pinched = false, held = false, pan = false;
  function pinch() {
    const [a,b] = [...touches.values()];
    const rect = host.getBoundingClientRect();
    return {x:(a!.x+b!.x)/2-rect.left, y:(a!.y+b!.y)/2-rect.top, gap:max(1,a!.distanceTo(b!))};
  }
  host.addEventListener("pointerdown",e=>{
    if (travel || touches.size>=2 || e.button!==0 && e.button!==2) return;
    const target = e.target as Element;
    if (pad.contains(target)) return;
    reveal=undefined;
    touches.set(e.pointerId,new T.Vector2(e.clientX,e.clientY));
    if (touches.size===1) {
      pointAt(e);
      held = !!target.closest("button") && e.button===0;
      pinched = moved = false;
      pan = map ? !(e.button===2 || e.shiftKey) : e.button===2 || e.shiftKey;
    } else {
      clearPoint();
      pinched = moved = true;
      host.dispatchEvent(new Event("multitouch"));
    }
    if (!held || pinched) host.setPointerCapture(e.pointerId);
    else if (map) target.setPointerCapture(e.pointerId);
  },{signal});
  host.addEventListener("pointermove",e=>{
    const prev = touches.get(e.pointerId);
    if (!prev) return pointAt(e);
    if (travel) return;
    const ux = e.clientX-prev.x, uy = e.clientY-prev.y;
    if (touches.size===2) {
      const a = pinch(); prev.set(e.clientX,e.clientY); const b = pinch();
      dx += b.x-a.x; dy += b.y-a.y;
      zoom(b.gap/a.gap,b.x,b.y);
      return;
    }
    if (pinched || held && !map || !moved && Math.hypot(ux,uy)<6) return;
    if (!moved) clearPoint();
    moved = true;
    prev.set(e.clientX,e.clientY);
    if (pan) { dx+=ux; dy+=uy; contain(); }
    else {
      yaw -= ux*.43;
      pitch = clamp(pitch+uy*.29,map ? 38 : small ? 8 : 26,map ? 72 : 89.98);
    }
    move();
  },{signal});
  function up(e:PointerEvent) {
    if (!touches.delete(e.pointerId)) return;
    if (e.type!=="pointerup" || e.pointerType==="touch") clearPoint();
    if (e.type==="pointerup" && !moved && !held && !travel) tap(e.clientX,e.clientY);
  }
  for (const name of ["pointerup","pointercancel","lostpointercapture"] as const) host.addEventListener(name,up,{signal});
  host.addEventListener("contextmenu",e=>e.preventDefault(),{signal});
  host.addEventListener("wheel",e=>{
    if (e.ctrlKey) return;
    e.preventDefault();
    const rect=host.getBoundingClientRect();
    zoom(Math.exp(-e.deltaY*.0017),e.clientX-rect.left,e.clientY-rect.top);
  },{passive:false,signal});
  canvas.addEventListener("webglcontextlost",e=>{ e.preventDefault(); fail("WebGL context lost"); },{signal});
  const ro = new ResizeObserver(move);
  ro.observe(host);
  document.addEventListener("visibilitychange",move,{signal});
  window.addEventListener("pageshow",move,{signal});
  reduced.addEventListener("change",move,{signal});
  function dispose() {
    model.point?.(null);
    clearFence();
    ac.abort();
    cancelAnimationFrame(frame);
    ro.disconnect(); pad.remove(); canvas.remove();
    release(model.group);
    sun.shadow.dispose();
    gl.renderLists.dispose();
  }
  return { draw, reset, turn, zoom, focus, update, dispose, get moved() { return moved; } };
}
