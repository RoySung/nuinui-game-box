import {LANE_WIDTH} from './run.mjs';
import {LOOKOUT_HEIGHT,LOOKOUT_HALF_LENGTH,LOOKOUT_LANDING,LOOKOUT_HALF_WIDTH,BOWL_RADIUS,BOWL_DEPTH,lookoutDeckHeight} from './lookout.mjs';

const TAU=Math.PI*2;
const rim=Array.from({length:41},(_,i)=>{
  const angle=i/40*TAU;
  return [Math.cos(angle),Math.sin(angle)];
});
const planks=['#e8b987','#ecc08e','#e6b585','#edc293'];

function trace(ctx,points){
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.closePath();
}
function paint(ctx,points,color){
  ctx.beginPath();
  trace(ctx,points);
  ctx.fillStyle=color;
  ctx.fill();
}
function bowlPoints(deck,project){
  const center=deck.lane*LANE_WIDTH;
  return rim.map(([x,z])=>project(center+x*BOWL_RADIUS,deck.distance+z*BOWL_RADIUS,LOOKOUT_HEIGHT));
}
function stroke(ctx,points,color,width){
  ctx.beginPath();
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.stroke();
}

function bowlWall(deck,project){
  const center=deck.lane*LANE_WIDTH;
  const points=[];
  for(let i=0;i<=20;i++){
    const angle=Math.PI-i/20*Math.PI;
    const arc=Math.sin(angle);
    points.push(project(center+Math.cos(angle)*BOWL_RADIUS,deck.distance-.5*BOWL_RADIUS*arc,
      LOOKOUT_HEIGHT-BOWL_DEPTH*.865*arc));
  }
  return points;
}

export function drawBowlFront(ctx,deck,project){
  const points=bowlPoints(deck,project);
  const lip=points.slice(20,41);
  const wall=bowlWall(deck,project);
  const mid=wall[10], scale=mid[2];
  ctx.save();
  ctx.lineCap='round';
  ctx.lineJoin='round';
  const tint=ctx.createLinearGradient(0,points[30][1],0,mid[1]+1);
  tint.addColorStop(0,'#aeebf418');
  tint.addColorStop(.65,'#73bed94c');
  tint.addColorStop(1,'#70b1c58a');
  paint(ctx,lip.concat(wall.slice().reverse()),tint);
  stroke(ctx,wall,'#5396a9b5',Math.max(.65,scale*.021));
  stroke(ctx,wall.slice(3,18).map(([x,y])=>[x,y-scale*.036]),'#f6fcf0b7',Math.max(.45,scale*.014));
  const shine=wall.slice(1,8).map(([x,y],i)=>[x+scale*.016,y-scale*(.05+i*.009)]);
  stroke(ctx,shine,'#fffdf0e8',Math.max(.6,scale*.024));
  stroke(ctx,lip,'#4b97abaa',Math.max(1,scale*.051));
  stroke(ctx,lip.map(([x,y])=>[x,y-scale*.017]),'#ecfdfff2',Math.max(.65,scale*.027));
  ctx.restore();
}

function drawBowlInterior(ctx,points){
  const left=points[20], right=points[0], scale=left[2];
  const tint=ctx.createLinearGradient(left[0],points[10][1],right[0],points[30][1]);
  tint.addColorStop(0,'#87c8d06e');
  tint.addColorStop(.37,'#e4f7ef38');
  tint.addColorStop(.70,'#96c5c747');
  tint.addColorStop(1,'#6eabb76b');
  paint(ctx,points,tint);
  const back=points.slice(0,21);
  stroke(ctx,back,'#5d98a6a8',Math.max(.8,scale*.044));
  stroke(ctx,back.slice(2,18).map(([x,y])=>[x,y-scale*.013]),'#e8f8efe6',Math.max(.55,scale*.021));
  stroke(ctx,points.slice(4,10).map(([x,y])=>[x-scale*.035,y+scale*.035]),'#fffff3b5',Math.max(.4,scale*.015));
}

