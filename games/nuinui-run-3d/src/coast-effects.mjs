const TAU=2*Math.PI;
const G=392, A=440, B=493.88, D=587.33, E=659.25;

const sounds={
  jump:{
    duration:.24,
    wood:[[.025,G,.16,.044,.010]],
    air:[[0,.22,.115,.052,550,3600]],
  },
  bounce:{
    duration:.38,
    wood:[[0,G/2,.23,.095,.010],[.082,D,.27,.063,.014],[.135,G*2,.22,.033,.018]],
    air:[[0,.13,.075,.023,380,2600]],
  },
  tuna:{
    duration:.24,
    wood:[[0,B,.205,.093,.009],[.044,D*2,.18,.030,.017]],
  },
  treat:{
    duration:.62,
    wood:[[.029,G,.31,.091,.018],[.106,B,.29,.065,.018],[.166,D,.33,.075,.020],[.208,G*2,.38,.052,.026]],
    air:[[0,.52,.29,.087,290,850,4100]],
  },
  smash:{
    duration:.20,
    wood:[[0,G/2,.17,.091,.008]],
    air:[[.012,.15,.18,.016,380,2300,1150]],
  },
  boostWarning:{
    duration:.45,
    air:[[0,.45,.26,.15,260,3000,920]],
  },
  boostEnd:{
    duration:.38,
    wood:[[.049,G/2,.32,.077,.037]],
    air:[[0,.28,.145,.080,210,1450,530]],
  },
  crash:{
    duration:.43,
    wood:[[0,G/4,.29,.16,.022],[.021,D/4,.30,.043,.025]],
    air:[[.008,.17,.14,.019,175,1250],[.035,.34,.076,.042,680,4300]],
  },
  finish:{
    duration:1.43,
    wood:[
      [0,G,.58,.092,.018],[.123,A,.51,.073,.016],[.248,B,.58,.09,.018],
      [.42,D,.53,.085,.021],[.63,G*2,.76,.101,.020],
      [.63,G/2,.68,.074,.032],[.648,B,.67,.049,.026],[.675,D,.65,.040,.026],
      [.838,E,.38,.020,.023],
    ],
  },
};

function envelope(t,length,attack,decay) {
  const rise=Math.min(1,t/attack);
  const release=Math.min(1,(length-t)/(.24*length));
  return Math.sin(rise*Math.PI/2)**2*release**2*Math.exp(-decay*t/length);
}

function addWood(samples,rate,[offset,pitch,length,strength,attack],tuning,impact) {
  const start=Math.round(offset*rate);
  const f=pitch*tuning;
  for (let i=start;i<samples.length;i++) {
    const t=(i-start)/rate;
    if (t>=length) break;
    // A soft body resonance and shorter, quieter wooden overtones.
    const phase=TAU*f*(t+(impact?.0011:0)*(1-Math.exp(-t*44)));
    const body=Math.sin(phase);
    const harmonics=.23*Math.sin(phase*2.003)*Math.exp(-t*24)
      +.085*Math.sin(phase*3.972)*Math.exp(-t*47);
    samples[i]+=(body+harmonics)*strength*envelope(t,length,attack,3.8);
  }
}

function addAir(samples,rate,[offset,length,strength,attack,low,high,highEnd=high],seed) {
  const start=Math.round(offset*rate);
  const slow=1-Math.exp(-TAU*low/rate);
  const startCoefficient=1-Math.exp(-TAU*high/rate);
  const endCoefficient=1-Math.exp(-TAU*highEnd/rate);
  let floor=0, roof=0;
  for (let i=start;i<samples.length;i++) {
    const t=(i-start)/rate;
    if (t>=length) break;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const white=seed/2147483648-1;
    floor+=slow*(white-floor);
    const coefficient=startCoefficient+(endCoefficient-startCoefficient)*t/length;
    roof+=coefficient*(white-roof);
    samples[i]+=(roof-floor)*strength*envelope(t,length,attack,2.8);
  }
}

const tunaTunings=[1,D/B,G/B,G/B];
const touchTunings=[1,.957,1.035];
const tuningsByEvent={tuna:tunaTunings,jump:touchTunings,bounce:touchTunings,crash:touchTunings};

export function renderCoastEffect(event,rate,variant=0) {
  const sound=sounds[event];
  if (!sound) return null;
  const tunings=tuningsByEvent[event];
  const tuning=tunings ? tunings[variant%tunings.length] : 1;
  const samples=new Float32Array(Math.ceil(sound.duration*rate));
  for (const note of (sound.wood??[])) addWood(samples,rate,note,tuning,event==='bounce');
  for (const [index,layer] of (sound.air??[]).entries()) addAir(samples,rate,layer,(variant+1)*997+index*389);
  return samples;
}

export function coastEffects(audio) {
  const cache=new Map();
  const counters=new Map();
  return event=>{
    const count=counters.get(event)??0;
    const variants=tuningsByEvent[event]?.length??1;
    const index=count%variants;
    const key=event+':'+index;
    if (!cache.has(key)) {
      const samples=renderCoastEffect(event,audio.sampleRate,index);
      if (!samples) return;
      const buffer=audio.createBuffer(1,samples.length,audio.sampleRate);
      buffer.copyToChannel(samples,0);
      cache.set(key,buffer);
    }
    counters.set(event,count+1);
    const source=audio.createBufferSource();
    source.buffer=cache.get(key);
    source.connect(audio.destination);
    source.start();
  };
}
