import * as THREE from "three";
import { thumbprints } from "./clay";
import { fieldFriend } from "./field-friends";
import type { Draft, Grid, Zone } from "../game/geometry";
import { ClayBatch, TAU, type Point } from "./clay-batch";

const { sin, cos, PI, hypot } = Math;
const grassY = -.37;
const cream = 0xfff5c9, honey = 0xffc35c, plum = 0xa72d79;
const greens = [0x60ac39, 0xb4dd3e, 0x85c632, 0x359953];

// A folded blade with a curved midrib. Petals have broad rounded ends,
// while foliage rolls down to a narrow tip. Keep the root inside the stem.
function blade(b: ClayBatch, [x,y,z]: Point, yaw: number, length: number,
  width: number, lift: number, color: number, petal = false) {
  const start = b.xyz.length;
  b.ball([0,0,0], [width, width * (petal ? .43 : .29), .5], color, [.0,0,0], 8);
  for (let j=start; j<b.xyz.length; j+=3) {
    const t = b.xyz[j+2]! + .5, s = b.xyz[j]! * (petal ? .64 + .7*t : 1.25 - .72*t);
    const h = b.xyz[j+1]! + lift*t + length * t * (1-t) * (petal ? -.22 : .82) + Math.abs(s) * .29;
    b.xyz[j] = x + cos(yaw)*s + sin(yaw)*length*t;
    b.xyz[j+1] = y + h;
    b.xyz[j+2] = z - sin(yaw)*s + cos(yaw)*length*t;
  }
}

function daisy(b:ClayBatch,x:number,y:number,z:number,r:number,color:number) {
  for(let j=0;j<7;j++) blade(b,[x,y,z],.24 + TAU*j/7,r,.36*r,.2*r,color,true);
  b.ball([x,y+.145*r,z],[r*.41,r*.25,r*.41],0xffac1e);
  for (let i=0;i<5;i++) {
    const a = TAU*i/5;
    b.ball([x+.21*r*cos(a),y+.35*r,z+.21*r*sin(a)],[.06*r,.037*r,.06*r],0xffec75,undefined,5);
  }
}

function leaves(b:ClayBatch,x:number,y:number,z:number,r:number,n:number,rise:number) {
  for(let i=0;i<n;i++) {
    blade(b,[x,y,z],TAU*i/n+.48, r*(1-.14*(i%2)),r*.36,rise*(1+.35*(i%2)),greens[(i+2)%4]!);
  }
}

function sprout(b:ClayBatch,y:number,small=false) {
  const h = small ? .11 : .16;
  b.turn([0,y,0],0x6ca531,[[0,0,.6],[0,.04,.7],[h,.029,1],[h+.03,0,1]],7);
  for(const [angle,len,rise,width,col] of [
    [1.53,.31,.104,.139,0x81c633], [-1.05,.299,.067,.134,0x51af48], [-2.5,.216,.159,.104,0xbbe33c],
  ] as const) blade(b,[0,y+h,0],angle,len,width,rise,col);
}

