import * as THREE from "three";
import type { Place, LandmarkProgress } from "../game/farm-map";
import { ClayBatch, TAU, type Point } from "./clay-batch";

const custard = 0xffedc3, wood = 0xb46433, bark = 0x874639, oak = 0xffbb64;
const leaf = 0x6eba3c, darkLeaf = 0x339450, lemon = 0xffc124, berry = 0xf04249;
const sides = [-1, 1];
const { sin, cos } = Math;
const { smoothstep, clamp } = THREE.MathUtils;

// Catmull-Rom tubes for bent stalks, pipes, and rolled edges. Pack the
// sweep into the same indexed mesh as the lathed and pressed clay pieces.
function curl(p: ClayBatch, points: Point[], radius: number, color: number, steps = 12, facets = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(v => new THREE.Vector3(...v)));
  const frames = curve.computeFrenetFrames(steps, false);
  const tint = new THREE.Color(color);
  for (let j = 0; j <= steps; j++) {
    const center = curve.getPointAt(j / steps), first = p.xyz.length / 3;
    for (let i = 0; i < facets; i++) {
      const a = i * TAU / facets;
      const v = frames.normals[j]!.clone().multiplyScalar(cos(a)).addScaledVector(frames.binormals[j]!, sin(a));
      const shade = .88 + .13 * v.y;
      v.multiplyScalar(radius).add(center);
      p.xyz.push(v.x, v.y, v.z);
      p.uv.push(i / facets, j / steps);
      p.rgb.push(tint.r * shade, tint.g * shade, tint.b * shade);
      if (j) {
        const x = first + i, y = first + (i + 1) % facets;
        p.indices.push(x - facets, y - facets, x, x, y - facets, y);
      }
    }
  }
}

// A set of nine jobs adds a section to each model. Keep all settled
// pieces in one mesh, and animate just the new vertex spans on return.
// Unlike a scaled-down whole building, this leaves earlier work in place.
type Span = { step:number; start:number; end:number; x:number; y:number; z:number };
class Village {
  readonly works = new ClayBatch();
  private readonly spans = new Map<ClayBatch,Span[]>();
  private readonly arrivals:((elapsed:number)=>void)[] = [];
  readonly done:number;
  readonly prior:number;
  constructor(progress?:LandmarkProgress) {
    const parts = (n:number)=>clamp(Math.floor(45*n/Math.max(1,progress?.total ?? 45)),0,45);
    this.done = parts(progress?.count ?? 45);
    this.prior = Math.min(this.done,parts(progress?.previous ?? this.done));
  }
  fraction(step:number,elapsed:number) {
    if(step>this.done) return 0;
    if(step<=this.prior) return 1;
    const delay=.61*(step-this.prior-1)/Math.max(1,this.done-this.prior-1);
    return smoothstep(elapsed,delay,delay+.48);
  }
  add(step:number, build:(p:ClayBatch)=>void, batch=this.works) {
    if(step>this.done) return;
    const start=batch.xyz.length;
    build(batch);
    if(step<=this.prior) return;
    let x0=Infinity,x1=-Infinity,y=Infinity,z0=Infinity,z1=-Infinity;
    const end=batch.xyz.length;
    for(let i=start;i<end;i+=3) {
      x0=Math.min(x0,batch.xyz[i]!);x1=Math.max(x1,batch.xyz[i]!);
      z0=Math.min(z0,batch.xyz[i+2]!);z1=Math.max(z1,batch.xyz[i+2]!);
      y=Math.min(y,batch.xyz[i+1]!);
    }
    const spans=this.spans.get(batch) ?? [];
    spans.push({step,start,end,x:(x0+x1)/2,y,z:(z0+z1)/2});
    this.spans.set(batch,spans);
  }
  pack(batch:ClayBatch,name:string) {
    const mesh=batch.mesh(this.group,this.mat,name,false), pending=this.spans.get(batch);
    if(!pending) return mesh;
    const pos=mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    const settled=(pos.array as Float32Array).slice();
    mesh.geometry.computeBoundingSphere();
    pos.setUsage(THREE.DynamicDrawUsage);
    let previous=-1;
    this.arrivals.push(elapsed=>{
      if(previous===elapsed || (previous>=1.09 && elapsed>=1.09)) return;
      previous=elapsed;
      for(const {step,start,end,x,y,z} of pending) {
        const u=this.fraction(step,elapsed), pulse=sin(Math.PI*u);
        // A small overreach at the crest, then settle back onto the base.
        const wide=u+.19*pulse, high=u+.33*pulse;
        for(let i=start;i<end;i+=3) {
          pos.array[i]=x+(settled[i]!-x)*wide;
          pos.array[i+1]=y+(settled[i+1]!-y)*high;
          pos.array[i+2]=z+(settled[i+2]!-z)*wide;
        }
      }
      pos.needsUpdate=true;
    });
    return mesh;
  }
  group = new THREE.Group();
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .79 });
  // Opaque stationary clay shares one draw call, leaving moving parts separate.
  fixed = new ClayBatch();
  shadows: [x: number, z: number, width: number, depth: number][] = [];
  // Ground contacts fade to transparent at the rim. No depth writes on
  // grass, so the silhouettes stay soft with and without a shadow map.
  shade(x: number, z: number, w: number, d = w) {
    this.shadows.push([x, z, w, d]);
  }
  finish(id: Place) {
    this.fixed.mesh(this.group, this.mat, id + " scenery");
    if(this.works.indices.length) this.pack(this.works,id+" additions");
    this.spans.clear();
    // BufferAttributes own copies. The tick closures only need progress.
    for (const batch of [this.works, this.fixed])
      batch.indices.length = batch.xyz.length = batch.uv.length = batch.rgb.length = 0;
    const idle = this.group.userData.tick;
    this.group.userData.tick=(t:number,attention=0,elapsed=Infinity)=>{
      for(const update of this.arrivals) update(elapsed);
      idle?.(t,attention,elapsed);
    };
    const positions: number[] = [], colors: number[] = [], indices: number[] = [];
    for (const [x, z, rx, rz] of this.shadows) {
      const start = positions.length / 3;
      positions.push(x, .012, z);
      colors.push(1, 1, 1, .58);
      for (let i = 0; i < 16; i++) {
        positions.push(x + rx * cos(TAU * i / 16), .012, z + rz * sin(TAU * i / 16));
        colors.push(1, 1, 1, 0);
        indices.push(start, start + (i + 1) % 16 + 1, start + i + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
    geo.setIndex(indices);
    const contact = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      vertexColors: true, color: 0x533d22, transparent: true, depthWrite: false,
    }));
    contact.name = "Soft grass impressions";
    this.group.add(contact);
    // Keep moving pivots in the same local units as the fixed scenery.
    // The map scales the outer group independently when fitting the view.
    const scenery = new THREE.Group();
    scenery.position.y = .067;
    scenery.scale.copy(this.group.scale);
    scenery.add(...this.group.children);
    this.group.add(scenery);
    this.group.scale.setScalar(1);
    this.group.userData.tick?.(0, 0);
    const turf = new ClayBatch();
    const color = id === "barn" ? 0xf5cf84 : id === "water" ? 0x90d36a : 0xb2d75c;
    turf.turn([0, 0, 0], color, [[-.05, 0, .5], [-.04, 1.87, .6], [.022, 1.85, .82],
      [.06, 1.77, .98], [.067, 1.69, 1], [.067, 0, 1]], 40);
    for (let i = 0; i < turf.xyz.length; i += 3) {
      const a = Math.atan2(turf.xyz[i + 2]!, turf.xyz[i]!);
      const radius = 1 + .035 * cos(7 * a + id.length) - .06 * cos(4 * a);
      turf.xyz[i] = turf.xyz[i]! * radius * 1.06;
      turf.xyz[i + 2] = turf.xyz[i + 2]! * radius * .89;
    }
    turf.mesh(this.group, this.mat, "Pressed garden lawn", false);
    return this.group;
  }
  tuft(x: number, z: number, r: number, flower?: number) {
    this.shade(x, z, r * 1.14, r);
    const a = x + 2 * z;
    for (let k = 0; k < 5; k++) {
      const t = a + TAU * k / 5;
      this.fixed.ball([x + r * .34 * sin(t), .37 * r, z + .34 * r * cos(t)], [.27 * r, .73 * r, .2 * r],
        [0x4dae52, 0x98cd38, 0x4ea745][k % 3]!, [.75 + .27 * cos(t * 2), t, 0], 6);
    }
    if (flower) bloom(this.fixed, [x, r, z], .61 * r, flower, lemon, 5, 6);
  }
  tree(x: number, z: number, h: number) {
    const p = this.fixed;
    this.shade(x, z, .58 * h, .47 * h);
    p.turn([x, 0, z], wood, [[-.05, 0, .5], [0, .125 * h, .63], [.14 * h, h * .071, .9],
      [.63 * h, h * .043, .82], [.68 * h, 0, .6]], 9);
    for (const s of sides) {
      p.ball([x + .1 * s * h, .47 * h, z], [.043 * h, .21 * h, .04 * h], bark, [0, 0, -.7 * s]);
      p.ball([x + .16 * s * h, .625 * h, z], [h * .206, h * .208, h * .216],
        s < 0 ? 0x7cb935 : 0x4dad46, [0, 0, .2 * s], 12);
    }
    p.ball([x, .79 * h, z - .022 * h], [.227 * h, .267 * h, .245 * h], 0x99ce42, [0, 0, -.16], 14);
    p.ball([x, .594 * h, z + h * .098], [h * .22, h * .18, h * .15], leaf, [0, 0, 0], 10);
    for (const [dx, y, dz] of [[-.27, .7, .155], [.06, .92, .173], [.262, .61, .181], [-.045, .64, .235]] as const) {
      p.ball([x + dx * h, y * h, z + dz * h], [.062 * h, .057 * h, .06 * h], dx > .2 ? lemon : berry);
    }
  }
}

