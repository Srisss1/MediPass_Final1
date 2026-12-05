const DOCS=['Medical certificate','Vaccination card','Blood test result','Chest X-ray','Dental certificate'];
const SLOTS=['8:00 AM','8:30 AM','9:00 AM','9:30 AM','1:00 PM','1:30 PM'];
const $=s=>document.querySelector(s);
const KEY=()=>window.MPAuth&&MPAuth.enabled?MPAuth.key():'mp';
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY()))||{}}catch(e){return{}}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const OK=['Review','Approved','Rejected'];
function normEmail(s){s=String(s||'').trim();return s.length<=254&&/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(s)?s:'';}
function clean(o){const r={docs:{},booking:null,admin:false,note:null,email:'',mail:false};
  try{for(const d of DOCS){const x=o.docs&&o.docs[d];
      if(x&&OK.includes(x.status))r.docs[d]={name:String(x.name||'').slice(0,100),status:x.status,reason:x.reason?String(x.reason).slice(0,200):undefined};}
    if(o.booking&&typeof o.booking.date==='string'&&SLOTS.includes(o.booking.time))r.booking={date:o.booking.date.slice(0,30),time:o.booking.time};
    if(o.note&&typeof o.note.text==='string')r.note={text:o.note.text.slice(0,1000),at:Number(o.note.at)||Date.now()};
    r.admin=!!o.admin;r.email=normEmail(o.email);r.mail=!!o.mail&&!!r.email;}catch(e){}return r;}
let S=clean(load());
let REVIEW=[];
const save=()=>{try{localStorage.setItem(KEY(),JSON.stringify(S))}catch(e){}};
const st=d=>S.docs[d]?S.docs[d].status:'Missing';
const approved=()=>DOCS.filter(d=>st(d)==='Approved').length;
const submitted=()=>DOCS.filter(d=>st(d)!=='Missing').length;

function render(){
  const a=approved(),s=submitted(),stage=S.booking?5:a===5?4:s===5?3:s>0?2:1;
  $('#steps').innerHTML=['Health form','Upload docs','Clinic review','Book slot','Cleared']
    .map((t,i)=>`<div class="${i<stage?'on':''}"><b>${i+1}</b>${t}</div>`).join('');
  $('#sSub').textContent=s+'/5';$('#sApp').textContent=a;
  $('#sBook').textContent=S.booking?S.booking.time:'—';
  $('#docList').innerHTML=DOCS.map((d,i)=>{const x=S.docs[d],t=st(d);
    return `<div class="doc"><div>${d}<small>${x?esc(x.name):'Not yet uploaded'}</small>${x&&x.reason?`<small style="color:var(--bad)">Reason: ${esc(x.reason)}</small>`:''}</div>
    <span class="tag ${t}">${t==='Review'?'Under review':t}</span>
    <button class="ghost" data-up="${i}">${t==='Rejected'?'Resubmit':x?'Replace':'Upload'}</button></div>`}).join('');
  if(!MPAuth.enabled)$('#adminList').innerHTML=DOCS.filter(d=>st(d)==='Review'||st(d)==='Approved'||st(d)==='Rejected').map(d=>{const i=DOCS.indexOf(d),t=st(d);
    return `<div class="doc"><div>${d}<small>Student · ${esc(S.docs[d].name)}</small></div><span class="tag ${t}">${t==='Review'?'Under review':t}</span>
    ${t==='Review'?`<button data-ap="${i}">Approve</button><button class="ghost" data-rj="${i}">Reject</button>`:''}</div>`}).join('')||'<p class="muted">No submitted documents yet.</p>';
  const ok=a===5;
  $('#bookBody').innerHTML=S.booking
   ?`<p>✅ Booked: <b>${esc(S.booking.date)}</b> at <b>${esc(S.booking.time)}</b> · LPU Cavite Clinic</p><button class="ghost" id="cancel">Cancel booking</button>`
   :!ok?`<p class="muted">🔒 Slot booking unlocks once all 5 documents are approved (${a}/5 approved).</p>`
   :`<select id="date">${[1,2,3,4,5].map(n=>{const d=new Date();d.setDate(d.getDate()+n);
      return `<option>${d.toLocaleDateString('en-PH',{weekday:'short',month:'short',day:'numeric'})}</option>`}).join('')}</select>
     <div class="slots">${SLOTS.map(t=>`<button data-t="${t}">${t}</button>`).join('')}</div>
     <button id="confirm" style="margin-top:12px" disabled>Confirm booking</button>`;
}

