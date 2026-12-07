import('./game.mjs').catch(error=>{
  console.error('Unable to load NuiNui Run 3D',error);
  document.getElementById('loading-status').textContent='遊戲載入失敗，請再試一次。';
  document.getElementById('loading-meter').hidden=true;
  const retry=document.getElementById('loading-retry');
  retry.hidden=false;
  retry.addEventListener('click',()=>window.location.reload());
});
