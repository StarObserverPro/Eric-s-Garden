import * as THREE from "three";
import type { Place } from "../game/farm-map";
import { ClayBatch, TAU, type Point } from "./clay-batch";

const cream = 0xfff4d7, brass = 0xffbd35, cherry = 0xf34a42, teal = 0x238b91;
const cedar = 0xab592f, honey = 0xf6ab54, chocolate = 0x65353a, lawn = .067;
const sides = [-1, 1] as const;
const { smoothstep, lerp } = THREE.MathUtils;

// A cue is at rest outside its time window. Sliding the start by a fraction
// of a second lets neighbours respond in turn, even after a long frame.
function cue(t: number, rise: number, hold: number, fall: number) {
  return smoothstep(t,0,rise) * (1 - smoothstep(t,rise+hold,rise+hold+fall));
}

// Sew a continuous surface into the clay buffer. The profile is in local
// coordinates, so cloth, glazing and wool share the static draw batches.
function patch(p: ClayBatch, color: number, nu: number, nv: number,
  point: (u: number, v: number) => [number, number, number, number], reverse = false) {
  const tint = new THREE.Color(color);
  for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) {
    const [x,y,z,s] = point(u / nu, v / nv), i = p.xyz.length / 3;
    p.xyz.push(x, y, z);
    p.rgb.push(tint.r * s, tint.g * s, tint.b * s);
    p.uv.push(u / nu, v / nv);
    if (u && v) {
      const a = i - nu - 2, b = a + 1, c = i - 1;
      if (reverse) p.indices.push(a,c,b,b,c,i);
      else p.indices.push(a,b,c,b,i,c);
    }
  }
}

type Contact = [x: number, y: number, z: number, rx: number, rz: number];
function contactShadows(root: THREE.Group, marks: Contact[]) {
  const xyz: number[] = [], rgba: number[] = [], indices: number[] = [];
  for (const [x,y,z,w,d] of marks) {
    const start = xyz.length / 3;
    xyz.push(x,y,z);
    rgba.push(1,1,1,.54);
    for (let j = 0; j < 16; j++) {
      const a = j * TAU / 16;
      xyz.push(x + w * Math.cos(a), y, z + d * Math.sin(a));
      rgba.push(1,1,1,0);
      indices.push(start, start + 1 + (j + 1) % 16, start + 1 + j);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(rgba, 4));
  geo.setIndex(indices);
  const shadow = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    color: 0x503320, vertexColors: true, transparent: true, depthWrite: false,
  }));
  shadow.name = "Contact shadows";
  shadow.renderOrder = -2;
  root.add(shadow);
}