// Build the flower flat, then tilt the whole corolla towards the path.
// Petal tips curl up from the center and the seed disk sits over the seam.
function bloom(p: ClayBatch, at: Point, r: number, color: number, middle: number, n: number, detail: number) {
  const first = p.xyz.length, phase = at[0] * .61;
  for (let j = 0; j < n; j++) {
    const a = j * TAU / n + phase, scale = 1 + .047 * sin(7 * a);
    p.ball([r * .58 * sin(a), 0, r * .58 * cos(a)], [r * (n > 7 ? .239 : .33), .216 * r, .47 * r * scale],
      color, [-.21 - .08 * cos(3 * a), a, 0], detail);
  }
  p.ball([0, .098 * r, 0], [.433 * r, .269 * r, .433 * r], middle, [0, 0, 0], detail + 3);
  const pitch = r > .29 ? .67 : .25;
  for (let i = first; i < p.xyz.length; i += 3) {
    const x = p.xyz[i]!, y = p.xyz[i + 1]!, z = p.xyz[i + 2]!;
    p.xyz[i] = at[0] + x;
    p.xyz[i + 1] = at[1] + y * cos(pitch) - z * sin(pitch);
    p.xyz[i + 2] = at[2] + z * cos(pitch) + y * sin(pitch);
  }
}

