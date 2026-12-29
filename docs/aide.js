// PapaBinZ répond aux questions sur le budget. Tout est calculé sur l'appareil, rien n'est envoyé.
window.Aide=function(X){
'use strict';
const {L,dn,D,dim,un,fmt,today,money,cents,esc,events,project,state,YEAR,next}=X;
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[\s\u00a0\u202f]+/g,' ').replace(/œ/g,'oe')
  .replace(/([a-z])[-–]|[-–](?=[a-z])/g,'$1 ').replace(/[^a-z0-9$.,\/ -]/g,' ').replace(/[.,](?!\d)/g,' ').replace(/ +/g,' ').replace(/\b(premier|first)\b/g,'1').trim();
const MON={jan:0,janv:0,janvier:0,january:0,fev:1,fevr:1,fevrier:1,feb:1,february:1,mars:2,mar:2,march:2,avr:3,avril:3,apr:3,april:3,mai:4,may:4,juin:5,jun:5,june:5,juil:6,juillet:6,jul:6,july:6,aout:7,aug:7,august:7,sept:8,sep:8,septembre:8,september:8,oct:9,octobre:9,october:9,nov:10,novembre:10,november:10,dec:11,decembre:11,december:11};
const M='('+Object.keys(MON).sort((a,b)=>b.length-a.length).join('|')+')\\b';
const WD={dimanche:0,sunday:0,lundi:1,monday:1,mardi:2,tuesday:2,mercredi:3,wednesday:3,jeudi:4,thursday:4,vendredi:5,friday:5,samedi:6,saturday:6};
const NB={un:1,une:1,a:1,an:1,one:1,deux:2,two:2,trois:3,three:3,quatre:4,four:4,cinq:5,five:5,six:6,sept:7,seven:7,huit:8,eight:8,neuf:9,nine:9,dix:10,ten:10,quinze:15,fifteen:15,vingt:20,twenty:20,trente:30,thirty:30};
const N='(\\d{1,4}|'+Object.keys(NB).join('|')+')',nb=s=>NB[s]||+s;
const U='(jours?|days?|semaines?|weeks?|mois|months?|ans?|annees?|years?)\\b';
const addM=(n,k)=>{const t=D(n),y=t.y+Math.floor((t.m+k)/12),m=((t.m+k)%12+12)%12;return dn(y,m,Math.min(t.d,dim(y,m)));};
const plus=(n,k,u)=>/^(j|d)/.test(u)?n+k:/^(s|w)/.test(u)?n+7*k:/^m/.test(u)?addM(n,k):addM(n,12*k);
const eom=(y,m)=>dn(y,m+1,0);
/* Une date dans la phrase : {from, d} ; e = date impossible */
function date1(q){
  const n=today(),t=D(n),wd=new Date(n*864e5).getUTCDay();let m;
  const hit=(d,from,k)=>({d,from:from===undefined?d:from,q:q.replace(m[0],' '),span:!!k});
  const day=(d,mo,y)=>{
    if(d<1||d>31)return{e:1};
    if(y)return d>dim(y,mo)?{e:1}:hit(dn(y,mo,d));
    for(let i=0;i<5;i++)if(d<=dim(t.y+i,mo)&&dn(t.y+i,mo,d)>=n)return hit(dn(t.y+i,mo,d));
    return{e:1};
  };
  if(m=/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/.exec(q))return +m[2]>12||+m[2]<1?{e:1}:day(+m[3],m[2]-1,+m[1]);
  if(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/.test(q))return{e:2};
  if(m=new RegExp('\\b(\\d{1,2})(?:er|e|st|nd|rd|th)? (?:de |of )?'+M+'(?: (\\d{4})\\b(?! ?(?:\\$|dollar)))?').exec(q))return day(+m[1],MON[m[2]],+m[3]||0);
  if(m=new RegExp('\\b'+M+' (?:the )?(\\d{1,2})(?:st|nd|rd|th)?\\b(?! ?(?:\\$|dollar))(?:,? (\\d{4})\\b(?! ?(?:\\$|dollar)))?').exec(q))return day(+m[2],MON[m[1]],+m[3]||0);
  if(m=/\b(apres demain|day after tomorrow)\b/.exec(q))return hit(n+2);
  if(m=/\b(demain|tomorrow)\b/.exec(q))return hit(n+1);
  if(m=/\b(aujourd ?hui|today|maintenant|right now|now)\b/.exec(q))return hit(n);
  if(m=new RegExp('\\b(?:dans|d ici|in|within|les|the|pour|for)?(?: les| the)? ?(?:next|prochaine?s?) '+N+' '+U).exec(q))return hit(plus(n,nb(m[1]),m[2]),n,1);
  if(m=new RegExp('\\b(?:les |the )?'+N+' prochaine?s? '+U).exec(q))return hit(plus(n,nb(m[1]),m[2]),n,1);
  if(m=new RegExp('\\b(?:dans|d ici|in|within) '+N+' '+U).exec(q))return hit(plus(n,nb(m[1]),m[2]));
  if(m=/\b(?:la )?fin (?:du|de ce) mois(?: ci)?(?! prochain)\b|\b(?:the )?end of (?:the|this) month\b|\bmonth end\b/.exec(q))return hit(eom(t.y,t.m));
  if(m=/\b(?:la )?fin (?:de l |de cette |d )?(?:annee|an)\b(?! prochain)|\b(?:the )?end of (?:the|this) year\b|\byear end\b/.exec(q))return hit(dn(t.y,11,31));
  if(m=/\b(?:la fin du |fin du |le |du |au )?mois prochain\b|\b(?:the )?(?:end of )?next month\b/.exec(q))return hit(eom(t.y,t.m+1),dn(t.y,t.m+1,1),1);
  if(m=/\bce mois(?: ci)?\b|\bthis month\b/.exec(q))return hit(eom(t.y,t.m),n,1);
  if(m=/\b(?:la )?semaine prochaine\b|\bnext week\b/.exec(q)){const s=n+((8-wd)%7||7);return hit(s+6,s,1);}
  if(m=/\bcette semaine\b|\bthis week\b/.exec(q))return hit(n+(7-wd)%7,n,1);
  if(m=/\b(?:la fin de |fin de )?l (?:an|annee) prochaine?\b|\b(?:the )?(?:end of )?next year\b/.exec(q))return hit(dn(t.y+1,11,31),dn(t.y+1,0,1),1);
  if(m=/\bcette annee\b|\bthis year\b/.exec(q))return hit(dn(t.y,11,31),n,1);
  if(m=new RegExp('\\b(?:en|in|fin|d ici|by|end of|until|before|avant|jusqu en|jusqu a|a la fin de|mois de|month of|for|pour|by the end of) (?:la )?(?:fin |end of )?(?:de |d )?'+M+'(?: (\\d{4})\\b(?! ?(?:\\$|dollar)))?').exec(q)){const mo=MON[m[1]],y=+m[2]||(mo<t.m?t.y+1:t.y);return hit(eom(y,mo),Math.max(dn(y,mo,1),y*12+mo===t.y*12+t.m?n:-Infinity),1);}
  if(m=/\b(?:en|in|fin|d ici|by|end of|until|before|avant|jusqu en|jusqu a) (?:la fin de |the end of |fin )?(20\d\d|21\d\d)\b(?! ?(?:\$|dollar))/.exec(q))return hit(dn(+m[1],11,31),Math.max(dn(+m[1],0,1),+m[1]===t.y?n:-Infinity),1);
  if(m=new RegExp('\\b('+Object.keys(WD).join('|')+')\\b(?: prochain)?').exec(q))return hit(n+((WD[m[1]]-wd+7)%7||7));
  if(m=/\b(?:le|au|the|on the) (\d{1,2})(?:er|e|st|nd|rd|th)?\b(?! ?(?:\$|dollar|piastre|jour|day|semaine|week|mois|month|an|annee|year|prochain)|[.,\/]?\d| \d{3})/.exec(q)){
    const d=+m[1];if(d<1||d>31)return{e:1};
    for(let i=0;i<3;i++){const y=t.y+Math.floor((t.m+i)/12),mo=(t.m+i)%12;if(d<=dim(y,mo)&&dn(y,mo,d)>=n)return hit(dn(y,mo,d));}
  }
  return null;
}
function when(q){
  const a=date1(q);if(!a||a.e)return a;
  const by=/\b(d ici|avant|jusqu|by|until|before|till|within|up to)\b/.test(q);
  if(/\b(entre|between|from|du)\b/.test(q)){const b=date1(a.q);if(b&&!b.e)return{d:Math.max(a.d,b.d),from:Math.min(a.from,b.from),q:b.q,span:true};}
  if(by){a.from=Math.min(today(),a.d);a.span=true;}
  return a;
}
function amount(q){
  const v='(\\d{1,3}(?: \\d{3})+(?:[.,]\\d{1,2})?|\\d[\\d.,]*)';
  const m=new RegExp('\\$ ?'+v).exec(q)||new RegExp(v+' ?(?:\\$|dollars?|piastres?|bucks)').exec(q)||new RegExp('(?:^| )'+v+'(?= |$)').exec(q);
  return m?cents(m[1]):null;
}
// Mots trop courants pour reconnaître un paiement par son nom
const STOP=new Set(('de du des la le les un une et ou en au aux pour par sur avec sans mon ma mes ce cet cette est il elle on je me moi tu se si que qui quoi quel quelle quand combien ici ne pas plus dans apres avant jusqu'+
 ' the an of and or to for my me is it in on at by do does did will can if how much many when what which with after before until have has left be am are was much go so no'+
 ' paiement paiements payment payments payer paye pay facture factures bill bills revenu revenus income solde balance compte account bancaire bank banque budget argent money montant amount reste rester prochain prochaine next mois month annee year an ans jour day semaine week total cout coute coutent cost costs bas low fin end date dois peux depense depenser spend zero dollar dollars').split(' '));
