/* Wonderly board extensions: loaded by board.html after its base functions. */
'use strict';
const v2State={groups:[],scores:[],groupAwarded:false,focus:false,jobsOff:false,mute:true,recognitions:[],oldRecognitions:[],rules:null,queueBusy:false,clockEnd:0,clockRemaining:120000,clockTick:null,lastClockSound:0,history:[]};
const storeKey=k=>'wonderly-v2:'+CLS+':'+(DB?.uid?.()||'anon')+':'+k;
const stored=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(storeKey(k))||'null')??fallback}catch{return fallback}};
const remember=(k,value)=>{try{localStorage.setItem(storeKey(k),JSON.stringify(value));return true}catch{return false}};
function v2Init(){
 v2State.mute=stored('mute',false);v2State.history=stored('undo:'+todayS(),[]).filter(x=>x&&typeof x.id==='string'&&!x.reversed);
 const g=stored('groups:'+todayS(),null);v2State.groups=Array.isArray(g?.groups)?g.groups:[];v2State.scores=Array.isArray(g?.scores)?g.scores:[];v2State.groupAwarded=g?.awarded===true;v2State.recognitions=[];v2State.oldRecognitions=[];v2State.rules=null;v2State.queueBusy=false;
 S.last=v2State.history.at(-1)||null;renderDock();
}
let v2Audio=null,v2PendingTone=null;
function tone(kind='success'){
 if(v2State.mute)return;
 try{const A=window.AudioContext||window.webkitAudioContext;if(!A)return;const c=v2Audio||(v2Audio=new A());
 const play=()=>{if(v2State.mute)return;const seq=kind==='timer'?[880,880,1000]:[523,659,784,1046];for(let i=0;i<seq.length;i++){const o=c.createOscillator(),gain=c.createGain(),t=c.currentTime+i*.18;o.frequency.value=seq[i];gain.gain.setValueAtTime(.075,t);gain.gain.exponentialRampToValueAtTime(.001,t+.2);o.connect(gain).connect(c.destination);o.start(t);o.stop(t+.22)}};
 if(c.state==='running'){play();return}
 v2PendingTone=kind;c.resume().then(()=>{if(v2PendingTone===kind){v2PendingTone=null;play()}}).catch(()=>{});
 }catch{}
}
function v2UnlockSound(){if(v2PendingTone&&!v2State.mute){const k=v2PendingTone;v2PendingTone=null;tone(k)}}
document.addEventListener('pointerdown',v2UnlockSound,{passive:true});document.addEventListener('keydown',v2UnlockSound);
function toggleSound(){v2State.mute=!v2State.mute;remember('mute',v2State.mute);if(!v2State.mute)tone();else v2PendingTone=null;renderDock()}
function v2Button(d,key,icon,label,action,disabled=false){
 const b=el('button','nv toolbtn',`<span class="symbol" aria-hidden="true">${icon}</span><span>${esc(label)}</span>`);b.type='button';b.dataset.dock=key;b.disabled=disabled;b.onclick=action;d.appendChild(b)
}
function v2Dock(d){
 v2Button(d,'timer','◷','Timer',openTimer);
 v2Button(d,'groups','▦','Groups',openGroups);
 v2Button(d,'moments','★','Moments',openMoments);
 v2Button(d,'jobs','☷',v2State.jobsOff?'Show jobs':'Hide jobs',()=>{v2State.jobsOff=!v2State.jobsOff;$('#stage').classList.toggle('jobs-off',v2State.jobsOff||v2State.focus);renderDock()});
 v2Button(d,'focus','◉',v2State.focus?'Exit focus':'Focus',()=>{v2State.focus=!v2State.focus;$('#stage').classList.toggle('focus-mode',v2State.focus);$('#stage').classList.toggle('jobs-off',v2State.jobsOff||v2State.focus);renderDock()});
 v2Button(d,'sound',v2State.mute?'♩':'♫',v2State.mute?'Muted':'Sound',toggleSound);
 v2Button(d,'undo','↶','Undo',undo,!S.last||S.undoBusy);
 v2Button(d,'lock','⊗','Lock',()=>DB&&DB.logout());
}
function toolModal(html){
 const L=$('#popLayer');L.hidden=false;L.innerHTML='';const p=el('div','toolpop',html+'<button type="button" class="close">Close</button>');L.append(p);
 const close=()=>{if(p.isConnected){L.hidden=true;L.innerHTML=''}v2State.queueBusy=false;setTimeout(showNextCelebration,100)};
 $('.close',p).onclick=close;L.onclick=e=>{if(e.target===L)close()};return {p,close};
}
function clockText(){const val=v2State.clockEnd?Math.max(0,v2State.clockEnd-Date.now()):v2State.clockRemaining,sec=Math.ceil(val/1000);return String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0')}
function updateClock(){
 if(v2State.clockEnd&&Date.now()>=v2State.clockEnd){v2State.clockEnd=0;v2State.clockRemaining=0;tone('timer')}
 const val=$('.timer-value');if(val)val.textContent=clockText();const chip=$('#timer-chip');if(chip){chip.hidden=!v2State.clockEnd&&v2State.clockRemaining===120000;chip.textContent='◷ '+clockText()}
}
function openTimer(){
 const m=toolModal('<h2>Classroom Timer</h2><div class="toolcenter"><div class="timer-value"></div><label>Minutes <input type="number" min="0" max="120" value="2" id="timer-min"></label> <label>Seconds <input type="number" min="0" max="59" value="0" id="timer-sec"></label><div><button id="timer-set">Set</button><button id="timer-start">Start / resume</button><button id="timer-pause">Pause</button><button id="timer-reset">Reset</button></div></div>');
 $('#timer-set',m.p).onclick=()=>{const min=+$('#timer-min',m.p).value,sec=+$('#timer-sec',m.p).value;if(Number.isInteger(min)&&Number.isInteger(sec)&&min>=0&&min<=120&&sec>=0&&sec<60&&min+sec>0){v2State.clockEnd=0;v2State.clockRemaining=(min*60+sec)*1000;updateClock()}};
 $('#timer-start',m.p).onclick=()=>{if(!v2State.clockEnd&&v2State.clockRemaining>0)v2State.clockEnd=Date.now()+v2State.clockRemaining;updateClock()};
 $('#timer-pause',m.p).onclick=()=>{if(v2State.clockEnd){v2State.clockRemaining=Math.max(0,v2State.clockEnd-Date.now());v2State.clockEnd=0;}updateClock()};
 $('#timer-reset',m.p).onclick=()=>{v2State.clockEnd=0;v2State.clockRemaining=120000;updateClock()};
 updateClock();
}
setInterval(updateClock,250);
function saveGroups(){remember('groups:'+todayS(),{groups:v2State.groups,scores:v2State.scores,awarded:v2State.groupAwarded})}
function openGroups(){
 const eligible=students().filter(s=>att(s.id)!=='absent').map(s=>s.id);
 const m=toolModal('<h2>Team Challenge</h2><div class="toolcenter"><label>Number of groups <input type="number" id="group-count" min="1" max="12" value="4"></label><button id="group-make">Make groups</button><button id="group-winner">Show winner</button><p id="group-msg" role="status"></p></div><div class="groupgrid"></div><div class="toolcenter"><label>Individual reward <input type="number" id="group-award-value" min="1" max="10" value="1"></label><button id="group-award">Award winning group</button></div>');
 const colors=['#23654c','#8f234f','#2d529a','#8e5613','#62448e','#176d78','#bf552a','#885b80','#b56d35','#536246','#5d517f','#9b324b'];
 const msg=t=>$('#group-msg',m.p).textContent=t;
 function render(){
  const g=$('.groupgrid',m.p);g.textContent='';
  v2State.groups.forEach((members,i)=>{const b=el('section','groupbox',`<strong class="group-title">Team ${i+1}</strong><div class="members">${members.map(id=>esc(shortName(stuById(id)||{},students()))).join(' · ')}</div><div class="groupscore">${v2State.scores[i]}</div><button type="button" data-v="-1">−</button><button type="button" data-v="1">+</button>`);b.style.setProperty('--groupcolor',colors[i%colors.length]);b.querySelectorAll('button').forEach(x=>x.onclick=()=>{v2State.scores[i]+=Number(x.dataset.v);saveGroups();render()});g.append(b)});
  $('#group-award',m.p).disabled=!v2State.groups.length||v2State.groupAwarded;
 }
 $('#group-make',m.p).onclick=()=>{try{
  if(v2State.rules===null)throw Error('Class grouping rules have not loaded. Reconnect and try again.');
  if(v2State.groups.length&&!confirm('Replace the current groups and their game scores?'))return;
  const n=Number($('#group-count',m.p).value);
  const r=v2State.rules||{},pairs=x=>(Array.isArray(x)?x:[]).map(p=>Array.isArray(p)?p:[p?.a,p?.b]);v2State.groups=WonderlyBoardTools.groupStudents(eligible,n,{together:pairs(r.mustTogether),apart:pairs(r.keepApart)});v2State.scores=v2State.groups.map(()=>0);v2State.groupAwarded=false;saveGroups();msg('Balanced teams • rules respected • absent students excluded');render()
 }catch(e){msg(e.message)}};
 function winners(){if(!v2State.groups.length)return [];const max=Math.max(...v2State.scores);return v2State.groups.map((g,i)=>({g,i})).filter(x=>v2State.scores[x.i]===max)}
 $('#group-winner',m.p).onclick=()=>{const win=winners();if(!win.length)return;msg('★ '+win.map(x=>'Team '+(x.i+1)).join(' & ')+' wins! ★');tone()};
 $('#group-award',m.p).onclick=async()=>{const win=winners(),v=+$('#group-award-value',m.p).value;if(!win.length||v2State.groupAwarded||!Number.isInteger(v)||v<1||v>10)return;
  const ids=[...new Set(win.flatMap(x=>x.g))].filter(id=>att(id)!=='absent');
  if(!confirm('Give '+v+' individual point(s) to each of '+ids.length+' currently present winning students?'))return;
  if(!S.online||S.pending){msg('Wait until all changes are saved and online.');return}
  v2State.groupAwarded=true;saveGroups();render();try{const events=await DB.awardGroups(ids,v);events.forEach(e=>v2RememberEvent(e));msg('Individual rewards saved. Group scores remain separate.');tone()}catch(e){msg('Reward could not be confirmed. Check the individual points before repeating.');}
 };
 render();
}
function v2RememberEvent(event){
 if(!event||!event.id)return;
 v2State.history.push(event);v2State.history=v2State.history.slice(-250);remember('undo:'+todayS(),v2State.history);
 S.last=v2State.history.at(-1)||null;renderDock();
}
async function undo(){
 const l=S.last;if(!l||S.undoBusy||!S.online||S.pending)return;
 if(!confirm('Undo the last saved '+(l.v>0?'+':'')+l.v+' point action for '+(stuById(l.sid)?.name||'student')+'?'))return;
 S.undoBusy=true;renderDock();try{
  await DB.addPoints(l.sid,-l.v,'Undo: '+l.why,'undo',l.id);
  v2State.history=v2State.history.filter(x=>x.id!==l.id);remember('undo:'+todayS(),v2State.history);S.last=v2State.history.at(-1)||null;
 }catch(e){alert('Undo was not confirmed. It may already have been reversed. No duplicate reversal will be saved.')}finally{S.undoBusy=false;renderDock()}
}
function v2ReceiveRecognition(items){
 v2State.recognitions=(items||[]).filter(x=>x&&typeof x.id==='string'&&typeof x.sid==='string'&&typeof x.title==='string'&&['badge','gift','certificate'].includes(x.kind));
 v2State.recognitions.sort((a,b)=>Number(a.at?.toMillis?.()||a.at||0)-Number(b.at?.toMillis?.()||b.at||0));if(S.cls){refreshRecognitionTrim();showNextCelebration()}
}
function v2BadgeIcon(x){return typeof x.badgeId==='string'&&/^[a-z0-9-]{1,64}$/.test(x.badgeId)?'wb-badge-'+x.badgeId+(['curiosity-champion','creative-thinker','comeback-star','problem-solver','responsibility-hero','focus-master'].includes(x.badgeId)?'.svg':'.png'):null}
function refreshRecognitionTrim(){
 for(const c of document.querySelectorAll('#grid .card')){const old=$('.recognition-trim',c);if(old)old.remove();const types=new Map();
  for(const x of [...v2State.oldRecognitions,...v2State.recognitions])if(x.sid===c.dataset.sid&&x.kind==='badge'&&v2BadgeIcon(x))types.set(x.badgeId,x);
  const items=[...types.values()];c.classList.toggle('honored',items.length>0);if(!items.length)continue;
  const trim=el('div','recognition-trim');for(const x of items.slice(-4)){const im=new Image();im.src=v2BadgeIcon(x);im.alt=x.title;im.title=x.title;im.onerror=()=>im.remove();trim.append(im)}
  if(items.length>4)trim.append(el('span','more','+'+(items.length-4)));$('.av',c)?.append(trim)
 }
}
function showNextCelebration(){
 if(!S.cls||v2State.queueBusy||!$('#lock').hidden||!$('#popLayer').hidden)return;
 const seen=stored('recognitions',[]),item=v2State.recognitions.find(x=>!seen.includes(x.id)&&stuById(x.sid));
 if(!item)return;
 v2State.queueBusy=true;if(!remember('recognitions',[...seen,item.id])){v2State.queueBusy=false;return}
 const s=stuById(item.sid),icon=v2BadgeIcon(item),m=toolModal(`<h2>Wonderful achievement!</h2><canvas class="celebration-avatar"></canvas>${icon?'<img class="celebration-badge" alt="" src="'+icon+'">':''}<div class="recognition-student">${esc(s.name)}</div><div class="recognition-title">${esc(item.title)}</div><div class="confetti">✦ ★ ✧ ★ ✦</div>`);
 drawAvatar($('.celebration-avatar',m.p),s.look);tone();setTimeout(()=>{if(m.p.isConnected)m.close()},6500);
}
function openMoments(){
 const momentDate=todayS(),count=v2State.recognitions.filter(x=>{const t=x.at?.toMillis?.()||x.at;return typeof t==='number'&&ymd(new Date(t))===momentDate}).length;
 const st=students(),present=st.filter(x=>att(x.id)!=='absent'),ready=present.filter(x=>sup(x.id)==='brought');
 const m=toolModal(`<h2>Wonderly Moments</h2><div class="toolcenter"><div class="confetti">★ ✦ ★</div><p>${present.length} classmates present</p><p>${ready.length} came ready with supplies</p><p>${count} recognitions today</p><p>Every effort counts. Great work, ${esc(W.title)}!</p><button id="moment-cheer">Celebrate!</button></div>`);$('#moment-cheer',m.p).onclick=()=>tone()
}