function flowers(v: Village) {
  const bed = v.fixed;
  v.shade(0, .08, 1.88, 1.45);
  // A low scalloped hedge embraces the circular ceramic flower bed.
  bed.turn([0, 0, 0], 0xcd533d, [[-.05, 0, .65], [0, 1.19, .69], [.24, 1.31, .93],
    [.26, 1.37, 1], [.34, 1.39, 1], [.39, 1.34, 1], [.38, 1.23, .79], [.27, 0, .65]], 32);
  bed.ball([0, .27, 0], [1.285, .2, 1.285], 0x854327, [0, 0, 0], 18);
  for (let i = 0; i < 22; i++) {
    const a = TAU * i / 22;
    bed.ball([1.32 * sin(a), .215, 1.32 * cos(a)], [.31, .237, .33],
      i % 3 ? 0x419b52 : 0x72bf3b, [0, a, .13], 9);
  }
  // The first new flower towers above the seedlings. Successive bunches
  // spread out in pairs. Each group fills four gaps in the outside garland.
  const tall = [0,-1,1,-2,2];
  for (let j=0;j<5;j++) {
    const n=tall[j]!, k=Math.abs(n), x=n*.697, y=1.85-k*.46, z=[-.48,-.08,.36][k]!;
    const first=j*9+1;
    // The last side daisies hide the bed behind them in the frontal view.
    // Trail seven matching flower heads over the front of the hedge.
    if (j===4) for (let k=0;k<7;k++) {
      const a=(k-3)*.252;
      v.add(first+2+k,p=>bloom(p,[1.581*sin(a),.291,1.581*cos(a)],.163,
        k%2 ? 0xff78bb : 0xffd65c,lemon,6,6));
    }
    // Leave a little green rosette on the soil under each future stem.
    for(const s of sides) bed.ball([x*.62+.125*s,.491,z],[.211,.091,.092],
      s>0 ? leaf:darkLeaf,[.18,.46,s*.34]);
    v.add(first,p=>{
      curl(p,[[x*.63,.34,z],[x*.8,.66,z-.05],[x,y,z]],.06,darkLeaf,7);
      for(const s of sides) p.ball([x*.78+.19*s,.67+.05*s,z+.07],[.16,.365,.158],
        s>0 ? leaf : 0x53b747,[.42,0,-s*.89]);
      bloom(p,[x,y,z],.611-.104*k,[0xffbd17,0xff599c,0xb580ee][k]!,k?lemon:0xa44532,k?7:10,10);
    });
    const fx=n*.411, fz=.729-n*n*.052;
    v.add(first+1,p=>{
      p.ball([fx,.49,fz],[.273,.195,.276],n%2 ? leaf:darkLeaf);
      bloom(p,[fx,.692,fz],.215,n%2?0xff6664:custard,lemon,6,7);
    });
    for (let i=0;i<4;i++) {
      const index = 4*j+i;
      const a = (index%2 ? -1:1) * (Math.floor(index/2)+.5) * .154;
      v.add(first+2+i*2,p=>bloom(p,[1.386*sin(a),.459,1.386*cos(a)],.119,
        [0xffd249,0xff649c,custard,0xebb9ff][index%4]!,lemon,5,6));
    }
    // Raise a second ring behind the hedge. Smaller buds have their own
    // leaves and stalk, including when seen from the back of the map.
    for(let i=0;i<3;i++) {
      const a=(i===1 ? -1 : 1)*(j+.5)*.229;
      const bx=i===2 ? n*.32 : 1.065*sin(a), bz=i===2 ? .173 : 1.079*cos(a);
      const by=i===2 ? .836-.036*k : .513+.025*sin(5*a);
      v.add(first+3+i*2,p=>{
        p.ball([bx,(.356+by)/2,bz],[.063,(by-.337)/2,.058],darkLeaf,undefined,6);
        p.ball([bx+.074,.451,bz],[.132,.064,.068],leaf,[.31,a,.4],6);
        bloom(p,[bx,by,bz],i===2 ? .158 : .119,i===1?0xff7b31:0xffd7de,lemon,5,5);
      });
    }
  }
  const body = new ClayBatch();
  body.ball([0, .024, -.02], [.043, .048, .202], 0x533852);
  body.ball([0, .046, -.19], [.065, .064, .063], 0x533852);
  const butterfly = body.mesh(v.group, v.mat, "Blue butterfly", false);
  const wings = sides.map(s => {
    const wing = new ClayBatch();
    wing.ball([.153 * s, .027, -.07], [.18, .058, .212], 0x249fea, [0, -.29 * s, .16 * s], 12);
    wing.ball([.12 * s, .023, .117], [.135, .053, .122], 0x7776ee, [0, .2 * s, .15 * s], 10);
    wing.ball([.203 * s, .085, -.13], [.063, .02, .071], custard);
    wing.ball([.145 * s, .072, .148], [.046, .017, .045], 0x91edff);
    return wing.mesh(butterfly, v.mat, "Hinged butterfly wing", false);
  });
  // Rest on each pink daisy, then fly across the center bloom. The
  // mirrored wing roots stay on the thorax during both folds and flaps.
  v.group.userData.tick = (t: number, attention = 0, arrival=Infinity) => {
    const a = TAU * t / 7.6;
    const x = 1 - 2 * smoothstep(-cos(a), -.8, .8);
    const arc = 1 - x * x, flight = arc + attention * (1 - arc);
    const flap = sin(TAU * 3.5 * t);
    const perch = v.fraction(x<0?10:19,arrival);
    const resting = 1.558 - .721*(1-perch)*(1-arc);
    butterfly.position.set(.697 * x, resting + .54 * arc + (.23 - .112 * arc) * attention + .041 * flight * flap,
      .053 + .277 * arc + .19 * attention);
    butterfly.rotation.set(.67 - .47 * flight, sin(a) * arc, -.12 * x * flight);
    const fold = .22 + .21 * flight + (.06 + .45 * flight) * flap;
    wings[0]!.rotation.z = -fold;
    wings[1]!.rotation.z = fold;
  };
}

