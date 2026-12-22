import {PREMIUM} from './wonderly-premium-catalog.mjs?v=20261222v2';
import {renderPremium} from './wonderly-premium-render.mjs?v=20261222v2';
import {voucherStatus} from './wonderly-voucher.mjs?v=20261222v2';
export function cleanPremiumLook(look){
 const id=look?.premium;
 if(!['01','02','03','04'].includes(id))return null;
 return {premium:id,frame:look.frame===true,crown:look.crown===true};
}
export function premiumAllowed(voucher,cls,sid){
 return ['issued','redeemed'].includes(voucherStatus(voucher,cls,sid));
}
const node=(name,value,classname)=>{const el=document.createElement(name);if(value)el.textContent=value;if(classname)el.className=classname;return el};
export function mountPremium(target,{cls,sid,saved,getVoucher,getGifts=()=>new Set(),isCurrent,save,onBack}){
 const catalog=PREMIUM[cls];const costumes=Array.isArray(catalog)?catalog:Object.values(catalog||{});
 const draft=cleanPremiumLook(saved)||{premium:costumes[0]?.id,frame:true,crown:false};
 let busy=false,disposed=false,notice='';
 const back=node('button','‹ Regular avatar','premium-control'),h=node('h1','Premium Collection'),sub=node('p','Four complete costumes. Frames and crowns are optional.');
 const gating=node('p',null,'premium-gating');gating.setAttribute('aria-live','polite');
 const items=node('div',null,'premium-grid');items.setAttribute('aria-label','Costume previews');
 const detail=node('div',null,'premium-preview'),full=node('canvas'),badge=node('canvas');
 full.setAttribute('aria-label','Full premium costume appearance');badge.setAttribute('aria-label','Circular board appearance');detail.append(full,badge);
 const options=node('div',null,'premium-choices'),frame=node('input'),crown=node('input');
 const makeLabel=(input,name)=>{const label=node('label');input.type='checkbox';label.append(input,node('span',name));return label};
 options.append(makeLabel(frame,'Use circular frame'),makeLabel(crown,'Wear crown'));
 const submit=node('button','Save premium character','premium-control premium-save');
 const status=node('p',null,'premium-status');status.setAttribute('role','status');
 const buttons=[];
 const has=(kind,id)=>getGifts().has(kind+'-'+id);
 const all=()=>premiumAllowed(getVoucher()?.data,cls,sid);
 const canCostume=id=>all()||has('premium',id);
 const canPart=(kind,id)=>all()||has(kind,id);
 function update(){
  if(disposed||!isCurrent())return;
  const v=getVoucher(),ok=canCostume(draft.premium);
  const before=String(draft.frame)+String(draft.crown);
  if(ok&&!all()){if(!canPart('frame',draft.premium))draft.frame=false;if(!canPart('crown',draft.premium))draft.crown=false;}
  if(before!==String(draft.frame)+String(draft.crown))queueMicrotask(paint);
  gating.textContent=ok?(all()?'Unlocked with your school voucher. No points are spent.':'This costume is a gift from Miss Ayoya.'):v?.state==='loading'?'Checking your voucher. Preview only for now.':v?.state==='unavailable'?'Could not confirm your voucher. Preview only for now.':'Locked. Collect all ten badges and receive your school voucher to use premium costumes.';
  for(const [b,id,flag] of buttons){b.setAttribute('aria-pressed',String(id===draft.premium));flag.textContent=canCostume(id)?'Available':'Locked · Preview';b.disabled=busy}
  frame.checked=draft.frame;crown.checked=draft.crown;frame.disabled=busy||!canPart('frame',draft.premium);crown.disabled=busy||!canPart('crown',draft.premium);
  submit.disabled=!ok||!draft.premium||busy||(draft.frame&&!canPart('frame',draft.premium))||(draft.crown&&!canPart('crown',draft.premium));status.textContent=notice;
 }
 function paint(){
  if(disposed||!isCurrent()||!cleanPremiumLook(draft))return;
  const item=cleanPremiumLook(draft);
  const showing=()=>isCurrent()&&!disposed&&draft.premium===item.premium&&draft.frame===item.frame&&draft.crown===item.crown;
  const fail=()=>{if(showing()){notice='Could not load this preview.';update()}};
  Promise.all([renderPremium(full,cls,item,{size:320,full:true,isCurrent:showing}),renderPremium(badge,cls,item,{size:260,full:false,isCurrent:showing})]).then(results=>{if(results.includes(false))fail()}).catch(fail);
 }
 back.type='button';back.onclick=onBack;
 submit.type='button';submit.onclick=async()=>{
  const look=cleanPremiumLook(draft),v=getVoucher();
  if(!look||busy||disposed||!isCurrent()||!canCostume(look.premium)||(look.frame&&!canPart('frame',look.premium))||(look.crown&&!canPart('crown',look.premium)))return;
  if(globalThis.navigator?.onLine===false){notice='Reconnect to save this costume.';update();return}
  busy=true;notice='Saving…';update();
  try{await save(look);if(isCurrent()){notice='Saved!';update()}}
  catch{if(isCurrent())notice='Could not confirm the save. Your preview is still here.';}
  finally{busy=false;update()}
 };
 frame.onchange=()=>{draft.frame=frame.checked;paint()};
 crown.onchange=()=>{draft.crown=crown.checked;paint()};
 for(const entry of costumes){
  if(!['01','02','03','04'].includes(entry.id))continue;
  const b=node('button',null,'premium-option'),img=node('img'),title=node('strong',entry.label),flag=node('span',null,'premium-lock');
  img.alt='';img.src=entry.art;img.width=100;img.height=125;
  b.type='button';b.append(img,title,flag);buttons.push([b,entry.id,flag]);
  b.onclick=()=>{draft.premium=entry.id;if(canCostume(entry.id)){if(!canPart('frame',entry.id))draft.frame=false;if(!canPart('crown',entry.id))draft.crown=false}notice='';update();paint()};
  items.append(b);
 }
 target.replaceChildren(back,h,sub,gating,items,detail,options,submit,status);
 h.tabIndex=-1;h.focus({preventScroll:true});update();paint();
 return {update,dispose(){disposed=true;target.replaceChildren()}};
}
