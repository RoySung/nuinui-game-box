import {advance,move,newRun,reasons,POWER_SECONDS,POWER_WARNING_SECONDS,STEP} from './run.mjs';
import {coastMusic,loadTrack} from './coast-music.mjs';
import {boostMix,boostStage} from './boost-audio.mjs';
import {coastEffects} from './coast-effects.mjs';
import {coastAmbience} from './coast-ambience.mjs';
import {course,FINISH} from './coast-course.mjs';
import {createRun3dLeaderboardUI} from './leaderboard-ui.mjs';
import {frameLoop} from './frame-loop.mjs';
import {coastCanvas} from './coast-canvas.mjs';
import {loadOpeningAssets} from './opening-assets.mjs';
import {powerEffects} from './power-effects.mjs';
import {ENTRY_APEX,ENTRY_SECONDS,RESTART_SECONDS,entryJump,restartJump} from './entry-jump.mjs';
import {tailScrollPosition} from './opening-framing.mjs';
import {applyDocumentTranslations,detectLanguage,getCopy,onLanguageChange,setLanguage} from './i18n.mjs';

const OPENING_REVEAL_MS=1240;
const HAPTIC_PATTERNS = {tuna:16,treat:[20,35,26],spill:35,crash:52};
const ui = Object.fromEntries(['game','scene','hud','distance','fish','fish-loss','lang-switch','sound','pause','power-effects','boost','boost-label','boost-time','panel','panel-shell','result-cat','title','message','result-hint','hint-direction','hint-text','result-stats','result-distance','result-fish','result-best','result-score-line','result-score','primary-label','opening','start','primary','back-home','loading','loading-status','loading-progress','loading-percent'].map(id=>[id,document.getElementById(id)]));
const langButtons = [...document.querySelectorAll('.lang-option[data-lang]')];
applyDocumentTranslations();
for (const button of langButtons) {
  button.addEventListener('click',()=>{
    setLanguage(button.dataset.lang,{persist:true});
  });
}
window.addEventListener('pageshow',()=>{
  setLanguage(detectLanguage());
});
const leaderboardUi = createRun3dLeaderboardUI();
const speaker = '<path d="M4 9h4l5-4v14l-5-4H4z"/>';
const volume = '<path d="M16 8q4 4 0 8m3-11q6 7 0 14"/>';
const muted = '<path d="m17 10 4 4m0-4-4 4"/>';
let audio, ambience, music, boostMusic, actionEffects, sound = false;
let syncAudio=()=>{};
function showSound() {
  const copy = getCopy();
  ui.sound.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">'+speaker+(sound?volume:muted)+'</svg>';
  ui.sound.setAttribute('aria-label',sound?copy.soundOnLabel:copy.soundOffLabel);
  ui.sound.setAttribute('aria-pressed',String(sound));
}
showSound();
ui.sound.addEventListener('click',async ()=>{
  sound=!sound;
  showSound();
  if (!sound) {
    syncAudio();
    return;
  }
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!audio) {
      audio=new AudioContext();
      audio.addEventListener('statechange',()=>syncAudio());
    }
    await audio.resume();
    if (!sound) return;
    ambience ||= coastAmbience(audio);
    actionEffects ||= coastEffects(audio);
    music ||= coastMusic(audio);
    if (!boostMusic) {
      const track=new URL('./boost-music.mp3',import.meta.url);
      const preload=loadTrack(audio,track).catch(()=>null);
      boostMusic=coastMusic(audio,async()=>await preload || loadTrack(audio,track));
    }
    syncAudio();
  } catch {
    sound=false;
    showSound();
    syncAudio();
  }
});
function playSound(event) {
  if (!sound || !audio || audio.state!=='running') return;
  actionEffects?.(event);
}
function bestScore(next) {
  try {
    const key = 'kitten-island-3d-best';
    const best = Math.max(0,Number(localStorage.getItem(key))||0,next);
    localStorage.setItem(key,String(best));
    return best;
  } catch { return next; }
}