function road(v: Village) {
  const bank = new ClayBatch(), bridge = v.fixed;
  v.shade(0, 0, 1.65, 1.89);
  bank.ball([0, -.032, 0], [1.09, .143, 1.82], 0xd0a65c, [0, .06, 0], 24);
  bank.ball([0, .036, 0], [.954, .103, 1.723], 0x44cbee, [0, .06, 0], 24);
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      bank.ball([s * (.78 - .091 * i), .119, 1.014 + i * .157], [.195, .129, .167],
        i % 2 ? 0xa4b4af : 0x899597, [0, .231 * i, .12], 9);
    }
    bank.ball([s * .206, .135, 1.2 + .138 * s], [.188, .021, .047], 0xc5ffff);
    for (let i = 0; i < 3; i++) {
      const x = s * (1.37 + .144 * i), z = s * (.165 * i * i - .12);
      bank.pad([x, .036, z], [.402, .164, .47], .147, i % 2 ? 0xf6d5ad : 0xd5bcac, [0, i * .19, -.059], true);
    }
  }
  // Bend a single thick slab and its stone courses along the same arch.
  // Multiple samples along the rolled edge keep the underside clear
  // of the stream while both feet settle into the banks.
  bridge.pad([0, 0, 0], [2.62, .29, 1.086], .084, 0x93645c, undefined, true);
  const height = (x:number) => .59-.313*x*x;
  const arch=(p:ClayBatch,first=0)=>{
    for(let i=first;i<p.xyz.length;i+=3) p.xyz[i+1]=p.xyz[i+1]!+height(p.xyz[i]!);
  };
  arch(bridge);
  // Work from bank to bank. A run of rail can only be fitted after
  // both its posts stand, and every paver follows the arch below it.
  const path:number[]=[];
  let step=0;
  for(let i=-4;i<=4;i++) {
    const x=i*.288;
    path.push(step+1);
    for(const j of [0,1,-1]) {
      v.add(++step,p=>{
        const start=p.xyz.length;
        p.pad([x,.157,j*.35],[.286,.117,.345],.047,
          j===0 ? (i%2?0xffde93:0xffedc3) : (i%2?0xf2ab76:0xffce98));
        arch(p,start);
      });
    }
    if(i%2) continue;
    const foot=i*.2915;
    for(const s of sides) v.add(++step,p=>{
      const at=(h:number):Point=>[foot,height(foot)+h,s*.557];
      p.pad(at(.391),[.124,.81,.143],.047,0xdb3f32);
      p.ball(at(.795),[.096,.093,.097],lemon,[0,0,0],9);
      p.pad(at(.145),[.165,.162,.166],.036,0x9d3e29);
    });
    if(i===-4) continue;
    for(const s of sides) v.add(++step,p=>{
      for(const h of [.388,.682]) {
        const span:Point[]=[];
        for(let j=0;j<=5;j++) {
          const u=foot-.583*(1-j/5);
          span.push([u,height(u)+h,s*.557]);
        }
        curl(p,span,h>.5?.074:.045,h>.5?0xf35539:0xe77a2f,8);
      }
    });
  }
  bank.mesh(v.group, v.mat, "Pebble stream and turning flagstones", false);
  v.tree(-1.114, -.993, 1.696);
  v.tuft(-1.205, .91, .364, custard);
  v.tuft(1.02, 1.04, .298, 0xff7199);
  v.tuft(.846, -1.13, .339);
  v.group.rotation.y = .341;
  v.group.scale.set(.923, 1.025, .923);

  const duck = new ClayBatch();
  duck.ball([0, .273, -.03], [.243, .228, .292], lemon, [0, 0, 0], 12);
  duck.ball([0, .317, -.246], [.13, .11, .16], 0xffd944, [.65, 0, 0]);
  duck.ball([0, .543, .096], [.246, .23, .219], 0xffdc45, [0, 0, 0], 14);
  duck.ball([0, .493, .316], [.136, .055, .119], 0xff7525, [.08, 0, 0], 10);
  for (const s of sides) {
    duck.ball([.096 * s, .046, .037], [.087, .051, .136], 0xf57827);
    duck.ball([.203 * s, .301, -.063], [.085, .116, .185], 0xffed8d, [.26, 0, 0], 9);
    duck.ball([.144 * s, .579, .262], [.041, .048, .041], 0x472838);
  }
  const duckling = duck.mesh(v.group, v.mat, "Duckling crossing the bridge", false);
  // The resting pose should leave the freshly laid central stones visible,
  // including on a still map where the duck will never hop out of the way.
  const phase = v.done >= path[3]! && v.done < path[6]! ? 4.43 : 1.96;
  v.group.userData.tick = (t: number, attention = 0, arrival=Infinity) => {
    // Three hops up, look over the parapet, three hops down, turn around.
    // Keep the feet on the stone tangent and carry the turn through zero.
    const cycle = (t + phase) % 9.6, leg = cycle % 4.8, dir = cycle < 4.8 ? 1 : -1;
    const stride = clamp(leg / .52, 0, 3) + clamp((leg - 2.4) / .52, 0, 3);
    const step = Math.floor(stride), p = stride - step;
    const x = dir * .384 * (step - 3 + smoothstep(p, 0, 1));
    const hop = 4 * p * (1 - p);
    const pause = smoothstep(leg, 1.31, 1.79) - smoothstep(leg, 2.16, 2.56);
    const turn = smoothstep(leg, 0, .32) - smoothstep(leg, 4.09, 4.62);
    const look = pause + attention * (1 - pause);
    const lift = (.19 + attention * .09) * hop;
    const underfoot = path[Math.round(x/.288)+4]!;
    const landing = .145 + .071*v.fraction(underfoot,arrival);
    duckling.position.set(x, landing + height(x) + lift, -.042 * pause + .022 * attention);
    duckling.rotation.set(.11 * pause - .19 * attention,
      dir * TAU / 4 * turn * (1 - look), Math.atan(-.626 * x) * (1 - .86 * hop), "ZXY");
    duckling.scale.y = 1 + .08 * hop + .13 * attention;
  };
}

