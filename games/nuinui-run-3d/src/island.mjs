import {terrainBlend,trackPose} from './track.mjs';
import {trackTerrain} from './terrain-webgl.mjs';
import * as T from './vendor/three.module.min.js';
import {COAST_CELL_W,COAST_CELL_H,COAST_ANCHOR,LIGHTHOUSE,ISLET,CLOUD,SHORE_SECTION,COAST_WIDTH,COAST_TILE_METERS,shoreDetails,shoreline} from './coast-art.mjs';
import {openWaterRipple,shoreWaves,shoreWaveState,shoreWavePoint,WAVE_SAMPLES} from './coast-waves.mjs';
import {obstacles,OBSTACLE_CELL_W,OBSTACLE_CELL_H,OBSTACLE_ANCHOR} from './obstacle-art.mjs';
import {LOOKOUT_HEIGHT,LOOKOUT_HALF_LENGTH,LOOKOUT_LANDING,LOOKOUT_HALF_WIDTH,BOWL_RADIUS,BOWL_DEPTH,lookoutSurface} from './lookout.mjs';
import {coastColor,coastColors,coastMist,coastRandom} from './coast-weather.mjs';

const palette = {
  sand:0xf0c692, edge:0xce9e6b, grass:0x9caf6b, leaf:0x789858, darkLeaf:0x638958,
  rock:0xa3a69e, lightRock:0xc4beb0, wood:0xd79d62, woodDark:0x986039, end:0xeaba82,
  teal:0x367f7c, ivory:0xffefcf, cat:0xf5b776, stripe:0xe9a565,
  tuna:0x416782, silver:0xd7e3e1, fin:0x3d6780, gold:0xdba958, ink:0x253840,
  coral:0xe78975, pink:0xde7b85,
};
const materials = new Map();
function mat(color) {
  if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({color:palette[color] ?? color, roughness:0.85}));
  return materials.get(color);
}
const sphere = new T.SphereGeometry(1,24,16);
const block = new T.BoxGeometry(1,1,1);
const cylinder = new T.CylinderGeometry(1,1,1,20);

function mesh(parent, geometry, material, position, scale = [1,1,1]) {
  const node = new T.Mesh(geometry, typeof material === 'string' || typeof material === 'number' ? mat(material) : material);
  node.position.set(...position);
  node.scale.set(...scale);
  parent.add(node);
  return node;
}
const ball = (group,color,position,scale) => mesh(group,sphere,color,position,scale);
const box = (group,color,position,scale) => mesh(group,block,color,position,scale);
const tube = (group,color,position,scale) => mesh(group,cylinder,color,position,scale);
function rod(group,color,a,b,radius) {
  const start = new T.Vector3(...a), end = new T.Vector3(...b);
  const node = tube(group,color,start.clone().lerp(end,0.5).toArray(),[radius,start.distanceTo(end),radius]);
  node.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), end.sub(start).normalize());
  return node;
}

function profile(points, depth) {
  const shape = new T.Shape();
  points.forEach(([x,y],i)=>i ? shape.lineTo(x,y) : shape.moveTo(x,y));
  shape.closePath();
  const geometry = new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:2,steps:1,bevelSize:.025,bevelThickness:.02});
  geometry.translate(0,0,-depth/2);
  return geometry;
}

const shade = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(32,32,2,32,32,30);
  fade.addColorStop(0,'rgba(111,71,37,.42)');
  fade.addColorStop(.45,'rgba(111,71,37,.25)');
  fade.addColorStop(1,'rgba(111,71,37,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0,0,64,64);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false});
})();
const plane = new T.PlaneGeometry(1,1);
export function shadow(group, width, length, x=0, z=0) {
  const node = mesh(group,plane,shade,[x,.013,z],[width,length,1]);
  node.rotation.x = -Math.PI/2;
  return node;
}

