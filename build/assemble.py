import re
s=open('old.html',encoding='utf8').read()
def rep(old,new,cnt=1):
    global s
    assert s.count(old)>=1,old[:60]
    s=s.replace(old,new) if cnt==0 else s.replace(old,new,cnt)
# head
s=re.sub(r'<meta name="claude:[^>]*>\n','',s)
s=re.sub(r'<link rel="stylesheet" href="https://fonts.googleapis.com[^>]*>\n','',s)
rep('</style>',open('css_add.css',encoding='utf8').read()+'</style>')
rep('<span class="pill" id="sync">Chargement</span>','<button class="bell" data-act="lock" aria-label="Verrouiller l’application"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></button>')
# state block
a=s.index('/* ---------- state + storage ---------- */');b=s.index('/* ---------- computations ---------- */')
s=s[:a]+open('js_state.js',encoding='utf8').read()+'\n'+s[b:]
s=s.replace("const LN=window.Capacitor?.Plugins?.LocalNotifications;","const LN=window.MV?.LocalNotifications;")
s=s.replace("window.Capacitor?.Plugins?.Filesystem,SH=window.Capacitor?.Plugins?.Share","window.MV?.Filesystem,SH=window.MV?.Share")
# cockpit
rep("<h2>${hello}</h2>","<h2>${hello}${USER?', '+esc(USER):''}</h2>")
rep("""<div class="row" style="margin-top:12px"><button class="btn pri grow" data-act="tab" data-id="revision">Réviser</button><button class="btn grow" data-act="openTx">Noter un mouvement</button></div></div>`;""","""</div>${(()=>{const n=nextAction();return `<div class="focus"><b>${esc(n.t)}</b><span>${esc(n.d)}</span>${n.l?`<button class="btn" data-act="${n.act||'tab'}" data-id="${n.go||''}">${esc(n.l)}</button>`:''}</div>`})()}</div>`;""")
rep("function vCockpit(){","""function nextAction(){const t=today(),st=tState();
  if(st.run)return{t:'Chrono en cours',d:'Termine ta séance quand tu as fini.',go:'revision',l:'Voir le chrono'};
  if(!minutesOn(t))return{t:'Réviser 25 minutes',d:'Une séance courte vaut mieux qu’aucune.',go:'revision',l:'Lancer le chrono'};
  if(!TX.some(x=>x.date===t)&&!S.cfg.noSpend[t])return{t:'Noter tes mouvements d’argent',d:'Entrées et sorties, avec le motif.',act:'openTx',l:'Noter'};
  if(habitsOn(t).length<S.habits.length)return{t:'Terminer tes habitudes',d:(S.habits.length-habitsOn(t).length)+' restante(s) aujourd’hui.',go:'plans',l:'Voir'};
  return{t:'Journée bien tenue',d:'Repose-toi. Demain est déjà planifié.'}}
function vCockpit(){""")
# plus
rep("const L=[['career','Carrière'],['people','Réseau'],['review','Revue'],['settings','Réglages']];","const L=[['career','Carrière'],['people','Réseau'],['review','Revue'],['notif','Rappels'],['account','Compte'],['settings','Réglages']];")
a=s.index("""    s+=`<div class="card"><h2>Rappels</h2><div class="sub">Les rappels apparaissent""");b=s.index("\n",a)
s=s[:a]+s[b+1:]
rep("  return s;\n}\n\n/* ---------- render ---------- */","""  if(ui.plus==='notif'){
    const R=(k,l)=>`<div class="sw2"><div class="grow"><b>${l}</b></div><input type="time" value="${prefs[k].t}" data-chg="pref" data-k="${k}.t" aria-label="Heure ${l}"><button class="chip" aria-pressed="${prefs[k].on}" data-act="prefOn" data-id="${k}">${prefs[k].on?'Oui':'Non'}</button></div>`;
    const T=(k,l,d)=>`<div class="sw2"><div class="grow"><b>${l}</b><span class="sub">${d}</span></div><button class="chip" aria-pressed="${prefs[k]}" data-act="prefB" data-id="${k}">${prefs[k]?'Oui':'Non'}</button></div>`;
    s+=`<div class="card"><h2>Rappels sur le téléphone</h2><div class="sw2"><div class="grow"><b>Notifications</b><span class="sub">Elles sonnent même application fermée.</span></div><button class="chip" aria-pressed="${prefs.on}" data-act="notifToggle">${prefs.on?'Activées':'Désactivées'}</button></div><div id="exactMsg"></div>${R('study','Révision')}${R('money','Finances du jour')}${R('habits','Fin de journée')}${T('review','Revues et bilans','Dimanche soir, fin de mois')}${T('exams','Examens','Dans 21 jours, 7 jours, la veille, le jour J')}${T('people','Réseau et écarts à revoir','Quand une date arrive')}<button class="btn" style="margin-top:12px;width:100%" data-act="testNotif">Envoyer un test dans 5 secondes</button><div class="sub" style="margin-top:10px">Le texte des rappels ne contient ni montant ni nom, et reste masqué sur l’écran verrouillé. Le rappel d’aujourd’hui est supprimé si tu as déjà fait l’action.</div></div>`;
    if(LN)exactState().then(st=>{const e=$('#exactMsg');if(e&&st!=='granted')e.innerHTML='<div class="warnbox">Android demande une autorisation pour les alarmes précises. Sans elle, les rappels peuvent arriver avec quelques minutes de retard.<br><button class="btn sm" style="margin-top:8px" data-act="exactFix">Autoriser</button></div>'});
  }
  if(ui.plus==='account'){
    s+=`<div class="card"><h2>Compte</h2><div class="sw2"><div class="grow"><b>${esc(USER)}</b><span class="sub">Données chiffrées sur ce téléphone</span></div><button class="btn sm" data-act="lock">Verrouiller</button></div><label class="f" style="margin-top:12px"><span>Verrouillage automatique</span><select data-chg="lockSec">${[[0,'Dès que je quitte l’application'],[60,'Après 1 minute'],[300,'Après 5 minutes'],[900,'Après 15 minutes']].map(o=>`<option value="${o[0]}" ${prefs.lockSec===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select></label></div>`;
    s+=`<div class="card"><h2>Sauvegarde</h2><div class="sub" style="margin-bottom:10px">Le fichier est chiffré avec ton mot de passe. Envoie-le sur ton e-mail ou ton cloud : c’est ta seule protection si tu perds ou changes de téléphone.</div><button class="btn pri" style="width:100%" data-act="exportBackup">Exporter une sauvegarde</button></div>`;
    s+=`<form class="card" data-form="changePw" autocomplete="off"><h2>Changer le mot de passe</h2>${pwField('cpw0','cur','Mot de passe actuel','current-password')}${pwField('cpw1','n1','Nouveau mot de passe','new-password')}${pwField('cpw2','n2','Confirmer','new-password')}<button class="btn" type="submit">Changer</button></form>`;
    s+=ui.confirmDel?`<form class="card" data-form="del"><h2>Supprimer le compte</h2><div class="sub" style="margin-bottom:10px">Toutes les données de ce téléphone seront effacées. Tape SUPPRIMER pour confirmer.</div><label class="f"><span>Confirmation</span><input type="text" name="c" autocomplete="off"></label><button class="btn danger" type="submit">Supprimer définitivement</button></form>`:`<div class="card"><h2>Supprimer le compte</h2><div class="sub" style="margin-bottom:10px">Efface le compte et toutes les données de ce téléphone.</div><button class="btn danger" data-act="delAsk">Supprimer mon compte</button></div>`;
  }
  return s;
}

/* ---------- render ---------- */""")
rep("function render(){\n","function render(){\n  document.body.classList.toggle('auth',inAuth());\n  if(inAuth()){$('#view').innerHTML=vAuth();$('#fab').hidden=true;return}\n")
# tail: remove old boot/visibility
rep("document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});\n","")
a=s.index("boot().then(")
b=s.index("\n",a)
s=s[:a]+open('js_extra.js',encoding='utf8').read()+"\nboot();"+s[b:]
# strip duplicated old boot header comment leftovers: none
s=s.replace("<title>Ma vie de 2027</title>\n","")
head='''<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'">
<title>Ma vie de 2027</title>
'''
s=head+s.replace('<meta name="claude:viewport-fit-sides" content="cover">\n','')
s=s.replace('<div id="toast" hidden></div>','<div id="toast" hidden></div>\n<script src="cap.js"></script>')
s+="\n</body></html>\n"
s=s.replace('</head>','')  # none
# put body: insert </head><body> before first <header
s=s.replace('<header class="top">','</head><body>\n<header class="top">',1)
open('../www/index.html','w',encoding='utf8').write(s)
print(len(s))