class Farm {
  root = new THREE.Group();
  clay = new ClayBatch();
  shiny = new ClayBatch();
  matte = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .84});
  marks: Contact[] = [];

  constructor(readonly id: Place) {
    this.root.name = id;
    // Press the individual lawn into the surrounding grass. Keep the top
    // level under the buildings, with a gently scalloped edge at the road.
    const p = this.clay;
    const color = id === "market" ? 0xffd083 : id === "fence" ? 0x9dd755 : 0xb2d75c;
    p.turn([0,0,0], color, [[-.05,0,.5],[-.04,1.87,.6],[.022,1.85,.82],
      [.06,1.77,.98],[lawn,1.69,1],[lawn,0,1]], 48);
    for (let i = 0; i < p.xyz.length; i+=3) {
      const a = Math.atan2(p.xyz[i+2]!, p.xyz[i]!);
      const r = 1 + .035 * Math.cos(7*a + id.length) - .06 * Math.cos(4*a);
      p.xyz[i] = p.xyz[i]! * r * 1.06;
      p.xyz[i+2] = p.xyz[i+2]! * r * .88;
    }
  }

  shade(x: number, z: number, w: number, d: number, y = lawn) {
    this.marks.push([x, y + .003, z, w, d]);
  }

  finish() {
    this.clay.mesh(this.root, this.matte, "Rolled clay · " + this.id);
    if (this.shiny.indices.length) this.shiny.mesh(this.root, new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: .39,
    }), "Glazed details");
    contactShadows(this.root, this.marks);
    this.root.userData.tick(0,0);
    return this.root;
  }

  joint(p: ClayBatch, pivot: Point, name: string) {
    // The map's shadow pass is cached. Only rooted scenery casts into it.
    const mesh = p.mesh(this.root, this.matte, name, false);
    mesh.geometry.translate(-pivot[0], -pivot[1], -pivot[2]);
    mesh.position.set(...pivot);
    return mesh;
  }

  flower(x: number, z: number, r: number, color: number, y = lawn, p = this.clay) {
    for (let i = 0; i < 5; i++) {
      const a = TAU * i / 5;
      p.ball([x + .56*r*Math.sin(a), y+r, z + .56*r*Math.cos(a)],
        [.34*r,.28*r,.59*r], color, [0,a,0], 6);
    }
    p.ball([x, y+1.13*r, z], [.45*r,.4*r,.45*r], 0xffad21);
    this.sprout(x, y, z, r * .77, 0, p);
  }

  sprout(x: number, y: number, z: number, r: number, yaw = 0, p = this.clay) {
    for (let k = 0; k < 3; k++) {
      const a = k * TAU/3 + yaw;
      p.ball([x + r*.56*Math.sin(a),y+.68*r,z + r*.56*Math.cos(a)],
        [.49*r,.25*r,r], [0x4eae49,0x84ca33,0x279b62][k]!, [-.77,a,0], 7);
    }
  }

  tree(x: number, z: number, s: number, evergreen = false) {
    const p = this.clay;
    this.shade(x,z,.53*s,.47*s);
    p.turn([x,lawn,z], cedar, [[-.05,0,.5],[0,.18*s,.69],[.29*s,.112*s,.89],[.86*s,.1*s,1],[.91*s,0,1]], 9);
    if (evergreen) {
      for (let j = 0; j < 3; j++) {
        const r = (.53-.095*j)*s;
        p.turn([x,.45*s+j*.36*s,z], [0x228659,0x31a964,0x69c552][j]!,
          [[0,0,.55],[.02*s,.8*r,.63],[.09*s,r,.8],[.16*s,.99*r,.94],
            [.49*s,.55*r,1],[.73*s,.16*r,1],[.75*s,0,1]], 13);
      }
    } else {
      for (const side of sides) {
        p.ball([x+.22*s*side, .86*s,z],[.39*s,.48*s,.4*s],side>0?0x73b735:0x40a654,[0,0,.26*side],11);
      }
      p.ball([x,1.13*s,z-.04*s],[.47*s,.5*s,.46*s],0x9acb38,[0,.13,-.23],14);
      for (const [dx,h,dz] of [[.36,1.03,.32],[-.22,1.23,.35],[-.39,.8,.35]] as const)
        this.shiny.ball([x+dx*s,h*s,z+dz*s],[.1*s,.11*s,.1*s],cherry);
    }
  }

  bed(x: number, z: number, width: number, depth: number, top: number) {
    const p = this.clay;
    this.shade(x,z,width*.612,depth*.77);
    p.pad([x,top*.49,z],[width,top,.99*depth],.115,cedar);
    p.pad([x,top-.04,z],[width+.045,.105,depth+.035],.11,0xffbb68, [0,0,0],true);
    p.pad([x,top-.025,z],[width-.16,.115,depth-.139],.1,0x8b4930);
    for (const sign of sides) {
      p.ball([x+sign*(.5*width-.09),top-.044,z+depth*.505],[.034,.034,.024],cedar, [0,0,0],6);
    }
  }

  carrot(x: number, y: number, z: number, s: number, yaw: number, moving?: ClayBatch) {
    const p = moving ?? this.shiny;
    this.shade(x,z,.26*s,.19*s,y+.031);
    p.turn([x,y,z],0xff8125,[[(moving ? -.22 : -.14)*s,0,.64],[-.04*s,.124*s,.78],[.16*s,.19*s,.95],
      [.235*s,.175*s,1],[.28*s,.117*s,1],[.285*s,0,.81]],10,[.17,yaw,0]);
    if (moving) {
      for (const k of sides) p.ball([x+.068*s*k,y+.2*s,z+.19*s],
        [.023,.033,.021],chocolate,[-.4,.38*k,0],7);
    } else {
      p.ball([x-.036*s+.026*s*Math.sin(yaw),y+.151*s,z+(.18+.026*Math.cos(yaw))*s],
        [.069*s,.018*s,.017*s],0xffc143,[0,0,.12],6);
    }
    this.sprout(x+.045*s*Math.sin(yaw),y+.26*s,z+.045*s*Math.cos(yaw),
      (moving ? .195 : .154)*s,yaw+.82,moving);
  }

  fruit(x: number, y: number, z: number, s: number, color: number, moving?: ClayBatch) {
    const p = moving ?? this.shiny;
    p.ball([x,y,z],[s,s*.94,s],color,[0,0,0],10);
    p.ball([x-.46*s,y+.59*s,z+.58*s],[.21*s,.13*s,.13*s],0xffedaf,[.25,-.5,.6],6);
    (moving ?? this.clay).ball([x+.245*s,y+.93*s,z],[.53*s,.17*s,.27*s],0x72b32d,[0,-.5,.4],7);
  }
}

