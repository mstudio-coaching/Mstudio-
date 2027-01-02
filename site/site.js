(function(){
  var C=window.MSTUDIO||{},page=document.body.dataset.page||"";
  var SIRET=""; // à compléter, ex. "123 456 789 00012"
  var si=document.getElementById("siret");if(si&&SIRET)si.textContent=", SIRET "+SIRET;
  var yr=document.getElementById("yr");if(yr)yr.textContent=new Date().getFullYear();
  var top=document.getElementById("top");addEventListener("scroll",function(){top.classList.toggle("sc",scrollY>8)},{passive:true});
  var cur=document.querySelector('.tabs a[aria-current="page"]');if(cur&&cur.scrollIntoView)cur.scrollIntoView({inline:"center",block:"nearest"});
  /* barre mobile */
  var mbar=document.getElementById("mbar");
  function upd(){if(mbar)mbar.classList.toggle("on",page!=="bilan.html"&&scrollY>420)}
  addEventListener("scroll",upd,{passive:true});
  /* partager au binôme */
  var sh=document.getElementById("share2");if(sh)sh.addEventListener("click",function(){var u=location.href.replace(/[^\/]*$/,"");var d={title:"M'Studio Coaching",text:"On s'entraîne à deux ? Séance duo avec une coach sportive, 35 € chacun :",url:u};if(navigator.share)navigator.share(d).catch(function(){});else if(navigator.clipboard)navigator.clipboard.writeText(d.text+" "+d.url).then(function(){sh.textContent="Lien copié, envoie-le"})});
  /* quiz */
  var qz=document.getElementById("qz"),qres=document.getElementById("qres");
  if(qz)qz.addEventListener("change",function(){var a=(qz.querySelector('input[name="q1"]:checked')||{}).value,b=(qz.querySelector('input[name="q2"]:checked')||{}).value;if(!a||b===undefined)return;
    var R=a==="mix"?(b==="2"?["Mixte 4","199 € par mois","Une séance en présentiel chaque semaine pour la technique, et ton programme à distance le reste du temps."]:["Mixte 2","129 € par mois","Deux séances en présentiel par mois, et ton programme à distance entre les deux."]):a==="dist"?["Suivi à distance","60 € par mois","Ton programme sur mesure dans l'appli, ajusté chaque semaine. Tu peux ajouter une séance en présentiel de temps en temps."]:
      a==="duo"?(b==="2"?["Carte 5 séances duo","315 €, soit 63 € la séance à deux","Idéal pour vous motiver à deux chaque semaine, à prix partagé."]:["Séance duo","70 €, soit 35 € par personne","Pour vous entraîner ensemble, à votre rythme."]):
      b==="2"?["Carte 5 séances","200 €, soit 40 € la séance","Le bon choix pour une progression régulière."]:["Séance d'une heure","45 €","Une séance rien que pour toi, quand tu veux. Tu pourras passer à la carte 5 séances quand tu prends le rythme."];
    qres.innerHTML='<div class="k">Ma suggestion</div><h3>'+R[0]+'</h3><div class="pr">'+R[1]+'</div><p>'+R[2]+'</p><p style="margin:0 0 16px">On commence de toute façon par le bilan offert, pour ajuster ensemble.</p><a class="btn btn-dark" href="bilan.html?f='+encodeURIComponent(R[0])+'">Réserver mon bilan offert</a>';qres.classList.add("on")});
  /* minuteur de repos */
  var tt=document.getElementById("tt"),tgo=document.getElementById("tgo"),tint=null;
  if(tgo)tgo.addEventListener("click",function(){if(tint){clearInterval(tint);tint=null;tt.textContent="0:45";tgo.textContent="Lancer le repos";return}var left=45;tgo.textContent="Arrêter";tint=setInterval(function(){left--;tt.textContent="0:"+String(left).padStart(2,"0");if(left<=0){clearInterval(tint);tint=null;tt.textContent="C'est reparti";tgo.textContent="Relancer le repos";try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(x){}}},1000)});

  function lead(o){if(!C.SUPABASE_URL||!C.SUPABASE_ANON_KEY)return Promise.reject(new Error("cfg"));return fetch(C.SUPABASE_URL+"/rest/v1/leads",{method:"POST",headers:{"apikey":C.SUPABASE_ANON_KEY,"Authorization":"Bearer "+C.SUPABASE_ANON_KEY,"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify(o)}).then(function(r){if(!r.ok)throw new Error(r.status);if(C.NTFY_TOPIC){try{fetch("https://ntfy.sh/"+C.NTFY_TOPIC,{method:"POST",headers:{"Title":"Nouvelle demande (site)","Tags":"sparkles"},body:o.nom+" · "+o.contact+"\n"+o.message}).catch(function(){})}catch(x){}}})}
  /* guide offert */
  var gf=document.getElementById("gf");if(gf)gf.addEventListener("submit",function(e){e.preventDefault();var n=document.getElementById("g_nom").value.trim(),m=document.getElementById("g_mail").value.trim(),o=document.getElementById("g_out"),b=document.getElementById("g_go"),box=gf.closest(".guide");o.className="gmsg";o.textContent="";
    if(n.length<2){o.textContent="Indique ton prénom.";o.className="gmsg err";return}if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)){o.textContent="Indique un e-mail valide.";o.className="gmsg err";return}
    b.disabled=true;b.textContent="Envoi…";lead({nom:n,contact:m,message:"📘 Guide offert « 4 semaines pour reprendre » (via le site)",parrain_nom:"Site internet",statut:"nouveau"}).catch(function(){}).then(function(){box.classList.add("ok")})});
  /* programmes */
  document.addEventListener("click",function(e){var t=e.target.closest("[data-prog]");if(!t)return;var r=document.querySelector('input[name="prog"][value="'+t.dataset.prog+'"]');if(r)r.checked=true});
  var pf=document.getElementById("pf");if(pf)pf.addEventListener("submit",function(e){e.preventDefault();var o=document.getElementById("p_out"),b=document.getElementById("p_go"),pr=(pf.querySelector('input[name="prog"]:checked')||{}).value,n=document.getElementById("p_nom").value.trim(),c=document.getElementById("p_contact").value.trim();o.className="msg";o.textContent="";
    function err(t){o.textContent=t;o.className="msg err"}
    if(!pr)return err("Choisis ton programme.");if(n.length<2)return err("Indique ton prénom et ton nom.");if(!(/@.+\./.test(c)||c.replace(/[^\d]/g,"").length>=9))return err("Indique un numéro de téléphone ou un e-mail valide.");if(!document.getElementById("p_rgpd").checked)return err("Coche la case pour accepter que je te recontacte.");
    b.disabled=true;b.textContent="Envoi…";lead({nom:n,contact:c,message:"💪 Programme en autonomie : "+pr+" (49 €) (via le site)",parrain_nom:"Site internet",statut:"nouveau"}).then(function(){document.getElementById("pbox").classList.add("sent2");document.getElementById("p_done").focus()}).catch(function(){b.disabled=false;b.textContent="Envoyer ma demande";err("L'envoi n'a pas marché. Écris-moi sur WhatsApp au 06 72 19 68 22.")})});
  /* formulaire de bilan */
  var f=document.getElementById("f");if(!f)return;
  var out=document.getElementById("out"),go=document.getElementById("go"),box=document.getElementById("formBox");
  var FMT={"Séance d'une heure":"Présentiel","Carte 5 séances":"Présentiel","Séance duo":"En duo","Carte 5 séances duo":"En duo","Suivi à distance":"À distance","Mixte 2":"Mixte","Mixte 4":"Mixte"};
  function duoVis(){var r=f.querySelector('input[name="fmt"]:checked');document.getElementById("duoF").hidden=!(r&&r.value==="En duo");var rf=document.getElementById("refF");if(rf)rf.hidden=!/élève/.test(f.src.value||"")}
  f.addEventListener("change",duoVis);
  var qp=new URLSearchParams(location.search),pick=qp.get("f")||"",test=qp.get("test")||"";if(qp.get("gift")==="1"){location.replace("offrir.html");return}
  if(pick&&FMT[pick]){var r=f.querySelector('input[name="fmt"][value="'+FMT[pick]+'"]');if(r)r.checked=true;duoVis()}
  if(test){document.getElementById("msg").value="J'ai fait le test de forme : "+test.slice(0,80)+". "}
  function fail(t){out.textContent=t;out.className="msg err"}
  f.addEventListener("submit",function(e){
    e.preventDefault();out.textContent="";out.className="msg";
    var nom=f.nom.value.trim(),contact=f.contact.value.trim(),msg=f.msg.value.trim();
    var obj=[].slice.call(f.querySelectorAll('input[name="obj"]:checked')).map(function(x){return x.value});
    var fmt=(f.querySelector('input[name="fmt"]:checked')||{}).value||"",duo=f.duo.value.trim();
    var dispo=[].slice.call(f.querySelectorAll('input[name="dispo"]:checked')).map(function(x){return x.value});
    var src=(f.src.value||"").split("|"),ref=(f.ref&&f.ref.value||"").trim();
    if(nom.length<2){fail("Indique ton prénom et ton nom.");f.nom.focus();return}
    var digits=contact.replace(/[^\d]/g,"");
    if(!(/@.+\./.test(contact)||digits.length>=9)){fail("Indique un numéro de téléphone ou un e-mail valide.");f.contact.focus();return}
    if(!document.getElementById("rgpd").checked){fail("Coche la case pour accepter que je te recontacte.");return}
    var message=[pick?"Formule : "+pick:"",obj.length?"Objectif : "+obj.join(", "):"",fmt?"Format : "+fmt+(fmt==="En duo"&&duo?" avec "+duo:""):"",dispo.length?"Dispo : "+dispo.join(", "):"",src[1]?"Recommandée par une élève"+(ref?" : "+ref:""):"",msg,"(via le site)"].filter(Boolean).join(" · ");
    if(!C.SUPABASE_URL||!C.SUPABASE_ANON_KEY){fail("L'envoi n'a pas marché. Écris-moi sur Instagram : @mstudio_coaching.");return}
    go.disabled=true;go.textContent="Envoi…";
    fetch(C.SUPABASE_URL+"/rest/v1/leads",{method:"POST",headers:{"apikey":C.SUPABASE_ANON_KEY,"Authorization":"Bearer "+C.SUPABASE_ANON_KEY,"Content-Type":"application/json","Prefer":"return=minimal"},
      body:JSON.stringify({nom:nom,contact:contact,message:message,parrain_nom:src[0]||"Site internet",statut:"nouveau"})})
    .then(function(r){if(!r.ok)throw new Error(r.status);
      if(C.NTFY_TOPIC){try{fetch("https://ntfy.sh/"+C.NTFY_TOPIC,{method:"POST",headers:{"Title":"Nouvelle demande de bilan (site)","Tags":"sparkles"},body:nom+" · "+contact+(message?"\n"+message:"")}).catch(function(){})}catch(x){}}
      box.classList.add("sent");document.getElementById("done").focus()})
    .catch(function(){go.disabled=false;go.textContent="Envoyer ma demande";fail("L'envoi n'a pas marché. Réessaie, ou écris-moi sur WhatsApp au 06 72 19 68 22.")});
  });
})();
(function(){
  var C=window.MSTUDIO||{};
  function $(i){return document.getElementById(i)}
  function lead(o){if(!C.SUPABASE_URL||!C.SUPABASE_ANON_KEY)return Promise.reject(new Error("cfg"));return fetch(C.SUPABASE_URL+"/rest/v1/leads",{method:"POST",headers:{"apikey":C.SUPABASE_ANON_KEY,"Authorization":"Bearer "+C.SUPABASE_ANON_KEY,"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify(o)}).then(function(r){if(!r.ok)throw new Error(r.status);if(C.NTFY_TOPIC){try{fetch("https://ntfy.sh/"+C.NTFY_TOPIC,{method:"POST",headers:{"Title":"Nouvelle demande (site)","Tags":"sparkles"},body:o.nom+" · "+o.contact+"\n"+o.message}).catch(function(){})}catch(x){}}})}
  function okContact(c){return /@.+\./.test(c)||c.replace(/[^\d]/g,"").length>=9}
  function fr(n,d){return Number(n).toLocaleString("fr-FR",{maximumFractionDigits:d||0})}
  function esc(t){return String(t).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
  /* ---- bandeau piloté depuis l'appli ---- */
  var an=$("annc");
  if(an&&C.SUPABASE_URL&&C.SUPABASE_ANON_KEY){
    fetch(C.SUPABASE_URL+"/rest/v1/coach_items?kind=eq.site&select=data&order=updated_at.desc&limit=1",{headers:{"apikey":C.SUPABASE_ANON_KEY,"Authorization":"Bearer "+C.SUPABASE_ANON_KEY}}).then(function(r){return r.ok?r.json():[]}).then(function(rows){
      var d=(rows&&rows[0]&&rows[0].data)||{},t=new Date(),td=t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0"),txt="",lnk="";
      function fd(s){return new Date(s+"T12:00").toLocaleDateString("fr-FR",{day:"numeric",month:"long"})}
      var cg=(d.cg!==false)&&(d.conges||[]).filter(function(p){return p.au>=td&&(new Date(p.du+"T12:00")-t)/864e5<=7})[0];
      if(cg){txt=(cg.du<=td?"Je suis en congés jusqu'au "+fd(cg.au):"Je serai en congés du "+fd(cg.du)+" au "+fd(cg.au))+". Tu peux quand même m'envoyer ta demande, je te réponds à mon retour.";lnk="bilan.html"}
      else if(d.on&&d.txt&&(!d.fin||d.fin>=td)){txt=d.txt;lnk=d.lnk||""}
      if(!txt)return;var key="annc:"+txt;try{if(sessionStorage.getItem(key))return}catch(x){}
      var here=(location.pathname.split("/").pop()||"index.html");
      an.innerHTML='<div class="wrap"><span>'+esc(txt)+'</span>'+(lnk&&lnk!==here?'<a href="'+esc(lnk)+'">'+(lnk==="bilan.html"?"Réserver":"Voir")+'</a>':'')+'<button type="button" aria-label="Fermer le bandeau">×</button></div>';an.hidden=false;
      an.querySelector("button").onclick=function(){an.hidden=true;try{sessionStorage.setItem(key,"1")}catch(x){}}}).catch(function(){})}
  /* ---- offrir ---- */
  var gfo=$("gfo");if(gfo)gfo.addEventListener("submit",function(e){e.preventDefault();var o=$("go_out"),b=$("go_go");o.className="msg";o.textContent="";function er(t){o.textContent=t;o.className="msg err"}
    var fm=(gfo.querySelector('input[name="gfm"]:checked')||{}).value,pour=$("go_pour").value.trim(),occ=$("go_occ").value,mot=$("go_mot").value.trim(),n=$("go_nom").value.trim(),c=$("go_ct").value.trim();
    if(!fm)return er("Choisis la formule à offrir.");if(pour.length<2)return er("Indique le prénom de la personne.");if(n.length<2)return er("Indique ton prénom et ton nom.");if(!okContact(c))return er("Indique un numéro de téléphone ou un e-mail valide.");if(!$("go_rgpd").checked)return er("Coche la case pour accepter que je te recontacte.");
    var p=fm.split("|");b.disabled=true;b.textContent="Envoi…";
    lead({nom:n,contact:c,message:["🎁 Carte cadeau : "+p[0]+" ("+p[1]+")","pour "+pour,occ?"occasion : "+occ:"",mot?"mot : « "+mot+" »":"","(via le site)"].filter(Boolean).join(" · "),parrain_nom:"Site internet",statut:"nouveau"}).then(function(){$("gbox").classList.add("sent2");$("go_done").focus()}).catch(function(){b.disabled=false;b.textContent="Envoyer ma demande";er("L'envoi n'a pas marché. Réessaie, ou écris-moi sur WhatsApp au 06 72 19 68 22.")})});
  /* ---- entreprises ---- */
  var efo=$("efo");if(efo)efo.addEventListener("submit",function(e){e.preventDefault();var o=$("e_out"),b=$("e_go");o.className="msg";o.textContent="";function er(t){o.textContent=t;o.className="msg err"}
    var soc=$("e_soc").value.trim(),nb=$("e_nb").value.trim(),ry=$("e_ry").value,fm=[].slice.call(efo.querySelectorAll('input[name="e_fmt"]:checked')).map(function(x){return x.value}),n=$("e_nom").value.trim(),c=$("e_ct").value.trim(),m=$("e_msg").value.trim();
    if(soc.length<2)return er("Indique le nom de l'entreprise ou du CE.");if(n.length<2)return er("Indique ton prénom et ton nom.");if(!okContact(c))return er("Indique un numéro de téléphone ou un e-mail valide.");if(!$("e_rgpd").checked)return er("Coche la case pour accepter que je te recontacte.");
    b.disabled=true;b.textContent="Envoi…";
    lead({nom:n+" ("+soc+")",contact:c,message:["🏢 Entreprise : "+soc,nb?nb+" personnes":"",ry,fm.length?fm.join(", "):"",m,"(via le site)"].filter(Boolean).join(" · "),parrain_nom:"Site internet",statut:"nouveau"}).then(function(){$("ebox").classList.add("sent2");$("e_done").focus()}).catch(function(){b.disabled=false;b.textContent="Demander mon devis";er("L'envoi n'a pas marché. Réessaie, ou écris-moi sur WhatsApp au 06 72 19 68 22.")})});
  /* ---- test de forme ---- */
  var tf=$("tf");if(tf)tf.addEventListener("submit",function(e){e.preventDefault();var o=$("t_out");o.textContent="";
    var sq=$("t_sq").value,po=$("t_po").value,ga=$("t_ga").value,pv=(tf.querySelector('input[name="t_pv"]:checked')||{}).value||"c";
    if(sq===""||po===""||ga===""){o.textContent="Note tes trois résultats pour voir ton score.";return}sq=+sq;po=+po;ga=+ga;
    var s1=sq>=40?3:sq>=25?2:1,s2=pv==="g"?(po>=10?2:1):(po>=20?3:po>=8?2:1),s3=ga>=60?3:ga>=30?2:1,tot=s1+s2+s3;
    var R=tot<=4?["Une base à construire","C'est le meilleur moment pour commencer : en quelques semaines de séances régulières, ces chiffres montent vite.","Reprise en douceur"]:tot<=7?["Une bonne base","Tu as du répondant. Avec un programme structuré, tu peux progresser nettement sur la force et le gainage.","Renfo à la maison"]:["Une forme solide","Tu peux passer à du travail plus exigeant : charges qui montent, séances plus intenses, objectif précis.","Force en salle"];
    function bar(l,v){return '<div><span>'+l+'</span><i><u style="width:'+Math.round(v/3*100)+'%"></u></i><b>'+v+'/3</b></div>'}
    var sum="score "+tot+"/9 (squats "+sq+", pompes "+(pv==="g"?"sur les genoux ":"")+po+", gainage "+ga+" s)";
    var r=$("tres");r.innerHTML='<h3>'+R[0]+'</h3><div class="sc">Score '+tot+' sur 9</div><div class="bars">'+bar("Jambes",s1)+bar("Haut du corps",s2)+bar("Gainage",s3)+'</div><p>'+R[1]+' Pour t\'entraîner en autonomie, le programme <a href="programmes.html" style="color:var(--lin)">'+R[2]+'</a> est fait pour ce niveau.</p><p style="margin:14px 0 18px">Tu préfères un programme fait pour toi ? On part de ce score au bilan.</p><a class="btn" href="bilan.html?test='+encodeURIComponent(sum)+'">Réserver mon bilan offert</a>';r.classList.add("on");r.focus()});
  /* ---- calculateurs ---- */
  function bind(id,fn){var f=$(id);if(!f)return;var out=f.querySelector(".out"),def=out.innerHTML;function run(){var h=fn(f);out.innerHTML=h||def}f.addEventListener("input",run);f.addEventListener("change",run);f.addEventListener("submit",function(e){e.preventDefault()})}
  function v(id){var x=parseFloat(String($(id).value).replace(",","."));return isFinite(x)?x:0}
  bind("c_kcal",function(){var a=v("k_age"),cm=v("k_cm"),kg=v("k_kg"),act=+$("k_act").value;if(a<14||a>100||cm<120||cm>230||kg<30||kg>250)return "";var bmr=10*kg+6.25*cm-5*a+($("k_sx").value==="h"?5:-161),m=Math.round(bmr*act/10)*10;
    return '<b>'+fr(m)+' kcal par jour</b><span>pour garder ton poids actuel. Au repos complet, ton corps en utilise environ '+fr(Math.round(bmr/10)*10)+'. Un repère, pas un objectif à suivre au chiffre près.</span>'});
  bind("c_rm",function(){var kg=v("r_kg"),n=Math.round(v("r_n"));if(kg<=0||n<1||n>12)return "";var rm=n===1?kg:kg*(1+n/30);function r(p){return fr(Math.round(rm*p*2)/2,1)+" kg"}
    return '<b>'+fr(Math.round(rm*2)/2,1)+' kg</b><span>charge maximale estimée sur 1 répétition</span><ul><li><span>Force (3 à 5 répétitions)</span><b style="font:600 15px var(--sans)">'+r(.85)+'</b></li><li><span>Muscle (8 à 12 répétitions)</span><b style="font:600 15px var(--sans)">'+r(.7)+'</b></li><li><span>Endurance (15 répétitions et plus)</span><b style="font:600 15px var(--sans)">'+r(.6)+'</b></li></ul>'});
  bind("c_fc",function(){var a=v("f_age");if(a<12||a>100)return "";var mx=Math.round(208-.7*a);function z(p,q){return Math.round(mx*p)+" à "+Math.round(mx*q)+" bpm"}
    return '<b>'+mx+' bpm</b><span>fréquence cardiaque maximale estimée</span><ul><li><span>Endurance facile</span><b style="font:600 15px var(--sans)">'+z(.6,.7)+'</b></li><li><span>Cardio soutenu</span><b style="font:600 15px var(--sans)">'+z(.7,.8)+'</b></li><li><span>Fractionné intense</span><b style="font:600 15px var(--sans)">'+z(.8,.9)+'</b></li></ul>'});
  bind("c_eau",function(){var kg=v("e_kg"),h=+$("e_h").value;if(kg<30||kg>250)return "";var l=kg*.033+h*.5,lo=Math.round((l-.2)*10)/10,hi=Math.round((l+.2)*10)/10;
    return '<b>'+fr(lo,1)+' à '+fr(hi,1)+' L</b><span>d\'eau par jour, boissons comprises'+(h?', dont environ '+fr(h*.5,1)+' L pour compenser ta séance':'')+'. Bois un peu plus quand il fait chaud.</span>'});
})();
