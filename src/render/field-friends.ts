import * as T from "three";
import type { Zone } from "../game/geometry";
import { ClayBatch, TAU } from "./clay-batch";
import type { Project } from "./diorama";

const { cos, sin, PI } = Math;
const { smoothstep } = T.MathUtils;
const ink = 0x392638, cream = 0xfff5d7, rose = 0xfe7281;
const sides = [-1, 1];
const reactionDuration = .704;

// An excursion with zero velocity at both ends, including across the quiet
// part of a loop. The action and idle clocks are independent of frame rate.
function beat(t:number, start:number, duration:number) {
  const p = (t-start)/duration;
  return p>0 && p<1 ? sin(PI*p)**2 : 0;
}

function eye(b:ClayBatch, x:number, y:number, z:number, radius:number) {
  b.ball([x,y,z],[radius,radius,radius],ink);
  b.ball([x-radius*.28,y+radius*.73,z+radius*.59],[radius*.35,radius*.35,radius*.32],0xffffff,undefined,6);
}

function sprig(b:ClayBatch, x:number, y:number, z:number) {
  for (const s of sides)
    b.ball([x+s*.083,y+.064,z],[.136,.043,.072],s>0?0xa5da35:0x4ead49,[0,.16,s*.62]);
}

// Sit behind the rim rather than in a square. Flattened contacts belong to
// the perch; moving parts never leave stale shadows in the cached sun map.
function burrow(stage:T.Group, mat:T.Material, rabbit:boolean) {
  const soil = new ClayBatch(), b = new ClayBatch();
  soil.ball([0,.008,0],[.505,.081,.352],rabbit?0x569443:0x824128,undefined,14);
  for (let i=0;i<9;i++) {
    const a=i*TAU/9;
    soil.ball([.39*sin(a),.044,.245*cos(a)],[.131,.096+.023*sin(3*a),.107],
      rabbit ? i%2?0x90c83d:0xaff047 : i%2?0xb76336:0xd28347,undefined,8);
  }
  sprig(soil,-.458,.061,-.029);
  soil.mesh(stage,mat,rabbit?"Clover nest":"Burrow",false);
  const coat=rabbit?0xfff8e5:0x75405a;
  b.ball([0,-.16,-.018],[.279,.224,.214],coat,undefined,14);
  b.ball([0,0,0],[.336,.269,.269],coat,undefined,16);
  for (const s of sides) {
    b.ball([s*.236,-.152,.189],[.095,.076,.107],rabbit?cream:0xffb18d,[.3,s*.22,0],10);
    b.ball([s*.209,.074,.191],[.061,.027,.04],rose,[-.6,s*.62,0]);
    eye(b,s*.129,.172,.171,.042);
    if (!rabbit) {
      b.ball([s*.252,.139,-.079],[.082,.075,.047],0x693550);
      b.ball([s*.26,.16,-.047],[.05,.044,.023],0xd57b81);
    }
  }
  b.ball([0,.082,.227],[.126,.101,.099],rabbit?0xffdfaf:0xffc2a1,undefined,12);
  b.ball([0,.136,.306],[.068,.057,.053],rabbit?0xe95874:0xff5670,undefined,10);
  if (!rabbit) sprig(b,0,.227,-.079);
  const head=b.mesh(stage,mat,rabbit?"Clover rabbit":"Sprout mole",false);
  const ears = rabbit ? sides.map(s=>{
    const ear=new ClayBatch();
    ear.ball([0,.141,0],[.095,.218,.075],coat,undefined,12);
    ear.ball([0,.156,.053],[.055,.16,.027],0xff98a1,undefined,10);
    const mesh=ear.mesh(head,mat,"Velvet ear",false);
    mesh.position.set(s*.114,.17,-.051);
    return mesh;
  }):[];
  return (t:number, age:number, act:number) => {
    const phase=t%6.4, breath=.013*sin(t*3);
    const duck=beat(phase,.68,1.53)*(1-act), peek=beat(phase,2,1.33);
    head.position.y=.294+breath+(rabbit?-.056:-.166)*duck+.057*peek+.157*act;
    head.rotation.set(.18*duck-.15*peek-.27*act,.32*sin(t*1.8)+.27*act,.088*sin(t*3.1));
    ears.forEach((ear,i)=>{
      const twitch=Math.max(beat(phase,.44+i*.35,.55),beat(age,i*.138,.422));
      ear.rotation.set(-.86+.33*twitch,.08,(i?1:-1)*(-.44-.64*twitch+.19*act));
    });
  };
}

