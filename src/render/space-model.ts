import type { DioramaModel } from "./diorama";
import * as THREE from "three";
import { ClayBatch, TAU, type Point } from "./clay-batch";
import { makeToy, setToyBlink } from "./toys";
import { ditchFrog, dockChick } from "./yard-friends";
import { turn, wet, type SpaceJob } from "../game/space-jobs";

type WaterPlan = Extract<SpaceJob, {kind: "water"}>["plan"];
type BarnPlan = Extract<SpaceJob, {kind: "barn"}>["plan"];
const {sin, cos, PI} = Math;
const eighth = TAU / 8;
const blue = 0x1e91dd, orange = 0xf28428;
const polar = (a: number, r: number, y: number): Point => [r * sin(a), y, -r * cos(a)];

// A crate is assembled once, including recessed planks, crossed diagonal
// braces, pressed corner irons and their fasteners. Instances share the mold.
function shippingCrate() {
  const b = new ClayBatch();
  b.pad([0,.467,0],[.835,.86,.835],.057,0x975027);
  for (let i=-1; i<=1; i++) {
    b.pad([.284*i,.88,0],[.275,.083,.848],.028,i ? 0xe99f4c : 0xffbd6d);
    b.ball([.284*i+.055,.922,.087*i],[.009,.004,.147],0xd88940);
  }
  for (let side=0; side<4; side++) {
    const a = side * PI/2;
    const p = (u:number,y:number,r:number): Point => [cos(a)*u + sin(a)*r, y, cos(a)*r - sin(a)*u];
    for (let i = 0; i < 3; i++) {
      b.pad(p(0,.216 + i*.25,.419),[.81,.237,.063],.025,[0xeaa24c,0xf7ab56,0xe69a46][i]!,[0,a,0]);
    }
    for (const s of [-1,1]) {
      b.pad(p(0,.465+s*.38,.437),[.914,.163,.09],.032,0xffbe67,[0,a,0]);
      b.pad(p(s*.379,.465,.435),[.134,.7,.081],.026,0xf3ac58,[0,a,0]);
      // L-shaped indigo corner iron wraps onto the adjacent face.
      for (const t of [-1,1]) {
        const h = .464 + .38*t;
        b.pad(p(s*.379,h,.467),[.205,.166,.048],.022,0x487384,[0,a,0]);
        b.ball(p(s*.35,h,.494),[.033,.033,.014],0xffdb91,[0,a,0],7);
      }
    }
    b.pad(p(0,.469,.454),[.86,.12,.061],.023,0xffcc7b,[0,a,(side%2 ? -1 : 1)*.72]);
    // A recessed grip follows the grain on both short ends.
    if (side%2) b.pad(p(0,.845,.482),[.296,.058,.022],.01,0x7c472e,[0,a,0]);
  }
  return b;
}

