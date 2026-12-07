import {LANE_WIDTH,POWER_SECONDS,POWER_WARNING_SECONDS,RUN_CYCLE_METERS,powerRush} from './run.mjs';

const TAU=Math.PI*2;
const FOOTSTEP_METERS=RUN_CYCLE_METERS/2;
const PAW_FADE_SECONDS=.64;
const IMPACT_SECONDS=.48;
const SPILL_SECONDS=.92;
const toes=[
  [-.71,-.23,.20,.25,-.40],
  [-.27,-.57,.22,.27,-.16],
  [.27,-.57,.22,.27,.16],
  [.71,-.23,.20,.25,.40],
];
const streaks=Array.from({length:16},(_,i)=>({
  angle:(i%2?-.8:2.36)+Math.sin(i*7.3)*1.15, offset:(i*.381966)%1,
}));

function glow(ctx,x,y,radius,color) {
  const light=ctx.createRadialGradient(x,y,0,x,y,radius);
  light.addColorStop(0,color);
  light.addColorStop(1,'#ffd7a000');
  ctx.fillStyle=light;
  ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
}

function paw(ctx,x,y,radius,rotation=0) {
  if(ctx.globalAlpha<.02 || radius<=0) return;
  glow(ctx,x,y,radius*1.55,'#f7bc7095');
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(rotation);
  ctx.scale(radius,radius);
  const peach=ctx.createLinearGradient(0,-.84,0,.06);
  peach.addColorStop(0,'#fff3d9');
  peach.addColorStop(.38,'#f7b17c');
  peach.addColorStop(1,'#dc895c');
  ctx.fillStyle=peach;
  ctx.strokeStyle='#fff7dfbc';
  ctx.lineWidth=.038;
  for(const [tx,ty,rx,ry,tilt] of toes){
    ctx.beginPath();
    ctx.ellipse(tx,ty,rx,ry,tilt,0,TAU);
    ctx.fill();
    ctx.stroke();
  }

  const cream=ctx.createLinearGradient(0,.04,0,.77);
  cream.addColorStop(0,'#fff5d8');
  cream.addColorStop(.57,'#ffdfa9');
  cream.addColorStop(1,'#eda369');
  ctx.fillStyle=cream;
  ctx.beginPath();
  ctx.moveTo(0,.16);
  ctx.bezierCurveTo(-.21,-.05,-.45,.19,-.57,.40);
  ctx.bezierCurveTo(-.77,.73,-.45,.88,-.20,.75);
  ctx.quadraticCurveTo(0,.64,.20,.75);
  ctx.bezierCurveTo(.45,.88,.77,.73,.57,.40);
  ctx.bezierCurveTo(.45,.19,.21,-.05,0,.16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function catGlint(ctx,x,y,radius,rotation=0) {
  if(ctx.globalAlpha<.02 || radius<=0) return;
  glow(ctx,x,y,radius*1.9,'#ffc775ac');
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(rotation);
  ctx.scale(radius,radius);
  const light=ctx.createLinearGradient(0,-.96,0,.76);
  light.addColorStop(0,'#fff9e3');
  light.addColorStop(.48,'#ffe4a1');
  light.addColorStop(1,'#f0ae62');
  ctx.fillStyle=light;
  ctx.strokeStyle='#fff7dbc9';
  ctx.lineWidth=.075;
  ctx.beginPath();
  ctx.moveTo(-.86,-.10);
  ctx.quadraticCurveTo(-.92,-.94,-.72,-.90);
  ctx.quadraticCurveTo(-.58,-.91,-.28,-.56);
  ctx.quadraticCurveTo(0,-.64,.28,-.56);
  ctx.quadraticCurveTo(.58,-.91,.72,-.90);
  ctx.quadraticCurveTo(.92,-.94,.86,-.10);
  ctx.bezierCurveTo(1.19,.44,.69,.77,0,.77);
  ctx.bezierCurveTo(-.69,.77,-1.19,.44,-.86,-.10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function dot(ctx,x,y,radius) {
  ctx.fillStyle='#fff3ce';
  ctx.beginPath();
  ctx.ellipse(x,y,radius,radius,0,0,TAU);
  ctx.fill();
}

export function powerEffects(canvas,fishImage) {
  const ctx=canvas.getContext('2d');
  if(!ctx) return null;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let width=0,height=0,painted=false;
  let hits=[],prints=[],lastStep=null,spill=null;
  function resize(w,h) {
    width=w;
    height=h;
    const resolution=Math.min(devicePixelRatio||1,1.6);
    canvas.width=Math.max(1,Math.round(w*resolution));
    canvas.height=Math.max(1,Math.round(h*resolution));
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  }
  function event(type,item,time,run,lost) {
    if(type==='spill' && !motion.matches) {
      spill={x:run.x,distance:run.distance,lift:run.ground+run.y+.65,time,count:Math.min(12,lost)};
    }
    if(type==='smash') hits.push({x:item.lane*LANE_WIDTH,distance:item.distance,time,type:item.type});
  }
  function trackFootstep(run,time) {
    const step=Math.floor(run.distance/FOOTSTEP_METERS);
    if(!motion.matches && run.power>0 && !run.deckId && run.crouch<=0 && run.y<.037 && run.vy<=.15 && step!==lastStep) {
      const side=step%2?1:-1;
      prints.push({x:run.x+side*.31,distance:run.distance-.46,time,side});
    }
    // Steps crossed in the air or in a crouch must not leave a late print on landing.
    lastStep=run.power>0?step:null;
  }
  function draw(run,time,project,crouched) {
    if(!width || !height) return;
    const quiet=motion.matches;
    if(quiet) prints.length=0;
    if(quiet || (spill && time-spill.time>=SPILL_SECONDS)) spill=null;
    prints=prints.filter(print=>time-print.time<PAW_FADE_SECONDS);
    hits=hits.filter(hit=>time-hit.time<IMPACT_SECONDS);
    if(painted) ctx.clearRect(0,0,width,height);
    painted=run.power>0 || hits.length>0 || prints.length>0 || !!spill;
    if(!painted) return;

    ctx.save();
    for(const print of prints) {
      const t=(time-print.time)/PAW_FADE_SECONDS;
      const [x,y,s]=project(print.x,print.distance-run.distance,.025);
      if(s<=0 || y>height+s*.5) continue;
      ctx.globalAlpha=(1-t*t)**1.35;
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(1,.67);
      paw(ctx,0,0,s*.21,print.side*.16);
      ctx.restore();
      ctx.globalAlpha*=.78;
      dot(ctx,x-print.side*s*.15,y+s*.11,Math.max(1,s*.024));
      dot(ctx,x+print.side*s*.04,y+s*.17,Math.max(1,s*.015));
    }

    if(run.power>0){
      const rush=powerRush(run.power);
      const age=POWER_SECONDS-run.power;
      const ending=run.power<POWER_WARNING_SECONDS;
      const strength=Math.min(1,run.power/.38);
      const [x,y,s]=project(run.x,0,run.ground+run.y+(crouched?.36:.78));
      ctx.globalAlpha=strength*.54;
      glow(ctx,x,y,s*1.26,ending?'#ffd4a66b':'#ffdb9480');

      const orbitCount=quiet?2:3;
      for(let i=0;i<orbitCount;i++){
        const angle=quiet ? (i===0?-.32:Math.PI+.32) : age*4.35+i*TAU/orbitCount-.28;
        const depth=Math.sin(angle);
        const pulse=quiet?.85:.80+.20*Math.sin(age*9+i*2.1);
        const px=x+Math.cos(angle)*s*1.04;
        const py=y+depth*s*(crouched?.58:.90)-s*.12;
        const size=s*(.18+.042*depth)*(.86+.14*pulse);
        ctx.globalAlpha=strength*(.58+.32*pulse);
        catGlint(ctx,px,py,size,quiet?0:Math.cos(angle)*.26);
        if(!quiet){
          ctx.globalAlpha*=.75;
          dot(ctx,px-Math.sin(angle)*size*.68,py+Math.cos(angle)*size*1.34,Math.max(1,size*.14));
        }
      }

      if(!quiet){
        ctx.lineCap='round';
        ctx.strokeStyle='#fff7df';
        const horizon=height*.27;
        for(const line of streaks){
          const t=(line.offset+age*1.16)%1;
          const side=Math.sign(Math.cos(line.angle));
          const dx=side*(width*(.19+t*.33));
          const dy=height*(.12+t*.57)*(.62+Math.abs(Math.sin(line.angle))*.38);
          ctx.globalAlpha=Math.sin(Math.PI*t)*rush*(ending?.32:.52);
          ctx.lineWidth=1+t*2.6;
          ctx.beginPath();
          ctx.moveTo(width/2+dx*.86,horizon+dy*.86);
          ctx.lineTo(width/2+dx,horizon+dy);
          ctx.stroke();
        }
      }
    }

    if(spill){
      const t=Math.max(0,(time-spill.time)/SPILL_SECONDS);
      // Keep the burst at its screen position as the camera runs past the collision.
      const [x,y,s]=spill.origin ??= project(spill.x,spill.distance-run.distance,spill.lift);
      if(s>0 && Number.isFinite(s)){
        const reveal=1-(1-t)**2.4;
        const fade=Math.min(1,(1-t)/.43);
        const ringAge=Math.min(1,t/.38);
        const ringSize=s*(.32+ringAge*1.55);
        ctx.save();
        ctx.globalAlpha=(1-ringAge)**1.45;
        glow(ctx,x,y,ringSize*1.25,'#ffd8919c');
        ctx.strokeStyle='#fff1c7';
        ctx.lineWidth=Math.max(1,s*.053*(1-ringAge));
        ctx.beginPath();
        ctx.ellipse(x,y,ringSize,ringSize*.67,0,0,TAU);
        ctx.stroke();
        ctx.restore();

        if(fishImage?.complete && fishImage.naturalWidth){
          for(let i=0;i<spill.count;i++){
            const side=i%2===0?-1:1;
            const spread=1.55+(i%6)*.38;
            const size=Math.min(width*.18,s*(.75+(i%3)*.08))*(1-.24*t);
            const spriteHeight=size*fishImage.naturalHeight/fishImage.naturalWidth;
            const room=side<0?x:width-x;
            const reach=Math.max(0,Math.min(s*spread,room-size*.58));
            const rise=Math.min(y*.62,s*(1.42+i%4*.32));
            const px=x+side*reach*reveal;
            const py=y-4*rise*t*(1-t)+s*.92*t*t;
            ctx.save();
            ctx.globalAlpha=fade;
            ctx.translate(px,py);
            ctx.rotate(side*(.35+t*(5.4+i%3*.8)));
            ctx.drawImage(fishImage,-size/2,-spriteHeight/2,size,spriteHeight);
            ctx.restore();

            ctx.globalAlpha=fade*.73*(1-t);
            dot(ctx,px-(px-x)*.22,py+(y-py)*.25,Math.max(2,size*.073));
          }
        }
      }
    }

    for(const hit of hits){
      const t=(time-hit.time)/IMPACT_SECONDS;
      const [x,y,s]=project(hit.x,hit.distance-run.distance,(hit.type==='net'||hit.type==='tunnel')?1.05:.53);
      const spread=s*(quiet?.45:.24+t*1.24);
      ctx.globalAlpha=(1-t)**1.35;
      glow(ctx,x,y,spread*1.28,'#ffe1a99e');
      if(quiet){
        catGlint(ctx,x,y,s*.19);
        continue;
      }
      for(const side of [-1,1]){
        catGlint(ctx,x+side*spread,y-spread*.28,s*.19*(1-t*.35),side*(.17+t*.45));
        dot(ctx,x+side*spread*.55,y+spread*.40,Math.max(1,s*.032));
        dot(ctx,x+side*spread*.85,y+spread*.16,Math.max(1,s*.023));
        ctx.save();
        ctx.translate(x+side*spread*.57,y+spread*.61+t*t*s*.36);
        ctx.rotate(side*(.6+t*3));
        ctx.fillStyle=(hit.type==='net'||hit.type==='tunnel')?'#4c8a81':'#b58155';
        ctx.fillRect(-s*.055,-s*.032,s*.11,s*.064);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  function reset() {
    hits=[];
    prints=[];
    spill=null;
    lastStep=null;
  }
  return {resize,draw,event,trackFootstep,reset,get reducedMotion(){return motion.matches;}};
}
