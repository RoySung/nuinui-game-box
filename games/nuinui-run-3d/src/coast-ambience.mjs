import {terrainBlend} from './track.mjs';

export function coastAmbience(audio) {
  const length=audio.sampleRate*4;
  const buffer=audio.createBuffer(1,length,audio.sampleRate);
  const noise=buffer.getChannelData(0);
  for(let i=0;i<length;i++) noise[i]=(Math.random()*2-1)*Math.min(1,i/350,(length-1-i)/350);
  const source=audio.createBufferSource();
  source.buffer=buffer;
  source.loop=true;
  const bands=[['lowpass',360,.65],['bandpass',1180,.45],['bandpass',260,.62]].map(([type,freq,q])=>{
    const filter=audio.createBiquadFilter();
    filter.type=type;
    filter.frequency.value=freq;
    filter.Q.value=q;
    const gain=audio.createGain();
    gain.gain.value=0;
    source.connect(filter).connect(gain).connect(audio.destination);
    return gain.gain;
  });
  source.start();
  return (distance,time,audible)=>{
    const {pine,harbor,cape}=terrainBlend(distance);
    const tide=.73+.27*Math.sin(time*1.27);
    const levels=[
      .076*tide*(1-.80*pine-.75*harbor),
      .092*(.72+.28*Math.sin(time*1.65))*pine+.024*cape,
      .12*(.76+.24*Math.sin(time*2.20))*harbor,
    ];
    bands.forEach((band,i)=>band.setTargetAtTime(audible?levels[i]:0,audio.currentTime,.18));
  };
}
