const scenes={
  atlas:'kitten-run-atlas.webp',
  entryAtlas:'nuinui-entry-turn.webp',
  obstacleArt:'coastal-obstacles.webp',
  shore:'coast-diorama.webp',
  ground:'coast-ground.webp',
  terrainAtlas:'terrain-scenery.webp',
  harbor:'harbor-wood.webp',
  cape:'cape-stone.webp',
};

async function decoded(image) {
  let timeout;
  try {
    await Promise.race([
      image.decode(),
      new Promise((_,reject)=>{
        timeout=setTimeout(()=>reject(new Error('Opening image timed out')),20000);
      }),
    ]);
    if (!image.naturalWidth) throw new Error('Opening image has no pixels');
    return image;
  } finally {
    clearTimeout(timeout);
  }
}

export async function loadOpeningAssets(foreground,onProgress) {
  const total=Object.keys(scenes).length+foreground.length+1;
  let completed=0;
  onProgress(completed,total);
  async function tracked(image) {
    const ready=await decoded(image);
    onProgress(++completed,total);
    return ready;
  }
  const images=Object.entries(scenes).map(async ([name,file])=>{
    const image=new Image();
    image.src=new URL(file,import.meta.url).href;
    return [name,await tracked(image)];
  });
  const [assets]=await Promise.all([Promise.all(images),Promise.all(Array.from(foreground,tracked))]);
  return Object.fromEntries(assets);
}
