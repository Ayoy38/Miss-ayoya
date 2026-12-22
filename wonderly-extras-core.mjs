export const classes=['4A','4B','4C','6A'];
export const categories=['Interactive Websites','PowerPoint Presentations','Worksheets','Model Answers','Revision Materials','Other'];
export const MAX_FILE=15*1024*1024, CHUNK_SIZE=400*1024;
export const acceptedMime=['application/pdf','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','image/jpeg','image/png','image/webp'];
const extMap={pdf:acceptedMime[0],ppt:acceptedMime[1],pptx:acceptedMime[2],doc:acceptedMime[3],docx:acceptedMime[4],jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
export function fileMime(f){const ext=f.name.split('.').pop().toLowerCase();let m=extMap[ext];if(!m)throw Error('Choose a PDF, PowerPoint, Word, JPEG, PNG or WebP.');if(f.size<=0||f.size>MAX_FILE)throw Error('File must be between 1 byte and 15 MiB. Use an HTTPS link for a larger file.');return m}
export function safeLink(value){const u=new URL(value.trim());if(u.protocol!=='https:'||u.username||u.password)throw Error('Use a normal HTTPS link.');return u.href}
export function splitBytes(arr){if(!arr.length||arr.length>MAX_FILE)throw Error('Invalid file size');const out=[];for(let i=0;i<arr.length;i+=CHUNK_SIZE)out.push(arr.slice(i,i+CHUNK_SIZE));return out}
export const chunkID=i=>String(i).padStart(2,'0');
const enc=new TextEncoder();
export function pdfFromJpeg(jpeg,w,h){
 // Single landscape A4 page, JPEG streams retain exact dimensions.
 const parts=[],offsets=[0];let total=0;
 function add(x){const bytes=typeof x==='string'?enc.encode(x):x;parts.push(bytes);total+=bytes.length}
 function obj(id,value){offsets[id]=total;add(id+' 0 obj\n');add(value);add('\nendobj\n')}
 add('%PDF-1.4\n');
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
 obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
 offsets[4]=total;add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n');add(jpeg);add('\nendstream\nendobj\n');
 const scale=Math.min(841.89/w,595.28/h),dw=w*scale,dh=h*scale,x=(841.89-dw)/2,y=(595.28-dh)/2,c='q\n'+dw.toFixed(3)+' 0 0 '+dh.toFixed(3)+' '+x.toFixed(3)+' '+y.toFixed(3)+' cm\n/Im0 Do\nQ\n';
 obj(5,'<< /Length '+enc.encode(c).length+' >>\nstream\n'+c+'endstream');
 const xref=total;add('xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
 return new Blob(parts,{type:'application/pdf'});
}
