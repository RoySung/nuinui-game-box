import assert from 'node:assert/strict';
import test from 'node:test';
import {advance,courseSpeed,fishSpeedBonus,LANE_WIDTH,move,newRun,STEP} from '../src/run.mjs';
import {course,FINISH} from '../src/coast-course.mjs';
import {COAST_MILESTONE,CAPE_START,HARBOR_START,TRACK_WIDTH,terrainBlend,trackPose} from '../src/track.mjs';
import {BOWL_RADIUS,LOOKOUT_HALF_LENGTH,LOOKOUT_HEIGHT,lookoutSurface} from '../src/lookout.mjs';
import {
  RUN_3D_MAX_DISTANCE,
  RUN_3D_MAX_FISH,
  RUN_3D_MAX_SCORE,
  calculateRun3dScore,
} from '../../../shared/leaderboard/validation.js';

function runUntil(run, stop, actions = new Map()) {
  const events = [];
  for (let tick = 0; tick < 6000; tick++) {
    if (stop(run)) return {events,tick};
    for (const action of actions.get(tick) ?? []) move(run,action);
    advance(run,STEP,(type,item)=>events.push({type,distance:item?.distance}));
    if (run.result) return {events,tick:tick+1};
  }
  assert.fail('Replay did not stop within 6000 ticks');
}

function approach(distance,lane) {
  return Object.assign(newRun(),{distance,lane,x:lane*LANE_WIDTH});
}

test('the route replay reaches 300 m with fish-based acceleration',()=>{
  const actions=[
    [14,['right']], [22,['left','jump']], [26,['right']], [38.023,['left']],
    [50.059,['left']], [56.026,['right']], [80.084,['right']], [93.075,['left']],
    [105.053,['right']], [118.059,['left','left']], [128.076,['right','right']],
    [135.009,['left']], [143.025,['left']], [156,['crouch']], [162.057,['right','right']], [166.5,['jump']],
    [189.079,['left']], [199.05,['left']], [204.036,['right','right','crouch']],
    [209.058,['left']], [231.084,['right']], [247.062,['left']], [256.063,['right']],
    [264.004,['left','left']], [276.039,['right']], [285.053,['right']], [286.127,['jump']],
  ];
  const run=newRun();
  const events=[];
  let nextAction=0;
  for(let tick=0;tick<3611 && !run.result && run.distance<COAST_MILESTONE;tick++){
    while(nextAction<actions.length && run.distance>=actions[nextAction][0]){
      for(const action of actions[nextAction][1]) move(run,action);
      nextAction++;
    }
    advance(run,STEP,(type,item)=>events.push({type,distance:item?.distance}));
  }
  assert.equal(run.result,null);
  assert.ok(run.distance>=COAST_MILESTONE);
  assert.ok(run.fish>=32);
  assert.equal(run.fishCollected,run.fish);
  assert.ok(run.used.has('coast/tuna/1/291'));
  assert.deepEqual(events.filter(event=>event.type==='treat').map(event=>event.distance),[75,177]);
  assert.deepEqual(events.filter(event=>event.type==='smash').map(event=>event.distance),[185,207,267,291]);
  assert.ok(events.some(event=>event.type==='bounce' && event.distance===229));
});

test('held tuna increases forward speed up to the cap',()=>{
  const bonuses=[[0,0],[1,.022],[10,.22],[11,.25],[21,.55],[25,.67],[26,.704],[40,1.18],[80,1.18]];
  for(const [fish,bonus] of bonuses){
    const run=approach(100,0);
    run.fish=fish;
    advance(run,STEP);
    const rate=(run.distance-100)/(STEP*courseSpeed(100));
    assert.ok(Math.abs(rate-(1+bonus))<1e-8);
  }
});

test('collecting a tuna ramps speed over 0.4 seconds and a second pickup keeps the bonus continuous',()=>{
  const run=approach(43,0);
  runUntil(run,()=>run.fish===1);
  assert.equal(run.fishBonus,0);
  for(let tick=0;tick<12;tick++) advance(run,STEP);
  assert.ok(Math.abs(run.fishBonus-.0055)<1e-8);

  runUntil(run,()=>run.fish===2);
  const bonusAtPickup=run.fishBonus;
  advance(run,STEP);
  assert.ok(run.fishBonus>bonusAtPickup && run.fishBonus<.022);

  runUntil(run,()=>run.fish===3);
  for(let tick=0;tick<47;tick++) advance(run,STEP);
  assert.ok(run.fishBonus<.066);
  advance(run,STEP);
  assert.ok(Math.abs(run.fishBonus-.066)<1e-8);
});

test('a hit spills all held tuna, preserves totals and allows one recovery window',()=>{
  const run=approach(18,0);
  run.fish=6;
  run.fishCollected=8;
  const losses=[];
  while(run.distance<20 && !run.result){
    advance(run,STEP,(type,item,lost)=>{if(type==='spill') losses.push(lost);});
  }
  assert.deepEqual(losses,[6]);
  assert.equal(run.fish,0);
  assert.equal(run.fishBonus,0);
  assert.equal(run.fishRampRemaining,0);
  assert.equal(run.fishCollected,8);
  assert.ok(run.recovery>0);
  assert.equal(run.result,null);

  runUntil(run,()=>run.distance>=30);
  assert.equal(run.result,'log');
});

