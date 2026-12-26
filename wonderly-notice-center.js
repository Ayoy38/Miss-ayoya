(function(root){
  'use strict';
  const stamp=value=>typeof value==='number'?value:typeof value==='string'?(Date.parse(value)||0):(typeof value?.toMillis==='function'?value.toMillis():0);
  const idOf=n=>String(n.source||'')+':'+String(n.id||'');
  const dateIso=(now=Date.now())=>{try{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day}catch{const d=new Date(now);return d.toISOString().slice(0,10)}};
  const mem=new Map();
  // Store IDs only, scoped to the authenticated student/class or teacher. Never store messages/marks.
  function seen(key){
    if(!key)return new Set();
    try{const a=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(a))return new Set(a.filter(x=>typeof x==='string').concat([...(mem.get(key)||[])]))}catch{}
    return new Set(mem.get(key)||[]);
  }
  function acknowledge(key,notice){
    if(!key||!notice?.id)return;
    const old=seen(key);const id=idOf(notice);old.delete(id);old.add(id);
    const a=[...old].slice(-800);mem.set(key,new Set(a));
    try{localStorage.setItem(key,JSON.stringify(a))}catch{}
  }
  function dedupe(rows){
    const unique=new Map();
    for(const n of rows.flat())if(n?.id&&typeof n.title==='string'&&n.title.trim()){
      const id=idOf(n);if(!unique.has(id)||stamp(n.at)>=stamp(unique.get(id).at))unique.set(id,n);
    }
    return [...unique.values()].sort((a,b)=>stamp(b.at)-stamp(a.at));
  }
  function replies(rows=[]){
    return rows.filter(r=>r&&typeof r.text==='string'&&r.text.trim()&&stamp(r.at)>0&&(r.id||r.replyTo)).map(r=>({source:'reply',id:String(r.id||r.replyTo)+':'+stamp(r.at),kind:'message',title:'✉ New reply from Miss Ayoya',text:r.text,at:r.at,target:'mail'}));
  }
  function teacherMessages(rows=[],ar=false){
    return rows.filter(r=>r?.id&&stamp(r.at)>0&&typeof r.text==='string'&&r.text.trim()).map(r=>({source:'message',id:String(r.id),kind:'message',title:(ar?'رسالة من ':'Message from ')+String(r.name|| (ar?'طالب':'Student'))+' · '+String(r.cls||''),text:r.text,at:r.at,target:'message',cls:r.cls,messageId:r.id}));
  }
  // Wonderly is a classroom record portal, not a timed exam platform.
  // A published date-only assessment is accurately called "Assessment today".
  function todayAssessments(rec,now=Date.now()){
    const day=dateIso(now);
    return (rec?.as||[]).filter(r=>r&&r.d===day&&r.published===false&&(r.s==null||r.s==='')&&typeof r.t==='string'&&r.t.trim()).map(r=>({source:'school',id:'assessment:'+String(r.key||r.t)+':today:'+day,kind:'assessment-today',title:'Assessment today: '+r.t,text:'Your assessment is scheduled for today. Open School to check it.',at:now,target:'school'}));
  }
  function studentPriorities(list,read,now=Date.now()){
    const today=dateIso(now);
    const assessment=list.filter(n=>n.kind==='assessment-today'&&!read.has(idOf(n)));
    const homework=list.filter(n=>n.kind==='homework'&&n.activeHomework===true&&!read.has(idOf(n))&&(!n.due||n.due>=today));
    return [{kind:'assessment',items:assessment,title:assessment.length===1?'Assessment today':'Assessments today'},{kind:'homework',items:homework,title:homework.length===1?'New homework!':homework.length+' new homework assignments'}].filter(x=>x.items.length);
  }
  const make=(tag,txt='',className='')=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(className)e.className=className;return e};
  function btn(txt,click,cls=''){const e=make('button',txt,cls);e.type='button';e.onclick=click;return e}
  const bellSvg='<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>';
  function mountBell(el,rows,read,onOpen,ar=false){
    if(!el)return;const n=rows.filter(x=>!read.has(idOf(x))).length;
    el.innerHTML=bellSvg+(n?'<span class="wb-notice-count">'+(n>99?'99+':n)+'</span>':'');
    el.setAttribute('aria-label',(ar?'التنبيهات':'Notifications')+(n?' · '+n+(ar?' غير مقروء':' unread'):''));
    el.classList.toggle('wb-notice-unread',n>0);el.onclick=onOpen;
  }
  function renderPriorities(host,groups,{onOpen,onAck}){
    if(!host)return;
    // Keep identical banners intact on unrelated snapshot renders to avoid replaying animations.
    const signature=groups.map(g=>g.kind+':'+g.items.map(idOf).join(',')).join('|');
    if(host.dataset.signature===signature)return;
    host.dataset.signature=signature;host.replaceChildren();host.hidden=!groups.length;
    for(const group of groups){
      const card=make('section','','wb-priority-card wb-priority-'+group.kind);
      card.setAttribute('role','status');const content=make('div','','wb-priority-content');
      content.append(make('strong',(group.kind==='assessment'?'📝 ':'📚 ')+group.title),make('p',group.items.map(n=>n.title.replace(/^(Assessment today|Homework): /,'')).join(' · ')));
      const actions=make('div','','wb-priority-actions');
      actions.append(btn('Open School',()=>onOpen(group.items[0]),'wb-notice-btn'),btn('Got it ✓',()=>onAck(group.items),'wb-notice-btn wb-notice-ack'));
      card.append(content,actions);host.append(card);
    }
  }
  function renderList(host,items,read,{onAck,onOpen,ar=false}){
    host.replaceChildren();const unread=items.filter(n=>!read.has(idOf(n)));
    if(!items.length){host.append(make('p',ar?'لا توجد تنبيهات الآن.':'No notifications yet.'));return}
    for(const n of [...unread,...items.filter(n=>read.has(idOf(n)))]){
      const row=make('article','','wb-notice-item wb-notice-'+(n.kind||'general'));
      const acknowledged=read.has(idOf(n));row.classList.toggle('wb-notice-seen',acknowledged);
      row.append(make('h3',n.title),make('small',stamp(n.at)?new Date(stamp(n.at)).toLocaleString(ar?'ar-EG':'en-GB'):''));
      if(n.text||n.body)row.append(make('p',n.text||n.body));
      const act=make('div','','wb-priority-actions');
      if(n.target)act.append(btn(n.kind==='message'?(ar?'افتح الرسالة':'Open message'):(ar?'افتح المدرسة':'Open School'),()=>onOpen(n),'wb-notice-btn'));
      if(!acknowledged)act.append(btn(ar?'تم ✓':'Got it ✓',()=>onAck(n),'wb-notice-btn wb-notice-ack'));
      else act.append(make('small',ar?'تم الاطلاع':'Seen'));
      row.append(act);host.append(row);
    }
  }
  root.WBNotice={stamp,idOf,dateIso,seen,acknowledge,dedupe,replies,teacherMessages,todayAssessments,studentPriorities,mountBell,renderPriorities,renderList};
})(typeof window!=='undefined'?window:globalThis);