// One planting unit. Old plants keep cool green collars, freshly placed
// ones have warm edging so children can count only what they added.
function planted(zone: Zone, fixed: boolean, piece:boolean) {
  const b = new ClayBatch();
  if (zone === "road") {
    b.pad([0,.031,0],[.946,.15,.946],.146,fixed ? 0x36748e : 0xc3753e);
    b.pad([0,.099,0],[.905,.094,.905],.16,fixed ? 0x7ad5de : 0xffd06b);
    for (const [x,z,len] of [[-.29,-.32,.086],[-.115,-.32,.031],[.23,.31,.065]] as const)
      b.ball([x,.146,z],[len,.008,.021],fixed?0xb0f4ee:0xffecad,undefined,6);
    return b;
  }

  if(zone==="nursery") {
    b.pad([0,.033,0],[.93,.121,.93],.131,fixed ? 0x16735c : 0xce6f36);
    b.pad([0,.10,0],[.943,.096,.943],.127,fixed ? 0x69d3ad : piece ? 0xffac38 : honey);
    b.turn([0,.133,0],fixed ? 0x1e916a : 0xe07932,[
      [-.04,0,.6],[-.005,.375,.86],[.012,.386,.95],[.048,.35,1],[.032,.31,.9],[.008,.28,.68],[.005,0,.6],
    ],16);
    b.ball([0,.133,0],[.33,.053,.33],0x82452b,undefined,12);
    for (let i=0;i<6;i++) b.ball([.24*sin(i),.17,.24*cos(i)],[.032,.018,.028],0xb7793f,undefined,5);
    sprout(b,.169,true);
    return b;
  }

  b.pad([0,.011,0],[.914,.095,.914],.136,fixed ? 0x4d9e66 : honey);
  b.pad([0,.054,0],[.836,.055,.836],.144,fixed ? 0x92d35d : zone==="flowers" ? 0xbfe867 : 0xe9ae58);
  b.ball([0,.071,0],[.302,.021,.283],fixed || zone==="flowers" ? 0x74ac36 : 0xc48140);
  if (zone==="flowers") {
    leaves(b,0,.115,0,.412,5,.048);
    b.ball([0,.175,0],[.058,.104,.059],0x489733);
    daisy(b,0,.252,0,.327, fixed ? 0xfffde1 : 0xff5183);
  } else if (fixed || zone==="fence") {
    sprout(b,.093,true);
  } else {
    // Leave the root embedded. Two short grooves catch the light on its shoulder.
    b.turn([0,.07,.039],0xff7126,[[0,0,.6],[.006,.187,.68],[.095,.251,.86],
      [.185,.254,.98],[.24,.214,1],[.276,.117,1],[.269,0,.88]],14);
    b.ball([-.112,.163,.258],[.062,.012,.013],0xe65621,[0,-.466,-.115]);
    b.ball([.15,.14,.218],[.048,.012,.017],0xe65621,[0,.69,.056]);
    b.ball([-.148,.306,.134],[.057,.016,.03],0xffbf57,[-.396,-.49,.41]);
    // Print the same dark eyes and tiny highlights as the arithmetic
    // garden's toys, high on the shoulder so they read from the overhead view.
    for(const side of [-1,1]){
      const x=side*.084;
      b.ball([x,.287,.247],[.034,.04,.021],0x4a2c31,[-.53,side*.383,0]);
      b.ball([x-.009,.306,.258],[.012,.013,.009],cream,undefined,5);
      b.ball([side*.14,.254,.247],[.035,.018,.012],0xff5c49,[-.36,side*.568,0],6);
    }
    b.ball([0,.26,.291],[.029,.018,.008],0x592c32,[-.36,0,0],6);
    leaves(b,0,.328,-.043,.248,5,.129);
  }
  return b;
}

function rock(b:ClayBatch,x:number,z:number) {
  b.pad([x,.005,z],[.932,.094,.932],.174,0x7d807a);
  const k = b.xyz.length;
  b.turn([x-.036,0,z-.041],0x9095a3,[[0,0,.53],[.045,.367,.62],
    [.16,.405,.82],[.339,.281,1],[.399,.174,1],[.423,0,1]],9);
  // Break the silhouette with a sheared, chipped crown and three scree stones.
  for(let j=k;j<b.xyz.length;j+=3) {
    const u = b.xyz[j]! - x, v = b.xyz[j+2]! - z, t = b.xyz[j+1]!;
    b.xyz[j] = x + u * (1 + .09*cos(15*v)) + t*.155;
    b.xyz[j+1] = t * (1+.29*u+.086*sin(14*v));
    b.xyz[j+2] = z + .86*v - t*.1;
  }
  b.ball([x-.226,.11,z+.205],[.146,.114,.137],0xaeb4ba,[.1,.5,.1],6);
  b.ball([x+.28,.09,z+.235],[.092,.093,.086],0x717482,undefined,6);
  b.ball([x+.128,.07,z+.331],[.069,.048,.043],0xb9b6ab,undefined,6);
  blade(b,[x-.34,.052,z-.16],-.4,.2,.07,.14,0x90b443);
}

function tank(b:ClayBatch,x:number,z:number) {
  b.turn([x,0,z],0x67b4b8,[[0,0,.55],[0,.315,.6],[.07,.337,.77],[.29,.355,.92],
    [.307,.38,.89],[.354,.377,1],[.364,.32,1],[.205,.301,.61],[.175,0,.44]],16);
  b.ball([x,.275,z],[.335,.035,.335],0x29b8e3,undefined,16);
  b.ball([x-.095,.305,z+.149],[.123,.015,.028],0xa4fafa,[0,-.54,0]);
  b.ball([x+.049,.305,z+.22],[.033,.015,.023],0xc7fffc);
}

