// Une réservation durable par canal avant de demander une création à Codex.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(x).digest('hex').slice(0,20);
const exiger=x=>{if(!x)throw Error('Renouvellement suspendu. Vérifier le registre, le fil et son accusé.');};
export const canaux=['accueil','aide','relais-poste','relais-atelier','prompt'];
const id=x=>typeof x==='string' && /^[a-f0-9-]{36}$/.test(x);
export function renouveler(api,op='plan',e={}) {
  const {version,charger,sauver,consigne,remplacer,actuel}=api;
  let r=charger();
  if(!r){
    exiger(op==='initialiser' && Array.isArray(e) && e.length===canaux.length);
    exiger(new Set(e.map(x=>x.id)).size===e.length);
    for(const [n,x] of e.entries()){
      exiger(x.canal===canaux[n] && id(x.id) && x.sectionId && x.hostId && x.model);
      if(n===4)exiger(x.title.includes('PROMPTEUR')&&x.hostId==='local');
      else if(n<2)exiger(actuel(x.canal)===x.id && x.hostId==='local');
      else exiger(x.title.includes('RELAIS') && (n===2?x.hostId==='local':x.hostId!=='local'&&x.projectId));
    }
    r={fils:e,historique:[]};sauver(r);
  }
  if(r.fils.length===4&&op==='ajouter-prompt'){
    exiger(r.fils.every((x,i)=>x.canal===canaux[i]&&id(x.id)&&!x.reservation&&!x.archiveEnAttente));
    exiger(e.sectionId&&e.model&&new Set(r.fils.map(x=>x.id)).size===4);
    r.fils.push({canal:'prompt',id:null,title:'🪄 PROMPTEUR · workflow',model:e.model,hostId:'local',projectId:null,sectionId:e.sectionId});
    sauver(r);
  }
  const complet=canaux.every((c,i)=>r.fils[i]?.canal===c)&&r.fils.length===canaux.length;
  if(!complet){exiger(op==='plan');return {version,termine:false,migration:true,fils:[]}}
  exiger(new Set(r.fils.map(x=>x.id)).size===5);
  for(const x of r.fils){
    exiger((id(x.id)||(x.canal==='prompt'&&x.id===null))&&x.model&&x.sectionId&&x.hostId);
    exiger(x.canal==='relais-atelier'?x.hostId!=='local':x.hostId==='local');
  }
  const plan=x=>{
    const prefixe=consigne(x);
    const cle=hash(JSON.stringify([version,x.canal,x.id,x.model,prefixe]));
    const marqueur='[USAGE '+version+' '+x.canal+' '+cle+']';
    const prompt=prefixe+'\n'+marqueur+'\nCe premier tour vérifie seulement la prise de rôle. Lis les fichiers installés en lecture seule et contrôle la version avec node scripts/pilote.mjs version depuis le skill. Ne lance aucune tâche, aucun chat, aucune opération de maintenance ni notification. Réponds brièvement en indiquant ta version et ton rôle. '+
      (x.canal==='accueil'?'Pour vérifier le routage, indique le profil et le rôle pour « besoin d’un cadreur pour deux correctifs du portail », puis distingue le cas personnel explicite et le chat libre. Simulation uniquement. Rappelle la commande exacte pour un projet personnel. Aucun projet à lancer.':x.canal.startsWith('relais')?'Attends la demande de la personne responsable.':'Rappelle la commande exacte pour un projet personnel et précise que seul ACCUEIL peut ouvrir ce fil sur demande explicite. Aucun projet à lancer.');
    const action=x.archiveEnAttente?'archiver':x.version===version && x.empreinte===hash(prefixe)?'conforme':x.reservation?'retrouver':'creer';
    if(x.reservation)exiger(x.reservation.cle===cle);
    return {...x,action,cle,marqueur,...(['creer','retrouver'].includes(action)?{prompt}:{})};
  };
  if(!['initialiser','plan','ajouter-prompt'].includes(op)){
    const x=r.fils.find(f=>f.canal===e.canal);
    exiger(x && e.ancien===x.id);
    const p=plan(x);
    if(op==='reserve'){
      exiger(p.action==='creer' && e.cle===p.cle && e.libre===true);
      x.reservation={cle:p.cle,date:new Date().toISOString()};
    }else if(op==='identifier'){
      exiger(p.action==='retrouver' && p.cle===e.cle && id(e.nouveau) && (!x.reservation.id || e.nouveau===x.reservation.id));
      exiger(!r.fils.some(t=>t.id===e.nouveau || t!==x && t.reservation?.id===e.nouveau) && !r.historique.some(h=>h.ancien===e.nouveau));
      x.reservation.id=e.nouveau;
    }else if(op==='confirmer'){
      exiger(p.action==='retrouver' && p.cle===e.cle && id(e.nouveau) && e.nouveau===x.reservation.id);
      exiger(e.libre===true && e.termine===true && e.marqueur===p.marqueur && e.title===x.title && e.model===x.model &&
        e.hostId===x.hostId && e.projectId===x.projectId && e.sectionId===x.sectionId && e.version===version);
      if(x.canal==='prompt'){exiger(e.role==='PROMPT');api.inscrirePrompt?.(x,e.nouveau)}else if(!x.canal.startsWith('relais')){
        const courant=actuel(x.canal);
        exiger(courant===x.id || courant===e.nouveau);
        if(courant!==e.nouveau)remplacer(x,e.nouveau);
        exiger(actuel(x.canal)===e.nouveau);
      }
      r.historique.push({canal:x.canal,ancien:x.id,nouveau:e.nouveau,version,le:new Date().toISOString()});
      if(x.id)x.archiveEnAttente=x.id; x.id=e.nouveau;x.version=version;x.empreinte=hash(consigne(x));
      delete x.reservation;
    }else if(op==='archive'){
      exiger(p.action==='archiver' && x.archiveEnAttente===e.archive && e.verifie===true);
      delete x.archiveEnAttente;
    }else exiger(false);
    sauver(r);
  }
  const fils=r.fils.map(plan);
  return {version,termine:fils.every(x=>id(x.id)&&x.action==='conforme'&&r.historique.some(h=>h.nouveau===x.id&&h.canal===x.canal&&h.version===version)),fils};
}
export function serviceUsage(cfg,api,op,e) {
  const f=path.join(cfg.etat,'usages.json');
  return renouveler({...api,charger:()=>fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):null,
    sauver:r=>api.ecrire(f,r)},op,e);
}
