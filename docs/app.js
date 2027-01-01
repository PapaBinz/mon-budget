(function(){
'use strict';
const $=s=>document.querySelector(s),main=$('#main'),dlg=$('#dlg');
/* ---------- langue ---------- */
const L=(fr,en)=>S.lang==='en'?en:fr,LC=()=>S.lang==='en'?'en-CA':'fr-CA';
const autoLang=()=>/^fr/i.test(navigator.language||'fr')?'fr':'en';
/* ---------- dates : numéros de jour, sans fuseau horaire ---------- */
const dn=(y,m,d)=>Date.UTC(y,m,d)/864e5;
const today=()=>{const d=new Date();return dn(d.getFullYear(),d.getMonth(),d.getDate());};
const D=n=>{const d=new Date(n*864e5);return{y:d.getUTCFullYear(),m:d.getUTCMonth(),d:d.getUTCDate()};};
const dim=(y,m)=>new Date(Date.UTC(y,m+1,0)).getUTCDate();
const iso=n=>new Date(n*864e5).toISOString().slice(0,10);
const un=s=>{const m=/^(\d{4})-(\d\d)-(\d\d)$/.exec(s);return m?dn(+m[1],m[2]-1,+m[3]):null;};
const fmt=(n,o)=>new Date(n*864e5).toLocaleDateString(LC(),Object.assign({timeZone:'UTC'},o));
const dot=s=>s.endsWith('.')?s:s+'.';
const short=n=>{const y=D(n).y!==D(today()).y;return fmt(n,Object.assign({day:'numeric',month:'short'},y?{year:'numeric'}:{}));};
/* ---------- argent en cents ---------- */
const dec=c=>({minimumFractionDigits:c%100?2:0,maximumFractionDigits:2});
const cur=(v,o)=>{const t=Math.abs(v).toLocaleString(LC(),o),g=v<0?'−':'';return S.lang==='en'?g+'$'+t:g+t+'\u00a0$';};
const money=c=>cur(c/100,dec(c));
const plain=c=>(c/100).toLocaleString(LC(),Object.assign({useGrouping:false},dec(c)));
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
const FREQ={j:['Chaque jour','Every day'],s:['Chaque semaine','Every week'],q:['Aux 2 semaines','Every 2 weeks'],m:['Chaque mois','Every month'],a:['Chaque année','Every year'],u:['Une seule fois','One time only']},fq=k=>L(FREQ[k][0],FREQ[k][1]);
const YEAR={j:365,s:52,q:26,m:12,a:1,u:0}; // fois par année
const blank=()=>({v:1,bal:null,items:[],hist:[],bg:'#000000',line:null,backup:null,ex:false,lang:autoLang()});
// Vérifie et nettoie des données lues (mémoire ou copie de sauvegarde)
function clean(o){
  if(!o||typeof o!=='object'||!Array.isArray(o.items)||!Array.isArray(o.hist))return null;
  const int=v=>Number.isSafeInteger(v),day=v=>int(v)&&Math.abs(v)<4e5,hex=v=>/^#[0-9a-f]{6}$/i.test(v),r=blank();
  r.bal=int(o.bal)?o.bal:null;if(hex(o.bg))r.bg=o.bg;if(hex(o.line))r.line=o.line;if(day(o.backup))r.backup=o.backup;r.ex=!!o.ex;if(o.lang==='fr'||o.lang==='en')r.lang=o.lang;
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
// Première visite : l'application s'ouvre avec un exemple, gardé en mémoire seulement si on y touche
let S=clean(Store.load()),virgin=!S;if(virgin)S=blank();
let page='home',view='m',more=6,chart=null,drawn=today();
const span={j:30,s:26,m:12,a:10};
const RANGE={j:[14,30,90],s:[12,26,52],m:[12,24,60],a:[5,10,20,30,50]},unit=()=>({j:L('jours','days'),s:L('semaines','weeks'),m:L('mois','months'),a:L('ans','years')})[view];
function save(){virgin=false;if(!Store.save(S)&&!Store.preview)toast(L('Attention : la mémoire est bloquée sur cet appareil.','Warning: storage is blocked on this device.'));draw();}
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
// Solde à la fin de chaque jour jusqu'à `end`, avec le plus bas et le premier jour sous zéro
function flow(end){
  const n=today(),sum=new Array(end-n+1).fill(0);
  for(const e of events(end))sum[Math.max(0,e.due-n)]+=e.t.s*e.a;
  let b=S.bal||0,low=Infinity,lowD=n,neg=null;const cum=sum.map((v,i)=>{b+=v;if(b<low){low=b;lowD=n+i;}if(b<0&&neg===null)neg=n+i;return b;});
  return{cum,low,lowD,neg,end,b};
}
// Même jour le mois prochain : 29 déc. -> 29 janv., 31 janv. -> 28 févr.
const monthOn=()=>{const t=D(today());return dn(t.y,t.m+1,Math.min(t.d,dim(t.y,t.m+1)));};
function project(){
  const n=today(),N=span[view],t=D(n);let pts=[];
  if(view==='j')for(let i=0;i<=N;i++)pts.push(n+i);
  if(view==='s')for(let i=0;i<=N;i++)pts.push(n+7*i);
  if(view==='m'){pts=[n];for(let i=0;i<=N;i++){const x=dn(t.y,t.m+i+1,0);if(x>n)pts.push(x);}}
  if(view==='a'){pts=[n];for(let i=0;i<=N;i++){const x=dn(t.y+i,11,31);if(x>n)pts.push(x);}}
  const end=pts[pts.length-1],{cum,low,lowD,neg}=flow(end);
  const lab=x=>x===n?L('auj.','today'):view==='a'?String(D(x).y):view==='m'?fmt(x,{month:'short',year:'2-digit'}):fmt(x,{day:'numeric',month:'short'});
  // Le premier point est le solde réel d'aujourd'hui
  return{pts:pts.map((x,i)=>({x,l:lab(x),b:i?cum[x-n]:(S.bal||0)})),low,lowD,neg,end,cum};
}
/* ---------- couleurs ---------- */
const THEMES=[['Vert pâle','#d9f0dc','Pale green'],['Bleu pâle','#d8eaf8','Pale blue'],['Lilas','#e8def5','Lilac'],['Rose pâle','#f9dfe6','Pale pink'],['Pêche','#fde3d0','Peach'],['Jaune pâle','#fbf3c9','Pale yellow'],['Menthe','#cdf0e6','Mint'],['Sable','#f3ead9','Sand'],['Blanc','#ffffff','White'],['Gris pâle','#e6e9eb','Pale grey'],['Vert forêt','#10281e','Forest green'],['Bordeaux','#30121b','Burgundy'],['Bleu nuit','#0d1b33','Night blue'],['Sombre','#121414','Dark'],['Noir','#000000','Black']];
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
// Vert avec + si positif, rouge avec − si négatif
const big=v=>'<b class="'+(v>0?'in':v<0?'neg':'')+'">'+(v>0?'+':v<0?'−':'')+money(Math.abs(v))+'</b>';
const sgn=(v,c,lab)=>'<span class="'+c+(v>0?' in':v<0?' neg':'')+'">'+(lab?'<span class="sr">'+lab+'</span>':'')+(v>0?'+':v<0?'−':'')+money(Math.abs(v))+'</span>';
const evRow=(e,late)=>'<div class="row"><button data-do="pay" data-id="'+esc(e.t.id)+'" data-o="'+e.orig+'" aria-label="'+(e.t.s>0?L('Reçu','Received'):L('Payé','Paid'))+' : '+esc(e.t.n)+', '+short(e.due)+'">'+(e.t.s>0?L('Reçu','Received'):L('Payé','Paid'))+'</button><button class="open" data-do="occ" data-id="'+esc(e.t.id)+'" data-o="'+e.orig+'"><span>'+esc(e.t.n)+'<small>'+short(e.due)+(late?L(' · à confirmer',' · to confirm'):'')+'</small></span><span class="duo">'+sgn(e.t.s*e.a,'amt')+(late?'':sgn(e.after,'after',L('Solde ensuite : ','Balance after: ')))+'</span></button></div>';
const langs=()=>'<div class="two" role="group" aria-label="Langue / Language"><button data-do="lang" data-l="fr" lang="fr" aria-pressed="'+(S.lang==='fr')+'">Français</button><button data-do="lang" data-l="en" lang="en" aria-pressed="'+(S.lang==='en')+'">English</button></div>';
// Le visage PapaBinZ avec un petit micro : on le touche et on parle
const FACE='<img src="./papabinz.jpg" alt="" width="70" height="70"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16.5" fill="#10281e" stroke="#0ff047" stroke-width="2.5"/><rect x="14" y="7.5" width="8" height="13.5" rx="4" fill="#fff"/><path d="M10.5 17.5a7.5 7.5 0 0 0 15 0M18 25v3.5M14.5 28.5h7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>';
const aide=Aide({L,dn,D,dim,un,fmt,today,money,cents,esc,events,project,next,fq,YEAR,state:()=>S});
function aideForm(){
  open('<div class="head"><h2 id="dt" tabindex="-1" autofocus>'+L('Posez-moi une question','Ask me a question')+'</h2><button data-do="close">'+L('Fermer','Close')+'</button></div><button class="wide" id="mic" data-do="mic"></button><div id="ms" class="mu" role="status"></div><form class="askf"><input id="aq" maxlength="160" autocomplete="off" enterkeyhint="send" aria-label="'+L('Votre question','Your question')+'" placeholder="'+L('Ou écrivez ici','Or type here')+'"><button class="main">'+L('Demander','Ask')+'</button></form><small id="as" hidden></small><div id="ar" role="status" hidden></div><h3>'+L('Exemples à toucher','Examples to tap')+'</h3><div class="acts">'+aide.ideas().map(x=>'<button class="idea" data-do="idea">'+esc(x)+'</button>').join('')+'</div><small style="margin-top:12px">'+L('La réponse est calculée sur cet appareil et vos montants ne sont pas envoyés. Si vous parlez, Apple ou Google peut traiter votre voix pour la changer en texte.','The answer is calculated on this device and your amounts are not sent. If you speak, Apple or Google may process your voice to turn it into text.')+'</small>');
  dlg.querySelector('form').onsubmit=ev=>{ev.preventDefault();hush();$('#aq').blur();reply();};
  $('#aq').onfocus=()=>hush();mic(false);
}
/* ---------- parler : le micro écoute dès qu'on touche le visage ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition,MK='mon-budget-micro';
const micOff=v=>{try{if(v===undefined)return localStorage.getItem(MK)==='non';v?localStorage.setItem(MK,'non'):localStorage.removeItem(MK);}catch(e){}return false;};
let rec=null,recT=0;
function mic(on,msg){
  const b=$('#mic');if(!b)return;b.classList.toggle('on',on);
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg><span>'+(on?L('Je vous écoute. Touchez pour arrêter','Listening. Tap to stop'):L('Parler','Speak'))+'</span>';
  $('#ms').textContent=msg||'';
}
function hush(msg){const r=rec;rec=null;clearTimeout(recT);if(r)try{r.abort();}catch(e){}mic(false,msg);}
function listen(){
  hush();
  const typed=L('Le micro n’est pas disponible ici. Écrivez, ou touchez le micro de votre clavier.','The microphone is not available here. Type, or tap the microphone on your keyboard.');
  if(!SR){$('#aq').focus();mic(false,typed);return;}
  const r=rec=new SR();let said='',live=false;
  const mine=()=>rec===r,none=()=>hush(L('Je n’ai rien entendu. Touchez Parler pour réessayer, ou écrivez.','I did not hear anything. Tap Speak to try again, or type.'));
  const done=()=>{if(!mine())return;if(!said)return none();hush();$('#aq').value=said;reply();};
  const wait=(ms,fn)=>{clearTimeout(recT);recT=setTimeout(()=>{if(mine())fn();},ms);};
  r.lang=S.lang==='en'?'en-CA':'fr-CA';r.interimResults=true;r.continuous=false;
  r.onstart=()=>{if(mine()&&!live){live=true;micOff(false);wait(9000,none);}};
  r.onresult=e=>{
    if(!mine())return;said=Array.from(e.results,x=>x[0].transcript).join(' ').replace(/\s+/g,' ').trim();$('#aq').value=said;
    // Certains iPhone n'annoncent pas la fin de la phrase : un silence suffit
    if(said&&e.results[e.results.length-1].isFinal)done();else wait(1800,done);
  };
  r.onerror=e=>{if(!mine()||e.error==='aborted')return;if(e.error==='no-speech')return none();if(e.error!=='network')micOff(true);hush(typed);};
  r.onend=()=>{if(mine())done();};
  $('#aq').value='';$('#ar').hidden=$('#as').hidden=true;mic(true);
  wait(20000,()=>hush(typed)); // aucune réponse du téléphone, même après la demande de permission
  try{r.start();}catch(e){hush(typed);}
}
dlg.addEventListener('close',()=>{if(rec)hush();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&rec)hush();});
function reply(){const r=$('#ar');r.innerHTML=aide.answer($('#aq').value);r.hidden=false;const q=$('#as');q.textContent=$('#aq').value.trim();q.hidden=!q.textContent;dlg.scrollTop=0;}
const lows=R=>'<small'+(R.neg!==null?' class="neg"':'')+'>'+(R.neg!==null?L('Attention : sous zéro à partir du ','Warning: below zero starting ')+dot(short(R.neg))+' ':'')+L('Le plus bas : ','Lowest: ')+money(R.low)+', '+dot(short(R.lowD))+'</small>';
// Petite courbe de l'accueil, même durée que le grand graphique : on la touche pour l'ouvrir
function mini(){
  const P=project(),v=P.pts.map(x=>x.b),lo=Math.min(...v),hi=Math.max(...v),k=hi-lo||1,W=100,H=40,y=b=>hi===lo?H/2:H-3-(b-lo)/k*(H-6),x=i=>4+i/(v.length-1)*(W-8);
  const pts=v.map((b,i)=>x(i).toFixed(1)+' '+y(b).toFixed(1)).join('L'),e=v.length-1,c=S.line||'var(--ac)';
  const len=span[view]+' '+unit(),neg=P.neg!==null;
  return'<button class="mini" data-do="chart" aria-label="'+L('Ouvrir le graphique, ','Open the chart, ')+len+(neg?L(', sous zéro à partir du ',', below zero starting ')+short(P.neg):'')+'"><svg viewBox="0 0 '+W+' '+H+'" aria-hidden="true"><path d="M'+pts+'L'+x(e)+' '+H+'L4 '+H+'Z" fill="'+c+'" opacity=".16"/>'+(lo<0&&hi>0?'<path d="M4 '+y(0).toFixed(1)+'H'+(W-4)+'" stroke="var(--rd)" stroke-dasharray="3 3"/>':'')+'<path d="M'+pts+'" fill="none" stroke="'+c+'" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="'+x(e)+'" cy="'+y(v[e]).toFixed(1)+'" r="3" fill="'+c+'"/></svg><span class="'+(neg?'neg':'')+'">'+(neg?L('Sous zéro','Below zero'):len)+'<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M7 1.5h3.500V5M5 10.500H1.500V7M10.500 1.500L7 5M1.500 10.500L5 7"/></svg></span></button>';
}
function chartHtml(P){
  const last=P.pts[P.pts.length-1];
  let h='<div class="head"><h2 id="dt" tabindex="-1" autofocus>'+L('Graphique','Chart')+'</h2><button data-do="close">'+L('Fermer','Close')+'</button></div><div class="seg">'+[['j',L('Jour','Day')],['s',L('Semaine','Week')],['m',L('Mois','Month')],['a',L('Année','Year')]].map(v=>'<button data-do="view" data-v="'+v[0]+'" aria-pressed="'+(v[0]===view)+'">'+v[1]+'</button>').join('')+'</div>';
  h+='<div class="gl"><div><small>'+L('Solde prévu, ','Expected balance, ')+short(last.x)+'</small><b class="'+(last.b<0?'neg':'')+'" style="font-size:20px">'+money(last.b)+'</b>'+lows(P)+'</div><select id="span" aria-label="'+L('Durée du graphique','Chart length')+'">'+RANGE[view].map(r=>'<option value="'+r+'"'+(r===span[view]?' selected':'')+'>'+r+' '+unit()+'</option>').join('')+'</select></div><div class="chart"><canvas id="ch" role="img" aria-label="'+L('Solde prévu de ','Expected balance from ')+money(S.bal||0)+L(' aujourd’hui à ',' today to ')+money(last.b)+L(' le ',' on ')+short(last.x)+'"></canvas></div>';
  return h;
}
function chartForm(again){
  const P=project(),h=chartHtml(P);if(again)dlg.innerHTML=h;else open(h);
  dlg.classList.add('full');
  plot(P);
}
const chartAgain=f=>{draw();chartForm(true);const e=dlg.querySelector(f);if(e)e.focus({preventScroll:true});};
dlg.addEventListener('close',()=>{if(chart){chart.destroy();chart=null;}});
function home(){
  const n=today(),ev=events(n+400),late=ev.filter(e=>e.due<n),up=ev.filter(e=>e.due>=n),nx=up[0];
  let b=S.bal||0;ev.forEach(e=>{b+=e.t.s*e.a;e.after=b;});
  const Q=flow(monthOn());
  const none=S.bal===null&&!S.items.length;
  let h='<div class="head"><div><h1>Budget <span class="pb">PapaBinZ</span></h1><div class="date">'+fmt(n,{weekday:'short',day:'numeric',month:'long',year:'numeric'})+'</div></div>'+(none?'':'<button class="face" data-do="aide" aria-label="'+L('Poser une question à PapaBinZ','Ask PapaBinZ a question')+'">'+FACE+'</button>')+'</div>'+banner();
  if(none)return h+'<div style="margin-top:12px">'+langs()+'</div><div class="note"><h2 style="margin-top:0">'+L('Pour commencer','Getting started')+'</h2><p>'+L('Entrez le solde de votre compte, puis ajoutez vos paiements et vos revenus. Vous pourrez tout corriger ensuite.','Enter your account balance, then add your payments and income. You can correct everything later.')+'</p><div class="acts"><button class="main" data-do="bal">'+L('Entrer mon solde','Enter my balance')+'</button><button data-do="add">'+L('Ajouter un paiement','Add a payment')+'</button><button data-do="demo">'+L('Essayer avec un exemple','Try an example')+'</button></div></div>';
  h+='<div class="two" style="margin-top:12px"><button class="tile" data-do="bal"><small>'+L('Solde du compte','Account balance')+'</small>'+big(S.bal||0)+'<small>'+(S.bal===null?L('Touchez pour l’entrer','Tap to enter it'):L('Touchez pour corriger','Tap to correct'))+'</small></button><div class="tile"><small>'+(nx&&nx.t.s>0?L('Prochain revenu','Next income'):L('Prochain paiement','Next payment'))+'</small>'+(nx?big(nx.t.s*nx.a)+'<small>'+esc(nx.t.n)+', '+short(nx.due)+'</small>':'<b>'+L('Aucun','None')+'</b>')+'</div></div>';
  if(late.length)h+='<h2>'+L('À confirmer','To confirm')+'</h2><small>'+L('La date est passée. Touchez Payé ou Reçu si c’est fait.','The date has passed. Tap Paid or Received if it’s done.')+'</small>'+late.slice(0,20).map(e=>evRow(e,true)).join('')+(late.length>20?'<small>'+L('Et ','And ')+(late.length-20)+L(' autres ensuite.',' more after that.')+'</small>':'');
  h+='<div class="line"><div><small>'+L('Solde prévu, ','Expected balance, ')+short(Q.end)+'</small><b class="'+(Q.b<0?'neg':'')+'" style="font-size:20px">'+money(Q.b)+'</b>'+lows(Q)+'</div>'+mini()+'</div>';
  h+='<h2>'+L('À venir','Coming up')+'</h2>'+(up.length?up.slice(0,more).map(e=>evRow(e)).join('')+(up.length>more?'<button class="wide" data-do="more">'+L('Voir la suite','Show more')+'</button>':'')+(more>6&&up.length>6?'<button class="wide" data-do="less">'+L('Voir moins','Show less')+'</button>':''):'<p class="mu">'+L('Rien de prévu pour l’instant.','Nothing planned yet.')+'</p><button class="main wide" data-do="add">'+L('Ajouter un paiement','Add a payment')+'</button>');
  return h;
}
function banner(){
  if(!Store.ok)return'<div class="note" id="noMem">'+(Store.preview?L('Aperçu pour essayer : rien n’est gardé en mémoire ici.','Trial preview: nothing is saved here.'):L('Cet appareil bloque la mémoire : vos chiffres seront perdus en fermant la page.','This device blocks storage: your numbers will be lost when you close the page.'))+'</div>';
  if(!S.ex&&S.items.length&&S.hist.length&&(S.backup===null||today()-S.backup>30))return'<div class="note"><p>'+(S.backup===null?L('Vous n’avez pas encore de copie de sauvegarde.','You don’t have a backup copy yet.'):L('Votre dernière copie de sauvegarde a plus de 30 jours.','Your last backup copy is more than 30 days old.'))+'</p><button class="wide" data-do="export">'+L('Faire une copie','Make a copy')+'</button></div>';
  return'';
}
function plot(P){
  const c=$('#ch');if(chart){chart.destroy();chart=null;}if(!c)return;
  const p=pal(),col=S.line||p.ac,f={family:'Figtree, system-ui, sans-serif',size:13};
  // Jusqu'à 400 jours : le solde de chaque jour, pour ne manquer aucun creux. Plus long : un point par période.
  const n=today(),E=P.end-n,daily=E<=400,pts=daily?P.cum.map((v,i)=>({x:i,y:v/100})):P.pts.map(q=>({x:q.x-n,y:q.b/100}));
  const last=pts[pts.length-1],low=daily&&P.lowD>=n?{x:P.lowD-n,y:P.low/100}:null,zero=pts.some(q=>q.y<0);
  const a=(k)=>'rgba('+rgb(col)+','+k+')';
  const marks=w=>{
    const m=Math.max(3,Math.floor(w/88)),o=[];
    if(view==='j'||view==='s'){const u=view==='s'?7:1,st=Math.ceil(E/u/m)*u;for(let x=0;x<=E;x+=st)o.push({value:x,label:x?fmt(n+x,{day:'numeric',month:'short'}):L('auj.','today')});return o;}
    const t=D(n),u=view==='a'?12:1,N=Math.ceil(E/30.4/u),st=Math.ceil(N/m)*u;
    for(let i=view==='a'?12-t.m:1;;i+=st){const x=dn(t.y,t.m+i,1)-n;if(x>E)break;o.push({value:x,label:view==='a'?String(D(n+x).y):fmt(n+x,{month:'short',year:'2-digit'})});}
    return o;
  };
  const deco={id:'deco',afterDatasetsDraw(g){
    const k=g.ctx,A=g.chartArea,X=v=>g.scales.x.getPixelForValue(v),Y=v=>g.scales.y.getPixelForValue(v),dot=(q,r,fill)=>{k.beginPath();k.arc(X(q.x),Y(q.y),r,0,7);k.fillStyle=fill;k.fill();k.lineWidth=2;k.strokeStyle=col;k.stroke();};
    k.save();
    const act=g.tooltip&&g.tooltip.getActiveElements()[0];
    if(act){k.beginPath();k.moveTo(act.element.x,A.top);k.lineTo(act.element.x,A.bottom);k.lineWidth=1;k.strokeStyle=p.mu;k.stroke();}
    dot(last,3.5,col);
    if(low){dot(low,4.5,p.bg);
      const tx=money(P.low)+', '+short(P.lowD);k.font='600 13px Figtree, system-ui, sans-serif';const w=k.measureText(tx).width+14,x=Math.min(Math.max(X(low.x)-w/2,A.left+2),A.right-w),y=Y(low.y)+34>A.bottom?Y(low.y)-36:Y(low.y)+11;
      k.fillStyle=p.cd;k.strokeStyle=p.ln;k.lineWidth=1;k.beginPath();k.roundRect(x,y,w,24,7);k.fill();k.stroke();k.fillStyle=P.low<0?p.rd:p.tx;k.textBaseline='middle';k.fillText(tx,x+7,y+12.5);}
    k.restore();
  }};
  chart=new Chart(c,{type:'line',plugins:[deco],data:{datasets:[{data:pts,parsing:false,stepped:daily,borderColor:col,borderWidth:1.5,borderJoinStyle:'round',pointRadius:0,pointHoverRadius:4,pointHoverBackgroundColor:col,pointHoverBorderColor:p.bg,
      fill:'origin',backgroundColor:g=>{const A=g.chart.chartArea;if(!A)return a(.2);const q=g.chart.ctx.createLinearGradient(0,A.top,0,A.bottom);q.addColorStop(0,a(.42));q.addColorStop(1,a(.03));return q;}}]},
    options:{animation:false,responsive:true,maintainAspectRatio:false,layout:{padding:{top:8,right:6}},interaction:{mode:'index',axis:'x',intersect:false},plugins:{legend:{display:false},tooltip:{displayColors:false,backgroundColor:p.cd,titleColor:p.tx,bodyColor:p.tx,borderColor:p.mu,borderWidth:1,titleFont:f,bodyFont:{...f,size:16,weight:700},padding:10,caretSize:0,callbacks:{title:i=>short(n+i[0].parsed.x),label:i=>money(Math.round(i.parsed.y*100))}}},
    scales:{x:{type:'linear',min:0,max:E,afterBuildTicks:s=>{s.ticks=marks(s.chart.width-60);},ticks:{autoSkip:false,color:p.mu,font:f,maxRotation:0,align:'inner',callback:(v,i,t)=>t[i].label},grid:{display:false},border:{color:p.ln}},
      y:{beginAtZero:true,ticks:{color:p.mu,font:f,maxTicksLimit:7,callback:v=>cur(v)},grid:{lineWidth:g=>g.tick.value===0?1.25:.5,color:g=>g.tick.value===0?(zero?p.rd:p.mu):p.ln},border:{display:false}}}}});
}
function payPage(){
  const all=S.items.map(t=>({t,e:next(t)})),on=all.filter(x=>x.e),off=all.filter(x=>!x.e);
  const tot=s=>Math.round(on.filter(x=>x.t.s===s).reduce((v,x)=>v+x.e.g.a*YEAR[x.e.g.f],0)/1200)*100;
  const row=x=>{const g=x.e?x.e.g:x.t.seg[x.t.seg.length-1],nxt=x.e&&x.t.seg[x.t.seg.indexOf(g)+1];return'<div class="row"><button class="open" data-do="edit" data-id="'+esc(x.t.id)+'"><span>'+esc(x.t.n)+'<small>'+fq(g.f)+' · '+(x.e?short(x.e.due):L('terminé','ended'))+(nxt?'<br>'+L('puis ','then ')+money(nxt.a)+L(' dès le ',' from ')+short(Math.max(nxt.from,nxt.d)):'')+(x.e&&x.t.end!==null?'<br>'+L('jusqu’au ','until ')+short(x.t.end):'')+'</small></span>'+amt(x.t.s,g.a)+'</button><button data-do="edit" data-id="'+esc(x.t.id)+'" aria-label="'+L('Modifier ','Edit ')+esc(x.t.n)+'">'+L('Modifier','Edit')+'</button></div>';};
  const grp=(ti,l)=>l.length?'<h2>'+ti+'</h2>'+l.sort((a,b)=>(a.e?a.e.due:0)-(b.e?b.e.due:0)).map(row).join(''):'';
  return'<div class="head"><h1>'+L('Mes paiements','My payments')+'</h1><button class="main" data-do="add">'+L('Ajouter','Add')+'</button></div>'+
    (all.length?'<div class="two" style="margin-top:12px"><div class="tile" style="min-height:0"><small>'+L('Revenus, par mois','Income, per month')+'</small><b class="in">'+money(tot(1))+'</b></div><div class="tile" style="min-height:0"><small>'+L('Paiements, par mois','Payments, per month')+'</small><b>'+money(tot(-1))+'</b></div></div><small style="margin-top:8px">'+L('Moyenne sur 12 mois, sans les montants « une seule fois ».','12-month average, without one-time amounts.')+'</small>':'<p class="mu">'+L('Ajoutez votre premier paiement ou revenu. Il se répétera tout seul.','Add your first payment or income. It will repeat by itself.')+'</p>')+
    grp(L('Paiements','Payments'),on.filter(x=>x.t.s<0))+grp(L('Revenus','Income'),on.filter(x=>x.t.s>0))+grp(L('Terminés','Ended'),off);
}
let histMax=60;
function histPage(){
  const l=S.hist.map((h,i)=>({h,i})).sort((a,b)=>b.h.due-a.h.due||b.i-a.i).map(x=>x.h);let m='',out='<div class="head"><h1>'+L('Historique','History')+'</h1></div>';
  if(!l.length)return out+'<p class="mu">'+L('Les paiements que vous confirmez avec Payé ou Reçu seront gardés ici.','Payments you confirm with Paid or Received are kept here.')+'</p>';
  for(const h of l.slice(0,histMax)){
    const k=fmt(h.due,{month:'long',year:'numeric'});if(k!==m){m=k;out+='<h2 style="text-transform:capitalize">'+k+'</h2>';}
    out+='<div class="row"><div class="open" style="display:flex"><span>'+esc(h.n)+'<small>'+L('Prévu ','Due ')+short(h.due)+L(' · confirmé ',' · confirmed ')+short(h.done)+'</small></span>'+amt(h.s,h.a)+'</div><button data-do="undo" data-id="'+esc(h.id)+'" aria-label="'+L('Annuler ','Undo ')+esc(h.n)+'">'+L('Annuler','Undo')+'</button></div>';
  }
  return out+(l.length>histMax?'<button class="wide" data-do="moreHist">'+L('Voir la suite','Show more')+'</button>':'');
}
function setPage(){
  return'<div class="head"><h1>'+L('Réglages','Settings')+'</h1></div><h2>Langue / Language</h2>'+langs()+'<h2>'+L('Couleur du fond','Background colour')+'</h2><div class="sw">'+THEMES.map(t=>'<button data-do="theme" data-c="'+t[1]+'" style="background:'+t[1]+';color:'+ink(t[1])+'" aria-pressed="'+(S.bg===t[1])+'">'+L(t[0],t[2])+'</button>').join('')+'</div>'+
  '<label class="pick">'+L('Mon fond','My background')+'<input type="color" id="cb" value="'+S.bg+'"></label><label class="pick">'+L('Ligne du graphique','Chart line')+'<input type="color" id="cl" value="'+(S.line||pal().ac)+'"></label>'+(S.line?'<button class="wide" data-do="autoLine">'+L('Remettre la ligne automatique','Reset the line to automatic')+'</button>':'')+
  '<h2>'+L('Copie de sauvegarde','Backup copy')+'</h2><p class="mu">'+L('Vos chiffres restent seulement sur cet appareil. Gardez une copie dans Fichiers ou envoyez-la-vous par courriel.','Your numbers stay on this device only. Keep a copy in Files or email it to yourself.')+'</p><p class="mu">'+L('Dernière copie : ','Last copy: ')+(S.backup===null?L('aucune','none'):short(S.backup))+'</p><div class="acts"><button class="main" data-do="export">'+L('Faire une copie','Make a copy')+'</button><button data-do="import">'+L('Reprendre une copie','Restore a copy')+'</button></div><input type="file" id="file" hidden>'+
  '<h2>'+L('Tout effacer','Erase everything')+'</h2><p class="mu">'+L('Efface le solde, les paiements et l’historique de cet appareil.','Erases the balance, payments and history from this device.')+'</p><button class="wide danger" data-do="wipe">'+L('Tout effacer','Erase everything')+'</button>';
}
function draw(){
  document.documentElement.lang=LC();document.title='Budget PapaBinZ';
  $('meta[name=apple-mobile-web-app-title]').content=document.title;$('link[rel=manifest]').href=L('./manifest.webmanifest','./manifest-en.webmanifest');
  const nav={home:L('Accueil','Home'),pay:L('Paiements','Payments'),hist:L('Historique','History'),set:L('Réglages','Settings')};
  document.querySelectorAll('#nav button').forEach(b=>b.lastChild.textContent=nav[b.dataset.p]);
  drawn=today();paint();if(chart){chart.destroy();chart=null;}
  main.innerHTML={home,pay:payPage,hist:histPage,set:setPage}[page]();
  const x=$('#exbar');x.hidden=!S.ex||page==='set';if(S.ex)x.innerHTML='<span>'+L('Exemple, chiffres fictifs','Example, made-up numbers')+'</span><button data-do="lang" data-l="'+L('en','fr')+'" lang="'+L('en','fr')+'">'+L('English','Français')+'</button><button class="main" data-do="endDemo">'+L('Commencer','Start')+'</button>';
  document.querySelectorAll('#nav button').forEach(b=>b.dataset.p===page?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
}
/* ---------- fenêtres ---------- */
function open(html){dlg.classList.remove('full');dlg.innerHTML=html;dlg.showModal();dlg.scrollTop=0;}
const close=()=>dlg.close();
const fail=m=>{const e=dlg.querySelector('.err');e.textContent=m;e.setAttribute('role','alert');};
function ask(title,text,yes,fn){open('<h2 id="dt" tabindex="-1" autofocus>'+title+'</h2><p>'+text+'</p><div class="acts" style="margin-top:14px"><button class="danger" id="yes">'+yes+'</button><button class="main" data-do="close">'+L('Retour','Back')+'</button></div>');$('#yes').onclick=()=>{close();fn();};}
function balForm(){
  const l=events(today());
  open('<h2 id="dt" tabindex="-1" autofocus>'+L('Solde du compte','Account balance')+'</h2><form><label>'+L('Solde affiché par votre banque ($)','Balance shown by your bank ($)')+'<input id="b" inputmode="decimal" autocomplete="off" value="'+(S.bal===null?'':plain(Math.abs(S.bal)))+'"></label><label class="chk"><input type="checkbox" id="bn"'+(S.bal<0?' checked':'')+'><span>'+L('Le compte est à découvert (sous zéro)','The account is overdrawn (below zero)')+'</span></label>'+
  (l.length?'<p style="margin-top:14px">'+L('Cochez ce qui est déjà compté dans ce solde :','Check what is already included in this balance:')+'</p>'+l.map((e,i)=>'<label class="chk"><input type="checkbox" data-i="'+i+'"><span>'+esc(e.t.n)+', '+short(e.due)+'</span>'+amt(e.t.s,e.a)+'</label>').join(''):'')+
  '<div class="err"></div><div class="two"><button type="button" data-do="close">'+L('Retour','Back')+'</button><button class="main">'+L('Enregistrer','Save')+'</button></div></form>');
  dlg.querySelector('form').onsubmit=ev=>{ev.preventDefault();const v=cents($('#b').value);if(v===null)return fail(L('Entrez un montant, par exemple 1250,50.','Enter an amount, for example 1250.50.'));
    S.bal=$('#bn').checked?-Math.abs(v):v;S.hist.forEach(h=>h.app=false);/* le solde de la banque fait foi */dlg.querySelectorAll('[data-i]:checked').forEach(c=>record(l[c.dataset.i],false));close();save();toast(L('Solde enregistré','Balance saved'));};
}
function record(e,app){S.hist.push({id:uid(),item:e.t.id,n:e.t.n,s:e.t.s,a:e.a,orig:e.orig,due:e.due,done:today(),app});if(app)S.bal=(S.bal||0)+e.t.s*e.a;}
function itemForm(t){
  const e=t&&next(t),g=t?(e?e.g:t.seg[t.seg.length-1]):{a:0,f:'m'},d0=t?(e?e.orig:g.d):today();
  open('<h2 id="dt" tabindex="-1" autofocus>'+(t?L('Modifier','Edit'):L('Ajouter','Add'))+'</h2><form><label>'+L('Nom','Name')+'<input id="fn" maxlength="60" autocomplete="off" placeholder="'+L('Ex. : Électricité','E.g. Electricity')+'" value="'+(t?esc(t.n):'')+'"></label><div class="two"><label>Type<select id="fs"><option value="-1">'+L('Paiement','Payment')+'</option><option value="1"'+(t&&t.s>0?' selected':'')+'>'+L('Revenu','Income')+'</option></select></label><label>'+L('Montant ($)','Amount ($)')+'<input id="fa" inputmode="decimal" autocomplete="off" value="'+(t?plain(g.a):'')+'"></label></div><label>'+L('Se répète','Repeats')+'<select id="ff">'+Object.keys(FREQ).map(k=>'<option value="'+k+'"'+(k===g.f?' selected':'')+'>'+fq(k)+'</option>').join('')+'</select></label><label>'+L('Prochaine date','Next date')+'<input id="fd" type="date" value="'+iso(d0)+'"></label><label id="fel">'+L('Dernière date (facultatif)','Last date (optional)')+'<input id="fe" type="date" value="'+(t&&t.end!==null?iso(t.end):'')+'"></label><div class="err"></div><div class="two"><button type="button" data-do="close">'+L('Retour','Back')+'</button><button class="main">'+L('Enregistrer','Save')+'</button></div></form>'+(t?'<button class="wide danger" id="del" style="margin-top:10px">'+L('Supprimer','Delete')+'</button>':''));
  const once=()=>$('#fel').hidden=$('#ff').value==='u';once();$('#ff').onchange=once;
  dlg.querySelector('form').onsubmit=ev=>{
    ev.preventDefault();
    const n=$('#fn').value.trim(),a=cents($('#fa').value),f=$('#ff').value,d=un($('#fd').value),ds=$('#fe').value,end=f==='u'||!ds?null:un(ds),now=today();
    if(!n)return fail(L('Entrez un nom.','Enter a name.'));if(a===null||a<=0)return fail(L('Entrez un montant plus grand que zéro.','Enter an amount greater than zero.'));if(d===null)return fail(L('Choisissez une date.','Choose a date.'));
    const same=e&&d===e.orig&&f===g.f;
    if(f==='u'&&d<now&&!same)return fail(L('Choisissez aujourd’hui ou une date à venir.','Choose today or a future date.'));
    if(end!==null&&end<d)return fail(L('La dernière date doit suivre la prochaine date.','The last date must be after the next date.'));
    const o=t||{id:uid(),ex:{}};o.n=n;o.s=Number($('#fs').value);o.end=end;
    if(same)o.seg=[{from:e.orig,d:g.d,a,f}].concat(o.seg.slice(o.seg.indexOf(g)+1));
    else{if(t&&S.hist.some(h=>h.item===t.id&&h.orig>=d))return fail(L('Cette date est déjà confirmée dans l’historique. Choisissez une date plus loin.','This date is already confirmed in the history. Choose a later date.'));o.seg=[{from:Math.max(d,now),d,a,f}];o.ex={};}
    if(!t)S.items.push(o);close();save();toast(L('Enregistré','Saved'));
  };
  if(t)$('#del').onclick=()=>{close();ask(L('Supprimer « ','Delete “')+esc(t.n)+L(' » ?','”?'),L('Les prochaines dates disparaîtront de la projection. Ce qui est déjà dans l’historique y restera.','Future dates will disappear from the projection. What is already in the history will stay.'),L('Supprimer','Delete'),()=>{S.items=S.items.filter(x=>x!==t);save();toast(L('Supprimé','Deleted'));});};
}
function occForm(e){
  const once=e.g.f==='u';
  open('<h2 id="dt" tabindex="-1" autofocus>'+esc(e.t.n)+'</h2><form><small>'+fq(e.g.f)+L(' · prévu ',' · due ')+short(e.due)+'</small><div class="two"><label>'+L('Montant ($)','Amount ($)')+'<input id="oa" inputmode="decimal" autocomplete="off" value="'+plain(e.a)+'"></label><label>'+L('Date','Date')+'<input id="od" type="date" value="'+iso(e.due)+'"></label></div>'+
  (once?'':'<label class="chk" style="margin-top:12px"><input type="radio" name="sc" value="1" checked><span>'+L('Cette fois seulement','This time only')+'</span></label><label class="chk"><input type="radio" name="sc" value="n"><span>'+L('Cette fois et toutes les suivantes','This time and all following')+'</span></label>')+
  '<div class="err"></div><div class="two"><button type="button" data-do="close">'+L('Retour','Back')+'</button><button class="main">'+L('Enregistrer','Save')+'</button></div></form><button class="wide" id="skip" style="margin-top:10px">'+(once?L('Retirer de la liste','Remove from the list'):L('Sauter cette fois','Skip this time'))+'</button>');
  dlg.querySelector('form').onsubmit=ev=>{
    ev.preventDefault();const a=cents($('#oa').value),d=un($('#od').value),t=e.t;
    if(a===null||a<=0)return fail(L('Entrez un montant plus grand que zéro.','Enter an amount greater than zero.'));if(d===null)return fail(L('Choisissez une date.','Choose a date.'));
    const all=!once&&dlg.querySelector('[name=sc]:checked').value==='n';
    if(!all){t.ex[e.orig]={a,to:d};}
    else{
      const i=t.seg.indexOf(e.g),moved=d!==e.due,from=moved?Math.min(d,e.orig):e.orig;
      if(moved&&(S.hist.some(h=>h.item===t.id&&h.orig>=from)||occ(t,e.orig-1,doneSet()).some(x=>x.orig>=from)))return fail(L('Cette date arrive avant un autre paiement déjà prévu ou confirmé.','This date comes before another payment already planned or confirmed.'));
      const keep=t.seg.slice(0,i);if(e.g.from<from)keep.push(e.g);
      // Montant changé : le jour du mois reste. Date changée : la répétition repart de la nouvelle date.
      t.seg=keep.concat({from,d:moved?d:e.g.d,a,f:e.g.f});
      for(const k in t.ex)if(+k>=from&&(moved||+k===e.orig))delete t.ex[k];
      if(!moved&&e.due!==e.orig)t.ex[e.orig]={a,to:e.due};
    }
    close();save();toast(L('Enregistré','Saved'));
  };
  $('#skip').onclick=()=>{e.t.ex[e.orig]={skip:true};close();save();toast(once?L('Retiré','Removed'):L('Sauté cette fois','Skipped this time'));};
}
/* ---------- copie de sauvegarde ---------- */
async function backup(){
  const b=JSON.stringify(Object.assign({},S,{app:'mon-budget',backup:today()})),name='budget-papabinz-'+iso(today());
  const ok=()=>{S.backup=today();save();toast(L('Copie prête','Copy ready'));};
  for(const x of[['.json','application/json'],['.txt','text/plain']]){
    const f=new File([b],name+x[0],{type:x[1]});
    if(navigator.canShare&&navigator.canShare({files:[f]})&&matchMedia('(pointer:coarse)').matches){
      try{await navigator.share({files:[f],title:'Budget PapaBinZ'});return ok();}catch(e){if(e.name==='AbortError')return;break;}
    }
  }
  const u=URL.createObjectURL(new Blob([b],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download=name+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),6e4);ok();
}
async function restore(f){
  let o=null;try{o=clean(JSON.parse(await f.text()));}catch(e){}
  if(!o)return toast(L('Ce fichier n’est pas une copie de Budget PapaBinZ.','This file is not a Budget PapaBinZ copy.'));
  ask(L('Reprendre cette copie ?','Restore this copy?'),L('Elle contient ','It contains ')+o.items.length+L(' paiements ou revenus et ',' payments or income items and ')+o.hist.length+L(' lignes d’historique. Elle remplacera ce qui est sur cet appareil.',' history lines. It will replace what is on this device.'),L('Remplacer','Replace'),()=>{o.lang=S.lang;S=o;page='home';save();toast(L('Copie reprise','Copy restored'));});
}
const DEMO=[['Pension','Pension'],['Rente','Annuity'],['Logement','Housing'],['Électricité','Electricity'],['Internet et cellulaire','Internet and cell'],['Auto','Car'],['Assurances','Insurance'],['Essence','Gas'],['Épicerie','Groceries'],['Taxes municipales','Property taxes']];
function example(base){
  const n=today(),t=D(n),day=d=>{let x=dn(t.y,t.m,d);if(x<n)x=dn(t.y,t.m+1,d);return x;};
  const o=blank();o.bg=base.bg;o.line=base.line;o.lang=base.lang;o.ex=true;o.bal=248000;
  o.items=[[1650,1,'m',day(1)],[1050,1,'m',day(27)],[780,-1,'m',day(1)],[145,-1,'m',day(5)],[118,-1,'m',day(8)],[170,-1,'q',n+10],[132,-1,'m',day(15)],[180,-1,'m',day(20)],[160,-1,'s',n+2],[1850,-1,'a',dn(t.y+(t.m>1?1:0),2,1)]].map((x,i)=>({id:uid(),n:DEMO[i][o.lang==='en'?1:0],s:x[1],end:null,ex:{},seg:[{from:x[3],d:x[3],a:x[0]*100,f:x[2]}]}));
  return o;
}
function demo(){S=example(S);save();}
// L'exemple suit la langue choisie
function setLang(l){const a=l==='en'?0:1;if(S.ex)for(const x of S.items.concat(S.hist)){const d=DEMO.find(d=>d[a]===x.n);if(d)x.n=d[1-a];}S.lang=l;save();}
const wipe=()=>{const o=blank();o.bg=S.bg;o.line=S.line;o.lang=S.lang;S=o;page='home';save();};
/* ---------- actions ---------- */
document.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.p){page=b.dataset.p;more=6;histMax=60;draw();$('#scroll').scrollTop=0;return;}
  const t=S.items.find(x=>x.id===b.dataset.id),find=()=>occ(t,+b.dataset.o,doneSet()).find(e=>e.orig===+b.dataset.o);
  switch(b.dataset.do){
    case'close':close();break;
    case'bal':balForm();break;
    case'aide':aideForm();if(micOff()){$('#aq').focus();}else listen();break;
    case'mic':rec?hush():listen();break;
    case'idea':hush();$('#aq').value=b.textContent;reply();break;
    case'add':itemForm(null);break;
    case'edit':itemForm(t);break;
    case'occ':occForm(find());break;
    case'pay':{const e=find();if(e){record(e,true);save();toast(e.t.n+' : '+(e.t.s>0?'r'+L('eçu','eceived'):'p'+L('ayé','aid')));}break;}
    case'undo':{const h=S.hist.find(x=>x.id===b.dataset.id);if(h){S.hist=S.hist.filter(x=>x!==h);if(h.app)S.bal-=h.s*h.a;save();toast(L('Annulé','Undone')+(h.app?L(', solde corrigé',', balance corrected'):''));}break;}
    case'chart':chartForm();break;
    case'view':view=b.dataset.v;chartAgain('[data-v='+view+']');break;
    case'more':more+=12;draw();break;
    case'less':more=6;draw();break;
    case'moreHist':histMax+=60;draw();break;
    case'theme':S.bg=b.dataset.c;S.line=null;save();break;
    case'lang':setLang(b.dataset.l);break;
    case'autoLine':S.line=null;save();break;
    case'export':backup();break;
    case'import':$('#file').click();break;
    case'demo':demo();break;
    case'endDemo':if(virgin){wipe();break;}ask(L('Effacer l’exemple ?','Clear the example?'),L('Les chiffres fictifs seront effacés et vous pourrez entrer les vôtres.','The made-up numbers will be erased and you can enter your own.'),L('Effacer l’exemple','Clear the example'),wipe);break;
    case'wipe':ask(L('Tout effacer ?','Erase everything?'),L('Le solde, les paiements et l’historique seront effacés pour de bon. Faites une copie avant si vous voulez les garder.','The balance, payments and history will be erased for good. Make a copy first if you want to keep them.'),L('Tout effacer','Erase everything'),()=>{wipe();toast(L('Tout est effacé','Everything is erased'));});break;
  }
});
document.addEventListener('change',ev=>{
  const e=ev.target;
  if(e.id==='span'){span[view]=+e.value;chartAgain('#span');}
  if(e.id==='cb'){S.bg=e.value;save();}
  if(e.id==='cl'){S.line=e.value;save();}
  if(e.id==='file'&&e.files[0]){restore(e.files[0]);e.value='';}
});
document.addEventListener('input',ev=>{if(ev.target.id==='cb'){S.bg=ev.target.value;paint();}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&drawn!==today()&&!dlg.open)draw();});
// iPhone : après le clavier, remettre la page à sa place
const settle=()=>setTimeout(()=>{if(!/^(INPUT|SELECT)$/.test((document.activeElement||{}).tagName))scrollTo(0,0);},60);
dlg.addEventListener('close',settle);document.addEventListener('focusout',settle);
setInterval(()=>{if(drawn!==today()&&!dlg.open)draw();},60000);
if(virgin)S=example(S);
draw();
})();
