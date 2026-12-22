import {ORIGINAL_BADGE_IDS} from './wonderly-badge-catalog.mjs?v=20261222v2';
export const VOUCHER_ID='collection-complete';
const badgeIds=ORIGINAL_BADGE_IDS;
const clsOK=cls=>['4A','4B','4C','6A'].includes(cls);
const idOK=x=>typeof x==='string'&&x.length>0&&x.length<=160&&!x.includes('/')&&x!=='.'&&x!=='..';
const err=code=>{throw Object.assign(new Error(code),{code})};
const refs=(FS,db,teacher,cls,sid,path,id)=>FS.doc(db,'wonderly',teacher,path,cls,'students',sid,'items',id);
export function voucherStatus(data,cls,sid){
 if(!data)return 'missing';
 if(data.cls!==cls||data.sid!==sid||!idOK(data.issuedToUid)||!data.issuedAt)return 'unavailable';
 if(data.state==='redeemed'&&data.redeemedAt)return 'redeemed';
 return data.state==='issued'&&!data.redeemedAt?'issued':'unavailable';
}
export async function issueCollectionVoucher(FS,db,teacherUid,{cls,sid,uid}){
 if(!idOK(teacherUid)||!clsOK(cls)||!idOK(sid)||!idOK(uid))err('invalid-voucher-target');
 if(badgeIds.length!==10)err('badge-catalog-incomplete');
 const v=refs(FS,db,teacherUid,cls,sid,'badgeVouchers',VOUCHER_ID);
 const student=FS.doc(db,'wonderly',teacherUid,'students',uid);
 return FS.runTransaction(db,async tx=>{
  const snapshot=await tx.get(v);
  if(snapshot.exists()){
   const state=voucherStatus(snapshot.data(),cls,sid);
   if(state==='unavailable')err('voucher-invalid');
   return {state,changed:false};
  }
  const [profile,...badges]=await Promise.all([tx.get(student),...badgeIds.map(id=>tx.get(refs(FS,db,teacherUid,cls,sid,'badgeAwards',id)))]);
  const p=profile.data();
  if(p?.active!==true||p.cls!==cls||p.sid!==sid)err('student-not-active');
  if(!badges.every((x,i)=>{const a=x.data();return x.id===badgeIds[i]&&a?.badgeId===badgeIds[i]&&a.cls===cls&&a.sid===sid&&!!a.at}))err('collection-incomplete');
  tx.set(v,{cls,sid,issuedToUid:uid,state:'issued',issuedAt:FS.serverTimestamp()});
  return {state:'issued',changed:true};
 });
}
export async function redeemCollectionVoucher(FS,db,teacherUid,{cls,sid}){
 if(!idOK(teacherUid)||!clsOK(cls)||!idOK(sid))err('invalid-voucher-target');
 const v=refs(FS,db,teacherUid,cls,sid,'badgeVouchers',VOUCHER_ID);
 return FS.runTransaction(db,async tx=>{
  const snapshot=await tx.get(v);
  const state=voucherStatus(snapshot.data(),cls,sid);
  if(state==='redeemed')return {state,changed:false};
  if(state!=='issued')err('voucher-not-issued');
  tx.update(v,{state:'redeemed',redeemedAt:FS.serverTimestamp()});
  return {state:'redeemed',changed:true};
 });
}