function gate(b:ClayBatch,x:number,z:number,side:number) {
  const u=x+.412*side;
  for(const s of [-1,1]) {
    b.pad([u,.323,z+.305*s],[.113,.53,.1],.042,0xa4662b);
    b.ball([u,.619,z+.305*s],[.082,.09,.083],honey);
  }
  b.pad([u,.544,z],[.128,.101,.833],.045,0xc5793b);
  for (const j of [-1,0,1])
    b.turn([u,.436,z+j*.17], j ? cream : 0xff554b,[[0,0,.7],[.114,.089,1],[.12,0,1]],4);
}

// The two string endpoints are aligned to the outer rim, independent of
// the number of rows or columns. Pink stitches remain visible in the gaps.
function guides(b:ClayBatch,g:Grid) {
  const {cols,rows,axis}=g;
  function string(dx:number,dz:number) {
    const a = -Math.atan2(dz,dx), len = hypot(dx,dz) + .26, n = Math.round(len*3.45);
    b.pad([0,.106,0],[len,.034,.091],.032,0xfffcdf,[0,a,0]);
    for(let i=0;i<n;i++) {
      const t=((i+.5)/n-.5)*len;
      b.pad([t*cos(a),.124,-t*sin(a)],[len*.62/n,.029,.054],.021,plum,[0,a,0]);
    }
    for(const sign of [-.5,.5]) {
      const x=sign*cos(a)*len,z=-sign*sin(a)*len;
      b.turn([x,0,z],cream,[[-.13,0,.42],[-.09,.086,.6],[.141,.075,1],[.145,0,1]],10);
      b.ball([x,.151,z],[.094,.064,.094],plum);
    }
  }
  if(axis==="vertical"||axis==="both") string(0,rows);
  if(axis==="horizontal"||axis==="both") string(cols,0);
  if(axis==="diagonal"||axis==="anti") string(axis==="anti"?-cols:cols,rows);
  if(axis==="center") {
    // On odd grids the pivot itself can be a flower, so circle its collar.
    const r=cols%2 ? .439 : .135, y=cols%2 ? .153 : .053;
    for (let i=0;i<24;i++) {
      const a=i*TAU/24;
      b.pad([r*sin(a),y,r*cos(a)],[r*.31,.047,.066],.017,i%3===0?cream:plum,[0,a,0]);
    }
    if(!(cols%2)) b.ball([0,.05,0],[.104,.075,.104],plum);
  }
  for(const i of g.target??[]) {
    const x=i%cols-(cols-1)/2,z=Math.floor(i/cols)-(rows-1)/2;
    for(let j=0;j<4;j++) for(const t of [-.285,0,.285]) {
      const a=j*PI/2;
      b.pad([x+.417*sin(a)+t*cos(a),.02,z+.417*cos(a)-t*sin(a)],
        [.202,.05,.087],.031,0x97f7ff,[0,a,0]);
    }
  }
}

function rail() {
  const b = new ClayBatch();
  for (const y of [.102,.229]) {
    b.pad([0,y,0],[.923,.09,.128],.032,0xffeb97);
    b.ball([-.057,y+.045,.011],[.226,.009,.016],0xeea853,undefined,6);
  }
  for(const side of [-1,1]) {
    b.pad([side*.355,.162,0],[.075,.213,.062],.025,0xe78839);
    b.ball([side*.355,.269,.004],[.027,.016,.028],0xffedab,undefined,6);
  }
  return b;
}

function post(){
  const b = new ClayBatch();
  b.pad([0,.123,0],[.17,.38,.17],.04,0xb36632);
  b.pad([0,.302,0],[.188,.059,.188],.041,0xfff3bf);
  b.turn([0,.326,0],0x25a59d,[[0,0,.55],[0,.115,.82],[.035,.09,1],[.077,0,1]],4,[0,PI/4,0]);
  return b;
}

