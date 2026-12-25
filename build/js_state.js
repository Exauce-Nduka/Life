/* ---------- state, encryption, account ---------- */
let S=DEF(), TX=[], ST=[], KEY=null, USER='', saveTimer=null, hiddenAt=0, pendingGo=null, pq=Promise.resolve();
const ui={tab:'cockpit',plan:'month',pmonth:null,pq:null,pday:null,fmonth:null,gfilter:'open',plus:'career',sheet:null,rsub:'CAPM',auth:'login',msg:'',ok:false,busy:false,restore:null,confirmDel:false};
const LS='mv27:';
const lsGet=k=>{try{return JSON.parse(localStorage.getItem(LS+k))}catch{return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(LS+k,JSON.stringify(v))}catch{}};
const lsDel=k=>{try{localStorage.removeItem(LS+k)}catch{}};
const PREFS0={on:true,study:{on:true,t:'17:00'},money:{on:true,t:'18:30'},habits:{on:true,t:'20:30'},review:true,exams:true,people:true,lockSec:60};
let prefs=Object.assign({},PREFS0,lsGet('prefs')||{});
const savePrefs=()=>lsSet('prefs',prefs);
function merge(base,d){const o=Object.assign(base,d);o.cfg=Object.assign(DEF().cfg,d.cfg||{});return o}
const ITER=310000,enc=new TextEncoder(),dec=new TextDecoder();
const b64=u=>{u=new Uint8Array(u);let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function deriveKey(pw,salt,iter){const m=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:iter,hash:'SHA-256'},m,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function seal(key,obj){const iv=crypto.getRandomValues(new Uint8Array(12));const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(obj)));return {iv:b64(iv),ct:b64(ct)}}
async function openBox(key,box){const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(box.iv)},key,unb64(box.ct));return JSON.parse(dec.decode(pt))}
const hasAccount=()=>!!(lsGet('meta')&&lsGet('box'));
function persistNow(){pq=pq.then(async()=>{if(!KEY)return;try{lsSet('box',await seal(KEY,{S,TX,ST}))}catch{}});return pq}
function saveApp(){clearTimeout(saveTimer);saveTimer=setTimeout(()=>{persistNow();scheduleNotifs()},400)}
function putTx(t){TX.push(t);saveApp()}
function delTx(id){TX=TX.filter(t=>t.id!==id);saveApp()}
function putSt(t){ST.push(t);saveApp()}
function delSt(id){ST=ST.filter(t=>t.id!==id);saveApp()}
async function createAccount(user,pw){
  const salt=crypto.getRandomValues(new Uint8Array(16));
  KEY=await deriveKey(pw,salt,ITER);USER=user;S=DEF();TX=[];ST=[];
  lsSet('meta',{u:user,salt:b64(salt),iter:ITER,v:1});lsDel('fail');
  await persistNow();
}
async function unlock(pw){
  const meta=lsGet('meta'),box=lsGet('box');
  const key=await deriveKey(pw,unb64(meta.salt),meta.iter);
  const d=await openBox(key,box);
  KEY=key;USER=meta.u;S=merge(DEF(),d.S||{});TX=d.TX||[];ST=d.ST||[];lsDel('fail');
}
function lockLeft(){const f=lsGet('fail')||{n:0,until:0};return Math.max(0,Math.ceil((f.until-Date.now())/1000))}
function noteFail(){const f=lsGet('fail')||{n:0,until:0};f.n++;if(f.n>=5)f.until=Date.now()+Math.min(900,30*2**(f.n-5))*1000;lsSet('fail',f);return f}
function lockNow(){
  if(!KEY)return;clearTimeout(saveTimer);
  persistNow().then(()=>{KEY=null;S=DEF();TX=[];ST=[];USER=lsGet('meta')?.u||'';ui.auth='login';ui.msg='';ui.sheet=null;ui.confirmDel=false;$('#overlay').hidden=true;render()});
}
const inAuth=()=>!KEY||ui.auth==='notif';
function strength(p){let s=0;if(p.length>=8)s++;if(p.length>=12)s++;if(/[a-z]/.test(p)&&/[A-Z]/.test(p))s++;if((/\d/.test(p)&&/[^A-Za-z0-9]/.test(p))||p.length>=16)s++;return s}
const WEAK=['12345678','123456789','1234567890','password','motdepasse','azertyui','azertyuiop','qwertyui','00000000','11111111'];
function pwProblem(p,u){if(p.length<8)return 'Le mot de passe doit contenir au moins 8 caractères.';if(/^\d+$/.test(p))return 'Ajoute des lettres : des chiffres seuls sont trop faciles à deviner.';if(WEAK.includes(p.toLowerCase())||p.toLowerCase()===String(u).toLowerCase())return 'Ce mot de passe est trop courant. Choisis une phrase que toi seul connais.';return ''}