function depot(b:ClayBatch, lenses:ClayBatch, {cols,rows}:BarnPlan) {
  const w=cols+.31, d=rows+.31;
  // The top of each tile is flush with the bottoms of the crates.
  b.pad([0,-.19,0],[w,.29,d],.15,0xa16233,[0,0,0],true);
  for (let k=0;k<cols;k++) {
    const x=k-(cols-1)/2;
    b.pad([x,-.354,0],[.45,.12,d-.12],.054,0x855131);
  }
  for (const s of [-1,1]) {
    const z=s*d/2;
    b.pad([0,-.122,z],[w-.13,.207,.115],.05,s===1 ? blue : 0xc78544);
    b.pad([s*w/2,-.122,0],[.115,.207,d-.13],.05,s===1 ? orange : 0xbf793b);
  }
  for(let n=0;n<cols;n++) b.ball([n-(cols-1)/2,-.12,d/2+.057],[.043,.043,.018],0xd3efff);
  for(let n=0;n<rows;n++) b.ball([w/2+.057,-.12,n-(rows-1)/2],[.018,.043,.043],0xffe7b4);

  // Low loading-bay backboard and two safety lights. Keep all rails below
  // one layer so the front and right silhouettes are easy to check.
  const back = -d/2 - .08;
  b.pad([0,.088,back],[w,.46,.11],.045,0x893c2c);
  const count=Math.round(w*4);
  for (let i=0;i<count;i++) {
    const x=w*((i+.5)/count-.5);
    b.pad([x,.12,back+.034],[w/count-.012,.377,.121],.031,i%2 ? 0xc14433 : 0xd9573e);
  }
  b.pad([0,.327,back],[w+.055,.08,.184],.037,0xffdc9a);
  // A capped plank fixed to the right post leaves a perch behind the
  // crates. Both safety lights share a single animated glass finish.
  const perch={x:cols/2-.035,z:back-.071};
  b.pad([perch.x,.382,perch.z],[.409,.08,.286],.038,0xd09758);
  for (const s of [-1,1])
    b.ball([perch.x+.167*s,.421,perch.z+.065],[.016,.009,.016],0x47585e);
  for (const s of [-1,1]) {
    const x=s*(w/2-.078);
    b.pad([x,.116,back],[.188,.588,.235],.047,0x733f2c);
    const light=s<0 ? x : perch.x-.389;
    b.turn([light,.355,back],0x315d69,[[0,0,.6],[0,.12,.7],[.086,.11,1],[.09,0,1]],12);
    lenses.ball([light,.492,back],[.09,.114,.09],0xffbf2d,[0,0,0],12);
    lenses.ball([light-.03,.528,back+.07],[.024,.035,.02],0xfff6d2);
  }
  return perch;
}

function pallet(i:number) {
  const b=new ClayBatch();
  b.pad([0,-.055,0],[.973,.11,.973],.077,i%2 ? 0xf7ce83 : 0xfadc9c);
  for (const s of [-1,1]) {
    b.pad([0,.004,s*.31],[.8,.012,.013],.005,0xd8a764);
    b.ball([s*.358,.008,-s*.36],[.029,.01,.029],0x96643c);
  }
  return b;
}

// A bundle of clay straws. The ties continue across its ends and sides.
function hayBale(b:ClayBatch, x:number, z:number) {
  b.pad([x,.365,z],[.73,.39,.5],.103,0xfbbc35,[0,0,0],true);
  for(let j=0;j<6;j++) {
    b.ball([x,.542,z+(j-2.5)*.077],[.361+.028*sin(4*j),.055,.052],j%2 ? 0xffc744 : 0xffdf65);
    b.ball([x,.25+j*.054,z+.227],[.355+.02*cos(j),.048,.046],j%2 ? 0xe7a12d : 0xfdb32d);
  }
  for(const s of [-1,1]) {
    b.pad([x+.188*s,.373,z],[.069,.475,.568],.031,0xa86129);
    b.ball([x+.188*s,.596,z+.105],[.057,.053,.059],0xc77b31);
  }
}

const bearings = ["N","NE","E","SE","S","SW","W","NW"];
const strokes: Record<string, number[][]> = {
  N:[[0,1,0,0,1,1,1,0]], E:[[1,0,0,0,0,1,1,1],[0,.5,.8,.5]],
  S:[[1,0,.1,0,0,.14,0,.39,.14,.5,.85,.5,1,.63,1,.85,.9,1,0,1]],
  W:[[0,0,.17,1,.5,.48,.83,1,1,0]],
};
function letter(b:ClayBatch, text:string, x:number,z:number) {
  const w=text.length===1 ? .218 : .177, d=w*1.42;
  [...text].forEach((letter,k) => {
    const ox=x-w/2+(k-(text.length-1)*.5)*(w+.089);
    for (const stroke of strokes[letter]!) {
      for(let i=2;i<stroke.length;i+=2) {
        const x0=ox+stroke[i-2]!*w, z0=z-d/2+stroke[i-1]!*d;
        const dx=ox+stroke[i]!*w-x0, dz=z-d/2+stroke[i+1]!*d-z0;
        b.pad([x0+dx/2,.12,z0+dz/2],[Math.hypot(dx,dz)+.061,.043,.069],.03,
          text==="N" ? 0xcc3d27 : 0x234f51,[0,-Math.atan2(dz,dx),0]);
      }
    }
  });
}

