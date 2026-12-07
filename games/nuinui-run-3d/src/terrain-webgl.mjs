import {MATERIAL_LENGTH,makeTerrainShadow,sceneryHeight,sceneryShadow} from './terrain-art.mjs';
import {terrainSprite} from './terrain-atlas.mjs';
import * as T from './vendor/three.module.min.js';
import {FINISH,LIGHTHOUSE,TERRAIN_RANGES,TRACK_WIDTH,quayEdge,sceneryForSection,terrainBlend,trackPose} from './track.mjs';
import {paintTerrainProp} from './terrain-canvas.mjs';
import {coastRandom} from './coast-weather.mjs';

const SPACING=8;
const spriteDimensions={
  pine:[3.7,4.8], cottage:[3.6,2.9], boat:[4.35,1.95],
  rock:[4.4,2.78], bollard:[.69,1.0], lighthouse:[5,6.78],
};
const UNITS=64, MARGIN=.38;

function makeSpriteMaterial(kind) {
  const [width,height]=spriteDimensions[kind];
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(width*UNITS);
  canvas.height=Math.round(height*UNITS);
  const ctx=canvas.getContext('2d');
  ctx.translate(canvas.width/2,canvas.height-MARGIN*UNITS);
  ctx.scale(UNITS,UNITS);
  paintTerrainProp(ctx,kind);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return new T.SpriteMaterial({map,transparent:true,alphaTest:.025,depthWrite:false,toneMapped:false});
}

function surface(scene,begin,end,biome,height) {
  const xyz=[], rgba=[];
  const color=new T.Color();
  function strip(start,stop,left,right,tint) {
    color.setHex(tint);
    for (const [d,x] of [[start,left],[start,right],[stop,left],[stop,left],[start,right],[stop,right]]) {
      const p=trackPose(d,x);
      xyz.push(p.x,height,p.z);
      rgba.push(color.r,color.g,color.b,terrainBlend(d)[biome]);
    }
  }
  const step=1.60;
  for(let start=begin;start<end;start+=step) {
    const stop=Math.min(end,start+step);
    const noise=coastRandom(Math.floor(start/step));
    if(biome==='pine') {
      const bank=-9.6-.62*Math.sin(start*.15)-.22*Math.sin(start*.49);
      const verge=-4.18+.48*Math.sin(start*.19)+.17*Math.sin(start*.43);
      strip(start,stop,bank,verge,0xa4a777);
    } else if(biome==='harbor') {
      const quay=quayEdge(start,terrainBlend(start).harbor);
      strip(start,stop,quay-.2,quay,0x8f9483);
      strip(start,stop,quay,-TRACK_WIDTH,0xc1b59a);
      strip(start,start+.05,-TRACK_WIDTH,TRACK_WIDTH,0xab8a67);
      strip(start+.05,stop,-4.9,4.9,noise>.5?0xe7c6a1:0xdfbd95);
      strip(start+.05,stop,-TRACK_WIDTH,-4.9,0xb89770);
      strip(start+.05,stop,4.9,TRACK_WIDTH,0xb89770);
    } else {
      strip(start,stop,-8.8,-4.6,0xaab19f);
      strip(start,start+.048,-4.76,4.76,0xaaa08c);
      strip(start+.048,stop,-4.76,4.76,noise>.62?0xd1c3aa:0xd6cab3);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
  const mesh = new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false}));
  mesh.renderOrder=-1;
  scene.add(mesh);
}

function detailedSurface(scene,image,biome,begin,end,width,height) {
  const xyz=[],uv=[],rgba=[];
  const add=(d,x,u)=>{
    const p=trackPose(d,x);
    xyz.push(p.x,height,p.z);
    uv.push(u,1-d/MATERIAL_LENGTH[biome]);
    rgba.push(1,1,1,terrainBlend(d)[biome]);
  };
  for(let d=begin;d<end;d+=1.6) {
    const next=Math.min(end,d+1.6);
    add(d,-width,0); add(d,width,1); add(next,-width,0);
    add(next,-width,0); add(d,width,1); add(next,width,1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgba,4));
  const map=new T.Texture(image);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapT=T.RepeatWrapping;
  map.needsUpdate=true;
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({map,vertexColors:true,transparent:true,depthWrite:false,toneMapped:false}));
  mesh.renderOrder=-.9;
  scene.add(mesh);
}