document.addEventListener('click',e=>{
  const t=e.target;
  if(t.dataset.v){document.querySelectorAll('.view,nav button').forEach(x=>x.classList.remove('on'));
    $('#'+t.dataset.v).classList.add('on');t.classList.add('on');}
  if(t.dataset.up!==undefined){$('#file').dataset.i=t.dataset.up;$('#file').click();}
  if(t.dataset.t){document.querySelectorAll('.slots button').forEach(b=>b.classList.remove('sel'));
    t.classList.add('sel');$('#confirm').disabled=false;}
  if(t.id==='confirm'){S.booking={date:$('#date').value,time:document.querySelector('.slots .sel').dataset.t};save();render();}
  if(t.id==='cancel'){S.booking=null;save();render();}
  if(t.dataset.ap!==undefined){S.docs[DOCS[t.dataset.ap]].status='Approved';delete S.docs[DOCS[t.dataset.ap]].reason;save();render();}
  if(t.dataset.rj!==undefined){const r=prompt('Rejection reason (e.g. blurry scan):','Document is blurry. Please resubmit a clearer scan.');
    if(r){S.docs[DOCS[t.dataset.rj]].status='Rejected';S.docs[DOCS[t.dataset.rj]].reason=r.slice(0,200);save();render();}}
  if(t.id==='role'){if(MPAuth.enabled){MPAuth.logout();return}S.admin=!S.admin;save();roleUI();}
  if(t.id==='login')MPAuth.login();
  if(t.id==='syncDocs')syncDocs(true);
  if(t.id==='reloadReview')loadReview();
  if(t.dataset.rva!==undefined)decide(REVIEW[t.dataset.rva],'Approved');
  if(t.dataset.rvr!==undefined){const x=REVIEW[t.dataset.rvr];const r=prompt('Rejection reason (e.g. blurry scan):','Document is blurry. Please resubmit a clearer scan.');if(r)decide(x,'Rejected',r);}
  if(t.id==='refresh')loadAdvisory();
  if(t.id==='mic')toggleVoice();
  if(t.id==='savePhone'){const raw=$('#phone').value.trim(),p=normEmail(raw),on=$('#smsOpt').checked;
    if(on&&!p){smsmsg('Enter a valid email address, e.g. name@example.com.','err');return}
    if(raw&&!p){smsmsg('That email address is not valid, e.g. name@example.com.','err');return}
    S.email=p;S.mail=on&&!!p;save();showPhone();smsmsg(S.mail?'✅ Email updates are on for '+S.email+'.':'Email updates are off.',S.mail?'ok':'warn');}
  if(t.id==='wipe'&&confirm('Delete all MediPass data: stored on this device (documents list, booking, notes, email address) and, if you are logged in, your review records on the MediPass server?')){
    if(MPAuth.enabled&&MPAuth.token())api('POST','/api/docs/delete').catch(()=>{});
    try{localStorage.removeItem(KEY());localStorage.removeItem('mpAdv')}catch(e){}
    S=clean({});$('#note').value='';say('','');dmsg('','');smsmsg('','');showPhone();showNote();render();roleUI();loadAdvisory();}
  if(t.id==='saveNote'){const v=$('#note').value.trim().slice(0,1000);if(!v){say('Nothing to save yet. Type or speak your note first.','warn');return}
    S.note={text:v,at:Date.now()};save();showNote();say('✅ Note saved.','ok');}
  if(t.id==='clearNote'){$('#note').value='';S.note=null;save();showNote();say('','');}
});
$('#file').addEventListener('change',async e=>{
  const f=e.target.files[0],i=e.target.dataset.i;e.target.value='';if(!f)return;
  if(!['application/pdf','image/jpeg'].includes(f.type)||f.size>5*1024*1024){alert('Only PDF/JPG up to 5MB are accepted.');return;}
  const d=DOCS[i];S.docs[d]={name:f.name.slice(0,100),status:'Review'};save();render();
  await verifyDoc(d,f);
});