const glint = new T.MeshBasicMaterial({color:0xffe6a0});
const starShape = profile([[0,.16],[.033,.033],[.16,0],[.033,-.033],[0,-.16],[-.033,-.033],[-.16,0],[-.033,.033]],.02);
function star(group,x,y,z,size) {
  return mesh(group,starShape,glint,[x,y,z],[size,size,size]);
}
const tailFork = profile([[0,0],[.21,.17],[.15,.019],[.22,-.15],[.01,-.035]],.036);
const pectoral = profile([[0,0],[.18,-.04],[.29,-.14],[.10,-.10]],.016);
function tuna(group) {
  const fish = new T.Group();
  fish.position.y = .53;
  group.add(fish);
  ball(fish,'tuna',[-.045,.026,0],[.34,.137,.114]);
  ball(fish,'silver',[-.078,-.035,.022],[.272,.09,.106]);
  ball(fish,'tuna',[.256,-.006,0],[.15,.043,.056]);
  mesh(fish,tailFork,'fin',[.343,0,0]);
  const dorsal = mesh(fish,pectoral,'fin',[.014,.115,0],[.65,.65,1]);
  dorsal.rotation.z = .72;
  const side = mesh(fish,pectoral,'fin',[-.11,.005,.112],[.62,.62,1]);
  side.rotation.z = -.18;
  ball(fish,'ink',[-.239,.039,.101],[.027,.026,.014]);
  ball(fish,'ivory',[-.246,.048,.113],[.008,.008,.006]);
  for (let index=0;index<3;index++) {
    const finlet = ball(fish,'gold',[.15+index*.062,.093-index*.017,.018],[.032,.025,.021]);
    finlet.rotation.z = -.44;
  }
  star(fish,-.4,.17,0,.32);
  star(fish,.47,.18,0,.4);
  fish.rotation.y = -.22;
  return fish;
}
const paw = new T.MeshBasicMaterial({color:0xffebce});
function treat(group) {
  const packet = new T.Group();
  packet.position.y = .79;
  packet.rotation.z = -.28;
  group.add(packet);
  box(packet,'pink',[0,0,0],[.57,.78,.16]);
  ball(packet,'pink',[0,0,.045],[.28,.38,.105]);
  for (const y of [-.394,.394]) box(packet,'gold',[0,y,0],[.60,.085,.17]);
  mesh(packet,sphere,paw,[0,-.04,.146],[.092,.074,.018]);
  for(const [x,y] of [[-.104,.06],[-.039,.12],[.042,.123],[.107,.073]]) mesh(packet,sphere,paw,[x,y,.14],[.035,.044,.016]);
  star(packet,-.43,.27,0,.43);
  return packet;
}

const tunnelFrame=profile([[-.94,0],[-.97,.72],[-.75,1.15],[-.38,1.34],[.38,1.34],[.75,1.15],[.97,.72],[.94,0],
  [.63,0],[.66,.65],[.48,.85],[-.48,.85],[-.66,.65],[-.63,0]],1.02);

export function createObstacleMaterials(atlas){
  if(!atlas) return null;
  const source=new T.Texture(atlas);
  source.colorSpace=T.SRGBColorSpace;
  source.minFilter=T.LinearFilter;
  source.generateMipmaps=false;
  source.needsUpdate=true;
  return Object.fromEntries(Object.entries(obstacles).map(([type,spec])=>{
    const map=source.clone();
    map.repeat.set(OBSTACLE_CELL_W/atlas.width,OBSTACLE_CELL_H/atlas.height);
    map.offset.set(spec.frame*map.repeat.x,1-map.repeat.y);
    const material=new T.SpriteMaterial({map,transparent:true,depthWrite:false,alphaTest:.045,toneMapped:false});
    return [type,{...spec,material}];
  }));
}

