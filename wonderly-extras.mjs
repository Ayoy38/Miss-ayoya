import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import * as FS from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {classes,categories,MAX_FILE,CHUNK_SIZE,fileMime,safeLink,splitBytes,chunkID,pdfFromJpeg} from './wonderly-extras-core.mjs?v=20261222v2';
import {templates} from './wonderly-certificate-layouts.mjs?v=20261222cert3';
const cfg={"apiKey":"AIzaSyDRrJAOQIo-JxPpkjAa9K9rQNJpXYeSDOg","authDomain":"gen-lang-client-0244358424.firebaseapp.com","projectId":"gen-lang-client-0244358424","storageBucket":"gen-lang-client-0244358424.firebasestorage.app","messagingSenderId":"1092035885523","appId":"1:1092035885523:web:a508545f427ebf84491726"};
const TUID='mzQhhrFvayMYMUOFPcsd851HcUh2', DBID='ai-studio-missayoya-a965264c-05aa-42db-8bc3-acf9ab540f4e';
const q=new URLSearchParams(location.search), teacher=q.get('role')==='teacher',view=q.get('view')==='certificates'?'certificates':'library';
const app=teacher?initializeApp(cfg):initializeApp(cfg,'portal'),auth=getAuth(app),db=FS.getFirestore(app,DBID);
const $=id=>document.getElementById(id), E=(t,v='',cls='')=>{const e=document.createElement(t);if(v)e.textContent=v;if(cls)e.className=cls;return e}, root=(...p)=>FS.doc(db,'wonderly',TUID,...p), col=(...p)=>FS.collection(db,'wonderly',TUID,...p);
const fail=e=>{$('error').textContent=e?.message||String(e);$('status').textContent=''}, status=t=>{$('error').textContent='';$('status').textContent=t};
const worlds={'4A':['Jungle Adventure','#30734b','wb-jungle-bg-portal.webp'],'4B':['My Ninjas','#a43545','wb-ninja-bg-portal.webp'],'4C':['Cloud Kingdom','#6744a9','wb-cloud-bg-portal.webp'],'6A':['Wonderland','#7b417e','wb-wonder-bg-portal.webp']};
let me=null, cls=classes.includes(q.get('class'))?q.get('class'):'4A',epoch=0, busy=false;
const go=(v,c=cls)=>'wonderly-extras.html?role='+ (teacher?'teacher':'student')+'&view='+v+(teacher?'&class='+c:'');
$('back').href=teacher?'./index.html':'./student.html';
function link(v,label){let a=E('a',label,'button secondary');a.href=go(v);return a}
function guard(){if(!me||auth.currentUser?.uid!==me.uid)throw Error('Sign in again.');return me}
function field(parent,label,el){let l=E('label',label);l.append(el);parent.append(l);return el}
function input(type='text',placeholder='',maxLength){let e=E('input');e.type=type;e.placeholder=placeholder;if(maxLength)e.maxLength=maxLength;return e}
function select(values){let e=E('select');for(const [v,t] of values.map(x=>Array.isArray(x)?x:[x,x])){let o=E('option',t);o.value=v;e.append(o)}return e}
function button(parent,label,fn){const b=E('button',label);b.type='button';b.onclick=async()=>{if(busy)return;busy=true;b.disabled=true;try{guard();await fn()}catch(e){fail(e)}finally{busy=false;b.disabled=false}};parent.append(b);return b}
function download(blob,name){let a=E('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
function safeName(s){return String(s).normalize('NFKC').replace(/[^\p{L}\p{N}_. -]/gu,'_').slice(0,110)||'file'}
function setTheme(){let w=worlds[cls];document.body.style.setProperty('--accent',w[1]);document.body.style.setProperty('--world-bg','url('+w[2]+')');document.body.classList.toggle('student-extras',!teacher);$('context').textContent=cls+' · '+w[0]+(teacher?' · Teacher controls':'');$('title').textContent='Wonderly · '+(view==='library'?'Science Library':'Certificates');const sw=$('switcher');sw.replaceChildren(link('library','📚 Science Library'),link('certificates','🏆 Certificates'));sw.hidden=false;if(teacher){let s=select(classes.map(c=>[c,c+' · '+worlds[c][0]]));s.value=cls;s.onchange=()=>location.href=go(view,s.value);sw.append(s)}}
function notice(batch,c,kind,title,text,at,sid=''){const path=sid?col('studentNotices',c,'students',sid,'items'):col('classCelebrations',c,'items'), r=FS.doc(path);batch.set(r,sid?{kind,title,text,at}:{kind,sid:'',title,text,at})}
async function readList(c){return (await FS.getDocsFromServer(teacher?col('library',c,'items'):FS.query(col('library',c,'items'),FS.where('published','==',true)))).docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>b.at-a.at)}
async function fetchFile(item,b){
 guard(); if(item.kind==='link'){window.open(safeLink(item.url),'_blank','noopener,noreferrer');return}
 if(!Number.isInteger(item.chunks)||item.chunks<1||item.chunks>39||item.size<=0||item.size>MAX_FILE)throw Error('Invalid file metadata.');
 b.textContent='Downloading…';try{
 let pieces=await Promise.all(Array.from({length:item.chunks},(_,i)=>FS.getDocFromServer(root('library',cls,'items',item.id,'chunks',chunkID(i)))));
 guard();let arrays=pieces.map(p=>p.data()?.bytes?.toUint8Array());if(arrays.some((a,i)=>!a||a.length!==Math.min(CHUNK_SIZE,item.size-i*CHUNK_SIZE))||arrays.reduce((s,a)=>s+a.length,0)!==item.size)throw Error('Download incomplete.');
 download(new Blob(arrays,{type:item.mime}),safeName(item.name));
 }finally{b.textContent='Download file'}
}
async function library(){
 let host=$('app');host.replaceChildren();if(teacher)host.append(libraryForm());let list=E('section','', 'grid');host.append(E('h2','Published resources'),list);status('Loading library…');
 let items=await readList(cls);guard();status('');if(!items.length){list.append(E('p','Nothing here yet.','card'));return}
 for(let item of items){let card=E('article','','card');card.append(E('small',item.category+' · Chapter '+item.chapter+' · Lesson '+item.lesson),E('h3',item.title),E('p',item.description||''),E('small',new Date(item.at).toLocaleDateString()));if(item.kind==='link'){let a=E('a','Open website','button');try{a.href=safeLink(item.url);a.target='_blank';a.rel='noopener noreferrer';card.append(a)}catch{}}
 else {if(item.published){let b=button(card,'Download file',()=>fetchFile(item,b));}else card.append(E('p','Incomplete draft: not visible to students. Remove it and try again.'));}
 if(teacher)button(card,'Remove resource',async()=>{if(!confirm('Remove this resource for '+cls+'?'))return;let batch=FS.writeBatch(db);batch.delete(root('library',cls,'items',item.id));if(item.kind==='file')for(let i=0;i<item.chunks;i++)batch.delete(root('library',cls,'items',item.id,'chunks',chunkID(i)));await batch.commit();await library();status('Resource removed.')});list.append(card)}
}
function libraryForm(){
 let card=E('section','','card');card.append(E('h2','Publish a resource'),E('p','Upload a file up to 15 MiB, or use a secure HTTPS link for bigger files.'));let title=field(card,'Title',input('text','e.g. Chapter 5 worksheet',140)),chapter=field(card,'Chapter',input('text','e.g. 5',40)),lesson=field(card,'Lesson',input('text','e.g. 2',40)),category=field(card,'Category',select(categories)),description=field(card,'Description',input('text','Optional note',300)),kind=field(card,'Resource type',select([['file','PDF / PowerPoint / Word / image'],['link','Website or secure HTTPS link']])),file=input('file');file.accept='.pdf,.ppt,.pptx,.doc,.docx,.jpg,.jpeg,.png,.webp';file=field(card,'File',file);let url=field(card,'HTTPS link',input('url','https://...',1000));url.parentElement.hidden=true;kind.onchange=()=>{file.parentElement.hidden=kind.value!=='file';url.parentElement.hidden=kind.value!=='link'};
 let checks=E('div','','checks');card.append(E('h3','Publish to'),checks);for(let c of classes){let l=E('label'),i=input('checkbox');i.value=c;i.checked=c===cls;l.append(i,document.createTextNode(c));checks.append(l)}
 button(card,'Publish selected classes',async()=>{let cs=[...checks.querySelectorAll('input:checked')].map(i=>i.value);if(!cs.length)throw Error('Select at least one class.');
 if(!title.value.trim()||!chapter.value.trim()||!lesson.value.trim())throw Error('Title, chapter and lesson are required.');
 let payload={title:title.value.trim(),description:description.value.trim(),chapter:chapter.value.trim(),lesson:lesson.value.trim(),category:category.value,kind:kind.value,at:Date.now(),published:true,url:'',name:'',mime:'',size:0,chunks:0}, parts=[];
 if(kind.value==='link')payload.url=safeLink(url.value);else{let f=file.files[0];if(!f)throw Error('Choose a file.');payload.mime=fileMime(f);payload.name=safeName(f.name);payload.size=f.size;parts=splitBytes(new Uint8Array(await f.arrayBuffer()));payload.chunks=parts.length}
 guard();if(!confirm('Publish to '+cs.join(', ')+'?'))return;
 // One atomic write per class keeps requests below Firestore 10 MiB; report partial outcomes accurately.
 let done=[];for(let c of cs){try{guard();let id=FS.doc(col('library',c,'items')).id,ref=root('library',c,'items',id);
 // Draft metadata makes partial uploads removable but not readable by students.
 if(parts.length){
   await FS.setDoc(ref,{...payload,published:false});
   for(let start=0;start<parts.length;start+=10){guard();let chunkBatch=FS.writeBatch(db);parts.slice(start,start+10).forEach((a,j)=>chunkBatch.set(root('library',c,'items',id,'chunks',chunkID(start+j)),{bytes:FS.Bytes.fromUint8Array(a),index:start+j}));await chunkBatch.commit();status('Uploading '+c+' · '+Math.min(parts.length,start+10)+' / '+parts.length)}
 }
 guard();let b=FS.writeBatch(db);
 if(parts.length)b.update(ref,{published:true});else b.set(ref,payload);
 notice(b,c,'library','New library resource',payload.title,payload.at);await b.commit();done.push(c)}catch(e){throw Error('Published to '+(done.join(', ')||'none')+'. Could not publish remaining classes: '+e.message)}}
 await library();status('Published to '+done.join(', ')+'.')});return card
}
function drawFit(ctx,text,cx,cy,max,initial,style='700'){let sz=initial;while(sz>18){ctx.font=style+' '+sz+'px Georgia,serif';if(ctx.measureText(text).width<=max)break;sz--}ctx.fillText(text,cx,cy,max)}
function drawReason(ctx,text,x,y,w,scale){let words=text.split(/\s+/),lines=[],line='',fs=30*scale;for(let size=fs;size>=16;size-=1){ctx.font='500 '+size+'px Georgia,serif';lines=[];line='';for(let word of words){let next=line?line+' '+word:word;if(ctx.measureText(next).width>w&&line){lines.push(line);line=word}else line=next}if(line)lines.push(line);fs=size;if(lines.length<=3)break}lines.slice(0,4).forEach((s,i)=>ctx.fillText(s,x,y+(i-(lines.length-1)/2)*fs*1.22,w))}
async function paint(cert){
 let t=templates[cert.cls], img=new Image();img.src=t.src;await img.decode();let canvas=E('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;let ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);let w=canvas.width,h=canvas.height,scale=w/1491;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=t.ink;
 drawFit(ctx,cert.name,t.name[0]*w,t.name[1]*h,t.name[2]*w,62*scale);drawReason(ctx,cert.reason,t.reason[0]*w,t.reason[1]*h,t.reason[2]*w,scale);ctx.fillStyle=t.dateInk||t.ink;drawFit(ctx,cert.date,t.date[0]*w,t.date[1]*h,t.date[2]*w,28*scale);if(t.cls)drawFit(ctx,cert.cls,t.cls[0]*w,t.cls[1]*h,t.cls[2]*w,30*scale);return canvas
}
async function savePDF(cert){let can=await paint(cert),jpeg=await new Promise((res,rej)=>can.toBlob(b=>b?res(b):rej(Error('PDF rendering failed.')),'image/jpeg',.96));download(pdfFromJpeg(new Uint8Array(await jpeg.arrayBuffer()),can.width,can.height),safeName(cert.name)+'-Wonderly.pdf')}
async function certificates(){
 let host=$('app');host.replaceChildren();if(teacher){status('Loading roster…');let c=await FS.getDocFromServer(root('classes',cls));guard();let roster=(c.data()?.students||[]).filter(s=>s.id&&s.name);host.append(certificateForm(roster)); status('');return}
 let docs=(await FS.getDocsFromServer(col('certificates',cls,'students',me.sid,'items'))).docs.map(d=>d.data()).sort((a,b)=>b.at-a.at);guard();if(!docs.length){host.append(E('article','Your certificates will appear here after Miss Ayoya awards them.','card'));return}for(let cert of docs){let card=E('article','','card');card.append(E('h2',cert.reason),E('p',cert.date),E('p',cert.name));button(card,'Preview certificate',async()=>{let can=await paint(cert);can.id='certPreview';card.querySelector('canvas')?.remove();card.append(can)});button(card,'Download PDF',()=>savePDF(cert));host.append(card)}}
function certificateForm(roster){
 const card=E('section','','card');card.append(E('h2','Award a certificate'),E('p','Choose one or several students. The certificate uses the class artwork.'));let reason=field(card,'Reason',input('text','e.g. Outstanding work in science',180)),date=field(card,'Date',input('date'));date.value=new Date().toISOString().slice(0,10);let checks=E('div','','checks');for(let s of roster){let l=E('label'),i=input('checkbox');i.value=s.id;l.append(i,document.createTextNode(s.name));checks.append(l)}card.append(checks);
 const selected=()=>roster.filter(s=>[...checks.querySelectorAll('input:checked')].some(i=>i.value===s.id));
 const cert=s=>({cls,sid:String(s.id),name:String(s.name),reason:reason.value.trim(),date:date.value,at:Date.now()});
 const validate=()=>{if(!reason.value.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(date.value)||!selected().length)throw Error('Select students, enter a reason, and choose the date.');return selected()};
 let previewKey=null;const hash=()=>JSON.stringify([selected().map(s=>s.id),reason.value,date.value]);
 button(card,'Preview first selected student',async()=>{let who=validate()[0],canvas=await paint(cert(who));canvas.id='certPreview';card.querySelector('canvas')?.remove();card.append(canvas);previewKey=hash();status('Preview ready. Award after confirming the text.')});
 button(card,'Download preview PDF',async()=>{await savePDF(cert(validate()[0]))});
 button(card,'Award selected students',async()=>{let ss=validate();if(previewKey!==hash())throw Error('Preview your current selection first.');if(!confirm('Award '+ss.length+' certificate(s)?'))return;let b=FS.writeBatch(db);for(let s of ss){let item=cert(s),r=FS.doc(col('certificates',cls,'students',item.sid,'items'));b.set(r,item);notice(b,cls,'certificate','You earned a certificate!',item.reason,item.at,item.sid)}await b.commit();status('Awarded '+ss.length+' certificate(s). Each student can download their own PDF.')});return card
}
onAuthStateChanged(auth,async u=>{const token=++epoch;me=null;$('app').replaceChildren();if(!u){fail(Error('Open your usual '+(teacher?'teacher account':'student account')+' and sign in first.'));return}try{if(teacher){if(u.uid!==TUID)throw Error('Teacher account required.');me={uid:u.uid}}else{let s=await FS.getDocFromServer(root('students',u.uid));if(token!==epoch)return;let d=s.data();if(!d?.active||!classes.includes(d.cls)||typeof d.sid!=='string'||d.sid.includes('/'))throw Error('Student account unavailable.');cls=d.cls;me={uid:u.uid,sid:d.sid}}if(token!==epoch)return;setTheme();view==='library'?await library():await certificates()}catch(e){fail(e)}});