// ---- API 1 + 2 via backend proxy: OCR.space (document check), then Brevo (email) ----
function dmsg(m,type){const s=$('#dmsg');s.textContent=m;s.className='vstat '+(m?type:'');}
async function shrink(f){   // free OCR plan accepts files up to 1 MB: resize large JPGs first
  if(f.type!=='image/jpeg'||f.size<=700*1024)return f;
  const bmp=await createImageBitmap(f);let sc=Math.min(1,1600/Math.max(bmp.width,bmp.height)),q=.8,blob=f;
  for(let k=0;k<6;k++){const c=document.createElement('canvas');c.width=Math.round(bmp.width*sc);c.height=Math.round(bmp.height*sc);
    c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
    blob=await new Promise(r=>c.toBlob(r,'image/jpeg',q));if(blob&&blob.size<=700*1024)return blob;sc*=.8;q=Math.max(.5,q-.08);}
  return blob;
}
const toB64=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=no;r.readAsDataURL(f);});
async function verifyDoc(d,f){
  const base=window.MEDIPASS_API||'';
  if(!base){dmsg('ℹ️ Submitted. Automatic checking is not configured, so clinic staff will review it.','warn');return}
  if(!navigator.onLine){dmsg(MPAuth.enabled?'📴 You are offline. Your upload is saved on this device only. Re-upload it when you are online to send it for checking and clinic review.':'📴 You are offline. Your upload is saved for clinic staff review. Automatic checking needs internet.','warn');return}
  dmsg('⏳ Checking “'+d+'” with OCR.space…','info');
  try{
    const g=await shrink(f);
    if(g.size>900*1024){dmsg('⚠️ This file is over the 1 MB limit of the free OCR service, so it is saved for clinic staff review. Try a smaller JPG.','warn');return}
    const body={docType:d,name:f.name.slice(0,100),mime:g.type||f.type,image:await toB64(g)};
    if(S.mail&&S.email)body.email=S.email;
    const r=await api('POST','/api/verify',body);
    const j=await r.json().catch(()=>null);
    if(!r.ok||!j||!['accepted','rejected','needs_review'].includes(j.outcome))throw new Error('verify '+r.status);
    if(!S.docs[d]||S.docs[d].name!==f.name.slice(0,100))return;
    const sms=j.notice==='sent'?' Email sent.':j.notice==='failed'?' (The email could not be sent.)':'';
    if(j.outcome==='accepted'){S.docs[d].status='Approved';delete S.docs[d].reason;save();render();dmsg('✅ “'+d+'” was verified and accepted.'+sms,'ok');}
    else if(j.outcome==='rejected'){S.docs[d].status='Rejected';S.docs[d].reason=String(j.reason||'Please resubmit a clearer file.').slice(0,200);save();render();dmsg('❌ “'+d+'” was rejected: '+S.docs[d].reason+sms,'err');}
    else{dmsg('🕒 “'+d+'” could not be confirmed automatically. Clinic staff will review it.'+sms,'warn');}
  }catch(err){if(err&&err.message==='expired')return;dmsg('⚠️ Automatic check is unavailable right now. Your upload is saved for clinic staff review.','warn');}
}
// ---- authenticated calls to the backend ----
async function api(method,p,body){
  const base=window.MEDIPASS_API||'',tk=MPAuth.enabled?MPAuth.token():null;
  if(!base||(MPAuth.enabled&&!tk))throw new Error('noauth');
  const h={};if(tk)h.Authorization='Bearer '+tk;if(body)h['Content-Type']='application/json';
  const r=await fetch(base+p,{method,headers:h,body:body?JSON.stringify(body):undefined});
  if(r.status===401&&MPAuth.enabled){MPAuth.expire();showGate('Your session expired. Please log in again.');throw new Error('expired');}
  return r;
}
async function syncDocs(manual){
  if(!MPAuth.enabled||!MPAuth.token()||!navigator.onLine){if(manual&&MPAuth.enabled)dmsg('📴 You are offline. Updates from the clinic need internet.','warn');return}
  try{const r=await api('GET','/api/docs');if(!r.ok)throw new Error('sync');const j=await r.json();let n=0;
    for(const d of DOCS){const x=j.docs&&j.docs[d];if(x&&OK.includes(x.status)){const c=S.docs[d];if(!c||c.status!==x.status||c.name!==x.name)n++;
      S.docs[d]={name:String(x.name||'').slice(0,100),status:x.status,reason:x.reason?String(x.reason).slice(0,200):undefined};}}
    save();render();if(manual)dmsg(n?'✅ Updated '+n+' document(s) from the clinic.':'Everything is up to date.',n?'ok':'info');
  }catch(e){if(manual&&!(e&&e.message==='expired'))dmsg('⚠️ Could not check for updates right now.','warn')}
}
function renderReview(msg){
  $('#adminList').innerHTML='<button class="ghost" id="reloadReview" type="button" style="margin-bottom:8px">Refresh queue</button>'+(msg?`<p class="muted">${esc(msg)}</p>`:REVIEW.length?REVIEW.map((x,i)=>
   `<div class="doc"><div>${esc(x.docType)}<small>${esc(x.student)} · ${esc(x.name)}</small><small>${esc(x.reason)}${x.confidence!=null?' (OCR confidence '+Math.round(x.confidence*100)+'%)':''}</small></div><span class="tag Review">Under review</span><button data-rva="${i}">Approve</button><button class="ghost" data-rvr="${i}">Reject</button></div>`).join(''):'<p class="muted">No documents are waiting for review.</p>');
}
async function loadReview(){
  if(!MPAuth.enabled||!MPAuth.isAdmin())return;
  renderReview('Loading…');
  try{const r=await api('GET','/api/admin/review');if(!r.ok)throw new Error('review '+r.status);REVIEW=(await r.json()).items||[];renderReview();}
  catch(e){if(!(e&&e.message==='expired'))renderReview('Could not load the review queue. Check your connection and tap Refresh.');}
}
async function decide(x,decision,reason){
  if(!x)return;
  try{const r=await api('POST','/api/admin/decision',{sub:x.sub,docType:x.docType,decision,reason});if(!r.ok)throw new Error('decision '+r.status);await loadReview();}
  catch(e){if(!(e&&e.message==='expired'))renderReview('Could not save the decision. Try again.');}
}
function showGate(msg){
  $('main').querySelectorAll('.view').forEach(v=>v.style.display='none');$('nav').style.display='none';$('#role').style.display='none';
  $('#gate').style.display='block';const g=$('#gateMsg');g.textContent=msg||MPAuth.error||'';g.className='vstat '+(g.textContent?'err':'');
}
function hideGate(){$('#gate').style.display='none';$('nav').style.display='';document.querySelectorAll('main .view').forEach(v=>v.style.display='');}
function showPhone(){$('#phone').value=S.email||'';$('#smsOpt').checked=!!S.mail;}
function smsmsg(m,type){const s=$('#smsmsg');s.textContent=m;s.className='vstat '+(m?type:'');}

