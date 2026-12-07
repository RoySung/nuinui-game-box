import {LIGHTHOUSE,TERRAIN_RANGES,TRACK_WIDTH,quayEdge,sceneryForSection,terrainBlend} from './track.mjs';
import {MATERIAL_LENGTH,sceneryHeight,sceneryShadow} from './terrain-art.mjs';
import {terrainSprite} from './terrain-atlas.mjs';
import {coastRandom} from './coast-weather.mjs';

const SPACING=8;
const MATERIAL_WIDTHS=[['harbor',4.91],['cape',4.76]];
const sectionCache=new Map();
function sectionScenery(section) {
  if (!sectionCache.has(section)) sectionCache.set(section,sceneryForSection(section,SPACING));
  return sectionCache.get(section);
}

export function drawTerrainSurface(ctx,run,project,art) {
  const near=run.distance-6, far=run.distance+128;
  if (far<TERRAIN_RANGES.pine[0]) return;
  function strip(start,end,left,right,color,alpha=1) {
    const points=[];
    for (const at of [start,end]) {
      for (const side of (at===start?[left,right]:[right,left])) points.push(project(typeof side==='function'?side(at):side,at-run.distance));
    }
    ctx.beginPath();
    points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fillStyle=color;
    ctx.globalAlpha=alpha;
    ctx.fill();
  }
  const step=1.6;
  for(let start=Math.floor(far/step)*step;start>=near;start-=step) {
    const end=start+step+.035;
    const {pine,harbor,cape}=terrainBlend(start+step/2);
    const n=coastRandom(Math.floor(start/step));
    if (pine>.01) {
      const bank=d=>-9.6-.62*Math.sin(d*.15)-.22*Math.sin(d*.49);
      const verge=d=>-4.18+.48*Math.sin(d*.19)+.17*Math.sin(d*.43);
      strip(start,end,bank,verge,'#a4a777',pine*.93);
      strip(start,end,d=>bank(d)+.38,d=>verge(d)-.30,'#829258',pine*.33);
      strip(start,end,d=>verge(d)-.36,d=>verge(d)+.35,'#b8aa74',pine*.30);
    }
    if (harbor>.01) {
      const quay=quayEdge(start,harbor);
      strip(start,end,quay-.20,-TRACK_WIDTH,'#8f9483',harbor*.96);
      strip(start,end,quay,-TRACK_WIDTH,'#c1b59a',harbor);
      strip(start,start+.065,quay+.20,-TRACK_WIDTH,'#9f9986',harbor*.52);
      if (!art.harbor) {
        strip(start,start+.048,-TRACK_WIDTH,TRACK_WIDTH,'#987254',harbor*.65);
        strip(start+.048,end,-TRACK_WIDTH,TRACK_WIDTH,n>.5?'#e7c6a1':'#dfbd95',harbor);
      }
      strip(start,end,-TRACK_WIDTH,-4.87,'#b89770',harbor);
      strip(start,end,4.87,TRACK_WIDTH,'#b89770',harbor);
    }
    if (cape>.01) {
      strip(start,end,-8.8,-4.6,'#aab19f',cape);
      if (!art.cape) {
        strip(start,end,-4.76,4.76,n>.62?'#d1c3aa':'#d6cab3',cape);
        const seam=(n-.5)*6;
        strip(start,end,seam,seam+.025,'#aca08b',cape*.45);
        strip(start,start+.045,-4.7,4.7,'#a29783',cape*.32);
      }
    }
  }
  // The continuous quay and the weathered edging anchor the harbor sprites.
  for(let start=Math.floor(far/SPACING)*SPACING+1;start>=near;start-=SPACING) {
    const blend=terrainBlend(start).harbor;
    const strength=Math.min(blend,terrainBlend(start+SPACING).harbor);
    if(strength<.28) continue;
    const [x,y,s]=project(5.23,start-run.distance);
    const [endX,endY,endS]=project(5.23,start+SPACING-run.distance);
    ctx.globalAlpha=(strength-.28)/.72*.74;
    ctx.lineWidth=Math.max(.55,s*.042);
    ctx.strokeStyle='#aa8a69';
    ctx.beginPath();
    ctx.moveTo(x,y-s*.41);
    ctx.quadraticCurveTo((x+endX)/2,(y+endY)/2-(s+endS)*.13,endX,endY-endS*.40);
    ctx.stroke();
  }
  ctx.globalAlpha=1;
}