function perimeter(cells:number[],cols:number) {
  const edges = new Set<string>();
  for(const i of cells) {
    const x=i%cols,z=Math.floor(i/cols);
    for(const e of [`h:${x}:${z}`,`h:${x}:${z+1}`,`v:${x}:${z}`,`v:${x+1}:${z}`])
      if(!edges.delete(e)) edges.add(e);
  }
  return [...edges];
}

// Loose garden around the bed. Colours change with the workshop, while
// the continuous rolling turf keeps the view grounded from any angle.
function garden(b:ClayBatch, zone: Zone, w:number,h:number,rand:()=>number) {
  const [light,dark,flower] = ({
    nursery:[0xbada80,0x76b672,0xfffdbe], flowers:[0xc5d75d,0x61af65,0xff6296],
    road:[0xb6ce75,0x75ac64,0xfff1a9], fence:[0xd8d874,0x78b356,0xffa332],
    field:[0xbad858,0x70b459,0xfffdde], share:[0xf1d26e,0x86b25e,0xf67537],
    barn:[0xd2de58,0x70ac56,cream], water:[0xd2de58,0x70ac56,cream],
  } as const)[zone];
  const n = 44, a = new THREE.Color(), c = new THREE.Color(dark);
  const coordinate=(k:number)=>(k-n/2)*.67+Math.sign(k-n/2)*.7*Math.max(0,Math.abs(k-n/2)-14)**2;
  for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) {
    const x=coordinate(i),z=coordinate(j);
    const distance=hypot(Math.max(0,Math.abs(x)-w),Math.max(0,Math.abs(z)-h));
    const wave=sin(1.47*x+.78*z)*cos(.93*z-.59*x);
    const y=grassY + THREE.MathUtils.smoothstep(distance,2.3,6)*(.38+.39*wave);
    a.setHex(light).lerp(c,.45+.32*wave).multiplyScalar(.53+.47*THREE.MathUtils.smoothstep(distance,.08,.7));
    const t=b.xyz.length/3;
    b.xyz.push(x,y,z);b.uv.push(x/3,z/3);b.rgb.push(a.r,a.g,a.b);
    if(i&&j) b.indices.push(t,t-n-1,t-1,t-1,t-n-1,t-n-2);
  }
  for(let k=0;k<110;k++){
    const s=k%2===0 ? -1:1;
    const t=.55+rand()*2.76;
    const x=k%4<2 ? s*(w+t) : (rand()*2-1)*(w+1.71);
    let z=k%4<2 ? (rand()*2-1)*(h+1.21):s*(h+t);
    // A clear verge for the visitor, without a tuft growing through its face.
    if(z< -h && z> -h-1.27 && Math.abs(x)<1.92) z-=.84;
    const y=grassY;
    if(k%6===0 && t<2.34) {
      leaves(b,x,y+.036,z,.243,5,.106);
      b.ball([x,y+.109,z],[.026,.125,.026],0x6a9d29);
      daisy(b,x,y+.223,z,.153,k%4===0?flower:cream);
    } else if(k%5===0) {
      b.ball([x,y,z],[.221,.095,.203],0x84b047,undefined,7);
      b.ball([x+.139,y,z+.093],[.122,.083,.127],0x9fc348,undefined,6);
    } else if(k%3===0){
      for(let l=0;l<3;l++) blade(b,[x,y-.018,z],l*1.8+.29,.13,.058,.11+rand()*.12,0x73ac41);
    } else {
      b.ball([x,y+.001,z],[.051+rand()*.053,.023,.049],k%2?0xe6da81:0xc2d663,undefined,5);
    }
  }

  // Large corner rosettes and low hedges, outside the footprint of every task.
  for(const sx of [-1,1]) for(const sz of [-1,1]){
    const x=sx*(w+.67),z=sz*(h+.74);
    for(let j=0;j<4;j++) {
      const r=.23+rand()*.21;
      b.ball([x+sx*(j*.197-.19),grassY+.06,z+(rand()-.5)*.51],[r,r*1.1,r],
        j%2 ? 0x68b34c : 0x99ca49,undefined,9);
    }
    leaves(b,x,grassY+.17,z-sz*.328,.394,7,.22);
    daisy(b,x,grassY+.47,z-sz*.328,.181,flower);
    daisy(b,x-.25*sx,grassY+.32,z-sz*.236,.142,cream);
  }
}

