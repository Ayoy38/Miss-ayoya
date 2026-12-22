/* Standalone helpers, usable in browser and Node tests. */
(function(g){
'use strict';
function shortName(s,all){
 const words=n=>String(n||'').trim().split(/\s+/u).filter(Boolean), key=x=>String(x||'').normalize('NFKC').toLowerCase().replace(/[\u0640\u064B-\u065F\u0670]/gu,'');
 const p=words(s.name);if(!p.length)return '—';
 const peers=(all||[]).filter(x=>x.id!==s.id),same=peers.filter(x=>key(words(x.name)[0])===key(p[0]));
 if(!same.length)return p[0];
 if(p[1]&&!same.some(x=>key(words(x.name)[1])===key(p[1])))return p.slice(0,2).join(' ');
 if(p[2]&&!same.some(x=>key(words(x.name)[2])===key(p[2])||key(words(x.name)[1])===key(p[2])))return p[0]+' '+p[2];
 return p.join(' ');
}
function groupStudents(ids,num,rules={},random=Math.random){
 if(!Array.isArray(ids)||new Set(ids).size!==ids.length||!Number.isInteger(num)||num<1||num>ids.length)throw Error('Choose a group count between 1 and the number of present students.');
 const parent=new Map(ids.map(x=>[x,x])),find=x=>{while(parent.get(x)!==x)x=parent.get(x);return x};
 const pairs=(k)=>Array.isArray(rules[k])?rules[k].filter(p=>Array.isArray(p)&&p.length===2&&parent.has(p[0])&&parent.has(p[1])):[];
 for(const [a,b] of pairs('together'))parent.set(find(a),find(b));
 const comps=new Map();for(const id of ids){const r=find(id);if(!comps.has(r))comps.set(r,[]);comps.get(r).push(id)}
 const apart=new Set();
 for(const [a,b] of pairs('apart')){const x=find(a),y=find(b);if(x===y)throw Error('Conflicting rules: some students must both stay together and apart.');apart.add(JSON.stringify([x,y]));apart.add(JSON.stringify([y,x]))}
 const cap=Math.ceil(ids.length/num),min=Math.floor(ids.length/num);
 const units=[...comps].map(([id,members])=>({id,members,degree:[...comps.keys()].filter(k=>apart.has(JSON.stringify([k,id]))).length,rand:random()})).sort((a,b)=>b.members.length-a.members.length||b.degree-a.degree||a.rand-b.rand);
 if(units.some(x=>x.members.length>cap))throw Error('A must-together group exceeds requested size. Try fewer groups.');
 const gs=Array.from({length:num},()=>({ids:[],units:[]}));let visited=0;const limit=160000;
 function solve(i){
  if(++visited>limit)return false;
  if(i===units.length)return gs.every(x=>x.ids.length>=min);
  const u=units[i],remaining=units.slice(i).reduce((a,x)=>a+x.members.length,0);
  if(gs.reduce((a,g)=>a+Math.max(0,min-g.ids.length),0)>remaining)return false;
  let triedEmpty=false;
  for(const t of gs.slice().sort((a,b)=>a.ids.length-b.ids.length)){
   if(!t.ids.length&&triedEmpty)continue;if(!t.ids.length)triedEmpty=true;
   if(t.ids.length+u.members.length>cap||t.units.some(x=>apart.has(JSON.stringify([x,u.id]))))continue;
   t.ids.push(...u.members);t.units.push(u.id);if(solve(i+1))return true;t.ids.splice(-u.members.length);t.units.pop();
  }return false;
 }
 if(!solve(0))throw Error(visited>limit?'Could not find a balanced solution quickly. Try another group count.':'These class rules cannot be satisfied with balanced groups of this size.');
 return gs.map(x=>x.ids);
}
const api={shortName,groupStudents};g.WonderlyBoardTools=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:window);
