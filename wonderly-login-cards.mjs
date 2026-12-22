// Private client-side PDF generation. Never sends identifiers or PINs to a service.
const enc=new TextEncoder();
export function portraitPDF(jpegs,width=1240,height=1754){
 if(!jpegs.length)throw Error('No pages');
 const out=[],offset=[0];let total=0;
 const add=x=>{const b=typeof x==='string'?enc.encode(x):x;out.push(b);total+=b.length};
 const obj=(i,s)=>{offset[i]=total;add(i+' 0 obj\n');add(s);add('\nendobj\n')};
 add('%PDF-1.4\n');
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 const count=jpegs.length;obj(2,'<< /Type /Pages /Kids ['+jpegs.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] /Count '+count+' >>');
 jpegs.forEach((jpg,i)=>{
  const p=3+i*3,im=p+1,ct=p+2;
  obj(p,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+im+' 0 R >> >> /Contents '+ct+' 0 R >>');
  offset[im]=total;add(im+' 0 obj\n<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.length+' >>\nstream\n');add(jpg);add('\nendstream\nendobj\n');
  const cmd='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';obj(ct,'<< /Length '+enc.encode(cmd).length+' >>\nstream\n'+cmd+'endstream');
 });
 const xref=total,n=3+count*3;add('xref\n0 '+n+'\n0000000000 65535 f \n'+offset.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+n+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');return new Blob(out,{type:'application/pdf'});
}
const palettes={'4A':'#2f7650','4B':'#9b303c','4C':'#6550a7','6A':'#7a3979'};
const load=async src=>{const i=new Image();i.src=src;await i.decode();return i};
function fitText(ctx,text,x,y,max,font=34,weight=700){
 let n=font;do{ctx.font=weight+' '+n+'px system-ui, Arial, sans-serif';if(ctx.measureText(text).width<=max)break;n-=2}while(n>15);
 ctx.fillText(text,x,y,max);
}
export async function downloadLoginCards(cls,cards,{stillOwner=()=>true}={}){
 if(!palettes[cls]||!cards.length||cards.some(c=>!c.name||!/^\d{4,8}$/.test(String(c.pin))))throw Error('No valid login cards');
 const qr=await load('./wonderly-login-qr.png'),pages=[];
 const W=1240,H=1754,M=54,CW=(W-2*M)/2,CH=(H-2*M)/4;
 for(let i=0;i<cards.length;i+=8){
  if(!stillOwner())throw Error('Authentication changed');const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
  cards.slice(i,i+8).forEach((c,j)=>{
   const x=M+(j%2)*CW,y=M+Math.floor(j/2)*CH;
   ctx.strokeStyle='#9e8fae';ctx.lineWidth=2;ctx.setLineDash([10,8]);ctx.strokeRect(x,y,CW,CH);ctx.setLineDash([]);
   ctx.fillStyle=palettes[cls];ctx.fillRect(x+16,y+16,CW-32,62);ctx.fillStyle='#fff';ctx.textAlign='center';fitText(ctx,'Wonderly by Ayoya  ·  '+cls,x+CW/2,y+55,CW-65,28);
   ctx.direction='ltr';ctx.textAlign='left';ctx.fillStyle='#32243e';fitText(ctx,c.name,x+32,y+136,CW-64,38);
   ctx.fillStyle='#65556d';fitText(ctx,'Choose your class and name',x+32,y+195,CW-66,23,500);
   ctx.fillStyle=palettes[cls];fitText(ctx,'PIN / Code',x+32,y+253,CW-220,24);ctx.font='700 53px monospace';ctx.fillText(String(c.pin),x+32,y+320);
   ctx.drawImage(qr,x+CW-150,y+218,119,119);
   ctx.fillStyle='#6e617a';fitText(ctx,'Scan to open the student page',x+32,y+366,CW-64,20,500);
   fitText(ctx,'Keep this card private.',x+32,y+396,CW-64,19,500);
  });
  const jpg=await new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(Error('PDF page failed')),'image/jpeg',.96));pages.push(new Uint8Array(await jpg.arrayBuffer()));
 }
 if(!stillOwner())throw Error('Authentication changed');const blob=portraitPDF(pages,W,H),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Wonderly-'+cls+'-login-cards.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
