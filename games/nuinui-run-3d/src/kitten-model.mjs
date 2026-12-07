import * as T from './vendor/three.module.min.js';
import {kittenMotion,sampleKitten} from './kitten-motion.mjs';

const fur = new T.Color(0xf5b77b);
const stripe = new T.Color(0xe8a66e);
const cream = new T.Color(0xffeed3);
const pink = new T.Color(0xeaa389);
const matt = color => new T.MeshStandardMaterial({color,roughness:.87});
const furMat=matt(fur), creamMat=matt(cream), pinkMat=matt(pink);
const inkMat=matt(0x322723);
const painted=new T.MeshStandardMaterial({vertexColors:true,roughness:.87});
const ball=new T.SphereGeometry(1,28,18);

function part(parent,geom,mat,x=0,y=0,z=0) {
  const mesh = new T.Mesh(geom,mat);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}
function ellipsoid(parent,mat,x,y,z,sx,sy,sz) {
  const node=part(parent,ball,mat,x,y,z);
  node.scale.set(sx,sy,sz);
  return node;
}

function rings(count,sides) {
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array((count+1)*sides*3),3);
  const colors = new T.BufferAttribute(new Float32Array(position.array.length),3);
  geometry.setAttribute('position',position);
  geometry.setAttribute('color',colors);
  const indices=[];
  for(let ring=0;ring<count;ring++) for(let side=0;side<sides;side++) {
    const a=ring*sides+side, b=ring*sides+(side+1)%sides;
    indices.push(a,b,a+sides,b,b+sides,a+sides);
  }
  geometry.setIndex(indices);
  return {geometry,position,colors,count,sides};
}
function finish(ring) {
  ring.position.needsUpdate=true;
  ring.geometry.computeVertexNormals();
}
function smoothStripe(z,angle,mid,width,strength) {
  return strength*(1-T.MathUtils.smoothstep(Math.abs(z-mid-.035*Math.sin(angle*3)),width*.6,width));
}

function torsoGeometry() {
  const body=rings(68,48);
  // Cross sections run from the chest through the waist into both haunches.
  const centers=[[-.88,.66,.008,.008],[-.74,.64,.28,.235],[-.53,.575,.393,.314],[-.27,.56,.377,.331],
    [.03,.557,.341,.308],[.29,.556,.373,.329],[.50,.544,.392,.354],[.65,.536,.280,.260],[.73,.53,.008,.008]];
  const spine=new T.CatmullRomCurve3(centers.map(([z,y,rx])=>new T.Vector3(z,y,rx)));
  const vertical=new T.CatmullRomCurve3(centers.map(([z,,,ry])=>new T.Vector3(z,ry,0)));
  const color=new T.Color();
  for(let j=0;j<=body.count;j++) {
    const t=j/body.count;
    const {x:z,y,z:rx}=spine.getPoint(t);
    const ry=vertical.getPoint(t).y;
    for(let i=0;i<body.sides;i++) {
      const angle=i/body.sides*Math.PI*2, cos=Math.cos(angle), sin=Math.sin(angle);
      const index=j*body.sides+i;
      body.position.setXYZ(index,rx*cos,y+ry*sin,z);
      const marks=Math.max(...[-.49,-.23,.035,.30,.52].map(mid=>smoothStripe(z,angle,mid,.047,.93)));
      const top=T.MathUtils.smoothstep(sin,-.24,.52);
      const belly=1-T.MathUtils.smoothstep(sin,-.65,-.44);
      color.copy(fur).lerp(stripe,marks*top).lerp(cream,belly);
      body.colors.setXYZ(index,color.r,color.g,color.b);
    }
  }
  finish(body);
  return body.geometry;
}

