// Wonderly display names: never alter the full name stored on each student.
(function (g) {
  const words = s => String(s || '').trim().split(/\s+/u).filter(Boolean);
  const key = s => String(s || '').normalize('NFKC').toLocaleLowerCase().replace(/[\u0640\u064B-\u065F\u0670]/gu,'');
  function names(students) {
    const rows = students.map(s => ({ id:s.id, parts:words(s.name) }));
    const head = (r, n) => r.parts.slice(0,n).map(key).join(' ');
    const headCounts = new Map(), pairCounts = new Map();
    for (const row of rows) {
      const one=head(row,1),two=head(row,2);
      headCounts.set(one,(headCounts.get(one)||0)+1);
      pairCounts.set(two,(pairCounts.get(two)||0)+1);
    }
    const candidate=rows.map(r=>{
      const [f,s,t]=r.parts;
      if(!f)return '—';
      if(headCounts.get(head(r,1))===1)return f;
      if(pairCounts.get(head(r,2))===1 && s)return f+' '+s;
      return t?f+' '+t:r.parts.join(' ');
    });
    // If the chosen labels collide (including a third name colliding with a
    // different child's second name), show full names for just that group.
    const counts=new Map();
    for(const n of candidate)counts.set(key(n),(counts.get(key(n))||0)+1);
    for(let i=0;i<candidate.length;i++)if(counts.get(key(candidate[i]))>1)candidate[i]=rows[i].parts.join(' ')||'—';
    const fullGroups=new Map();
    for(let i=0;i<candidate.length;i++){const k=key(candidate[i]);if(!fullGroups.has(k))fullGroups.set(k,[]);fullGroups.get(k).push(i)}
    // Exact same full names: a suffix is necessary to remain distinguishable.
    for(const group of fullGroups.values())if(group.length>1)group.forEach((i,j)=>candidate[i]+=' · '+(j+1));
    return candidate;
  }
  g.WonderlyNames={names,short:(student,all)=>{const i=all.findIndex(s=>s.id===student.id);return i<0?words(student.name)[0]||'—':names(all)[i]}};
})(globalThis);