const toks=s=>norm(s).split(/[ .,\/$-]+/).filter(w=>w.length>1&&!STOP.has(w)&&!/^\d+$/.test(w)&&MON[w]===undefined&&WD[w]===undefined).map(w=>w.length>3?w.replace(/s$/,''):w);
function named(q){
  const w=new Set(toks(q));let best=0,out=[];
  for(const t of state().items){const k=[...new Set(toks(t.n))].filter(x=>w.has(x)).length;if(k>best){best=k;out=[t];}else if(k&&k===best)out.push(t);}
  return out;
}
/* ---------- phrases ---------- */
const ld=n=>{const y=D(n).y!==D(today()).y,s=fmt(n,Object.assign({day:'numeric',month:'long'},y?{year:'numeric'}:{}));return L(s.replace(/^1 /,'1er '),s);};
const on=n=>n===today()?L('aujourd’hui','today'):L('le ','on ')+ld(n);
const by=n=>n===today()?L('aujourd’hui','today'):L('d’ici le ','by ')+ld(n);
const val=v=>'<b class="'+(v>0?'in':v<0?'neg':'')+'">'+(v>0?'+':v<0?'−':'')+money(Math.abs(v))+'</b>';
const p=s=>'<p>'+s+'</p>',nm=t=>L('« '+esc(t.n)+' »','“'+esc(t.n)+'”');
const rows=l=>'<ul>'+l.slice(0,8).map(e=>'<li><span>'+esc(e.t.n)+'<small>'+ld(e.due)+(e.due<today()?L(' · à confirmer',' · to confirm'):'')+'</small></span>'+val(e.t.s*e.a)+'</li>').join('')+'</ul>'+(l.length>8?p(L('Et '+(l.length-8)+' de plus, compté'+(l.length>9?'s':'')+' dans le total.','And '+(l.length-8)+' more, included in the total.')):'');
const sum=l=>l.reduce((v,e)=>v+e.t.s*e.a,0);
// Solde à la fin de chaque jour, comme la projection de l'accueil
function path(end){const n=today(),a=new Array(end-n+1).fill(0);let b=state().bal;for(const e of events(end))a[Math.max(0,e.due-n)]+=e.t.s*e.a;return a.map(v=>b+=v);}
const lowOf=(c,i0)=>{let i=i0;for(let k=i0;k<c.length;k++)if(c[k]<c[i])i=k;return i;};
const noBal=()=>p(L('Entrez d’abord le solde de votre compte sur la page Accueil.','First enter your account balance on the Home page.'));
const lost=()=>p(L('Je n’ai pas compris cette question. Je réponds seulement sur votre budget : un solde à une date, ce qui est à payer, le plus bas, une dépense possible ou le coût d’un paiement.','I did not understand that question. I only answer about your budget: a balance on a date, what is due, the lowest point, a possible purchase or the cost of a payment.'));

