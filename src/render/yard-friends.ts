import * as T from "three";
import { ClayBatch } from "./clay-batch";

const { sin, cos, PI } = Math;

// Each action has an explicit rest pose. Use the scene clock so a paused
// tab doesn't miss a landing or play a queue of old reactions on return.
function pulse(t:number, start:number, duration:number) {
  const p=(t-start)/duration;
  return p>0 && p<1 ? sin(PI*p)**2 : 0;
}

function eyes(head:T.Group, material:T.Material, x:number, y:number, z:number, size:number) {
  const b=new ClayBatch();
  for(const side of [-1,1]) {
    const u=side*x;
    b.ball([u,0,0],[size,size*1.17,size*.57],0x352633,undefined,12);
    b.ball([u-.29*size,.38*size,.48*size],[size*.29,size*.31,size*.17],0xfffded);
  }
  const pair=b.mesh(head,material,"bright eyes",false);
  pair.position.set(0,y,z);
  return pair;
}

// On the back rail, just outside the footprint of the last pallet. The
// hat and bill turn with the head; each wing folds at its own shoulder.
export function dockChick(group:T.Group, material:T.Material, x:number, z:number) {
  const perch=new T.Group(), bird=new T.Group(), head=new T.Group();
  group.add(perch);
  perch.position.set(x,.422,z);
  perch.add(bird);
  bird.add(head);
  const body=new ClayBatch(), face=new ClayBatch();
  body.ball([0,.173,-.021],[.169,.16,.169],0xffbb17,undefined,16);
  body.ball([0,.141,.04],[.133,.118,.122],0xffec9d,undefined,12);
  body.ball([0,.18,-.161],[.078,.056,.104],0xffd133,[.6,0,0]);
  const wings=[-1,1].map(side=>{
    body.ball([.077*side,.026,.013],[.062,.029,.082],0xef7020);
    const b=new ClayBatch();
    b.ball([0,-.059,-.011],[.047,.087,.077],0xffd234,[.52,0,0],12);
    b.ball([0,-.078,-.048],[.042,.048,.053],0xffc52b,[-.23,0,0]);
    const wing=b.mesh(bird,material,"folding wing",false);
    wing.position.set(side*.148,.257,0);
    return {side,wing};
  });
  body.mesh(bird,material,"little dockhand",false);

  face.ball([0,0,0],[.212,.189,.192],0xffd439,undefined,20);
  for (const side of [-1,1]) {
    face.ball([side*.135,-.04,.138],[.04,.025,.014],0xf78a48,[0,side*.61,0],10);
  }
  face.ball([0,-.049,.192],[.048,.028,.045],0xd9511d);
  face.ball([0,-.024,.198],[.063,.037,.059],0xff8121,undefined,12);
  // Fitted blue cap, rolled peak and brass button.
  face.turn([0,.103,-.018],0x2773af,[[0,0,.6],[0,.176,.73],[.029,.191,.91],
    [.07,.167,1],[.108,.11,1],[.121,0,1]],24);
  face.ball([0,.12,.122],[.173,.023,.115],0x194f78,undefined,16);
  face.ball([0,.224,-.018],[.031,.018,.031],0xffcf46);
  face.ball([0,.166,.147],[.029,.026,.013],0xffdf60,[-.48,0,0]);
  face.mesh(head,material,"dockhand's cap and bill",false);
  const pupils=eyes(head,material,.089,.015,.17,.031);

  function tick(seconds:number, since:number, height:number, column:number) {
    const t=seconds%6.9;
    const peek=pulse(t,.32,1.45)+.68*pulse(t,4.53,1.13);
    const attend=pulse(since,0,.91);
    const hop=pulse(since,.105,.32);
    const flutter=hop+.54*pulse(since,.39,.29);
    bird.position.y=.116*hop;
    bird.scale.y=1-.097*pulse(since,0,.13)-.088*pulse(since,.40,.15);
    head.position.set(0,.34+.024*peek,.001);
    head.rotation.set(-.22+.21*peek+(.19-.19*height)*attend,
      .15-.46*peek-(.41+.19*column)*attend,.16*peek-.13*attend,"YXZ");
    pupils.scale.y=1-.94*Math.max(pulse(t,1.69,.16),pulse(t,4.06,.15),pulse(since,.39,.12));
    for (const {wing,side} of wings) wing.rotation.z=side*(.08+1.25*flutter+.16*peek);
  }
  return {perch,tick};
}