// Carry the two wings on separate roots at the thorax. The bee can stop
// for nectar; the butterfly closes its wings slowly while on the rosette.
function pollinator(stage:T.Group, mat:T.Material, butterfly:boolean) {
  const b=new ClayBatch(), bed=new ClayBatch();
  const travel=butterfly?.21:.68;
  for (const s of sides) {
    const x=travel*s;
    for (let i=0;i<5;i++) {
      const a=i*TAU/5;
      bed.ball([x+.142*sin(a),.057,.142*cos(a)],[.092,.06,.201],i%2?0x55a846:0x96c336,
        [-.26,a,0]);
    }
    bed.ball([x,.128,0],[.144,.062,.14],0xfc994b,undefined,10);
    bed.ball([x,.161,0],[.108,.047,.103],0xffdf65);
  }
  bed.mesh(stage,mat,"Nectar leaves",false);
  const gold=0xffbc24;
  b.ball([0,0,-.063],[.153,.145,.215],butterfly?0x534175:gold,undefined,14);
  if (!butterfly) {
    b.ball([0,0,-.066],[.157,.148,.043],ink,undefined,12);
    b.ball([0,0,-.187],[.129,.122,.042],ink,undefined,12);
  }
  b.ball([0,0,.132],[.187,.174,.16],butterfly?0x7356b5:0xffc635,undefined,14);
  for(const s of sides) {
    eye(b,s*.079,.092,.241,.036);
    b.ball([s*.116,.04,.24],[.039,.022,.02],rose,[-.54,s*.52,0]);
    b.ball([s*.102,.142,.128],[.015,.085,.016],ink,[.29,0,-s*.48],6);
    b.ball([s*.141,.207,.148],[.031,.031,.032],butterfly?gold:ink);
  }
  const bug=b.mesh(stage,mat,butterfly?"Peacock butterfly":"Garden bee",false);
  const wings=sides.map(s=>{
    const w=new ClayBatch();
    if (butterfly) {
      for (const dir of sides) {
        const x=dir>0?.243:.202,z=.132*dir;
        w.ball([s*x,0,z],[x+.039,.051,.157],0x433886,[0,-s*dir*.48,0],14);
        w.ball([s*x,.024,z],[x,.041,.129],dir>0?0x2ed9f1:0xe864cc,[0,-s*dir*.48,0],12);
        w.ball([s*(x+.042),.061,z+.004],[.068,.019,.065],cream);
        w.ball([s*(x+.042),.072,z+.004],[.04,.016,.037],0x48569b);
      }
    } else {
      w.ball([s*.172,0,-.069],[.235,.048,.117],0xf5ffff,[0,s*.46,0],12);
      w.ball([s*.126,-.012,-.153],[.159,.045,.093],0x99eeff,[0,s*.63,0],10);
      w.ball([s*.227,.04,-.101],[.108,.014,.027],0xb3e8fb,[0,s*.46,0]);
    }
    const wing=w.mesh(bug,mat,"Folding wing",false);
    wing.position.set(s*.071,.069,-.026);
    return wing;
  });
  return (t:number, _age:number, act:number)=>{
    const u=t%6.8;
    const trip=smoothstep(u,.36,2.93)-smoothstep(u,3.78,6.36);
    const lift=4*trip*(1-trip), flight=1-(1-lift)*(1-act);
    const speed=butterfly?10:28;
    bug.position.set((2*trip-1)*travel,.343+.159*flight+.024*sin(t*4)*lift,.045*sin(t*4)*lift);
    bug.rotation.set(.094-.22*act,(u<3.4?1:-1)*lift*(butterfly?.28:.6)+.16*act,.123*sin(t*6)*flight);
    const folded=butterfly?.35+.64*beat(u,2.83,1.3):.22;
    const angle=folded*(1-flight)+(.43+.51*sin(t*speed))*flight;
    wings[0]!.rotation.z=-angle;
    wings[1]!.rotation.z=angle;
  };
}

