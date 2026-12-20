import * as T from "three";
import { ClayBatch, TAU, type Point } from "./clay-batch";
import { makeToy, setToyBlink } from "./toys";
import type { CropId } from "../game/model";
import type { DioramaModel } from "./diorama";
import type { Question } from "../game/practice";

export interface MarketLoad {
  question: Question;
  count: number;
  completed: number;
  size: number;
  solved: boolean;
}

// Keep the order of manual transfers when the stall is unmounted to
// look at the map or topic picker. Only the numeric answer is saved.
const transfers = new WeakMap<Question,CropId[]>();

// A fabric strip follows a convex canopy, then turns down and ends
// in a semicircular valance. Adjacent strips share the same seam.
function canopy(group: T.Group, wood: ClayBatch) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const strips = 11, width = 7.7 / strips, steps = 12;
  for (let i=0; i<strips; i++) {
    const shade = new T.Color(i % 2 ? 0xfff3cd : 0xed5441);
    const x0 = (i - strips / 2) * width;
    for (let k=0; k<=16; k++) {
      const angle = Math.min(k, 12) / 12 * 1.54;
      for (let j=0; j<=steps; j++) {
        const s = j / steps;
        const fold = Math.sin(s * Math.PI);
        const lip = .19 + .26 * Math.sqrt(Math.max(0, 4 * s * (1-s)));
        const hem = k <= 12 ? 0 : k === 13 ? .06 : lip - (16-k) * .021;
        const x = x0 + s * width;
        const y = 3.05 + (1.04+.043*fold) * Math.cos(angle) - hem;
        const z = -1.6 + (1.84 + .04 * fold) * Math.sin(angle) + .06*hem;
        const n = positions.length / 3;
        positions.push(x, y, z);
        const gain = (k === 15 ? .74 : k === 14 ? .91 : 1) * (.89 + .13*fold);
        colors.push(shade.r * gain, shade.g * gain, shade.b * gain);
        if (j && k) {
          const m = n-steps-1;
          indices.push(m-1, n-1, n, m-1, n, m);
        }
      }
    }
    wood.ball([x0+width*.5,2.82,.282],[.037,.037,.014],0xf4b135);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const fabric = new T.Mesh(geo, new T.MeshStandardMaterial({side:T.DoubleSide, vertexColors:true, roughness:.85}));
  fabric.castShadow = fabric.receiveShadow = true;
  group.add(fabric);
}

function wicker(batch: ClayBatch) {
  // Slightly flared handwoven willow tub. Each alternating row comes
  // forward at the upright canes and tucks back on the next pass.
  batch.turn([0,0,0],0xa65a32,[
    [0,0,.5],[.01,.72,.58],[.1,.8,.8],[.51,.93,1],[.54,.83,.86],[.12,.68,.65],[.1,0,.5],
  ],36);
  for (let row=0; row<5; row++) {
    const r = .79 + row*.032;
    const start = batch.xyz.length;
    batch.turn([0,.116+row*.096,0], row % 2 ? 0xe49845 : 0xffbd62,
      [[-.052,0,.5],[-.05,r-.03,.7],[-.037,r,.85],[.008,r+.034,1],[.043,r,.97],[.05,r-.04,.88],[.05,0,.7]],88);
    for (let v=start; v<batch.xyz.length; v+=3) {
      const x = batch.xyz[v]!, z = batch.xyz[v+2]!;
      const offset = 1 + .014 * Math.sin(11 * Math.atan2(z,x) + Math.PI*row);
      batch.xyz[v] = x*offset;
      batch.xyz[v+2] = z*offset;
    }
  }
  for (let j=0;j<22;j++) {
    const a = j*TAU/22;
    batch.ball([.86*Math.sin(a),.31,.86*Math.cos(a)],[.032,.235,.032],0xd98541,[.32,a,0]);
  }
  batch.turn([0,.55,0],0xffce77,[[-.07,0,.6],[-.06,.91,.7],[0,.982,1],[.066,.942,1],
    [.078,.87,1],[.036,.847,.87],[.025,0,.5]],36);
}