export function drawTerrainMaterials(ctx,run,project,art,height,top,mist) {
  if (!art.harbor && !art.cape) return;
  const worldAt=y=>run.distance+13*height*.54/(y-height*.173)-13;
  if (worldAt(top)<TERRAIN_RANGES.harbor[0]) return;
  ctx.save();
  ctx.translate(0,height);
  ctx.scale(1,-1);
  for (let y=top; y<height;) {
    const band=Math.min(height-y,y<height*.43?2:4);
    const world=worldAt(y+band*.5);
    const blend=terrainBlend(world);
    for (const [kind,width] of MATERIAL_WIDTHS) {
      const material=art[kind], alpha=blend[kind];
      if (!material || alpha<.008) continue;
      const m=MATERIAL_LENGTH[kind];
      const textureRow=d=>((d%m+m)%m)/m*material.height;
      const near=textureRow(worldAt(y+band)), far=textureRow(worldAt(y));
      const row=far>near?near:Math.min(material.height-1,textureRow(world));
      const rows=Math.min(material.height-row,far>near?Math.max(1,far-near):1);
      const left=project(-width,world-run.distance)[0],right=project(width,world-run.distance)[0];
      ctx.globalAlpha=alpha;
      ctx.drawImage(material,0,row,material.width,rows,left,height-y-band,right-left,band+.12);
      if (mist>.1) {
        ctx.globalAlpha=alpha*mist*.22;
        ctx.fillStyle='#dce4da';
        ctx.fillRect(left,height-y-band,right-left,band+.12);
      }
    }
    y+=band;
  }
  ctx.restore();
}

export function drawTerrainScenery(ctx,run,project,mist,atlas,shadows) {
  if(run.distance+98<TERRAIN_RANGES.pine[0]) return;
  const section=Math.floor(run.distance/SPACING);
  const items=[];
  for(let at=section-1;at<=section+12;at++) items.push(...sectionScenery(at));
  items.push(LIGHTHOUSE);
  items.sort((a,b)=>b.distance-a.distance);
  if (shadows) for (const {kind,x,distance,size} of items) {
    const shadow=sceneryShadow[kind], depth=distance-run.distance;
    if (!shadow || depth< -6 || depth>94) continue;
    const [px,py,scale]=project(x+shadow.offset*size,depth-.50);
    const w=scale*size*shadow.width,h=scale*size*shadow.length*.43;
    if (px+w<0 || px-w>ctx.canvas.clientWidth) continue;
    ctx.globalAlpha=shadow.opacity*(1-mist*.60)*Math.min(1,(94-depth)/16);
    ctx.drawImage(shadows[kind==='pine'?1:0],px-w/2,py-h/2,w,h);
  }
  ctx.globalAlpha=1;
  for(const {kind,x,distance,size} of items) {
    const depth=distance-run.distance;
    if (depth< -5 || depth>(kind==='lighthouse'?140:98)) continue;
    const [px,py,scale]=project(x,depth);
    const s=scale*size;
    if (px+s*5<0 || px-s*5>ctx.canvas.clientWidth) continue;
    ctx.save();
    ctx.translate(px,py);
    ctx.scale(s,s);
    const range=kind==='lighthouse'?140:98;
    ctx.globalAlpha=(1-mist*.30*Math.min(1,Math.max(0,depth/72)))*Math.min(1,(range-depth)/14);
    const frame=atlas && terrainSprite(kind,distance);
    if (frame) {
      const [sx,sy,sw,sh,anchor=.5]=frame, h=sceneryHeight[kind], w=h*sw/sh;
      ctx.drawImage(atlas,sx,sy,sw,sh,-w*anchor,-h,w,h);
    } else paintTerrainProp(ctx,kind);
    ctx.restore();
  }
}