// The little carpenter pecks along with the mallet. Its feet stay on the
// log; pivoting at the base of the neck carries the bill down to the bark.
function carpenter(stage:T.Group,mat:T.Material) {
  const perch=new ClayBatch(), b=new ClayBatch();
  perch.turn([0,.11,0],0xac552d,[[-.51,0,.8],[-.51,.128,1],[-.47,.161,1],[.46,.161,1],
    [.5,.14,.94],[.5,0,.9]],12,[0,0,PI*.5]);
  for (const s of sides) {
    perch.ball([s*.508,.11,0],[.019,.124,.125],0xffbf74);
    perch.ball([s*.522,.11,0],[.012,.074,.077],0xbf6e3f);
    perch.ball([s*.086,.269,-.024],[.069,.04,.083],0xfc9831);
  }
  // A short cut branch just below the bill catches each peck.
  perch.turn([0,0,.282],0xbd683c,[[-.02,0,.6],[0,.149,.7],[.214,.135,1],
    [.245,.116,1],[.245,0,1]],11);
  perch.ball([0,.244,.282],[.106,.014,.107],0xffc479);
  sprig(perch,.445,.051,.145);
  perch.ball([0,.409,-.088],[.221,.192,.238],0x2275ae,undefined,12);
  for (const s of sides) {
    perch.ball([s*.176,.437,-.178],[.122,.118,.191],0x52cff8,[.05,-s*.21,.21*s],10);
    perch.ball([s*.19,.475,-.221],[.069,.08,.103],0x2777ba,[.05,-s*.21,.21*s]);
  }
  perch.mesh(stage,mat,"Bark perch",false);
  b.ball([0,.112,.084],[.254,.214,.221],0x2ab3e9,undefined,16);
  b.ball([0,.107,.201],[.234,.165,.145],cream,undefined,14);
  b.turn([0,.071,.29],0xff9319,[[0,0,.7],[.02,.093,.85],[.11,.051,1],[.149,0,1]],9,[PI*.59,0,0]);
  for(const s of sides) {
    eye(b,s*.105,.194,.302,.04);
    b.ball([s*.041,.309,.002],[.065,.069,.144],s<0?0xff794c:0xe95341,[.46,s*.33,0]);
  }
  const head=b.mesh(stage,mat,"Carpenter jay",false);
  head.position.set(0,.437,-.054);
  return (t:number, age:number, act:number) => {
    const u=t%5.24;
    const tap=beat(u,.68,.49)+beat(u,1.2,.41)+beat(u,3.58,.54);
    const peck=beat(age,.196,.258)+beat(age,.454,.235);
    head.rotation.set(-.113+.6*Math.max((1-act)*tap,peck),.4*sin(t*2.1)*(1-peck),.126*sin(t*3.1));
  };
}