export function drawLookout(ctx,deck,project,distance,frontOnly=false){
  const center=deck.lane*LANE_WIDTH;
  const near=distance-deck.distance-5.2;
  const at=(x,z,lift)=>project(center+x,deck.distance+z,lift);
  const deckTop=lookoutDeckHeight;
  const top=(x,z)=>at(x,z,deckTop(z));
  const w=LOOKOUT_HALF_WIDTH;
  const far=frontOnly?Math.min(LOOKOUT_HALF_LENGTH,distance-deck.distance-.18):LOOKOUT_HALF_LENGTH;
  if(near>=LOOKOUT_HALF_LENGTH || far<=-LOOKOUT_HALF_LENGTH) return;
  ctx.save();
  const start=Math.max(-LOOKOUT_HALF_LENGTH,near);
  if(!frontOnly) paint(ctx,[at(-w*.92,start,0),at(w*1.29,start,0),at(w*1.29,LOOKOUT_HALF_LENGTH,0),at(-w*.92,LOOKOUT_HALF_LENGTH,0)],'#76562f24');
  for(const z of [-LOOKOUT_LANDING,LOOKOUT_LANDING]){
    if(z<near || z>far) continue;
    for(const x of [-.93,.93]){
      const foot=at(x,z,0), end=at(x,z,LOOKOUT_HEIGHT+.06);
      const width=end[2]*.19;
      ctx.fillStyle=frontOnly?'transparent':'#6b512849';
      ctx.beginPath();
      ctx.ellipse(foot[0]+width*.34,foot[1],width*.96,width*.28,0,0,TAU);
      ctx.fill();
      const wood=ctx.createLinearGradient(end[0]-width/2,0,end[0]+width/2,0);
      wood.addColorStop(0,'#d5a269');
      wood.addColorStop(.36,'#eab781');
      wood.addColorStop(1,'#aa794c');
      ctx.fillStyle=wood;
      ctx.beginPath();
      ctx.roundRect(end[0]-width/2,end[1],width,Math.max(1,foot[1]-end[1]),width*.26);
      ctx.fill();
    }
  }
  for(let i=0;i<26;i++){
    const z1=-LOOKOUT_HALF_LENGTH+i*(LOOKOUT_HALF_LENGTH*2/26);
    const z2=Math.min(far,-LOOKOUT_HALF_LENGTH+(i+1)*(LOOKOUT_HALF_LENGTH*2/26));
    if(z2<=Math.max(near,z1)) continue;
    const z=Math.max(near,z1);
    const left=top(-w,z),right=top(w,z),edge=top(w,z2);
    paint(ctx,[right,edge,at(w,z2,Math.max(0,deckTop(z2)-.11)),
      at(w,z,Math.max(0,deckTop(z)-.11))],'#b78050');
    // Clip the deck plank to its trapezoid before cutting out the well.
    ctx.save();
    ctx.beginPath();
    trace(ctx,[left,right,edge,top(-w,z2)]);
    ctx.clip();
    ctx.beginPath();
    trace(ctx,[left,right,edge,top(-w,z2)]);
    if(z2>=-BOWL_RADIUS && z<=BOWL_RADIUS) trace(ctx,bowlPoints(deck,project));
    ctx.fillStyle=planks[i%planks.length];
    ctx.fill('evenodd');
    if(z2<-BOWL_RADIUS || z>BOWL_RADIUS){
      ctx.strokeStyle='#9b6e4433';
      ctx.lineWidth=Math.max(.45,left[2]*.009);
      for(let j=1;j<4;j++){
        const depth=z+(z2-z)*j/4;
        const a=top(-w*(.95-.07*((i+j)%3)),depth);
        const b=top(w*.88,depth);
        const offset=((i+j)%3-1)*left[2]*.024;
        ctx.beginPath();
        ctx.moveTo(a[0],a[1]);
        ctx.bezierCurveTo(a[0]+(b[0]-a[0])*.31,a[1]+offset,b[0]-(b[0]-a[0])*.28,b[1]-offset,b[0],b[1]);
        ctx.stroke();
      }
    }
    ctx.restore();
    if(z2<-BOWL_RADIUS || z>BOWL_RADIUS){
      ctx.strokeStyle='#9e724570';
      ctx.lineWidth=Math.max(.55,left[2]*.012);
      ctx.beginPath();
      ctx.moveTo(left[0],left[1]); ctx.lineTo(right[0],right[1]); ctx.stroke();
    }
  }
  if(near<BOWL_RADIUS && far>=BOWL_RADIUS){
    const points=bowlPoints(deck,project);
    drawBowlInterior(ctx,points);
    drawBowlFront(ctx,deck,project);
  } else if(frontOnly && near<0 && far>=-BOWL_RADIUS) {
    drawBowlFront(ctx,deck,project);
  }
  ctx.restore();
}
