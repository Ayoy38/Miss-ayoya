const worlds={
 '4A':['jungle',['Canopy Scout','Gilded Pathfinder','Temple Guardian','Bloom Explorer']],
 '4B':['ninja',['Shadow Gold','Moon Blossom','Sapphire Sentinel','Crimson Dragon']],
 '4C':['cloud',['Rainbow Pilot','Moonkeeper','Pastel Royalty','Celestial Voyager']],
 '6A':['wonder',['Keykeeper','Timekeeper','Queen of Hearts','Midnight Hatter']]
};
export const PREMIUM=Object.freeze(Object.fromEntries(Object.entries(worlds).map(([cls,[theme,labels]])=>[
 cls,Object.freeze(labels.map((label,i)=>{
  const id='0'+(i+1),prefix='./wb-'+theme+'-premium-';
  return Object.freeze({id,label,art:prefix+'char_'+id+'.png',frame:prefix+'frame_'+id+'.png',crown:prefix+'crown_'+id+'.png'});
 }))
])));