function mill(f: Farm) {
  const p = f.clay, z = -.48;
  f.tree(-1.21,-.53,.96);
  f.tree(1.25,-.66,.82,true);
  f.shade(0,z,1.05,.96);
  p.turn([0,0,z], cream, [[0,0,.54],[0,.69,.65],[.17,.736,.84],[.48,.71,1],
    [1.4,.543,.99],[1.6,.5,.67],[1.6,0,.6]],24);
  for (const [y,r,color] of [[.14,.75,0xd9814d],[1.38,.583,0xe78e42],[1.51,.66,0xa23c29]] as const)
    p.turn([0,y,z], color, [[-.06,0,.59],[-.062,r-.026,.8],[-.03,r,.96],[.036,r,1],[.07,r-.03,1],[.07,0,1]],24);
  f.shiny.turn([0,0,z],cherry,[[1.5,0,.47],[1.5,.74,.65],[1.56,.8,.88],[1.65,.8,1],
    [1.71,.72,1],[1.86,.62,1],[2.09,.35,.98],[2.19,.13,1],[2.2,0,.86]],28);
  f.shiny.ball([0,2.21,z],[.121,.129,.121],brass,[0,0,0],12);
  // Recessed, rounded doorway following the tower batter.
  for (const [width,depth,color] of [[.54,.719,cedar],[.417,.76,teal]] as const) {
    p.pad([0,.36,z+depth],[width,.56,.127],.06,color,[-.13,0,0]);
    p.ball([0,.61,z+depth-.031],[width/2,width/2,.064],color,[-.13,0,0],14);
  }
  f.shiny.ball([.124,.396,z+.83],[.045,.045,.044],brass);
  for (let j = 1; j <= 3; j++) {
    const a = j * TAU/4;
    const at = (r: number): Point => [r*Math.sin(a), .91, z+r*Math.cos(a)];
    p.ball(at(.65),[.235,.235,.063],0xdd7840,[0,a,0],12);
    p.ball(at(.687),[.175,.175,.059],0x267e99,[0,a,0],12);
    for (let k=0;k<2;k++) p.pad(at(.743),[.35,.042,.032],.013,cream,[0,a,k*TAU/4]);
  }
  p.turn([0,1.55,z+.56],cedar,[[0,0,.68],[.03,.125,.72],[.42,.126,.92],[.43,0,1]],12,[TAU/4,0,0]);
  const blades = new ClayBatch();
  for (let k=0; k<4; k++) {
    const a = k*TAU/4;
    const at = (r: number, depth: number): Point => [-Math.sin(a)*r,Math.cos(a)*r,depth];
    blades.pad(at(.565,0),[.111,1.132,.098],.04,cedar,[0,0,a]);
    blades.pad(at(.76,.038),[.366,.789,.119],.054,honey,[0,0,a]);
    blades.pad(at(.764,.073),[.319,.74,.101],.046,cream,[0,0,a]);
    blades.pad(at(.98,.125),[.319,.116,.033],.014,0xff7548,[0,0,a]);
  }
  blades.ball([0,0,.108],[.215,.215,.111],cherry,[0,0,0],16);
  blades.ball([0,0,.178],[.148,.148,.094],brass,[0,0,0],12);
  const fan = blades.mesh(f.root, f.matte, "sails");
  fan.position.set(0,1.55,z+.969);
  fan.rotation.z = .72;
  const row: THREE.Mesh[] = [];
  for (const sign of sides) {
    f.bed(.928*sign,1.002,1.354,.67,.248);
    for (let i=-1; i<=1; i++) {
      const x = .928*sign + .397*i;
      if (sign<0) {
        const carrot = new ClayBatch();
        f.carrot(x,.248,1,.96,0,carrot);
        row.push(f.joint(carrot,[x,.248,1],"Windblown carrot"));
      } else {
        f.shade(x,1,.23,.195,.28);
        f.fruit(x,.403+.026*i,1,.19,cherry);
        f.sprout(x,.542+.026*i,1,.089,.85*i);
      }
    }
    f.flower(1.47*sign,.304,.125,sign<0?cream:0xfc739e);
  }
  for (let i=0;i<3;i++) p.pad([0,.067,.47+.36*i],[.397,.076,.281],.096,0xf9d387,[0,.06-.091*i,0]);
  // A gust reaches the leaves in sequence. The long taproots stay buried.
  f.root.userData.tick = (seconds: number, attention = 0) => {
    for (let i = 0; i < row.length; i++) {
      const plant = row[i]!, t = seconds % 5.3 - .52 - .17*i;
      const peek = lerp(cue(t,.32,.48,.44), .9+.1*Math.sin(6*seconds-i), attention);
      const wind = cue(t-.05,.32,.08,.59) - .45*cue(t-.94,.18,0,.38);
      plant.position.y = .248 + .192*peek;
      plant.rotation.z = lerp(-.32*wind, .26*Math.sin(5*seconds-i*.68), attention);
      plant.rotation.x = -.35*peek;
    }
  };
}

