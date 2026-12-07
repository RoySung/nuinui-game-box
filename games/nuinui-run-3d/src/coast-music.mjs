const track = new URL('./coast-music.mp3',import.meta.url);
const FADE_OUT = .14;

export async function loadTrack(audio,url=track) {
  const response=await fetch(url);
  if (!response.ok) throw new Error('Unable to load the soundtrack');
  return audio.decodeAudioData(await response.arrayBuffer());
}

export function coastMusic(audio,load=loadTrack) {
  let level=0, offset=0, buffer, loading, playing;

  function start() {
    if (!level || playing) return;
    const source=audio.createBufferSource();
    const volume=audio.createGain();
    source.buffer=buffer;
    source.loop=true;
    volume.gain.value=0;
    source.connect(volume).connect(audio.destination);
    source.addEventListener('ended',()=>{
      source.disconnect();
      volume.disconnect();
    },{once:true});
    const time=audio.currentTime;
    source.start(time,offset);
    volume.gain.setTargetAtTime(level,time,.12);
    playing={source,volume,time};
  }

  return function setLevel(next,reset=false) {
    if (level===next && (next===0 || playing || loading)) {
      if (reset) offset=0;
      return;
    }
    level=next;
    if (!level) {
      if (!playing) {
        if (reset) offset=0;
        return;
      }
      const time=audio.currentTime;
      offset=reset?0:(offset+Math.max(0,time-playing.time))%buffer.duration;
      playing.volume.gain.setTargetAtTime(0,time,.028);
      playing.source.stop(time+FADE_OUT);
      playing=null;
      return;
    }
    if (playing) {
      playing.volume.gain.setTargetAtTime(level,audio.currentTime,.12);
      return;
    }
    if (buffer) {
      start();
    } else if (!loading) {
      loading=load(audio).then(result=>{
        buffer=result;
        start();
      }).catch(()=>{
        // Audio effects remain available on a failed soundtrack download.
      }).finally(()=>{loading=null;});
    }
  };
}
