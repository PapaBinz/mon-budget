// Questions à PapaBinZ : réponses comparées à un calcul séparé, fait à la main pour l'exemple du 29 déc. 2026.
const {chromium,devices}=require('playwright'),{spawn}=require('child_process'),A=require('assert');
const U=process.argv[2]||'http://localhost:8125/',sv=process.argv[2]?null:spawn('python3',['-m','http.server','8125','-d',__dirname+'/../docs'],{stdio:'ignore'});
(async()=>{if(sv)await new Promise(r=>setTimeout(r,800));
const br=await chromium.launch(),{defaultBrowserType,...ip}=devices['iPhone 13'],cx=await br.newContext({...ip,locale:'fr-CA',timezoneId:'America/Toronto'}),p=await cx.newPage(),errs=[],out=[];p.setDefaultTimeout(4000);
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));p.on('request',r=>{if(!r.url().startsWith(U)||r.method()!=='GET')out.push(r.url());});
await p.clock.setFixedTime(new Date('2026-12-29T11:00:00-05:00'));await p.goto(U);
const b=n=>p.getByRole('button',{name:n,exact:true}),show=process.env.SHOW;
await b('Commencer').click();await b('Essayer avec un exemple').click();const before=await p.evaluate(()=>localStorage['mon-budget-v1']);
A.equal((await p.locator('.face').innerText()).trim(),'');A(!await p.locator('#dlg').isVisible()); // le logo seul, boîte fermée
await b('Poser une question à PapaBinZ').click();
const ask=async(q,...w)=>{await p.locator('#aq').fill(q);await p.locator('.askf button').click();const t=(await p.locator('#ar').innerText()).replace(/[\u00a0\u202f]/g,' ').replace(/\n+/g,' | ');if(show)console.log('> '+q+'\n  '+t);for(const x of w)A(x instanceof RegExp?x.test(t):t.includes(x),q+'\n attendu '+x+'\n recu '+t);return t;};
// solde 2480 ; 31 déc épicerie 160 ; 1er janv +1650 -780 ; 5 janv -145 ; 7 -160 ; 8 -118 (+auto -170) ; 14 -160 ; 15 -132 ; 20 -180 ; 21 -160 ; 22 auto -170 ; 27 +1050 ; 28 -160
await ask('Combien va-t-il me rester le 5 janvier ?','+3 045 $','5 janvier 2027');
await ask('combien il me reste le 5 janv 2027','+3 045 $');
await ask('solde à la fin du mois','+2 320 $','31 décembre');
await ask('Combien il va me rester dans 10 jours','+2 597 $','8 janvier');
await ask('Il va me rester combien le 1er ?','+3 190 $','1er janvier');
await ask('Combien me restera-t-il fin janvier?','+2 685 $'.replace('2 685','2 685'));
await ask('quel est mon solde','+2 480 $','+2 320 $');
await ask("Qu'est-ce que je dois payer d'ici le 5 janvier ?",'3 paiements','−1 085 $','Logement');
await ask('Qu’est-ce que je paye le 5 janvier','1 paiement','−145 $');
await ask('mes factures en janvier','−2 335 $','du 1er janvier 2027 au 31 janvier 2027');
await ask('prochain paiement','Épicerie','−160 $','31 décembre');
await ask('Quand est mon prochain revenu ?','Pension','+1 650 $');
await ask('Quand mon solde sera-t-il au plus bas ?',/plus bas (le|aujourd)/,'pas sous zéro');
await ask('Le plus bas d’ici le 5 janvier','31 décembre','+2 320 $');
await ask('Si je dépense 500 $ aujourd’hui ?','+1 980 $',/restez à zéro ou plus/);
await ask('Si je dépense 2 400 $ aujourd’hui ?','+80 $','−1 885 $','passeriez sous zéro le 31 décembre');
await ask('Est-ce que je peux acheter une télé de 1500$ le 5 janvier','+1 545 $');
await ask('si je depense 2000 $ en 2027 ?','Si vous dépensez 2 000 $');
await ask('Combien je peux dépenser ?','sans passer sous zéro');
await ask('si je dépense 50 $ par mois','une seule fois');
await ask('Combien coûte l’épicerie par mois ?','160 $','693 $','8 320 $');
await ask('épicerie par année','8 320 $');
await ask('Combien d’épicerie d’ici le 14 janvier','−480 $');
await ask('Quand est l’électricité','5 janvier','145 $');
await ask('Combien va-t-il me rester après le logement ?','+3 190 $');
await ask('Combien je dépense par mois ?','Revenus','+2 700 $');
await ask('Qu’est-ce qu’il me reste à payer d’ici vendredi ?','2 paiements','1er janvier');
await ask('Combien je dois payer cette semaine','2 paiements','−940 $');
await ask('J’ai-tu assez pour un voyage de 300 $ en mars ?','300 $','1er mars 2027');
await ask('Mon solde le 15','15 janvier','+2 305 $');
await ask('Combien je vais avoir dans mon compte dans deux semaines','12 janvier','+2 597 $');
await ask('Combien d’argent j’aurai à la fin de l’année prochaine','+3 870 $');
await ask('Est-ce que je vais tomber sous zéro ?','ne passez pas sous zéro');
await ask('Paiements entre le 5 janvier et le 8 janvier','−593 $');
await ask('Qu’est-ce qui s’en vient','ligne');
await ask('Combien ai-je payé en épicerie ?','Historique');
await ask('le 31 février','n’existe pas');await ask('solde 5/1','mois en lettres');await ask('solde le 5 janvier 2020','passée');
await ask('solde en 2035','31 décembre 2035');await ask('solde en 2099','50 ans');
await ask('Quel temps fait-il demain ?','pas compris');await ask('Quand vais-je avoir 10 000 $','pas compris');await ask('<img src=x onerror=alert(1)>','pas compris');await ask('  ','Écrivez');
// même chiffre que la page d'accueil
const h=(await p.locator('.line').innerText()).replace(/[\u00a0\u202f]/g,' '),d=/Solde prévu, (.*)/.exec(h)[1];const v=/\n([\d ,]+ \$)/.exec(h)[1];await ask('solde '+d,v);
await b('Fermer').click();await p.locator('.mini').click();const gl=(await p.locator('.gl').innerText()).replace(/[\u00a0\u202f]/g,' ');await b('Fermer').click();await p.locator('.face').click();await ask('le plus bas',/Le plus bas : ([\d ,]+ \$)/.exec(gl)[1]);
// les exemples donnent tous une réponse
for(let i=0;i<await p.locator('.idea').count();i++){await p.locator('.idea').nth(i).click();const t=await p.locator('#ar').innerText();A(!/pas compris/.test(t));}
await p.locator('.idea').nth(1).click();A(await p.evaluate(()=>{const d=document.querySelector('#dlg');return d.scrollWidth<=d.clientWidth;}));await p.screenshot({path:'/tmp/a2.png'});
await b('Fermer').click();await p.waitForTimeout(100);await p.screenshot({path:'/tmp/a1.png'});await p.evaluate(()=>{document.querySelector('#scroll').scrollTop=1e5;});
{const g=()=>p.evaluate(()=>{const n=document.querySelector('nav').getBoundingClientRect(),c=(document.querySelector('.chart')||document.querySelector('h1')).getBoundingClientRect(),s=document.querySelector('#scroll');return{gap:Math.round(innerHeight-n.bottom),over:c.bottom>n.top,top:s.scrollTop,win:scrollY};});
let a=await g();A(a.gap===0&&!a.over&&a.top>20&&a.win===0,JSON.stringify(a));await p.locator('.mini').click();await b('Semaine').click();await b('Fermer').click();const c=await g();A(c.gap===0&&Math.abs(c.top-a.top)<60,JSON.stringify([a,c]));await p.locator('.mini').click();await b('Mois').click();await b('Fermer').click();
const v=p.viewportSize();await p.locator('.face').click();await p.locator('#aq').focus();await p.setViewportSize({width:v.width,height:380});await p.setViewportSize(v);await b('Fermer').click();a=await g();A(a.gap===0&&a.win===0,JSON.stringify(a));
await p.locator('nav [data-p=pay]').click();A.equal((await g()).top,0);A.equal((await g()).gap,0);await p.locator('nav [data-p=home]').click();await p.evaluate(()=>{document.querySelector('#scroll').scrollTop=1e5;});}await p.waitForTimeout(100);await p.screenshot({path:'/tmp/a4.png'});
await p.locator('nav [data-p=set]').click();await b('English').click();await p.locator('nav [data-p=home]').click();await b('Ask PapaBinZ a question').click();
await ask('How much will I have left on January 5?','+$3,045','January 5, 2027');await ask('What do I have to pay by January 5th?','3 payments','−$1,085');await ask('What bills do I have in January?','−$2,335');await ask('What if I spend $2,400 today?','below zero on December 31');await ask('How much can I spend?','spend up to');await ask('Groceries per year','$8,320');await ask('when will my balance be lowest','lowest');await ask('next income','Pension');await ask('income per month','+$2,700');await ask('balance in 2 weeks','January 12');await ask('What is the weather?','did not understand');
A(!/[éèàç]/.test((await p.locator('#dlg').innerText()).replace(/Épicerie|Électricité/g,'')));await p.locator('.idea').nth(3).click();await p.screenshot({path:'/tmp/a3.png'});
// rien n'est changé dans les données, rien n'est envoyé
await b('Fermer').or(b('Close')).click();await p.locator('#exbar [data-do=lang]').click();A.deepEqual(JSON.parse(await p.evaluate(()=>localStorage['mon-budget-v1'])),JSON.parse(before));A.deepEqual(out,[]);
// sans solde
await p.evaluate(()=>{const s=JSON.parse(localStorage['mon-budget-v1']);s.bal=null;s.lang='fr';localStorage['mon-budget-v1']=JSON.stringify(s);});await p.reload();await b('Poser une question à PapaBinZ').click();await ask('solde demain','Entrez d’abord');
console.log('aide ok',errs);await br.close();sv&&sv.kill();process.exit(errs.length?1:0);})().catch(e=>{console.error(e.message);sv&&sv.kill();process.exit(1);});