test('meat treat protection keeps held tuna when smashing an obstacle',()=>{
  const run=approach(18,0);
  run.fish=7;
  run.fishCollected=7;
  run.power=4;
  const {events}=runUntil(run,()=>run.distance>=20);
  assert.ok(events.some(event=>event.type==='smash' && event.distance===19));
  assert.equal(run.fish,7);
  assert.equal(run.result,null);
});

test('the extended route is playable from the milestone to the finish',()=>{
  const run = approach(COAST_MILESTONE,1);
  const waypoints=[
    [309,0],[329,1],[341,0],[353.5,0,'jump'],[362,-1],[372,1],[379,1,'crouch'],[386,0],
    [395,0,'crouch'],[402,1],[429,0],[430.5,0,'jump'],[457,0,'crouch'],[467,1],
    [479,0],[491,1],[510,-1],[517,-1,'crouch'],[524,0],[537,0,'jump'],[555,-1],
    [571,0],[586,0,'crouch'],[591,1],[606,0],[612,0,'jump'],[618,1],[644,0],
    [660,1],[677,-1],[682,0],[699,1],[706,1,'crouch'],[711,0],
  ];
  const treats=[];
  for(const [distance,lane,action] of waypoints){
    assert.equal(run.result,null);
    const {events}=runUntil(run,()=>run.distance>=distance);
    assert.ok(!events.some(event=>event.type==='spill'), 'Collision before '+distance+' m');
    treats.push(...events.filter(event=>event.type==='treat').map(event=>event.distance));
    assert.equal(run.result,null);
    while(run.lane!==lane) move(run,run.lane>lane?'left':'right');
    if(action) move(run,action);
  }
  const finish=runUntil(run,()=>false);
  assert.ok(!finish.events.some(event=>event.type==='spill'));
  assert.deepEqual(treats,[419,579]);
  assert.equal(run.result,'finish');
  assert.ok(run.distance>=FINISH && run.distance<FINISH+courseSpeed(FINISH)*(1+fishSpeedBonus(40))*1.36*STEP);
  assert.ok(run.fish>=50);
});

test('a well-timed jump clears each airborne tuna arc at baseline and maximum fish speed',()=>{
  const aerialTuna=course.filter(item=>item.airLift!==undefined);
  assert.ok(aerialTuna.length>=5 && aerialTuna.length%5===0);
  for(let i=0;i<aerialTuna.length;i+=5){
    const arc=aerialTuna.slice(i,i+5);
    const apex=arc[2];
    const takeoff=apex.distance-courseSpeed(apex.distance)*.4;
    for(const fish of [0,40]){
      const run=approach(takeoff,apex.lane);
      run.fish=fish;
      assert.ok(fish===0 || fishSpeedBonus(fish)===1.18);
      move(run,'jump');
      runUntil(run,()=>run.distance>arc[4].distance+.55);
      assert.equal(run.result,null);
      assert.ok(arc.every(item=>run.used.has(item.id)), 'Missed airborne tuna at '+apex.distance+' m with '+fish+' fish');
    }
  }
});

test('running underneath and taking off late cannot sweep an airborne tuna arc',()=>{
  const arc=course.filter(item=>item.airLift!==undefined).slice(0,5);
  const groundRun=approach(arc[0].distance-1,arc[0].lane);
  runUntil(groundRun,()=>groundRun.distance>arc[4].distance+.55);
  assert.ok(arc.every(item=>!groundRun.used.has(item.id)));

  const lateRun=approach(arc[0].distance+.6,arc[0].lane);
  move(lateRun,'jump');
  runUntil(lateRun,()=>lateRun.distance>arc[4].distance+.55);
  assert.ok(arc.some(item=>!lateRun.used.has(item.id)));
});

test('the tunnel-to-jump route rewards both actions and has a ground detour',()=>{
  const challenge=approach(278.5,1);
  move(challenge,'crouch');
  runUntil(challenge,()=>challenge.distance>=291-courseSpeed(291)*.4);
  assert.equal(challenge.result,null);
  move(challenge,'jump');
  runUntil(challenge,()=>challenge.distance>=295);
  assert.equal(challenge.result,null);
  assert.equal(challenge.fish,5);

  const detour=approach(278.5,0);
  runUntil(detour,()=>detour.distance>=283);
  move(detour,'left');
  runUntil(detour,()=>detour.distance>=295);
  assert.equal(detour.result,null);
});

test('the driftwood challenge leaves room to land and switch before the crate',()=>{
  const run=approach(316-courseSpeed(316)*.4,-1);
  move(run,'jump');
  runUntil(run,()=>run.distance>=322);
  assert.equal(run.result,null);
  assert.equal(run.y,0);
  assert.equal(run.fish,5);
  move(run,'right');
  runUntil(run,()=>run.distance>=330);
  assert.equal(run.result,null);
  assert.equal(run.lane,0);
});