// Curve a thin tube around a half-circle. Its ends sink inside the rolled
// rim, so there is no seam between the handle and the basket or watering can.
function handle(b:ClayBatch,x:number,y:number,z:number,r:number,color:number) {
  const start=b.xyz.length;
  const rings:[number,number,number][]=[[0,0,.6]];
  for(let j=0;j<=12;j++) rings.push([PI*j/12,.037,.84+.16*sin(PI*j/12)]);
  rings.push([PI,0,.6]);
  b.turn([0,0,0],color,rings,6);
  for(let j=start;j<b.xyz.length;j+=3){
    const a=b.xyz[j+1]!,t=r-b.xyz[j+2]!;
    b.xyz[j]=x+b.xyz[j]!;
    b.xyz[j+1]=y+t*sin(a);
    b.xyz[j+2]=z-t*cos(a);
  }
}

function workshop(b:ClayBatch,zone:Zone,w:number,h:number,rand:()=>number,group:THREE.Group,mat:THREE.Material) {
  const y=grassY, tool=new ClayBatch();
  const sprayer=zone==="nursery"||zone==="flowers";
  // Rounded stepping stones lead away from the field. Keep them lower and
  // much less regular than the square pavers used for path problems.
  for(let k=0;k<5;k++) {
    b.ball([.54*sin(k*.86+.2),y-.027,h+.542+.507*k],[.438,.079,.206],
      k%2?0xffdca1:0xf7c177,[0,sin(k)*.33,0],12);
  }
  for(const s of [-1,1]){
    const x=s*(w+1.51);
    for(let i=0;i<5;i++){
      const z=-1.034+.44*i;
      const height=.61+.118*cos(i*2.65);
      b.pad([x,y+height*.49,z],[.134,height,.303],.056,i%2?0xf8b86c:0xffd291,[.08*sin(i),0,0]);
      b.ball([x-s*.067,y+.329,z],[.028,.039,.039],0x9d5c35,undefined,6);
    }
    b.pad([x+s*.078,y+.329,-.14],[.116,.161,2.08],.038,0xb66940);
    const u=s*(w+.787),z=.33*-s;
    if(s===1) {
      if(zone==="road") {
        for(let i=0;i<3;i++) (i===2?tool:b).pad([u+i*.039,y+.049+.13*i,z-.155],[.651,.143,.635],
          .083,i%2===0?0xf3c984:0xcd985a,[0,-.12*i,0]);
        leaves(b,u,y+.004,z+.393,.254,6,.17);
      } else if(zone==="fence"){
        for(let i=0;i<3;i++) b.pad([u+(i-1)*.157,y+.073,z],[.144,.16,1.15],
          .037,i%2===0?0xcc863a:0xf8bc65,[0,.045*i,0]);
        const a=PI*.336;
        tool.turn([u,y+.207,z],0xa86432,[[-.401,0,.61],[-.354,.063,.86],
          [.221,.043,.94],[.339,.056,1],[.352,0,1]],8,[a,0,0]);
        tool.pad([u,y+.33,z+.226],[.51,.174,.192],.056,0x598593,[a,0,0]);
      } else {
        const color=sprayer?0x37a8b2:0xc88140;
        const vessel=sprayer?tool:b;
        vessel.turn([u,y,z],color,[[0,0,.58],[.013,.27,.74],[.077,.297,.78],
          [.292,.338,.91],[.315,.358,1],[.38,.355,1],[.39,.292,1],[.275,.263,.55],[.246,0,.43]],18);
        handle(vessel,u,y+.338,z,.316,sprayer?0x2b95a2:0xb96937);
        if(sprayer) {
          const a=1.04;
          tool.turn([u,y+.129,z+.173],color,[[0,0,.53],[.049,.088,.74],
            [.45,.052,.91],[.49,.102,1],[.536,.118,1],[.55,0,.82]],12,[a,0,0]);
          for(const j of [-1,0,1]) tool.ball([u+j*.047,y+.407,z+.641],[.013,.019,.018],0x214b5b,undefined,5);
          tool.ball([u,y+.285,z],[.285,.022,.285],0x308294);
        } else {
          for(let j=0;j<4;j++){
            const x=u+cos(j*PI/2+.72)*.187,t=z+sin(j*PI/2+.72)*.187;
            tool.ball([x,y+.372,t],[.141,.172,.134],zone==="share"?0xff842d:0xee5337,undefined,9);
            leaves(tool,x,y+.49,t,.126,4,.05);
          }
        }
      }
    } else {
      // Turned terracotta pots with recessed soil and a spill of herbs.
      for(let i=0;i<2;i++){
        const x=u+i*.113,t=z-.29+.506*i,top=y+.324;
        b.turn([x,y,t],i?0xe67a48:0xb95537,[[0,0,.58],[0,.142,.63],
          [.262,.223,.94],[.264,.253,.86],[.327,.258,1],[.337,.211,1],[.29,.19,.61],[.269,0,.42]],12);
        b.ball([x,top-.031,t],[.208,.042,.208],0x935130);
        leaves(b,x,top,t,.222,6,.157+.026*rand());
        if(zone==="flowers"||zone==="nursery"){
          b.ball([x,top+.173,t],[.025,.184,.025],0x579b36,undefined,6);
          daisy(b,x,top+.357,t,.208,i?0xff785f:0xfff9cc);
        }
      }
    }
  }

  // Lift only the loose paver or produce. The can turns on its front foot
  // and the mallet swings from the grip, so neither slides on the turf.
  const pivot=new THREE.Group();
  pivot.position.set(w+.787,y+(zone==="fence"?.13:0),-.33+(sprayer?.24:zone==="fence"?-.24:0));
  group.add(pivot);
  const prop=tool.mesh(pivot,mat,"Workshop tool",false);
  prop.position.copy(pivot.position).negate();
  return (act:number) => {
    if (sprayer) pivot.rotation.x=act*.642;
    else if (zone==="fence") pivot.rotation.x=-act*.69;
    else {
      pivot.position.y=y+act*(zone==="road"?.17:.114);
      pivot.rotation.y=act*.14;
    }
  };
}

