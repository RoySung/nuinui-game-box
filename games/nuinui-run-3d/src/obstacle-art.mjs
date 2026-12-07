export const OBSTACLE_CELL_W=384;
export const OBSTACLE_CELL_H=256;
export const OBSTACLE_ANCHOR=249/OBSTACLE_CELL_H;
export const obstacles={
  net:{frame:0,width:2.12,height:1.70},
  tunnel:{frame:1,width:2.05,height:1.45},
  crate:{frame:2,width:1.24,height:1.18},
  mushroom:{frame:3,width:1.43,height:.86},
};

export function drawObstacle(ctx,image,{frame,width,height}){
  ctx.drawImage(image,frame*OBSTACLE_CELL_W,0,OBSTACLE_CELL_W,OBSTACLE_CELL_H,
    -width/2,-height*OBSTACLE_ANCHOR,width,height);
}
