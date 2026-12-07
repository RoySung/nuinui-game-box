import {makeTerrainShadow} from './terrain-art.mjs';
import {trackPose,terrainBlend} from './track.mjs';
import {drawTerrainMaterials,drawTerrainScenery,drawTerrainSurface} from './terrain-canvas.mjs';
import {drawAtlas,FOOT_ANCHOR,TUNA,TREAT,REAR_IDLE_FRAME,createSpriteAnimator} from './sprite-poses.mjs';
import {kittenMotion,sampleKitten} from './kitten-motion.mjs';
import {drawCoastArt,LIGHTHOUSE,ISLET,CLOUD,SHORE_SECTION,COAST_WIDTH,COAST_TILE_METERS,shoreDetails,shoreline} from './coast-art.mjs';
import {openWaterRipple,shoreWaves,shoreWaveState,shoreWavePoint,WAVE_SAMPLES} from './coast-waves.mjs';
import {drawObstacle,obstacles} from './obstacle-art.mjs';
import {drawLookout,drawBowlFront} from './lookout-canvas.mjs';
import {getLookout} from './coast-course.mjs';
import {BOWL_RADIUS} from './lookout.mjs';
import {canvasColor,coastColor,coastColors,coastMist,coastRandom} from './coast-weather.mjs';
import {LANE_WIDTH,powerHop} from './run.mjs';
import {ENTRY_VIEWS} from './entry-jump.mjs';
import {openingFraming,REAR_SPRITE_WIDTH,REAR_SPRITE_HEIGHT} from './opening-framing.mjs';