/* ---------- local reminders (Android notifications) ---------- */
const LN=window.Capacitor?.Plugins?.LocalNotifications;
const at=(d,hm)=>{const [h,m]=hm.split(':').map(Number);const x=parse(d);x.setHours(h,m,0,0);return x};
async function notifPerm(ask){
  if(!LN)return 'unavailable';
  try{let p=await LN.checkPermissions();if(p.display!=='granted'&&ask)p=await LN.requestPermissions();
    if(p.display==='granted'){try{await LN.createChannel({id:'rappels',name:'Rappels du plan',description:'Révision, finances, examens',importance:4,visibility:0,vibration:true})}catch{}}
    return p.display}catch{return 'unavailable'}
}
function buildNotifs(){
  const t=today(),now=Date.now(),L=[];
  const add=(id,d,hm,title,body,go)=>{const w=at(d,hm);if(w.getTime()<=now+15000)return;L.push({id,title,body,channelId:'rappels',smallIcon:'ic_stat_icon',schedule:{at:w,allowWhileIdle:true},extra:{go}})};
  for(let i=0;i<14;i++){const d=addD(t,i);
    if(prefs.study.on&&!(i===0&&minutesOn(t)>0))add(1000+i,d,prefs.study.t,'Temps de révision','25 minutes suffisent. Lance le chrono.','revision');
    if(prefs.money.on&&!(i===0&&(TX.some(x=>x.date===t)||S.cfg.noSpend[t])))add(1100+i,d,prefs.money.t,'Tes finances du jour','Note tes entrées et sorties, ou confirme qu’il n’y en a pas.','argent');
    if(prefs.habits.on&&!(i===0&&habitsOn(t).length>=S.habits.length))add(1200+i,d,prefs.habits.t,'Fin de journée','Coche tes habitudes et note ton énergie.','plans')}
  if(prefs.review){let d=t;while(parse(d).getDay()!==0)d=addD(d,1);
    for(let k=0;k<8;k++,d=addD(d,7))if(!S.reviews.some(r=>r.week===mondayOf(d)))add(2000+k,d,'19:00','Revue de la semaine','Cinq minutes : victoires, blocage, priorités.','plus')}
  if(prefs.review){for(let k=0;k<6;k++){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()+k);add(3000+k,monthEnd(iso(d).slice(0,7)),'18:00','Bilan du mois','Relis tes finances, ta révision et tes écarts.','argent')}}
  if(prefs.exams)exams().slice(0,3).forEach((e,ix)=>[[21,'dans 21 jours'],[7,'dans 7 jours'],[1,'demain'],[0,'aujourd’hui']].forEach(([n,l],j)=>add(4000+ix*10+j,addD(e.due,-n),n?'08:00':'07:00',e.title.replace(/ obtenu$/,'')+' : '+l,n?'Reprends tes examens blancs et tes erreurs.':'Bon courage. Tu as bien travaillé.','revision')));
  if(prefs.people)S.people.slice(0,20).forEach((p,ix)=>{let d=p.last?addD(p.last,p.every):addD(t,1);if(d<=t)d=addD(t,1);add(5000+ix,d,'09:00','Reprendre contact','Pense à donner des nouvelles à '+p.name+'.','plus')});
  S.gaps.filter(g=>!g.done&&g.revisit).slice(0,20).forEach((g,ix)=>add(6000+ix,g.revisit,'09:00','Point à revoir','Une erreur ou un écart attend sa révision.','ecarts'));
  const md=S.cfg.masterDate;[[30,'dans 30 jours'],[7,'dans 7 jours']].forEach(([n,l],j)=>add(7000+j,addD(md,-n),'09:00','Décision master '+l,'Salaire et épargne : où en es-tu ?','argent'));
  return L;
}
let schedBusy=false;
async function scheduleNotifs(){
  if(!LN||!KEY||!prefs.on||schedBusy)return;schedBusy=true;
  try{if((await notifPerm(false))!=='granted')return;
    const p=await LN.getPending();if(p.notifications.length)await LN.cancel({notifications:p.notifications.map(n=>({id:n.id}))});
    const l=buildNotifs();if(l.length)await LN.schedule({notifications:l})}catch{}finally{schedBusy=false}
}
async function clearNotifs(){try{const p=await LN?.getPending();if(p?.notifications?.length)await LN.cancel({notifications:p.notifications.map(n=>({id:n.id}))})}catch{}}
async function testNotif(){
  const r=await notifPerm(true);if(r!=='granted'){toast(LN?'Autorise les notifications dans les réglages Android':'Disponible seulement sur le téléphone');return}
  try{await LN.schedule({notifications:[{id:9999,title:'Test réussi',body:'Les rappels fonctionnent sur ce téléphone.',channelId:'rappels',smallIcon:'ic_stat_icon',schedule:{at:new Date(Date.now()+5000),allowWhileIdle:true}}]});toast('Notification dans 5 secondes')}catch{toast('Échec du test')}
}
async function exactState(){try{const r=await LN.checkExactNotificationSetting();return r.exact_alarm}catch{return 'granted'}}

