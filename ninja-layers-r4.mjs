const REV='20261222-ninja-portrait-4';
const cache=new Map(), generations=new WeakMap();
const names={
 base:['b01','b02','b03','b04','b05','b06','b07','b08'],outfit:['01','02','03','04','05'],
 head:['01','02','03'],face:['01'],back:['01'],hand:['01','02'],frame:['01','02','03','04'],fx:['01','02']
};
const modern=i=>i?.naturalWidth===1024&&i?.naturalHeight===1536;
const legacy=i=>i?.naturalWidth===1024&&i?.naturalHeight===1280;
const square=i=>i?.naturalWidth===1024&&i?.naturalHeight===1024;
const part=(l,k,p=k)=>names[k].includes(l[k])?p+'_'+l[k]:null;
function load(name,test,retry=false){
 if(!name)return Promise.resolve(null);
 const key=name+(retry?'-retry':'');
 if(!cache.has(key))cache.set(key,new Promise(resolve=>{
  const i=new Image(),url=new URL('wb-ninja-char-'+name+'.png',import.meta.url);
  url.searchParams.set('avatar',REV+(retry?'-retry':''));
  i.onload=()=>resolve(i);i.onerror=()=>{cache.delete(key);resolve(null)};
  i.src=url.href;
 }));
 return cache.get(key).then(i=>test(i)?i:retry?null:load(name,test,true));
}
export function ninjaScene(l={}, {full=false,gesture=null}={}){
 l=l||{};
 const base=part(l,'base')||'base_b01', old=/^base_b0[5-8]$/.test(base), frame=full?null:part(l,'frame');
 const pose=gesture==='hand_peace'?'hand_peace':'hand_fist';
 return {base,old,frame,full,pose,parts:{
  back:part(l,'back','acc_back'),fx:part(l,'fx'),outfit:part(l,'outfit'),face:part(l,'face','acc_face'),
  head:part(l,'head','acc_head'),hand:pose==='hand_fist'?part(l,'hand','acc_hand'):null
 }};
}
export async function renderNinja(cv,look,{size=400,full=false,gesture=null}={}){
 const version=(generations.get(cv)||0)+1;generations.set(cv,version);
 const s=ninjaScene(look,{full,gesture});
 const entries=Object.entries(s.parts).filter(([,name])=>name);
 const [chosen,f,parts,pose]=await Promise.all([
  load(s.base,s.old?legacy:modern),load(s.frame,square),
  s.old?[]:Promise.all(entries.map(async ([k,n])=>[k,await load(n,modern)])),
  s.old?null:load(s.pose,modern)
 ]);
 const base=chosen||await load('base_b01',modern);
 if(!base||generations.get(cv)!==version)return;
 cv.width=size;cv.height=Math.round(size*(full?1.5:1));
 const c=cv.getContext('2d');if(!c)return;
 const k=size/1024, m=Object.fromEntries(parts), old=legacy(base);
 if(f)c.drawImage(f,0,0,size,size);
 c.save();
 if(!full){
   // Stop at upper chest; crop within the portrait canvas, not through the hair or hat.
   const [x,y,w,h]=f?[106,82,812,700]:[25,12,974,980];
   c.beginPath();c.rect(x*k,y*k,w*k,h*k);c.clip();
 }
 const [x,y,scale]=full?(old?[15,150,.97]:[17,31,.97]):
   old?(f?[2,75,.99]:[-94,-22,1.18]):f?[-61,70,1.12]:[-100,-12,1.19];
 c.translate(x*k,y*k);c.scale(scale*k,scale*k);
 const draw=(i,x=0,y=0)=>{if(i)c.drawImage(i,x,y)};
 if(!old){draw(m.fx);draw(m.back)}
 draw(base);
 if(!old){
   draw(m.outfit);draw(pose);draw(m.face);
   if(m.head&&['acc_head_02','acc_head_03'].includes(s.parts.head)){
     // These two existing head sprites include separate fabric below the opening.
     // Fit the top to the skull, but lower the scarf/ties independently to keep eyes and mouth clear.
     const hood=s.parts.head==='acc_head_02';
     const paint=(sx,sy,ww,hh,scale,dy)=>{
       const dx=(1024-1024*scale)/2;
       c.drawImage(m.head,sx,sy,ww,hh,dx+sx*scale,dy+sy*scale,ww*scale,hh*scale);
     };
     // The neckline is a middle crop so no side flaps are detached from the hat.
     if(hood)paint(305,430,416,150,.85,118);
     else paint(369,445,291,112,.88,75);
     paint(0,0,1024,hood?420:450,hood ? .91 : .90,hood?-7:2);
   }else draw(m.head);
   if(m.hand){
    draw(m.hand,-3,6);
    // Keep the lower edge behind the raised fingers rather than stamped over them.
    if(pose){
     c.save();c.beginPath();
     [[747,458],[757,455],[768,461],[781,478],[781,492],[769,506],[752,505],[740,490],[741,472]].forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
     c.closePath();c.clip();draw(pose);c.restore();
    }
   }
 }
 c.restore();
 if(f){
  // Overlay only the decorative base of the frame so hair, eyebrows, hats and faces stay readable.
  const y=778,h=1024-y;
  c.drawImage(f,0,y,1024,h,0,y*k,size,h*k);
 }
}
