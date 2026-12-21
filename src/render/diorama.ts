import type * as T from "three";
import type { openScene } from "./diorama-engine";
import "./diorama.css";

export type Project = (x:number, y:number, z:number) => {x:number; y:number};
export interface DioramaModel {
  group: T.Group;
  width: number;
  depth: number;
  height: number;
  yaw?: number;
  elevation?: number;
  centerY?: number;
  compact?: boolean;
  reveal?: {x:number;z:number};
  mapScale?: (yaw:number,elevation:number,width:number,height:number)=>number;
  idle?: boolean;
  tick?: (seconds:number, still?:boolean) => void;
  point?: (position:T.Vector3|null, label?:string) => void;
  update?: () => void;
  tap?: (hit:T.Intersection[], floor:T.Vector3|null) => void;
  project?: (project:Project, scale:number) => void;
}
type Scene = ReturnType<typeof openScene>;
let current: ReturnType<typeof mountDiorama> | undefined;

export function stopDiorama() { current?.dispose(); }

export function mountDiorama(host:HTMLElement, build:()=>Promise<DioramaModel>) {
  stopDiorama();
  let scene:Scene|undefined;
  let closed = false;
  host.dataset.engine = "loading";
  const watch = new MutationObserver(() => {
    if (!host.isConnected) dispose();
  });
  watch.observe(document.body,{childList:true,subtree:true});
  function dispose() {
    if (closed) return;
    closed = true;
    if (current === view) current = undefined;
    watch.disconnect();
    scene?.dispose();
    scene = undefined;
    host.dataset.engine = "flat";
  }
  function fail(error:unknown) {
    if (closed) return;
    console.warn("立体场景切换为兼容画面",error);
    dispose();
  }
  async function init() {
    if (document.querySelector<HTMLInputElement>("#simple")?.checked) return dispose();
    const engine = await import("./diorama-engine");
    if (closed) return;
    if (!engine.available()) return dispose();
    const model = await build();
    if (closed) return engine.release(model.group);
    scene = engine.openScene(host,model,fail);
    host.dataset.engine = "three";
    scene.draw();
  }
  const view = {
    dispose,
    update() { scene?.update(); },
    reset() { scene?.reset(); },
    turn(angle:number) { scene?.turn(angle); },
    zoom(factor:number) { scene?.zoom(factor); },
    focus(x:number,z:number) { scene?.focus(x,z); },
    get moved() { return !!scene?.moved; },
  };
  current = view;
  void init().catch(fail);
  return view;
}