test('at the speed cap the harbor fish arc leaves room to land and slide under the next net',()=>{
  const run=approach(487-courseSpeed(487)*.4,0);
  run.fish=40;
  move(run,'jump');
  runUntil(run,()=>run.distance>=491);
  assert.equal(run.fish,45);
  runUntil(run,()=>run.distance>=511);
  assert.equal(run.y,0);
  move(run,'crouch');
  runUntil(run,()=>run.distance>=517);
  assert.equal(run.result,null);
  assert.ok(run.fish>=45);
});

test('the cape lookout gives a different pickup route from the ground trail',()=>{
  const upper=approach(562,1);
  const ground=approach(562,-1);
  for (const run of [upper,ground]) {
    runUntil(run,()=>run.distance>=577);
    assert.equal(run.result,null);
    assert.equal(run.ground,0);
  }
  assert.equal(upper.fish,6);
  assert.equal(ground.fish,3);
});

test('lane width and route distance stay continuous through each bend',()=>{
  const headings=[trackPose(300).angle,trackPose(392).angle,trackPose(493).angle,trackPose(660).angle];
  assert.ok(headings[1]<headings[0] && headings[2]>headings[1] && headings[3]<headings[2]);
  for(let distance=280;distance<=FINISH;distance++) {
    const a=trackPose(distance,-TRACK_WIDTH), b=trackPose(distance,TRACK_WIDTH);
    assert.ok(Math.abs(Math.hypot(a.x-b.x,a.z-b.z)-2*TRACK_WIDTH)<1e-9);
    const first=trackPose(distance), next=trackPose(distance+1);
    assert.ok(Math.abs(Math.hypot(first.x-next.x,first.z-next.z)-1)<1e-9);
  }
  assert.equal(terrainBlend(HARBOR_START).harbor,.5);
  assert.equal(terrainBlend(CAPE_START).cape,.5);
});

for (const deck of course.filter(item=>item.type==='lookout')) {
  test(`lookout at ${deck.distance} m supports the cat through the bowl and exit`,()=>{
    const run = approach(deck.distance-8,deck.lane);
    const {events} = runUntil(run,()=>run.distance>=deck.distance && run.ground>0);
    assert.equal(run.result,null);
    assert.ok(run.ground<LOOKOUT_HEIGHT);
    const exit = runUntil(run,()=>run.distance>deck.distance+LOOKOUT_HALF_LENGTH+.15);
    const tuna = [...events,...exit.events].filter(event=>event.type==='tuna');
    for (const offset of [2.32,3.66,5.05]) {
      assert.ok(tuna.some(event=>event.distance===deck.distance+offset));
    }
    assert.equal(run.result,null);
    assert.equal(run.ground,0);
  });
}

test('landing over the raised bowl rim follows the surface',()=>{
  const run = approach(68,0);
  run.y = 1.95;
  run.vy = -2;
  const {events} = runUntil(run,()=>run.distance>=68+BOWL_RADIUS+.18);
  assert.equal(run.result,null);
  assert.equal(run.y,0);
  assert.equal(run.ground,lookoutSurface(run.distance-68,run.x));
  assert.equal(run.ground,LOOKOUT_HEIGHT);
  assert.equal(events.length,0);
});

test('a fast ground-level lane change cannot pass through a raised lookout side',()=>{
  const run = approach(232,0);
  run.power = 4;
  move(run,'right');
  runUntil(run,()=>run.distance>=236);
  assert.equal(run.result,null);
  assert.equal(run.ground,0);
  assert.ok(run.x<LANE_WIDTH-1);
  runUntil(run,()=>run.distance>=243);
  assert.ok(run.x>LANE_WIDTH-1);
});

test('the late tunnel requires a crouch without a treat',()=>{
  const upright = approach(204.5,1);
  runUntil(upright,()=>upright.distance>208.1);
  assert.equal(upright.result,'tunnel');
  const crouched = approach(204.5,1);
  move(crouched,'crouch');
  runUntil(crouched,()=>crouched.distance>208.1);
  assert.equal(crouched.result,null);
});

test('surfaces overlap through the full scenery transition windows',()=>{
  const coastToPine=[270,285,300,315,330].map(distance=>terrainBlend(distance).pine);
  assert.deepEqual(coastToPine,[0,.15625,.5,.84375,1]);
  for (const [at,before,after] of [[HARBOR_START,'pine','harbor'],[CAPE_START,'harbor','cape']]) {
    for(let delta=-16;delta<=16;delta++){
      const blend=terrainBlend(at+delta);
      assert.ok(blend[before]>.05 && blend[after]>.05);
      assert.equal(blend[before]+blend[after],1);
      const next=terrainBlend(at+delta+1);
      assert.ok(next[before]<blend[before] && next[after]>blend[after]);
    }
  }
});

test('shared leaderboard bounds match the course finish distance and tuna count',()=>{
  const tunaCount=course.filter(item=>item.type==='tuna').length;
  assert.equal(FINISH,RUN_3D_MAX_DISTANCE);
  assert.equal(tunaCount,RUN_3D_MAX_FISH);
  assert.equal(calculateRun3dScore(FINISH,tunaCount),RUN_3D_MAX_SCORE);
});
