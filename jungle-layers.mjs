const ids = (n) => Array.from({length:n},(_,i)=>String(i+1).padStart(2,'0'));
const parts = {base:ids(4).map(id=>'b'+id),outfit:ids(5),head:ids(3),face:ids(1),back:ids(1),hand:ids(2),fx:ids(2),frame:['02','04']};
const normalize=(slot,look)=>parts[slot].includes(look?.[slot])?look[slot]:slot==='base'?'b01':'';
export function jungleLayers(look,full=false){
  const name=(k,p=k)=>normalize(k,look)?p+'_'+normalize(k,look):null;
  return {
    stack:[name('back','acc_back'),name('base'),name('outfit'),name('head','acc_head'),name('face','acc_face'),name('hand','acc_hand'),name('fx')].filter(Boolean),
    frame:full?null:name('frame')
  };
}
const cache=new Map(),draws=new WeakMap();
const url=(name)=>new URL('./wb-jungle-char-'+name+'.png',import.meta.url).href;
function load(name){
  if(!cache.has(name))cache.set(name,new Promise(resolve=>{
    const img=new Image();
    img.onload=()=>resolve(img);
    img.onerror=()=>{cache.delete(name);resolve(null)};
    img.src=url(name);
  }));
  return cache.get(name);
}
export async function renderJungle(canvas,look,{size=400,full=false}={}){
  const token={};draws.set(canvas,token);
  const {stack,frame}=jungleLayers(look,full);
  const [images,frameImage]=await Promise.all([Promise.all(stack.map(load)),frame?load(frame):null]);
  if(draws.get(canvas)!==token)return;
  const w=size,h=full?Math.round(size*1.5):size;
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d'); if(!ctx)return;
  if(!images[stack.findIndex(n=>n.startsWith('base_'))])return;
  const scale=(frameImage?w*.70:w)/1024;
  ctx.save();
  if(frameImage){
    ctx.beginPath();ctx.ellipse(w*.5,h*.5,w*.33,h*.35,0,0,Math.PI*2);ctx.clip();
  }
  for(const img of images){
    if(!img || img.naturalWidth!==1024)continue;
    const top=frameImage?h*.21:Math.max(0,1536-img.naturalHeight)*scale;
    const width=img.naturalWidth*scale;
    ctx.drawImage(img,(w-width)/2,top,width,img.naturalHeight*scale);
  }
  ctx.restore();
  if(frameImage)ctx.drawImage(frameImage,0,0,w,w);
}