function dial(b: ClayBatch, plan: WaterPlan) {
  b.turn([0,0,0],0xd08a46,[[-.34,0,.4],[-.34,3.05,.62],[-.28,3.21,.79],
    [-.12,3.27,.92],[0,3.21,1],[.024,0,1]],80);
  b.turn([0,0,0],0xffefb3,[[-.06,0,.65],[-.06,3.24,.67],[.013,3.27,.85],
    [.09,3.23,1],[.099,3.13,1],[.099,2.67,.98],[.061,2.6,.83],[.03,0,.74]],80);
  b.turn([0,0,0],0x9bd56a,[[.012,0,.45],[.012,2.54,.55],[.064,2.63,.84],[.085,2.59,.96],
    [.088,2.42,1],[.088,0,.98]],80);
  for(let n=0;n<8;n++) {
    const a=n*eighth;
    const [x,,z]=polar(a,2.966,0);
    letter(b,bearings[n]!,x,z);
    for(let k=1;k<=3;k++) {
      const v=a+k*eighth/4;
      b.pad(polar(v,2.737,.108),[.04,.036,k === 2 ? .178 : .1],.016,0xb39354,[0,-v,0]);
    }
    const origin = plan.mode==="turn" && n===plan.start;
    for(let k=0;k<7;k++) {
      b.pad(polar(a,.893+k*.265,.102),[origin ? .1 : .04,.03,.136],.018,
        origin?0x713e24:0x68ad53,[0,-a,0]);
    }
    if (origin) b.ball(polar(a,2.638,.137),[.097,.064,.097],0x874117);
    const [xx,,zz] = polar(a,2.024,0);
    if(plan.vegetables.includes(n)||plan.hay.includes(n)) {
      b.turn([xx,0,zz],0xb7793c,[[.075,0,.52],[.08,.378,.76],[.122,.455,.95],
        [.17,.454,1],[.174,0,1]],24);
      b.turn([xx,0,zz],0xffe7a0,[[.17,0,.7],[.17,.444,.84],[.2,.429,1],[.2,0,1]],24);
      if(plan.hay.includes(n)) hayBale(b,xx,zz);
    }
    // A planted border between bearings keeps the rays clear.
    const [fx,,fz]=polar(a+eighth*.5,2.31,.09);
    for(let j=0;j<4;j++) {
      const t=j*1.57;
      b.ball([fx+.108*cos(t),.15,fz+.106*sin(t)],[.136,.054,.076],j%2?0x509852:0x61b348,[0,-t,.35]);
    }
    for(let j=0;j<5;j++) {
      const t=j*TAU/5;
      b.ball([fx+.089*cos(t),.21,fz+.087*sin(t)],[.077,.066,.077],n%2?0xffe5e9:0xfffcce);
    }
    b.ball([fx,.259,fz],[.078,.068,.078],0xffaf13);
    for(let j=0;j<3;j++) {
      const v=a+eighth*(.46+.055*j);
      b.ball(polar(v,1.5+.145*sin(j*5+n),.117),[.043,.084,.113],0x69ab45,[.6,-v,(j-1)*.6]);
    }
  }
  b.turn([0,0,0],0x266464,[[.076,0,.5],[.078,.609,.63],[.124,.666,.77],
    [.196,.644,.96],[.239,.563,1],[.24,0,1]],40);
  b.turn([0,0,0],0xf3c34f,[[.22,0,.6],[.22,.511,.8],[.291,.51,1],[.33,.422,1],[.33,0,1]],40);
  for(let n=0;n<8;n++) b.ball(polar(n*eighth,.55,.245),[.051,.05,.051],0xbfe4e7);
}