// A lily pad floats at the waterline. Keep the face tilted toward the
// steep overhead camera while the toes stay anchored to the leaf.
export function ditchFrog(group:T.Group, material:T.Material, x:number, z:number, tangent:number) {
  const pad=new T.Group(), frog=new T.Group(), head=new T.Group();
  group.add(pad);
  pad.position.set(x,-.386,z);
  pad.add(frog);
  frog.add(head);
  const leaf=new ClayBatch(), body=new ClayBatch(), face=new ClayBatch();
  leaf.ball([0,0,0],[.334,.039,.242],0x338b57,[0,tangent,0],24);
  leaf.ball([0,.013,0],[.321,.032,.229],0x6aba44,[0,tangent,0],24);
  for(const side of [-1,1]) {
    body.ball([side*.143,.081,-.021],[.088,.089,.122],0x409447,[0,side*.38,0],12);
    body.ball([side*.103,.059,.097],[.048,.084,.048],0x7fc73a,[0,0,side*.27],10);
    for(let toe=-1;toe<=1;toe++)
      body.ball([side*.118+.03*toe,.02,.137],[.02,.02,.037],0xdfec64,[0,toe*.29,0]);
    face.ball([side*.128,.086,.011],[.107,.11,.097],0x6ccf3f,undefined,16);
    face.ball([side*.128,.094,.055],[.087,.092,.076],0xfffbd8,undefined,14);
    face.ball([side*.171,-.035,.1],[.049,.029,.016],0xff9882,[0,side*.5,0]);
    face.ball([side*.031,-.007,.143],[.009,.014,.006],0x2e7136);
  }
  body.ball([0,.124,-.026],[.172,.126,.147],0x55b542,undefined,12);
  face.ball([0,-.013,0],[.251,.149,.15],0x8ddb45,undefined,20);
  face.ball([0,-.095,.018],[.208,.083,.108],0xffef9d,undefined,16);
  face.ball([0,-.06,.137],[.063,.015,.01],0x37613b);
  leaf.mesh(pad,material,"floating leaf",false);
  body.mesh(frog,material,"frog on a lily pad",false);
  face.mesh(head,material,"frog cheeks",false);
  const pupils=eyes(head,material,.128,.094,.123,.052);
  const foam=new T.MeshBasicMaterial({color:0xdefffa, transparent:true,depthWrite:false});
  const wake=new T.Mesh(new T.RingGeometry(.946,1,40).rotateX(-PI/2),foam);
  wake.name="ripple on the ditch";
  wake.position.set(x,-.382,z);
  wake.rotation.y=tangent;
  group.add(wake);

  return (seconds:number,since:number,aim:number,width:number)=>{
    const t=seconds%7.9;
    const croak=pulse(t,.48,.56)+.75*pulse(t,1.05,.38)+.6*pulse(t,5.09,.5);
    const leap=T.MathUtils.clamp((since-.13)/.39,0,1);
    const lift=4*leap*(1-leap);
    const landing=pulse(since,.48,.26);
    pad.position.y=-.386+.007*sin(seconds*2.36)-.019*landing;
    pad.rotation.z=.035*sin(seconds*2.36)+.061*landing;
    frog.position.y=.039+lift*(.087+.014*width);
    frog.scale.y=1-.18*pulse(since,0,.15)-.15*landing;
    head.position.set(0,.229+.027*croak,0);
    head.rotation.set(-.97+.19*croak-.18*lift,-.29+.24*sin(aim),.12*cos(aim),"YXZ");
    pupils.position.x=.014*sin(aim);
    pupils.position.y=.094+.01*cos(aim);
    pupils.scale.y=1-.93*Math.max(pulse(t,2.78,.18),pulse(t,6.25,.18),pulse(since,.48,.17));
    const age=(since-.5)/.72;
    wake.visible=age>0 && age<1;
    if (wake.visible) {
      wake.scale.set(.29+.37*age,1,.18+.095*age);
      foam.opacity=.9*(1-age);
    }
  };
}