// ---- Live API with offline handling (Open-Meteo, no API key) ----
const API='https://api.open-meteo.com/v1/forecast?latitude=14.38&longitude=120.88&current=temperature_2m,apparent_temperature,relative_humidity_2m&timezone=Asia%2FManila';
const num=v=>typeof v==='number'&&Number.isFinite(v);
function showAdv(d,stale){
  const c=d&&d.current;
  if(!c||!num(c.temperature_2m)||!num(c.apparent_temperature)||!num(c.relative_humidity_2m))throw new Error('bad data');
  const f=c.apparent_temperature;
  const tip=f>=41?'Danger heat: avoid long queues outdoors, hydrate, visit clinic if dizzy.':f>=33?'Hot: bring water to your clinic appointment.':'Comfortable conditions for your clinic visit.';
  $('#adv').innerHTML=`<b style="font-size:1.4rem">${c.temperature_2m}°C</b> <span class="muted">feels like ${f}°C · humidity ${c.relative_humidity_2m}%</span><p>${tip}</p>
   <p class="muted">${stale?'📴 Offline — showing last saved data from ':'Updated '}${new Date(Number(d.savedAt)||Date.now()).toLocaleString()}</p>`;
}
async function loadAdvisory(){
  $('#adv').textContent='Loading…';
  try{
    const r=await fetch(API);
    if(!r.ok)throw new Error('offline');
    const d=await r.json();showAdv(d,false);d.savedAt=Date.now();
    try{localStorage.setItem('mpAdv',JSON.stringify(d))}catch(e){}
  }catch(err){
    let d=null;try{d=JSON.parse(localStorage.getItem('mpAdv'))}catch(e){}
    if(d)showAdv(d,true);
    else $('#adv').innerHTML='📴 <b>You are offline.</b> Live campus advisory data can’t be retrieved right now. Reconnect and tap Refresh.';
  }
}