async function mountScene(assets) {
  // Select the backend before importing any Three.js modules.
  let context;
  try {
    context = ui.scene.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
    if (context) {
      const {coastWebGL} = await import('./coast-webgl.mjs');
      if (!context.isContextLost()) return {view:coastWebGL(ui.scene,context,assets,course),webgl:true};
    }
  } catch {
    // A failed WebGL import or startup still leaves a playable Canvas path.
  }
  if (context) {
    const canvas = ui.scene.cloneNode();
    ui.scene.replaceWith(canvas);
    ui.scene=canvas;
    context.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return {view:coastCanvas(ui.scene,assets,course),webgl:false};
}

async function launch() {
  const progress=ui['loading-progress'];
  function updateLoading(completed,total) {
    progress.max=total;
    progress.value=completed;
    const percent=completed/total*100;
    ui['loading-percent'].textContent=Math.floor(percent)+'%';
    ui.loading.style.setProperty('--loading-fill',percent+'%');
    ui.loading.style.setProperty('--tail-position',tailScrollPosition(completed,total)+'%');
  }
  let loadingKey='loadingPreparing';
  const assets=await loadOpeningAssets(ui.opening.querySelectorAll('.opening-leaves'),updateLoading);
  loadingKey='loadingDrawing';
  ui['loading-status'].textContent=getCopy().loadingDrawing;
  const {view,webgl} = await mountScene(assets);
  if (!view) throw new Error('Unable to start the game renderer');

  view.setCoastArt(assets.shore,assets.ground);
  view.setTerrainArt({atlas:assets.terrainAtlas,harbor:assets.harbor,cape:assets.cape});
  const effects=powerEffects(ui['power-effects'],ui.hud.querySelector('.fish-icon'));
  ui['boost-time'].max=POWER_SECONDS;

  let state='ready', run=newRun(), now=0, lastTime=null, remainder=0;
  let contextLost=false, entryTime=0, takeoffAt=0;
  let revealStart=null, readyAt=0;
  let entryApex=ENTRY_APEX;
  let entryStart=0;
  let restartEntry=false, restartHeight=.65;
  let lastSpillLost=0;
  const loop = frameLoop(frame);
  function resizeScene() {
    const {width,height}=ui.game.getBoundingClientRect();
    if (!width || !height) return;
    const aspect=width/height;
    // Frame the ears at the bottom using the projection of the active renderer.
    entryStart=webgl?(aspect<.54?.186:.195):.085+Math.min(.035,Math.max(0,.54-aspect)*.18);
    if (!webgl) {
      // Narrow Canvas layouts project fewer vertical pixels per world unit.
      entryApex=ENTRY_APEX+Math.min(1,Math.max(0,.54-aspect)*4.9);
    }
    effects?.resize(width,height);
    view.resize(width,height);
    loop.invalidate();
  }
  const resize = new ResizeObserver(resizeScene);

  function updateHud() {
    const distance = String(Math.min(FINISH,Math.floor(run.distance)));
    const fish = String(run.fish);
    if (ui.distance.textContent!==distance) ui.distance.textContent=distance;
    if (ui.fish.textContent!==fish) ui.fish.textContent=fish;
    if (run.recovery===0) ui['fish-loss'].hidden=true;
    ui.boost.hidden = run.power <= 0;
    if (run.power > 0) {
      ui['boost-time'].value = run.power;
      const ending=run.power<POWER_WARNING_SECONDS;
      const copy=getCopy();
      const label=ending?copy.boostEnding:copy.boostActive;
      if(ui['boost-label'].textContent!==label) ui['boost-label'].textContent=label;
      if(ui.boost.dataset.ending!==String(ending)) ui.boost.dataset.ending=String(ending);
    }
  }

  function audioIsAudible() {
    return sound && audio?.state==='running' && !document.hidden && !contextLost &&
      (state==='ready' || state==='entering' || state==='running');
  }
  syncAudio=()=>{
    const audible=audioIsAudible();
    const [base,boost]=boostMix[boostStage(run.power)];
    music?.(audible ? (state==='running'?base:.25) : 0);
    boostMusic?.(audible && state==='running' ? boost : 0,run.power<=0);
    ambience?.(run.distance,now,audible);
  };

  function renderPanel() {
    const copy=getCopy();
    if (state==='paused') {
      ui.title.textContent=copy.pauseTitle;
      ui.message.textContent=copy.pauseMessage;
      ui['primary-label'].textContent=copy.resumeButton;
      return;
    }
    if (state!=='ended') return;
    const won=run.result==='finish';
    const obstacleMeta=reasons[run.result];
    const obstacleCopy=copy.obstacles[run.result];
    ui.title.textContent=won?copy.winTitle:copy.loseTitle;
    ui.message.textContent=won?copy.winMessage:obstacleCopy?.reason ?? obstacleMeta?.reason ?? copy.loseFallbackMessage;
    ui['hint-direction'].textContent=obstacleMeta?.direction ?? '';
    ui['hint-text'].textContent=obstacleCopy?.hint ?? obstacleMeta?.hint ?? '';
    ui['result-hint'].hidden=!obstacleMeta;
    ui['primary-label'].textContent=copy.restartButton;
  }

  onLanguageChange((_,copy)=>{
    showSound();
    ui['loading-status'].textContent=copy[loadingKey];
    if (!ui['fish-loss'].hidden && lastSpillLost>0) {
      ui['fish-loss'].textContent=copy.fishLoss(lastSpillLost);
    }
    if (state==='paused' || state==='ended') renderPanel();
    if (run.power>0) updateHud();
  });

  function setState(next) {
    state=next;
    syncAudio();
    const ready=next==='ready', entering=next==='entering';
    loop.setAnimating(ready || entering || next==='running');
    loop.invalidate();
    if (next!=='running') gesture=null;
    const restartFlight=entering && restartEntry;
    ui.opening.hidden=!(ready || (entering && !restartFlight));
    ui.opening.classList.toggle('is-entering',entering);
    ui.game.classList.toggle('is-opening',ready || (entering && !restartFlight));
    ui.game.classList.toggle('is-restart-flight',restartFlight);
    const ended=next==='ended';
    ui.game.classList.toggle('is-ended',ended);
    ui['lang-switch'].hidden=entering || next==='running';
    ui['panel-shell'].hidden=ready || (entering && !restartFlight) || next==='running';
    if (!restartFlight) {
      ui['result-stats'].hidden=!ended;
      ui['result-score-line'].hidden=!ended;
      ui['result-hint'].hidden=!ended || run.result==='finish';
      ui['back-home'].hidden=!ended;
    }
    if (ready) {
      ui.start.disabled=contextLost || revealStart!==null;
    }
    if (entering) {
      ui.start.disabled=true;
      ui.start.blur();
    }
    ui.pause.disabled = next!=='running';
    if (next==='running') {
      lastTime=null;
      remainder=0;
      ui.start.blur();
      ui.primary.blur();
      return;
    }
    if (ready || entering) return;
    renderPanel();
    if (ended) {
      const distance = Math.min(FINISH,Math.floor(run.distance));
      const record = bestScore(distance);
      const combinedScore = distance + run.fishCollected * 10;
      ui['result-distance'].textContent=distance;
      ui['result-fish'].textContent=run.fishCollected;
      ui['result-best'].textContent=record;
      ui['result-score'].textContent=combinedScore;
      leaderboardUi.checkRun(distance, run.fishCollected);
      ui.panel.focus({preventScroll:true});
    }
  }

  function primary() {
    if (contextLost || revealStart!==null || state==='entering' || state==='running') return;
    restartEntry=state==='ended' && !effects?.reducedMotion;
    const entering=(state==='ready' || restartEntry) && !effects?.reducedMotion;
    if (restartEntry) {
      const [,groundY,scale]=view.project(0,-1.65,run,0);
      const edge=ui.panel.getBoundingClientRect().top-ui.game.getBoundingClientRect().top;
      restartHeight=Number.isFinite(scale) && scale>0
        ? Math.max(.25,Math.min(1.7,(groundY-edge)/scale-.8)) : .65;
    }
    if (sound && audio && audio.state!=='running') audio.resume().catch(()=>{});
    if (state !== 'paused') {
      leaderboardUi.resetRun();
      run = newRun();
      view.reset();
      effects?.reset();
      if (state!=='ready') now=0;
      gesture = null;
    }
    entryTime=0;
    if (entering) takeoffAt=now-readyAt;
    setState(entering?'entering':'running');
    if (entering) playSound('jump');
    updateHud();
  }
  ui.start.addEventListener('click',primary);
  function returnHome() {
    if (contextLost || state!=='ended' || ui['panel-shell'].classList.contains('is-restarting')) return;
    leaderboardUi.resetRun();
    run = newRun();
    view.reset();
    effects?.reset();
    lastSpillLost = 0;
    now = 0;
    readyAt = 0;
    entryTime = 0;
    takeoffAt = 0;
    restartEntry = false;
    gesture = null;
    ui['back-home'].blur();
    setState('ready');
    updateHud();
    ui.start.focus({preventScroll:true});
  }
  ui['back-home'].addEventListener('click',returnHome);
  ui.primary.addEventListener('click',async ()=>{
    if (state!=='ended' || effects?.reducedMotion) {
      primary();
      return;
    }
    const shell=ui['panel-shell'];
    if (contextLost || shell.classList.contains('is-restarting')) return;
    ui.primary.disabled=true;
    ui['back-home'].disabled=true;
    shell.classList.add('is-restarting');
    const anticipation=ui['result-cat'].querySelector('.result-cat-head').getAnimations()
      .find(animation=>animation.animationName==='cat-restart-excited');
    if (anticipation) await anticipation.finished.catch(()=>{});
    primary();
    shell.classList.remove('is-restarting');
    ui.primary.disabled=contextLost;
    ui['back-home'].disabled=contextLost;
  });
  ui.pause.addEventListener('click',()=>setState('paused'));
  function updateLoopAvailability() {
    lastTime=null;
    loop.setAvailable(!document.hidden && !contextLost);
    syncAudio();
  }
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden && state==='running') setState('paused');
    updateLoopAvailability();
  });
  if (webgl) {
    ui.scene.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      contextLost=true;
      ui.start.disabled=true;
      ui.primary.disabled=true;
      ui['back-home'].disabled=true;
      if (state==='running') setState('paused');
      updateLoopAvailability();
    });
    ui.scene.addEventListener('webglcontextrestored',()=>{
      contextLost=false;
      ui.start.disabled=state!=='ready' || revealStart!==null;
      const restarting=ui['panel-shell'].classList.contains('is-restarting');
      ui.primary.disabled=restarting;
      ui['back-home'].disabled=restarting;
      updateLoopAvailability();
    });
  }

  const directions={ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',ArrowUp:'jump',w:'jump',' ':'jump',ArrowDown:'crouch',s:'crouch'};
  document.addEventListener('keydown',event=>{
    if (leaderboardUi.isBlockingInput(event.target)) return;
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || event.repeat || event.target.closest('button') && event.key===' ') return;
    if (event.key==='Escape' || event.key==='p') {
      if (state==='running') setState('paused');
      else if (state==='paused') primary();
      return;
    }
    const action = directions[event.key];
    if (state==='running' && action) {
      event.preventDefault();
      move(run,action);
    }
  });
  let gesture=null;
  ui.scene.addEventListener('pointerdown',event=>{
    if (state!=='running'||!event.isPrimary||event.button!==0) return;
    gesture={id:event.pointerId,x:event.clientX,y:event.clientY};
    ui.scene.setPointerCapture(event.pointerId);
  });
  function swipe(event) {
    if (!gesture || gesture.id!==event.pointerId || state!=='running') return;
    const x=event.clientX-gesture.x, y=event.clientY-gesture.y;
    if (Math.max(Math.abs(x),Math.abs(y))<24) return;
    const direction = Math.abs(x)>Math.abs(y) ? (x<0?'left':'right') : (y<0?'jump':'crouch');
    move(run,direction);
    gesture=null;
  }
  ui.scene.addEventListener('pointermove',swipe);
  ui.scene.addEventListener('pointerup',event=>{swipe(event);gesture=null;});
  ui.scene.addEventListener('pointercancel',()=>{gesture=null;});

  function onRunEvent(type,item,lost) {
    playSound(type==='spill'?'crash':type);
    effects?.event(type,item,now,run,lost);
    if (type==='spill') {
      lastSpillLost=lost;
      ui['fish-loss'].textContent=getCopy().fishLoss(lost);
      ui['fish-loss'].hidden=false;
    }
    const vibration=HAPTIC_PATTERNS[type];
    if (vibration !== undefined) navigator.vibrate?.(vibration);
  }

  function project(x,depth,lift) {
    return view.project(x,depth,run,lift);
  }

  function draw(delta,reveal=1) {
    const ready=state==='ready';
    const entering=state==='entering';
    const playing=state==='running';
    const animating=playing || entering || ready;
    const swayTime=effects?.reducedMotion || reveal<1 || revealStart!==null
      ? null : ready ? Math.max(0,now+delta-readyAt) : takeoffAt;
    const entry=entering && restartEntry ? restartJump(entryTime,restartHeight)
      : ready || entering ? entryJump(entryTime,entryApex,entryStart,swayTime) : null;
    const player=entry?{...run,y:entry.height,vy:entry.velocity}:run;
    if (animating) {
      now+=delta;
      if(audioIsAudible()) ambience?.(run.distance,now,true);
    }
    view.draw({run,player,entry,time:now,reveal,
      delta:animating?delta:0,playing:playing || entering,animating,reducedMotion:effects?.reducedMotion});
    const crouched=run.crouch>0 && run.y<.04 && run.vy<.15;
    effects?.draw(run,now,project,crouched);
  }

  function frame(ms) {
    const delta=lastTime===null?0:Math.min(.12,(ms-lastTime)/1000);
    lastTime=ms;
    if (state==='entering') {
      entryTime+=delta;
      if (entryTime>=(restartEntry?RESTART_SECONDS:ENTRY_SECONDS)) setState('running');
    } else if (state==='running') {
      remainder += delta;
      while (remainder>=STEP) {
        const before=boostStage(run.power);
        advance(run,STEP,onRunEvent);
        const next=boostStage(run.power);
        if (before!==next) {
          syncAudio();
          if (next==='warning') playSound('boostWarning');
          if (next==='coast') playSound('boostEnd');
        }
        remainder-=STEP;
        effects?.trackFootstep(run,now+delta-remainder);
        if (run.result) {
          if (run.result==='finish') playSound('finish');
          setState('ended');
          break;
        }
      }
      updateHud();
    }
    const reveal=revealStart===null || effects?.reducedMotion
      ? 1 : Math.max(0,Math.min(1,(ms-revealStart)/OPENING_REVEAL_MS));
    draw(delta,reveal);
    if (revealStart!==null) {
      const fade=Math.max(0,Math.min(1,(reveal-.11)/.12));
      ui.loading.style.opacity=String(1-fade);
      if (reveal===1) finishReveal();
    }
  }

  function finishReveal() {
    revealStart=null;
    readyAt=now;
    ui.loading.hidden=true;
    ui.game.classList.remove('is-loading','is-revealing');
    ui.opening.inert=ui.hud.inert=false;
    ui.start.disabled=contextLost;
    ui.primary.disabled=contextLost;
  }
  updateLoopAvailability();
  resizeScene();
  draw(0,effects?.reducedMotion?1:0);
  resize.observe(ui.game);
  setState('ready');
  updateLoading(progress.max,progress.max);
  loadingKey='loadingReady';
  ui['loading-status'].textContent=getCopy().loadingReady;
  ui.loading.inert=true;
  if (effects?.reducedMotion) {
    finishReveal();
  } else {
    ui.game.style.setProperty('--reveal-duration',OPENING_REVEAL_MS+'ms');
    revealStart=performance.now();
    ui.game.classList.replace('is-loading','is-revealing');
  }
}

await launch();
