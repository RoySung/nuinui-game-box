import { applyDocumentTranslations, getCopy } from './i18n.mjs';

applyDocumentTranslations();

import('./game.mjs').catch(error=>{
  console.error('Unable to load NuiNui Run 3D',error);
  document.getElementById('loading-status').textContent=getCopy().loadingFailed;
  document.getElementById('loading-meter').hidden=true;
  const retry=document.getElementById('loading-retry');
  retry.hidden=false;
  retry.addEventListener('click',()=>window.location.reload());
});