// Each stripe wraps over the ridge, curls around the eave, then drops
// into a scallop. A separate hem gives the fabric its rolled edge.
function market(f: Farm) {
  const p = f.clay;
  f.shade(0,.27,1.66,1.24);
  f.tree(1.41,-.51,.68,true);
  for (const sign of sides) {
    const x = sign*1.131;
    p.pad([x,1.075,-.3],[.168,2.115,.19],.059,cedar);
    p.pad([x,.22,-.3],[.256,.38,.283],.078,honey);
    p.pad([x,1.48,.031],[.101,.96,.11],.038,honey,[.87,0,0]);
    p.pad([x,1.779,-.18],[.158,.14,1.305],.056,cedar,[.119,0,0]);
  }
  p.pad([0,1.752,.443],[2.67,.116,.148],.043,cedar);
  p.pad([0,2.103,-.3],[2.729,.117,.157],.047,honey);
  p.pad([0,1.749,-.942],[2.652,.119,.137],.039,cedar);
  for (const s of sides)
    p.pad([s*1.131,1.822,-.619],[.112,.767,.1],.041,honey,[-1.296,0,0]);
  const cloth = new ClayBatch();
  for (let i=-3; i<=3; i++) {
    const color = i%2?0xf04247:cream;
    const x = .398*i;
    patch(cloth,color,8,14,(u,v) => {
      const puff = Math.sin(Math.PI*u);
      const t = Math.PI * (.91 - .832*v);
      return [x+(u-.5)*.398,1.618+.54*Math.sin(t)+.035*puff,
        -.242+.806*Math.cos(t),.89+.11*puff];
    },true);
    patch(cloth,color,10,5,(u,v) => {
      const puff = Math.sin(Math.PI*u);
      return [x+(u-.5)*.398, 1.759+.036*puff-v*(.179+.134*puff),
        .54+.056*Math.sin(v*Math.PI*.94)+puff*.015,.99-.25*v+.1*puff];
    },true);
    p.ball([x,1.75,.555],[.205,.064,.064],color,[0,0,0],10);
  }
  cloth.mesh(f.root,new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: .89,
  }),"Strawberry striped canvas");
  p.pad([0,.332,.444],[2.51,.555,.886],.11,cedar);
  for (let i=-4; i<=4; i++) p.pad([i*.268,.339,.886],[.261,.483,.107],.041,
    i%2 ? 0xe78941 : 0xf5a248);
  for (const y of [.147,.565]) p.pad([0,y,.946],[2.58,.137,.117],.047,0xffc77b);
  p.pad([0,.623,.553],[2.694,.137,1.096],.092,0xffda89);
  const toppers: THREE.Mesh[] = [];
  for (let k=-1;k<=1;k++) {
    const x = .826*k, color = [0x80c63b,cherry,0xffad1e][k+1]!;
    p.pad([x,.738,.728],[.812,.15,.67],.07,cedar);
    p.pad([x,.793,1.045],[.795,.142,.074],.033,honey);
    for (const s of sides) {
      f.fruit(x+s*.178,.932,.838,.176,color);
      f.fruit(x+s*.163,.925,.559,.164,color);
    }
    const apple = new ClayBatch();
    f.fruit(0,0,0,.214,color,apple);
    apple.ball([-.023,.201,0],[.022,.073,.022],cedar,[0,0,.36]);
    for (const side of sides) {
      apple.ball([side*.078,.017,.194],[.029,.041,.021],chocolate,[0,.41*side,0]);
      apple.ball([side*.122,-.042,.165],[.034,.02,.015],0xff9972,[0,.64*side,0],6);
    }
    const top = apple.mesh(f.root,f.matte,"Bouncing fruit",false);
    toppers.push(top);
  }
  // Circular shop badge on the ridge, with a pressed sprout motif.
  const badge = (x: number,y: number,z: number): Point =>
    [x,2.275+.76*y+.65*z,.127-.65*y+.76*z];
  f.shiny.ball(badge(0,0,0),[.379,.369,.123],brass,[-.71,0,0],18);
  p.ball(badge(0,0,.061),[.32,.31,.107],cream,[-.71,0,0],16);
  for (const s of sides)
    p.ball(badge(s*.087,.058,.165),[.066,.146,.046],s>0?0x2d9d60:0x83c832,[-.71,0,-s*.76]);
  p.ball(badge(0,-.094,.165),[.029,.116,.029],0x3a9952,[-.71,0,0]);
  // Low fluted pumpkins at the end of the counter.
  for (const [x,z,r] of [[-1.49,.517,.283],[1.48,.81,.22]] as const) {
    f.shade(x,z,r*1.3,r*1.2);
    for(let k=0;k<8;k++){
      const a = TAU*k/8;
      f.shiny.ball([x+Math.sin(a)*r*.57,lawn+.69*r,z+Math.cos(a)*r*.57],
        [r*.405,r*.69,r*.51],k%2?0xff9b24:0xffb12b,[0,a,0]);
    }
    p.ball([x,lawn+1.34*r,z],[.057,.104,.057],0x5e9734,[.12,0,.3]);
  }
  f.flower(-1.58,-.14,.131,cream);
  f.flower(-1.37,.024,.101,0xff7286);
  const hop = (t: number) => {
    const u = THREE.MathUtils.clamp((t-.16)/.72,0,1);
    return 4*u*(1-u);
  };
  const press = (t: number) => cue(t,.1,0,.06)+cue(t-.88,.07,0,.16);
  f.root.userData.tick = (seconds: number, attention = 0) => {
    for (let i = 0; i < toppers.length; i++) {
      const fruit = toppers[i]!, t = seconds % 6.7 - 1.74 - .24*i;
      // Spring forward out from under the awning and squash on landing.
      const greet = (seconds+.66-.32*i)%1.47;
      const lift = lerp(hop(t),hop(greet),attention);
      const dip = lerp(press(t),press(greet),attention);
      fruit.position.set((i-1)*(.826+.156*lift),1.235+.68*lift-.042*dip,.83+.145*lift);
      fruit.rotation.set(-.53-.33*lift,0,(i-1)*.33*lift + .18*attention*Math.sin(5*seconds+i));
      fruit.scale.set(1+.1*dip,1-.19*dip,1+.08*dip);
    }
  };
}