function water(v: Village) {
  const tower = v.fixed, liquid = new ClayBatch();
  const x = -.587, z = -.454;
  v.shade(x, z, 1.196, 1.09);
  for (const dx of sides) for (const dz of sides) {
    const foot: Point = [x + .463 * dx, .114, z + .463 * dz];
    tower.pad(foot, [.316, .242, .316], .068, 0x94a69c);
    tower.pad([x + dx * .402, .604, z + dz * .402], [.155, 1.12, .155], .054, wood, [-.144 * dz, 0, .144 * dx]);
  }
  for (const s of sides) {
    tower.pad([x, .598, z + .486 * s], [.11, 1.148, .101], .035, oak, [0, 0, .865 * s]);
    tower.pad([x + .487 * s, .598, z], [.107, 1.148, .116], .04, oak, [.863 * s, 0, 0]);
  }
  tower.pad([x, 1.045, z], [1.31, .192, 1.277], .162, bark);
  tower.turn([x, 0, z], 0x1ea2de, [[1.04, 0, .55], [1.06, .56, .67], [1.143, .66, .81],
    [1.429, .69, .95], [1.897, .693, 1], [2, .63, 1], [2.052, 0, .84]], 26);
  for (const h of [1.21, 1.916])
    tower.turn([x, h, z], custard, [[-.06, 0, .52], [-.055, .708, .86], [-.022, .742, 1],
      [.021, .742, 1], [.064, .708, 1], [.06, 0, .8]], 26);
  tower.turn([x, 1.94, z], 0xf7503d, [[0, 0, .52], [.001, .711, .71], [.06, .849, .79],
    [.129, .816, .99], [.406, .313, 1], [.46, .119, 1], [.477, 0, 1]], 30);
  tower.ball([x, 2.432, z], [.089, .114, .089], lemon, [0, 0, 0], 12);
  // A raised porcelain droplet, gently squashed onto the front of the tower.
  const from = tower.xyz.length;
  tower.turn([x, 1.524, z + .675], 0xecffff, [[-.179, 0, .72], [-.14, .123, .9], [-.039, .174, 1],
    [.051, .144, 1], [.163, .069, 1], [.288, 0, 1]], 14);
  for (let i = from + 2; i < tower.xyz.length; i += 3)
    tower.xyz[i] = z + .68 + (tower.xyz[i]! - (z + .675)) * .316;
  const px = .704, pz = .427;
  v.shade(px, pz, 1.288, 1.19);
  tower.turn([px, 0, pz], 0xf6a552, [[-.03, 0, .52], [0, .762, .68], [.199, .876, .96],
    [.245, .937, 1], [.316, .936, 1], [.355, .833, 1], [.274, .741, .72], [.175, 0, .61]], 26);
  liquid.ball([px, .251, pz], [.837, .083, .837], 0x3cd2f2, [0, 0, 0], 24);
  curl(tower, [[-.15, 1.413, -.099], [.157, 1.414, .056], [.57, 1.414, .261],
    [px, 1.31, pz], [px, 1.079, pz]], .111, 0xffbd44, 18, 12);
  tower.turn([px, 1.036, pz], 0xd5772b, [[0, 0, .58], [.012, .151, .79], [.109, .144, 1], [.123, 0, .83]], 14);
  liquid.turn([px, .318, pz], 0x68ebff, [[0, 0, .72], [.004, .188, .87], [.182, .117, 1],
    [.519, .093, 1], [.77, .108, 1], [.8, 0, .86]], 14);
  for (let i = 0; i < 12; i++) {
    const a = TAU * i / 12;
    liquid.ball([px + .189 * sin(a), .37, pz + .189 * cos(a)], [.098, i % 2 ? .108 : .068, .081], 0xe0ffff);
  }
  const foam = new ClayBatch();
  for (const s of sides) {
    const path: Point[] = [];
    for (let j = 0; j < 6; j++) {
      const a = .35 + j * .389;
      path.push([s * .534 * sin(a), 0, s * .534 * cos(a)]);
    }
    curl(foam, path, .024, 0xcaffff);
  }
  liquid.mesh(v.group, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .26 }), "Well water", false);
  const ring = foam.mesh(v.group, v.mat, "Ripples from falling spray", false);
  const spray = new ClayBatch();
  for (let j = 0; j < 9; j++) {
    const a = TAU * j / 9;
    spray.ball([sin(a) * .31, .075 * sin(a * 5), cos(a) * .31], [.047, .076, .046],
      j % 2 ? 0x73e8ff : 0xe0ffff, [.43, a, 0]);
  }
  const splash = spray.mesh(v.group, v.mat, "Splash", false);
  const suds = new ClayBatch();
  for (const [dx, dy, r] of [[0, 0, .194], [.198, -.21, .101], [-.11, -.315, .072]] as const) {
    suds.ball([dx, dy, 0], [r, r, r], 0x4edaff, [0, 0, 0], 12);
    suds.ball([dx - .38 * r, dy + .81 * r, .41 * r], [.269 * r, .139 * r, .22 * r],
      0xf8ffff, [.41, 0, .42], 9);
  }
  const bubbles = suds.mesh(v.group, new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, opacity: .81, depthWrite: false, roughness: .18,
  }), "Bubbles escaping from the trough", false);
  v.group.userData.tick = (t: number, attention = 0) => {
    // Two big spurts, then a quiet trickle. Drops follow an arc, then
    // their ripple spreads down the curved surface of the water.
    const cycle = (t + .32) % 6;
    const beat = cycle % 1.2, p = clamp(beat / .72, 0, 1);
    const pulse = cycle < 1.2 ? .76 : cycle < 2.4 ? 1 : .26;
    const force = pulse + (1.38 - pulse) * attention;
    const radius = .17 + .27 * p;
    const arc = 4 * p * (1 - p);
    splash.position.set(px, .163 + arc * (.23 + .38 * force), pz);
    splash.rotation.y = .74 * t;
    splash.scale.set(radius / .31, .01 + arc * (.43 + .67 * force), radius / .31);
    splash.visible = p < 1;
    const ripple = smoothstep(beat, .56, 1.18), r = .376 + .361 * ripple;
    ring.position.set(px, .251 + .083 * Math.sqrt(1 - (r / .837) ** 2) - .05 * (1 - smoothstep(beat, .4, .59) + ripple), pz);
    ring.rotation.y = -.45 * t;
    ring.scale.set(r / .534, .68 + .42 * force, r / .534);
    // Foam comes loose on the splash and drifts clear of the spout.
    const age = ((t + .06) % 2.4) / 2.4;
    const size = smoothstep(age, 0, .14) - smoothstep(age, .73, .79);
    bubbles.visible = size > 0;
    bubbles.position.set(px + .29 + .61 * age + .1 * sin(8 * age),
      .386 + (1.76 + .55 * attention) * age, pz + .21 * cos(7 * age));
    bubbles.rotation.y = .67 * sin(7 * age);
    bubbles.scale.setScalar(.001 + size * (.84 + .38 * attention + .46 * age));
  };
  // The two banks are fed in turn. First darken the little furrow
  // and fill its end with water, then grow leaves and a bright fruit.
  const patches:Point[]=[];
  for(let row=0;row<3;row++) for(let col=0;col<3;col++) {
    patches.push([-.415-col*.367+.137*row,0,.425+row*.351]);
  }
  for(let row=0;row<2;row++) for(let col=0;col<3;col++) {
    if (row===1 && col===0) patches.push([-1.431,0,.768]);
    else patches.push([.546+col*.371-.054*row,0,-.693-row*.361]);
  }
  patches.forEach(([cx,,cz],i)=>{
    const order=i<6 ? 2*i : i<9 ? 6+i : 2*(i-9)+1;
    const first=order*3+1;
    const color=[0xff6346,0xffce3a,0xff89bd][i%3]!;
    v.add(first,p=>{
      p.pad([cx,.043,cz],[.357,.119,.322],.095,0xb76839);
      p.pad([cx,.09,cz],[.349,.053,.102],.04,0x49c4ec);
      p.ball([cx-.081,.117,cz],[.055,.011,.019],0xc4ffff,undefined,6);
    });
    v.add(first+1,p=>{
      p.ball([cx,.154,cz],[.033,.098,.032],darkLeaf,undefined,6);
      for(const s of sides) p.ball([cx+s*.083,.196,cz],[.106,.046,.085],
        s>0?leaf:darkLeaf,[0,.19*s,.61*s],7);
    });
    v.add(first+2,p=>{
      const cy=.322+.031*sin(i);
      p.ball([cx,cy,cz],[.133,.141,.13],color,undefined,9);
      p.ball([cx-.046,cy+.103,cz+.062],[.029,.027,.033],custard,undefined,6);
      p.ball([cx,cy+.136,cz],[.027,.047,.023],darkLeaf,[0,0,.24],6);
    });
  });
  v.tuft(-1.43, .163, .311);
  v.tuft(1.482, -.456, .255, lemon);
  v.tuft(.404, 1.375, .244);
}