// ---- Voice input (Web Speech API) ----
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let rec=null,listening=false,base='',heard=false,failed=false;
function say(m,type){const s=$('#vstat');s.textContent=m;s.className='vstat '+(m?type:'');}
function showNote(){$('#saved').innerHTML=S.note?`<b>Saved note</b> (${new Date(S.note.at).toLocaleString()}):<br>${esc(S.note.text)}`:'';}
function resetMic(){listening=false;$('#mic').textContent='🎤 Speak';$('#mic').classList.remove('rec');}
function toggleVoice(){
  if(!SR){say('⚠️ Voice input is not supported in this browser. Please type your note instead (try Edge or Chrome for voice).','warn');return}
  if(listening){rec.stop();return}
  if(!navigator.onLine){say('📴 You are offline. Voice recognition needs an internet connection. You can still type your note.','warn');return}
  rec=new SR();rec.lang='en-PH';rec.interimResults=true;rec.continuous=false;rec.maxAlternatives=1;
  base=$('#note').value.trim();heard=false;failed=false;
  rec.onstart=()=>{listening=true;$('#mic').textContent='⏹ Stop';$('#mic').classList.add('rec');say('🎙️ Listening… speak now.','info');};
  rec.onresult=e=>{const txt=Array.from(e.results).map(r=>r[0].transcript).join('').trim();
    if(txt){heard=true;$('#note').value=((base?base+' ':'')+txt).slice(0,1000);}};
  rec.onerror=e=>{failed=true;const m={
    'not-allowed':'🚫 Microphone permission was denied. Allow it via the lock icon in the address bar (Site permissions → Microphone), then try again. You can still type.',
    'service-not-allowed':'🚫 Microphone or speech service is blocked. Allow microphone access in your browser settings. You can still type.',
    'no-speech':'🔇 No speech was detected. Tap Speak and try again, or type your note.',
    'audio-capture':'🎤 No microphone was found. Connect one, or type your note.',
    'network':'📴 Speech recognition needs an internet connection. Check your connection or type your note.',
    'aborted':'Voice input was cancelled.'}[e.error]||('❌ Voice input error ('+e.error+'). Please try again or type your note.');
    say(m,e.error==='aborted'?'warn':'err');};
  rec.onend=()=>{resetMic();if(failed)return;
    if(heard)say('✅ Voice captured. Review and edit the text below, then tap Save note.','ok');
    else say('🔇 No speech was detected. Tap Speak and try again, or type your note.','warn');};
  try{rec.start()}catch(err){resetMic();say('❌ Could not start voice input. Please try again or type your note.','err');}
}
function roleUI(){
  if(MPAuth.enabled){const a=MPAuth.isAdmin();const r=$('#role');r.style.display='';r.textContent=(a?'Admin':'Student')+' · Log out';r.title=(MPAuth.user()&&MPAuth.user().email)||'';$('#adminTab').style.display=a?'':'none';return;}
  const a=!!S.admin;$('#role').textContent=a?'Admin':'Student';$('#adminTab').style.display=a?'':'none';
  if(!a&&$('#admin').classList.contains('on'))document.querySelector('nav [data-v=dash]').click();
}
function net(){
  const on=navigator.onLine;
  $('#net').textContent=on?'Online':'Offline';$('#net').className='pill'+(on?'':' off');
  $('#banner').style.display=on?'none':'block';
}
addEventListener('online',()=>{net();loadAdvisory();syncDocs();});
addEventListener('focus',()=>syncDocs());
addEventListener('offline',()=>{net();loadAdvisory();});

if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js'));
async function start(){
  await MPAuth.ready;
  if(MPAuth.enabled){
    if(!MPAuth.mode()){showGate();return}
    S=clean(load());$('#syncDocs').style.display='';
  }
  hideGate();
  net();render();roleUI();showNote();showPhone();if(!SR)say('ℹ️ Voice input is not available in this browser. You can type your note instead.','warn');loadAdvisory();
  if(MPAuth.enabled&&MPAuth.token()){syncDocs();loadReview();}
}
start();
