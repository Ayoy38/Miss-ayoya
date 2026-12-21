const here=new URL('./',import.meta.url);
const cache=new Map(), generations=new WeakMap();
const allowed={base:['b01','b02','b03','b04','b05','b06','b07','b08'],outfit:['01','02','03','04','05'],head:['01','02','03'],face:['01'],back:['01'],hand:['01','02'],fx:['01','02'],frame:['01','02','03','04','05','06']};
const part=(l,k,p=k)=>allowed[k].includes(l[k])?p+'_'+l[k]:null;
function img(name){
 if(!name)return Promise.resolve(null);
 if(!cache.has(name))cache.set(name,new Promise((resolve,reject)=>{
  const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>{cache.delete(name);reject(new Error('Missing 6A avatar layer: '+name))};
  i.src=new URL('wb-wonder-char-'+name+(/frame_0[56]$/.test(name)?'.svg':'.png'),here);
 }));
 return cache.get(name);
}
const BODY=[1024,1536];
// Source anchors measured on the new full-body PNGs; frame art has a separate square coordinate plane.
const HEAD=[[0,0],[1024,0],[1024,549],[857,553],[845,440],[827,421],[690,421],[671,474],[672,540],[553,540],[551,563],[443,563],[442,540],[0,549]];
const FIST=[[0,60],[2,30],[14,9],[46,0],[81,1],[108,15],[129,45],[126,80],[117,109],[91,124],[52,126],[32,111],[8,91]];
const handAnchors={
  b01:[278,926,764,548,697,427], b02:[279,926,763,548,696,427],
  b03:[277,926,764,548,697,427], b04:[277,922,764,547,696,426]
};
// [top collar y, boots y, width scale, raised cuff x/y, low cuff x/y, collar center x]
const FIT={
  '01':[511,1487,.98,761,569,272,921,510],
  '02':[509,1487,.98,775,546,264,928,515],
  '03':[495,1487,.98,785,548,265,910,516],
  '04':[489,1487,.98,768,538,264,926,512],
  '05':[482,1487,.97,774,545,245,935,508]
};
export function wonderScene(l={}, {full=false}={}){
 l=l||{};
 const frame=part(l,'frame'), base=part(l,'base')||'base_b01';
 const equipped={back:part(l,'back','acc_back'),base,outfit:part(l,'outfit'),face:part(l,'face','acc_face'),head:part(l,'head','acc_head'),hand:part(l,'hand','acc_hand'),fx:part(l,'fx')};
 const height=full?1536:1024, box=frame?(full?[0,256,1024,1024]:[0,0,1024,1024]) :null;
 // Same aspect ratio throughout. All head/hair/feet remain inside the frame's usable opening.
 const h=frame?760:full?1458:1000,w=h*BODY[0]/BODY[1], y=frame?(full?340:84):full?40:12;
 return {frame,base,equipped,layers:Object.values(equipped).filter(Boolean),box,height,scene:[(1024-w)/2,y,w,h]};
}
export async function renderWonder(cv,look,{size=400,full=false}={}){
 const version=(generations.get(cv)||0)+1; generations.set(cv,version);
 const s=wonderScene(look,{full}), entries=Object.entries(s.equipped).filter(([,v])=>v);
 const [images,frame]=await Promise.all([Promise.all(entries.map(async ([key,id])=>[key,await img(id).catch(e=>key==='base'?img('base_b01'):null)])),img(s.frame).catch(()=>null)]);
 if(generations.get(cv)!==version)return;
 const m=Object.fromEntries(images), key=m.base?.naturalHeight===1536?(handAnchors[s.base.slice(5)]?s.base.slice(5):'b01'):s.base.slice(5), anchors=handAnchors[key];
 cv.width=size;cv.height=Math.round(size*s.height/1024);
 const ctx=cv.getContext('2d');if(!ctx)return;
 const k=size/1024;
 if(frame)ctx.drawImage(frame,...s.box.map(v=>v*k));
 const [x,y,w,h]=s.scene;
 ctx.save();ctx.translate(x*k,y*k);ctx.scale(w*k/BODY[0],h*k/BODY[1]);
 const draw=(image,dx=0,dy=0,dw=1024,dh=1536)=>{if(image)ctx.drawImage(image,dx,dy,dw,dh)};
 const clipped=(image,polygon,dx=0,dy=0)=>{
   ctx.save();ctx.beginPath();polygon.forEach(([a,b],i)=>i?ctx.lineTo(a+dx,b+dy):ctx.moveTo(a+dx,b+dy));ctx.closePath();ctx.clip();draw(image,dx,dy);ctx.restore();
 };
 const base=m.base; const fix=m.outfit&&anchors&&FIT[s.equipped.outfit.slice(-2)];
 let raised=[0,0];draw(m.fx);draw(m.back);
 if(fix){
   const [neck,boots,sx,rightX,rightY,leftX,leftY,collar]=fix;
   const sy=(1484-515)/(boots-neck),dx=509-collar*sx,dy=515-neck*sy;
   const [lx,ly,rx,ry,fx,fy]=anchors;
   const low=[dx+leftX*sx-lx,dy+leftY*sy-ly-3];
   raised=[dx+rightX*sx-rx,dy+rightY*sy-ry+7];
   const lowClip=[[208,913],[340,913],[353,1023],[318,1109],[206,1109]];
   clipped(base,lowClip,...low);
   clipped(base,FIST.map(([u,v])=>[u+fx,v+fy]),...raised);
   if(key==='b02')clipped(base,[[188,440],[402,440],[388,534],[334,577],[322,646],[203,646]]);
   clipped(base,HEAD);
   draw(m.outfit,dx,dy,1024*sx,1536*sy);
   // Long curls and the head are in front of the shoulder ornaments, never under the collar.
   clipped(base,HEAD.map(([a,b])=>[a,Math.min(b,493)]));
 }else{
   // Legacy locked preview assets keep their original pixel ratio rather than being stretched.
   const legacy=!anchors&&base.naturalHeight===1280;
   draw(base,0,legacy?120:0,1024,legacy?1280:1536);
 }
 draw(m.face,0,key==='b03'?12:4);draw(m.head);draw(m.hand,raised[0]+(s.equipped.hand?.endsWith('02')?-17:-11),raised[1]+(s.equipped.hand?.endsWith('02')?16:0));
 ctx.restore();
}