function sprinklerHead(b:ClayBatch) {
  b.turn([0,0,0],0x2998ae,[[.309,0,.5],[.31,.36,.67],[.379,.316,.88],[.591,.318,1],
    [.64,.392,.9],[.72,.372,1],[.76,0,1]],36);
  // Continuous rotary spray slit. Its two lips wrap around the inner
  // neck and meet the pressure feed and outside edge of every panel.
  b.turn([0,0,0],0xfcc056,[[.4,0,.5],[.42,.364,.68],[.452,.609,.8],
    [.481,.626,1],[.487,.39,.93],[.487,0,.65]],36);
  b.turn([0,0,0],0x286175,[[.48,0,.5],[.48,.605,.8],[.522,.605,.9],[.522,0,.7]],36);
  b.turn([0,0,0],0xff9136,[[.516,0,.8],[.521,.615,.78],[.545,.623,.83],
    [.587,.559,.96],[.617,.355,1],[.62,0,1]],36);
  b.turn([0,0,0],0xff8b26,[[.588,0,.6],[.61,.373,.74],[.696,.41,1],[.756,.395,1],
    [.799,.296,1],[.838,0,1]],40);
  b.turn([0,.836,0],0xffe291,[[0,0,.68],[0,.186,.75],[.048,.181,1],[.064,.133,1],[.068,0,1]],26);
  b.pad([0,.907,0],[.211,.026,.052],.024,0xce7a32,[0,.4,0]);
  // Threaded brass nozzle, silicone collar, and an inlaid dark outlet.
  b.turn([0,.493,0],0xf9ad29,[[.165,0,.4],[.18,.163,.7],[.376,.153,1],
    [.436,.12,.9],[.63,.138,1],[.714,.196,1],[.768,.17,.84],[.77,0,.7]],24,[-PI/2,0,0]);
  for (const d of [.34,.421,.632]) {
    b.turn([0,.493,0],d===.632?0xffdf7d:0x397b88,
      [[d-.036,0,.5],[d-.026,.172,.64],[d,.179,1],[d+.028,.171,1],[d+.03,0,.64]],24,[-PI/2,0,0]);
  }
  b.ball([0,.493,-.765],[.137,.134,.021],0x175970);
}

// All edges, droplets and the translucent sheet use the same ballistic arc.
function trajectory(t: number, a: number, point = new THREE.Vector3()) {
  const r=.61+1.43*t;
  return point.set(r*sin(a),.486+.835*t-1.116*t*t,-r*cos(a));
}