function butterfly(f: Farm) {
  const body = new ClayBatch();
  body.ball([0,0,0],[.06,.067,.219],chocolate,[0,0,0],10);
  body.ball([0,.02,.162],[.084,.089,.079],chocolate);
  for (const side of sides) {
    body.ball([side*.073,.063,.235],[.013,.015,.104],chocolate,[-.4,.58*side,0],6);
    body.ball([side*.123,.103,.31],[.029,.029,.03],brass);
  }
  const insect = body.mesh(f.root,f.matte,"Glasswing butterfly",false);
  const wings = sides.map(side => {
    const wing = new ClayBatch();
    for (const half of sides) {
      const w = half > 0 ? 1 : .77;
      const turn: Point = [0,-side*half*.51,0];
      wing.ball([side*.22*w,0,half*.104],[.238*w,.038,.142*w],0xd53d56,turn,11);
      wing.ball([side*.202*w,.011,half*.093],[.198*w,.04,.109*w],half>0?brass:0xff8148,turn,10);
      wing.ball([side*.324*w,.044,half*.153],[.047,.017,.048],cream,turn);
    }
    return wing.mesh(insect,f.matte,"Folded wing",false);
  });
  return (t: number, flight: number, opening: number, pivot: Point) => {
    // Stay perched on the moving pane at both ends of the flight.
    const c = Math.cos(opening), s = Math.sin(opening), drop = .075 + .021*flight;
    insect.position.set(
      pivot[0]+.536*c+drop*s + flight*(.63+.21*Math.sin(3*t)),
      pivot[1]+.536*s-drop*c + flight*(.094+.061*Math.sin(6*t)),
      pivot[2]+flight*(.8+.42*Math.cos(2*t)));
    insect.rotation.set(-.19*flight, .41+flight*Math.sin(2*t),
      lerp(opening-.49,.25*Math.sin(3*t),flight),"YXZ");
    const fold = lerp(1.01, .53+.65*Math.sin(t*27), flight);
    wings[0]!.rotation.z = -fold;
    wings[1]!.rotation.z = fold;
  };
}

function hothouse(f: Farm) {
  const p = f.clay, panes = new ClayBatch();
  const ice = 0xe8ffea, front = .686, back = -1.04, eave = .936;
  f.shade(0,-.088,1.54,1.39);
  f.tree(-1.378,-.491,.795,true);
  p.pad([0,.177,-.17],[2.316,.275,1.92],.142,0x247c77);
  p.pad([0,.312,-.17],[2.27,.096,1.878],.084,0x7abf94);
  // Barrel vault. Rib flanges trace the same ellipse as the glazing.
  const profile = (u: number, z: number, r: number): Point =>
    [(1.051+r)*Math.sin((u-.5)*Math.PI),eave+(.884+r)*Math.cos((u-.5)*Math.PI),z];
  // Leave one bay open between the ribs for the hinged skylight.
  const rib = (i: number) => front+(back-front)*i/4;
  for (const [a,b,c,d] of [[0,13,0,4],[13,20,0,2],[13,20,3,4],[20,26,0,4]] as const) {
    patch(panes,0x47d7dc,b-a,d-c,(u,v) => {
      const arc = lerp(a,b,u)/26;
      return [...profile(arc,rib(lerp(c,d,v)),0),.77+.27*Math.sin(arc*Math.PI)];
    });
  }
  for (let i = 0;i<=4;i++) {
    const z = rib(i);
    patch(p,ice,22,8,(u,v) => [...profile(u,z+.046*Math.cos(v*TAU),.053*Math.sin(v*TAU)),.88+.13*Math.sin(v*TAU)]);
    for (const s of sides) p.pad([s*1.05,.615,z],[.091,.693,.086],.035,ice);
  }
  for (const z of [back,front]) {
    patch(panes,0x62dade,24,2,(u,v) => {
      const [x,y] = profile(u,z,0);
      return [x,.304+(y-.304)*v,z,.77+.23*v];
    },z===back);
    for (const s of sides) {
      p.pad([s*.397,1.003,z],[.093,1.505,.108],.039,ice);
      p.pad([s*.769,.943,z],[.724,.095,.111],.038,ice);
    }
    p.pad([0,1.296,z],[1.97,.09,.114],.035,ice);
  }
  for (const s of sides) {
    p.pad([s*1.06,.932,-.179],[.13,.117,1.894],.047,teal);
    patch(panes,0x52cdca,1,1,(u,v) => [s*1.05,.3+v*.627,back+(front-back)*u,.75+v*.22],s===1);
    for (let i=0;i<3;i++) {
      const z = .289-i*.459;
      p.pad([s*.652,.437,z],[.623,.227,.407],.065,0xcc6631);
      f.sprout(s*.658,.55,z,.284,.5*i);
    }
  }
  p.pad([0,1.835,-.175],[.123,.108,1.96],.043,teal);
  for (const z of [front+.07,back-.07]) f.shiny.ball([0,1.834,z],[.092,.092,.092],brass);
  // Raised vent, side hinges, and thin glints on the curved glass.
  for (const z of [-.79,-.353,.077,.512])
    patch(p,0xd2fff3,8,1,(u,v)=>[...profile(.238+.148*u,z+.058*v+.058*u,.012),1],true);
  const lid = new ClayBatch(), hinge: Point = [.056,1.875,rib(2.5)];
  patch(lid,0x79eceb,10,2,(u,v) => [...profile(.51+u*.26,rib(2+v),.045),1]);
  patch(lid,0x47bdbc,10,2,(u,v) => [...profile(.51+u*.26,rib(2+v),.035),.8],true);
  for (const i of [2,3]) {
    patch(lid,teal,10,8,(u,v) => [...profile(.51+u*.26,rib(i)+.037*Math.cos(v*TAU),
      .067+.039*Math.sin(v*TAU)),.94+.14*Math.sin(v*TAU)]);
    f.shiny.ball([hinge[0],hinge[1],rib(i)],[.064,.064,.072],brass);
  }
  for (const arc of [.515,.768])
    lid.pad(profile(arc,hinge[2],.062),[.081,.079,.51],.032,teal,[0,0,(.5-arc)*Math.PI]);
  const vent = f.joint(lid,hinge,"Curved skylight");
  const flutter = butterfly(f);
  f.root.userData.tick = (seconds: number, attention = 0) => {
    const t = seconds % 8.1 - .19;
    const open = lerp(.88*cue(t,.62,3.23,.72),1,attention);
    const flight = lerp(cue(t-.53,.68,1.89,.69),1,attention);
    vent.rotation.z = .57*open;
    flutter(seconds,flight,vent.rotation.z,hinge);
  };
  const glass = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .22, transparent: true, opacity: .58,
    depthWrite: false, side: THREE.DoubleSide,
  });
  panes.mesh(f.root,glass,"Greenhouse glass",false);
  p.pad([0,.775,.745],[.713,1.014,.102],.041,0x188c85);
  f.shiny.pad([0,.961,.795],[.521,.462,.051],.024,0x77dfd7);
  p.pad([0,.959,.821],[.053,.511,.041],.016,ice);
  f.shiny.ball([.219,.596,.814],[.063,.061,.051],brass);
  p.pad([0,.168,.903],[.91,.225,.481],.082,0xf6be79);
  p.pad([0,.095,1.199],[.976,.154,.313],.074,0xffdc97);
  for (const [x,z,s] of [[-.824,1.111,.93],[-1.347,.856,.72],[.829,1.077,1.15],[1.357,.759,.79]] as const) {
    f.shade(x,z,.349*s,.31*s);
    p.turn([x,lawn,z],0xe5673c,[[0,0,.55],[0,.163*s,.72],[.026,.197*s,.87],
      [.354*s,.244*s,1],[.357*s,0,.94]],14);
    p.turn([x,lawn,z],0xffad5f,[[.29*s,0,.65],[.296*s,.258*s,.78],[.35*s,.273*s,.97],
      [.405*s,.261*s,1],[.411*s,.215*s,.99],[.383*s,0,.72]],14);
    p.ball([x,lawn+.39*s,z],[.222*s,.035,.222*s],0x763c29);
    f.sprout(x,lawn+.394*s,z,.226*s,x+.45);
  }
  f.flower(1.399,-.077,.154,0xff7099);
  f.flower(1.552,-.24,.102,cream);
}

