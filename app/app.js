(function(){
'use strict';
const $=s=>document.querySelector(s),main=$('#main'),dlg=$('#dlg');
/* ---------- dates : numéros de jour, sans fuseau horaire ---------- */
const dn=(y,m,d)=>Date.UTC(y,m,d)/864e5;
const today=()=>{const d=new Date();return dn(d.getFullYear(),d.getMonth(),d.getDate());};
const D=n=>{const d=new Date(n*864e5);return{y:d.getUTCFullYear(),m:d.getUTCMonth(),d:d.getUTCDate()};};
const dim=(y,m)=>new Date(Date.UTC(y,m+1,0)).getUTCDate();
const iso=n=>new Date(n*864e5).toISOString().slice(0,10);
const un=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s);return m?dn(+m[1],m[2]-1,+m[3]):null;};
const fmt=(n,o)=>new Date(n*864e5).toLocaleDateString('fr-CA',Object.assign({timeZone:'UTC'},o));
const short=n=>{const y=D(n).y!==D(today()).y;return fmt(n,Object.assign({day:'numeric',month:'short'},y?{year:'numeric'}:{}));};
/* ---------- argent en cents ---------- */
const money=c=>(c/100).toLocaleString('fr-CA',{minimumFractionDigits:c%100?2:0,maximumFractionDigits:2}).replace('-','−')+'\u00a0$';
const plain=c=>(c/100).toLocaleString('fr-CA',{minimumFractionDigits:c%100?2:0,maximumFractionDigits:2,useGrouping:false});
function cents(t){
  let x=String(t).replace(/[\s\u00a0\u202f$]/g,'').replace('−','-');
  const c=x.lastIndexOf(','),p=x.lastIndexOf('.');
  if(c>=0&&p>=0)x=c>p?x.replace(/\./g,'').replace(',','.'):x.replace(/,/g,'');
  else if(c>=0)x=/^-?\d{1,3}(,\d{3})+$/.test(x)?x.replace(/,/g,''):x.replace(',','.');
  if(!/^-?(\d+\.?\d*|\.\d+)$/.test(x))return null;
  const v=Math.round(Number(x)*100);
  return Math.abs(v)<=1e11?v:null;
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
/* ---------- données ---------- */
const FREQ={j:'Chaque jour',s:'Chaque semaine',q:'Aux 2 semaines',m:'Chaque mois',a:'Chaque année',u:'Une seule fois'};
const blank=()=>({v:1,bal:null,items:[],hist:[],bg:'#d9f0dc',line:null,backup:null,ex:false});
// Vérifie et nettoie des données lues (mémoire ou copie de sauvegarde)
function clean(o){
  if(!o||typeof o!=='object'||!Array.isArray(o.items)||!Array.isArray(o.hist))return null;
  const int=v=>Number.isSafeInteger(v),day=v=>int(v)&&Math.abs(v)<4e5,hex=v=>/^#[0-9a-f]{6}$/i.test(v),r=blank();
  r.bal=int(o.bal)?o.bal:null;if(hex(o.bg))r.bg=o.bg;if(hex(o.line))r.line=o.line;if(day(o.backup))r.backup=o.backup;r.ex=!!o.ex;
  for(const t of o.items){
    if(!t||!Array.isArray(t.seg)||!t.seg.length||!t.seg.every(g=>g&&day(g.from)&&day(g.d)&&int(g.a)&&g.a>0&&FREQ[g.f]))return null;
    const ex={};
    for(const k in t.ex||{}){const e=t.ex[k];if(!day(+k)||!e)continue;ex[k]={};if(e.skip)ex[k].skip=true;if(int(e.a)&&e.a>0)ex[k].a=e.a;if(day(e.to))ex[k].to=e.to;}
    r.items.push({id:String(t.id),n:String(t.n).slice(0,60),s:t.s===1?1:-1,end:day(t.end)?t.end:null,seg:t.seg.map(g=>({from:g.from,d:g.d,a:g.a,f:g.f})),ex});
  }
  for(const h of o.hist){
    if(!h||!int(h.a)||!day(h.due)||!day(h.orig)||!day(h.done))return null;
    r.hist.push({id:String(h.id),item:String(h.item),n:String(h.n).slice(0,60),s:h.s===1?1:-1,a:h.a,orig:h.orig,due:h.due,done:h.done,app:!!h.app});
  }
  return r;
}
let S=clean(Store.load())||blank();
let page='home',view='m',more=6,chart=null,drawn=today();
const span={j:30,s:26,m:12,a:10};
const RANGE={j:[[14,'14 jours'],[30,'30 jours'],[90,'90 jours']],s:[[12,'12 semaines'],[26,'26 semaines'],[52,'52 semaines']],m:[[12,'12 mois'],[24,'24 mois'],[60,'60 mois']],a:[[5,'5 ans'],[10,'10 ans'],[20,'20 ans'],[30,'30 ans'],[50,'50 ans']]};
function save(){if(!Store.save(S)&&!Store.preview)toast('Attention : la mémoire est bloquée sur cet appareil.');draw();}
/* ---------- calendrier des paiements ---------- */
function dates(g,a,b){
  const out=[];a=Math.max(a,g.d);if(a>b)return out;
  const st={j:1,s:7,q:14}[g.f];
  if(st){for(let x=g.d+Math.ceil((a-g.d)/st)*st;x<=b;x+=st)out.push(x);return out;}
  if(g.f==='u')return g.d>=a?[g.d]:out;
  const k=D(g.d),q=D(a);let y=q.y,m=g.f==='a'?k.m:q.m;
  for(let i=0;i<5000;i++){
    const x=dn(y,m,Math.min(k.d,dim(y,m)));
    if(x>b)break;if(x>=a)out.push(x);
    if(g.f==='a')y++;else if(++m>11){m=0;y++;}
  }
  return out;
}
function occ(t,to,done,max){
  const out=[];
  t.seg.forEach((g,i)=>{
    if(max&&out.length>=max)return;
    const end=Math.min(to,t.seg[i+1]?t.seg[i+1].from-1:Infinity,t.end===null?Infinity:t.end);
    for(const o of dates(g,g.from,end)){
      if(done.has(t.id+':'+o))continue;
      const e=t.ex[o]||{};if(e.skip)continue;
      out.push({t,g,orig:o,due:e.to===undefined?o:e.to,a:e.a||g.a});
      if(max&&out.length>=max)break;
    }
  });
  return out;
}
const doneSet=()=>new Set(S.hist.map(h=>h.item+':'+h.orig));
const byDue=(x,y)=>x.due-y.due||y.t.s-x.t.s||x.t.n.localeCompare(y.t.n,'fr');
const events=to=>{const d=doneSet();return S.items.flatMap(t=>occ(t,to+62,d)).filter(e=>e.due<=to).sort(byDue);};
const next=t=>occ(t,today()+366*60,doneSet(),1)[0]||null;
function project(){
  const n=today(),N=span[view],t=D(n);let pts=[];
  if(view==='j')for(let i=0;i<=N;i++)pts.push(n+i);
  if(view==='s')for(let i=0;i<=N;i++)pts.push(n+7*i);
  if(view==='m'){pts=[n];for(let i=0;i<=N;i++){const x=dn(t.y,t.m+i+1,0);if(x>n)pts.push(x);}}
  if(view==='a'){pts=[n];for(let i=0;i<=N;i++){const x=dn(t.y+i,11,31);if(x>n)pts.push(x);}}
  const end=pts[pts.length-1],sum=new Array(end-n+1).fill(0);
  for(const e of events(end))sum[Math.max(0,e.due-n)]+=e.t.s*e.a;
  let b=S.bal||0,low=Infinity,lowD=n,neg=null;const cum=sum.map((v,i)=>{b+=v;if(b<low){low=b;lowD=n+i;}if(b<0&&neg===null)neg=n+i;return b;});
  const lab=x=>x===n?"auj.":view==='a'?String(D(x).y):view==='m'?fmt(x,{month:'short',year:'2-digit'}):fmt(x,{day:'numeric',month:'short'});
  // Le premier point est le solde réel d'aujourd'hui
  return{pts:pts.map((x,i)=>({x,l:lab(x),b:i?cum[x-n]:(S.bal||0)})),low,lowD,neg,end};
}
/* ---------- couleurs ---------- */
const THEMES=[['Vert pâle','#d9f0dc'],['Bleu pâle','#d8eaf8'],['Lilas','#e8def5'],['Rose pâle','#f9dfe6'],['Pêche','#fde3d0'],['Jaune pâle','#fbf3c9'],['Menthe','#cdf0e6'],['Sable','#f3ead9'],['Blanc','#ffffff'],['Gris pâle','#e6e9eb'],['Vert forêt','#10281e'],['Bordeaux','#30121b'],['Bleu nuit','#0d1b33'],['Sombre','#121414']];
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const lum=h=>{const c=rgb(h).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);});return .2126*c[0]+.7152*c[1]+.0722*c[2];};
const con=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
const mix=(a,b,k)=>{const x=rgb(a),y=rgb(b);return'#'+x.map((v,i)=>Math.round(v*(1-k)+y[i]*k).toString(16).padStart(2,'0')).join('');};
const ink=h=>con(h,'#111a1d')>=con(h,'#ffffff')?'#111a1d':'#ffffff';
const pal=()=>{
  const bg=S.bg,tx=ink(bg),lt=tx==='#ffffff',cd=mix(bg,lt&&lum(bg)>.05?'#000000':'#ffffff',lt?.1:.55);
  const best=l=>l.find(x=>con(bg,x)>=4.5&&con(cd,x)>=4.5)||tx;
  return{bg,tx,cd,mu:mix(bg,tx,.85),ln:mix(bg,tx,.24),ac:best(['#0b6068','#74d3da']),gr:best(['#0f5f27','#83e09b']),rd:best(['#a11226','#ff9aa6'])};
};
function paint(){const p=pal();for(const k in p)document.documentElement.style.setProperty('--'+k,p[k]);document.documentElement.style.colorScheme=p.tx==='#ffffff'?'dark':'light';$('meta[name=theme-color]').content=p.bg;return p;}
/* ---------- affichage ---------- */
let tt;function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>e.classList.remove('on'),2600);}
const amt=(s,a)=>'<span class="amt '+(s>0?'in':'')+'">'+(s>0?'+':'−')+money(a)+'</span>';
const evRow=(e,late)=>'<div class="row"><button data-do="pay" data-id="'+esc(e.t.id)+'" data-o="'+e.orig+'" aria-label="'+(e.t.s>0?'Reçu':'Payé')+' : '+esc(e.t.n)+', '+short(e.due)+'">'+(e.t.s>0?'Reçu':'Payé')+'</button><button class="open" data-do="occ" data-id="'+esc(e.t.id)+'" data-o="'+e.orig+'"><span>'+esc(e.t.n)+'<small>'+short(e.due)+(late?' · à confirmer':e.after===undefined?'':' · reste '+money(e.after))+'</small></span>'+amt(e.t.s,e.a)+'</button></div>';
function home(){
  const n=today(),ev=events(n+400),late=ev.filter(e=>e.due<n),up=ev.filter(e=>e.due>=n),nx=ev.find(e=>e.t.s<0);
  let b=S.bal||0;ev.forEach(e=>{b+=e.t.s*e.a;e.after=b;});
  const P=project(),last=P.pts[P.pts.length-1];
  let h='<div class="head"><h1>Mon budget</h1><span class="mu">'+fmt(n,{weekday:'short',day:'numeric',month:'long'})+'</span></div>'+banner();
  if(S.bal===null&&!S.items.length)return h+'<div class="note"><h2 style="margin-top:0">Pour commencer</h2><p>Entrez le solde de votre compte, puis ajoutez vos paiements et vos revenus. Vous pourrez tout corriger ensuite.</p><div class="acts"><button class="main" data-do="bal">Entrer mon solde</button><button data-do="add">Ajouter un paiement</button><button data-do="demo">Essayer avec un exemple</button></div></div>';
  if(S.ex)h+='<div class="note"><p>Ce sont des chiffres fictifs, pour essayer.</p><button class="wide" data-do="endDemo">Effacer l’exemple et commencer</button></div>';
  h+='<div class="two" style="margin-top:12px"><button class="tile" data-do="bal"><small>Solde du compte</small><b class="'+(S.bal<0?'neg':'')+'">'+money(S.bal||0)+'</b><small>'+(S.bal===null?'Touchez pour l’entrer':'Touchez pour corriger')+'</small></button><div class="tile"><small>Prochain paiement</small>'+(nx?'<b>'+money(nx.a)+'</b><small>'+esc(nx.t.n)+', '+short(nx.due)+'</small>':'<b>Aucun</b>')+'</div></div>';
  if(late.length)h+='<h2>À confirmer</h2><small>La date est passée. Touchez Payé ou Reçu si c’est fait.</small>'+late.slice(0,20).map(e=>evRow(e,true)).join('')+(late.length>20?'<small>Et '+(late.length-20)+' autres ensuite.</small>':'');
  h+='<div class="seg">'+[['j','Jour'],['s','Semaine'],['m','Mois'],['a','Année']].map(v=>'<button data-do="view" data-v="'+v[0]+'" aria-pressed="'+(v[0]===view)+'">'+v[1]+'</button>').join('')+'</div>';
  h+='<div class="line"><div><small>Solde prévu, '+short(last.x)+'</small><b class="'+(last.b<0?'neg':'')+'" style="font-size:20px">'+money(last.b)+'</b></div><select id="span" aria-label="Durée du graphique">'+RANGE[view].map(r=>'<option value="'+r[0]+'"'+(r[0]===span[view]?' selected':'')+'>'+r[1]+'</option>').join('')+'</select></div>';
  h+='<div class="chart"><canvas id="ch" role="img" aria-label="Solde prévu de '+money(S.bal||0)+' aujourd’hui à '+money(last.b)+' le '+short(last.x)+'"></canvas></div>';
  h+='<small'+(P.neg!==null?' class="neg"':'')+'>'+(P.neg!==null?'Attention : sous zéro à partir du '+short(P.neg)+'. ':'')+'Le plus bas : '+money(P.low)+', '+short(P.lowD)+'.</small>';
  h+='<h2>À venir</h2>'+(up.length?up.slice(0,more).map(e=>evRow(e)).join('')+(up.length>more?'<button class="wide" data-do="more">Voir la suite</button>':''):'<p class="mu">Rien de prévu pour l’instant.</p><button class="main wide" data-do="add">Ajouter un paiement</button>');
  setTimeout(()=>plot(P),0);
  return h;
}
function banner(){
  if(!Store.ok)return'<div class="note" id="noMem">'+(Store.preview?'Aperçu pour essayer : rien n’est gardé en mémoire ici.':'Cet appareil bloque la mémoire : vos chiffres seront perdus en fermant la page.')+'</div>';
  if(!S.ex&&S.items.length&&S.hist.length&&(S.backup===null||today()-S.backup>30))return'<div class="note"><p>'+(S.backup===null?'Vous n’avez pas encore de copie de sauvegarde.':'Votre dernière copie de sauvegarde a plus de 30 jours.')+'</p><button class="wide" data-do="export">Faire une copie</button></div>';
  return'';
}
function plot(P){
  const c=$('#ch');if(chart){chart.destroy();chart=null;}if(!c)return;
  const p=pal(),col=S.line||p.ac,f={family:'Figtree, system-ui, sans-serif',size:13};
  chart=new Chart(c,{type:'line',data:{labels:P.pts.map(x=>x.l),datasets:[{data:P.pts.map(x=>x.b/100),borderColor:col,backgroundColor:col,borderWidth:2.5,pointRadius:P.pts.length>31?0:3,pointHitRadius:18}]},
    options:{animation:false,responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},plugins:{legend:{display:false},tooltip:{displayColors:false,titleFont:f,bodyFont:f,callbacks:{title:i=>short(P.pts[i[0].dataIndex].x),label:i=>money(Math.round(i.parsed.y*100))}}},
    scales:{x:{ticks:{color:p.mu,font:f,maxTicksLimit:5,maxRotation:0},grid:{display:false},border:{color:p.ln}},y:{ticks:{color:p.mu,font:f,maxTicksLimit:5,callback:v=>v.toLocaleString('fr-CA').replace('-','−')+' $'},grid:{color:x=>x.tick.value===0?p.tx:p.ln},border:{display:false}}}}});
}
function payPage(){
  const per={j:365/12,s:52/12,q:26/12,m:1,a:1/12,u:0},L=S.items.map(t=>({t,e:next(t)})),on=L.filter(x=>x.e),off=L.filter(x=>!x.e);
  const tot=s=>Math.round(on.filter(x=>x.t.s===s).reduce((v,x)=>v+x.e.g.a*per[x.e.g.f],0)/100)*100;
  const row=x=>{const g=x.e?x.e.g:x.t.seg[x.t.seg.length-1],nxt=x.e&&x.t.seg[x.t.seg.indexOf(g)+1];return'<div class="row"><button class="open" data-do="edit" data-id="'+esc(x.t.id)+'"><span>'+esc(x.t.n)+'<small>'+FREQ[g.f]+' · '+(x.e?short(x.e.due):'terminé')+(nxt?'<br>puis '+money(nxt.a)+' dès le '+short(Math.max(nxt.from,nxt.d)):'')+(x.e&&x.t.end!==null?'<br>jusqu’au '+short(x.t.end):'')+'</small></span>'+amt(x.t.s,g.a)+'</button><button data-do="edit" data-id="'+esc(x.t.id)+'" aria-label="Modifier '+esc(x.t.n)+'">Modifier</button></div>';};
  const grp=(ti,l)=>l.length?'<h2>'+ti+'</h2>'+l.sort((a,b)=>(a.e?a.e.due:0)-(b.e?b.e.due:0)).map(row).join(''):'';
  return'<div class="head"><h1>Mes paiements</h1><button class="main" data-do="add">Ajouter</button></div>'+
    (L.length?'<div class="two" style="margin-top:12px"><div class="tile" style="min-height:0"><small>Revenus, par mois</small><b class="in">'+money(tot(1))+'</b></div><div class="tile" style="min-height:0"><small>Paiements, par mois</small><b>'+money(tot(-1))+'</b></div></div><small style="margin-top:8px">Moyenne sur 12 mois, sans les montants « une seule fois ».</small>':'<p class="mu">Ajoutez votre premier paiement ou revenu. Il se répétera tout seul.</p>')+
    grp('Paiements',on.filter(x=>x.t.s<0))+grp('Revenus',on.filter(x=>x.t.s>0))+grp('Terminés',off);
}
let histMax=60;
function histPage(){
  const l=S.hist.map((h,i)=>({h,i})).sort((a,b)=>b.h.due-a.h.due||b.i-a.i).map(x=>x.h);let m='',out='<div class="head"><h1>Historique</h1></div>';
  if(!l.length)return out+'<p class="mu">Les paiements que vous confirmez avec Payé ou Reçu seront gardés ici.</p>';
  for(const h of l.slice(0,histMax)){
    const k=fmt(h.due,{month:'long',year:'numeric'});if(k!==m){m=k;out+='<h2 style="text-transform:capitalize">'+k+'</h2>';}
    out+='<div class="row"><div class="open" style="display:flex"><span>'+esc(h.n)+'<small>Prévu '+short(h.due)+' · confirmé '+short(h.done)+'</small></span>'+amt(h.s,h.a)+'</div><button data-do="undo" data-id="'+esc(h.id)+'" aria-label="Annuler '+esc(h.n)+'">Annuler</button></div>';
  }
  return out+(l.length>histMax?'<button class="wide" data-do="moreHist">Voir la suite</button>':'');
}
function setPage(){
  return'<div class="head"><h1>Réglages</h1></div><h2>Couleur du fond</h2><div class="sw">'+THEMES.map(t=>'<button data-do="theme" data-c="'+t[1]+'" style="background:'+t[1]+';color:'+ink(t[1])+'" aria-pressed="'+(S.bg===t[1])+'">'+t[0]+'</button>').join('')+'</div>'+
  '<label class="pick">Mon fond<input type="color" id="cb" value="'+S.bg+'"></label><label class="pick">Ligne du graphique<input type="color" id="cl" value="'+(S.line||pal().ac)+'"></label>'+(S.line?'<button class="wide" data-do="autoLine">Remettre la ligne automatique</button>':'')+
  '<h2>Copie de sauvegarde</h2><p class="mu">Vos chiffres restent seulement sur cet appareil. Gardez une copie dans Fichiers ou envoyez-la-vous par courriel.</p><p class="mu">Dernière copie : '+(S.backup===null?'aucune':short(S.backup))+'</p><div class="acts"><button class="main" data-do="export">Faire une copie</button><button data-do="import">Reprendre une copie</button></div><input type="file" id="file" hidden>'+
  '<h2>Tout effacer</h2><p class="mu">Efface le solde, les paiements et l’historique de cet appareil.</p><button class="wide danger" data-do="wipe">Tout effacer</button>';
}
function draw(){
  drawn=today();paint();if(chart){chart.destroy();chart=null;}
  main.innerHTML={home,pay:payPage,hist:histPage,set:setPage}[page]();
  document.querySelectorAll('#nav button').forEach(b=>b.dataset.p===page?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
}
/* ---------- fenêtres ---------- */
function open(html){dlg.innerHTML=html;dlg.showModal();dlg.scrollTop=0;}
const close=()=>dlg.close();
const fail=m=>{const e=dlg.querySelector('.err');e.textContent=m;e.setAttribute('role','alert');};
function ask(title,text,yes,fn){open('<h2 id="dt" tabindex="-1" autofocus>'+title+'</h2><p>'+text+'</p><div class="acts" style="margin-top:14px"><button class="danger" id="yes">'+yes+'</button><button class="main" data-do="close">Retour</button></div>');$('#yes').onclick=()=>{close();fn();};}
function balForm(){
  const l=events(today());
  open('<h2 id="dt" tabindex="-1" autofocus>Solde du compte</h2><form><label>Solde affiché par votre banque ($)<input id="b" inputmode="decimal" autocomplete="off" value="'+(S.bal===null?'':plain(Math.abs(S.bal)))+'"></label><label class="chk"><input type="checkbox" id="bn"'+(S.bal<0?' checked':'')+'><span>Le compte est à découvert (sous zéro)</span></label>'+
  (l.length?'<p style="margin-top:14px">Cochez ce qui est déjà compté dans ce solde :</p>'+l.map((e,i)=>'<label class="chk"><input type="checkbox" data-i="'+i+'"><span>'+esc(e.t.n)+', '+short(e.due)+'</span>'+amt(e.t.s,e.a)+'</label>').join(''):'')+
  '<div class="err"></div><div class="two"><button type="button" data-do="close">Retour</button><button class="main">Enregistrer</button></div></form>');
  dlg.querySelector('form').onsubmit=ev=>{ev.preventDefault();const v=cents($('#b').value);if(v===null)return fail('Entrez un montant, par exemple 1250,50.');
    S.bal=$('#bn').checked?-Math.abs(v):v;S.hist.forEach(h=>h.app=false);/* le solde de la banque fait foi */dlg.querySelectorAll('[data-i]:checked').forEach(c=>record(l[c.dataset.i],false));close();save();toast('Solde enregistré');};
}
function record(e,app){S.hist.push({id:uid(),item:e.t.id,n:e.t.n,s:e.t.s,a:e.a,orig:e.orig,due:e.due,done:today(),app});if(app)S.bal=(S.bal||0)+e.t.s*e.a;}
function itemForm(t){
  const e=t&&next(t),g=t?(e?e.g:t.seg[t.seg.length-1]):{a:0,f:'m'},d0=t?(e?e.orig:g.d):today();
  open('<h2 id="dt" tabindex="-1" autofocus>'+(t?'Modifier':'Ajouter')+'</h2><form><label>Nom<input id="fn" maxlength="60" autocomplete="off" placeholder="Ex. : Électricité" value="'+(t?esc(t.n):'')+'"></label><div class="two"><label>Type<select id="fs"><option value="-1">Paiement</option><option value="1"'+(t&&t.s>0?' selected':'')+'>Revenu</option></select></label><label>Montant ($)<input id="fa" inputmode="decimal" autocomplete="off" value="'+(t?plain(g.a):'')+'"></label></div><label>Se répète<select id="ff">'+Object.keys(FREQ).map(k=>'<option value="'+k+'"'+(k===g.f?' selected':'')+'>'+FREQ[k]+'</option>').join('')+'</select></label><label>Prochaine date<input id="fd" type="date" value="'+iso(d0)+'"></label><label id="fel">Dernière date (facultatif)<input id="fe" type="date" value="'+(t&&t.end!==null?iso(t.end):'')+'"></label><div class="err"></div><div class="two"><button type="button" data-do="close">Retour</button><button class="main">Enregistrer</button></div></form>'+(t?'<button class="wide danger" id="del" style="margin-top:10px">Supprimer</button>':''));
  const once=()=>$('#fel').hidden=$('#ff').value==='u';once();$('#ff').onchange=once;
  dlg.querySelector('form').onsubmit=ev=>{
    ev.preventDefault();
    const n=$('#fn').value.trim(),a=cents($('#fa').value),f=$('#ff').value,d=un($('#fd').value),ds=$('#fe').value,end=f==='u'||!ds?null:un(ds),now=today();
    if(!n)return fail('Entrez un nom.');if(a===null||a<=0)return fail('Entrez un montant plus grand que zéro.');if(d===null)return fail('Choisissez une date.');
    const same=e&&d===e.orig&&f===g.f;
    if(f==='u'&&d<now&&!same)return fail('Choisissez aujourd’hui ou une date à venir.');
    if(end!==null&&end<d)return fail('La dernière date doit suivre la prochaine date.');
    const o=t||{id:uid(),ex:{}};o.n=n;o.s=Number($('#fs').value);o.end=end;
    if(same)o.seg=[{from:e.orig,d:g.d,a,f}].concat(o.seg.slice(o.seg.indexOf(g)+1));
    else{if(t&&S.hist.some(h=>h.item===t.id&&h.orig>=d))return fail('Cette date est déjà confirmée dans l’historique. Choisissez une date plus loin.');o.seg=[{from:Math.max(d,now),d,a,f}];o.ex={};}
    if(!t)S.items.push(o);close();save();toast('Enregistré');
  };
  if(t)$('#del').onclick=()=>{close();ask('Supprimer « '+esc(t.n)+' » ?','Les prochaines dates disparaîtront de la projection. Ce qui est déjà dans l’historique y restera.','Supprimer',()=>{S.items=S.items.filter(x=>x!==t);save();toast('Supprimé');});};
}
function occForm(e){
  const once=e.g.f==='u';
  open('<h2 id="dt" tabindex="-1" autofocus>'+esc(e.t.n)+'</h2><form><small>'+FREQ[e.g.f]+' · prévu '+short(e.due)+'</small><div class="two"><label>Montant ($)<input id="oa" inputmode="decimal" autocomplete="off" value="'+plain(e.a)+'"></label><label>Date<input id="od" type="date" value="'+iso(e.due)+'"></label></div>'+
  (once?'':'<label class="chk" style="margin-top:12px"><input type="radio" name="sc" value="1" checked><span>Cette fois seulement</span></label><label class="chk"><input type="radio" name="sc" value="n"><span>Cette fois et toutes les suivantes</span></label>')+
  '<div class="err"></div><div class="two"><button type="button" data-do="close">Retour</button><button class="main">Enregistrer</button></div></form><button class="wide" id="skip" style="margin-top:10px">'+(once?'Retirer de la liste':'Sauter cette fois')+'</button>');
  dlg.querySelector('form').onsubmit=ev=>{
    ev.preventDefault();const a=cents($('#oa').value),d=un($('#od').value),t=e.t;
    if(a===null||a<=0)return fail('Entrez un montant plus grand que zéro.');if(d===null)return fail('Choisissez une date.');
    const all=!once&&dlg.querySelector('[name=sc]:checked').value==='n';
    if(!all){t.ex[e.orig]={a,to:d};}
    else{
      const i=t.seg.indexOf(e.g),moved=d!==e.due,from=moved?Math.min(d,e.orig):e.orig;
      if(moved&&(S.hist.some(h=>h.item===t.id&&h.orig>=from)||occ(t,e.orig-1,doneSet()).some(x=>x.orig>=from)))return fail('Cette date arrive avant un autre paiement déjà prévu ou confirmé.');
      const keep=t.seg.slice(0,i);if(e.g.from<from)keep.push(e.g);
      // Montant changé : le jour du mois reste. Date changée : la répétition repart de la nouvelle date.
      t.seg=keep.concat({from,d:moved?d:e.g.d,a,f:e.g.f});
      for(const k in t.ex)if(+k>=from&&(moved||+k===e.orig))delete t.ex[k];
      if(!moved&&e.due!==e.orig)t.ex[e.orig]={a,to:e.due};
    }
    close();save();toast('Enregistré');
  };
  $('#skip').onclick=()=>{e.t.ex[e.orig]={skip:true};close();save();toast(once?'Retiré':'Sauté cette fois');};
}
/* ---------- copie de sauvegarde ---------- */
async function backup(){
  const b=JSON.stringify(Object.assign({},S,{app:'mon-budget',backup:today()})),name='mon-budget-'+iso(today());
  const ok=()=>{S.backup=today();save();toast('Copie prête');};
  for(const x of[['.json','application/json'],['.txt','text/plain']]){
    const f=new File([b],name+x[0],{type:x[1]});
    if(navigator.canShare&&navigator.canShare({files:[f]})&&matchMedia('(pointer:coarse)').matches){
      try{await navigator.share({files:[f],title:'Mon budget'});return ok();}catch(e){if(e.name==='AbortError')return;break;}
    }
  }
  const u=URL.createObjectURL(new Blob([b],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=name+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4);ok();
}
async function restore(f){
  let o=null;try{o=clean(JSON.parse(await f.text()));}catch(e){}
  if(!o)return toast('Ce fichier n’est pas une copie de Mon budget.');
  ask('Reprendre cette copie ?','Elle contient '+o.items.length+' paiements ou revenus et '+o.hist.length+' lignes d’historique. Elle remplacera ce qui est sur cet appareil.','Remplacer',()=>{S=o;page='home';save();toast('Copie reprise');});
}
function demo(){
  const n=today(),t=D(n),day=(d,a)=>{let x=dn(t.y,t.m,d);if(x<n)x=dn(t.y,t.m+1,d);return x;},mk=(nm,a,s,f,d)=>({id:uid(),n:nm,s,end:null,ex:{},seg:[{from:d,d,a:a*100,f}]});
  const o=blank();o.bg=S.bg;o.line=S.line;o.ex=true;o.bal=248000;
  o.items=[mk('Pension',1650,1,'m',day(1)),mk('Rente',1050,1,'m',day(27)),mk('Logement',780,-1,'m',day(1)),mk('Électricité',145,-1,'m',day(5)),mk('Internet et cellulaire',118,-1,'m',day(8)),mk('Auto',170,-1,'q',n+10),mk('Assurances',132,-1,'m',day(15)),mk('Essence',180,-1,'m',day(20)),mk('Épicerie',160,-1,'s',n+2),mk('Taxes municipales',1850,-1,'a',dn(t.y+(t.m>1?1:0),2,1))];
  S=o;save();
}
const wipe=()=>{const o=blank();o.bg=S.bg;o.line=S.line;S=o;page='home';save();};
/* ---------- actions ---------- */
document.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.p){page=b.dataset.p;more=6;histMax=60;draw();scrollTo(0,0);return;}
  const t=S.items.find(x=>x.id===b.dataset.id),find=()=>occ(t,+b.dataset.o,doneSet()).find(e=>e.orig===+b.dataset.o);
  switch(b.dataset.do){
    case'close':close();break;
    case'bal':balForm();break;
    case'add':itemForm(null);break;
    case'edit':itemForm(t);break;
    case'occ':occForm(find());break;
    case'pay':{const e=find();if(e){record(e,true);save();toast(e.t.n+' : '+(e.t.s>0?'reçu':'payé'));}break;}
    case'undo':{const h=S.hist.find(x=>x.id===b.dataset.id);if(h){S.hist=S.hist.filter(x=>x!==h);if(h.app)S.bal-=h.s*h.a;save();toast('Annulé'+(h.app?', solde corrigé':''));}break;}
    case'view':view=b.dataset.v;draw();break;
    case'more':more+=12;draw();break;
    case'moreHist':histMax+=60;draw();break;
    case'theme':S.bg=b.dataset.c;S.line=null;save();break;
    case'autoLine':S.line=null;save();break;
    case'export':backup();break;
    case'import':$('#file').click();break;
    case'demo':demo();break;
    case'endDemo':ask('Effacer l’exemple ?','Les chiffres fictifs seront effacés et vous pourrez entrer les vôtres.','Effacer l’exemple',wipe);break;
    case'wipe':ask('Tout effacer ?','Le solde, les paiements et l’historique seront effacés pour de bon. Faites une copie avant si vous voulez les garder.','Tout effacer',()=>{wipe();toast('Tout est effacé');});break;
  }
});
document.addEventListener('change',ev=>{
  const e=ev.target;
  if(e.id==='span'){span[view]=+e.value;draw();}
  if(e.id==='cb'){S.bg=e.value;save();}
  if(e.id==='cl'){S.line=e.value;save();}
  if(e.id==='file'&&e.files[0]){restore(e.files[0]);e.value='';}
});
document.addEventListener('input',ev=>{if(ev.target.id==='cb'){S.bg=ev.target.value;paint();}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&drawn!==today()&&!dlg.open)draw();});
setInterval(()=>{if(drawn!==today()&&!dlg.open)draw();},60000);
draw();
})();
