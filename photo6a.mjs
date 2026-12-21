const MAX_FILE=8*1024*1024, MAX_PIXELS=25_000_000, OUTPUT_SIZE=512, MAX_OUTPUT=250*1024;
export const photo6A=cls=>cls==='6A';
const jpg=b=>b[0]===0xff&&b[1]===0xd8&&b[2]===0xff;
const png=b=>[137,80,78,71,13,10,26,10].every((n,i)=>b[i]===n);
const safeDimensions=(w,h)=>Number.isInteger(w)&&Number.isInteger(h)&&w>=1&&h>=1&&w<=9000&&h<=9000&&w*h<=MAX_PIXELS;
export function readPhotoSize(buffer){
  const b=new Uint8Array(buffer),d=new DataView(buffer);
  let w,h;
  if(png(b)&&b.length>=24&&b[12]===73&&b[13]===72&&b[14]===68&&b[15]===82){
    w=d.getUint32(16);h=d.getUint32(20);
  } else if(jpg(b)){
    const sof=new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
    let p=2;
    while(p<b.length-4){
      if(b[p++]!==0xff)break;
      while(b[p]===0xff)p++;
      if(p>=b.length)break;
      const marker=b[p++];
      if(marker===0xda||marker===0xd9)break;
      if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
      if(p+2>b.length)break;
      const len=d.getUint16(p);if(len<2||p+len>b.length)break;
      if(sof.has(marker)&&len>=7){h=d.getUint16(p+3);w=d.getUint16(p+5);break}
      p+=len;
    }
  }
  if(!safeDimensions(w,h))throw new Error('Use a valid JPG or PNG that is smaller than 25 megapixels.');
  return {w,h};
}
export function squareCrop(w,h){if(!safeDimensions(w,h))throw new Error('Photo dimensions are unsupported.');const size=Math.min(w,h);return {x:(w-size)/2,y:(h-size)/2,size}}
function canvasBlob(canvas,quality){
  return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Could not prepare that photo.')),'image/jpeg',quality));
}
export async function preparePhoto(file){
  if(!(file instanceof Blob)||file.size>MAX_FILE||file.size<24)throw new Error('Choose a JPG or PNG up to 8 MB.');
  readPhotoSize(await file.arrayBuffer());
  const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
  try{
    const {x,y,size}=squareCrop(bitmap.width,bitmap.height);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=OUTPUT_SIZE;
    const c=canvas.getContext('2d',{alpha:false});if(!c)throw new Error('This browser could not prepare the photo.');
    c.fillStyle='#ffffff';c.fillRect(0,0,OUTPUT_SIZE,OUTPUT_SIZE);
    c.drawImage(bitmap,x,y,size,size,0,0,OUTPUT_SIZE,OUTPUT_SIZE);
    const first=await canvasBlob(canvas,.84),out=first.size<=MAX_OUTPUT?first:await canvasBlob(canvas,.65);
    if(out.type!=='image/jpeg'||out.size>MAX_OUTPUT)throw new Error('This photo is too detailed. Choose a smaller one.');
    return out; // Canvas encoding drops original file metadata and never retains the original filename.
  }finally{bitmap.close()}
}
const h=(name,attrs={},text='')=>{
  const e=document.createElement(name);
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
  if(text)e.textContent=text;
  return e;
};
const btn=text=>h('button',{type:'button'},text);
function toImage(img,blob,previous){
  if(previous)URL.revokeObjectURL(previous);
  img.removeAttribute('src');
  if(!blob||!validBlob(blob))return '';
  const next=URL.createObjectURL(blob);img.src=next;return next;
}
const validBlob=blob=>blob instanceof Blob&&blob.type==='image/jpeg'&&blob.size>0&&blob.size<=MAX_OUTPUT;
const verified=(x,cls,uid)=>x?.audienceClass===cls&&x?.studentId===uid&&typeof x.revision==='string'&&x.revision.length>0&&validBlob(x.jpeg);
export function mountStudentPhoto(container,{classCode,api,onAvatar=()=>{},onPhoto=()=>{}}={}){
  if(!photo6A(classCode))return {dispose(){}};
  let disposed=false, seq=0, objectURL='', local=null, ready=false, revision='';
  const shell=h('section',{class:'wb-photo6a','aria-label':'6A profile photo'});
  const mode=h('div',{class:'wb-photo6a-modes'}),avatar=btn('Avatar'),photo=btn('My Photo');
  avatar.setAttribute('aria-pressed','true');photo.setAttribute('aria-pressed','false');mode.append(avatar,photo);
  const body=h('div');body.hidden=true;
  const status=h('p',{role:'status','aria-live':'polite'}), label=h('label',{},'Choose a JPG or PNG');
  const picker=h('input',{type:'file',accept:'image/jpeg,image/png'});picker.disabled=true;label.append(picker);
  const frame=h('div',{class:'wb-photo6a-frame'}),img=h('img',{alt:'Private square profile photo preview'});frame.append(img);frame.hidden=true;
  const request=btn('Send photo for review'), remove=btn('Remove photo and use avatar');request.disabled=true;remove.hidden=true;
  body.append(status,label,frame,request,remove);shell.append(mode,body);container.append(shell);
  function message(text){if(!disposed)status.textContent=text}
  function clear(){local=null;picker.value='';objectURL=toImage(img,null,objectURL);frame.hidden=true;request.disabled=true}
  avatar.onclick=()=>{seq++;clear();body.hidden=true;photo.setAttribute('aria-pressed','false');avatar.setAttribute('aria-pressed','true');onAvatar()};
  photo.onclick=async()=>{
    onPhoto();body.hidden=false;photo.setAttribute('aria-pressed','true');avatar.setAttribute('aria-pressed','false');
    const token=++seq;ready=false;picker.disabled=true;
    if(!api||!['getStatus','submit','remove'].every(k=>typeof api[k]==='function')){
      message('Photo mode is not enabled. You can keep using your avatar.');return;
    }
    message('Checking photo permission…');
    try{
      const result=await api.getStatus();
      if(disposed||token!==seq)return;
      ready=result?.classCode==='6A'&&result?.consent===true;
      revision=typeof result?.revision==='string'?result.revision:'';
      picker.disabled=!ready;remove.hidden=!revision;
      if(ready&&validBlob(result.jpeg)){objectURL=toImage(img,result.jpeg,objectURL);frame.hidden=false;}
      message(!ready?'Photo uploads need school and parent permission.':result?.state==='approved'?'Your approved photo can be shown on the board.':revision?'A photo is waiting for teacher review.':'Your photo stays private until your teacher approves it.');
    }catch{if(token===seq)message('Could not check permission. Photos are still disabled.')}
  };
  picker.onchange=async()=>{
    const selected=picker.files?.[0];if(!selected||!ready)return;
    clear();const token=++seq;
    try{
      const jpeg=await preparePhoto(selected);
      if(disposed||seq!==token)return;
      local=jpeg;objectURL=toImage(img,jpeg,objectURL);frame.hidden=false;request.disabled=false;
      message('Preview only. It will not be sent unless you select Send photo for review.');
    }catch(e){if(seq===token)message(e.message||'That photo could not be opened.')}
  };
  request.onclick=async()=>{
    if(!local||!ready)return;
    const token=++seq;request.disabled=true;picker.disabled=true;remove.disabled=true;
    try{
      const response=await api.submit(local);
      if(disposed||seq!==token)return;
      if(response?.state!=='pending'||typeof response.revision!=='string'){throw new Error('Unconfirmed')}
      revision=response.revision;remove.hidden=false;clear();message('Sent privately for teacher review. The board still shows your avatar.');
    }catch{if(seq===token){request.disabled=!local;message('Could not confirm the upload. Your preview is still here.');}}
    finally{if(!disposed&&seq===token){picker.disabled=!ready;remove.disabled=false}}
  };
  remove.onclick=async()=>{
    if(!revision)return;
    const token=++seq;remove.disabled=true;
    try{
      const response=await api.remove(revision);
      if(disposed||seq!==token)return;
      if(response?.state!=='removed')throw new Error('Unconfirmed');
      revision='';remove.hidden=true;clear();message('Photo removed. Your avatar remains available.');
    }catch{if(seq===token)message('Could not confirm removal. Try again.')}
    finally{if(!disposed&&seq===token)remove.disabled=false}
  };
  return {dispose(){disposed=true;seq++;clear();shell.remove()}};
}
export async function mountTeacherPhotoReview(container,{api,studentId,revision}={}){
  const shell=h('section',{class:'wb-photo6a','aria-label':'Review this photo'}),status=h('p',{role:'status','aria-live':'polite'}),img=h('img',{alt:'Private student photo pending review',class:'wb-photo6a-review'}),approve=btn('Approve on 6A board'),revoke=btn('Revoke from board');
  approve.disabled=revoke.disabled=true;shell.append(status,img,approve,revoke);container.append(shell);
  let disposed=false,objectURL='';
  const dispose=()=>{disposed=true;objectURL=toImage(img,null,objectURL);shell.remove()};
  try{
    const c=await api?.readTeacherCandidate?.({studentId,revision});
    if(disposed)return {dispose};
    if(!verified(c,'6A',studentId)||c.revision!==revision||!['pending','approved'].includes(c.state))throw new Error('Unavailable');
    objectURL=toImage(img,c.jpeg,objectURL);
    status.textContent=c.state==='approved'?'Approved to appear on the 6A board.':'Pending approval. Only approve after checking consent.';
    approve.disabled=c.state!=='pending';revoke.disabled=false;revoke.textContent=c.state==='pending'?'Reject photo':'Revoke from board';
    for (const [action,control] of [['approve',approve],['revoke',revoke]])control.onclick=async()=>{
      approve.disabled=revoke.disabled=true;
      try{
        const expected=action==='approve'?'approved':'revoked';
        const r=await api[action]({studentId,revision});
        if(disposed)return;
        if(r?.state!==expected||r.revision!==revision)throw new Error('Unconfirmed');
        status.textContent=expected==='approved'?'Approved to appear on the 6A board.':'Photo no longer approved for the board.';
        revoke.disabled=expected!=='approved';
        if(expected==='revoked')objectURL=toImage(img,null,objectURL);
      }catch{if(!disposed){status.textContent='Action not confirmed. Reopen the review to check the current status.'}}
    };
  }catch{if(!disposed)status.textContent='No authorized photo preview is available.'}
  return {dispose};
}
export function attachBoardPhoto(img,{api,classCode,studentId,onFallback=()=>{}}={}){
  let seq=0,disposed=false,objectURL='';
  const hide=()=>{objectURL=toImage(img,null,objectURL);img.hidden=true;onFallback()};
  hide();
  if(!photo6A(classCode)||typeof api?.watchBoardApproval!=='function'||typeof api?.readBoardPhoto!=='function')return {dispose(){disposed=true}};
  const stop=api.watchBoardApproval(studentId,async approval=>{
    const token=++seq;
    hide();if(!approval||approval.state!=='approved'||approval.audienceClass!=='6A'||approval.studentId!==studentId)return;
    try{
      const b=await api.readBoardPhoto({studentId,revision:approval.revision});
      if(disposed||seq!==token)return;
      if(!verified(b,'6A',studentId)||b.revision!==approval.revision||b.state!=='approved')return;
      objectURL=toImage(img,b.jpeg,objectURL);img.hidden=!objectURL;return !!objectURL;
    }catch{if(!disposed&&seq===token)hide()}
  },()=>{seq++;hide()});
  return {dispose(){disposed=true;seq++;if(typeof stop==='function')stop();hide()}};
}

export function attachOwnPhoto(img,{api,classCode}={}){
  let objectURL='',active=true;
  const fallback=()=>{objectURL=toImage(img,null,objectURL);img.hidden=true;};
  fallback();if(!photo6A(classCode)||typeof api?.watchOwnPhoto!=='function')return {dispose(){}};
  const unsub=api.watchOwnPhoto(blob=>{if(active&&!document.hidden&&navigator.onLine){objectURL=toImage(img,blob,objectURL);img.hidden=!objectURL;}else fallback();});
  addEventListener('offline',fallback);
  return {dispose(){active=false;unsub?.();removeEventListener('offline',fallback);fallback()}};
}