function share(v: Village) {
  const border = v.fixed, crops = [new ClayBatch(), new ClayBatch(), new ClayBatch()];
  v.shade(0, .17, 2.02, 1.658);
  border.pad([0, .064, .13], [3.14, .182, 2.534], .243, wood, [0, 0, 0], true);
  border.pad([0, .142, .13], [3.16, .143, 2.55], .196, oak);
  // Eight pumpkins take the left half. Each quarter on the right holds
  // four plants. The horizontal divider ends inside the central timber.
  for (const s of sides) {
    border.pad([s * .758, .218, .13], [1.396, .089, 2.308], .131, 0x894630);
    for (let j = 0; j < 4; j++) {
      const z = .13 + (j - 1.5) * .555;
      border.pad([s * .758, .25, z], [1.322, .092, .516], .122, j % 2 ? 0xaf663d : 0xbf7549);
      for (let k = 0; k < 2; k++) {
        const x = s * .758 + (k - .5) * .651;
        const produce = crops[s < 0 ? 0 : j < 2 ? 1 : 2]!;
        border.ball([x, .296, z], [.255, .026, .198], 0x713e25);
        // A pair straddles the divider. Every eighth addition ties one
        // more pennant to the cord, leaving the fractions easy to see.
        const pair=((3-j)*2+k)*5;
        const slot=(n:number)=>pair+n+Math.floor((pair+n-1)/8);
        produce.ball([x,.325,z],[.064,.053,.052],0x80b739,undefined,6);
        v.add(slot(s<0 ? 1 : 2),p=>{
          for(const d of sides) p.ball([x+d*.143,.379,z+.026*d],[.158,.06,.094],
            d>0 ? leaf : darkLeaf,[.27,.13,d*.38],8);
        },produce);
        if (s < 0) {
          v.add(slot(3),p=>{
            for (let b = 0; b < 6; b++) {
              const a = b * TAU / 6 + .2 * j;
              p.ball([x + .099 * sin(a), .475, z + .099 * cos(a)], [.126, .217, .151],
                b % 2 ? 0xff9220 : 0xffab21, [0, a, 0], 7);
            }
            p.ball([x, .69, z], [.051, .093, .056], darkLeaf, [0, 0, .32]);
          },produce);
          v.add(slot(5),p=>{
            p.ball([x+.114,.738,z],[.153,.048,.089],leaf,[0,.15,.21]);
            p.ball([x-.092,.742,z],[.129,.043,.092],darkLeaf,[0,-.45,-.3]);
          },produce);
        } else {
          v.add(slot(4),p=>{
            const purple = j < 2;
            p.ball([x, .51, z], [.219, purple ? .3 : .225, .206], purple ? 0x8c49c9 : 0xe6393a,
              [0, 0, (k - .5) * .491], 11);
            for (let b = 0; b < 5; b++) {
              const a = b * TAU / 5;
              p.ball([x + .075 * sin(a) - (k - .5) * .117, purple ? .786 : .726, z + .075 * cos(a)],
                [.055, .047, .117], b % 2 ? leaf : darkLeaf, [.267, a, 0], 6);
            }
          },produce);
        }
      }
    }
  }
  border.pad([.73, .295, .13], [1.51, .122, .101], .034, oak);
  border.pad([0, .295, .13], [.131, .13, 2.37], .057, oak);
  for (const s of sides) border.pad([s * .839, .857, -1.09], [.091, 1.72, .103], .036, wood);
  curl(border, [[-.839, 1.652, -1.09], [0, 1.41, -1.09], [.839, 1.652, -1.09]], .028, custard);
  for (let i = -2; i <= 2; i++) {
    const x = .314 * i, y = 1.43 + .351 * x * x;
    v.add([36,18,9,27,45][i+2]!,p=>p.turn([x, y, -1.09], [berry, lemon, 0x51a7e4, lemon, berry][2 + i]!,
      [[-.328, 0, .73],[-.015, .153, 1], [.008, .136, 1], [.01, 0, .93]], 4, [0, 0, .615 * x]));
  }
  const beds = crops.map((crop,i)=>v.pack(crop,
    ["Half of pumpkins", "Quarter of eggplants", "Quarter of tomatoes"][i]!));
  v.group.userData.tick = (t: number, attention = 0) => {
    // A half jumps first, answered by two quarters. Pin squash and
    // stretch to the soil so all sixteen planting holes stay put.
    const cycle = (t + 3.41) % 6.4;
    for (let i = 0; i < beds.length; i++) {
      const bed = beds[i]!;
      const beat = cycle - i * .72;
      const p = clamp((beat - .17) / .5, 0, 1), leap = 4 * p * (1 - p);
      const crouch = smoothstep(beat, 0, .12) - smoothstep(beat, .12, .22);
      const settle = smoothstep(beat, .6, .7) - smoothstep(beat, .7, .91);
      const grow = .25 * attention * (1 + .22 * sin(5 * t - i * 1.5));
      bed.scale.y = 1 + grow + .13 * leap - .21 * crouch - .16 * settle;
      bed.position.y = .296 * (1 - bed.scale.y) + (.26 + .089 * attention) * leap;
    }
  };
  v.tuft(-1.545, .87, .292, custard);
  v.tuft(1.534, -.839, .354, lemon);
  v.group.rotation.y = -.134;
  v.group.scale.set(.953, 1.06, .953);
}

