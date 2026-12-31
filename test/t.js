const {chromium,devices}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),A=require('assert');
const root=path.join(__dirname,'../docs'),ty={'.html':'text/html','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{let f=path.join(root,q.url.split('?')[0]);if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':ty[path.extname(f)]||'text/plain'});r.end(b);});}).listen(8123);
(async()=>{
const br=await chromium.launch();
if(!fs.existsSync(root+'/icon-180.png'))for(const z of[180,512]){const p=await br.newPage({viewport:{width:z,height:z}});await p.setContent(`<body style="margin:0"><svg width="${z}" height="${z}" viewBox="0 0 100 100"><rect width="100" height="100" fill="#10281e"/><path d="M20 62L40 44L56 56L80 30" fill="none" stroke="#d9f0dc" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 78H80" stroke="#7fb58d" stroke-width="5" stroke-linecap="round"/></svg>`);await p.screenshot({path:`${root}/icon-${z}.png`});}
const {defaultBrowserType,...ip}=devices['iPhone 13'];const cx=await br.newContext({...ip,locale:'fr-CA',timezoneId:'America/Toronto',acceptDownloads:true});
const p=await cx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
await p.clock.setFixedTime(new Date('2026-12-29T11:00:00-05:00'));p.setDefaultTimeout(4000);
const U='http://localhost:8123/',st=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('mon-budget-v1')));
const T=s=>p.locator(s),btn=n=>p.getByRole('button',{name:n,exact:true}),shot=n=>p.screenshot({path:`/tmp/${n}.png`});
const nav=n=>p.locator(`nav button[data-p=${n}]`).click(),wide=async w=>A(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'debordement '+w);
const add=async(n,a,f,d,o={})=>{await nav('pay');await T('.head [data-do=add]').click();await T('#fn').fill(n);await T('#fa').fill(a);await T('#ff').selectOption(f);await T('#fd').fill(d);if(o.in)await T('#fs').selectOption('1');if(o.end)await T('#fe').fill(o.end);await btn('Enregistrer').click();};
await p.goto(U);await shot('1');
// première visite : exemple en noir, rien en mémoire, langue traduite, puis page vide sans confirmation
A(await T('#exbar').isVisible());A.equal(await p.evaluate(()=>localStorage['mon-budget-v1']),undefined);A.equal(await p.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(0, 0, 0)');A.equal(await T('main .row').count(),6);
await btn('English').click();A(/Groceries/.test(await T('main').innerText()));await btn('Français').click();A(/Épicerie/.test(await T('main').innerText()));
await btn('Commencer').click();await p.locator('#yes').click();A(!await T('#exbar').isVisible());A.equal((await st()).items.length,0);await p.evaluate(()=>localStorage.removeItem('mon-budget-v1'));await p.reload();await btn('Commencer').click();A(await btn('Entrer mon solde').isVisible());await p.reload();A(await btn('Entrer mon solde').isVisible());
await btn('Entrer mon solde').click();await T('#b').fill('1 250,50');await btn('Enregistrer').click();A.equal((await st()).bal,125050);
await add('Pension','2000','m','2027-01-31',{in:1});
await add('Auto <b>','170','q','2027-01-08');await add('Loyer','780','m','2027-01-01');await add('Prêt','100','m','2027-01-10',{end:'2027-03-10'});await add('Réparation','50','u','2026-12-30');await add('Café','2,25','j','2026-12-29');await add('Taxes','1850','a','2027-03-01');await add('Épicerie','160','s','2026-12-31');
await wide('pay');await shot('2');
// projection indépendante au 31 déc. 2027 (mois 12)
await nav('home');await wide('home');
const ds=(a,b)=>Math.round((Date.UTC(...b)-Date.UTC(...a))/864e5);
let exp=125050+12*200000-78000*12-10000*3-5000-185000-225*(ds([2026,11,29],[2027,10,30])+1);
// 12e point = 30 nov. 2027 si le 31 déc. 2026 est le 1er
await T('.mini').click();const lab=(await T('#dlg .gl small').first().innerText())+' : '+(await T('#dlg .gl b').innerText());A(/30 nov\. 2027/.test(lab)||/31 déc\. 2027/.test(lab),lab);
const dec=/déc/.test(lab),E=[2027,dec?11:10,dec?31:30];
exp=125050+(dec?12:11)*200000-(dec?12:11)*78000-30000-5000-185000-225*(ds([2026,11,29],E)+1)-17000*(Math.floor(ds([2027,0,8],E)/14)+1)-16000*(Math.floor(ds([2026,11,31],E)/7)+1);
const num=s=>Math.round(parseFloat(s.replace('−','-').replace(/[^\d,-]/g,'').replace(',','.'))*100);
A.equal(num(lab.split(' : ')[1]),exp);console.log('projection ok',lab,exp/100);
for(const v of['Jour','Semaine','Mois','Année']){await btn(v).click();const o=await T('#span option').evaluateAll(x=>x.map(y=>y.value));for(const k of o){await T('#span').selectOption(k);A(await T('#dlg').isVisible());A(await p.evaluate(()=>{const d=document.querySelector('#dlg');return d.scrollWidth<=d.clientWidth;}));}}
await btn('Fermer').click();
// solde prévu du haut : toujours le même jour le mois prochain, peu importe le graphique
{const want=()=>T('.line').innerText(),h0=await want();A(/29 janv\. 2027/.test(h0),h0);
const m=125050-225*32-78000-17000*2-10000-5000-16000*5;A.equal(num(/\n(.*\$)/.exec(h0)[1]),m);
for(const v of['Jour','Semaine','Mois','Année']){await T('.mini').click();await btn(v).click();await btn('Fermer').click();A.equal((await want()).split('\n').slice(0,3).join(),h0.split('\n').slice(0,3).join());}
for(const [d,x] of[['2027-01-31','28 févr'],['2028-01-30','29 févr'],['2027-12-31','31 janv. 2028'],['2027-04-30','30 mai']]){await p.clock.setFixedTime(new Date(d+'T11:00:00-05:00'));await p.reload();const y=await want();A(y.includes(x),d+' '+y);}
await p.clock.setFixedTime(new Date('2026-12-29T11:00:00-05:00'));await p.reload();}
// payé / annuler
await T('[data-do=pay]').first().click();let s=await st();A.equal(s.hist.length,1);A.equal(s.bal,125050-225);
await nav('hist');await btn('Annuler Café').click();s=await st();A.equal(s.bal,125050);A.equal(s.hist.length,0);
// cette fois / toutes
await nav('home');await p.locator('[data-do=occ]',{hasText:'Épicerie'}).first().click();await shot('3');await T('#oa').fill('200');await T('#od').fill('2027-01-02');await btn('Enregistrer').click();
s=await st();let ep=s.items.find(i=>i.n==='Épicerie');A.equal(Object.values(ep.ex)[0].a,20000);A.equal(ep.seg.length,1);
for(let i=0;i<5;i++)await btn('Voir la suite').click();
await p.locator('[data-do=occ]',{hasText:'Loyer'}).nth(1).click();await T('#oa').fill('800');await p.getByLabel('Cette fois et toutes les suivantes').check();await btn('Enregistrer').click();
s=await st();A.deepEqual(s.items.find(i=>i.n==='Loyer').seg.map(g=>g.a),[78000,80000]);await nav('pay');A(/puis 800/.test(await T('main').innerText()));
// fin de mois : le 31 -> 28 févr.
await nav('home');for(let i=0;i<14;i++)await btn('Voir la suite').click();{const r=(await p.locator('[data-do=occ]',{hasText:'Pension'}).allInnerTexts()).join();A(/31 janv/.test(r)&&/28 févr/.test(r)&&/31 mars/.test(r)&&/30 avr/.test(r),r);}
// sauter
let c0=(await T('main').innerText()).match(/Prêt/g).length;await p.locator('[data-do=occ]',{hasText:'Prêt'}).first().click();await btn('Sauter cette fois').click();await p.waitForTimeout(50);A.equal((await T('main').innerText()).match(/Prêt/g).length,c0-1);
// solde négatif, validation, suppression
await T('.tile[data-do=bal]').click();await T('#b').fill('abc');await btn('Enregistrer').click();A(/Entrez un montant/.test(await T('.err').innerText()));await T('#b').fill('-20');await btn('Enregistrer').click();A.equal((await st()).bal,-2000);
await T('.tile[data-do=bal]').click();await T('#b').fill('3000');await T('#bn').uncheck();await btn('Enregistrer').click();A.equal((await st()).bal,300000);
await nav('pay');await btn('Modifier Réparation').click();await shot('4');await btn('Supprimer').click();await btn('Retour').click();A((await st()).items.some(i=>i.n==='Réparation'));await btn('Modifier Réparation').click();await btn('Supprimer').click();await btn('Supprimer').click();A(!(await st()).items.some(i=>i.n==='Réparation'));
await btn('Modifier Taxes').click();await T('#fa').fill('1900');await T('#fd').fill('2027-03-15');await btn('Enregistrer').click();A(/15 mars/.test(await T('main').innerText()));
// rechargement, thème, plusieurs jours plus tard
await nav('set');await btn('Lilas').click();await shot('5');await wide('set');const before=await st();
await p.reload();A.deepEqual(await st(),before);A.equal(await p.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(232, 222, 245)');
await p.clock.setFixedTime(new Date('2027-01-03T11:00:00-05:00'));await p.reload();A(await T('h2',{hasText:'À confirmer'}).count());await shot('6');
await T('.tile[data-do=bal]').click();const n0=await T('[data-i]').count();for(let i=0;i<n0;i++)await T('[data-i]').nth(i).check();await btn('Enregistrer').click();s=await st();A.equal(s.bal,300000);A.equal(s.hist.length,n0);
// copie : exporter, effacer, reprendre
await nav('set');await p.evaluate(()=>{navigator.canShare=undefined});const [dl]=await Promise.all([p.waitForEvent('download'),btn('Faire une copie').click()]);await dl.saveAs('/tmp/c.json');const full=await st();
await btn('Tout effacer').click();await p.locator('#yes').click();A.equal((await st()).items.length,0);
await nav('set');fs.writeFileSync('/tmp/bad.json','{"x":1}');await T('#file').setInputFiles('/tmp/bad.json');await p.waitForTimeout(100);A.equal((await st()).items.length,0);
await T('#file').setInputFiles('/tmp/c.json');await p.locator('#yes').click();A.deepEqual(await st(),full);
// hors connexion
await p.waitForTimeout(500);await p.reload();await p.waitForTimeout(300);await cx.setOffline(true);srv.closeAllConnections();srv.close();await p.reload();A(await T('h1').innerText()==='Budget\nPapaBinZ');await cx.setOffline(false);
// exemple, tous les thèmes, petit écran
await p.setViewportSize({width:375,height:812});await nav('set');await btn('Tout effacer').click();await p.locator('#yes').click();await btn('Essayer avec un exemple').click();await wide('375');await p.waitForTimeout(100);await p.screenshot({path:'/tmp/7.png',fullPage:true});
await nav('set');await btn('Sombre').click();await nav('home');await p.waitForTimeout(100);await shot('8');
await p.setViewportSize({width:1280,height:900});await p.waitForTimeout(150);await shot('9');
console.log('erreurs',errs);await br.close();process.exit(errs.length?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
