import * as T from "three";
import { regionOf, type SceneId } from "../game/journey";
import type { PlotState } from "../game/model";
import { ClayBatch, TAU } from "./clay-batch";

const {sin,cos,PI,abs} = Math;
const {smoothstep} = T.MathUtils;
const sides = [-1,1], ink=0x352539, vanilla=0xfff8df;
function face(batch:ClayBatch, x:number, y:number, z:number) {
  for (const s of sides) {
    batch.ball([s*x,y,z],[.03,.04,.032],ink);
    batch.ball([s*x-.009,y+.016,z+.025],[.011,.012,.01],0xffffff,undefined,6);
    batch.ball([s*(x+.029),y-.052,z-.003],[.038,.021,.02],0xff8471);
  }
}

// A robin perches on the rolled lip, with the feet fixed under its
// centre of mass. Each change of perch is a pair of short, separate hops.
function robin(stage:T.Group, clay:T.Material, blue:boolean) {
  const bird = new T.Group(), coat = blue ? 0x318ac5 : 0xd85230;
  const feather = blue ? 0x265886 : 0x983837;
  const batch = new ClayBatch(), mask = new ClayBatch();
  for (const s of sides) {
    batch.ball([s*.079,.041,.023],[.056,.032,.085],0xffaf2b);
    batch.ball([s*.051,.193,-.208],[.06,.057,.17],feather,[.46,-s*.17,0]);
  }
  batch.ball([0,.225,0],[.223,.198,.226],coat,undefined,16);
  batch.ball([0,.208,.1],[.187,.167,.153],vanilla,undefined,14);
  batch.mesh(bird,clay,"Wren in boots");
  mask.ball([0,0,0],[.215,.187,.196],coat,undefined,16);
  mask.ball([0,.154,-.054],[.043,.115,.041],coat,[-.64,0,.26]);
  mask.ball([.057,.15,-.047],[.039,.085,.043],coat,[-.82,0,-.54]);
  mask.ball([0,-.042,.186],[.06,.041,.09],0xffbb22,[.12,0,0]);
  face(mask,.09,.013,.171);
  const head = mask.mesh(bird,clay,"Curious wren");
  head.position.set(0,.409,.048);
  const wings = sides.map(s=>{
    const wing=new ClayBatch();
    wing.ball([.04*s,-.064,-.03],[.077,.119,.164],feather,[.32,0,0]);
    wing.ball([.1*s,-.082,-.018],[.021,.034,.083],coat,[.47,0,0]);
    const joint=wing.mesh(bird,clay,"Folded wing");
    joint.position.set(.165*s,.298,.002);
    return joint;
  });
  stage.add(bird);
  return (t:number,react:number) => {
    const period=blue?4.7:5.8, phase=t%period, progress=phase%.42/.42;
    const sign = Math.floor(t/period)%2 ? -1 : 1;
    const travel = phase<.84 ? (Math.floor(phase/.42)+progress)/2 : 1;
    const jump = phase<.84 ? 4*progress*(1-progress) : 0;
    const peck = phase>1.42 && phase<2.26 ? sin((phase-1.42)/.84*TAU)**2 : 0;
    bird.position.set((blue?.75:.11)+sign*(travel-.5)*1.37,-.079+.29*jump+.16*react,-2.57);
    const turn=smoothstep(phase,period-.49,period);
    bird.rotation.y=sign*T.MathUtils.lerp(.34+.83*(1-smoothstep(phase,.67,1.27))+.18*sin(2.75*t),-1.17-.18*sin(2.75*t),turn);
    head.position.y=.402-.048*peck+.008*sin(4*t);
    head.rotation.set(.7*peck-.27*react,.23*sin(2*t),.19*sin(4*t)*smoothstep(phase,1,2.4));
    wings.forEach((wing,i)=>{
      wing.rotation.z=sides[i]!*(.89*jump+react*(.95+.39*sin(t*23)));
    });
  };
}

