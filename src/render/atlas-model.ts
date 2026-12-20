import * as T from "three";
import { mapScale } from "./atlas-view";
import { makeAtlasLand } from "./atlas-land";
import { makeFirstLandmark } from "./atlas-buildings";
import { makeSecondLandmark } from "./atlas-village";
import type { DioramaModel } from "./diorama";
import type { Place } from "../game/farm-map";

export interface Site { id:Place; x:number; z:number }
export function makeAtlasModel(points:Site[], tags:HTMLButtonElement[], enter:(id:Place)=>void):DioramaModel {
  const group = makeAtlasLand(points,1);
  const landmarks = points.map(({id,x,z})=>{
    const figure = ["garden","market","nursery","field","fence"].includes(id)
      ? makeFirstLandmark(id) : makeSecondLandmark(id);
    figure.position.set(x,0,z);
    figure.userData.place = id;
    group.add(figure);
    return figure;
  });
  const sails = group.getObjectByName("sails");
  const maxX = Math.max(...points.map(p => Math.abs(p.x)));
  const maxZ = Math.max(...points.map(p => Math.abs(p.z)));
  // Read each plate once at its natural size, never during a drag.
  const labels = tags.map(tag => {
    tag.classList.remove("short-name");
    return tag.querySelector("span")!;
  });
  const widths = labels.map(label=>label.offsetWidth);
  const tagWidth = Math.max(0,...widths), tagHeight = Math.max(34,...labels.map(label=>label.offsetHeight));
  const viewportWidth = tags[0]?.parentElement?.clientWidth ?? 0;
  return {
    mapScale: (a,e,w,h) => mapScale(points,a,e,w,h,tagWidth,tagHeight),
    group, width:2*maxX+5.65, depth:2*maxZ+4.25, height:2.7,
    centerY:.11, elevation:maxZ>maxX ? 53 : 46,
    tick(t) {
      if (sails) sails.rotation.z = t*.31;
      for (const item of landmarks) item.userData.tick?.(t);
    },
    tap(hits,floor) {
      for (const hit of hits) {
        for (let o:T.Object3D|null = hit.object; o && o!==group; o=o.parent) {
          if (o.userData.place) return enter(o.userData.place);
        }
      }
      if (floor) {
        const near = points.find(p=>Math.hypot(floor.x-p.x,floor.z-p.z)<2);
        if (near) enter(near.id);
      }
    },
    project(project,scale) {
      const anchors = points.map(({x,z}) => project(x,0,z));
      anchors.forEach((p,i) => {
        const half = widths[i]!/2;
        const short = p.x<half+3 || p.x+half+3>viewportWidth || anchors.some((q,j) =>
          j!==i && Math.abs(p.y-q.y)<Math.max(40,tagHeight+6) && Math.abs(p.x-q.x)<half+widths[j]!/2+6);
        tags[i]!.classList.toggle("short-name",short);
        tags[i]!.style.setProperty("--pin-x",p.x+"px");
        tags[i]!.style.setProperty("--pin-y",p.y+1.56*scale+"px");
      });
    },
  };
}