function terraces(f: Farm) {
  const p = f.clay;
  // The footing on each terrace continues down into the lawn. Furrows and
  // little pressed clods stop at the inner edge of the retaining timber.
  for (let j=0;j<3;j++) {
    const y = .24+j*.145, z = .951-j*.761;
    f.bed(0,z,3.099-j*.195,.723,y);
    for (let i=-2; i<=2; i++) {
      const x = i*(.562-.035*j);
      p.ball([x,y+.009,z],[.217,.074,.261],(i+j)%2 ? 0xad603e : 0xc37147);
      for(const sign of sides) {
        const r = .04+.018*Math.sin(37*i+13*sign+j);
        p.ball([x+.179*sign,y+.047,z+.176*sign],[r,.84*r,r],0xf39b5b,[0,0,0],6);
      }
      f.carrot(x,y+.065,z,.91+.157*Math.sin(i*4+j*1.74),.674*i+j);
    }
  }
  const x = -.092, z = -1.113;
  f.tree(1.278,-.867,.66);
  f.flower(-1.554,-.77,.169,0xfc6293);
  f.flower(-1.664,-.417,.112,cream);
  p.pad([x,.785,z],[.152,1.53,.162],.068,cedar);
  p.pad([x+.325,1.519,z],[1.16,.082,.103],.036,cedar,[0,0,.085]);
  const blue = 0x1f91c7;
  // A taper under the tied neck and a flared hem for the scarecrow's coat.
  const from = p.xyz.length;
  p.turn([x,0,z],blue,[[.99,0,.58],[1.009,.367,.65],[1.057,.411,.87],
    [1.234,.338,.94],[1.436,.286,1],[1.501,.304,1],[1.62,.189,1],[1.641,0,.71]],18);
  for (let i=from+2;i<p.xyz.length;i+=3) p.xyz[i] = z+(p.xyz[i]!-z)*.628;
  const sleeve = new ClayBatch(), hat = new ClayBatch();
  for (const sign of sides) {
    const slope = .083*sign;
    const arm = sign<0 ? sleeve : p;
    arm.turn([x+sign*.248,1.48+slope*.25,z],blue,[[0,0,.8],[0,.144,1],[.368,.112,.95],
      [.451,.122,1],[.464,0,.7]],12,[0,0,-sign*TAU/4+.085]);
    arm.turn([x+sign*.667,1.49+slope*.66,z],0x6dceee,
      [[-.045,0,.65],[-.041,.122,.83],[.047,.129,1],[.059,0,.76]],12,[0,0,-sign*TAU/4+.085]);
    for(let i=-1;i<=1;i++)
      arm.ball([x+sign*.779,1.483+slope*.78+i*.059,z],[.145,.039,.054],
        i===0 ? 0xf0a632 : 0xffda6a,[0,0,.085+sign*.26*i],7);
    for (let j=0;j<3;j++)
      hat.ball([x+sign*(.218+.07*j),1.849+.058*j,z+.124-j*.047],[.062,.18,.071],
        j%2?brass:0xffd45c,[.046,0,sign*(.37+.14*j)]);
  }
  f.shiny.ball([x,1.348,z+.193],[.043,.042,.038],brass);
  p.pad([x+.158,1.149,z+.207],[.131,.113,.047],.022,0x8bdcf5,[0,0,.19]);
  p.ball([x,1.604,z],[.35,.099,.256],cherry,[0,0,.065],12);
  p.ball([x+.349,1.532,z+.203],[.264,.076,.047],0xf23a39,[0,0,-.42]);
  p.ball([x+.269,1.581,z+.212],[.097,.096,.064],cherry);
  // The face tips up toward the overhead camera. Place the features on
  // the sphere itself so they stay attached even from a side view.
  const head: Point = [x,1.915,z];
  hat.ball(head,[.384,.387,.38],0xffe3a2,[0,0,0],18);
  const face = (dx: number, dy: number): Point => {
    const front = Math.sqrt(.382**2-dx*dx-dy*dy);
    return [x+dx,head[1]+dy*.8+front*.6,z+front*.8-dy*.6];
  };
  for(const s of sides) {
    hat.ball(face(.145*s,.017),[.04,.056,.033],chocolate,[-.6,.39*s,0]);
    hat.ball(face(.204*s,-.071),[.061,.037,.026],0xfa9163,[-.43,.51*s,0]);
    for (let j=0;j<2;j++) hat.ball(face((.025+.037*j)*s,-.128+.017*j),
      [.036,.015,.015],chocolate,[0,.156*s,.385*s],6);
  }
  hat.ball(face(0,-.047),[.055,.052,.069],0xfa7934);
  const tilt: Point = [-.521,.071,-.101];
  hat.turn([x-.026,2.213,z-.153],brass,[[-.031,0,.64],[-.021,.531,.73],[0,.577,.92],
    [.059,.564,1],[.078,.349,1],[.232,.31,1],[.313,.238,1],[.326,0,1]],24,tilt);
  hat.turn([x-.018,2.213,z-.153],cherry,[[.07,0,.73],[.074,.356,.93],[.15,.344,1],[.156,0,1]],22,tilt);
  f.flower(x-.247,z+.103,.096,cream,2.425,hat);
  const wave = f.joint(sleeve,[x-.242,1.461,z],"Straw hand");
  const nod = f.joint(hat,[x,1.604,z],"Scarecrow smile");
  f.root.userData.tick = (seconds: number, attention = 0) => {
    const t = seconds % 7.5 - 2.78;
    const hello = lerp(cue(t,.42,1.37,.56),1,attention);
    const wag = Math.sin(8.3*seconds);
    wave.rotation.set(0,.28*hello,(-.75+.29*wag)*hello,"YXZ");
    const look = lerp(cue(t+.24,.38,1.53,.82),1,attention);
    nod.rotation.set(-.1*look-.08*wag*hello,-.24*look,-.136*look,"YXZ");
  };
}

