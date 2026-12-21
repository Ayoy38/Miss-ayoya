import {ITEMS} from './wonderly-cosmetics-catalog.mjs';
export const cosmeticItems=ITEMS;
export const cosmeticId=(category,code)=>category+'-'+code;
export const permitted4a=(owned,category,code)=>!Object.hasOwn(ITEMS,cosmeticId(category,code))||owned.has(cosmeticId(category,code));
export function watchCosmetics(FS,db,teacher,uid,change,error){
 const ref=FS.collection(db,'wonderly',teacher,'cosmeticOwners',uid,'items');
 return FS.onSnapshot(ref,{includeMetadataChanges:true},snap=>{
  if(!snap.metadata.fromCache)change(new Set(snap.docs.map(d=>d.id).filter(k=>Object.hasOwn(ITEMS,k))));
 },error);
}
export async function buyCosmetic(app,item){
 if(!Object.hasOwn(ITEMS,item))throw new Error('Unknown 4A item');
 const FN=await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js');
 const buy=FN.httpsCallable(FN.getFunctions(app,'us-central1'),'wonderlyBuyCosmetic');
 const {data}=await buy({item});
 if(data?.item!==item||!['purchased','owned'].includes(data.status))throw new Error('Purchase not confirmed');
 return data;
}