// Change the silhouette, wing joints and flight rhythm for the lake,
// honey garden and lantern fair. No picking or game data on these groups.
function visitor(stage:T.Group, clay:T.Material, scene:SceneId) {
  const lake=regionOf(scene)==="lake", dusk=regionOf(scene)==="festival";
  const body=new ClayBatch(), insect=new T.Group();
  const tone=lake?0x16acb0:dusk?0x674d99:0xffb818;
  body.ball([0,0,0],[.148,.144,.216],tone,undefined,14);
  body.ball([0,.024,.146],[.158,.154,.141],tone,undefined,14);
  face(body,.068,.058,.265);
  if (lake) {
    for (let i=0;i<5;i++) {
      const r=.061-i*.006;
      body.ball([0,i*.014,-.185-i*.082],[r,r,.079],i%2 ? 0x124677 : 0x35bdbb);
    }
  } else if (!dusk) {
    for (const z of [-.113,.011])
      body.ball([0,0,z],[z<0?.135:.151,z<0?.131:.147,.055],0x542d2a,undefined,14);
    for (const s of sides) {
      body.ball([.074*s,.166,.142],[.014,.107,.014],ink,[.18,0,-s*.35],7);
      body.ball([.105*s,.252,.157],[.034,.031,.034],0x72402e);
      body.ball([.104*s,-.107,-.045],[.048,.052,.044],0xffca1d);
    }
  }
  body.mesh(insect,clay,lake?"Skimmer":dusk?"Lamplighter":"Pollen scout");
  const wings=sides.map(s=>{
    const b=new ClayBatch();
    for (let l=0;l<(lake||dusk?2:1);l++) {
      const span=lake?.29:dusk?.223:.184;
      b.ball([span*s,.036,-.029-l*.152],[span*1.15,.034,lake?.078:.12],
        l ? 0xffc179 : dusk ? 0xffdd81 : 0xd1fbff,[0,s*(.21+l*.24),s*.16],12);
      b.ball([1.64*span*s,.099,-.064-l*.194],[.044,.016,.031],l?0xff7d57:0xffffff,[0,0,s*.18],8);
    }
    const wing=b.mesh(insect,clay,"Silk wing",false);
    wing.position.set(.066*s,.077,.038);
    return wing;
  });
  const glow=dusk ? new T.MeshStandardMaterial({color:0xffca44,emissive:0xff922b}) : null;
  if (glow) {
    const light=new ClayBatch();
    light.ball([0,-.024,-.198],[.116,.127,.156],0xffdb65,undefined,14);
    light.mesh(insect,glow,"Lantern tail",false);
  }
  stage.add(insect);
  const shift=scene==="harbor"||scene==="market" ? 2 : scene==="lighthouse"||scene==="fireworks" ? 4 : 0;
  return (t:number,react:number)=>{
    const u=t*(lake?.69:dusk?.51:.63)+shift;
    const s=u+.27*sin(2*u), wave=sin(s), lean=cos(s);
    const x=lake ? 2.06*wave : (dusk ? 1.65 : 2.06)*wave+.43;
    const z=lake ? -3.52-.27*sin(2*s) : dusk ? -3.08+.17*sin(2*s) : -3.42+.29*sin(2*s);
    insect.position.set(x,(lake?.34:dusk?.43:.58)+.15*sin(3*s)+.063*sin(t*5)+react*.38,z);
    insect.rotation.set(-.12+.14*sin(5*s),1.32*Math.tanh(2.4*lean),-.34*wave+.22*react*sin(13*t),"YXZ");
    const flap=sin(t*(lake?24:dusk?13:26)+.5*sin(t*5));
    wings.forEach((wing,i)=>{ wing.rotation.z=sides[i]!*(.44+flap*(lake?.39:.69)); });
    if (glow) glow.emissiveIntensity=1+.74*sin(4*t)+react;
  };
}

export function makeGardenLife(parent:T.Group,scene:SceneId) {
  const stage=new T.Group(), clay=new T.MeshStandardMaterial({vertexColors:true,roughness:.74});
  stage.name="Along the far rim";
  parent.add(stage);
  const region=regionOf(scene);
  const move=region==="valley" || scene==="orchard" || scene==="meadow"
    ? robin(stage,clay,region==="valley") : visitor(stage,clay,scene);
  let previous=-1, response=-10;
  return (time:number, angle:number, still:boolean, plots:readonly PlotState[])=>{
    // A single response even when several plots change on the same tick.
    let tag=0;
    for (const p of plots) tag+=p.stage*8+Number(p.watered)*2+Number(p.harvested)*64+Number(p.pest);
    if (!still && previous>=0 && previous!==tag) response=time;
    if (still) response=-10;
    previous=tag;
    // Tuck out of sight as the back rim rotates in front of the labels.
    stage.visible=cos(angle)>.06;
    if (!stage.visible) return;
    stage.children[0]!.scale.setScalar(smoothstep(cos(angle),.06,.32));
    const p=(time-response)/.83;
    move(still?0:time,p>=0&&p<1 ? sin(PI*p)**2 : 0);
  };
}
