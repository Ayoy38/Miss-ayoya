const homeworkBase={complete:3,late:1,incomplete:1,nohw:0};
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
export async function publishAcademicRecords(FS,db,teacher,cls,records){
  if(!validID(teacher)||!validID(cls)||records.length<1||records.length>160)throw Error('invalid-publish-size');
  const doc=(...p)=>FS.doc(db,'wonderly',teacher,...p);
  const prepared=new Map(), at=records[0]?.data?.at, uniq=new Set();
  if(!Number.isSafeInteger(at)||at<1)throw Error('invalid-publish-time');
  for(const row of records){
    const {uid,data,candidates}=row,sid=data?.sid;
    if(!validID(uid)||!validID(sid)||data.cls!==cls||data.at!==at||uniq.has(uid))throw Error('invalid-student-record');
    uniq.add(uid);
    // Multiple active account versions may receive the same records, never multiple awards.
    if(prepared.has(sid))continue;
    const entries=Object.entries(candidates);
    if(entries.length>60||entries.some(([id,v])=>!validID(id)||!Number.isFinite(v)||v<0||v>10))throw Error('invalid-academic-award');
    if(entries.length)prepared.set(sid,{entries,ref:doc('academicPointAwards',cls,'students',sid)});
  }
  return FS.runTransaction(db,async tx=>{
    const readings=await Promise.all([...prepared.values()].map(x=>tx.get(x.ref)));
    const pts={}, changes=[];
    let i=0,count=0;
    for(const [sid,{ref,entries}] of prepared){
      const prior=readings[i++].data()?.seen||{};
      const newEntries=entries.filter(([id])=>!Object.hasOwn(prior,id));
      if(!newEntries.length)continue;
      const seen={...prior,...Object.fromEntries(newEntries)};
      if(Object.keys(seen).length>3000)throw Error('academic-ledger-limit');
      const total=round(newEntries.reduce((sum,[,v])=>sum+v,0));
      if(total>0){pts[sid]=FS.increment(total);count+=newEntries.filter(([,v])=>v>0).length;}
      changes.push({ref,sid,seen,total});
    }
    for(const {uid,data} of records)tx.set(doc('records',uid),data);
    for(const {ref,sid,seen,total} of changes){
      tx.set(ref,{cls,sid,seen,updatedAt:at});
      if(total>0){
        // Class-scoped and unique per committed publication, even across teachers/devices.
        const anchor=Object.keys(seen).length;
        tx.set(doc('events',`academic_${cls}_${sid}_${anchor}`),{cls,sid,kind:'academic',v:total,why:'Published homework and assessments',by:teacher,at});
      }
    }
    if(count)tx.set(doc('classes',cls),{cls,pts,updatedAt:at}, {merge:true});
    return count;
  });
}