const deckShape=new T.Shape();
deckShape.moveTo(-LOOKOUT_HALF_WIDTH,-LOOKOUT_LANDING);
deckShape.lineTo(LOOKOUT_HALF_WIDTH,-LOOKOUT_LANDING);
deckShape.lineTo(LOOKOUT_HALF_WIDTH,LOOKOUT_LANDING);
deckShape.lineTo(-LOOKOUT_HALF_WIDTH,LOOKOUT_LANDING);
deckShape.closePath();
const deckHole=new T.Path();
deckHole.absarc(0,0,BOWL_RADIUS,0,Math.PI*2,true);
deckShape.holes.push(deckHole);
const woodenLanding=new T.ExtrudeGeometry(deckShape,{depth:.11,bevelEnabled:false,curveSegments:28});
woodenLanding.rotateX(-Math.PI/2);
const glassShell=new T.SphereGeometry(1,36,20,0,Math.PI*2,Math.PI/2,Math.PI/2);
const shellVertices=glassShell.getAttribute('position');
for(let i=0;i<shellVertices.count;i++){
  const x=shellVertices.getX(i), z=shellVertices.getZ(i);
  shellVertices.setY(i,-(Math.max(0,1-x*x-z*z)**2));
}
glassShell.computeVertexNormals();
const glassRim=new T.TorusGeometry(BOWL_RADIUS,.037,10,64);
const acrylicEdge=new T.TorusGeometry(BOWL_RADIUS-.018,.012,8,56);
const lowerReflection=new T.TorusGeometry(BOWL_RADIUS*.46,.012,8,42,Math.PI*1.58);
const glass=new T.MeshBasicMaterial({color:0x9cdceb,opacity:.24,transparent:true,depthWrite:false,side:T.FrontSide});
const glassBack=glass.clone();
glassBack.side=T.BackSide;
glassBack.opacity=.12;
const rimMaterial=new T.MeshBasicMaterial({color:0x6fa7b1,transparent:true,opacity:.84,depthWrite:false});
const sheenMaterial=new T.MeshBasicMaterial({color:0xe9ffff,transparent:true,opacity:.85,depthWrite:false});
const wallGlint=new T.MeshBasicMaterial({color:0xe2f8fd,transparent:true,opacity:.46,depthWrite:false});

function buildLookout(group){
  shadow(group,2.78,LOOKOUT_HALF_LENGTH*1.78,.18,0);
  for(const x of [-.98,.98])for(const z of [-LOOKOUT_LANDING,LOOKOUT_LANDING]){
    shadow(group,.47,.43,x,z);
    tube(group,'wood',[x,LOOKOUT_HEIGHT*.50,z],[.10,LOOKOUT_HEIGHT+.08,.10]);
  }
  mesh(group,woodenLanding,'end',[0,LOOKOUT_HEIGHT-.11,0]);
  for(let i=0;i<12;i++)for(const side of [-1,1]){
    const length=(LOOKOUT_HALF_LENGTH-LOOKOUT_LANDING)/12;
    const a=LOOKOUT_LANDING+i*length;
    const b=a+length;
    const ha=lookoutSurface(a),hb=lookoutSurface(b);
    const plank=box(group,i%3?'end':'wood',[0,(ha+hb)*.5-.054,-side*(a+b)*.5],
      [LOOKOUT_HALF_WIDTH*2,.108,Math.hypot(length,hb-ha)-.008]);
    plank.rotation.x=side*Math.atan2(hb-ha,length);
  }
  const bowlScale=[BOWL_RADIUS,BOWL_DEPTH,BOWL_RADIUS];
  mesh(group,glassShell,glassBack,[0,LOOKOUT_HEIGHT,0],bowlScale).renderOrder=2;
  mesh(group,glassShell,glass,[0,LOOKOUT_HEIGHT,0],bowlScale).renderOrder=4;
  for(const [shape,material,height,order] of [[glassRim,rimMaterial,.018,5],[acrylicEdge,sheenMaterial,.048,6],
    [lowerReflection,wallGlint,-BOWL_DEPTH*.615,5]]){
    const ring=mesh(group,shape,material,[0,LOOKOUT_HEIGHT+height,0]);
    ring.rotation.x=-Math.PI/2;
    ring.renderOrder=order;
  }
}

