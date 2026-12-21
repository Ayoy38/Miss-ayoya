const validReward=new Set(['vip-seat','choose-game','mini-teacher','bonus-hint','mystery-gift']);
const validClass=new Set(['4A','4B','4C','6A']);
const prefix='https://www.gstatic.com/firebasejs/10.14.1/';
const bounds=n=>typeof n==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(n);
const validPrice=n=>Number.isSafeInteger(n)&&n>=1&&n<=10000;
const fail=code=>{throw Object.assign(new Error(code),{code})};
const pointValue=n=>Number.isFinite(n)?Math.max(0,n):0;
const spentValue=n=>Number.isSafeInteger(n)&&n>=0?n:0;
const steam=(FS,db,teacherUid,...p)=>FS.doc(db,'wonderly',teacherUid,...p);
export async function requestReward(FS,db,teacherUid,uid,rewardId,nonce){
 if(!bounds(teacherUid)||!bounds(uid)||!validReward.has(rewardId)||!bounds(nonce))fail('invalid-reward-request');
 FS ||= await import(prefix+'firebase-firestore.js');
 const ref=(...p)=>steam(FS,db,teacherUid,...p);
 return FS.runTransaction(db,async tx=>{
  const me=(await tx.get(ref('students',uid))).data();
  if(!me?.active||!validClass.has(me.cls)||!bounds(me.sid))fail('student-unavailable');
  if(me.cls==='6A'&&rewardId==='bonus-hint')fail('reward-not-offered');
  const target=ref('rewardRequests',uid+'_'+rewardId);
  const catalogRef=ref('rewardCatalog',me.cls);
  const [catalog,old,klass,wallet]=await Promise.all([
   tx.get(catalogRef),tx.get(target),tx.get(ref('classes',me.cls)),tx.get(ref('shopWallets',uid))
  ]);
  const setup=catalog.data(),price=setup?.prices?.[rewardId];
  if(!setup?.enabled||!validPrice(price))fail('reward-not-enabled');
  if(old.data()?.status==='pending')return 'already-pending';
  if(!klass.exists()||pointValue(klass.data()?.pts?.[me.sid])-spentValue(wallet.data()?.spent)<price)fail('insufficient-balance');
  tx.set(target,{uid,sid:me.sid,cls:me.cls,rewardId,price,nonce,status:'pending',at:FS.serverTimestamp()});
  return 'pending';
 });
}
export async function decideReward(FS,db,teacherUid,requestId,action,expectedNonce){
 if(!bounds(teacherUid)||!bounds(requestId)||!bounds(expectedNonce)||!['approved','declined'].includes(action))fail('invalid-reward-decision');
 FS ||= await import(prefix+'firebase-firestore.js');
 const ref=(...p)=>steam(FS,db,teacherUid,...p);
 return FS.runTransaction(db,async tx=>{
  const target=ref('rewardRequests',requestId), snap=await tx.get(target), r=snap.data();
  if(!r||r.nonce!==expectedNonce)fail('reward-request-changed');
  if(r.status!=='pending')return 'already-decided';
  if(!bounds(r.uid)||!bounds(r.sid)||!validClass.has(r.cls)||!validReward.has(r.rewardId)||!validPrice(r.price))fail('invalid-reward-request');
  if(r.cls==='6A'&&r.rewardId==='bonus-hint')fail('reward-not-offered');
  const ledger=ref('rewardLedger',r.nonce), old=await tx.get(ledger);
  if(old.exists())fail('duplicate-reward-operation');
  if(action==='approved'){
   const wallet=ref('shopWallets',r.uid);
   const [me,klass,spend]=await Promise.all([tx.get(ref('students',r.uid)),tx.get(ref('classes',r.cls)),tx.get(wallet)]);
   if(!me.data()?.active||me.data().cls!==r.cls||me.data().sid!==r.sid||!klass.exists())fail('student-unavailable');
   const used=spentValue(spend.data()?.spent);
   if(pointValue(klass.data()?.pts?.[r.sid])-used<r.price)fail('insufficient-balance');
   tx.set(wallet,{uid:r.uid,cls:r.cls,sid:r.sid,spent:used+r.price,updatedAt:FS.serverTimestamp()});
  }
  tx.update(target,{status:action,decidedAt:FS.serverTimestamp()});
  tx.set(ledger,{uid:r.uid,cls:r.cls,sid:r.sid,rewardId:r.rewardId,price:r.price,status:action,requestId,at:FS.serverTimestamp()});
  return action;
 });
}
