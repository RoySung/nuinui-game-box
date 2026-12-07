import * as T from './vendor/three.module.min.js';
import {CELL_WIDTH,CELL_HEIGHT,FOOT_ANCHOR,TUNA,TREAT,ATLAS_COLUMNS,ATLAS_FRAMES,REAR_IDLE_FRAME,createSpriteAnimator} from './sprite-poses.mjs';
import {REAR_SPRITE_WIDTH,REAR_SPRITE_HEIGHT} from './opening-framing.mjs';

export function spriteMaterials(atlas,columns=ATLAS_COLUMNS,frames=ATLAS_FRAMES) {
  const source=new T.Texture(atlas);
  source.colorSpace=T.SRGBColorSpace;
  source.minFilter=T.LinearFilter;
  source.magFilter=T.LinearFilter;
  source.generateMipmaps=false;
  source.needsUpdate=true;
  return Array.from({length:frames},(_,index)=>{
    const map=source.clone();
    map.repeat.set(CELL_WIDTH/atlas.width,CELL_HEIGHT/atlas.height);
    map.offset.set(index%columns*map.repeat.x,1-(Math.floor(index/columns)+1)*map.repeat.y);
    return new T.SpriteMaterial({map,transparent:true,alphaTest:.07,depthWrite:false,toneMapped:false});
  });
}

const sparkleShape = new T.Shape();
[[0,1],[.20,.20],[1,0],[.20,-.20],[0,-1],[-.20,-.20],[-1,0],[-.20,.20]]
  .forEach(([x,y],i)=>i?sparkleShape.lineTo(x,y):sparkleShape.moveTo(x,y));
sparkleShape.closePath();
const sparkleGeometry = new T.ShapeGeometry(sparkleShape);
const cream=new T.MeshBasicMaterial({color:0xffe6a2,side:T.DoubleSide,toneMapped:false});
const gold=new T.MeshBasicMaterial({color:0xffb74d,side:T.DoubleSide,toneMapped:false});

function glints(parent,material,count) {
  return Array.from({length:count},()=>{
    const glint = new T.Mesh(sparkleGeometry,material);
    parent.add(glint);
    return glint;
  });
}

export function spriteKitten(materials,entryMaterials) {
  const root=new T.Group();
  const sprite=new T.Sprite(materials[0]);
  sprite.frustumCulled=false;
  sprite.center.set(.5,1-FOOT_ANCHOR);
  sprite.scale.set(REAR_SPRITE_WIDTH,REAR_SPRITE_HEIGHT,1);
  root.add(sprite);
  const animator=createSpriteAnimator();
  const puffShape=new T.CircleGeometry(1,12);
  const puffs=Array.from({length:2},()=>{
    const puff=new T.Mesh(puffShape,new T.MeshBasicMaterial({
      color:0xd7b47b,transparent:true,depthWrite:false,toneMapped:false,
    }));
    root.add(puff);
    return puff;
  });
  function update(run,delta,time,playing,entry) {
    const pose=animator.sample(run,time,playing);
    root.position.set(run.x,(run.ground??0)+run.y,-run.distance);
    sprite.position.y=pose.lift;
    const turnMaterial=entry?.frame?entryMaterials?.[entry.frame-1]:null;
    const frame=!playing && entry ? REAR_IDLE_FRAME : pose.frame;
    sprite.material=turnMaterial??materials[frame];
    sprite.material.rotation=pose.tilt-(entry?.roll??0);
    sprite.scale.y=REAR_SPRITE_HEIGHT*pose.heightScale;
    puffs.forEach((puff,i)=>{
      puff.visible=!!pose.dust;
      if(!pose.dust) return;
      const {side,age}=pose.dust;
      puff.position.set(side*(.25+.14*age+.09*i),.06+.14*age+.05*i,.30+.56*age+.15*i);
      puff.scale.setScalar((.046+.061*age)*(1-.23*i));
      puff.material.opacity=.55*(1-age)**1.5;
    });

  }
  return {root,update,reset:animator.reset};
}

export function spritePickup(type,group,materials) {
  const tuna=type==='tuna';
  const floating=new T.Group();
  floating.position.y=tuna?.59:.85;
  group.add(floating);
  const sprite=new T.Sprite(materials[tuna?TUNA:TREAT].clone());
  const width=tuna?1.14:1.16;
  sprite.scale.set(width,width*CELL_HEIGHT/CELL_WIDTH,1);
  floating.add(sprite);
  const sparks=glints(floating,tuna?cream:gold,tuna?1:3);
  function animate(time, distance) {
    const phase=time*3+distance*.37;
    sprite.material.rotation=(tuna?0:-.15)+Math.sin(phase)*.10;
    for(let i=0;i<sparks.length;i++) {
      const angle=phase+i*Math.PI*2/3;
      sparks[i].position.set(Math.cos(angle)*(tuna?.44:.54),Math.sin(angle)*(tuna?.20:.52),.04);
      sparks[i].scale.setScalar(.045+.021*Math.sin(angle*2));
    }
  }
  return {group,floating,baseY:floating.position.y,animate};
}
