import {lookoutSurface} from './lookout.mjs';
import {courseSpeed,jumpHeightAt} from './run-physics.mjs';

import {FINISH} from './track.mjs';
export {FINISH} from './track.mjs';
const create = (distance, lane, type) => ({id:`coast/${type}/${lane}/${distance}`,distance,lane,type});
const items = [
  create(19,-1,'log'), create(19,0,'net'),
  create(24,1,'log'), create(29,0,'log'), create(32,-1,'crate'), create(41,1,'net'), create(41,-1,'log'), create(46,1,'crate'),
  create(54,0,'tunnel'), create(54,1,'log'), create(59,1,'net'), create(62,-1,'mushroom'), create(68,0,'lookout'),
  create(74,1,'log'), create(75,0,'treat'), create(84,0,'crate'), create(91,0,'crate'), create(91,-1,'net'),
  create(96,1,'net'), create(101,-1,'crate'), create(109,0,'log'), create(109,-1,'tunnel'), create(115,0,'net'),
  create(120,-1,'lookout'), create(124,1,'log'), create(132,0,'net'), create(132,-1,'log'), create(139,1,'net'),
  create(145,1,'mushroom'), create(148,0,'log'), create(155,0,'crate'), create(155,1,'tunnel'),
  create(166,-1,'log'), create(166,0,'crate'), create(173,-1,'crate'), create(177,1,'treat'),
  create(181,0,'net'), create(181,-1,'log'), create(185,1,'crate'), create(192,1,'crate'), create(196,-1,'tunnel'), create(202,0,'net'),
  create(202,1,'log'),
  create(207,-1,'crate'), create(207,0,'log'), create(207,1,'tunnel'), create(215,-1,'tunnel'), create(215,1,'crate'), create(221,-1,'log'), create(221,1,'net'),
  create(229,0,'mushroom'), create(235,1,'lookout'), create(242,0,'net'), create(242,-1,'log'), create(246,0,'crate'),
  create(252,1,'crate'), create(252,-1,'tunnel'), create(260,-1,'net'), create(260,0,'log'), create(267,0,'net'),
  create(267,1,'log'), create(281,1,'tunnel'), create(281,-1,'crate'), create(287,0,'net'), create(291,1,'log'),
  create(316,-1,'log'), create(323,1,'crate'), create(328,-1,'crate'), create(345,1,'mushroom'),
  create(377,0,'log'), create(391,-1,'net'), create(391,1,'crate'),
  create(406,0,'tunnel'), create(419,1,'treat'), create(450,1,'crate'),
  create(475,-1,'net'), create(487,0,'log'), create(496,1,'lookout'),
  create(508,-1,'crate'), create(516,1,'log'), create(516,0,'net'),
  create(530,-1,'tunnel'), create(530,1,'crate'), create(546,0,'mushroom'),
  create(558,1,'net'), create(570,1,'lookout'), create(579,0,'treat'), create(600,-1,'log'),
  create(609,1,'crate'), create(624,0,'tunnel'), create(642,-1,'net'),
  create(655,1,'log'), create(668,-1,'crate'), create(681,0,'net'),
  create(692,1,'mushroom'), create(705,-1,'log'), create(705,0,'crate'),
  // Stagger the open lane and require an action where all three lanes are occupied.
  create(158,-1,'net'), create(158,1,'crate'),
  create(170,0,'net'), create(170,1,'log'),
  create(187,-1,'crate'), create(187,0,'log'),
  create(225,-1,'crate'), create(225,1,'net'),
  create(275,0,'log'), create(275,1,'net'),
  create(307,-1,'net'), create(307,0,'crate'),
  create(337,-1,'log'), create(337,0,'tunnel'),
  create(357,0,'log'), create(357,1,'crate'),
  create(383,-1,'crate'), create(383,1,'net'),
  create(399,0,'net'), create(399,1,'log'),
  create(434,-1,'net'), create(434,0,'log'), create(434,1,'crate'),
  create(462,-1,'log'), create(462,0,'tunnel'),
  create(482,-1,'net'), create(482,1,'crate'),
  create(521,-1,'net'), create(521,0,'crate'),
  create(541,0,'log'), create(541,1,'net'),
  create(590,-1,'crate'), create(590,0,'net'), create(590,1,'log'),
  create(616,0,'log'), create(616,1,'net'),
  create(636,-1,'crate'), create(636,0,'net'),
  create(662,-1,'log'), create(662,0,'crate'),
  create(685,-1,'net'), create(685,1,'crate'),
  create(710,-1,'crate'), create(710,0,'log'), create(710,1,'net'),

];
for (const [lane, start] of [[1,19.2],[-1,34],[0,44],[-1,66],[0,79],[1,100],[1,115],[-1,136],[-1,150],[1,167],[1,199],[-1,209],[0,223],[1,244],[0,255],[-1,271],[0,289], [0,311], [1,332], [0,353], [-1,366], [0,397], [1,414],
  [0,436], [0,442], [0,458], [1,470], [-1,485], [0,510], [-1,538],
  [0,550], [-1,565], [0,585], [1,594], [-1,616], [1,632], [0,649],
  [1,661], [-1,675], [0,689], [1,706], [0,712]]) {
  for (let index = 0; index < 3; index++) items.push(create(start + index * 2, lane, 'tuna'));
}
// Each apex sits over a clear lane or a low log. Spacing follows the local running speed.
for (const [apex,lane] of [[36,0],[74,1],[109,0],[260,0],[291,1],[316,-1],[377,0],[487,0],[600,-1],[655,1]]) {
  const speed=courseSpeed(apex);
  const takeoff=apex-speed*.4;
  for (const time of [.14,.27,.4,.53,.66]) {
    const distance=Math.round((takeoff+time*speed)*1000)/1000;
    items.push({...create(distance,lane,'tuna'),airLift:jumpHeightAt(time)});
  }
}
const lookouts=items.filter(item=>item.type==='lookout');
for(const deck of lookouts){
  const offsets=deck.distance>=496 ? [-4.3,-2.75,0,2.32,3.66,5.05] : [2.32,3.66,5.05];
  for(const offset of offsets){
    items.push({...create(deck.distance+offset,deck.lane,'tuna'),deckId:deck.id,height:lookoutSurface(offset)});
  }
}
items.sort((a,b)=>a.distance-b.distance);

const terrainTypes = new Set(['log','net','tunnel','crate','lookout','mushroom','tuna','treat']);
const ids = new Set();
const lookoutById = new Map(lookouts.map(item=>[item.id,item]));
for (const item of items) {
  if (ids.has(item.id) || !terrainTypes.has(item.type) || ![-1,0,1].includes(item.lane) ||
      !Number.isFinite(item.distance) || item.distance < 0 || item.distance >= FINISH ||
      (item.deckId && lookoutById.get(item.deckId)?.lane !== item.lane)) {
    throw new Error(`Invalid course item ${item.id}`);
  }
  ids.add(item.id);
  Object.freeze(item);
}
export const course = Object.freeze(items);
export const courseLookouts = Object.freeze(lookouts);
export const getLookout = id => lookoutById.get(id) ?? null;
