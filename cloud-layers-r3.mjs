const here=new URL('./',import.meta.url);
const cache=new Map(), generations=new WeakMap();
const allowed={base:['b01','b02','b03','b04','b05','b06','b07','b08'],outfit:['01','02','03','04','05'],head:['01','02','03'],face:['01'],back:['01'],hand:['01','02'],fx:['01','02'],frame:['01','02','03','04','05','06']};
const part=(l,k,p=k)=>allowed[k].includes(l[k])?p+'_'+l[k]:null;
const ASSET_REV='20261222-portrait-3';
const modern=im=>im?.naturalWidth===1024&&im?.naturalHeight===1536;
function img(name,retry=false){
  if(!name)return Promise.resolve(null);
  const key=name+(retry?':fresh':'');
  if(!cache.has(key))cache.set(key,new Promise((resolve,reject)=>{
    const i=new Image(), u=new URL('wb-cloud-char-'+name+(/frame_0[56]$/.test(name)?'.svg':'.png'),here);
    u.searchParams.set('avatar',ASSET_REV+(retry?'-retry':''));
    i.onload=()=>resolve(i);
    i.onerror=()=>{cache.delete(key);reject(new Error('Avatar layer unavailable'));};
    i.src=u.href;
  }));
  return cache.get(key);
}
async function loadLayer(key,id){
  let first=await img(id).catch(()=>null);
  const requiresModern=key!=='base'||/^base_b0[1-4]$/.test(id);
  if(!requiresModern||modern(first))return first;
  const fresh=await img(id,true).catch(()=>null);
  if(modern(fresh))return fresh;
  // An old cached body may display only whole, but must never be cropped to fit new clothes.
  return key==='base'?first||fresh:null;
}
const BODY=[1024,1536];
// Source anchors measured on the new full-body PNGs; frame art has a separate square coordinate plane.
const HEAD=[[0,0],[1024,0],[1024,549],[857,553],[845,440],[827,421],[690,421],[671,474],[672,540],[553,540],[551,563],[443,563],[442,540],[0,549]];
const FIST=[[0,60],[2,30],[14,9],[46,0],[81,1],[108,15],[129,45],[126,80],[117,109],[91,124],[52,126],[32,111],[8,91]];
const handAnchors={
  b01:[278,917,767,548,697,427], b02:[282,917,758,543,692,431],
  b03:[280,917,766,549,696,426], b04:[277,914,750,540,678,424]
};
// [top collar y, boots y, width scale, raised cuff x/y, low cuff x/y, collar center x]
const FIT={
  '01':[322,1458,.84,815,390,223,785,509],
  '02':[307,1468,.84,821,380,210,790,510],
  '03':[327,1475,.85,816,394,227,784,514],
  '04':[291,1457,.84,817,360,235,767,514],
  '05':[373,1480,.84,797,450,259,825,515]
};
export function cloudScene(l={}, {full=false}={}){
 l=l||{};
 const frame=full?null:part(l,'frame'), base=part(l,'base')||'base_b01';
 const equipped={back:part(l,'back','acc_back'),base,outfit:part(l,'outfit'),face:part(l,'face','acc_face'),head:part(l,'head','acc_head'),hand:part(l,'hand','acc_hand'),fx:full?part(l,'fx'):null};
 const height=full?1536:1024;
 const box=frame?[0,0,1024,1024]:null;
 // Portrait crops through upper chest; separate full-length studio canvas never gets a frame.
 const crop=full?null:frame?[105,115,814,755]:[32,24,960,976];
 const scene=full?[26,38,972,1458]:frame?[25,153,974,1461]:[-80,26,1184,1776];
 return {frame,base,equipped,layers:Object.values(equipped).filter(Boolean),box,crop,height,scene};
}
export async function renderCloud(cv,look,{size=400,full=false}={}){
 const version=(generations.get(cv)||0)+1; generations.set(cv,version);
 const s=cloudScene(look,{full}), entries=Object.entries(s.equipped).filter(([,v])=>v);
 const [images,rawFrame]=await Promise.all([Promise.all(entries.map(async ([key,id])=>[key,await loadLayer(key,id)])),img(s.frame).catch(()=>null)]);
 if(generations.get(cv)!==version)return;
 const m=Object.fromEntries(images);
 if(!m.base){m.base=await loadLayer('base','base_b01');}
 if(generations.get(cv)!==version||!m.base)return;
 const key=s.base.slice(5), anchors=modern(m.base)?handAnchors[key]:null;
 const frame=rawFrame&&rawFrame.naturalWidth===rawFrame.naturalHeight?rawFrame:null;
 cv.width=size;cv.height=Math.round(size*s.height/1024);
 const ctx=cv.getContext('2d');if(!ctx)return;
 const k=size/1024;
 if(frame)ctx.drawImage(frame,...s.box.map(v=>v*k));
 const [x,y,w,h]=s.scene;
 ctx.save();
 if(s.crop){
   const [l,t,cw,ch]=s.crop;ctx.beginPath();
   [[l,t],[l+cw,t],[l+cw,t+ch],[l,t+ch]].forEach(([a,b],i)=>i?ctx.lineTo(a*k,b*k):ctx.moveTo(a*k,b*k));ctx.closePath();ctx.clip();
 }
 ctx.translate(x*k,y*k);ctx.scale(w*k/BODY[0],h*k/BODY[1]);
 const draw=(image,dx=0,dy=0,dw=1024,dh=1536)=>{if(image)ctx.drawImage(image,dx,dy,dw,dh)};
 const clipped=(image,polygon,dx=0,dy=0)=>{
   ctx.save();ctx.beginPath();polygon.forEach(([a,b],i)=>i?ctx.lineTo(a+dx,b+dy):ctx.moveTo(a+dx,b+dy));ctx.closePath();ctx.clip();draw(image,dx,dy);ctx.restore();
 };
 const base=m.base; const fix=modern(m.outfit)&&anchors&&FIT[s.equipped.outfit.slice(-2)];
 let raised=[0,0];if(anchors)draw(m.back);
 if(fix){
   const [neck,boots,sx,rightX,rightY,leftX,leftY,collar]=fix;
   const sy=(1484-515)/(boots-neck),dx=509-collar*sx,dy=515-neck*sy;
   const [lx,ly,rx,ry,fx,fy]=anchors;
   const low=[dx+leftX*sx-lx,dy+leftY*sy-ly-3];
   raised=[dx+rightX*sx-rx,dy+rightY*sy-ry+7];
   const lowClip=[[208,913],[340,913],[353,1023],[318,1109],[206,1109]];
   clipped(base,lowClip,...low);
   clipped(base,FIST.map(([u,v])=>[u+fx,v+fy]),...raised);
   clipped(base,HEAD);
   draw(m.outfit,dx,dy,1024*sx,1536*sy);
   // Long curls and the head are in front of the shoulder ornaments, never under the collar.
   clipped(base,HEAD.map(([a,b])=>[a,Math.min(b,493)]));
 }else{
   // Preserve the original width/height; old and new body layers must not be mixed.
   const fit=Math.min(BODY[0]/base.naturalWidth,BODY[1]/base.naturalHeight);
   const ww=base.naturalWidth*fit,hh=base.naturalHeight*fit;
   draw(base,(BODY[0]-ww)/2,(BODY[1]-hh)/2,ww,hh);
 }
 if(anchors){draw(m.face,0,-14);draw(m.head);draw(m.hand,raised[0]-1,raised[1]+10);draw(m.fx);}
 ctx.restore();
 if(frame){
   // Redraw the decorative threshold only over the portrait hem, not over hair or shoulders.
   const iy=Math.round(frame.naturalHeight*.80), sy=frame.naturalHeight-iy;
   ctx.drawImage(frame,0,iy,frame.naturalWidth,sy,0,size*.8,size,size*.2);
 }
}
