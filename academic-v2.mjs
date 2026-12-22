const homeworkBase={complete:3,late:1,incomplete:1,nohw:0,missing:0,nobook:0};
const validID=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,180}$/.test(v);
const round=v=>Math.round((v+Number.EPSILON)*100)/100;
const numeric=value=>typeof value==='number'?value:typeof value==='string'&&value.trim()!==''?Number(value):NaN;
const scoreRatio=(score,total)=>{
  const s=numeric(score),m=numeric(total);
  return Number.isFinite(s)&&Number.isFinite(m)&&m>0&&s>=0&&s<=m?s/m:null;
};
export function pointsFor(key,row){
  if(!validID(key))return null;
  if(key.startsWith('hw_')){
    if(!Object.hasOwn(homeworkBase,row.s))return null;
    const base=homeworkBase[row.s];
    if(!base)return 0;
    const ratio=scoreRatio(row.m,row.mx);
    return base+(ratio!==null&&ratio>=0.9?2:0);
  }
  if(key.startsWith('as_')){
    const ratio=scoreRatio(row.s,row.m);
    return ratio===null?null:round(ratio*10);
  }
  return null;
}
const stableJson=a=>JSON.stringify(a,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const same=(a,b)=>stableJson(a)===stableJson(b);
const snap=s=>s.exists()?s.data():null;
const root=(FS,db,t)=> (...p)=>FS.doc(db,'wonderly',t,...p);
const keyMatch=(a,b,k)=>a.key===b.key||(!a.key&&a.t===b.t&&a[k==='as'?'d':'g']===b[k==='as'?'d':'g']&&Number(a[k==='as'?'m':'mx'])===Number(b[k==='as'?'m':'mx']));
export function mergeRecords(prior,proposal,at){
 const out=prior?structuredClone(prior):{cls:proposal.cls,sid:proposal.sid,as:[],hw:[],att:{p:0,l:0,a:0},sup:{ok:0,miss:0}};
 if(out.cls!==proposal.cls||out.sid!==proposal.sid)throw Error('published record belongs to another student');
 for(const k of ['as','hw']){
  out[k]=Array.isArray(out[k])?out[k]:[];
  for(const row of proposal[k]||[]){
   const indices=out[k].map((a,i)=>keyMatch(a,row,k)?i:-1).filter(i=>i>=0);
   if(indices.length>1)throw Error('ambiguous legacy record; identify titles and dates before republishing');
   const idx=indices[0],old=idx==null?null:out[k][idx];
   const n={...row,announcedAt:old?.announcedAt??(old?prior.at:at)};
   if(row.published===false&&old&&old.published!==false){n.published=true;n.s=old.s;if(k==='hw')n.m=old.m;n.gradedAt=old.gradedAt??prior.at;}
   else if(row.published)n.gradedAt=old?.published!==false&&old&&same([old.s,old.m],[n.s,n.m])?(old.gradedAt??prior.at):at;
   if(idx==null)out[k].push(n);else out[k][idx]=n;
  }
  out[k].sort((a,b)=>String(b[k==='as'?'d':'g']).localeCompare(String(a[k==='as'?'d':'g'])));
 }
 if(proposal.att)out.att=proposal.att;
 if(proposal.sup)out.sup=proposal.sup;
 out.at=at;
 return out;
}
function prepare(FS,db,t,cls,rows){
 if(!validID(t)||!['4A','4B','4C','6A'].includes(cls)||!rows.length||rows.length>80)throw Error('invalid-class-or-size');
 const r=root(FS,db,t), seen=new Set(), groups=new Map();
 for(const x of rows){
  if(!validID(x.uid)||!validID(x.data.sid)||x.data.cls!==cls||seen.has(x.uid))throw Error('invalid account');
  seen.add(x.uid);if(!groups.has(x.data.sid))groups.set(x.data.sid,x);
 }
 return {r,groups,rows};
}
async function readPlan(FS,db,t,cls,rows,read,at){
 const {r,groups}=prepare(FS,db,t,cls,rows);
 const headRef=r('academicPublish',cls),classRef=r('classes',cls);
 const head=await read(headRef);
 const ledger=new Map(await Promise.all([...groups.keys()].map(async sid=>{
  const legacyRef=r('academicPointAwards',cls,'students',sid),v2Ref=r('academicV2Awards',cls,'students',sid);
  const [legacy,v2]=await Promise.all([read(legacyRef),read(v2Ref)]);
  return [sid,{legacy:snap(legacy),before:snap(v2),ref:v2Ref}];
 })));
 const recs=await Promise.all(rows.map(async x=>{
  const ref=r('records',x.uid),before=snap(await read(ref));
  const data=mergeRecords(before,x.data,at);
  return {uid:x.uid,sid:x.data.sid,ref,before,after:data};
 }));
 for(const [sid,x] of groups.entries()){
  const l=ledger.get(sid),seen={...(l.before?.seen||{})},newAwards={};
  for(const [key,val] of Object.entries(x.candidates||{})){
   if(!validID(key)||!Number.isFinite(val)||val<0||val>10)throw Error('invalid candidate');
   if(!Object.hasOwn(l.legacy?.seen||{},key)&&!Object.hasOwn(seen,key)){seen[key]=val;newAwards[key]=val;}
  }
  l.after=Object.keys(newAwards).length?{cls,sid,seen,at}:l.before;
  l.delta=round(Object.values(newAwards).reduce((s,v)=>s+v,0));
 }
 const enc=new TextEncoder(), bytes=v=>enc.encode(JSON.stringify(v)).length;
 const size=recs.reduce((n,x)=>n+bytes(x.before)+2*bytes(x.after),0)+[...ledger.values()].reduce((n,x)=>n+bytes(x.before)+2*bytes(x.after),0);
 if(size>7_000_000||recs.some(x=>bytes(x.before)+bytes(x.after)>750_000)||[...ledger.values()].some(x=>bytes(x.before)+bytes(x.after)>150_000))throw Error('publication exceeds safe batch size; select fewer items');
 const total=round([...ledger.values()].reduce((s,v)=>s+v.delta,0));
 return {r,ledger,recs,head:snap(head),headRef,classRef,total,signature:stableJson([...ledger.entries()].map(([sid,l])=>[sid,l.legacy,l.before,l.delta]))+'|'+stableJson(recs.map(x=>x.before))+'|'+stableJson(snap(head))};
}
export async function previewAcademicV2(FS,db,t,cls,rows,at){return readPlan(FS,db,t,cls,rows,FS.getDocFromServer,at).then(p=>({total:p.total,signature:p.signature,students:p.recs.length,byStudent:Object.fromEntries([...p.ledger].map(([sid,l])=>[sid,l.delta]))}));}
export async function publishAcademicV2(FS,db,t,cls,rows,at,bid,signature){
 if(!validID(bid)||!Number.isSafeInteger(at))throw Error('invalid-batch');
 return FS.runTransaction(db,async tx=>{
  const p=await readPlan(FS,db,t,cls,rows,r=>tx.get(r),at);
  if(p.signature!==signature)throw Error('data changed; reopen preview');
  const batchRef=p.r('academicPublish',cls,'batches',bid);
  if(snap(await tx.get(batchRef)))throw Error('publication already exists');
  const entries=[],firstBySid=new Set(),pts={};
  for(const rec of p.recs){
   const l=p.ledger.get(rec.sid),first=!firstBySid.has(rec.sid);firstBySid.add(rec.sid);
   const evId=first&&l.delta>0?'acad2_'+bid+'_'+rec.sid:null;
   const ref=p.r('academicPublish',cls,'batches',bid,'items',rec.uid);
   const log={uid:rec.uid,sid:rec.sid,before:rec.before,after:rec.after,ledgerBefore:first?l.before:null,ledgerAfter:first?l.after:null,ledgerTouched:first&&!same(l.before,l.after),delta:first?l.delta:0,eventId:evId};
   tx.set(ref,log);tx.set(rec.ref,rec.after);
   if(log.ledgerTouched)tx.set(l.ref,l.after);
   if(evId){pts[rec.sid]=FS.increment(l.delta);tx.set(p.r('events',evId),{cls,sid:rec.sid,kind:'academic',v:l.delta,why:'Selected academic publication',by:t,at});}
   entries.push(rec.uid);
  }
  tx.set(batchRef,{cls,bid,at,total:p.total,entries,state:'published'});
  tx.set(p.headRef,{cls,bid,at,state:'published'});
  if(Object.keys(pts).length)tx.set(p.classRef,{pts,updatedAt:Date.now()},{merge:true});
  return p.total;
 });
}
export async function lastAcademicV2(FS,db,t,cls){
 const r=root(FS,db,t),h=snap(await FS.getDocFromServer(r('academicPublish',cls)));
 if(!h||h.state!=='published')return null;
 const b=snap(await FS.getDocFromServer(r('academicPublish',cls,'batches',h.bid)));
 return b?.state==='published'?{bid:b.bid,at:b.at,total:b.total,count:b.entries.length}:null;
}
export function undoRecord(current,log){
 if(same(current,log.after))return log.before;
 if(!current||current.cls!==log.after.cls||current.sid!==log.after.sid||!same(current.att,log.after.att)||!same(current.sup,log.after.sup))throw Error('student record changed since publication');
 const extra={hw:[],as:[]};
 for(const k of ['hw','as']){
  const expected=log.after[k]||[],actual=current[k]||[];
  const matched=new Set();
  for(const row of expected){
   const j=actual.findIndex((r,i)=>!matched.has(i)&&same(r,row));if(j<0)throw Error('student record changed since publication');matched.add(j);
  }
  extra[k]=actual.filter((_,i)=>!matched.has(i));
  if(extra[k].some(r=>r.published!==false||!r.key))throw Error('new graded records since publication');
 }
 if(!extra.hw.length&&!extra.as.length)throw Error('student record changed since publication');
 const prior=log.before?structuredClone(log.before):{cls:current.cls,sid:current.sid,hw:[],as:[],att:{p:0,l:0,a:0},sup:{ok:0,miss:0}};
 for(const k of ['hw','as'])prior[k]=[...(prior[k]||[]),...extra[k]].sort((a,b)=>String(b[k==='as'?'d':'g']).localeCompare(String(a[k==='as'?'d':'g'])));
 prior.at=current.at;return prior;
}
export async function undoAcademicV2(FS,db,t,cls,bid){
 if(!validID(bid)||!['4A','4B','4C','6A'].includes(cls))throw Error('invalid-undo');
 const r=root(FS,db,t),headRef=r('academicPublish',cls),batchRef=r('academicPublish',cls,'batches',bid);
 return FS.runTransaction(db,async tx=>{
  const [head,batch,cd]=await Promise.all([tx.get(headRef),tx.get(batchRef),tx.get(r('classes',cls))]).then(a=>a.map(snap));
  if(head?.bid!==bid||head.state!=='published'||batch?.state!=='published'||batch.entries.length>80)throw Error('not latest publication');
  const logs=await Promise.all(batch.entries.map(async uid=>snap(await tx.get(r('academicPublish',cls,'batches',bid,'items',uid)))));
  if(logs.some(l=>!l))throw Error('missing undo snapshot');
  const checked=await Promise.all(logs.map(async l=>{
   const ref=r('records',l.uid),award=r('academicV2Awards',cls,'students',l.sid),wallet=r('shopWallets',l.uid);
   const [cur,ledger,w]=await Promise.all([tx.get(ref),l.ledgerTouched?tx.get(award):null,tx.get(wallet)]);
   const restored=undoRecord(snap(cur),l);if(l.ledgerTouched&&!same(snap(ledger),l.ledgerAfter))throw Error('academic ledger changed since publication');
   const ev=l.eventId?snap(await tx.get(r('events',l.eventId))):null;
   if(l.eventId&&(!ev||ev.v!==l.delta||ev.sid!==l.sid||ev.cls!==cls||ev.kind!=='academic'))throw Error('academic points event changed');
   return {l,ref,award,w:snap(w),restored};
  }));
  const totals=Object.fromEntries(logs.filter(l=>l.delta).map(l=>[l.sid,l.delta]));
  for(const {l,w} of checked){
   if((Number(w?.spent)||0)>Math.max(0,(Number(cd?.pts?.[l.sid])||0)-(totals[l.sid]||0)))throw Error('reward already spent; cannot safely undo this batch');
  }
  const at=Date.now();
  for(const {l,ref,award,restored} of checked){
   if(restored)tx.set(ref,restored);else tx.delete(ref);
   if(l.ledgerTouched){if(l.ledgerBefore)tx.set(award,l.ledgerBefore);else tx.delete(award);}
   if(l.eventId)tx.set(r('events','undo_'+l.eventId),{cls,sid:l.sid,kind:'academic-undo',v:-l.delta,why:'Undo selected academic publication',by:t,at,undoOf:l.eventId});
  }
  const pts=Object.fromEntries(Object.entries(totals).map(([sid,v])=>[sid,FS.increment(-v)]));
  if(Object.keys(pts).length)tx.set(r('classes',cls),{pts,updatedAt:at},{merge:true});
  tx.set(batchRef,{...batch,state:'undone',undoneAt:at});tx.set(headRef,{...head,state:'undone'});
  return batch.total;
 });
}
export async function announceAcademicV2(FS,db,t,cls,rows,at){
 const {r}=prepare(FS,db,t,cls,rows);
 if(rows.some(x=>[...x.data.hw,...x.data.as].some(y=>y.published!==false)))throw Error('announcement cannot contain marks');
 return FS.runTransaction(db,async tx=>{
  const recs=await Promise.all(rows.map(async x=>{
   const ref=r('records',x.uid);
   return {ref,after:mergeRecords(snap(await tx.get(ref)),x.data,at)};
  }));
  for(const rec of recs)tx.set(rec.ref,rec.after);
 });
}