function headGeometry() {
  const geometry = new T.SphereGeometry(1,40,28);
  const positions=geometry.attributes.position;
  const colors=[], color=new T.Color();
  for(let i=0;i<positions.count;i++) {
    const x=positions.getX(i), y=positions.getY(i), z=positions.getZ(i);
    const cheek=1+Math.max(0,-y)*.13;
    positions.setXYZ(i,x*.511*cheek,.058+y*.417,z*.423-.054+y*.022);
    const forehead=T.MathUtils.smoothstep(y,.46,.71)*T.MathUtils.smoothstep(z,-.48,-.11);
    const mark = Math.max(...[-.25,0,.25].map(center=>1-T.MathUtils.smoothstep(Math.abs(x-center),.047,.082)));
    color.copy(fur).lerp(stripe,forehead*mark*.78);
    colors.push(color.r,color.g,color.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

function earGeometry() {
  const shape=new T.Shape();
  shape.moveTo(-.155,-.105);
  shape.quadraticCurveTo(-.15,.09,-.062,.245);
  shape.quadraticCurveTo(-.032,.296,.005,.276);
  shape.quadraticCurveTo(.112,.207,.168,-.086);
  shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:.104,bevelEnabled:true,bevelSize:.039,bevelThickness:.046,bevelSegments:4,curveSegments:9});
  geo.translate(0,0,-.052);
  return geo;
}

const axis=new T.Vector3(1,0,0);
function shapeTube(tube,curve,radius) {
  const point=new T.Vector3(), tangent=new T.Vector3(), right=new T.Vector3(), normal=new T.Vector3();
  for(let j=0;j<=tube.count;j++) {
    const t=j/tube.count;
    curve.getPoint(t,point);
    curve.getTangent(t,tangent).normalize();
    right.crossVectors(axis,tangent).normalize();
    normal.crossVectors(tangent,right);
    const r=radius(t);
    for(let i=0;i<tube.sides;i++) {
      const theta=(i/tube.sides)*Math.PI*2;
      const a=r*Math.cos(theta), b=r*Math.sin(theta);
      tube.position.setXYZ(j*tube.sides+i,point.x+a*right.x+b*normal.x,point.y+a*right.y+b*normal.y,point.z+a*right.z+b*normal.z);
    }
  }
  finish(tube);
}

export function createKitten() {
  const root=new T.Group(), torso=new T.Group(), head=new T.Group();
  root.add(torso);
  part(torso,torsoGeometry(),painted);
  torso.add(head);
  head.position.set(0,.79,-.60);
  part(head,headGeometry(),painted);
  const ear=earGeometry(), ears=[];
  for(const side of [-1,1]) {
    const pinna=part(head,ear,furMat,side*.305,.342,-.07);
    pinna.rotation.z=side*-.24;
    ears.push(pinna);
    // The face becomes visible briefly when the kitten leans into a lane change.
    ellipsoid(head,inkMat,side*.228,.095,-.449,.049,.068,.024);
    ellipsoid(head,creamMat,side*.109,-.084,-.419,.148,.124,.123);
  }
  ellipsoid(head,pinkMat,0,-.045,-.534,.053,.033,.026);

  const hips=[[-.165,.592,-.49],[.165,.592,-.49],[-.157,.606,.428],[.157,.606,.428]];
  const limbs=hips.map(([x,y,z],index)=>{
    const tube=rings(12,12);
    const node=part(root,tube.geometry,painted);
    node.frustumCulled=false;
    const foot=ellipsoid(root,creamMat,0,0,0,.131,.088,.166);
    const pad=ellipsoid(foot,pinkMat,0,-.075,.875,.38,.34,.115);
    pad.visible=index>=2;
    const tone=new T.Color();
    for(let j=0;j<=tube.count;j++) {
      tone.copy(cream).lerp(fur,T.MathUtils.smoothstep(j/tube.count,.22,.43));
      for(let i=0;i<tube.sides;i++) tube.colors.setXYZ(j*tube.sides+i,tone.r,tone.g,tone.b);
    }
    return {tube,foot,hip:new T.Vector3(x,y,z),hind:index>=2};
  });

  const tail = rings(42,16);
  const tailMesh=part(torso,tail.geometry,painted);
  tailMesh.frustumCulled=false;
  const tone=new T.Color();
  for(let j=0;j<=tail.count;j++) {
    const t=j/tail.count;
    const mark=Math.max(...[.29,.52,.73].map(mid=>1-T.MathUtils.smoothstep(Math.abs(t-mid),.034,.065)));
    tone.copy(fur).lerp(stripe,mark*.9).lerp(cream,T.MathUtils.smoothstep(t,.868,.987)*.86);
    for(let i=0;i<tail.sides;i++) tail.colors.setXYZ(j*tail.sides+i,tone.r,tone.g,tone.b);
  }

  const sparkMaterial=new T.MeshBasicMaterial({color:0xffe38c,transparent:true});
  const sparks=new T.Group();
  torso.add(sparks);
  const shape=new T.Shape();
  [[0,1],[.26,.27],[1,0],[.26,-.26],[0,-1],[-.26,-.26],[-1,0],[-.26,.26]].forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));
  shape.closePath();
  const sparkGeometry=new T.ShapeGeometry(shape);
  for(let i=0;i<3;i++) part(sparks,sparkGeometry,sparkMaterial);

  let motion=kittenMotion();
  function reset(){motion=kittenMotion();}
  function update(run,delta,time,playing,entry) {
    const pose=sampleKitten(motion,run,delta,time,playing);
    root.position.set(run.x,(run.ground??0)+run.y,-run.distance);
    torso.position.set(0,pose.height,0);
    torso.rotation.set(pose.pitch,pose.rear,pose.lean);
    torso.scale.y=1-.20*pose.crouch;
    torso.updateMatrix();
    head.rotation.set(-pose.pitch*.69-pose.crouch*.14,pose.lean*.66,-pose.lean*.5-(entry?.roll??0));
    head.position.y=.79-pose.crouch*.257;
    ears.forEach(ear=>{
      ear.rotation.x=pose.crouch*.62;
      ear.position.y=.342-pose.crouch*.033;
    });
    head.position.z=-.60-pose.crouch*.13;
    for(let i=0;i<limbs.length;i++) {
      const limb=limbs[i], paw=pose.feet[i];
      const target=new T.Vector3(paw.x,paw.y+.089,paw.z);
      const hip=limb.hip.clone().applyMatrix4(torso.matrix);
      const knee=hip.clone().lerp(target,.54);
      knee.z+=(limb.hind?-.13:.105)*(1+pose.crouch*.65);
      const hamstring=hip.clone().lerp(knee,.45);
      const calf=target.clone().lerp(knee,.55);
      const curve=new T.CubicBezierCurve3(target,calf,hamstring,hip);
      shapeTube(limb.tube,curve,t=>{
        const widen=T.MathUtils.smoothstep(t,.13,.72);
        const bury=1-T.MathUtils.smoothstep(t,.79,1);
        return T.MathUtils.lerp(.096,limb.hind?.181:.145,widen)*T.MathUtils.lerp(.12,1,bury);
      });
      limb.foot.position.copy(target);
      limb.foot.rotation.x=paw.y>.085 ? T.MathUtils.clamp((paw.z-limb.hip.z)*-.94,-.49,.45) : 0;
    }

    const sway=Math.sin(pose.phase*Math.PI*2-.8+time*.7)*.068;
    const tailCurve=new T.CatmullRomCurve3([
      new T.Vector3(0,.555,.51),
      new T.Vector3(.032,.631-pose.crouch*.06,.715),
      new T.Vector3(.09+pose.tail*.22,.816-pose.crouch*.23,.90),
      new T.Vector3(.27+pose.tail*.57+sway*.5,1.028-pose.crouch*.34,.991),
      new T.Vector3(.478+pose.tail+sway,1.098-pose.crouch*.43,.94),
      new T.Vector3(.559+pose.tail+sway,1.050-pose.crouch*.45,.865),
    ]);
    shapeTube(tail,tailCurve,t=>{
      const roundTip=Math.sqrt(Math.max(.0001,1-T.MathUtils.smoothstep(t,.84,1)));
      const base=T.MathUtils.lerp(.115,.103,t);
      const puff=1+pose.puff*(.34+.044*Math.sin(t*62));
      return base*roundTip*T.MathUtils.lerp(1,puff,T.MathUtils.smoothstep(t,.10,.56));
    });

    sparks.visible=pose.puff>.08;
    sparkMaterial.opacity=pose.puff;
    sparks.children.forEach((child,i)=>{
      const a=time*3+i*2.094;
      child.position.set(.28+Math.cos(a)*.47,.91+Math.sin(a)*.36,.94+.06*i);
      child.scale.setScalar(.05+.035*(1+Math.sin(a*2)));
    });
  }
  return {root,update,reset};
}
