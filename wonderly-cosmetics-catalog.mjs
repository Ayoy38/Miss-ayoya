export const ITEMS=Object.freeze({
 'outfit-03':['Outfit 03',60], 'outfit-04':['Outfit 04',120],
 'outfit-05':['Outfit 05',200], 'head-03':['Hat 03',100],
 'hand-02':['Hand accessory 02',80], 'frame-04':['Frame 04',250],
 'fx-02':['Sparkle 02',300]
});
for(const value of Object.values(ITEMS))Object.freeze(value);