function sheep(f: Farm,x: number,z: number,s: number,yaw: number) {
  const p = f.clay;
  const at = (u: number, y: number, v: number): Point => [x+s*(u*Math.cos(yaw)+v*Math.sin(yaw)),lawn+s*y,
    z+s*(v*Math.cos(yaw)-u*Math.sin(yaw))];
  f.shade(x,z,.668*s,.741*s);
  const cocoa = 0x5c414a;
  for (const u of sides) for (const v of sides) {
    const leg = at(u*.221,0,v*.275);
    p.turn(leg,cocoa,[[0,0,.55],[0,.076*s,.72],[.08*s,.091*s,.84],
      [.369*s,.071*s,1],[.415*s,0,.86]],8);
    p.ball(at(u*.221,.303,v*.275),[.12*s,.16*s,.118*s],cream);
  }
  // A continuous fleece. Offset every second row to knit the tufts
  // together, then taper their amplitude before the poles.
  patch(p,0xfff9dd,44,23,(u,v) => {
    const a = TAU*u, b = Math.PI*v;
    const ring = Math.sin(b);
    const puff = .5+.24*Math.cos(b*14)+.26*Math.cos(a*10+.8*Math.cos(7*b))*ring;
    const r = (1+.173*puff)*ring;
    const y = .559-.39*Math.cos(b)*(1+.145*puff);
    return [...at(.433*r*Math.sin(a),y,.561*r*Math.cos(a)), .79-.17*Math.cos(b)+.105*puff];
  });
  p.ball(at(0,.665,-.566),[.159*s,.152*s,.143*s],cream);
  p.ball(at(0,.575,.417),[.279*s,.188*s,.298*s],0xe04c3c,[-.347,yaw,0],11);
  const outward = Math.sign(x);
  f.shiny.ball(at(outward*.259,.526,.536),[.088*s,.094*s,.083*s],brass);
  const [gx,,gz] = at(outward*.082,0,.766);
  f.sprout(gx,lawn,gz,.124*s,yaw);
  // Build the face in neck coordinates. The muzzle can reach the grass
  // without disturbing the hooves, fleece or collar.
  const face = new ClayBatch();
  const look = (u: number,y: number,v: number): Point =>
    [u,.199+.894*(y-.749)+.448*(v-.541),.205-.448*(y-.749)+.894*(v-.541)];
  face.ball(look(0,.749,.541),[.29,.345,.264],cocoa,[-.154,0,0],16);
  face.ball(look(0,.651,.777),[.143,.113,.101],0x996563,[-.764,0,0],10);
  for (const sign of sides) {
    face.ball(look(.314*sign,.855,.512),[.184,.087,.09],cocoa,[-.464,0,-.405*sign],10);
    face.ball(look(.343*sign,.862,.563),[.108,.055,.045],0xf3a495,[-.464,0,-.405*sign]);
    face.ball(look(.056*sign,.689,.859),[.019,.022,.014],chocolate,[0,0,0],6);
    face.ball(look(.127*sign,.826,.765),[.057,.072,.041],cream,[-.784,.43*sign,0],10);
    face.ball(look(.129*sign,.842,.796),[.037,.047,.026],0x352735,[-.784,.43*sign,0]);
    face.ball(look(.162*sign,.97,.558),[.152,.146,.135],0xfff6d9);
  }
  face.ball(look(0,1.017,.585),[.158,.159,.171],0xfff6d9,[0,0,0],11);
  const head = face.mesh(f.root,f.matte,"Grazing lamb",false);
  head.position.set(...at(0,.55,.336));
  head.scale.setScalar(s);
  return (seconds: number, attention: number) => {
    const t = seconds % 7.8 - (outward<0 ? .87 : 4.34);
    const graze = cue(t,.66,1.42,.62)*(1-attention);
    const listen = lerp(cue(t-2.42,.42,.42,.69),1,attention);
    const chew = Math.sin(t*12);
    head.rotation.set(
      (1.14+.068*chew)*graze - (.27+.05*chew)*listen,
      yaw + outward*(.36*listen + .22*graze),
      outward*(.24+.08*Math.cos(t*4))*listen, "YXZ");
  };
}