export function prop(type,obstacleMaterials) {
  const group = new T.Group();
  let floating;
  const obstacle=obstacleMaterials?.[type];
  if(type==='lookout') {
    buildLookout(group);
  } else if(obstacle) {
    shadow(group,obstacle.width*1.12,type==='tunnel'?1.55:1.13);
    if(type==='crate' || type==='mushroom') shadow(group,type==='crate'?1.10:.58,.38,0,.07);
    const sprite=new T.Sprite(obstacle.material);
    sprite.center.set(.5,1-OBSTACLE_ANCHOR);
    sprite.scale.set(obstacle.width,obstacle.height,1);
    group.add(sprite);
  } else if (type === 'log') {
    shadow(group,2.25,1);
    rod(group,'wood',[-.86,.2,0],[.86,.2,0],.2);
    ball(group,'end',[-.86,.2,0],[.095,.197,.197]);
    ball(group,'end',[.86,.2,0],[.095,.197,.197]);
    rod(group,'end',[-.66,.275,.167],[.69,.285,.155],.018);
  } else if (type === 'net') {
    shadow(group,2.45,1.25);
    for(const x of [-.93,.93]) tube(group,'wood',[x,.69,0],[.09,1.38,.09]);
    rod(group,'end',[-1.05,1.29,0],[1.05,1.29,0],.065);
    for(let i=0;i<9;i++){
      const x=-.842+i*.208;
      rod(group,0x88957a,[x,1.29,0],[x+.055,.76+Math.abs(x)*.11,0],.023);
    }
    rod(group,0x88957a,[-.82,.86,0],[0,.75,0],.020);
    rod(group,0x88957a,[0,.75,0],[.82,.86,0],.020);
  } else if (type === 'tunnel') {
    shadow(group,2.34,1.68);
    mesh(group,tunnelFrame,'teal',[0,.015,0]);
  } else if (type === 'crate') {
    shadow(group,1.85,1.8);
    box(group,'wood',[0,.54,0],[1.09,1.08,.86]);
    for (const x of [-.49,.49]) box(group,'woodDark',[x,.54,.45],[.13,1.08,.075]);
    for (const y of [.105,.99]) box(group,'end',[0,y,.47],[1.07,.13,.081]);
    const brace = box(group,'end',[0,.54,.482],[1.22,.15,.085]);
    brace.rotation.z = .70;
  } else if (type === 'tuna') {
    shadow(group,.97,.53);
    floating = tuna(group);
  } else if (type === 'treat') {
    shadow(group,1,.60);
    floating = treat(group);
  } else if (type === 'mushroom') {
    shadow(group,1.95,1.45);
    ball(group,'ivory',[0,.26,0],[.24,.26,.24]);
    ball(group,'coral',[0,.54,0],[.66,.26,.58]);
    ball(group,'ivory',[-.26,.7,.23],[.108,.033,.08]);
    ball(group,'ivory',[.30,.69,.25],[.12,.036,.08]);
    ball(group,'ivory',[.02,.792,-.10],[.12,.015,.10]);
  }
  return {group,floating,baseY:floating?.position.y};
}