function crate(p: ClayBatch, x: number, y: number, z: number, a: number, open = false) {
  const pos = (u: number, h: number, d: number): Point => [x + u * cos(a) + d * sin(a), y + h, z - u * sin(a) + d * cos(a)];
  const wall = open ? .37 : .48;
  p.pad(pos(0, wall / 2, 0), [.56, wall, .53], .047, 0xc67934, [0, a, 0]);
  p.pad(pos(0, .037, 0), [.614, .093, .594], .039, oak, [0, a, 0]);
  if (open) p.pad(pos(0, .372, 0), [.54, .018, .514], .026, 0x713b32, [0, a, 0]);
  else p.pad(pos(0, .443, 0), [.614, .093, .594], .039, oak, [0, a, 0]);
  for (const s of sides) {
    p.pad(pos(.233 * s, .241, .27), [.081, .47, .055], .021, 0xffd885, [0, a, 0]);
    p.pad(pos(0, .235, .271), [.537, .059, .049], .021, 0xffda83, [0, a, s * .68]);
    if (open) {
      p.pad(pos(.27 * s, .417, 0), [.074, .146, .58], .029, oak, [0, a, 0]);
      p.pad(pos(0, .417, .26 * s), [.501, .146, .074], .027, oak, [0, a, 0]);
    } else p.pad(pos(.131 * s, .484, 0), [.205, .044, .51], .021, 0xffb96a, [0, a, 0]);
  }
}

function rabbitCrate(v: Village, x: number, y: number, z: number, yaw: number) {
  crate(v.fixed, x, y, z, yaw, true);
  const box = new THREE.Group();
  box.position.set(x, y + .49, z);
  box.rotation.y = yaw;
  v.group.add(box);
  const planks = new ClayBatch();
  planks.pad([0, .022, .277], [.598, .057, .573], .046, wood);
  for (let i = -1; i <= 1; i++)
    planks.pad([i * .19, .051, .277], [.184, .034, .55], .016, oak);
  const lid = planks.mesh(box, v.mat, "Hinged crate lid", false);
  lid.position.z = -.277;
  const fur = new ClayBatch();
  const cream = 0xfff6e3;
  fur.ball([0, -.091, .021], [.164, .172, .16], cream);
  fur.ball([0, .085, .016], [.217, .195, .186], cream, [0, 0, 0], 14);
  for (const s of sides) {
    const tilt: Point = [0, 0, -.198 * s];
    fur.ball([s * .101, .341, -.014], [.074, .197, .067], cream, tilt, 10);
    fur.ball([s * .11, .36, .028], [.044, .132, .032], 0xff8e92, tilt, 9);
    fur.ball([s * .093, .139, .174], [.029, .034, .026], 0x49273d);
    fur.ball([s * .089, -.068, .129], [.061, .061, .056], cream);
  }
  fur.ball([0, .078, .198], [.034, .024, .023], berry);
  const bunny = fur.mesh(box, v.mat, "Rabbit peeking out of a crate", false);
  v.group.userData.tick = (t: number, attention = 0) => {
    const beat = (t + 1.34) % 7.22;
    const opening = smoothstep(beat, .1, .54) - smoothstep(beat, 2.67, 3.1);
    const peek = smoothstep(beat, .49, .91) - smoothstep(beat, 2.24, 2.64);
    // Give the lid a head start, even if focus changes mid-cycle.
    const raised = Math.max(opening, smoothstep(attention, 0, .51));
    const up = Math.max(peek, smoothstep(attention, .45, 1));
    const glance = smoothstep(beat, .99, 1.34) - smoothstep(beat, 1.72, 2.08);
    lid.rotation.x = -1.79 * raised;
    bunny.visible = up > 0;
    bunny.position.y = -.44 + .514 * up;
    bunny.scale.y = .63 + .37 * up;
    bunny.rotation.set(-.17 * attention * up, up * (.53 * glance + .32 * attention), 0);
  };
}

