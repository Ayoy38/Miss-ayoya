// Points (not a charge denomination). These are editable seed values, not live data.
export const rewardDefinitions = Object.freeze({
  'choose-game':{label:'Choose a Game',price:150},
  'mini-teacher':{label:'Mini Teacher',price:200},
  'bonus-hint':{label:'Bonus Hint',price:80},
  'vip-seat':{label:'VIP Seat',price:100},
  'mystery-gift':{label:'Mystery Gift',price:250}
});
export const avatarPrices = Object.freeze({
  outfits:{'01':0,'02':0,'03':60,'04':120,'05':200},
  hats:{'01':0,'02':80,'03':100},
  face:{'01':100},back:{'01':100},hand:{'01':80,'02':80},
  frames:{'01':0,'02':80,'03':150,'04':250},
  sparkle:{'01':300,'02':300}
});
// Physical names differ from price tiers. The accepted Bamboo frame is the starter in 4A.
export const classOverrides = Object.freeze({
 '4A':{frames:{'02':0,'04':250}},
});
export function getPrice(cls,slot,id) {
  const map=classOverrides[cls]?.[slot]??avatarPrices[slot];
  if(!map || !Object.hasOwn(map,id))return null;
  return map[id];
}
