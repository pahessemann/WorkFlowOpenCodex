import {recevoirSecours,envoyerSecours} from './secours460.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {commandeAteliers,listeAteliers,reserverAtelier,libererAtelier} from './ateliers.mjs';
import {recevoirAtelier} from './transport-ateliers.mjs';
import {spawnSync} from 'node:child_process';
import {liaison} from './transport-ateliers.mjs';
import {commandeContinuite,recevoirContinuite} from './continuite.mjs';
import {commandeSauvegardes,capturerEvenement,horlogeSauvegardes} from './sauvegardes.mjs';
import {actionAccueil,vueAccueil} from './accueil460.mjs';

const exiger=x=>{if(!x)throw Error('Environnement ou mandat à vérifier.')};
const require=createRequire(import.meta.url);
// Module d'hôte privé, épinglé par l'administrateur du profil. Aucune option CLI ne choisit ce fichier.
export function brancher(cfg){
 if(cfg.profils_actifs&&cfg.profil_type==='personnel'){
  // Seul le stockage du profil est utilisable ici. Aucune destination ni source héritée.
  cfg.sauvegardes={actives:true};
  cfg.accueil460={visibilite:cfg.visibilite,droits:['apercu']};
 }
 const a=cfg.adaptateur460;
 if(!a)return cfg;
 exiger(cfg.profil_id&&a.profil_id===cfg.profil_id&&path.isAbsolute(a.fichier)&&a.fichier.endsWith('.cjs'));
 const f=fs.realpathSync(a.fichier);
 exiger(f===a.fichier&&createHash('sha256').update(fs.readFileSync(f)).digest('hex')===a.sha256);
 const hooks=require(f).ouvrir({profil_id:cfg.profil_id,hote:cfg.hote,etat:cfg.etat});
 if(cfg.ateliers_config)Object.assign(cfg.ateliers_config,hooks.ateliers||{});
 if(cfg.continuite)Object.assign(cfg.continuite,hooks.continuite||{});
 if(cfg.continuite?.transport==='rpc'&&hooks.continuite?.rpc==='ssh-pilote'){
  exiger(cfg.hote==='atelier'&&cfg.ateliers_config?.id===cfg.continuite.id);
  cfg.continuite.rpc=(vers,paquet)=>{
   const {args,pilote}=liaison(cfg,vers);
   const r=spawnSync('ssh',[...args,'node '+pilote+' reception-continuite --json-stdin'],{
    input:JSON.stringify(paquet),encoding:'utf8',timeout:20000,maxBuffer:8*1024*1024,windowsHide:true,shell:false
   });
   exiger(!r.error&&!r.signal&&r.status===0);
   return JSON.parse(r.stdout);
  };
 }
 Object.defineProperty(cfg,'services460',{value:hooks});
 return cfg;
}
export function evenement(cfg,projet,e){
 if(!cfg.sauvegardes?.actives)return;
 exiger(cfg.profil_id&&projet&&Object.hasOwn(cfg.projets,projet));
 return capturerEvenement(cfg,projet,e);
}
export function tick(cfg,prochains=new Map()){
 exiger(cfg.sauvegardes?.actives&&cfg.profil_id);
 const resultats=[];
 for(const [projet,x] of Object.entries(cfg.projets||{})){
  if(x.sauvegarder===false)continue;
  if((prochains.get(projet)||0)>performance.now())continue;
  try{
   const point=horlogeSauvegardes(cfg,projet,{sensible:x.sensible===true});
   if(point.ignore&&point.distante)prochains.set(projet,performance.now()+point.periode_ms);
   resultats.push({projet,...point});
  }
  catch{resultats.push({projet,ok:false,alerte:'Point non vérifié'})}
 }
 return resultats
}
export function activerHorloge(cfg){
 const prochains=new Map();
 const publier=()=>{const r=tick(cfg,prochains);if(r.some(x=>x.ok===false))process.stderr.write('Sauvegarde non vérifiée. Contrôler le stockage.\n')};
 publier();return setInterval(publier,5000);
}
export function creerAPI(cfg,api){
 return {...api,ateliers:c=>c.ateliers_config?listeAteliers(c):[],
  points:c=>c.sauvegardes?.actives?commandeSauvegardes(c,['sauvegardes']).points:[],
  apercu:(c,p)=>{const a=commandeSauvegardes(c,['restaurer',p.projet,p.id]);return 'Point '+p.id+' · '+(a.fichiers?.length??0)+' fichiers. Comparaison isolée disponible.'},
  source:source=>{exiger(cfg.services460?.vueDistante);return cfg.services460.vueDistante(source)},
  sauver:evenement,
  effectuer:async(c,p)=>{
   if(p.action==='cadreur'){
    exiger(c.profil_type!=='personnel');
    const r=await api.lancer(c,{commande:'cadrage',args:[p.sujet.trim()],depuisRole:'AIDE',nouveau:true});
    exiger(r.action==='cree'&&r.chat);return {ok:true,chat_id:r.chat}
   }
   if(['libre','personnel','chat'].includes(p.action)){
    const r=await c.services460.ouvrir(p.action,p.id||p.sujet,p.requete);
    exiger(r?.ok&&r.chat_id&&(p.action!=='chat'||r.chat_id===p.id));return {ok:true,chat_id:r.chat_id};
   }
   const r=commandeAteliers(c,['atelier',p.action,p.id]);
   exiger(!r.differee);return {ok:true}
  }
 }
}
export function attribuer(cfg,entree){
 const etat=commandeContinuite(cfg,['etat']);
 exiger(etat.actif&&etat.coordinateur===cfg.ateliers_config.id&&etat.mandat===entree.mandat);
 const r=reserverAtelier(cfg,entree);
 if(!r.nouvelle||r.etat!=='reservee')return r;
 // Après réservation, aucune remise directe. Un échec conserve la réservation pour examen.
 const agent=cfg.ateliers_config.inventaire[r.atelier]?.agent;
 exiger(agent);
 evenement(cfg,entree.projet,{type:'attribution',mission:entree.mission});
 const t=commandeContinuite(cfg,['attribuer'],{mandat:etat.mandat,projet:entree.projet,mission:entree.mission,action:entree.action,cible:entree.cible,portee:entree.portee,proprietaire:r.atelier,agent,type:'atelier'});
 return {...t,reservation:r}
}
export const commandes460=new Set(['global','decisions','accueil-action','ateliers','atelier','init-atelier','ajout-atelier','reception-atelier','reception-continuite','secours-recevoir','secours-verifier','secours-repliquer','sauvegardes','sauvegarder','restaurer','continuite','affecter','liberer-place','horloge-sauvegardes']);
export function commande460(cfg,argv,entree,base){
 const [cmd]=argv;
 if(cmd==='secours-recevoir')return recevoirSecours(cfg,entree);
 if(['secours-verifier','secours-repliquer'].includes(cmd))return envoyerSecours(cfg,argv[1],argv[2],cmd==='secours-verifier');
 if(cmd==='reception-continuite')return recevoirContinuite(cfg,entree);
 if(cmd==='reception-atelier')return recevoirAtelier(cfg,entree);
 if(cmd==='affecter')return attribuer(cfg,entree);
 if(cmd==='liberer-place'){
  const e=commandeContinuite(cfg,['etat']);
  exiger(e.missions.some(f=>f.mission===entree.mission&&f.accuse&&f.etat==='confirmee'));
  return libererAtelier(cfg,entree.mission,entree.jeton)
 }
 if(cmd==='continuite')return commandeContinuite(cfg,argv,entree);
 if(['ateliers','atelier','init-atelier','ajout-atelier'].includes(cmd)){
  if(!cfg.profil_id&&cmd==='init-atelier')return {action:'assistant',question:'Quel profil autorisé accueillera cet atelier ?'};
  return commandeAteliers(cfg,argv,entree)
 }
 if(cmd==='horloge-sauvegardes'){
  if(argv.includes('--service')){activerHorloge(cfg);return {service:true}}
  return tick(cfg)
 }
 if(['sauvegardes','sauvegarder','restaurer'].includes(cmd)){
  exiger(cfg.profil_id);
  return commandeSauvegardes(cfg,argv,{verifierMandat:plan=>cfg.services460?.restauration?.(plan)===true})
 }
 const api=creerAPI(cfg,base);
 if(cmd==='accueil-action')return actionAccueil(cfg,api,entree);
 const vue=vueAccueil(cfg,api,{local:argv.includes('--source')});
 if(cmd==='decisions')return {profil_id:vue.profil_id,revision:vue.revision,decisions:vue.decisions,profils:vue.profils};
 return vue;
}