function sheet() {
  const position:number[]=[], indices:number[]=[];
  for(let i=0;i<=16;i++) for(let j=0;j<=12;j++) {
    const p=trajectory(i/16,eighth*j/12);
    position.push(p.x,p.y+.009*sin(j*4+i*.2),p.z);
    const k=i*13+j;
    if (i && j) indices.push(k-14,k-13,k,k-14,k,k-1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(position,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}


type Select = (index:number) => void;

function waterModel(plan: WaterPlan, values:number[], choose:Select):DioramaModel {
  const group = new THREE.Group(), head = new THREE.Group();
  const clay = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.61});
  const gloss = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.12});
  const surface = new ClayBatch();
  const frog=irrigationDitch(group,clay);
  dial(surface,plan);
  surface.mesh(group,clay,"bearing garden");
  const top = new ClayBatch();
  sprinklerHead(top);
  top.mesh(head,gloss,"adjustable shower head");
  group.add(head);
  const blueWater = new THREE.MeshStandardMaterial({
    color:0x1bbef4,roughness:.25,emissive:0x007fbf,emissiveIntensity:.38,
  });
  const film = new THREE.MeshStandardMaterial({
    color:0x29c6ed,roughness:.21,transparent:true,opacity:.49,side:THREE.DoubleSide,
    emissive:0x137cbf,emissiveIntensity:.27,depthWrite:false,
  });
  const arc = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(Array.from({length:11},(_,k)=>trajectory(k/10,0))),18,.054,9,false);
  const boundary = new THREE.Mesh(arc,blueWater);
  const farEdge = boundary.clone();
  head.add(boundary,farEdge);
  const sector = sheet();
  const panels = Array.from({length:4},(_,i)=>{
    const patch=new THREE.Mesh(sector,film);
    patch.rotation.y=-i*eighth;
    head.add(patch);
    return patch;
  });
  const splash = new THREE.MeshBasicMaterial({color:0xd9ffff});
  const pearl = new THREE.SphereGeometry(.046,7,5);
  const flecks = Array.from({length:21},(_,i)=>{
    const dot = new THREE.Mesh(pearl,i%3?splash:blueWater);
    head.add(dot);
    return dot;
  });
  const crops = plan.vegetables.map(n=>{
    const carrot=makeToy("carrot",4);
    const [x,,z]=polar(n*eighth,2.024,0);
    carrot.position.set(x,.21,z+.197);
    carrot.rotation.set(-.59,.08,sin(n)*.13);
    carrot.scale.setScalar(.531);
    carrot.traverse(obj=>{obj.userData.ray=n;});
    group.add(carrot);
    return carrot;
  });
  const hitRing = new THREE.TorusGeometry(.456,.047,8,32);
  const danger = new THREE.MeshBasicMaterial({color:0xef3f22});
  const indicators=[...plan.vegetables,...plan.hay].map(n=>{
    const ring=new THREE.Mesh(hitRing,plan.hay.includes(n)?danger:blueWater);
    ring.position.set(...polar(n*eighth,2.024,.21));
    ring.rotation.x=-PI/2;
    group.add(ring);
    return {n,ring};
  });
  let clock=0, moved=-Infinity, bearing=values[0]!, width=values[1]!;
  function update() {
    const a = values[0]!, w = values[1]!;
    if (a!==bearing || w!==width) moved=clock;
    bearing=a;
    width=w;
    head.rotation.y=-a*eighth;
    farEdge.rotation.y=-w*eighth;
    farEdge.visible=w>0;
    panels.forEach((panel,i)=>panel.visible=i<w);
    indicators.forEach(({n,ring})=>ring.visible=wet(n,a,w));
    flecks.forEach((drop,i)=>drop.visible=i<5+w*4);
  }
  function tick(seconds:number, still=false) {
    clock=seconds;
    if (still) moved=-Infinity;
    const t0=still ? 0 : seconds, elapsed=seconds-moved;
    frog(t0,elapsed,(bearing+.5*width)*eighth,width);
    // A pressure pulse runs along the new bearing without sweeping the
    // nozzle through any intermediate answers.
    blueWater.emissiveIntensity=.38+(elapsed<.51 ? .45*sin(PI*elapsed/.51)**2 : 0);
    flecks.forEach((drop,i)=>{
      if(!drop.visible) return;
      const t=(t0*1.08+.227*i)%1;
      const a=i<5?0:eighth*((i-4)/4);
      trajectory(t,a,drop.position);
      drop.position.y+=.054+.025*cos(i*2);
      const wave=Math.max(0,1-4*Math.abs(t-2.1*elapsed));
      drop.scale.setScalar(.74+sin(t*PI)*.51+.76*wave*wave);
    });
    crops.forEach((toy,i)=>{
      const n=plan.vegetables[i]!;
      const nod=elapsed<.53 && wet(n,bearing,width) ? sin(PI*elapsed/.53)**2 : 0;
      toy.rotation.x=-.59+.19*nod;
      toy.rotation.z=sin(n)*.13+(still ? 0 : .042*sin(seconds*2+i));
      setToyBlink(toy,!still && (seconds+i*1.7+.9)%5<.13);
    });
  }
  update();
  tick(0);
  return {
    group,width:6.69,depth:6.69,height:1.08,centerY:.03,yaw:0,elevation:66,
    update,tick,
    tap(hits,floor) {
      const ray=hits.find(hit=>hit.object.userData.ray!==undefined)?.object.userData.ray;
      const p=hits.find(hit=>hit.object.name==="bearing garden")?.point??floor;
      if (ray!==undefined) choose(ray);
      else if(p && Math.hypot(p.x,p.z)>.45 && Math.hypot(p.x,p.z)<3.34)
        choose(turn(Math.round(Math.atan2(p.x,-p.z)/eighth)));
    },
  };
}

