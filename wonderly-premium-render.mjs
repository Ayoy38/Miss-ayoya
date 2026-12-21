const IDS=['01','02','03','04'];
const CLASSES=['4A','4B','4C','6A'];
const nativeSize=(im,w,h)=>im?.naturalWidth===w&&im?.naturalHeight===h;
const cache=new Map();
const revisions=new WeakMap();
const baseURL=new URL('./',import.meta.url);
export const isPremiumLook=look=>!!look&&typeof look==='object'&&!Array.isArray(look)&&
  IDS.includes(look.premium)&&typeof look.frame==='boolean'&&typeof look.crown==='boolean'&&
  Object.keys(look).length===3&&Object.hasOwn(look,'premium')&&Object.hasOwn(look,'frame')&&Object.hasOwn(look,'crown');

function load(path){
  if(typeof path!=='string'||!path)return Promise.resolve(null);
  const url=new URL(path,baseURL);
  if(url.origin!==baseURL.origin||!url.href.startsWith(baseURL.href))return Promise.resolve(null);
  if(!cache.has(url.href))cache.set(url.href,new Promise(resolve=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>{cache.delete(url.href);resolve(null)};
    image.src=url.href;
  }));
  return cache.get(url.href);
}

// Coordinate plane normalized to 1024x1024 (portrait) or 1024x1536 (studio).
// The portrait only shows the head and top of the outfit; leave headroom for high crown points.
export function premiumGeometry({full=false,frame=false,cls,id}={}){
  return full?{height:1536,scene:[0,0,1024,1536],circle:null}:
    frame?{height:1024,scene:[56,cls==='4C'&&id==='03'?130:170,912,1368],circle:[512,507,400]}:
          {height:1024,scene:[0,110,1024,1536],circle:[512,512,502]};
}

export function createPremiumRenderer(readCatalog,loadImage=load){
  return async function renderPremium(cv,cls,look,{size=400,full=false,isCurrent=()=>true}={}){
    if(!cv||!CLASSES.includes(cls)||!isPremiumLook(look)||!Number.isSafeInteger(size)||size<1||size>2048)return false;
    const token=(revisions.get(cv)||0)+1;revisions.set(cv,token);
    const active=()=>revisions.get(cv)===token&&isCurrent();
    const catalog=await readCatalog();
    const item=catalog?.[cls]?.find(x=>x.id===look.premium);
    if(!active())return true;
    if(!item)return false;
    const [art,possibleFrame,possibleCrown]=await Promise.all([
      loadImage(item.art),!full&&look.frame?loadImage(item.frame):null,look.crown?loadImage(item.crown):null
    ]);
    if(!active())return true;
    if(!nativeSize(art,1024,1536))return false;
    const frame=nativeSize(possibleFrame,1024,1024)?possibleFrame:null;
    const crown=nativeSize(possibleCrown,1024,1536)?possibleCrown:null;
    const scene=premiumGeometry({full,frame:!!frame,cls,id:item.id}),k=size/1024;
    cv.width=size;cv.height=Math.round(scene.height*k);
    const ctx=cv.getContext('2d');if(!ctx)return false;
    const fit=scene.scene.map(x=>x*k);
    ctx.clearRect(0,0,cv.width,cv.height);
    if(scene.circle){
      ctx.save();ctx.beginPath();ctx.arc(...scene.circle.map(x=>x*k),0,2*Math.PI);ctx.clip();
    }
    ctx.drawImage(art,...fit);if(crown)ctx.drawImage(crown,...fit);
    if(scene.circle)ctx.restore();
    if(frame)ctx.drawImage(frame,0,0,size,size);
    return true;
  };
}
let catalogPromise;
export const renderPremium=createPremiumRenderer(async()=>(
  await (catalogPromise??=import('./wonderly-premium-catalog.mjs'))
).PREMIUM);