type Placement = {x:number;z:number;a:number;key:string};
const place = (x:number,z:number,a=0,key=x+":"+z):Placement=>({x,z,a,key});

// One draw per mould. Reuse the transform buffers across every drag, only
// rewriting them while a new seedling unfolds or a tray settles into place.
function layer(parent:THREE.Group,mat:THREE.Material,model:ClayBatch,name:string,max:number) {
  const proto = model.mesh(parent,mat,name);
  parent.remove(proto);
  const instances=new THREE.InstancedMesh(proto.geometry,mat,max);
  instances.name=name;
  instances.frustumCulled=false;
  instances.count=0;instances.castShadow=true;instances.receiveShadow=true;
  instances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  parent.add(instances);
  const transform=new THREE.Object3D();
  let current:Placement[]=[],born=new Map<string,number>(),moving=false;
  function tick(now:number) {
    if(!moving) return;
    moving=false;
    for(let i=0;i<current.length;i++) {
      const {x,z,a,key}=current[i]!;
      const p = THREE.MathUtils.clamp((now-born.get(key)!)/.27,0,1);
      if (p<1) moving=true;
      const t = 1-(1-p)**3;
      transform.position.set(x,0,z);
      transform.rotation.y=a;
      transform.scale.set(1,.36+.64*t+.19*sin(PI*p),1);
      transform.updateMatrix();instances.setMatrixAt(i,transform.matrix);
    }
    instances.instanceMatrix.needsUpdate=true;
  }
  function set(next:Placement[],time:number) {
    if(next.length===current.length && next.every(({key},j)=>key===current[j]?.key && next[j]!.a===current[j]?.a)) return;
    current=next;
    born=new Map(next.map(({key})=>[key,born.get(key)??time]));
    instances.count=next.length;
    moving=true;tick(time);
  }
  return {set,tick};
}