function barnModel(plan:BarnPlan, values:number[], choose:Select):DioramaModel {
  const {cols,rows}=plan;
  const group=new THREE.Group();
  const wood=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.57});
  const base=new ClayBatch(), lenses=new ClayBatch();
  const yard=warehouseYard(group,wood,plan);
  const perch=depot(base,lenses,plan);
  base.mesh(group,wood,"loading bay");
  const glass=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.23,emissive:0xffb515});
  lenses.mesh(group,glass,"dock beacons",false);
  const chick=dockChick(group,wood,perch.x,perch.z);
  const template=shippingCrate();
  const crate=template.mesh(group,wood,"reinforced wooden crate");
  const cargo=values.map((_,i)=>{
    const x=i%cols-(cols-1)/2,z=Math.floor(i/cols)-(rows-1)/2;
    const floor=pallet(i).mesh(group,wood,"loading slot");
    floor.position.set(x,0,z);
    floor.userData.cell=i;
    return Array.from({length:3},(_,level)=>{
      const box=i===0 && level===0 ? crate : crate.clone();
      box.userData.cell=i;
      box.position.set(x,.94*level,z);
      if(box!==crate) group.add(box);
      box.visible=level<values[i]!;
      return box;
    });
  });
  let clock=0, moved=-Infinity, last=0;
  const heights=values.slice(), started=values.map(()=>-Infinity);
  function update() {
    cargo.forEach((column,i)=>{
      const h=values[i]!;
      if (h===heights[i]) return;
      last=i;
      started[i]=h>heights[i]! ? clock : -Infinity;
      moved=clock;
      heights[i]=h;
      // Rapid taps finish the previous landing before adding a new box.
      column.forEach((box,j)=>{
        box.visible=j<h;
        box.position.y=.94*j;
      });
    });
  }
  function tick(seconds:number, still=false) {
    clock=seconds;
    if(still) { moved=-Infinity; started.fill(-Infinity); }
    for(let i=0;i<cargo.length;i++){
      const j=heights[i]!-1;
      if(j<0) continue;
      const t=seconds-started[i]!;
      const drop=t<.19 ? .155*(1-(t/.19)**2) : t<.31 ? .024*sin(PI*(t-.19)/.12) : 0;
      cargo[i]![j]!.position.y=.94*j+drop;
    }
    const since=seconds-moved;
    const flash=since>.1 && since<.52 ? sin(PI*(since-.1)/.42)**2 : 0;
    glass.emissiveIntensity=.085+1.4*flash;
    chick.tick(still ? 0 : seconds,since,heights[last]!,cols-1-last%cols);
  }
  tick(0);
  return {
    group,width:cols+.56,depth:rows+.65,height:3.24,centerY:1.13,yaw:32,elevation:31,
    update,tick,
    project(project) { chick.perch.visible=yard(project); },
    tap(hits){
      const hit=hits.find(h=>h.object.visible && h.object.userData.cell!==undefined);
      if(hit) choose(hit.object.userData.cell);
    },
  };
}

export function makeSpaceModel(job:SpaceJob,values:number[],choose:Select):DioramaModel {
  return job.kind==="water" ? waterModel(job.plan,values,choose) : barnModel(job.plan,values,choose);
}

