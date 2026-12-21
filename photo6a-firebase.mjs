const LIMIT=250000;
export const PHOTO_COLLECTIONS={consent:'photoConsent6A',candidate:'photoCandidates6A',board:'photoBoard6A'};

export function createPhotoAdapter({FS,db,auth,teacherUid,boardRest,fetcher=globalThis.fetch?.bind(globalThis)}){
  const C=PHOTO_COLLECTIONS;
  const ref=(collection,id)=>FS.doc(db,'wonderly',teacherUid,collection,id);
  const own=()=>{const m=auth.currentUser;if(!m)throw Error('Sign in required');return m.uid;};
  const teacher=()=>{if(own()!==teacherUid)throw Error('Teacher sign-in required');};
  const online=async r=>{const s=await FS.getDocFromServer(r);return s.exists()?s.data():null;};
  const student=async uid=>{const d=await online(ref('students',uid));if(d?.cls!=='6A'||d?.active!==true||!d.sid)throw Error('6A membership required');return d;};
  const info=(uid,d)=>({audienceClass:'6A',studentId:uid,revision:d.rev,state:d.state,jpeg:new Blob([d.jpeg.toUint8Array()],{type:'image/jpeg'})});
  return {
    async getStatus(){
      const uid=own();await student(uid);
      const consent=await online(ref(C.consent,uid));
      const candidate=consent?.enabled===true?await online(ref(C.candidate,uid)):null;
      return {classCode:'6A',consent:consent?.enabled===true,revision:candidate?.rev,state:candidate?.state,jpeg:candidate?info(uid,candidate).jpeg:null};
    },
    watchOwnPhoto(update){
      const uid=own();let unsub=null;
      const read=(snap)=>snap.metadata.fromCache||snap.metadata.hasPendingWrites?null:snap.data();
      const stop=FS.onSnapshot(ref(C.consent,uid),{includeMetadataChanges:true},snap=>{
        if(read(snap)?.enabled!==true){unsub?.();unsub=null;update(null);return;}
        if(!unsub)unsub=FS.onSnapshot(ref(C.candidate,uid),{includeMetadataChanges:true},s=>{
          const data=read(s);update(data?.state==='approved'?info(uid,data).jpeg:null);
        },()=>{unsub=null;update(null);});
      },()=>{unsub?.();unsub=null;update(null);});
      return ()=>{stop();unsub?.()};
    },
    async submit(blob){
      if(!(blob instanceof Blob)||blob.type!=='image/jpeg'||blob.size<16||blob.size>LIMIT)throw Error('Invalid JPEG');
      const uid=own(),data=await student(uid),rev=crypto.randomUUID();
      const w=FS.writeBatch(db);
      w.set(ref(C.candidate,uid),{sid:data.sid,rev,state:'pending',jpeg:FS.Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer()))});
      w.delete(ref(C.board,data.sid));
      await w.commit();return {state:'pending',revision:rev};
    },
    async remove(revision){
      const uid=own(),data=await student(uid),r=ref(C.candidate,uid);
      await FS.runTransaction(db,async t=>{const d=await t.get(r);if(d.data()?.rev!==revision)throw Error('Photo changed');t.delete(r);t.delete(ref(C.board,data.sid));});
      return {state:'removed'};
    },
    async getConsent(uid){teacher();return (await online(ref(C.consent,uid)))?.enabled===true;},
    async setConsent(uid,enabled){
      teacher();
      await FS.runTransaction(db,async t=>{
        const s=(await t.get(ref('students',uid))).data(),r=ref(C.candidate,uid),d=(await t.get(r)).data();
        if(enabled&&(s?.cls!=='6A'||s?.active!==true||!s.sid))throw Error('6A membership required');
        t.set(ref(C.consent,uid),{enabled:enabled===true});
        if(!enabled){t.delete(r);if(d?.sid)t.delete(ref(C.board,d.sid));}
      });
    },
    async getTeacherStatus(uid){teacher();const d=await online(ref(C.candidate,uid));return d?{revision:d.rev,state:d.state}:null;},
    async readTeacherCandidate({studentId:uid,revision}){
      teacher();const d=await online(ref(C.candidate,uid));if(!d||d.rev!==revision)throw Error('Photo changed');return info(uid,d);
    },
    async approve({studentId:uid,revision}){
      teacher();const r=ref(C.candidate,uid);
      await FS.runTransaction(db,async t=>{
        const d=(await t.get(r)).data(),s=(await t.get(ref('students',uid))).data(),c=(await t.get(ref(C.consent,uid))).data();
        if(!d||d.rev!==revision||d.state!=='pending'||s?.active!==true||s.cls!=='6A'||s.sid!==d.sid||c?.enabled!==true)throw Error('Photo changed');
        t.update(r,{state:'approved'});t.set(ref(C.board,d.sid),{uid,rev:revision,jpeg:d.jpeg});
      });return {state:'approved',revision};
    },
    async revoke({studentId:uid,revision}){
      teacher();const r=ref(C.candidate,uid);
      await FS.runTransaction(db,async t=>{const d=(await t.get(r)).data();if(!d||d.rev!==revision)throw Error('Photo changed');t.delete(r);t.delete(ref(C.board,d.sid));});return {state:'revoked',revision};
    },
    watchBoardApproval(studentId,update,fail){
      let stopped=false,seq=0,timer=null,abort=null,last;
      const drop=()=>{seq++;abort?.abort();clearTimeout(timer);last=null;update(null);};
      const poll=async ()=>{
        dropTimer();
        if(stopped||!boardRest||!auth.currentUser||globalThis.navigator?.onLine===false||document.hidden){drop();return;}
        const mine=++seq,controller=new AbortController();abort=controller;
        const timeout=setTimeout(()=>controller.abort(),4500);
        try{
          const record=await boardRead(studentId,controller.signal,true);
          if(stopped||mine!==seq)return;
          if(record&&last!==record.revision){
            const shown=await update(record);
            if(!stopped&&mine===seq&&shown===true)last=record.revision;
          }
          else if(!record&&last!==null){last=null;update(null);}
        }catch(e){if(!stopped&&mine===seq){last=null;update(null);fail?.(e);}}
        finally{clearTimeout(timeout);if(!stopped&&mine===seq)timer=setTimeout(poll,15000);}
      };
      function dropTimer(){clearTimeout(timer);abort?.abort();}
      function visibility(){if(document.hidden)drop();else poll();}
      globalThis.addEventListener('offline',drop);globalThis.addEventListener('online',poll);document.addEventListener('visibilitychange',visibility);
      poll();
      return ()=>{stopped=true;dropTimer();globalThis.removeEventListener('offline',drop);globalThis.removeEventListener('online',poll);document.removeEventListener('visibilitychange',visibility);};
    },
    async readBoardPhoto({studentId,revision}){const r=await boardRead(studentId,AbortSignal.timeout(4500));return r?.revision===revision?r:null;},
  };
  async function boardRead(studentId,signal,metadataOnly=false){
    if(!boardRest||!fetcher||!auth.currentUser||!studentId)throw Error('Photo disabled');
    const {projectId,databaseId}=boardRest;
    const parts=[teacherUid,studentId].map(encodeURIComponent);
    const token=await auth.currentUser.getIdToken();
    const r=await fetcher(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/wonderly/${parts[0]}/${C.board}/${parts[1]}${metadataOnly?'?mask.fieldPaths=rev':''}`,{cache:'no-store',signal,referrerPolicy:'no-referrer',headers:{Authorization:'Bearer '+token}});
    if(r.status===404||r.status===403)return null;
    if(!r.ok)throw Error('Photo unavailable');
    const {fields:f}=await r.json(),encoded=f?.jpeg?.bytesValue,revision=f?.rev?.stringValue;
    if(metadataOnly)return revision?{audienceClass:'6A',studentId,revision,state:'approved'}:null;
    if(!encoded||!revision||encoded.length>Math.ceil(LIMIT/3)*4)return null;
    const a=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));if(a.length<16||a.length>LIMIT)return null;
    return {audienceClass:'6A',studentId,revision,state:'approved',jpeg:new Blob([a],{type:'image/jpeg'})};
  }
}
