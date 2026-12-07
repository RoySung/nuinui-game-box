const weatherStops=[
  [0,.03],[25,.04],[73,.93],[139,1],[185,.47],[220,.56],[270,.07],[300,.02], [362,.32], [429,.10], [477,.05], [544,.12], [601,.65], [655,.77], [705,.32], [720,.16],
];

export function coastMist(distance) {
  for(let i=1;i<weatherStops.length;i++){
    const [end,after]=weatherStops[i];
    if(distance>end) continue;
    const [start,before]=weatherStops[i-1];
    const t=Math.max(0,(distance-start)/(end-start));
    return before+(after-before)*t*t*(3-2*t);
  }
  return weatherStops.at(-1)[1];
}

export function coastRandom(index) {
  const value=Math.sin(index*127.1+311.7)*43758.5453123;
  return value-Math.floor(value);
}

export const coastColors={
  skyTop:[0x81c7eb,0xa5bbc8], sky:[0xc9e8ef,0xd7dedb],
  seaFar:[0x79bfc8,0xa8c6cc], seaNear:[0x429f9e,0x789fa4],
  foam:[0xe9fcf1,0xe4eeeb], fog:[0xc5e1e3,0xd5dddc],
  sandNear:[0xf8d4a7,0xdfd0b9], sandFar:[0xf1cca1,0xd4c9b7],
  bank:[0xccac7d,0xb7ac93], grass:[0xa2b67b,0x97ab96],
  leafLight:[0xc0cc89,0xb7c4a4], leafDark:[0x7f9a60,0x6f9384],
  stoneLight:[0xd5cbb7,0xc8ccbf], stoneDark:[0xa2a99b,0x9caba7],
  islandLight:[0xaab98a,0xa2b7ad], islandDark:[0x729a83,0x91aaa5],
};

export function coastColor([clear,misty],mist) {
  const r=Math.round((clear>>16)*(1-mist)+(misty>>16)*mist);
  const g=Math.round((clear>>8&255)*(1-mist)+(misty>>8&255)*mist);
  const b=Math.round((clear&255)*(1-mist)+(misty&255)*mist);
  return r<<16|g<<8|b;
}

export function canvasColor(colors,mist) {
  return '#'+coastColor(colors,mist).toString(16).padStart(6,'0');
}
