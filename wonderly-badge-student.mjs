import {BADGES,ORIGINAL_BADGE_IDS} from './wonderly-badge-catalog.mjs?v=20261222v2';
import {voucherStatus} from './wonderly-voucher.mjs?v=20261222v2';
const ids=Object.keys(BADGES);
const node=(tag,txt,klass)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(klass)e.className=klass;return e};
export function verifiedBadges(documents,cls,sid){
 return new Set((documents||[]).flatMap(doc=>{
  const a=doc.data;
  return a&&doc.id===a.badgeId&&Object.hasOwn(BADGES,a.badgeId)&&a.cls===cls&&a.sid===sid&&a.at?[a.badgeId]:[];
 }));
}
export function createBadgeStudent({scope,cls,sid,notify}){
 const key='wb-badges-v1:'+scope;
 let settings={sound:false,seen:[]};
 try{const s=JSON.parse(localStorage.getItem(key)||'{}');settings={sound:s.sound===true,seen:Array.isArray(s.seen)?s.seen.filter(x=>ids.includes(x)):[]}}catch{}
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(settings))}catch{}};
 let found=new Set(),status='loading',audio,root,list,summary,voucherPanel,voucherState='loading',pending=[],disposed=false,pendingChime=false;
 const activateAudio=()=>{
  if(!settings.sound||disposed)return;
  try{
   const AC=globalThis.AudioContext||globalThis.webkitAudioContext;
   if(!AC)return;
   audio??=new AC();
   if(audio.state!=='running')audio.resume()?.then(()=>{if(pendingChime){pendingChime=false;chime()}}).catch(()=>{});
   else if(pendingChime){pendingChime=false;chime()}
  }catch{}
 };
 function chime(){
  if(!settings.sound||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  if(audio?.state!=='running'){pendingChime=true;return;}
  pendingChime=false;
  try{
   const begin=audio.currentTime;
   [523.25,659.25,783.99].forEach((freq,i)=>{
    const o=audio.createOscillator(),g=audio.createGain(),t=begin+.075*i;
    o.type='sine';o.frequency.value=freq;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.045,t+.018);g.gain.exponentialRampToValueAtTime(.0001,t+.16);
    o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.165);
   });
  }catch{}
 }
 const onUserGesture=()=>activateAudio();
 globalThis.document?.addEventListener('pointerdown',onUserGesture,true);
 globalThis.document?.addEventListener('keydown',onUserGesture,true);
 function celebrate(){
  if(!pending.length||disposed)return;
  const batch=pending.filter(id=>found.has(id)&&!settings.seen.includes(id));pending=[];
  if(!batch.length)return;
  settings.seen=[...new Set([...settings.seen,...batch])];save();
  notify(batch.length===1?'New badge: '+BADGES[batch[0]].label+'!':batch.length+' new badges earned!',true);
  chime();
 }
 function drawVoucher(){
  if(!voucherPanel?.isConnected||disposed)return;
  const title=node('h2','School voucher');
  let msg;
  if(voucherState==='issued')msg='Issued. Ask Miss Ayoya how to use your voucher.';
  else if(voucherState==='redeemed')msg='Redeemed. This voucher has already been used.';
  else if(voucherState==='loading')msg='Checking your voucher…';
  else if(voucherState==='unavailable')msg='Could not confirm your voucher right now.';
  else if(status!=='ready')msg='Collect all 10 badges to become eligible for a school voucher.';
  else if(ORIGINAL_BADGE_IDS.every(id=>found.has(id)))msg='Eligible! You collected all 10 badges. Your teacher can issue your voucher.';
  else msg='Collect all 10 badges to unlock eligibility. '+ORIGINAL_BADGE_IDS.filter(id=>found.has(id)).length+' of 10 earned.';
  const info=node('p',msg);info.setAttribute('role','status');
  const art=node('img');art.alt='';art.width=112;art.height=76;art.hidden=true;
  art.onload=()=>{art.hidden=false};art.src='./wb-reward-voucher.png';
  voucherPanel.replaceChildren(art,title,info);
 }
 function draw(){
  if(!root?.isConnected||disposed)return;
  summary.textContent=status==='loading'?'Checking your badges…':status==='unavailable'?'Could not confirm your badges. Check your connection and try again.':found.size+' of '+ids.length+' badges earned';
  drawVoucher();list.replaceChildren();
  for(const id of ids){
   const b=BADGES[id],owned=found.has(id);
   const certainty=status==='ready'?(owned?'Earned':'Locked'):'Not confirmed';
   const tile=node('li',null,'wb-badge-tile '+(owned?'wb-badge-earned':'wb-badge-locked'));
   const img=node('img');img.src=b.icon;img.alt='';img.width=96;img.height=96;
   const heading=node('h2',b.label),description=node('p',b.description),state=node('strong',certainty,'wb-badge-status');
   heading.id='wb-badge-title-'+id;description.id='wb-badge-desc-'+id;state.id='wb-badge-status-'+id;
   tile.setAttribute('aria-labelledby',heading.id);
   tile.setAttribute('aria-describedby',description.id+' '+state.id);
   if(b.titleAr)heading.title=b.titleAr;
   tile.append(img,heading,description,state);
   list.append(tile);
  }
 }
 return {
  update(documents){
   if(disposed)return;
   const initial=status!=='ready',previous=found;
   found=verifiedBadges(documents,cls,sid);status='ready';
   const fresh=[...found].filter(id=>!settings.seen.includes(id));
   pending=fresh;draw();
   if(fresh.length)celebrate();
  },
  voucher(data){voucherState=voucherStatus(data,cls,sid);drawVoucher()},
  voucherUnavailable(){voucherState='unavailable';drawVoucher()},
  unavailable(){if(disposed)return;found=new Set();pending=[];status='unavailable';draw()},
  mount(target,{title,onBack}){
   if(disposed)return;
   root=target;
   const theme=({'4A':'jungle','4B':'ninja','4C':'cloud','6A':'wonder'})[cls];
   if(theme&&root.style){
    root.style.backgroundImage=`linear-gradient(#16102626,#161026a6),url("./wb-${theme}-badges-bg.png")`;
    root.style.backgroundSize='cover';
    root.style.backgroundPosition='center top';
    root.style.borderRadius='22px';
    root.style.padding='10px';
   }
   const head=node('header',null,'wb-badge-head'),back=node('button','‹ Back to Home','wb-badge-control'),sound=node('button',null,'wb-badge-control'),eyebrow=node('p',title,'wb-badge-eyebrow'),heading=node('h1','My Badges');
   back.type='button';sound.type='button';heading.tabIndex=-1;heading.id='wbBadgeHeading';root.setAttribute('aria-labelledby',heading.id);const paint=()=>{sound.textContent='Sound: '+(settings.sound?'On':'Off');sound.setAttribute('aria-pressed',String(settings.sound))};paint();
   back.onclick=onBack;
   sound.onclick=()=>{settings.sound=!settings.sound;save();paint();if(settings.sound)activateAudio();else{pendingChime=false;const a=audio;audio=null;a?.close()?.catch(()=>{})}};
   summary=node('p',null,'wb-badge-summary');summary.setAttribute('role','status');
   list=node('ul',null,'wb-badge-grid'); list.setAttribute('aria-label','Badge collection');
   head.append(back,sound,eyebrow,heading,summary);
   voucherPanel=node('section',null,'wb-badge-voucher');voucherPanel.setAttribute('aria-label','School voucher');
   root.replaceChildren(head,voucherPanel,list);activateAudio();draw();heading.focus({preventScroll:true});celebrate();
  },
  dispose(){disposed=true;globalThis.document?.removeEventListener('pointerdown',onUserGesture,true);globalThis.document?.removeEventListener('keydown',onUserGesture,true);pending=[];pendingChime=false;found.clear();audio?.close()?.catch(()=>{});audio=null;root=null}
 };
}