function pasture(f: Farm) {
  const p = f.clay;
  f.tree(-1.211,-.956,1.132);
  f.tree(1.22,-1.012,.876,true);
  // Paired rails mortise into the square posts, with cap blocks, pegs
  // and an open path between the two front gateposts.
  function post(x: number, z: number, h: number) {
    f.shade(x,z,.234,.215);
    p.pad([x,h/2,z],[.183,h,.183],.048,cream);
    p.pad([x,h-.055,z],[.207,.13,.207],.069,0xffdf9d);
    p.ball([x,h+.009,z],[.092,.089,.091],cream);
    p.ball([x,h-.177,z+.088],[.031,.03,.019],cedar,[0,0,0],6);
  }
  for(let i=-2;i<=2;i++) post(i*.697,-.709,.876+.035*Math.sin(5*i));
  for (const h of [.302,.675]) p.pad([0,h,-.727],[2.963,.15,.117],.04,0xf9e9be);
  for (const s of sides) {
    post(1.395*s,.216,.765);
    post(1.395*s,1.022,.615);
    post(.76*s,1.022,.645);
    for (const y of [.258,.526]) {
      p.pad([1.390*s,y+.061,.152],[.112,.135,1.764],.041,cream,[.138,0,0]);
      p.pad([1.078*s,y-.075,1.02],[.676,.119,.111],.042,cream);
    }
    f.flower(1.56*s,.669,.127,s<0?0xff88ab:cream);
    f.flower(1.628*s,.419,.082,0xffdd5c);
  }
  const ewe = sheep(f,-.482,.102,1.052,.389);
  const lamb = sheep(f,.583,-.067,.788,-.15);
  f.root.userData.tick = (seconds: number, attention = 0) => {
    ewe(seconds,attention);
    lamb(seconds,attention);
  };
  for (let i=0;i<3;i++) p.ball([.019+(i%2?.078:-.011),lawn,1.063+.199*i],
    [.228,.036,.112],i%2?0xffcf87:0xffe2ad,[0,.138*i,0]);
}

export function makeFirstLandmark(id: Place): THREE.Group {
  const f = new Farm(id);
  switch (id) {
    case "garden": mill(f); break;
    case "market": market(f); break;
    case "nursery": hothouse(f); break;
    case "field": terraces(f); break;
    case "fence": pasture(f); break;
    default: throw new Error("No farm building for " + id);
  }
  return f.finish();
}