// The ditch follows a bend round the southern rim. Supplying the inner
// and outer banks explicitly keeps the water below the turf at every bend.
function irrigationDitch(group:THREE.Group, material:THREE.Material) {
  const turf = new ClayBatch(), plants = new ClayBatch();
  const stream = (x:number) => 3.74 - .104*Math.min(x*x, 35) + .158*sin(1.57*x+.1);
  const channel = (x:number) => .34+.061*sin(.87*x);
  const color=new THREE.Color(), green=new THREE.Color(0x62b065);
  const section=[-42,-18,-11,-9,-8,-7,-6,-5.5,-5,-4.5,-4,-3.5,-3,-2.5,-2,-1.5,-1.12,-.94,-.79,0,.79,.94,1.12,1.5,2,2.5,3,3.5,4,5,6,8,12,24,54];
  for(let i=-38;i<=38;i++) {
    const x=.224*i+Math.sign(i)*.69*Math.max(0,Math.abs(i)-30)**2;
    for(const v of section) {
      const d=Math.abs(v);
      const z=stream(x)+channel(x)*v*(1+Math.max(0,d-4)*.28);
      const r=Math.hypot(x,z);
      const t=THREE.MathUtils.smoothstep(d,.76,1.15);
      const wave=sin(1.33*x+.51*z)*cos(.91*z-.61*x);
      const y=-.54+.254*t+THREE.MathUtils.smoothstep(r,5.8,10)*t*(.3+.24*wave);
      color.setHex(d<1.13?0xdcbb6c:0xb9db65).lerp(green,.37+.31*wave)
        .multiplyScalar(.46+.54*THREE.MathUtils.smoothstep(r,3.1,3.66));
      const k=turf.xyz.length/3;
      turf.xyz.push(x,y,z);
      turf.uv.push(x,z);
      turf.rgb.push(color.r,color.g,color.b);
      const n=section.length;
      if(i>-38&&v!==section[0]) turf.indices.push(k,k-1,k-n,k-1,k-n-1,k-n);
    }
  }
  turf.mesh(group,material,"grassy irrigation banks",false);
  const water=new ClayBatch();
  water.pad([0,-.455,0],[48,.13,48],.3,0x4bbec6);
  for(let i=-15;i<=15;i++){
    const x=i*.415;
    const z=stream(x);
    water.ball([x,-.389,z+.149*cos(i*7.2)],[.088+.077*cos(i),.013,.025],i%2?0xbef9ee:0x84e3de,[0,Math.atan(.208*x-.25*cos(1.57*x+.1)),0],6);
    if (i%3!==0 || Math.abs(x+2.49)<.6) continue;
    const shore=z+channel(x)*1.12;
    for(let j=0;j<3;j++) {
      const u=x+.112*(j-1), h=.29+.09*sin(i+j*4.4);
      plants.ball([u,-.282+.5*h,shore],[.031,h*.57,.04],0x43894a,[0,0,.17*(j-1)],7);
      plants.ball([u-.063*(j-1),-.267+h,shore],[.049,.103,.048],0x9e5f2d,[0,0,.17*(j-1)],8);
    }
    plants.ball([x+.22,-.312,shore],[.175,.114,.129],0xb0ac87);
  }
  water.mesh(group,material,"irrigation channel",false);
  const bx=-2.49, bz=stream(bx);
  for(let j=-3;j<=3;j++) {
    plants.pad([bx,-.185-.007*j*j,bz+j*.226],[.899,.109,.211],.049,j%2?0xc48742:0xe7ad60);
    for(const s of [-1,1]) plants.ball([bx+s*.338,-.128-.007*j*j,bz+j*.226],[.026,.016,.026],0x77512e);
  }
  for(const s of [-1,1]) for(const t of [-1,1])
    plants.pad([bx+.39*s,-.293,bz+.51*t],[.13,.53,.13],.046,0x915128);
  for(let i=0;i<98;i++){
    const a=i*2.399, r=3.51+(1+sin(i*9.61))*.99;
    const [x,,z]=polar(a,r,0);
    if (Math.abs(z-stream(x))<.61) continue;
    const h=-.29;
    if(i%4===1) {
      plants.ball([x,h+.017,z],[.2,.141,.197],0x65ac47);
      plants.ball([x+.166,h,z+.066],[.151,.112,.152],0x8cc64a);
    } else if(i%3===1) {
      for(let j=0;j<5;j++) plants.ball([x+.082*cos(TAU*j/5),h+.108,z+.082*sin(TAU*j/5)],
        [.073,.055,.069],i%2?0xfffbd4:0xffb585,undefined,6);
      plants.ball([x,h+.141,z],[.065,.063,.064],0xffc63d);
    } else {
      for(const s of [-1,0,1]) plants.ball([x+s*.052,h+.05,z],[.043,.117,.035],
        s?0x68ab40:0x88bf39,[0,a,-s*.65],6);
    }
  }
  plants.mesh(group,material,"cattails and footbridge");
  const x=2.68;
  return ditchFrog(group,material,x,stream(x),Math.atan(.208*x-.248*cos(1.57*x+.1)));
}