// All pots and the runners between adjacent pots share one pivot. The
// footprint always comes from the draft, including a rotated empty corner.
// Turning around its centre and moving that centre together gives a rigid
// quarter-turn, without collapsing four pots through the same square.
function nurseryTray(parent:THREE.Group,mat:THREE.Material,g:Grid,d:Draft,cell:(i:number)=>Placement) {
  const pivot=new THREE.Group();
  pivot.name="Carrying tray";
  parent.add(pivot);
  const pots=layer(pivot,mat,planted("nursery",false,true),"New planting",g.piece!.length);
  const runner=new ClayBatch();
  runner.pad([0,.062,0],[.228,.117,.756],.046,0xd77b37);
  runner.pad([0,.116,0],[.153,.045,.721],.021,0xffb349);
  const joins=layer(pivot,mat,runner,"Tray runners",g.piece!.length*2);
  let start=-1, duration=0, previous="", rot=0, flip=false;
  let x=0,z=0,oldX=0,oldZ=0,turn=0,mirror=false,span=0,first=true;
  function tick(now:number) {
    if (!duration) return;
    const t=THREE.MathUtils.smootherstep(now,start,start+duration),arc=sin(PI*t);
    const face=mirror?-cos(PI*t):1;
    // The two sides of the tray meet edge-on at mid-flip. A small minimum
    // thickness keeps its normal matrix non-singular on that frame.
    const scale=first?.61+.39*t:1;
    pivot.matrixAutoUpdate=false;
    const c=cos(turn*(1-t)),s=sin(turn*(1-t));
    pivot.matrix.set(
      scale*c*(Math.abs(face)<.015?.015:face), 0, scale*s, oldX+(x-oldX)*t,
      mirror?arc:0, scale, 0, arc*(.17+span),
      -scale*s, 0, scale*c, oldZ+(z-oldZ)*t,
      0,0,0,1
    );
    pivot.matrixWorldNeedsUpdate=true;
    if (t===1) duration=0;
  }
  function update(now:number) {
    const id=d.cells.join(",");
    if (id===previous)return;
    first=!previous;
    previous=id;
    pivot.visible=!!d.cells.length;
    if(!pivot.visible) {duration=0;return;}
    const pts=d.cells.map(cell);
    oldX=x;oldZ=z;
    x=pts.reduce((s,p)=>s+p.x,0)/pts.length;
    z=pts.reduce((s,p)=>s+p.z,0)/pts.length;
    if(first){oldX=x;oldZ=z;}
    mirror=!first && !!d.flipped!==flip;
    const next=d.rotation??0;
    turn=first||mirror?0:((next-rot+5)%4-1)*PI/2;
    rot=next;flip=!!d.flipped;
    const local=pts.map(p=>place(p.x-x,p.z-z,-rot*PI/2));
    const links:Placement[]=[];
    for(let i=0;i<local.length;i++) for(let j=0;j<i;j++){
      const a=local[i]!,b=local[j]!;
      if(Math.abs(hypot(a.x-b.x,a.z-b.z)-1)<.001)
        links.push(place((a.x+b.x)/2,(a.z+b.z)/2,a.x===b.x?PI/2:0));
    }
    pots.set(local,-1);joins.set(links,-1);pots.tick(0);joins.tick(0);
    span=mirror ? Math.max(...local.map(p=>Math.abs(p.x)))+.52 : 0;
    start=now;
    duration=mirror?.46:turn?.34:first?.24:.135;
    tick(now);
  }
  return {update,tick};
}