export function paintTerrainProp(ctx,kind) {
  function oval(x,y,rx,ry,color) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    ctx.fill();
  }
  function face(points,color,radius=0) {
    ctx.fillStyle=color;
    ctx.beginPath();
    if (radius) {
      points.forEach(([x,y],i)=>{
        const [px,py]=points[(i+points.length-1)%points.length];
        const [nx,ny]=points[(i+1)%points.length];
        const start=[x+(px-x)*radius,y+(py-y)*radius];
        if(i) ctx.lineTo(...start);
        else ctx.moveTo(...start);
        ctx.quadraticCurveTo(x,y,x+(nx-x)*radius,y+(ny-y)*radius);
      });
    } else points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fill();
  }
  function box(x,y,w,h,color) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,.045);
    ctx.fill();
  }
  if(kind==='pine') {
    oval(0,-.08,1.65,.32,'#768557');
    face([[-.23,0],[.24,0],[.35,-1.75],[.94,-2.55],[.73,-2.72],[.24,-2.24],[.36,-3.8],[.10,-3.8],[-.09,-2.47],[-.87,-2.90],[-.92,-2.72],[-.16,-1.97]],'#967c59');
    for (const [x,y,w,h] of [[-.78,-2.96,1.05,.39],[.75,-2.72,1.17,.43],[.04,-3.67,1.53,.62],[.39,-4.02,.94,.50]]) {
      oval(x,y,w,h,'#526d4c');
      oval(x-.13,y-.15,w*.92,h*.87,'#8da469');
      oval(x-.27,y-.26,w*.65,h*.63,'#a3b57b');
    }
  } else if(kind==='bollard') {
    oval(0,0,.30,.095,'#66524445');
    box(-.13,-.75,.26,.75,'#ac8d6b');
    oval(0,-.73,.13,.055,'#dbc29a');
    box(-.16,-.53,.32,.09,'#e0c8a4');
  } else if(kind==='cottage') {
    oval(0,-.02,1.8,.27,'#737c7140');
    box(-1.38,-1.73,2.65,1.73,'#e8d3b4');
    face([[.58,-1.72],[1.25,-1.72],[1.25,-.06],[.58,-.06]],'#d1b798');
    face([[-1.62,-1.68],[-.76,-2.53],[.69,-2.53],[1.48,-1.68]],'#748b8e');
    face([[-1.62,-1.68],[-.76,-2.53],[-.25,-1.68]],'#9aa8a4');
    box(-.36,-.83,.46,.83,'#98836c');
    box(-1.04,-1.23,.44,.44,'#829a9d');
    box(.60,-1.13,.38,.39,'#829a9d');
  } else if(kind==='boat') {
    oval(0,.07,2.07,.34,'#759fa333');
    face([[-1.99,-.37],[1.82,-.37],[1.40,.02],[-1.31,.04]],'#658e97');
    face([[-1.99,-.37],[1.82,-.37],[1.68,-.22],[-1.77,-.22]],'#ead8b7');
    box(-.70,-1.11,1.29,.74,'#f0e0c5');
    box(-.55,-.96,.35,.30,'#7f9da3');
    box(.01,-.96,.41,.30,'#7f9da3');
    box(-.82,-1.17,1.52,.13,'#80999a');
    box(.74,-1.67,.08,1.36,'#a48768');
    face([[.81,-1.62],[1.48,-1.52],[.81,-1.30]],'#d79c67');
    oval(-.91,-.24,.14,.17,'#dca379');
  } else if(kind==='rock') {
    face([[-2.04,.03],[-1.64,-1.58],[-.79,-2.44],[.64,-2.32],[1.45,-1.31],[1.83,.04]],'#9aaba3',.20);
    face([[-2.04,.03],[-1.64,-1.58],[-.79,-2.44],[.10,-1.61],[-.19,-.59]],'#b9c0af',.16);
    face([[.10,-1.61],[.64,-2.32],[1.45,-1.31],[1.83,.04],[-.19,-.59]],'#83988e',.16);
    oval(-.50,-.13,1.57,.21,'#9ba88b');
  } else if(kind==='lighthouse') {
    oval(0,0,2.33,.42,'#a1a895');
    face([[-.98,0],[.98,0],[.66,-4.64],[-.66,-4.64]],'#f1e6d1');
    face([[.17,0],[.98,0],[.66,-4.64],[.22,-4.64]],'#dcccb5');
    box(-.90,-4.84,1.8,.25,'#ad796c');
    box(-.59,-5.72,1.18,.92,'#83a0a2');
    box(-.08,-5.73,.16,.98,'#f4ded0');
    face([[-.84,-5.69],[0,-6.41],[.84,-5.69]],'#ba7666');
    box(-.26,-.72,.52,.72,'#a49179');
  }
}