export function coastCanvas(canvas,{atlas,obstacleArt,entryAtlas},course) {
  const ctx=canvas.getContext('2d');
  if (!ctx) return null;
  let width=0,height=0,shoreArt,groundArt,terrainArt={};
  let terrainShadows;
  function setTerrainArt(art) {
    terrainArt=art;
    terrainShadows=[makeTerrainShadow(false),makeTerrainShadow(true)];
  }
  function setCoastArt(shore,ground) {
    shoreArt=shore;
    groundArt=ground;
  }
  const detailsBySection = new Map();
  function sectionDetails(section) {
    if (!detailsBySection.has(section)) {
      detailsBySection.set(section,[-1,1].map(side=>({
        side, items:shoreDetails(section,side).sort((a,b)=>b.distance-a.distance),
      })));
    }
    return detailsBySection.get(section);
  }
  const sandGrain=document.createElement('canvas');
  sandGrain.width=sandGrain.height=128;
  const grainCtx=sandGrain.getContext('2d');
  for(let i=0;grainCtx && i<1550;i++){
    const x=Math.floor(coastRandom(i*3)*128);
    const y=Math.floor(coastRandom(i*3+1)*128);
    grainCtx.fillStyle=i%3===0?'#fff8e66e':'#9167444c';
    grainCtx.fillRect(x,y,i%6===0?2:1,1);
  }
  const grain=grainCtx?ctx.createPattern(sandGrain,'repeat'):null;
  function resize(w,h) {
    const resolution=Math.min(window.devicePixelRatio||1,1.6);
    width=w;
    height=h;
    canvas.width=Math.max(1,Math.round(w*resolution));
    canvas.height=Math.max(1,Math.round(h*resolution));
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  }
  function ellipse(x,y,w,h,fill) {
    ctx.fillStyle=fill;
    ctx.beginPath();
    ctx.ellipse(x,y,w,h,0,0,Math.PI*2);
    ctx.fill();
  }
  function round(x,y,w,h,r,fill) {
    ctx.fillStyle=fill;
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,Math.min(r,w/2,h/2));
    ctx.fill();
  }
  function polygon(points,fill) {
    ctx.fillStyle=fill;
    ctx.beginPath();
    points.forEach(([x,y],index)=>index?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.closePath();
    ctx.fill();
  }
  function soft(x,y,w,h,light,dark) {
    const gradient=ctx.createLinearGradient(x-w*.3,y-h,x+w*.3,y+h);
    gradient.addColorStop(0,light);
    gradient.addColorStop(1,dark);
    ellipse(x,y,w,h,gradient);
  }
  function star(x,y,s) {
    polygon([[x,y-s],[x+s*.25,y-s*.23],[x+s,y],[x+s*.25,y+s*.23],[x,y+s],[x-s*.25,y+s*.23],[x-s,y],[x-s*.25,y-s*.23]],'#fff0a1');
  }
  let viewOrigin,viewHeading;
  function backdrop(run,time) {
    const mist=coastMist(run.distance);
    const sun=1-mist;
    const color=name=>canvasColor(coastColors[name],mist);
    const seaLevel=height*.174;
    const sky=ctx.createLinearGradient(0,0,0,seaLevel);
    sky.addColorStop(0,color('skyTop'));
    sky.addColorStop(1,color('sky'));
    ctx.fillStyle=sky;
    ctx.fillRect(0,0,width,height);
    for(const [cx,cy,scale] of [[.20,.53,1],[.64,.66,.48],[.94,.50,.75]]){
      ctx.save();
      ctx.globalAlpha=.40+sun*.45;
      const x=width*(cx+.018*Math.sin(time*.053+cx)), y=seaLevel*cy;
      const u=Math.min(width*.080,seaLevel*.26)*scale;
      if(shoreArt) drawCoastArt(ctx,shoreArt,CLOUD,x,y+u*.42,u*3.25);
      else for(const [dx,dy,rx,ry] of [[-.85,.09,.83,.31],[-.24,-.12,.75,.52],[.45,.06,.93,.35]]){
        soft(x+dx*u,y+dy*u,rx*u,ry*u,'#fff7e7',color('sky'));
      }
      ctx.restore();
    }
    const horizonBlend=Math.min(1,Math.max(0,(run.distance-307)/57));
    if(shoreArt){
      drawCoastArt(ctx,shoreArt,ISLET,width*.14,seaLevel+1,width*.18);
      ctx.globalAlpha=1-horizonBlend;
      drawCoastArt(ctx,shoreArt,LIGHTHOUSE,width*.74,seaLevel+1,width*.57);
      ctx.globalAlpha=horizonBlend;
      drawCoastArt(ctx,shoreArt,ISLET,width*.64,seaLevel+1,width*.39);
      ctx.globalAlpha=1;
    } else {
      soft(width*.14,seaLevel+1,width*.09,height*.021,color('islandLight'),color('islandDark'));
      soft(width*.73,seaLevel-4,width*.27,height*.048,color('islandLight'),color('islandDark'));
      const x=width*.795, y=seaLevel-height*.026, u=Math.min(width*.038,height*.024);
      if (horizonBlend<1) {
        ctx.globalAlpha=1-horizonBlend;
        round(x-u*.26,y-u*1.34,u*.52,u*1.34,1,'#fff0d7');
        polygon([[x-u*.40,y-u*1.30],[x+u*.40,y-u*1.30],[x,y-u*1.67]],'#cd826e');
        ctx.globalAlpha=1;
      }
    }

    const ocean=ctx.createLinearGradient(0,seaLevel,0,height);
    const harborLight=terrainBlend(run.distance+19).harbor;
    ocean.addColorStop(0,canvasColor([coastColor([coastColors.seaFar[0],0x9eb9c5],harborLight*.91),coastColors.seaFar[1]],mist));
    ocean.addColorStop(.31,canvasColor([coastColor([0x70c4c4,0x88aeb7],harborLight),0x9cbfc5],mist));
    ocean.addColorStop(1,canvasColor([coastColor([0x429f9e,0x688e96],harborLight),0x789fa4],mist));
    ctx.fillStyle=ocean;
    ctx.fillRect(0,seaLevel,width,height-seaLevel);
    if (shoreArt && harborLight>.01) {
      ctx.globalAlpha=.59*harborLight*(1-mist*.36);
      drawCoastArt(ctx,shoreArt,ISLET,width*.20,seaLevel+height*.084,width*.78);
      ctx.globalAlpha=.37*harborLight;
      drawCoastArt(ctx,shoreArt,ISLET,width*.42,seaLevel+height*.057,width*.57,true);
      ctx.globalAlpha=1;
    }

    const projectDepth=(x,depth)=>project(x,depth,run);
    const baseGain=(1-.173)/.54;
    const startGain=Math.max(.024,13/(13+560-420*Math.min(1,Math.max(0,(run.distance-225)/90))));
    const top=height*(.173+.54*startGain);
    const waveSection=Math.floor(run.distance/SHORE_SECTION);
    ctx.lineCap='round';
    ctx.lineJoin='round';
    ctx.strokeStyle=color('foam');
    for(let index=waveSection+10;index>=waveSection-1;index--){
      for(const wave of shoreWaves(index)){
        if(wave.distance-run.distance< -6) continue;
        const state=shoreWaveState(wave,time,mist);
        const alpha=state.alpha*(1-terrainBlend(wave.distance).harbor);
        if(alpha<.012) continue;
        const nearEdge=[], farEdge=[];
        for(let point=0;point<WAVE_SAMPLES;point++){
          const sample=shoreWavePoint(wave,state,point/(WAVE_SAMPLES-1));
          const depth=sample.distance-run.distance;
          nearEdge.push(project(sample.x,depth,run).slice(0,2));
          farEdge.push(project(sample.x+sample.width*wave.side,depth,run).slice(0,2));
        }
        const gradient=ctx.createLinearGradient(...nearEdge[0],...nearEdge.at(-1));
        const foam=color('foam');
        gradient.addColorStop(0,foam+'00');
        gradient.addColorStop(.28,foam);
        gradient.addColorStop(.67,foam);
        gradient.addColorStop(1,foam+'00');
        ctx.globalAlpha=alpha;
        polygon(nearEdge.concat(farEdge.reverse()),gradient);
      }
      if(index%2===0) for(const side of [-1,1]){
        const ripple=openWaterRipple(index,side,time);
        if(ripple.distance-run.distance< -6) continue;
        const [x,y,scale]=project(ripple.x,ripple.distance-run.distance,run);
        ctx.globalAlpha=(.21-mist*.10)*ripple.brightness;
        ctx.lineWidth=Math.max(.55,scale*.019);
        ctx.beginPath();
        ctx.moveTo(x-ripple.width*scale,y+scale*.012);
        ctx.quadraticCurveTo(x+ripple.width*scale*.1,y-scale*.045,x+ripple.width*scale,y);
        ctx.stroke();
      }
    }
    if (harborLight>.01) {
      for (let i=0;i<37;i++) {
        const depth=6+coastRandom(i*23)*132;
        const side=i%2===0?1:-1;
        const span=2.7+coastRandom(i*23+2)*9;
        const [x,y,s]=project(side*(5.6+span),depth,run);
        const shift=Math.sin(time*.74+i*2.17);
        const length=s*(.18+coastRandom(i*19+8)*.72);
        ctx.globalAlpha=harborLight*(.05+.09*coastRandom(i*41))*(1-mist*.48);
        ctx.lineWidth=Math.max(.55,s*.026);
        ctx.beginPath();
        ctx.moveTo(x-length,y);
        ctx.quadraticCurveTo(x+length*.18,y-shift*s*.055,x+length,y+s*.017);
        ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
    function coastSpan(edge,amplitude){
      const sides=[[],[]];
      for(let i=0;i<=28;i++){
        const gain=startGain+(baseGain-startGain)*i/28;
        const world=run.distance+13/gain-13;
        const py=height*(.173+.54*gain);
        for(let side=0;side<2;side++){
          const ripple=shoreline(world,side===0?-1:1);
          sides[side].push([projectDepth((side===0?-1:1)*(edge+amplitude*ripple),world-run.distance)[0],py]);
        }
      }
      return sides[0].concat(sides[1].reverse());
    }
    const groundShape=coastSpan(COAST_WIDTH,1);
    if(groundArt){
      ctx.globalAlpha=.16+sun*.12;
      polygon(coastSpan(COAST_WIDTH+.11,1),'#c9ece2');
      ctx.globalAlpha=1;
      polygon(groundShape,color('sandNear'));
      ctx.save();
      ctx.clip();
      const distantBand=Math.max(1,Math.round(height/470));
      const nearBand=Math.max(distantBand,Math.round(height/220));
      const worldAt=y=>run.distance+13*height*.54/(y-height*.173)-13;
      const textureRow=distance=>((distance%COAST_TILE_METERS+COAST_TILE_METERS)%COAST_TILE_METERS)/COAST_TILE_METERS*groundArt.height;
      ctx.save();
      ctx.translate(0,height);
      ctx.scale(1,-1);
      for(let y=top;y<height;){
        const band=Math.min(height-y,y<height*.36?distantBand:nearBand);
        const world=worldAt(y+band*.5);
        const left=projectDepth(-(COAST_WIDTH+shoreline(world,-1)),world-run.distance)[0];
        const right=projectDepth(COAST_WIDTH+shoreline(world,1),world-run.distance)[0];
        const near=textureRow(worldAt(y+band)), far=textureRow(worldAt(y));
        const sample=far>near?near:Math.min(groundArt.height-1,textureRow(world));
        const sourceHeight=Math.min(groundArt.height-sample,far>near?Math.max(1,far-near):1);
        ctx.drawImage(groundArt,0,sample,groundArt.width,sourceHeight,left-1,height-y-band,right-left+2,band+.25);
        y+=band;
      }
      ctx.restore();
      ctx.globalAlpha=mist*.40;
      ctx.fillStyle='#c9cdc6';
      ctx.fillRect(0,top,width,height-top);
      ctx.restore();
      polygon(groundShape,'transparent');
    } else {
      polygon(coastSpan(5.02,1.35),color('bank'));
      polygon(coastSpan(4.66,1.06),color('grass'));
      const sand=ctx.createLinearGradient(0,top,0,height);
      sand.addColorStop(0,color('sandFar'));
      sand.addColorStop(1,color('sandNear'));
      polygon(coastSpan(3.87,.36),sand);
    }
    ctx.save();
    ctx.clip();
    if(grain && !groundArt){
      ctx.save();
      ctx.translate((-run.x*19)%128,(run.distance*15)%128);
      ctx.globalAlpha=.23;
      ctx.fillStyle=grain;
      ctx.fillRect(-128,-128,width+256,height+256);
      ctx.restore();
    }
    for(let i=0;i<2;i++){
      const depth=25+i*24-(run.distance+time*.68)%48;
      if(depth< -3) continue;
      const [x,y,s]=project(i%2?-1.6:1.4,depth,run);
      const reach=s*3.5;
      const cloudShade=ctx.createRadialGradient(x,y,0,x,y,reach);
      cloudShade.addColorStop(0,'#716d6921');
      cloudShade.addColorStop(1,'#716d6900');
      ctx.globalAlpha=sun*.62;
      ctx.fillStyle=cloudShade;
      ctx.fillRect(x-reach,y-reach,reach*2,reach*2);
    }

    ctx.restore();

    drawTerrainSurface(ctx,run,projectDepth,terrainArt);
    drawTerrainMaterials(ctx,run,projectDepth,terrainArt,height,top,mist);
    const section=Math.floor(run.distance/SHORE_SECTION);
    const grassLight=color('leafLight'), grassDark=color('leafDark');
    const rockLight=color('stoneLight'), rockDark=color('stoneDark');
    for(let index=section+11;index>=section-1;index--){
      for(const {side,items} of sectionDetails(index)){
        for(const item of items){
          const depth=item.distance-run.distance;
          const shore=1-terrainBlend(item.distance).harbor;
          if(depth< -4 || shore<.02) continue;
          const [x,y,s]=project(item.x,depth,run);
          const assetWidth=item.width*s;
          if(x< -assetWidth || x>width+assetWidth) continue;
          ctx.globalAlpha=(.40+sun*.40)*shore;
          const shade=ctx.createRadialGradient(x+assetWidth*.10,y-assetWidth*.01,0,x+assetWidth*.10,y-assetWidth*.01,assetWidth*.61);
          shade.addColorStop(0,'#47463275');
          shade.addColorStop(1,'#47463200');
          ellipse(x+assetWidth*.10,y-assetWidth*.01,assetWidth*.61,assetWidth*.13,shade);
          ellipse(x,y-assetWidth*.015,assetWidth*.40,assetWidth*.055,'#51473540');
          ctx.globalAlpha=shore;
          if(shoreArt) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(x-assetWidth,y-assetWidth,assetWidth*2,assetWidth*.96);
            ctx.clip();
            drawCoastArt(ctx,shoreArt,item.type,x,y,assetWidth,item.flip);
            ctx.restore();
            if(groundArt && item.width>1.1) {
              ctx.globalAlpha=.72*shore;
              drawCoastArt(ctx,shoreArt,2,x-side*assetWidth*.26,y+assetWidth*.016,assetWidth*.37,!item.flip,assetWidth*.16);
              ctx.globalAlpha=1;
            }
          }
          else {
            soft(x+side*s*.20,y-s*.07,assetWidth*.35,assetWidth*.19,rockLight,rockDark);
            soft(x-side*s*.25,y-s*.15,assetWidth*.22,assetWidth*.26,grassLight,grassDark);
          }
        }
      }
    }

    ctx.globalAlpha=1;
    drawTerrainScenery(ctx,run,projectDepth,mist,terrainArt.atlas,terrainShadows);
    const haze=ctx.createLinearGradient(0,seaLevel-height*.09,0,seaLevel+height*.23);
    const fog=color('fog');
    haze.addColorStop(0,fog+'00');
    haze.addColorStop(.30,fog);
    haze.addColorStop(1,fog+'00');
    ctx.globalAlpha=.07+mist*.76;
    ctx.fillStyle=haze;
    ctx.fillRect(0,seaLevel-height*.09,width,height*.32);
    ctx.globalAlpha=1;
  }
  function project(laneX,depth,run) {
    const size=Math.min(width*.142,height*.076);
    const gain=13 / (13+depth);
    const center=width*.5-run.x*size*.61;
    const y=height*(.173+gain*.54);
    if(run.distance+depth<=326 && run.distance+9<=326) return [center+laneX*size*gain,y,size*gain];
    const p=trackPose(run.distance+depth,laneX);
    const lateral=(p.x-viewOrigin.x)*viewHeading.cos+(p.z-viewOrigin.z)*viewHeading.sin;
    return [center+lateral*size*gain,y,size*gain];
  }
  function prop(item,run,time) {
    const depth=item.distance-run.distance;
    if(depth< -2.5 || depth>80 || run.used.has(item.id)) return;
    const [x,y,s]=project(item.lane*LANE_WIDTH,depth,run);
    ctx.save();
    ctx.translate(x,y-(item.height??0)*s);
    ctx.scale(s,s);
    const sun=1-coastMist(run.distance);
    ctx.globalAlpha=.48+sun*.52;
    const shade=ctx.createRadialGradient(.12,0,0,.12,0,1.12);
    shade.addColorStop(0,'#67432666');
    shade.addColorStop(1,'#67432600');
    ellipse(.12,.024,(item.type==='net'||item.type==='tunnel')?1.13:.96,.15,shade);
    if (item.airLift !== undefined) ctx.translate(0,-item.airLift);
    if(item.type==='crate' || item.type==='mushroom'){
      const box=item.type==='crate';
      ellipse(.012,.004,box?.51:.29,box?.068:.050,'#71432d50');
    }
    if(item.type==='net'){
      for(const foot of [-.91,.92]) ellipse(foot,.01,.14,.052,'#734a2c66');
    }
    ctx.globalAlpha=1;
    const fog=Math.max(0,Math.min(1,(depth-20)/54));
    ctx.globalAlpha=1-fog*(.16+.42*(1-sun));
    const bob=.08*Math.sin(time*4+item.distance*.4);
    const skin=obstacles[item.type];
    if(obstacleArt && skin) drawObstacle(ctx,obstacleArt,skin);
    else if(item.type==='log') {
      round(-.96,-.42,1.92,.42,.16,'#ac713e');
      round(-.94,-.46,1.87,.35,.16,'#d59c61');
      round(-.70,-.34,1.28,.04,.02,'#eaba80');
      ellipse(-.83,-.24,.133,.183,'#e1af7a');
      ellipse(-.84,-.23,.072,.105,'#be884f');
      ellipse(-.84,-.23,.038,.059,'#d4a16a');
    } else if(item.type==='net') {
      for(const px of [-.98,.81]) round(px,-1.37,.17,1.38,.06,'#bd885a');
      polygon([[-.86,-1.29],[.86,-1.29],[.86,-.85],[0,-.70],[-.86,-.85]],'#879b87');
      ctx.strokeStyle='#bdc6a5';
      ctx.lineWidth=.024;
      for(let i=0;i<7;i++){
        const x=-.78+i*.26;
        ctx.beginPath();
        ctx.moveTo(x,-1.27);
        ctx.lineTo(x+.07,-.78-Math.abs(x)*.11);
        ctx.stroke();
      }
      round(-1.04,-1.36,2.08,.13,.06,'#ca996d');
    } else if(item.type==='tunnel') {
      ctx.fillStyle='#5c8980';
      ctx.beginPath();
      ctx.moveTo(-.94,0);
      ctx.lineTo(-.94,-.74);
      ctx.bezierCurveTo(-.94,-1.42,.94,-1.42,.94,-.74);
      ctx.lineTo(.94,0);
      ctx.lineTo(.61,0);
      ctx.lineTo(.61,-.56);
      ctx.bezierCurveTo(.61,-.98,-.61,-.98,-.61,-.56);
      ctx.lineTo(-.61,0);
      ctx.closePath();
      ctx.fill();
    } else if(item.type==='crate') {
      round(-.60,-1.06,1.2,1.06,.08,'#af7649');
      round(-.48,-.91,.96,.78,.04,'#d29b60');
      polygon([[-.48,-.17],[-.36,-.1],[.52,-.8],[.40,-.91]],'#efbe81');
      polygon([[.48,-.17],[.36,-.1],[-.52,-.8],[-.40,-.91]],'#efbe81');
    } else if(item.type==='mushroom') {
      soft(0,-.22,.20,.25,'#fff3d7','#ddba8f');
      soft(0,-.54,.58,.23,'#efa58a','#d57865');
      ellipse(-.24,-.60,.115,.063,'#fff0ce');
      ellipse(.20,-.59,.10,.065,'#fff0ce');
    } else if(atlas) {
      const tuna=item.type==='tuna';
      const phase=time*3+item.distance*.37;
      const w=tuna?1.14:1.16, h=w*1.25;
      ctx.translate(0,(tuna?-.59:-.85)+bob);
      ctx.save();
      ctx.rotate((tuna?0:.15)+Math.sin(phase)*.10);
      drawAtlas(ctx,atlas,tuna?TUNA:TREAT,-w/2,-h/2,w,h);
      ctx.restore();
      for(let i=0;i<(tuna?1:3);i++){
        const angle=phase+i*Math.PI*2/3;
        star(Math.cos(angle)*(tuna?.44:.54),Math.sin(angle)*(tuna?.20:.52),.05+.02*Math.sin(angle*2));
      }
    } else if(item.type==='treat') {
      ctx.translate(0,-.70+bob);
      ctx.rotate(.25);
      round(-.24,-.35,.48,.70,.045,'#df8b91');
      for(const py of [-.39,.325]) round(-.265,py,.53,.075,.025,'#eac082');
      ellipse(0,.045,.092,.075,'#fff0d9');
      for(const [tx,ty] of [[-.082,-.06],[0,-.10],[.076,-.057]]) ellipse(tx,ty,.028,.033,'#fff0d9');
    } else {
      ctx.translate(0,-.53+bob);
      polygon([[.19,.01],[.44,-.16],[.39,0],[.44,.14]],'#527689');
      soft(-.05,0,.30,.125,'#668ba1','#2d566e');
      ellipse(-.07,.039,.24,.083,'#dae4df');
      ellipse(-.24,-.012,.022,.024,'#293d43');
      polygon([[.10,-.075],[.17,-.19],[.23,-.075]],'#557d95');
      for(const px of [.20,.26,.31]) polygon([[px,-.055],[px+.024,-.112],[px+.039,-.042]],'#d8ac61');
      star(-.45,-.09,.074);
      star(.40,-.17,.056);
    }
    ctx.restore();
  }
  const animator=createSpriteAnimator();
  let motion=kittenMotion(), pose, currentSprite;
  function reset() {
    motion=kittenMotion();
    pose=null;
    currentSprite=null;
    animator.reset();
  }
  function cat(run,time,delta,playing,entry,reveal) {
    const depth=entry?.depth??0;
    if (atlas) {
      if(delta>0 || !currentSprite) currentSprite=animator.sample(run,time,playing);
      const [x,y,s]=project(run.x,depth,run);
      const poseHeight=REAR_SPRITE_HEIGHT*currentSprite.heightScale;
      const footY=y-(run.ground+run.y+currentSprite.lift)*s;
      const framing=reveal<1 ? openingFraming(reveal,width,height,footY,poseHeight*s) : null;
      const shrink=1/(1+run.y*.35);
      ellipse(x,y-run.ground*s,s*.62*shrink,s*.16*shrink,'#9d6a433a');
      ctx.save();
      ctx.translate(x,footY+(framing?.offsetY??0));
      ctx.scale(s*(framing?.scaleX??1),s*(framing?.scaleY??1));
      if(currentSprite.dust){
        const {side,age}=currentSprite.dust;
        ctx.save();
        ctx.globalAlpha=.55*(1-age)**1.5;
        for(let i=0;i<2;i++){
          const radius=(.046+.061*age)*(1-.23*i);
          ellipse(side*(.25+.14*age+.09*i),-.025-.11*age-.04*i,radius,radius*.74,'#d7b47b');
        }
        ctx.restore();
      }
      ctx.rotate(-currentSprite.tilt+(entry?.roll??0));
      if(entryAtlas && entry?.frame) {
        drawAtlas(ctx,entryAtlas,entry.frame-1,-REAR_SPRITE_WIDTH/2,-poseHeight*FOOT_ANCHOR,REAR_SPRITE_WIDTH,poseHeight,ENTRY_VIEWS/2);
      } else {
        const frame=!playing && entry ? REAR_IDLE_FRAME : currentSprite.frame;
        drawAtlas(ctx,atlas,frame,-REAR_SPRITE_WIDTH/2,-poseHeight*FOOT_ANCHOR,REAR_SPRITE_WIDTH,poseHeight);
      }
      ctx.restore();
      return;
    }
    if (delta>0 || !pose) pose=sampleKitten(motion,run,delta,time,playing);
    const [x,y,s]=project(run.x,depth,run);
    ellipse(x,y-run.ground*s,s*.54,s*.148,'#9d6a433a');
    ctx.save();
    ctx.translate(x,y-(run.ground+run.y+(run.power>0 && !run.crouch && run.y<.04 ? powerHop(run.power):0))*s);
    ctx.scale(s,s);
    for(const i of [0,1,2,3]){
      const foot=pose.feet[i];
      const py=-.101-foot.y+(foot.z-(i<2?-.51:.43))*.24-(i<2?.24:0);
      const px=foot.x*(i<2?.86:1.04);
      ctx.save();
      ctx.translate(px,py);
      ctx.rotate((foot.z-(i<2?-.51:.43))*.53);
      soft(0,-.092,.125,.21,'#f7bc84','#d59662');
      soft(0,.003,.126,.118,'#fff2d9','#ddc1a0');
      ctx.restore();
    }
    ctx.translate(0,-pose.height);
    ctx.rotate(pose.lean*.72+(entry?.roll??0));
    ctx.scale(1,1-.40*pose.crouch);
    const fur=ctx.createLinearGradient(-.34,-1.37,.42,-.17);
    fur.addColorStop(0,'#ffd19e');
    fur.addColorStop(.54,'#f6b980');
    fur.addColorStop(1,'#e3a16d');
    ctx.fillStyle=fur;
    ctx.beginPath();
    ctx.moveTo(-.32,-.27);
    ctx.bezierCurveTo(-.55,-.48,-.38,-.72,-.35,-.82);
    ctx.bezierCurveTo(-.61,-.98,-.53,-1.26,-.43,-1.33);
    ctx.quadraticCurveTo(-.465,-1.60,-.37,-1.59);
    ctx.quadraticCurveTo(-.225,-1.45,-.18,-1.43);
    ctx.quadraticCurveTo(0,-1.48,.19,-1.43);
    ctx.quadraticCurveTo(.43,-1.69,.455,-1.53);
    ctx.lineTo(.45,-1.30);
    ctx.bezierCurveTo(.57,-1.19,.60,-.96,.35,-.82);
    ctx.bezierCurveTo(.34,-.67,.52,-.45,.315,-.27);
    ctx.quadraticCurveTo(0,-.11,-.32,-.27);
    ctx.save();
    ctx.fill();
    ctx.strokeStyle='#e6a371';
    ctx.lineWidth=.053;
    ctx.lineCap='round';
    for(const [sy,w] of [[-.74,.24],[-.60,.29],[-.45,.30]]){
      ctx.beginPath();
      ctx.moveTo(-w,sy);
      ctx.quadraticCurveTo(0,sy-.12,w,sy-.012);
      ctx.stroke();
    }
    ctx.restore();

    const tx=.56+pose.tail+Math.sin(pose.phase*Math.PI*2+time*.7)*.059;
    const ty=-1.04+pose.crouch*.27;
    const gradient=ctx.createLinearGradient(.06,-.34,tx,ty);
    for(const [offset,color] of [[0,'#efa96d'],[.29,'#efa96d'],[.36,'#de9a63'],[.48,'#f1b77d'],[.60,'#e4a16a'],[.70,'#f4b981'],[.82,'#e8a66f'],[1,'#ffe1b5']])gradient.addColorStop(offset,color);
    const tailWidth=.19+pose.puff*.075;
    ctx.lineCap='round';
    ctx.strokeStyle=gradient;
    ctx.lineWidth=tailWidth;
    ctx.beginPath();
    ctx.moveTo(.04,-.34);
    ctx.bezierCurveTo(.34,-.37,tx*.47,-1.25+pose.crouch*.24,tx,ty);
    ctx.stroke();
    if(pose.puff>.08) {
      ctx.globalAlpha=pose.puff;
      star(tx+.16,ty-.14,.10);
      star(-.49,-.70,.076);
    }
    ctx.restore();
  }
  function draw({run,player=run,entry=null,reveal=1,time,delta,playing}) {
    if(!width||!height) return;
    viewOrigin=trackPose(run.distance);
    viewHeading=trackPose(run.distance+9);
    backdrop(run,time);
    const deckProject=(x,distance,lift)=>{
      const [px,py,s]=project(x,distance-run.distance,run);
      return [px,py-lift*s,s];
    };
    for(let i=course.length-1;i>=0;i--){
      const item=course[i];
      if(item.type==='lookout' && item.distance-run.distance<78 && item.distance-run.distance> -10)
        drawLookout(ctx,item,deckProject,run.distance);
    }
    for(let i=course.length-1;i>=0;i--) if(course[i].type!=='lookout' && course[i].distance>=run.distance) prop(course[i],run,time);
    cat(player,time,delta,playing,entry,reveal);
    const deck = getLookout(run.deckId);
    if(deck && Math.abs(run.distance-deck.distance)<BOWL_RADIUS) drawBowlFront(ctx,deck,deckProject);
    for(const item of course){
      if(item.type==='lookout' && item.id!==run.deckId && Math.abs(item.distance-run.distance)<6
        && Math.abs(run.x-item.lane*LANE_WIDTH)<3) drawLookout(ctx,item,deckProject,run.distance,true);
    }
    for(let i=course.length-1;i>=0;i--) if(course[i].type!=='lookout' && course[i].distance<run.distance) prop(course[i],run,time);

  }
  return {resize,draw,reset,setCoastArt,setTerrainArt,project:(x,depth,run,lift=0)=>{
    const [px,py,scale]=project(x,depth,run);
    return [px,py-lift*scale,scale];
  }};
}