export function makeFieldModel(zone:Zone,g:Grid,d:Draft) {
  const group = new THREE.Group();
  group.name="garden-"+zone;
  const {cols,rows,mode,fixed=[],blocked=[]}=g,w=cols/2,h=rows/2;
  let seed=11219+cols*61+rows*29+zone.charCodeAt(1);
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const mat = thumbprints(rand);
  const meadow=new ClayBatch(), b=new ClayBatch();
  garden(meadow,zone,w,h,rand);
  meadow.mesh(group,mat,"Rolling meadow",false);
  const tool=workshop(b,zone,w,h,rand,group,mat);

  const rim=zone==="nursery"?0x319b90:zone==="road"?0xbba183:zone==="flowers"?0xdf8251:0xd4843d;
  const trim=zone==="nursery"?0x6ed1ab:zone==="road"?0xe7cd95:0xffbd62;
  b.pad([0,-.277,0],[cols+.47,.293,rows+.47],.31,rim,undefined,true);
  b.pad([0,-.159,0],[cols+.51,.182,rows+.51],.339,trim,undefined,true);
  b.pad([0,-.119,0],[cols+.165,.124,rows+.165],.212,0x703a26,undefined,true);
  for(const sx of [-1,1]) for(const sz of [-1,1]) {
    const x=sx*(w+.115),z=sz*(h+.115);
    b.turn([x,-.102,z],rim,[[0,0,.45],[0,.104,.69],[.092,.095,1],[.115,.081,1],[.121,0,1]],9);
    b.ball([x,.011,z],[.041,.018,.041],cream);
  }
  const cell=(i:number)=>place(i%cols-w+.5,Math.floor(i/cols)-h+.5);
  const palette=zone==="road"?[0xd89c65,0xe0ae76,0xd5a269]:zone==="nursery"?[0xab6440,0xb7714a,0xb16a41]:[0xbc6d47,0xc87d50,0xca8052,0xbf7348];
  for(let i=0;i<cols*rows;i++){
    const {x,z}=cell(i);
    const size=mode==="edges"?.905:.964;
    b.pad([x,-.097,z],[size,.194,size],.145,palette[Math.floor(rand()*palette.length)]!,undefined,true);
    for(let k=0;k<6;k++){
      const a=k*TAU/6+rand()*.38, r=.265+rand()*.115;
      b.ball([x+r*sin(a),.001,z+r*cos(a)],[.021+rand()*.04,.01+rand()*.016,.024+rand()*.018],
        k%2?0xe49663:0x9f5b39,[0,a,.06],5);
    }
    if(blocked.includes(i)) rock(b,x,z);
    if(zone==="road"&&fixed.length===2&&fixed.includes(i)) gate(b,x,z,x<0?-1:1);
    if(mode==="edges" && cols===6&&rows===5&&fixed.length===11&&[7,8].includes(i)&&!fixed.includes(i)) tank(b,x,z);
  }

  if(mode==="edges"){
    // Small sockets and bevelled guide slots are interactive at y = 0.
    for(let i=0;i<=cols;i++) for(let j=0;j<=rows;j++){
      const x=i-w,z=j-h;
      b.turn([x,-.057,z],0xffd079,[[0,0,.6],[0,.085,.6],[.068,.092,1],[.076,.064,1],[.043,.047,.6],[.03,0,.4]],8);
      if(i<cols) b.ball([x+.5,-.01,z],[.342,.033,.05],0xc88554,undefined,7);
      if(j<rows) b.ball([x,-.01,z+.5],[.05,.033,.342],0xc88554,undefined,7);
    }
  }
  guides(b,g);
  b.mesh(group,mat,"Raised bed and guide pins");
  if (fixed.length) {
    const existing=layer(group,mat,planted(zone,true,false),"Original planting",fixed.length);
    existing.set(fixed.map(cell),-1);
    existing.tick(0);
  }
  const plants = mode==="paint" ? layer(group,mat,planted(zone,false,false),"New planting",cols*rows) : null;
  const tray = mode==="piece" ? nurseryTray(group,mat,g,d,cell) : null;
  const rails = zone==="fence" ? layer(group,mat,rail(),"Fitted fence rails",2*cols*rows+cols+rows) : null;
  const posts = zone==="fence" ? layer(group,mat,post(),"Shared fence posts",(cols+1)*(rows+1)) : null;
  const friend=fieldFriend(group,mat,zone,w,h,grassY);
  let time=0,previous="";
  function update(){
    const state=d.cells+"|"+d.edges+"|"+(d.rotation??0)+"|"+!!d.flipped;
    if(previous && previous!==state) friend.react(time);
    previous=state;
    plants?.set(d.cells.map(cell),time);
    tray?.update(time);
    if(!rails||!posts)return;
    const joints=new Map<string,Placement>(), runs:Placement[]=[];
    for(const e of mode==="edges"?d.edges:perimeter(d.cells,cols)) {
      const [dir,i,j]=e.split(":"), x=Number(i)-w,z=Number(j)-h;
      const u=dir==="h"?1:0,v=1-u;
      runs.push(place(x+.5*u,z+.5*v,v*PI/2,e));
      for(const end of [place(x,z),place(x+u,z+v)]) joints.set(end.key,end);
    }
    rails.set(runs,time);posts.set([...joints.values()],time);
  }
  function tick(seconds:number,still=false) {
    time=seconds;
    tool(friend.tick(seconds,still));
    // A single reduced-motion draw must land the tray and every rail.
    const at=still?seconds+1:seconds;
    plants?.tick(at);tray?.tick(at);rails?.tick(at);posts?.tick(at);
  }
  update();
  return {group,update,tick,project:friend.project};
}