export function trackTerrain(scene) {
  const {pine,harbor,cape}=TERRAIN_RANGES;
  surface(scene,pine[0],harbor[1],'pine',.019);
  surface(scene,harbor[0],cape[1],'harbor',.021);
  surface(scene,cape[0],FINISH+34,'cape',.023);
  const mats=new Map();
  const sprites=[];
  const shadowNodes=[];
  const shadowGeometry=new T.PlaneGeometry(1,1);
  const entries=[];
  for(let index=Math.floor(pine[0]/SPACING);index<=Math.ceil((FINISH+32)/SPACING);index++) {
    entries.push(...sceneryForSection(index,SPACING));
  }
  entries.push(LIGHTHOUSE);
  for (const {kind,x,distance,size} of entries) {
    if (!mats.has(kind)) mats.set(kind,makeSpriteMaterial(kind));
    const sprite=new T.Sprite(mats.get(kind).clone());
    const [width,height]=spriteDimensions[kind];
    const point=trackPose(distance,x);
    sprite.center.set(.5,MARGIN/height);
    sprite.position.set(point.x,kind==='boat'?-.12:.026,point.z);
    sprite.scale.set(width*size,height*size,1);
    scene.add(sprite);
    sprites.push({sprite,distance,kind,x,size,range:kind==='lighthouse'?140:98});
  }
  function setArt({atlas,harbor:wood,cape:stone}) {
    if (wood) detailedSurface(scene,wood,'harbor',harbor[0],cape[1],4.91,.024);
    if (stone) detailedSurface(scene,stone,'cape',cape[0],FINISH+34,4.76,.025);
    const textures=new Map();
    if (atlas) {
      const source=new T.Texture(atlas);
      source.colorSpace=T.SRGBColorSpace;
      source.needsUpdate=true;
      for (const {sprite,kind,distance,size} of sprites) {
        const frame=terrainSprite(kind,distance);
        if (!frame) continue;
        const [x,y,w,h,anchor=.5]=frame;
        if (!textures.has(frame)) {
          const map=source.clone();
          map.offset.set(x/atlas.width,1-(y+h)/atlas.height);
          map.repeat.set(w/atlas.width,h/atlas.height);
          textures.set(frame,map);
        }
        sprite.material.map=textures.get(frame);
        const height=sceneryHeight[kind]*size;
        sprite.center.set(anchor,0);
        sprite.scale.set(height*w/h,height,1);
      }
    }
    const masks=[false,true].map(dappled=>new T.CanvasTexture(makeTerrainShadow(dappled)));
    for (const {kind,x,distance,size} of sprites) {
      const shadow=sceneryShadow[kind];
      if (!shadow) continue;
      const map=masks[kind==='pine'?1:0];
      const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
      const mesh=new T.Mesh(shadowGeometry,material);
      const point=trackPose(distance-.5,x+shadow.offset*size);
      mesh.position.set(point.x,kind==='boat'?-.143:.027,point.z);
      mesh.rotation.x=-Math.PI/2;
      mesh.rotation.z=-point.angle;
      mesh.scale.set(shadow.width*size,shadow.length*size,1);
      mesh.renderOrder=-.5;
      scene.add(mesh);
      shadowNodes.push({mesh,distance,opacity:shadow.opacity});
    }
  }

  function update(distance,mist) {
    for (const {sprite,distance:at,range} of sprites) {
      const depth=at-distance;
      sprite.visible=depth>-12 && depth<range;
      if (sprite.visible) sprite.material.opacity=Math.min(1,(range-depth)/14);
    }
    for (const {mesh,distance:at,opacity} of shadowNodes) {
      const depth=at-distance;
      mesh.visible=depth>-12 && depth<94;
      if (mesh.visible) mesh.material.opacity=opacity*(1-mist*.60)*Math.min(1,(94-depth)/16);
    }
  }
  return {update,setArt};
}
