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
  function duoVis(){var r=f.querySelector('input[name="fmt"]:checked');document.getElementById("duoF").hidden=!(r&&r.value==="En duo")}
  f.addEventListener("change",duoVis);
  var qp=new URLSearchParams(location.search),pick=qp.get("f")||"",gift=qp.get("gift")==="1";
  if(pick&&FMT[pick]){var r=f.querySelector('input[name="fmt"][value="'+FMT[pick]+'"]');if(r)r.checked=true;duoVis()}
  if(gift)document.getElementById("gift").checked=true;
  if(gift){var m=document.getElementById("msg");m.value="Je voudrais offrir : "}
  function fail(t){out.textContent=t;out.className="msg err"}
  f.addEventListener("submit",function(e){
    e.preventDefault();out.textContent="";out.className="msg";
    var nom=f.nom.value.trim(),contact=f.contact.value.trim(),msg=f.msg.value.trim();
    var obj=[].slice.call(f.querySelectorAll('input[name="obj"]:checked')).map(function(x){return x.value});
    var fmt=(f.querySelector('input[name="fmt"]:checked')||{}).value||"",duo=f.duo.value.trim();
    var dispo=[].slice.call(f.querySelectorAll('input[name="dispo"]:checked')).map(function(x){return x.value});
    var src=(f.src.value||"").split("|"),isGift=document.getElementById("gift").checked;
    if(nom.length<2){fail("Indique ton prénom et ton nom.");f.nom.focus();return}
    var digits=contact.replace(/[^\d]/g,"");
    if(!(/@.+\./.test(contact)||digits.length>=9)){fail("Indique un numéro de téléphone ou un e-mail valide.");f.contact.focus();return}
    if(!document.getElementById("rgpd").checked){fail("Coche la case pour accepter que je te recontacte.");return}
    var message=[isGift?"🎁 Carte cadeau":"",pick?"Formule : "+pick:"",obj.length?"Objectif : "+obj.join(", "):"",fmt?"Format : "+fmt+(fmt==="En duo"&&duo?" avec "+duo:""):"",dispo.length?"Dispo : "+dispo.join(", "):"",src[1]?"Recommandation d'une élève":"",msg,"(via le site)"].filter(Boolean).join(" · ");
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