// A loading dock seen through an open-sided timber shed. The four bents
// cut away on the viewer's side, as in a dollhouse. This also keeps the
// top-down view of the pallet available from every rotation.
function warehouseYard(group:THREE.Group, material:THREE.Material, {cols,rows}:BarnPlan) {
  const b=new ClayBatch();
  const w=cols/2, d=rows/2;
  b.pad([0,-.66,0],[68,.22,68],.49,0x86604a);
  for(let i=-18;i<=18;i++){
    const z=i*.485;
    const split=2.9*sin(2.11*i+.15);
    for(const side of [-1,1]){
      const half=(11-side*split)/2;
      b.pad([split+side*half,-.493,z],[2*half-.017,.158,.473],.042,
        [0xbe956e,0xc89f75,0xc59b72,0xb9906a][(i+20)%4]!);
      b.ball([split+side*.092,-.414,z+.124],[.03,.012,.03],0x806044,undefined,6);
      b.ball([split+side*1.57,-.414,z-.092],[.35+.18*cos(i*2),.006,.013],0xab815b,undefined,6);
    }
  }
  for (const s of [-1,1]) {
    const edge=d+.56;
    for(let k=-3;k<=3;k++) {
      b.pad([k*.34,-.411,edge*s],[.148,.019,.19],.027,0xffdd78,[0,-.48,0]);
    }
    // Recessed rails for a hand trolley stop short of the blue face.
    const track=s*(w+.746);
    b.pad([track,-.4,0],[.144,.04,12],.02,0x79563e);
    b.pad([track,-.373,0],[.077,.049,12],.023,0x617179);
    for (let j=-6;j<=6;j++) {
      b.pad([track,-.389,j*.65],[.241,.029,.077],.018,0x63757a);
      b.ball([track-.087,-.371,j*.65],[.021,.023,.021],0xbcd2cb,undefined,6);
    }
  }
  b.mesh(group,material,"timber dock and trolley rails",false);
  const bents:THREE.Mesh[]=[];
  for (const side of [-1,1]) {
    const frame=new ClayBatch();
    const z=side*(d+1.69);
    for(const s of [-1,1]) {
      const x=s*(w+1.33);
      frame.pad([x,.915,z],[.286,2.65,.292],.049,0x925127);
      frame.pad([x,-.221,z],[.405,.39,.398],.066,0x436274);
      for(const offset of [-.244,.065,1.79]) {
        frame.pad([x,offset,z],[.361,.113,.376],.048,0x54707a);
        frame.ball([x,offset,z-side*.186],[.042,.043,.028],0xffdfa1);
      }
      frame.pad([x-.388*s,1.727,z],[1.212,.163,.183],.049,0xab6433,[0,0,-s*.83]);
      frame.pad([x*.84,.44,z],[.131,1.65,.146],.032,0xaf703b);
      frame.pad([x*.84,1.227,z],[.18,.102,.19],.032,0xffecae);
    }
    frame.pad([0,2.193,z],[2*w+3.24,.265,.314],.06,0x9b572c);
    frame.pad([0,2.337,z],[2*w+3.34,.09,.394],.03,0xe6ae65);
    for(const y of [.14,.844]) frame.pad([0,y,z],[2*w+2.58,.136,.141],.042,0xc3844a);
    for(let i=-4;i<=4;i++){
      const x=(w+1.01)*i/4.5;
      frame.pad([x,.219,z+.13*side],[(w+1.01)/4.5-.015,1.26,.114],.042,
        i%2?0x994031:0xb74c38);
    }
    // The cutaway changes with the camera, outside the cached shadow pass.
    bents.push(frame.mesh(group,material,"warehouse post and crossbeam "+side,false));
  }
  return (project: (x:number,y:number,z:number)=>{y:number})=>{
    const front=project(0,0,1).y-project(0,0,0).y;
    bents[0]!.visible=front>1;
    bents[1]!.visible=front< -1;
    return bents[0]!.visible;
  };
}
