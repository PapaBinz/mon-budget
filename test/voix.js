// La voix, avec un faux micro : vraie phrase, silence, refus, téléphone muet, passage à l'écriture.
const {chromium,devices}=require('playwright'),{spawn}=require('child_process'),A=require('assert');
const U=process.argv[2]||'http://localhost:8126/',sv=process.argv[2]?null:spawn('python3',['-m','http.server','8126','-d',__dirname+'/../docs'],{stdio:'ignore'});
(async()=>{if(sv)await new Promise(r=>setTimeout(r,800));
const br=await chromium.launch(),{defaultBrowserType,...ip}=devices['iPhone 13'],errs=[];
const start=async(none)=>{const cx=await br.newContext({...ip,locale:'fr-CA',timezoneId:'America/Toronto'}),p=await cx.newPage();p.setDefaultTimeout(4000);p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(none=>{if(none){Object.defineProperty(window,'SpeechRecognition',{value:undefined});Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined});return;}
window.R=[];const F=class{start(){R.push(this);this.st=1;}stop(){this.st=0;}abort(){this.st=0;this.ab=1;setTimeout(()=>{this.onerror&&this.onerror({error:'aborted'});this.onend&&this.onend();},5);}};
window.say=(t,f)=>{const r=R[R.length-1],x=[{transcript:t}];x.isFinal=f;r.onresult({results:[x]});};window.last=()=>R[R.length-1];
Object.defineProperty(window,'SpeechRecognition',{value:F});Object.defineProperty(window,'webkitSpeechRecognition',{value:F});},none);
await p.clock.install({time:new Date('2026-12-29T11:00:00-05:00')});await p.goto(U);await p.getByRole('button',{name:'Commencer'}).click();await p.getByRole('button',{name:'Essayer avec un exemple'}).click();return p;};
const txt=async(p,s)=>(await p.locator(s).innerText()).replace(/[\u00a0\u202f]/g,' '),focus=p=>p.evaluate(()=>document.activeElement.id);
let p=await start();await p.locator('.face').click();A.equal(await p.evaluate(()=>R.length+last().lang),'1fr-CA');A(/écoute/.test(await txt(p,'#mic')));A(await p.locator('#aq').isVisible());A.notEqual(await focus(p),'aq');
await p.evaluate(()=>last().onstart());await p.screenshot({path:'/tmp/v1.png'});
await p.evaluate(()=>{say('combien va-t-il me rester',false);say('Combien va-t-il me rester le premier janvier',true);last().onend();});A(/\+3 190 \$ le 1er janvier/.test(await txt(p,'#ar')));A(/Parler/.test(await txt(p,'#mic')));await p.screenshot({path:'/tmp/v2.png'});
// iPhone qui n'annonce pas la fin
await p.locator('#mic').click();A(!await p.locator('#ar').isVisible());await p.evaluate(()=>{last().onstart();say('Si je dépense 500 dollars aujourd’hui',false);});await p.clock.runFor(1900);A(/1 980 \$/.test(await txt(p,'#ar')));
// silence
await p.locator('#mic').click();await p.evaluate(()=>last().onstart());await p.clock.runFor(9100);A(/rien entendu/.test(await txt(p,'#ms')));
// écrire arrête le micro ; un résultat tardif est ignoré
await p.locator('#mic').click();await p.evaluate(()=>last().onstart());await p.locator('#aq').click();A(await p.evaluate(()=>last().ab===1));await p.locator('#aq').fill('quel est mon solde');await p.evaluate(()=>say('autre chose',true));A.equal(await p.locator('#aq').inputValue(),'quel est mon solde');await p.keyboard.press('Enter');A(/2 480/.test(await txt(p,'#ar')));
// fermer arrête le micro
await p.locator('#mic').click();await p.getByRole('button',{name:'Fermer'}).click();await p.waitForTimeout(30);A(await p.evaluate(()=>last().ab===1));
// refus : message, puis le clavier s'ouvre directement la fois suivante, et Parler reste possible
await p.locator('.face').click();await p.evaluate(()=>last().onerror({error:'not-allowed'}));A(/pas disponible/.test(await txt(p,'#ms')));await p.getByRole('button',{name:'Fermer'}).click();
let k=await p.evaluate(()=>R.length);await p.locator('.face').click();A.equal(await focus(p),'aq');A.equal(await p.evaluate(()=>R.length),k);await p.locator('#mic').click();await p.evaluate(()=>{last().onstart();say('prochain revenu',true);});A(/Pension/.test(await txt(p,'#ar')));await p.getByRole('button',{name:'Fermer'}).click();
await p.locator('.face').click();A.equal(await p.evaluate(()=>R.length),k+2);
// téléphone muet
await p.clock.runFor(20100);A(/pas disponible/.test(await txt(p,'#ms')));await p.getByRole('button',{name:'Fermer'}).click();
// anglais
await p.locator('nav [data-p=set]').click();await p.getByRole('button',{name:'English'}).click();await p.locator('nav [data-p=home]').click();await p.locator('.face').click();A.equal(await p.evaluate(()=>last().lang),'en-CA');await p.evaluate(()=>{last().onstart();say('How much will I have left on January first',true);});A(/3,190/.test(await txt(p,'#ar')));A(!/[éèàç]/.test((await txt(p,'#dlg')).replace(/Épicerie/g,'')));
// aucun micro dans le navigateur
p=await start(true);await p.locator('.face').click();A.equal(await focus(p),'aq');A(/pas disponible/.test(await txt(p,'#ms')));
console.log('voix ok',errs);await br.close();sv&&sv.kill();process.exit(errs.length?1:0);})().catch(e=>{console.error(e);sv&&sv.kill();process.exit(1);});