function coastalSurface(scene,finish,material,width,y,variation,repeat=0){
  const vertices=[], indices=[], uv=[];
  for(let distance=-36;distance<=finish+72;distance+=3){
    const left=trackPose(distance,-width-shoreline(distance,-1)*variation);
    const right=trackPose(distance,width+shoreline(distance,1)*variation);
    vertices.push(left.x,y,left.z,right.x,y,right.z);
    const v=repeat?-distance/repeat:distance/2.4;
    uv.push(0,v,repeat?1:width*2/2.4,v);
    const i=vertices.length/3-2;
    if(i>0) indices.push(i-2,i-1,i,i-1,i+1,i);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(scene,geometry,material,[0,0,0]);
}

function sandTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';
  ctx.fillRect(0,0,128,128);
  for(let i=0;i<1840;i++){
    ctx.fillStyle=i%6===0?'#e8e6e3':'#f5f2ef';
    ctx.fillRect(Math.floor(coastRandom(i*2)*128),Math.floor(coastRandom(i*2+1)*128),i%4===0?2:1,1);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return map;
}

function coastSpriteMaterials(image){
  const source=new T.Texture(image);
  source.colorSpace=T.SRGBColorSpace;
  source.minFilter=T.LinearFilter;
  source.generateMipmaps=false;
  source.needsUpdate=true;
  const maps=Array.from({length:7},(_,index)=>[false,true].map(flip=>{
    const map=source.clone();
    const width=COAST_CELL_W/image.width, height=COAST_CELL_H/image.height;
    map.repeat.set(flip?-width:width,height);
    map.offset.set((index%4+Number(flip))*width,1-(Math.floor(index/4)+1)*height);
    return map;
  }));
  return maps.map(([normal,flipped],index)=>[normal,flipped].map(map=>new T.SpriteMaterial({
    map,transparent:true,depthWrite:false,alphaTest:.035,fog:index!==CLOUD,toneMapped:false,
  })));
}

function coastSprite(parent,material,x,y,z,width){
  const sprite=new T.Sprite(material);
  sprite.center.set(.5,1-COAST_ANCHOR);
  sprite.position.set(x,y,z);
  sprite.scale.set(width,width*COAST_CELL_H/COAST_CELL_W,1);
  parent.add(sprite);
  return sprite;
}

function shoreRibbon(parent){
  const geometry=new T.BufferGeometry();
  const points=new T.Float32BufferAttribute(new Float32Array(WAVE_SAMPLES*6),3);
  points.setUsage(T.DynamicDrawUsage);
  const colors=new T.Float32BufferAttribute(new Float32Array(WAVE_SAMPLES*8),4);
  const indices=[];
  for(let i=0;i<WAVE_SAMPLES;i++){
    const a=Math.sin(Math.PI*i/(WAVE_SAMPLES-1));
    colors.setXYZW(i*2,1,1,1,a);
    colors.setXYZW(i*2+1,1,1,1,a*.40);
    if(i>0) indices.push(i*2-2,i*2-1,i*2,i*2-1,i*2+1,i*2);
  }
  geometry.setAttribute('position',points);
  geometry.setAttribute('color',colors);
  geometry.setIndex(indices);
  const material=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,vertexColors:true});
  const node=mesh(parent,geometry,material,[0,0,0]);
  node.frustumCulled=false;
  return {node,points};
}

