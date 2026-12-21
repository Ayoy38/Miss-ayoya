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
const url=(name)=>new URL('./wb-jungle-char-'+name+'.png?avatar=20261222-portrait-3',import.meta.url).href;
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
  if(!full){
    if(frameImage)ctx.drawImage(frameImage,0,0,w,w);
    ctx.save();ctx.beginPath();
    if(frameImage)ctx.ellipse(w*.5,h*.50,w*.32,h*.34,0,0,Math.PI*2);
    else ctx.rect(0,0,w,h);
    ctx.clip();
    const scale=w*(frameImage ? .91 : 1.10)/1024, tx=(w-1024*scale)/2, ty=h*(frameImage ? .165 : .025);
    for(let i=0;i<images.length;i++){
      const im=images[i]; if(!im||im.naturalWidth!==1024||stack[i].startsWith('fx_'))continue;
      const top=Math.max(0,1536-im.naturalHeight)*scale;
      ctx.drawImage(im,tx,ty+top,1024*scale,im.naturalHeight*scale);
    }
    ctx.restore();
    if(frameImage){
      const iy=Math.round(frameImage.naturalHeight*.81),sy=frameImage.naturalHeight-iy;
      ctx.drawImage(frameImage,0,iy,frameImage.naturalWidth,sy,0,w*.81,w,w*.19);
    }
    return;
  }
  const scale=w/1024;
  for(const im of images){
    if(!im||im.naturalWidth!==1024)continue;
    const top=Math.max(0,1536-im.naturalHeight)*scale;
    ctx.drawImage(im,0,top,w,im.naturalHeight*scale);
  }
}
