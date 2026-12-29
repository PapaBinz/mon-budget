// Mémoire de l'appareil. Rien n'est envoyé sur Internet.
(function(){
  const KEY='mon-budget-v1';
  let ok=true;
  try{localStorage.setItem(KEY+'-t','1');localStorage.removeItem(KEY+'-t');}catch(e){ok=false;}
  window.Store={
    get ok(){return ok;},
    load(){try{return JSON.parse(localStorage.getItem(KEY));}catch(e){return null;}},
    save(s){try{localStorage.setItem(KEY,JSON.stringify(s));ok=true;}catch(e){ok=false;}return ok;}
  };
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