function tortoise(stage:T.Group, mat:T.Material, w:number) {
  const shell=new ClayBatch(), face=new ClayBatch(), sun=0xffcb58;
  shell.ball([0,.02,0],[.322,.023,.317],0x648a43,undefined,12);
  shell.ball([0,.133,0],[.292,.117,.309],sun,undefined,12);
  shell.ball([0,.195,-.03],[.329,.162,.355],0x1b8075,undefined,16);
  shell.ball([0,.307,-.031],[.175,.081,.174],0xb8dd47,undefined,12);
  for(let i=0;i<6;i++) {
    const a=i*TAU/6;
    shell.ball([.219*sin(a),.273,.243*cos(a)-.031],[.106,.057,.12],i%2?0x70ca3d:0x52c757,
      [.49,a,0],10);
  }
  shell.ball([0,.128,-.354],[.053,.057,.104],sun);
  face.ball([0,0,.024],[.178,.152,.164],sun,undefined,14);
  for (const s of sides) {
    eye(face,s*.095,.073,.133,.034);
    face.ball([s*.13,.033,.115],[.036,.019,.028],0xf8834b);
  }
  const body=shell.mesh(stage,mat,"Cobblestone tortoise",false);
  const head=face.mesh(body,mat,"Curious head",false);
  const feet=sides.map(s=>{
    const foot=new ClayBatch();
    for(const d of sides)
      foot.ball([s*d*.233,0,d*.229],[.086,.072,.122],sun,[0,d*s*.44,0]);
    return foot.mesh(body,mat,"Diagonal foot pair",false);
  });
  return (t:number, _age:number, act:number)=>{
    // Pause to look into the bed at each end. Footfalls follow distance
    // travelled, so the planted diagonal slides back as the body advances.
    const u=t%9.7, out=smoothstep(u,0,3.7), back=smoothstep(u,4.87,8.57);
    const turn=smoothstep(u,3.7,4.87)-smoothstep(u,8.57,9.7);
    body.position.x=Math.min(w*.4,1.19)*(2*(out-back)-1);
    body.rotation.y=1.415*(1-2*turn);
    head.position.set(0,.189+.102*act+.018*sin(t*4),.3+.064*act);
    head.rotation.set(-.168-.35*act,.21*sin(t*2),.14*sin(t*2.8));
    const phase=TAU*4*(out+back);
    feet.forEach((foot,i)=>{
      const d=i?1:-1;
      foot.position.set(0,.064+.055*Math.max(0,d*sin(phase)),-.069*d*cos(phase));
    });
  };
}

export function fieldFriend(group:T.Group, mat:T.Material, zone:Zone, w:number, h:number, ground:number) {
  const stage=new T.Group();
  stage.name="Workshop visitor";
  stage.position.set(zone==="flowers"?-.879:0,ground,-h-.605);
  group.add(stage);
  const move=zone==="nursery" || zone==="flowers" ? pollinator(stage,mat,zone==="flowers") :
    zone==="road" ? tortoise(stage,mat,w) : zone==="fence" ? carpenter(stage,mat) :
    burrow(stage,mat,zone==="share");

  // In the overhead preset only a thin strip of grass remains in view.
  // Also tuck in when looking from behind: raised heads project towards
  // the last row at low elevations. Use the same basis as the hit plane.
  function project(p:Project, scale:number) {
    const o=p(0,0,0);
    const cosPitch=(o.y-p(0,1,0).y)/scale;
    const sinYaw=(o.x-p(0,0,1).x)/scale;
    const cosYaw=(p(1,0,0).x-o.x)/scale;
    const lean=Math.max(0,-cosYaw)*cosPitch/Math.sqrt(1-cosPitch*cosPitch);
    const corner=sinYaw*cosYaw;
    // Diagonal views expose more grass. At the flower bed the offset
    // butterfly shares only one side of this extra room with the axis.
    const room=.5+.365*cosPitch*Math.max(0,cosYaw)
      + (1.47+.3*cosYaw*cosYaw)*Math.abs(corner)+Math.min(0,stage.position.x*corner);
    const size=Math.min(1,room,1-.59*smoothstep(lean,0,zone==="flowers"?.84:1.17));
    stage.scale.setScalar(size);
    // The fence has an extra quarter-unit touch target beyond the bed.
    stage.position.z=-h-(zone==="fence"?.261+.407*size:.13+.475*size);
  }
  let reacted=-Infinity;
  function react(now:number) {
    // A brush stroke can change many squares before a single frame.
    if (now-reacted>=reactionDuration) reacted=now;
  }
  function tick(now:number, still:boolean) {
    if (still) reacted=-Infinity;
    const age=now-reacted, act=beat(age,0,reactionDuration);
    move(still?0:now,age,act);
    return act;
  }
  return { project, react, tick };
}
