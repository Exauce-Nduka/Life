/* ---------- account, reminders, backup: actions ---------- */
const setMsg=t=>{const e=document.querySelector('.msg');if(e)e.textContent=t};
const setBusy=(f,b)=>{const x=f.querySelector('button[type=submit]');if(x)x.disabled=b};
function afterUnlock(){
  scheduleNotifs();
  if(pendingGo){const g=pendingGo;pendingGo=null;acts.tab({dataset:{id:g}})}
  else{const c=alerts().find(a=>a.lvl==='crit');if(c)toast(c.title)}
}
function finishOnboard(){ui.auth='';ui.tab='cockpit';ui.msg='';render();scheduleNotifs()}
Object.assign(acts,{
  auth:el=>{ui.auth=el.dataset.id;ui.msg='';ui.confirmDel=false;render()},
  showpw:el=>{const i=document.getElementById(el.dataset.id);const s=i.type==='password';i.type=s?'text':'password';el.textContent=s?'Masquer':'Afficher'},
  wipeAsk:()=>{ui.confirmDel=true;render()},
  wipe:async()=>{await clearNotifs();['meta','box','fail','timer'].forEach(lsDel);USER='';KEY=null;S=DEF();TX=[];ST=[];ui.auth='welcome';ui.confirmDel=false;render()},
  lock:()=>lockNow(),
  notifOn:async()=>{const r=await notifPerm(true);if(r==='granted'){prefs.on=true;savePrefs();finishOnboard()}else{ui.msg=r==='unavailable'?'Les rappels fonctionnent seulement dans l’application installée sur le téléphone.':'Notifications refusées. Tu pourras les activer dans Plus, Rappels.';ui.ok=false;prefs.on=false;savePrefs();render()}},
  notifLater:()=>{prefs.on=false;savePrefs();finishOnboard()},
  notifToggle:async()=>{if(!prefs.on){const r=await notifPerm(true);if(r!=='granted'){toast('Autorise les notifications dans les réglages Android');return}prefs.on=true;savePrefs();scheduleNotifs()}else{prefs.on=false;savePrefs();clearNotifs()}render()},
  prefOn:el=>{prefs[el.dataset.id].on=!prefs[el.dataset.id].on;savePrefs();scheduleNotifs();render()},
  prefB:el=>{prefs[el.dataset.id]=!prefs[el.dataset.id];savePrefs();scheduleNotifs();render()},
  testNotif:()=>testNotif(),
  exactFix:()=>{try{window.MV.LocalNotifications.changeExactNotificationSetting()}catch{}},
  exportBackup:()=>exportBackup(),
  delAsk:()=>{ui.confirmDel=true;render()},
});
Object.assign(chg,{
  pref:el=>{const [a,b]=el.dataset.k.split('.');if(el.value){prefs[a][b]=el.value;savePrefs();if(KEY)scheduleNotifs()}},
  lockSec:el=>{prefs.lockSec=+el.value;savePrefs()},
});
Object.assign(forms,{
  create:async f=>{
    const u=V(f,'user').trim(),p=V(f,'pw'),p2=V(f,'pw2');
    if(u.length<2)return setMsg('Entre au moins 2 caractères pour ton nom.');
    const pr=pwProblem(p,u);if(pr)return setMsg(pr);
    if(p!==p2)return setMsg('Les deux mots de passe ne sont pas identiques.');
    setBusy(f,true);setMsg('');
    try{await createAccount(u,p);ui.auth='notif';ui.msg='';render()}catch{setBusy(f,false);setMsg('Création impossible sur cet appareil.')}
  },
  login:async f=>{
    if(lockLeft())return;
    const pw=V(f,'pw');if(!pw)return;setBusy(f,true);setMsg('');
    try{await unlock(pw);ui.auth='';ui.msg='';render();afterUnlock()}
    catch{noteFail();const n=lockLeft();setMsg(n?'Trop d’essais. Réessaie dans '+n+' s.':'Mot de passe incorrect.');f.elements.pw.value='';setBusy(f,!!n);if(n)setTimeout(()=>{if(!KEY&&ui.auth==='login')render()},n*1000+200)}
  },
  restore:async f=>{
    const pw=V(f,'pw'),b=ui.restore;if(!b||!pw)return;setBusy(f,true);setMsg('');
    try{const key=await deriveKey(pw,unb64(b.meta.salt),b.meta.iter);const d=await openBox(key,b.box);
      lsSet('meta',b.meta);lsSet('box',b.box);lsDel('fail');KEY=key;USER=b.meta.u;S=merge(DEF(),d.S||{});TX=d.TX||[];ST=d.ST||[];ui.restore=null;ui.auth='';render();afterUnlock();toast('Sauvegarde restaurée')}
    catch{setBusy(f,false);setMsg('Mot de passe incorrect pour cette sauvegarde.')}
  },
  changePw:async f=>{
    const cur=V(f,'cur'),n1=V(f,'n1'),n2=V(f,'n2'),meta=lsGet('meta');
    const pr=pwProblem(n1,USER);if(pr)return toast(pr);if(n1!==n2)return toast('Les deux nouveaux mots de passe sont différents');
    setBusy(f,true);
    try{await persistNow();const k=await deriveKey(cur,unb64(meta.salt),meta.iter);await openBox(k,lsGet('box'));
      const salt=crypto.getRandomValues(new Uint8Array(16));KEY=await deriveKey(n1,salt,ITER);lsSet('meta',{u:meta.u,salt:b64(salt),iter:ITER,v:1});await persistNow();
      f.reset();toast('Mot de passe changé. Refais une sauvegarde.')}
    catch{toast('Mot de passe actuel incorrect')}
    setBusy(f,false);
  },
  del:async f=>{if(V(f,'c').trim().toUpperCase()!=='SUPPRIMER')return toast('Tape SUPPRIMER pour confirmer');await acts.wipe()},
});
document.addEventListener('change',e=>{if(e.target.id==='bfile'&&e.target.files[0])readBackup(e.target.files[0])});
document.addEventListener('input',e=>{if(e.target.id==='pw1'){const s=strength(e.target.value),m=$('#meter');if(m){m.dataset.s=e.target.value?Math.max(1,s):0;$('#mlabel').textContent=e.target.value?['Faible','Faible','Moyen','Bon','Fort'][s]:'8 caractères minimum'}}});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){hiddenAt=Date.now();clearTimeout(saveTimer);persistNow();if(KEY)scheduleNotifs()}
  else if(KEY&&Date.now()-hiddenAt>prefs.lockSec*1000)lockNow();
  else render();
});
async function setupNative(){
  const M=window.MV;if(!M)return;
  try{M.App.addListener('backButton',()=>{if(ui.sheet)return closeSheet();if(inAuth()){if(['create','forgot','restore'].includes(ui.auth)){ui.auth=hasAccount()?'login':'welcome';render()}else M.App.exitApp();return}if(ui.tab!=='cockpit')return acts.tab({dataset:{id:'cockpit'}});M.App.exitApp()})}catch{}
  try{M.LocalNotifications.addListener('localNotificationActionPerformed',e=>{const g=e.notification?.extra?.go;if(!g)return;if(KEY)acts.tab({dataset:{id:g}});else pendingGo=g})}catch{}
}
async function boot(){
  ui.tab=lsGet('tab')||'cockpit';USER=lsGet('meta')?.u||'';ui.auth=hasAccount()?'login':'welcome';
  render();setupNative();
}