function barn(v: Village) {
  const shed = v.fixed;
  const cx = -.26, cz = -.319;
  v.shade(cx, cz, 1.858, 1.54);
  shed.pad([cx, .094, cz], [2.11, .236, 1.821], .128, 0x925144);
  shed.pad([cx, .641, cz], [1.972, 1.111, 1.676], .082, 0xbb333d);
  // Extrude the wall through the entire loft. The shoulder of the
  // gambrel falls under the seam of the two slopes on each side.
  const outline = new THREE.Shape();
  outline.moveTo(-.984, 1.038);
  outline.lineTo(.984, 1.038);
  outline.lineTo(.984, 1.181);
  outline.lineTo(.693, 1.676);
  outline.lineTo(0, 2.048);
  outline.lineTo(-.693, 1.676);
  outline.lineTo(-.984, 1.181);
  outline.closePath();
  const loft = new THREE.ExtrudeGeometry(outline, {
    depth: 1.629, bevelSize: .018, bevelThickness: .025, bevelSegments: 2,
  });
  const vertices = loft.getAttribute("position"), red = new THREE.Color(0xe54841);
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
    const shade = 1 - .16 * (y - 1);
    shed.indices.push(shed.xyz.length / 3);
    shed.xyz.push(x + cx, y, z + cz - .8145);
    shed.rgb.push(red.r * shade, red.g * shade, red.b * shade);
    shed.uv.push(x, y);
  }
  loft.dispose();
  for (const s of sides) {
    for (let k = -3; k <= 3; k++) {
      shed.pad([cx + .983 * s, .665, cz + .229 * k], [.064, .971, .221], .026,
        k % 2 ? 0xf26241 : 0xe54b3d);
    }
    for (let k = -4; k <= 4; k++) {
      shed.pad([cx + k * .214, .665, cz + s * .828], [.207, .976, .065], .031,
        k % 2 ? 0xf25937 : 0xe94238);
    }
    for (const end of sides)
      shed.pad([cx + .96 * s, .68, cz + end * .815], [.131, 1.102, .132], .046, custard);
    for (const [x, y, len, a] of [[.908, 1.353, .799, 1.065], [.368, 1.862, .904, .523]] as const) {
      const tilt: Point = [0, 0, -s * a];
      shed.pad([cx + s * x, y, cz], [len, .136, 2.02], .06, 0xcc2733, tilt);
      for (let i = -3; i <= 3; i++) {
        shed.pad([cx + s * (x + .046 * sin(a)), y + .046 * cos(a), cz + .272 * i],
          [len + .025, .145, .283], .055, i % 2 ? 0xee4440 : 0xe83936, tilt);
      }
      for (const end of sides)
        shed.pad([cx + s * x, y, cz + end * 1.013], [len + .063, .149, .114], .047, custard, tilt);
    }
  }
  shed.pad([cx, 2.087, cz], [.192, .185, 2.13], .073, 0xf9633c);
  const front = cz + .893;
  shed.pad([cx, .654, front], [1.192, 1.098, .12], .046, custard);
  shed.pad([cx, .627, front + .05], [1.013, .971, .099], .035, 0x99252e);
  for (const s of sides) {
    shed.pad([cx, .624, front + .114], [1.351, .092, .071], .031, custard, [0, 0, s * .775]);
    shed.ball([cx + s * .099, .642, front + .154], [.046, .05, .045], 0x5a3d38);
  }
  shed.pad([cx, .62, front + .124], [.061, .99, .049], .024, custard);
  shed.pad([cx, 1.508, front], [.537, .38, .129], .056, custard);
  shed.pad([cx, 1.508, front + .053], [.399, .275, .097], .042, 0x64374b);
  shed.pad([cx, 1.508, front + .106], [.052, .301, .04], .016, custard);
  // Ventilated cupola and weather cap.
  shed.pad([cx, 2.125, cz - .31], [.485, .471, .459], .052, custard);
  for (let k = 0; k < 3; k++)
    shed.pad([cx, 2.141 + k * .069, cz - .079], [.306, .044, .04], .016, 0x9e633f);
  shed.turn([cx, 2.344, cz - .31], 0x3d7480, [[-.045, 0, .59], [-.033, .468, .72], [.04, .498, 1],
    [.251, .068, 1], [.276, 0, 1]], 4, [0, TAU / 8, 0]);
  shed.ball([cx, 2.611, cz - .31], [.067, .077, .067], lemon);
  // Leave room between the opening lid, the roof eave and the tree.
  crate(shed, 1.294, 0, .469, .063);
  rabbitCrate(v, 1.313, .491, .479, -.084);
  // Five consignments. The first task sets an empty produce box down;
  // the next eight fill it from the middle out, with one fruit on top.
  const dock = [
    [-1.067,.949,-.081,0xf45437],[1.058,1.121,.089,0xffbd21],[-.541,1.128,.024,0x9251d8],
    [.538,1.029,-.046,0xb6d738],[0,1.301,.041,0xf8799c],
  ] as const;
  dock.forEach(([x,z,yaw,color],j)=>{
    const start=9*j+1;
    const at=(u:number,h:number,d:number):Point=>[x+u*cos(yaw)+d*sin(yaw),h,z+d*cos(yaw)-u*sin(yaw)];
    const angle:Point=[0,yaw,0];
    v.add(start,p=>{
      p.pad(at(0,.066,0),[.504,.161,.493],.048,wood,angle);
      p.pad(at(0,.172,0),[.466,.082,.469],.023,0x7c452e,angle);
      for(const s of sides) {
        p.pad(at(.228*s,.159,0),[.042,.249,.479],.023,oak,angle);
        for(const h of [.113,.227])
          p.pad(at(0,h,.227*s),[.493,.106,.041],.024,h>.2?0xffca7a:0xe8873c,angle);
        p.ball(at(s*.189,.228,.248),[.022,.026,.013],bark,undefined,5);
      }
    });
    for(let i=0;i<8;i++) v.add(start+1+i,p=>{
      const angle=i*TAU/6+.221*j;
      const r=i===0||i===7?0:.142, u=r*cos(angle), d=r*sin(angle);
      const h=i===7 ? .532 : .318;
      p.ball(at(u,h,d),[.073,.115,.073],color,[.061,yaw,.063],8);
      p.ball(at(u-.022,h+.105,d),[.053,.021,.033],j%2?leaf:darkLeaf,[.27,.07,-.39],5);
    });
  });
  v.shade(1.18, .8, .786, .936);
  v.tree(1.137, -.799, 1.581);
  v.tuft(-1.41, .486, .386, lemon);
  v.tuft(-1.531, .017, .215, custard);
  v.group.rotation.y = -.273;
  v.group.scale.set(.955, .959, .955);
}

export function makeSecondLandmark(id: Place, progress?:LandmarkProgress): THREE.Group {
  const village = new Village(progress);
  village.group.name = id;
  switch (id) {
    case "flowers": flowers(village); break;
    case "road": road(village); break;
    case "water": water(village); break;
    case "share": share(village); break;
    case "barn": barn(village); break;
    default: throw new Error("Unknown village landmark " + id);
  }
  return village.finish(id);
}
