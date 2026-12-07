export const COAST_MILESTONE = 300;
export const HARBOR_START = 430;
export const CAPE_START = 565;
export const FINISH = 720;
export const TRACK_WIDTH = 5.18;
export const TERRAIN_RANGES = Object.freeze({
  pine:[270,330],
  harbor:[HARBOR_START-25,HARBOR_START+25],
  cape:[CAPE_START-29,CAPE_START+29],
});

const bends = [
  {start:326,end:389,angle:-.46},
  {start:422,end:486,angle:.61},
  {start:573,end:652,angle:-.52},
];

const smooth = t => t*t*(3-2*t);
function heading(distance) {
  let angle = 0;
  for (const bend of bends) {
    if (distance <= bend.start) break;
    const t = Math.min(1,(distance-bend.start)/(bend.end-bend.start));
    angle += bend.angle*smooth(t);
  }
  return angle;
}

// Integrate the centerline in course meters so gameplay timing and lane width
// remain the same on straight sections and bends.
const samples = [{x:0,z:0}];
for (let meter=1; meter<=FINISH+180; meter++) {
  const last=samples[meter-1], angle=heading(meter-.5);
  samples.push({x:last.x+Math.sin(angle),z:last.z-Math.cos(angle)});
}

export function trackPose(distance,lateral=0) {
  const i=Math.max(0,Math.min(samples.length-2,Math.floor(distance)));
  const start=samples[i], end=samples[i+1], t=distance-i;
  const angle=heading(distance), sin=Math.sin(angle), cos=Math.cos(angle);
  return {x:start.x+(end.x-start.x)*t+lateral*cos,z:start.z+(end.z-start.z)*t+lateral*sin,angle,sin,cos};
}

function blendAcross(distance,[start,end]) {
  return smooth(Math.min(1,Math.max(0,(distance-start)/(end-start))));
}

export function terrainBlend(distance) {
  const pine=blendAcross(distance,TERRAIN_RANGES.pine);
  const harbor=blendAcross(distance,TERRAIN_RANGES.harbor);
  const cape=blendAcross(distance,TERRAIN_RANGES.cape);
  return {pine:pine*(1-harbor),harbor:harbor*(1-cape),cape};
}

export function quayEdge(distance,harbor) {
  return -TRACK_WIDTH-(5.72+.47*Math.sin(distance*.23))*Math.sqrt(harbor);
}

export function sceneryForSection(section,spacing) {
  const d=section*spacing, scenery=[];
  const {pine,harbor,cape}=terrainBlend(d+4);
  if (pine>.25 && (pine>.7 || section%2===0)) {
    const x=-(6.35+section%4*.43);
    scenery.push({kind:'pine',x,distance:d+2,size:(.65+.35*pine)*(1+section%5*.13)});
    if (pine>.64) scenery.push({kind:'pine',x:x-1.7,distance:d+6,size:.86+section%3*.12});
  }
  if (harbor>.28) {
    const size=.52+.48*harbor;
    scenery.push({kind:'bollard',x:5.23,distance:d+1,size},
      {kind:'bollard',x:-5.23,distance:d+1,size:size*.84});
    if (harbor>.52 && section%3===0) scenery.push({kind:'cottage',x:-8.0,distance:d+5,size:.94+section%5*.10});
    if (harbor>.45 && section%4===1) scenery.push({kind:'boat',x:7.9,distance:d+4,size:1});
  }
  if (cape>.22 && d<FINISH+32) {
    scenery.push({kind:'rock',x:-5.75-cape*.5,distance:d+3,size:(.50+.50*cape)*(.90+section%5*.16)});
  }
  return scenery;
}

export const LIGHTHOUSE = Object.freeze({kind:'lighthouse',x:-6.35,distance:718,size:1});