export function makeMarketModel(read: () => MarketLoad, change: (delta:number) => void): DioramaModel {
  const group = new T.Group(), wood = new ClayBatch();
  const clay = new T.MeshStandardMaterial({vertexColors:true, roughness:.71});
  const enamel = new T.MeshStandardMaterial({vertexColors:true, roughness:.28, metalness:.09});
  const coral = 0xf65440, butter = 0xffdc7e, teal = 0x139887;
  const soffit = new T.Group(), trim = new ClayBatch();
  canopy(soffit,trim);
  trim.mesh(soffit,clay,"awning studs");
  soffit.position.y = .58;
  group.add(soffit);
  wood.pad([0,-.17,-.05],[8.48,.34,4.23],.87,0x8bbd51, [0,0,0],true);
  wood.pad([0,-.02,.23],[7.91,.14,3.32],.71,0xf7d58a);
  for (let k=0;k<13;k++) {
    const x = (k-6)*.54;
    wood.pad([x,.48,-.02],[.544,.91,1.83],.074,k%2?0xe59549:0xf4ad57);
    wood.ball([x,.72,.898],[.036,.038,.025],0xba6f3f);
  }
  wood.pad([0,.18,.02],[7.18,.2,1.92],.11,0x99552b);
  wood.pad([0,.885,0],[7.33,.19,2.07],.13,0x9e542e);
  for(let k=0;k<4;k++) wood.pad([0,1,(k-1.5)*.547],[7.45,.17,.548],.065,
    k%2?0xffca70:0xf7b660,[0,0,0],true);
  const lanterns:{hook:T.Group;charm:T.Mesh;sign:number}[]=[];
  for (const sign of [-1,1]) {
    const x = 3.37*sign;
    wood.pad([x,2.61,-.83],[.215,3.59,.25],.08,0xb56837);
    wood.pad([x,3.449,-.395],[.13,1.145,.15],.05,0xf6aa50,[.975,0,0]);
    wood.pad([x,4.282,-1.166],[.15,1.044,.15],.054,0xd18749,[-.915,0,0]);
    wood.ball([x,3.7,.098],[.07,.07,.027],butter);
    for (const y of [1.42,3.57]) wood.pad([x,y,-.83],[.27,.095,.31],.087,butter);
    // Each kitten lantern swings from a fixed hook. Its tail bell hangs
    // from a second joint, so the bell catches up just after the lantern.
    const hook = new T.Group(), lamp = new ClayBatch(), bell = new ClayBatch();
    hook.position.set(3.27*sign,3.63,-.14);
    group.add(hook);
    lamp.turn([0,-1.14,0],0x825346,[[0,0,1],[0,.022,1],[1.14,.022,1],[1.14,0,1]],8);
    const fur = sign<0 ? 0xffc040 : 0xffac70;
    lamp.ball([0,-1.34,0],[.274,.293,.265],fur,[0,0,0],16);
    for (const s of [-1,1]) {
      lamp.ball([.16*s,-1.137,.033],[.082,.148,.099],fur,[0,0,-s*.47],10);
      lamp.ball([.16*s,-1.127,.091],[.051,.1,.05],0xed7956,[0,0,-s*.47],10);
      lamp.ball([s*.101,-1.299,.231],[.027,.041,.029],0x4d3033);
      lamp.ball([s*.146,-1.37,.213],[.048,.026,.022],0xff8060);
      lamp.ball([s*.047,-1.397,.249],[.061,.054,.027],0xfff0cc);
    }
    lamp.ball([0,-1.36,.278],[.033,.023,.012],0x744037);
    for (const y of [-1.59,-1.088]) lamp.turn([0,y,0],teal,
      [[-.08,0,.8],[-.05,.14,.7],[0,.17,.9],[.06,.135,1],[.07,0,1]],14);
    lamp.mesh(hook,clay,"Kitten lantern",false);
    bell.ball([0,-.08,0],[.082,.091,.082],0xffcb37);
    bell.ball([0,-.189,0],[.036,.086,.036],coral);
    const charm=bell.mesh(hook,enamel,"Tassel",false);
    charm.position.y=-1.65;
    lanterns.push({hook,charm,sign});
    // Pots at each corner, stems and petals planted into their soil.
    const px = 3.52*sign;
    wood.turn([px,.05,1.12],0xd96947,[[0,0,.5],[.01,.235,.74],[.45,.334,.88],
      [.46,.375,.76],[.556,.38,1],[.56,.303,.86],[.51,0,.55]],20);
    for (let j=0; j<6; j++) {
      const a = j*2.4;
      const xx = px+.23*Math.sin(a), zz = 1.12+.2*Math.cos(a);
      wood.ball([xx,.79,zz],[.105,.33,.057],j%2?0x4ea560:0x8ac433,[.69,a,0],10);
      if (j%2) continue;
      for (let p=0;p<5;p++) {
        const b = p*TAU/5;
        wood.ball([xx+.09*Math.sin(b),1.012+.09*Math.cos(b),zz],[.071,.097,.046],
          j===2?0xf86478:0xfffbde,[0,0,-b]);
      }
      wood.ball([xx,1.012,zz+.026],[.072,.069,.049],0xffb622);
    }
  }
  wood.pad([0,4.59,-1.55],[7.57,.17,.16],.074,0x9b5434);
  wood.pad([0,3.70,.008],[7.47,.18,.19],.078,0xa25e31);
  wood.pad([0,3.57,-.82],[7.1,.17,.2],.068,0xae632e);
  wood.mesh(group,clay,"stall");

  const scale = new T.Group(), metal = new ClayBatch();
  scale.position.set(0,1.087,.23);
  scale.userData.change = -1;
  group.add(scale);
  metal.pad([0,.083,0],[1.48,.18,1.21],.21,0x11766c);
  metal.turn([0,.124,0],teal,[[0,0,.69],[.025,.64,.71],[.16,.585,.9],[.52,.402,1],[.67,.38,1],[.71,0,1]],28);
  metal.turn([0,.803,0],0xffda8c,[[0,0,.63],[.02,.24,.74],[.19,.24,1],[.21,0,1]],24);
  const face:Point = [1.32,0,0];
  metal.turn([0,.517,.478],0x104f57,[[-.16,0,.79],[-.15,.466,.79],[-.07,.493,.85],[.076,.485,1],[.1,0,1]],48,face);
  metal.turn([0,.542,.573],0xfff8db,[[-.01,0,.65],[0,.44,.74],[.036,.432,1],[.037,0,1]],48,face);
  for(let j=-10; j<=10; j++) {
    const a=j*.21;
    const y=.356*Math.cos(a);
    metal.pad([.356*Math.sin(a),.557+y*.97,.624-y*.248],[j%5?.02:.04,j%5?.047:.09,.027],.008,
      j===10?coral:0x26635d,[-.25,0,-a]);
  }
  metal.mesh(scale,enamel,"scale");
  const pointer = new ClayBatch();
  pointer.ball([0,.146,0],[.035,.183,.014],coral);
  pointer.ball([0,0,.014],[.071,.071,.036],0xef7141);
  const hand = pointer.mesh(scale,enamel,"pointer");
  hand.position.set(0,.562,.642);
  hand.rotation.order = "XZY";
  hand.rotation.x = -.25;
  const pan = new ClayBatch();
  pan.turn([0,0,0],0x91d4c4,[[-.14,0,.6],[-.11,.408,.74],[.02,.84,.9],[.085,.865,1],
    [.13,.837,1],[.138,.766,1],[.065,.68,.87],[.03,0,.6]],40);
  const dish = pan.mesh(scale,enamel,"weighing pan");
  dish.position.y = 1;
  const baskets = [-1,1].map(side => {
    const tray = new T.Group(), body = new ClayBatch();
    wicker(body);
    body.mesh(tray,clay,"willow");
    tray.position.set(side*2.016,1.083,.092);
    tray.userData.change = 1;
    group.add(tray);
    return tray;
  });
  const templates = new T.Group();
  templates.visible = false;
  group.add(templates);
  const toys = new Map<CropId,T.Group>();
  function goods(crop:CropId, parent:T.Object3D, p:Point, s:number, tilt:number) {
    let toy = toys.get(crop);
    if (!toy) {
      toy = makeToy(crop,4);
      toys.set(crop,toy);
      templates.add(toy);
    }
    const item = toy.clone();
    item.scale.setScalar(s);
    item.position.set(...p);
    item.rotation.set(-.09,tilt*.51,tilt);
    parent.add(item);
    return item;
  }

  const bundles = new ClayBatch();
  bundles.pad([0,.51,.943],[.67,.5,.11],.08,0x97532d);
  bundles.pad([0,.53,1.003],[.585,.433,.065],.06,0xffedc6);
  const token = bundles.mesh(templates,clay,"delivery tag");
  const seal = new ClayBatch();
  seal.star([0,.53,1.065],.207,0xffa414);
  const mark = seal.mesh(templates,enamel,"packed");
  // A gold-tied sack represents ten. The scale shows the exact total
  // while a tray full of ones rolls over to the next bag.
  const sack = new ClayBatch();
  sack.turn([0,0,0],0xffb851,[[0,0,.7],[0,.10,.7],[.05,.142,.8],[.16,.15,1],
    [.23,.11,1],[.266,.055,.8],[.30,.094,.9],[.327,.113,1],[.334,0,1]],12);
  sack.ball([0,.268,0],[.084,.025,.084],coral);
  sack.pad([0,.14,.144],[.045,.125,.033],.012,0x63482c);
  sack.ball([.079,.14,.127],[.05,.07,.022],0x63482c);
  sack.ball([.075,.14,.143],[.022,.043,.018],0xffc554);
  const ten = sack.mesh(templates,clay,"ten");
  const bill = new T.Group();
  group.add(bill);
  const stack = new T.Group();
  dish.add(stack);
  const trays = baskets.map(b => { const g = new T.Group(); b.add(g); return g; });
  let last: Question | undefined, delivered = -1, picked = -1, previousCount = -1;
  let settled = false, dialMax = 10, finiteStock = false;
  let loose: CropId[] = [];
  let trigger = -1, now = 0, lifted = 0, served = -10;
  const landing = new T.Vector3();
  let hero: T.Group | undefined;
  function update() {
    const order = read(), q = order.question;
    const reset = q !== last;
    if (reset || order.completed !== delivered) {
      bill.clear();
      for(let i=0; i<order.size; i++) {
        const x = (i-(order.size-1)/2)*.88;
        const plate = token.clone();
        plate.position.x = x;
        bill.add(plate);
        if (i < order.completed) {
          const stamp = mark.clone();
          stamp.position.x = x;
          bill.add(stamp);
        }
      }
      if (!reset && delivered<order.completed) served = now;
      delivered = order.completed;
    }
    if (reset) {
      dialMax = Math.max(10,Math.ceil(Math.max(...q.choices) / 10) * 10);
      finiteStock = !!q.second && !q.first && q.a<=9 && q.b<=9;
      trays.forEach((tray, side) => {
        tray.clear();
        const crop = (side && q.second) || q.crop || "carrot";
        baskets[side]!.userData.crop = crop;
        const n = finiteStock ? (side?q.b:q.a) : 5;
        const ring = n<=4 ? n : n<=6 ? n-1 : 6;
        const s = n>6 ? .386 : n>5 ? .434 : .496;
        for (let k=0; k<ring; k++) {
          const a = k * TAU/ring + (ring%2 ? 0 : Math.PI/ring);
          const r = ring===1 ? 0 : ring<4 ? .39 : .523;
          const toy = goods(crop,tray,[r*Math.sin(a),.51,r*Math.cos(a)],s,.28*Math.sin(a));
          if (k===0 && side===0) hero = toy;
        }
        for (let k=ring; k<n; k++) {
          const x = k-ring-(n-ring-1)/2;
          goods(crop,tray,[x*.478,.827,-.15],s,-.19*x);
        }
      });
      last = q;
    }
    if (reset || picked !== order.count || settled !== order.solved) {
      if (reset) {
        loose = transfers.get(q) ?? [];
        transfers.set(q,loose);
      }
      if (order.solved || loose.length !== order.count) {
        loose.length = 0;
        for (let i=0; i<order.count; i++)
          loose.push(q.second && i>=q.a ? q.second : q.crop ?? "carrot");
      }
      // A small two-crop order has exactly the quantities on its ticket.
      // Transfer pieces out of the right tub and put them back in reverse order.
      if (finiteStock) trays.forEach((tray, side) => {
        const crop = baskets[side]!.userData.crop;
        const left = tray.children.length - loose.filter(id => id === crop).length;
        tray.children.forEach((toy,i) => { toy.visible = i < left; });
      });
      settled = order.solved;
      stack.clear();
      lifted = 0;
      previousCount = reset ? order.count : picked;
      picked = order.count;
      trigger = now;
      const tens = Math.floor(picked/10);
      const pieces = tens + picked%10;
      const columns = pieces > 9 ? 5 : 3;
      const spacing = pieces > 9 ? .278 : .425;
      for(let i=0; i<pieces; i++) {
        const col = i % columns, row = Math.floor(i/columns);
        const total = Math.min(columns, pieces-row*columns);
        const p:Point = [(col-(total-1)/2)*spacing,.055+row*.117,.36-row*spacing*.83];
        if (i<tens) {
          const pack = ten.clone();
          pack.position.set(...p);
          stack.add(pack);
        } else {
          goods(loose[i+tens*9]!,stack,p,spacing*.716,.08*(1-col));
        }
      }
      if (!reset && picked===previousCount+1 && picked%10 && !order.solved) {
        lifted = q.second && loose.at(-1)===q.second ? 1 : -1;
        landing.copy(stack.children.at(-1)!.position);
      }
    }
  }
  update();
  return {
    group, height:4.87, width:8.54, depth:4.05, centerY:2.17, elevation:15, yaw:-6, compact:true, update,
    tick(t,still=false) {
      now = t;
      const age = Math.max(0,t-served);
      const progress = still ? 2 : Math.max(0,t-trigger);
      for (const {hook,charm,sign} of lanterns) {
        const ring = Math.sin(age*10)*Math.exp(-age*3.8);
        const sway = t*(1.69+.085*sign)+.92*sign;
        hook.rotation.z=still ? 0 : .07*Math.sin(sway)+sign*(.082*ring+.064*Math.sin(progress*11)*Math.exp(-progress*5));
        hook.rotation.y=still ? 0 : -.24*sign+.24*Math.sin(sway*.63);
        charm.rotation.z=still ? 0 : .24*Math.sin(sway-.58)+.47*ring;
      }
      hand.rotation.z = 2.1 - Math.min(1,picked/dialMax)*4.2;
      const response = Math.sin(progress*17)*Math.exp(-progress*7);
      dish.position.y = 1 - Math.min(picked,9)*.005 - response*.038;
      if (previousCount < picked) {
        stack.position.y = (lifted ? 0 : Math.max(0,.27*(1-progress*4))) + .02*response;
        // Move the actual last item, keeping the dial and the stock count exact.
        if (lifted) {
          const p = Math.min(1,progress/.34), item = stack.children.at(-1)!;
          item.position.copy(landing);
          item.position.x += (2.016*lifted-landing.x)*(1-p);
          item.position.y += (1-p)*(.14-landing.y)+1.88*p*(1-p);
          item.position.z += .32*Math.sin(p*Math.PI);
          if (p===1) lifted = 0;
        }
        hand.rotation.z -= .25*response;
      } else stack.position.y = 0;
      if (hero) setToyBlink(hero,!still && t%4.83>4.7);
    },
    tap(hits) {
      if (read().solved) return;
      for (const hit of hits) {
        let target:T.Object3D|null = hit.object;
        while (target) {
          if (target.userData.change) {
            if (target.userData.change > 0 && finiteStock) {
              const slot = baskets.indexOf(target as T.Group);
              if (!trays[slot]?.children.some(item => item.visible)) return;
            }
            if (target.userData.change > 0 && picked<99) loose.push(target.userData.crop);
            else if (target.userData.change < 0) loose.pop();
            change(target.userData.change);
            return;
          }
          target = target.parent;
        }
      }
    },
  };
}