/* ---------- backup ---------- */
async function exportBackup(){
  await persistNow();
  const payload=JSON.stringify({app:'mavie2027',v:1,meta:lsGet('meta'),box:lsGet('box')});
  const FS=window.Capacitor?.Plugins?.Filesystem,SH=window.Capacitor?.Plugins?.Share,name='mavie-sauvegarde-'+today()+'.json';
  if(!FS||!SH){toast('Sauvegarde disponible sur le téléphone');return}
  try{const r=await FS.writeFile({path:name,data:payload,directory:'CACHE',encoding:'utf8'});await SH.share({title:'Sauvegarde Ma vie de 2027',url:r.uri,dialogTitle:'Enregistrer la sauvegarde'})}catch{toast('Sauvegarde annulée')}
}
function readBackup(file){
  const r=new FileReader();
  r.onload=()=>{try{const j=JSON.parse(r.result);if(j.app!=='mavie2027'||!j.meta?.salt||!j.box?.ct)throw 0;ui.restore=j;ui.auth='restore';ui.msg='';render()}catch{ui.msg='Ce fichier n’est pas une sauvegarde valide.';render()}};
  r.readAsText(file);
}

/* ---------- auth screens ---------- */
const LOGO='<div class="logo"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg></div>';
const PT=(ic,b,s)=>`<div><i><svg viewBox="0 0 24 24">${ic}</svg></i><p style="margin:0"><b>${b}</b><span>${s}</span></p></div>`;
const pwField=(id,name,label,auto)=>`<label class="f"><span>${label}</span><div class="pw"><input type="password" id="${id}" name="${name}" autocomplete="${auto}" required><button type="button" data-act="showpw" data-id="${id}">Afficher</button></div></label>`;
function vAuth(){
  const a=ui.auth,msg=`<div class="msg ${ui.ok?'ok':''}" role="alert">${esc(ui.msg)}</div>`;
  if(a==='welcome')return `<div class="authbox">${LOGO}<h1>Ma vie de 2027</h1><p>Ton plan de l’année, ton argent et tes révisions, au même endroit.</p>
    <div class="pts">${PT('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>','Chiffré par ton mot de passe','Tes données restent sur ton téléphone. Personne d’autre ne peut les lire.')}${PT('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>','Rappels qui sonnent','Révision, finances, examens : même application fermée.')}${PT('<path d="M5 12a7 7 0 0 1 12-5l2 2M19 12a7 7 0 0 1-12 5l-2-2M19 5v4h-4M5 19v-4h4"/>','Fonctionne sans internet','Aucune connexion requise, aucune publicité.')}</div>
    <button class="btn pri" style="width:100%" data-act="auth" data-id="create">Créer mon compte</button>
    <label class="link" style="display:block;text-align:center;cursor:pointer">J’ai une sauvegarde<input type="file" accept=".json,application/json" hidden id="bfile"></label>${msg}</div>`;
  if(a==='create')return `<div class="authbox"><button class="link" data-act="auth" data-id="welcome">‹ Retour</button><h1>Créer mon compte</h1><p>Ce mot de passe chiffre tout. Choisis une phrase que tu retiendras.</p>
    <form data-form="create" autocomplete="off"><label class="f"><span>Mon prénom ou nom d’utilisateur</span><input type="text" name="user" maxlength="40" required autocomplete="username"></label>
    ${pwField('pw1','pw','Mot de passe','new-password')}<div class="meter" id="meter" data-s="0"><i></i><i></i><i></i><i></i></div><div class="sub" id="mlabel" style="margin-bottom:12px">8 caractères minimum</div>
    ${pwField('pw2','pw2','Confirmer le mot de passe','new-password')}
    <label class="ck"><input type="checkbox" name="ok" required><span>Je comprends que si j’oublie ce mot de passe, mes données ne pourront pas être récupérées. Je ferai une sauvegarde.</span></label>${msg}
    <button class="btn pri" style="width:100%" type="submit" ${ui.busy?'disabled':''}>${ui.busy?'Création en cours…':'Créer mon compte'}</button></form></div>`;
  if(a==='login'){const n=lockLeft(),ini=(USER||'?').trim().charAt(0).toUpperCase();
    return `<div class="authbox"><div class="avatar">${esc(ini)}</div><h1>Bonjour${USER?', '+esc(USER):''}</h1><p>Entre ton mot de passe pour déverrouiller.</p>
    <form data-form="login"><input type="text" name="user" value="${esc(USER)}" autocomplete="username" hidden>${pwField('pwl','pw','Mot de passe','current-password')}<div class="msg" id="lmsg" role="alert">${n?'Trop d’essais. Réessaie dans '+n+' s.':esc(ui.msg)}</div>
    <button class="btn pri" style="width:100%" type="submit" ${ui.busy||n?'disabled':''}>${ui.busy?'Vérification…':'Déverrouiller'}</button></form>
    <button class="link" data-act="auth" data-id="forgot">Mot de passe oublié ?</button></div>`}
  if(a==='forgot')return `<div class="authbox"><button class="link" data-act="auth" data-id="login">‹ Retour</button><h1>Mot de passe oublié</h1><p>Tes données sont chiffrées avec ce mot de passe : personne, pas même moi, ne peut les ouvrir sans lui.</p>
    <div class="card"><h3>Tu as une sauvegarde ?</h3><div class="sub" style="margin-bottom:10px">Restaure-la avec le mot de passe que tu avais au moment de la sauvegarde.</div><label class="btn" style="display:block;text-align:center;cursor:pointer">Choisir le fichier de sauvegarde<input type="file" accept=".json,application/json" hidden id="bfile"></label></div>
    <div class="card"><h3>Sinon, recommencer</h3><div class="sub" style="margin-bottom:10px">Cela efface le compte et toutes les données de ce téléphone.</div>${ui.confirmDel?`<button class="btn danger" style="width:100%" data-act="wipe">Oui, tout effacer</button>`:`<button class="btn danger" style="width:100%" data-act="wipeAsk">Effacer et recommencer</button>`}</div>${msg}</div>`;
  if(a==='restore')return `<div class="authbox"><button class="link" data-act="auth" data-id="${hasAccount()?'forgot':'welcome'}">‹ Retour</button><h1>Restaurer</h1><p>Compte de la sauvegarde : <b>${esc(ui.restore?.meta?.u||'')}</b>. Entre son mot de passe.</p>
    <form data-form="restore">${pwField('pwr','pw','Mot de passe de la sauvegarde','current-password')}${msg}<button class="btn pri" style="width:100%" type="submit" ${ui.busy?'disabled':''}>${ui.busy?'Vérification…':'Restaurer'}</button></form></div>`;
  if(a==='notif')return `<div class="authbox">${LOGO}<h1>Active tes rappels</h1><p>Android fera sonner ton téléphone aux heures choisies, même application fermée.</p>
    <div class="card"><div class="sw2"><div class="grow"><b>Révision</b></div><input type="time" value="${prefs.study.t}" data-chg="pref" data-k="study.t" aria-label="Heure du rappel de révision"></div><div class="sw2"><div class="grow"><b>Finances du jour</b></div><input type="time" value="${prefs.money.t}" data-chg="pref" data-k="money.t" aria-label="Heure du rappel finances"></div><div class="sw2"><div class="grow"><b>Fin de journée</b></div><input type="time" value="${prefs.habits.t}" data-chg="pref" data-k="habits.t" aria-label="Heure du rappel habitudes"></div></div>
    <div class="sub" style="margin-bottom:16px">Le contenu des rappels reste générique : aucun montant ni nom ne s’affiche sur l’écran verrouillé.</div>${msg}
    <button class="btn pri" style="width:100%" data-act="notifOn">Activer les rappels</button><button class="link" style="display:block;margin:0 auto" data-act="notifLater">Plus tard</button></div>`;
  return '';
}