function answer(text){
  const S=state(),n=today(),q0=norm(text);if(!q0)return p(L('Écrivez une question.','Type a question.'));
  const w=when(q0);
  if(w&&w.e)return p(w.e===2?L('Écrivez la date avec le mois en lettres, par exemple « 5 janvier ».','Write the date with the month in letters, for example “January 5”.'):L('Cette date n’existe pas. Essayez par exemple « 5 janvier ».','That date does not exist. Try for example “January 5”.'));
  const q=w?w.q:q0,is=r=>r.test(q0);
  if(is(/\b(ai je|j ai|jai|on a) (deja )?(paye|depense|recu|verse)|\b(did i|have i|i paid|i spent|i received)\b|\b(mois|annee|an|semaine) (dernier|derniere|passee?)\b|\blast (month|week|year)\b|\b(hier|yesterday)\b/))return p(L('Je regarde seulement ce qui s’en vient. Ce qui est déjà payé ou reçu est dans la page Historique.','I only look at what is coming up. What is already paid or received is on the History page.'));
  if(w&&w.d<n)return p(L('Cette date est passée. Je calcule seulement à partir d’aujourd’hui.','That date has passed. I only calculate from today on.'));
  if(w&&w.d>addM(n,612))return p(L('Je peux calculer jusqu’à 50 ans d’avance.','I can calculate up to 50 years ahead.'));
  const it=named(q),amt=amount(q);
  const per=is(/\b(par|chaque|per|every|each|a) (mois|month)\b|\b(mensuel\w*|monthly)\b/)?'m':is(/\b(par|chaque|per|every|each|a) (an|annee|year)\b|\b(annuel\w*|yearly|annually)\b/)?'a':is(/\b(par|chaque|per|every|each|a) (semaine|week)\b|\b(hebdo\w*|weekly)\b/)?'s':is(/\b(par|chaque|per|every|each|a) (jour|day)\b|\b(quotidien\w*|daily)\b/)?'j':null;
  const buy=is(/\b(depens\w*|achet\w*|achat|spend\w*|buy\w*|purchase|afford|permettre|assez|enough|retir\w*|withdraw)\b/),can=is(/\b(peux|puis|pourrais|can|could|afford|permettre|si|if|assez|enough)\b/);
  const left=is(/\b(rest\w*|solde|balance|left|remain\w*|aurai|will i have|do i have|dans mon compte|in my account)\b/)&&!is(/\b(reste\w*( t il| t elle)? (a|encore a) (payer|recevoir)|left to (pay|receive)|(do|will) i have (left )?to|have to pay|(bills?|payments?|income) (do|will) i have)\b/);
  const low=is(/\b(plus bas|lowest|minimum|sous zero|sous 0|below zero|below 0|under zero|negati\w*|decouvert|overdra\w*|manqu\w*|run out|short of)\b/);
  const inc=is(/\b(revenus?|income|recevoir|recois|recevrai|receive|paid to me|rentree?s?|salaire|salary|get paid|deposit\w*|depots?)\b/);
  const pay=is(/\b(pay\w*|paiements?|factures?|bills?|dois|owe|due|sort\w*|depens\w*|expenses?|spend\w*)\b/);
  /* 1. Une dépense possible */
  if(amt!==null&&amt>0&&(buy||can)){
    if(S.bal===null)return noBal();
    if(per)return p(L('Je calcule une dépense faite une seule fois. Pour une dépense qui se répète, ajoutez-la dans la page Paiements : la projection en tiendra compte.','I calculate a one-time purchase. For one that repeats, add it on the Payments page and the projection will include it.'));
    const d=w?Math.max(n,w.span?w.from:w.d):n,end=Math.max(project().end,d),c=path(end),i0=d-n,k=lowOf(c,i0);
    const now=(d===n?S.bal:c[i0])-amt,min=Math.min(now,c[k]-amt),md=now<=c[k]-amt?d:n+k;
    let before=null,after=null;for(let i=0;i<c.length;i++){if(before===null&&c[i]<0)before=n+i;if(after===null&&i>=i0&&c[i]-amt<0)after=n+i;}if(now<0)after=d;
    let r=p(L('Si vous dépensez ','If you spend ')+money(amt)+' '+on(d)+L(', il vous restera ',', you will have ')+val(now)+L(' ce jour-là.',' left that day.'))+p(L('Le plus bas serait ','The lowest would be ')+val(min)+', '+on(md)+'.');
    if(before!==null)r+=p(L('Attention : même sans cette dépense, vous passez sous zéro ','Warning: even without this purchase, you go below zero ')+on(before)+'.');
    else r+=p(after!==null?L('Vous passeriez sous zéro ','You would go below zero ')+on(after)+'.':L('Vous restez à zéro ou plus jusqu’au ','You stay at zero or above until ')+ld(end)+'.');
    return r;
  }
  /* 2. Combien je peux dépenser */
  if(buy&&is(/\b(peux|puis|pourrais|can|could)\b/)&&!it.length){
    if(S.bal===null)return noBal();
    const end=w?w.d:project().end,c=path(end),k=lowOf(c,0),v=Math.min(S.bal,c[k]);
    return p(v>0?L('Vous pouvez dépenser jusqu’à ','You can spend up to ')+'<b>'+money(v)+'</b>'+L(' aujourd’hui sans passer sous zéro d’ici le ',' today without going below zero by ')+ld(end)+'.':L('Rien de plus sans passer sous zéro d’ici le ','Nothing more without going below zero by ')+ld(end)+'.')+p(L('Votre plus bas prévu est ','Your expected lowest is ')+val(v)+', '+on(S.bal<c[k]?n:n+k)+'.');
  }
  if(amt!==null&&/\$|dollar|piastre|bucks/.test(q))return lost();
  /* 3. Le plus bas */
  if(low){
    if(S.bal===null)return noBal();
    const end=w?w.d:project().end,c=path(end),i0=w&&!/\b(d ici|avant|jusqu|by|until|before)\b/.test(q0)&&w.span?Math.max(0,w.from-n):0,k=lowOf(c,i0);let neg=-1;for(let i=i0;i<c.length&&neg<0;i++)if(c[i]<0)neg=i;
    return p(L('Votre solde sera au plus bas ','Your balance will be lowest ')+on(n+k)+L(', à ',', at ')+val(c[k])+'.')+p((neg<0?L('Vous ne passez pas sous zéro','You do not go below zero'):L('Vous passez sous zéro ','You go below zero ')+on(n+neg))+L(' (calculé jusqu’au ',' (calculated until ')+ld(end)+').');
  }
  /* 4. Un paiement ou revenu nommé */
  if(it.length&&left&&!w&&!per){
    if(S.bal===null)return noBal();
    const ids=it.map(t=>t.id);let b=S.bal;
    for(const e of events(n+400)){b+=e.t.s*e.a;if(ids.includes(e.t.id))return p(L('Après ','After ')+nm(e.t)+L(' de ',' of ')+money(e.a)+', '+on(e.due)+L(', il vous restera ',', you will have ')+val(b)+L('.',' left.'));}
  }
  if(it.length&&!(left&&w)){
    if(w){const ev=events(w.d).filter(e=>it.includes(e.t)&&(e.due>=w.from||w.from<=n));return ev.length?p(it.map(nm).join(', ')+', '+range(w)+L(' : ',': ')+val(sum(ev))+'.')+rows(ev):p(L('Rien de prévu pour ','Nothing planned for ')+it.map(nm).join(', ')+', '+range(w)+'.');}
    return it.slice(0,4).map(t=>{
      const e=next(t);if(!e)return p(nm(t)+L(' est terminé : aucune date à venir.',' has ended: no upcoming date.'));
      const g=e.g,y=g.a*YEAR[g.f],once=g.f==='u',one=k=>'<b>'+money(Math.round(y/k/100)*100)+'</b>';
      return p(nm(t)+L(' : ',': ')+'<b>'+money(e.a)+'</b>, '+(once?L('une seule fois','one time only'):X.fq(g.f).toLowerCase())+L('. Prochaine date : ','. Next date: ')+ld(e.due)+'.')+(once?'':p(L('En moyenne, environ ','On average, about ')+one(12)+L(' par mois et ',' per month and ')+one(1)+L(' par année',' per year')+(per==='s'?L(', soit ',', or ')+one(52)+L(' par semaine',' per week'):per==='j'?L(', soit ',', or ')+one(365)+L(' par jour',' per day'):'')+'.'));
    }).join('');
  }
  /* 5. Moyennes par mois ou par année */
  if(per&&!w){
    const k={m:12,a:1,s:52,j:365}[per],on1=S.items.map(t=>next(t)).filter(Boolean),tot=s=>Math.round(on1.filter(e=>e.t.s===s).reduce((v,e)=>v+e.g.a*YEAR[e.g.f],0)/k/100)*100,a=tot(1),b=tot(-1),u={m:L('par mois','per month'),a:L('par année','per year'),s:L('par semaine','per week'),j:L('par jour','per day')}[per];
    if(!(inc||pay||left||buy||is(/\b(combien|how much|total|coute\w*|cost\w*)\b/)))return lost();
    return p(L('En moyenne, ','On average, ')+u+L(' :',':'))+'<ul><li><span>'+L('Revenus','Income')+'</span>'+val(a)+'</li><li><span>'+L('Paiements','Payments')+'</span>'+val(-b)+'</li><li><span>'+L('Différence','Difference')+'</span>'+val(a-b)+'</li></ul>'+p(L('Sans les montants « une seule fois ».','Without one-time amounts.'));
  }
  /* 6. Solde à une date */
  if(left||(w&&!pay&&!inc&&is(/\b(combien|how much)\b/))){
    if(S.bal===null)return noBal();
    if(w&&w.d>n){const c=path(w.d);return p(L('Il vous restera ','You will have ')+val(c[c.length-1])+L(' ',' left ')+on(w.d)+'.')+p(tally(w.d));}
    const t=D(n),e=eom(t.y,t.m),c=path(e);
    return p(L('Votre solde est de ','Your balance is ')+val(S.bal)+L(' aujourd’hui.',' today.'))+p((c[0]!==S.bal?L('Après ce qui est prévu aujourd’hui ou à confirmer : ','After what is planned today or to confirm: ')+val(c[0])+'. ':'')+(e>n?L('À la fin du mois : ','At the end of the month: ')+val(c[c.length-1])+'.':''));
  }
  /* 7. Ce qui s'en vient */
  const both=is(/\b(a venir|s en vient|s en viennent|coming up|upcoming)\b/)&&!pay&&!inc;
  if(pay||inc||both){
    const s=both?0:inc&&!is(/\b(dois|factures?|bills?|owe)\b/)?1:-1,ok=e=>!s||e.t.s===s;
    if(!w&&is(/\b(prochaine?|next|quand|when)\b/)){const e=events(n+400).find(x=>x.due>=n&&ok(x));return e?p((s>0?L('Prochain revenu : ','Next income: '):L('Prochain paiement : ','Next payment: '))+esc(e.t.n)+', '+val(e.t.s*e.a)+', '+on(e.due)+'.'):p(L('Rien de prévu.','Nothing planned.'));}
    const r=w||{d:n+30,from:n,span:true},ev=events(r.d).filter(e=>ok(e)&&(e.due>=r.from||r.from<=n));
    if(!ev.length)return p((s>0?L('Aucun revenu prévu ','No income planned '):s<0?L('Aucun paiement prévu ','No payment planned '):L('Rien de prévu ','Nothing planned '))+range(r)+'.');
    const k=ev.length,x=k>1?'s':'';return p(k+' '+(s>0?L('revenu'+x,k>1?'income items':'income item'):s<0?L('paiement'+x,'payment'+x):L('ligne'+x,'item'+x))+' '+range(r)+L(', en tout ',', total ')+val(sum(ev))+'.')+rows(ev);
  }
  return lost();
}
const range=w=>w.from<=today()&&w.d>today()?by(w.d):w.from===w.d?on(w.d):L('du ','from ')+ld(w.from)+L(' au ',' to ')+ld(w.d);
function tally(d){
  const ev=events(d),a=ev.filter(e=>e.t.s>0),b=ev.filter(e=>e.t.s<0);
  return ev.length?L('Compté d’ici là : ','Counted until then: ')+val(sum(a))+L(' de revenus et ',' of income and ')+val(sum(b))+L(' de paiements.',' of payments.'):L('Rien n’est prévu d’ici là.','Nothing is planned until then.');
}
function ideas(){
  const d=ld(today()+14),t=state().items.find(x=>{const e=x.s<0&&next(x);return e&&e.g.f!=='u'&&toks(x.n).length;});
  return[L('Combien va-t-il me rester le '+d+' ?','How much will I have left on '+d+'?'),L('Qu’est-ce que je dois payer d’ici le '+d+' ?','What do I have to pay by '+d+'?'),L('Quand mon solde sera-t-il au plus bas ?','When will my balance be lowest?'),L('Si je dépense 500 $ aujourd’hui ?','What if I spend $500 today?')].concat(t?[L('Combien coûte '+t.n+' par mois ?','How much is '+t.n+' per month?')]:[]);
}
return{answer,ideas};
};