export function island(scene,finish) {
  scene.background = new T.Color();
  scene.fog = new T.FogExp2();
  const sky = new T.HemisphereLight(0xfff4df,0x94a7a0,2.11);
  const sun = new T.DirectionalLight(0xffecd8,2.3);
  sun.position.set(-4,9,5);
  scene.add(sky,sun);
  const sea = new T.MeshBasicMaterial();
  const foam = new T.MeshBasicMaterial({transparent:true,depthWrite:false});
  const clouds = new T.MeshBasicMaterial({color:0xfff7ec,transparent:true,depthWrite:false,fog:false});
  let art, shoreGround;
  const islandTop=new T.MeshStandardMaterial({roughness:.9});
  const islandBase=new T.MeshStandardMaterial({roughness:.9});
  box(scene,sea,[0,-.20,-finish*.5],[1500,.1,1400]);
  const ground = new T.Group();
  scene.add(ground);
  coastalSurface(ground,finish,'edge',5.09,-.055,1.30);
  coastalSurface(ground,finish,'grass',4.72,-.026,1.01);
  mat('sand').map??=sandTexture();
  coastalSurface(ground,finish,'sand',3.87,0,.34);
  const cloudShade=shade.clone();
  cloudShade.fog=false;
  const patches=Array.from({length:3},(_,i)=>{
    const patch=mesh(scene,plane,cloudShade,[(i%2?1:-1)*.9,.006,0],[6.4,21,1]);
    patch.rotation.x=-Math.PI/2;
    return patch;
  });
  const sections = [];
  for(let section=-2;section<=Math.ceil(finish/SHORE_SECTION)+5;section++) {
    const group = new T.Group();
    const distance=section*SHORE_SECTION;
    const pose=trackPose(distance);
    group.position.set(pose.x,0,pose.z);
    group.rotation.y=-pose.angle;
    group.userData.distance=distance;
    scene.add(group);
    group.userData.waves=shoreWaves(section).filter(wave=>terrainBlend(wave.distance).harbor<1).map(wave=>({wave,...shoreRibbon(group)}));
    group.userData.ripples=section%2===0?[-1,1].map(side=>({
      side,node:ball(group,foam,[0,-.145,0],[1,.001,.026]),
    })):[];
    sections.push(group);
    const scenery = new T.Group();
    group.add(scenery);
    group.userData.scenery=scenery;
    const shore=1-terrainBlend(distance).harbor;
    if (shore<.02) continue;
    for(const side of [-1,1]) {
      const shape=coastRandom(section*53+side*11);
      const z=-2-shape*3;
      const x=side*(4.2+shape*.3);
      shadow(scenery,1.43,1.12,x+.18,z-.15);
      ball(scenery,'rock',[x,.03,z],[.63,.42,.64]);
      ball(scenery,'lightRock',[x-side*.38,-.01,z+.61],[.23,.17,.31]);
      ball(scenery,'leaf',[x+side*.35,-.03,z-.35],[.27,.46,.25]);
    }
    for (const node of scenery.children) node.scale.multiplyScalar(.62+.38*shore);
  }
  const skyline = new T.Group();
  scene.add(skyline);
  const cloudGroups=[];
  const harborHills=[];
  const beacon = new T.Group();
  skyline.add(beacon);
  const beaconRoof=new T.ConeGeometry(1,1.2,14);
  ball(skyline,islandBase,[-40,-1.3,-116],[15,4.4,12]);
  ball(beacon,islandTop,[26,-2,-112],[25,8,13]);
  tube(beacon,'ivory',[37,6,-112],[.65,5,.65]);
  mesh(beacon,beaconRoof,'coral',[37,9,-112]);
  for(const [x,y,z] of [[-37,19,-104],[10,23,-132],[62,25,-115]]) {
    const cluster=ball(skyline,clouds,[x,y,z],[9,2.3,2]);
    cloudGroups.push({cluster,x});
  }

  function setCoastArt(shoreArt,groundArt) {
    if (groundArt) {
      for (const surface of ground.children) surface.geometry.dispose();
      ground.clear();
      const map=new T.Texture(groundArt);
      map.colorSpace=T.SRGBColorSpace;
      map.wrapT=T.RepeatWrapping;
      map.needsUpdate=true;
      shoreGround=new T.MeshBasicMaterial({map,toneMapped:false});
      coastalSurface(ground,finish,shoreGround,COAST_WIDTH,0,1,COAST_TILE_METERS);
    }
    if (!shoreArt) return;
    art=coastSpriteMaterials(shoreArt);
    for (const group of sections) {
      const section=group.userData.distance/SHORE_SECTION;
      const scenery=group.userData.scenery;
      scenery.clear();
      const shore=1-terrainBlend(group.userData.distance).harbor;
      if (shore<.02) continue;
      for(const side of [-1,1]) {
        for(const item of shoreDetails(section,side)) {
          const z=section*SHORE_SECTION-item.distance;
          shadow(scenery,item.width*1.13,item.width*.63,item.x+.07,z+.02);
          coastSprite(scenery,art[item.type][Number(item.flip)],item.x,-.066,z,item.width);
          if(groundArt && item.width>1.1) coastSprite(scenery,art[2][Number(!item.flip)],item.x-side*item.width*.26,-.043,z+.23,item.width*.37);
        }
      }
      for (const node of scenery.children) node.scale.multiplyScalar(.62+.38*shore);
    }
    skyline.clear();
    beacon.clear();
    skyline.add(beacon);
    beaconRoof.dispose();
    cloudGroups.length=0;
    coastSprite(skyline,art[ISLET][0],-39,-.15,-113,23);
    coastSprite(beacon,art[LIGHTHOUSE][0],26,-.15,-110,53);
    for (const [x,z,width,opacity] of [[-42,-125,69,.57],[-17,-147,52,.34]]) {
      const material=art[ISLET][0].clone();
      material.opacity=0;
      harborHills.push({sprite:coastSprite(skyline,material,x,-.16,z,width),opacity});
    }
    for(const [x,y,z,width] of [[-37,19,-104,24],[10,23,-132,16],[62,25,-115,29]]) {
      const cluster=coastSprite(skyline,art[CLOUD][0],x,y,z,width);
      cloudGroups.push({cluster,x});
    }
  }
  function update(distance,time){
    const mist=coastMist(distance);
    scene.background.setHex(coastColor(coastColors.skyTop,mist));
    scene.fog.color.setHex(coastColor(coastColors.fog,mist));
    scene.fog.density=.0065+mist*.0115;
    const harbor=terrainBlend(distance+19).harbor;
    sea.color.setHex(coastColor([coastColor([coastColors.seaNear[0],0x688e96],harbor),coastColors.seaNear[1]],mist));
    foam.color.setHex(coastColor(coastColors.foam,mist));
    foam.opacity=.22-mist*.11;
    clouds.opacity=.78-mist*.37;
    if(art){
      art[CLOUD][0].opacity=.87-mist*.43;
      for(const pair of art.slice(0,4)){
        for(const material of pair) material.color.setHex(coastColor([0xffffff,0xdce7ec],mist));
      }
    }
    islandTop.color.setHex(coastColor(coastColors.islandLight,mist));
    islandBase.color.setHex(coastColor(coastColors.islandDark,mist));
    if(shoreGround) shoreGround.color.setHex(coastColor([0xffffff,0xe4e9ef],mist));
    mat('sand').color.setHex(coastColor(coastColors.sandNear,mist));
    mat('edge').color.setHex(coastColor(coastColors.bank,mist));
    mat('grass').color.setHex(coastColor(coastColors.grass,mist));
    mat('leaf').color.setHex(coastColor(coastColors.leafLight,mist));
    mat('darkLeaf').color.setHex(coastColor(coastColors.leafDark,mist));
    mat('lightRock').color.setHex(coastColor(coastColors.stoneLight,mist));
    mat('rock').color.setHex(coastColor(coastColors.stoneDark,mist));
    sky.color.setHex(coastColor([0xfff4df,0xd4e4e7],mist));
    sky.intensity=2.05+mist*.24;
    sun.color.setHex(coastColor([0xffe4bd,0xececf0],mist));
    sun.intensity=2.24-mist*1.50;
    sun.position.set(-4+2.5*Math.sin(distance*.009),9,5);
    shade.opacity=1-mist*.41;
    cloudShade.opacity=.27*(1-mist);
    for(const [i,patch] of patches.entries()){
      const depth=16+i*22-(distance+time*.68)%66;
      patch.visible=depth> -8;
      const point=trackPose(distance+depth, i%2 ? .9 : -.9);
      patch.position.set(point.x,.029,point.z);
    }
    const pose=trackPose(distance);
    const horizonBlend=Math.min(1,Math.max(0,(distance-307)/57));
    skyline.position.set(pose.x,0,pose.z);
    skyline.rotation.y=-pose.angle;
    if (art) art[LIGHTHOUSE][0].opacity=1-horizonBlend;
    else beacon.position.y=-18*horizonBlend;
    beacon.visible=horizonBlend<1;
    for (const {sprite,opacity} of harborHills) {
      sprite.visible=harbor>.01;
      sprite.material.opacity=harbor*opacity*(1-mist*.36);
    }
    terrain.update(distance,mist);
    for(const {cluster,x} of cloudGroups) cluster.position.x=x+Math.sin(time*.051+x)*3;
    for(const group of sections){
      group.visible=Math.abs(group.userData.distance-distance)<88;
      if(!group.visible) continue;
      for(const {wave,node,points} of group.userData.waves){
        const state=shoreWaveState(wave,time,mist);
        const alpha=state.alpha*(1-terrainBlend(wave.distance).harbor);
        node.visible=alpha>=.012;
        if(!node.visible) continue;
        node.material.color.copy(foam.color);
        node.material.opacity=alpha;
        for(let i=0;i<WAVE_SAMPLES;i++){
          const sample=shoreWavePoint(wave,state,i/(WAVE_SAMPLES-1));
          const z=group.userData.distance-sample.distance;
          points.setXYZ(i*2,sample.x,-.145,z);
          points.setXYZ(i*2+1,sample.x+wave.side*sample.width,-.145,z);
        }
        points.needsUpdate=true;
      }
      const section=group.userData.distance/SHORE_SECTION;
      for(const {side,node} of group.userData.ripples){
        const ripple=openWaterRipple(section,side,time);
        node.position.x=ripple.x;
        node.position.z=group.userData.distance-ripple.distance;
        node.scale.x=ripple.width*ripple.brightness;
      }
    }
  }
  const terrain=trackTerrain(scene);
  return {update,setCoastArt,setTerrainArt:terrain.setArt};
}
