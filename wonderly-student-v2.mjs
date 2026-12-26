/** Student-only presentation helpers: no credentials, no teacher access. */
export const millis=v=>typeof v==='number'?v:typeof v==='string'?Date.parse(v)||0:v?.toMillis?.()??0;
export const safeDate=v=>{const t=millis(v);return t?new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):String(v||'')};
export function displayNames(rows){
 const names=rows.map(s=>String(s.name||'').trim().split(/\s+/).filter(Boolean));
 const labels=names.map(p=>{
  const same=names.filter(q=>q[0]?.toLocaleLowerCase()===p[0]?.toLocaleLowerCase());
  if(same.length<2)return p[0]||'';
  const samePair=same.filter(q=>q[1]?.toLocaleLowerCase()===p[1]?.toLocaleLowerCase());
  return p[0]+' '+(samePair.length>1&&p[2]?p[2]:p[1]||'');
 });
 return labels.map((v,i)=>labels.filter(x=>x===v).length>1?names[i].join(' '):v);
}
export function normalizeNotifications(...groups){
 return groups.flat().filter(x=>x&&x.id&&typeof x.title==='string'&&x.title.length).sort((a,b)=>millis(b.at)-millis(a.at));
}
export function rewardProgress(catalog,wallet,points,target){
 if(!catalog?.enabled||!wallet?.ready)return null;
 const prices=Object.entries(catalog.prices||{}).filter(([id,p])=>Number.isFinite(p)&&p>0);
 if(!prices.length)return null;
 const selected=prices.find(([id])=>id===target)||prices.sort((a,b)=>a[1]-b[1])[0];
 const balance=Math.max(0,(Number(points)||0)-(Number(wallet.spent)||0));
 return {id:selected[0],price:selected[1],balance,left:Math.max(0,selected[1]-balance),percent:Math.min(100,balance/selected[1]*100),choices:prices};
}
export function createStudentV2Adapter({FS,db,auth,teacherUid}){
 const R=(...p)=>FS.doc(db,'wonderly',teacherUid,...p);
 const C=(...p)=>FS.collection(db,'wonderly',teacherUid,...p);
 const own=()=>{const uid=auth.currentUser?.uid;if(!uid)throw Error('Sign in first.');return uid};
 const readList=(p,cb,er)=>FS.onSnapshot(C(...p),{includeMetadataChanges:true},s=>{if(!s.metadata.fromCache)cb(s.docs.map(d=>({...d.data(),id:d.id})))},er);
 const readDoc=(p,cb,er)=>FS.onSnapshot(R(...p),{includeMetadataChanges:true},s=>{if(!s.metadata.fromCache)cb(s.exists()?s.data():null)},er);
 return {
  watchClassNotices:(cls,cb,er)=>readList(['classCelebrations',cls,'items'],cb,er),
  watchOwnNotices:(cls,sid,cb,er)=>readList(['studentNotices',cls,'students',sid,'items'],cb,er),
  watchActivity:(cls,sid,cb,er)=>readDoc(['studentActivity',cls,'students',sid],cb,er),
  async recordLogin(cls,sid){const uid=own(),ref=R('studentActivity',cls,'students',sid);await FS.runTransaction(db,async t=>{const s=await t.get(ref);const prior=s.exists()?s.data():null;t.set(ref,{cls,sid,firstAt:prior?.firstAt||FS.serverTimestamp(),lastAt:FS.serverTimestamp()})})},
  watchPermission:(uid,cb,er)=>readDoc(['photoPermissionRequests',uid],cb,er),
  async requestPermission(cls,sid){const uid=own();if(cls!=='6A')throw Error('6A only');const ref=R('photoPermissionRequests',uid);await FS.runTransaction(db,async t=>{const prior=(await t.get(ref)).data();if(prior?.status==='pending'||prior?.status==='accepted')return;t.set(ref,{cls,sid,uid,status:'pending',at:Date.now()})})},
  watchReward:(cls,cb,er)=>readDoc(['rewardCatalog',cls],cb,er),
  watchWallet:(uid,cb,er)=>readDoc(['shopWallets',uid],cb,er),
  watchGifts:(cls,sid,cb,er)=>readList(['premiumGifts',cls,'students',sid,'items'],cb,er)
 }
}
const node=(tag,text='',klass='')=>{const e=document.createElement(tag);if(text)e.textContent=text;if(klass)e.className=klass;return e};
const extraBadgeIds=new Set(['curiosity-champion','creative-thinker','comeback-star','problem-solver','responsibility-hero','focus-master']);
const title=id=>String(id).replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
const action=(name,onclick)=>{const b=node('button',name,'v2-action');b.type='button';b.onclick=onclick;return b};
const link=(name,path)=>{const a=node('a',name,'v2-action');a.href=path;return a};
export function renderHome(host,{notices,seen,openNotices,openHall,openWardrobe,reward,onTarget,badges,portrait}){
 if(!host)return;
 if(portrait){
   const rack=portrait.querySelector('.profile-badges');rack?.replaceChildren();
   const valid=badges.filter(x=>/^[a-z0-9-]+$/.test(x.id));
   valid.slice(-4).forEach(x=>{const img=node('img');img.src='./wb-badge-'+x.id+(extraBadgeIds.has(x.id)?'.svg':'.png');img.alt=title(x.id);img.onerror=()=>img.remove();rack?.append(img)});
   portrait.classList.toggle('profile-glow',valid.length>0);
 }
 const quick=node('div','','v2-quick'),unseen=notices.filter(n=>!seen.has(n.source+':'+n.id)).length;
 quick.append(action('🔔 Notifications'+(unseen?' · '+unseen:''),openNotices),action('🏆 Hall of Fame',openHall),action('🎭 My Wardrobe',openWardrobe),link('🏅 Certificates','wonderly-extras.html?role=student&view=certificates'));
 host.replaceChildren(quick);
 if(!reward)return;
 const card=node('section','','v2-card'),h=node('h2','My Next Reward'),label=node('label','Choose your target'),select=node('select'),bar=node('progress'),p=node('p',reward.left?reward.left+' more shop points to reach your goal!':'You have enough shop points for this reward!');
 reward.choices.forEach(([id])=>{const opt=node('option',title(id));opt.value=id;opt.selected=id===reward.id;select.append(opt)});select.onchange=()=>onTarget(select.value);
 label.append(select);bar.max=100;bar.value=reward.percent;card.append(h,label,bar,p);host.append(card);
}
export function renderFeed(host,{notices,hall,back,seen,onAck,onOpen}){
 const card=node('section','','v2-card v2-feed');card.append(node('h2',hall?'🏆 Hall of Fame':'🔔 Notifications'),action('‹ Home',back));
 if(!hall&&globalThis.WBNotice&&seen&&onAck&&onOpen){const list=node('div');WBNotice.renderList(list,notices,seen,{onAck,onOpen});card.append(list);host.replaceChildren(card);return}
 if(!notices.length)card.append(node('p','No new announcements yet.'));
 for(const n of notices){const a=node('article');a.append(node('h3',n.name&&n.source==='class'&&['badge','gift','certificate'].includes(n.kind)?n.name+' · '+n.title:n.title),node('small',safeDate(n.at)),node('p',n.text||n.body||''));card.append(a)}
 host.replaceChildren(card);
}
export function assignmentNotices(record){
 const out=[];
 for(const [rows,kind] of [[record?.hw,'homework'],[record?.as,'assessment']])for(const row of rows||[]){
  if(row.announcedAt)out.push({source:'school',id:kind+':'+row.key+':announcement',kind,activeHomework:kind==='homework'&&row.published===false&&!row.gradedAt,due:kind==='homework'?row.du:'',target:'school',title:(kind==='homework'?'Homework: ':'Assessment: ')+row.t,text:[row.du?'Due '+row.du:row.g||row.d,row.material,row.pages,row.details].filter(Boolean).join(' · '),at:row.announcedAt});
  if(row.gradedAt)out.push({source:'school',id:kind+':'+row.key+':graded',kind:'result',target:'school',title:'Results available: '+row.t,text:'Open School to see your own results.',at:row.gradedAt});
 }
 return out;
}
export function renderPhotoRequest(host,{permission,send,inform}){
 if(!host)return;
 const status=permission?.status;
 host.replaceChildren(node('h2','My Photo permission'),node('p',status==='pending'?'Your request is waiting for Miss Ayoya.':status==='accepted'?'Permission approved. Open My Photo to send your image privately for review.':status==='declined'?'Your request was declined. Ask Miss Ayoya if you have a question.':'Ask Miss Ayoya for permission before uploading a photo.'));
 if(!status||status==='declined'){const b=action('Request photo permission',async()=>{b.disabled=true;try{await send();inform('Request sent for teacher approval.')}catch{inform('Could not send permission request. Try again.');b.disabled=false}});host.append(b)}
}
