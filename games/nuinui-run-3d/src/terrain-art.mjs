export const MATERIAL_LENGTH={harbor:15,cape:12};
export const sceneryHeight={
  pine:5.35, cottage:2.92, boat:2.60, rock:2.18, lighthouse:6.45,
};
export const sceneryShadow={
  pine:{offset:2.25,width:7.2,length:3.9,opacity:.36},
  cottage:{offset:.45,width:4.1,length:2.4,opacity:.31},
  boat:{offset:.08,width:4.7,length:1.5,opacity:.21},
  rock:{offset:.36,width:4.7,length:2.2,opacity:.28},
  lighthouse:{offset:.45,width:3.55,length:2.1,opacity:.24},
};

export function makeTerrainShadow(dappled) {
  const canvas=document.createElement('canvas');
  canvas.width=192;
  canvas.height=96;
  const ctx=canvas.getContext('2d');
  const blobs=dappled
    ? [[.29,.56,.29,.28,.48],[.50,.49,.33,.41,.45],[.69,.42,.23,.34,.45],
       [.42,.72,.18,.20,.31],[.59,.68,.25,.21,.37],[.79,.35,.18,.22,.27],[.20,.43,.14,.24,.31]]
    : [[.5,.5,.49,.47,.74]];
  for (const [x,y,w,h,opacity] of blobs) {
    ctx.save();
    ctx.translate(x*canvas.width,y*canvas.height);
    ctx.scale(w*canvas.width,h*canvas.height);
    const gradient=ctx.createRadialGradient(0,0,.22,0,0,1);
    gradient.addColorStop(0,`rgba(73,61,45,${opacity})`);
    gradient.addColorStop(.55,`rgba(73,61,45,${opacity*.76})`);
    gradient.addColorStop(1,'rgba(73,61,45,0)');
    ctx.fillStyle=gradient;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  return canvas;
}
