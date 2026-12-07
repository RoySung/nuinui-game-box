import {trackPose} from './track.mjs';
import * as T from './vendor/three.module.min.js';
import {FINISH} from './coast-course.mjs';
import {LANE_WIDTH,powerHop,powerRush} from './run.mjs';
import {island,prop,shadow,createObstacleMaterials} from './island.mjs';
import {createKitten} from './kitten-model.mjs';
import {spriteKitten,spriteMaterials,spritePickup} from './sprite-scene.mjs';
import {ENTRY_VIEWS} from './entry-jump.mjs';
import {openingFraming,REAR_SPRITE_HEIGHT} from './opening-framing.mjs';

export function coastWebGL(canvas,context,{atlas,obstacleArt,entryAtlas},course) {
  const renderer = new T.WebGLRenderer({canvas,context,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.6));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.23;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(45,1,.08,185);
  const coast = island(scene,FINISH);
  const materials=atlas ? spriteMaterials(atlas) : null;
  const entryMaterials=materials && entryAtlas ? spriteMaterials(entryAtlas,ENTRY_VIEWS/2,ENTRY_VIEWS-1) : null;
  const cat = materials ? spriteKitten(materials,entryMaterials) : createKitten();
  const contact = shadow(scene,1.75,1.91);
  scene.add(cat.root);
  const obstacleMaterials=createObstacleMaterials(obstacleArt);
  const models = course.map(item=>{
    let model;
    if (materials && (item.type==='tuna' || item.type==='treat')) {
      const group=new T.Group();
      shadow(group,item.type==='tuna'?1.01:.88,.55);
      model=spritePickup(item.type,group,materials);
    } else {
      model=prop(item.type,obstacleMaterials);
    }
    const p=trackPose(item.distance,item.lane*LANE_WIDTH);
    model.group.position.set(p.x,item.height??0,p.z);
    model.group.rotation.y=-p.angle;
    scene.add(model.group);
    return {item,model};
  });
  const worldPoint = new T.Vector3(), worldTop = new T.Vector3(), cameraUp = new T.Vector3();
  let width=0,height=0,baseFov=45;

  function resize(w,h) {
    width=w;
    height=h;
    camera.aspect=w/h;
    baseFov=camera.aspect<.54?52:45;
    camera.fov=baseFov;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
  }

  function draw({run,player=run,entry=null,reveal=1,delta,time,playing,animating,reducedMotion}) {
    if (!width || !height) return;
    if (animating) cat.update(player,delta,time,playing,entry);
    if (!atlas) cat.root.position.y=player.ground+player.y+(player.power>0 && !player.crouch && player.y<.04 ? powerHop(player.power):0);
    const position=trackPose(run.distance+(entry?.depth??0),player.x);
    cat.root.position.x=position.x;
    cat.root.position.z=position.z;
    cat.root.rotation.y=-position.angle+(atlas?0:entry?.yaw??0);
    contact.position.set(position.x,player.ground+.014,position.z+.12);
    const shadowScale = 1 / (1 + player.y*.35);
    contact.scale.set(1.7*shadowScale,1.72*shadowScale,1);

    coast.update(run.distance,time);
    for (const {item,model} of models) {
      const depth=item.distance-run.distance;
      model.group.visible=depth>-9 && depth<86 && !run.used.has(item.id);
      if (model.group.visible && model.floating) {
        model.floating.position.y=model.baseY+(item.airLift??0)+Math.sin(time*3.4+item.distance*.41)*.082;
        if (model.animate) model.animate(time,item.distance);
        else model.floating.rotation.y=-.18+Math.sin(time*2.2+item.distance*.16)*.26;
      }
    }
    const fov=baseFov+(reducedMotion?0:3.6*powerRush(run.power));
    if(camera.fov!==fov) {
      camera.fov=fov;
      camera.updateProjectionMatrix();
    }
    const behind=trackPose(run.distance-7.75,run.x*.60);
    const ahead=trackPose(run.distance+13,run.x*.26);
    camera.position.set(behind.x,4.85+run.y*.16+run.ground*.40,behind.z);
    camera.lookAt(ahead.x,.67+run.ground*.25,ahead.z);
    cat.root.scale.setScalar(1);
    if (reveal<1 && materials) {
      camera.updateMatrixWorld();
      const cameraDepth=-worldPoint.copy(cat.root.position).applyMatrix4(camera.matrixWorldInverse).z;
      const pixelsPerUnit=height*camera.projectionMatrix.elements[5]/(2*cameraDepth);
      const footY=(1-worldPoint.copy(cat.root.position).project(camera).y)*height/2;
      const framing=openingFraming(reveal,width,height,footY,REAR_SPRITE_HEIGHT*pixelsPerUnit);
      cameraUp.setFromMatrixColumn(camera.matrixWorld,1);
      cat.root.position.addScaledVector(cameraUp,-framing.offsetY/pixelsPerUnit);
      cat.root.scale.set(framing.scaleX,framing.scaleY,1);
    }
    renderer.render(scene,camera);
  }

  function project(x,depth,run,lift) {
    const point=trackPose(run.distance+depth,x);
    worldPoint.set(point.x,lift,point.z).project(camera);
    worldTop.set(point.x,lift+1,point.z).project(camera);
    const scale=Math.abs(worldTop.y-worldPoint.y)*height/2;
    return [(worldPoint.x+1)*width/2,(1-worldPoint.y)*height/2,scale];
  }

  return {resize,draw,project,reset:cat.reset,setCoastArt:coast.setCoastArt,setTerrainArt:coast.setTerrainArt};
}
