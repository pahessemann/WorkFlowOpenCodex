import {etats412,visible412} from './fronts412.mjs'
import {archivesCodex} from './point-codex.mjs'
import {stats as statistiques411} from './conduite411.mjs'
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {dossiers,transaction,verifierActeur,actuel} from './coordination.mjs';
import {appliquerMemoire} from './memoire.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const key=x=>hash(x).slice(0,32);
const ok=b=>{if(!b)throw Error('Réponse refusée. Relire le relevé et le mandat.')};
const text=x=>typeof x==='string'?x.slice(0,6000):'';
const niveaux=['confidentielle','synthetique','detaillee'];
const profil=cfg=>cfg.profil_id||'historique';
const collections=['decisions','campagnes','agents','ateliers','projets','sauvegardes','historique'];
const droit=(cfg,id)=>cfg.accueil460?.droits?.includes(id)===true;
function niveau(cfg){
 const plafond=cfg.visibilite??(cfg.profils_actifs?'confidentielle':'detaillee');
 const n=cfg.accueil460?.visibilite??plafond;
 return niveaux[Math.min(niveaux.indexOf(n),niveaux.indexOf(plafond))]||'confidentielle';
}
function cible(cfg,r,a){ return key([profil(cfg),r.id,a.id]) }
function droitsDecision(cfg,r,a){
 const mandat=cfg.accueil460?.mandats?.[r.id]?.[a.id];
 // Le GO de travail ne se substitue jamais à une autorisation de livraison.
 const go=mandat?.type==='travail'&&mandat.portee===a.go&&mandat.revision===r.m.revision&&mandat.cible===r.m.projet.id&&droit(cfg,'go');
 return [...(droit(cfg,'choix')?['choix']:[]),...(go?['go']:[])];
}
function revision(r,a,chat){
 return hash([r.id,r.m.revision,a,chat,r.validations?.[a.id]?.requete]);
}
function signales(cfg,api){
 const liste=dossiers(cfg).filter(r=>r.m?.projet&&!r.clos),reg=api.registre(cfg),items=[];
 for(const r of liste){
  const m=r.m,a=m.arbitrages[m.arbitrage];
  if(!a)continue;
  const chat=actuel({...reg,...r.poste},r.roles.cadre),v=r.validations?.[a.id];
  if(cfg.projets?.[m.projet.id]?.prive||m.projet.prive||a.prive||m.sujets[a.sujet]?.prive||reg[chat]?.prive){items.push(null);continue}
  const choix=v?.revision===m.revision&&v.versionArbitrage===a.revision?v.choix:undefined;
  const acquis=Object.values(m.decisions).filter(d=>!d.prive&&d.sujet===a.sujet).map(d=>d.libelle||d.choix).join(' · ');
  items.push({id:cible(cfg,r,a),titre:a.question,etat:choix?'GO attendu':'À décider',revision:revision(r,a,chat),
   options:a.options.map(o=>({id:o.code,titre:o.libelle,effet:o.consequences})),conseil:a.conseil,pourquoi:a.motif,
   acquis,portee:a.go,choix,go:false,chat_id:chat,campagne_id:m.projet.campagne,droits:droitsDecision(cfg,r,a)});
 }
 return {liste,items,reg}
}
function vueLocale(cfg,api){
 const {liste,items,reg}=signales(cfg,api),p=profil(cfg),vis=niveau(cfg);
 const v={profil_id:p,...Object.fromEntries(collections.map(k=>[k,[]])),droits:[],profils:[{id:p,titre:text(cfg.accueil460?.libelle)||'Profil courant',visibilite:vis,intervention:items.length>0}]};
 if(vis==='confidentielle')return v;
 const camps=api.campagnes(cfg).filter(c=>!c.prive&&!cfg.projets?.[c.projet]?.prive&&c.statut!=='close');
 const archives=archivesCodex(reg,cfg.codexHome);
 const agents=Object.entries(reg).filter(([id,a])=>!archives.has(id)&&!a.prive&&!cfg.projets?.[a.projet]?.prive&&a.role!=='LIBRE'&&(!a.workflow||a.workflow==='$dev')&&!a.clos&&!['archive','clos','a_creer'].includes(a.statut)&&(!a.profil_id||a.profil_id===p));
 if(vis==='synthetique'){
  v.compteurs={agents:agents.length,campagnes:camps.length,decisions:items.length};
  v.profils[0].compteurs=v.compteurs;return v;
 }
 v.droits=['choix','go','apercu','pause','reprendre','cadreur'].filter(x=>droit(cfg,x));
 if(typeof cfg.services460?.ouvrir==='function')v.droits.push(...['libre','personnel','chat'].filter(x=>droit(cfg,x)));
 v.decisions=items.filter(Boolean);
 if(items.includes(null))v.decisions.push({id:'reserve',titre:'Intervention privée',etat:'À consulter dans le profil',options:[],droits:[]});
 v.campagnes=camps.map(c=>({id:c.id,titre:text(c.titre)||c.id,etat:c.statut,projet_id:c.projet,objectif:text(c.objectif),
  etapes:api.issues(c).filter(x=>!x.prive).map((x,i)=>({id:String(x.linear_id||x.id||i),titre:text(x.titre)||'Étape',etat:x.statut,terminee:x.statut==='close',dependances:Array.isArray(x.bloque_par)?x.bloque_par.filter(y=>typeof y==='string'):[]}))}));
 const affectations=new Map(liste.filter(d=>!d.clos&&!d.m.projet.prive&&!cfg.projets?.[d.m.projet.id]?.prive&&cfg.profil_type!=='personnel')
  .flatMap(etats412).filter(x=>visible412(cfg,reg[x.chat],archives)).map(x=>[x.chat,x]))
 v.agents=agents.map(([id,a])=>({id,chat_id:id,titre:text(a.titre)||a.role,role:a.role,etat:a.statut||'actif',
  mission:text(a.objet),...(affectations.has(id)?{coordination412:[affectations.get(id).alias,affectations.get(id).sujet,affectations.get(id).etat].filter(Boolean).join(' · ')}:{}),atelier_id:a.atelier_id||a.hote,projet_id:a.projet,campagne_id:a.campagne,decision_id:v.decisions.find(x=>x.chat_id===id)?.id}));
 v.projets=Object.entries(cfg.projets||{}).filter(([,x])=>!x.prive).map(([id,x])=>({id,titre:text(x.titre)||id,objectif:text(x.objectif)}));
 v.ateliers=(api.ateliers?.(cfg)||[]).map(x=>({id:x.id,titre:x.id,etat:x.etat,capacite:x.capacite,pause:x.etat==='pause',
  disponibles:x.disponibles,alerte:text(x.alerte),
  droits:(x.etat==='pause'?['reprendre']:x.etat==='actif'?['pause']:[]).filter(y=>v.droits.includes(y)),places:Array.from({length:Math.min(4096,Math.max(0,x.capacite||0))},(_,j)=>({id:String(j+1),etat:j<x.charge?'Occupée':'Libre'}))}));
 v.sauvegardes=(api.points?.(cfg)||[]).filter(x=>!cfg.projets?.[x.projet]?.prive).map(x=>({id:key([x.projet,x.id]),titre:x.projet,date:x.date,etat:'Point enregistré',detail:text(x.type)}));
 for(const r of liste.filter(d=>!d.m.projet.prive&&!cfg.projets?.[d.m.projet.id]?.prive&&!reg[actuel({...reg,...d.poste},d.roles.cadre)]?.prive)){
  for(const x of r.journalAccueil||[]){
   const ar=r.m.arbitrages?.[x.arbitrage];
   if(!ar||ar.prive||r.m.sujets[ar.sujet]?.prive)continue;
   const state=r.messages[x.message]?.etat;
   v.historique.push({id:x.requete,titre:x.arbitrage+' · '+x.choix,date:x.date,etat:state==='cloturee'?(r.messages[x.message].remplace?'Remplacé':'Accusé reçu'):'En attente de réception',detail:x.go?'GO de travail enregistré':'Choix seul'});
  }
 }
 if(cfg.conduite411?.mesures&&vis==='detaillee'){
  try{
   const m=statistiques411(cfg)
   if(m.groupes.length){
    const t={actif:0,technique:0,humain:0,dependance:0,reprise:0}
    for(const g of m.groupes){
     t.actif+=g.actif;t.reprise+=g.reprises
     for(const [k,n] of g.attentes)t[k]+=n
    }
    v.mesures411={silencieux:m.silencieux,durees:t}
   }
  }catch{v.mesures411={indisponible:true}}
 }
 v.historique.sort((a,b)=>b.date.localeCompare(a.date));
 return v;
}
// Les autres profils ne publient que leur propre projection.
export function vueAccueil(cfg,api,{local=false}={}){
 const v=vueLocale(cfg,api),p=profil(cfg);
 if(!local)for(const source of cfg.accueil460?.sources||[]){
  ok(source.id!==p&&!v.profils.some(x=>x.id===source.id)&&niveaux.includes(source.maximum));
  const other=api.source(source);
  ok(other?.profil_id===source.id&&!other.stale&&other.profils?.length===1);
  const pr=other.profils[0];ok(pr.id===source.id&&niveaux.includes(pr.visibilite));
  const vis=niveaux[Math.min(niveaux.indexOf(source.maximum),niveaux.indexOf(pr.visibilite))];
  v.profils.push({id:pr.id,titre:source.libelle||'Profil associé',visibilite:vis,intervention:!!pr.intervention});
  if(vis==='synthetique'&&other.compteurs)v.profils.at(-1).compteurs=Object.fromEntries(['agents','campagnes','decisions'].map(k=>[k,Number(other.compteurs[k])||0]));
  if(vis==='detaillee')for(const k of collections)for(const x of other[k]){
   const prefix=o=>o?source.id+'/'+o:undefined;
   v[k].push({...x,id:prefix(x.id),profil_id:source.id,droits:[],chat_id:undefined,decision_id:prefix(x.decision_id),projet_id:prefix(x.projet_id),atelier_id:prefix(x.atelier_id),campagne_id:prefix(x.campagne_id)});
  }
 }
 v.revision=hash(v);
 return {...v,stale:false,date:new Date().toISOString()};
}
// Le contrôleur seul peut écrire dans l'état et ses parents. Deux fichiers
// immuables permettent de réserver puis de confirmer sans écraser un concurrent.
function dossierActions(etat,creer){
 const base=path.resolve(etat),dir=path.join(base,'actions-accueil');
 ok(fs.realpathSync.native(base)===base);
 if(creer)fs.mkdirSync(dir,{recursive:true,mode:0o700});
 ok(fs.lstatSync(dir).isDirectory()&&fs.realpathSync.native(dir)===dir);
 return dir;
}
function publier(f,valeur){
 const tmp=f+'.'+randomUUID()+'.tmp';
 const fd=fs.openSync(tmp,'wx',0o600);
 try{
  try{fs.writeFileSync(fd,JSON.stringify(valeur));fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
  try{fs.linkSync(tmp,f)}catch(e){if(e.code==='EEXIST')return false;throw e}
 }finally{fs.unlinkSync(tmp)}
 if(process.platform!=='win32'){
  const d=fs.openSync(path.dirname(f),'r');
  try{fs.fsyncSync(d)}finally{fs.closeSync(d)}
 }
 return true;
}
function lireTemoin(f){
 const a=fs.lstatSync(f,{bigint:true,throwIfNoEntry:false});
 if(!a)return;
 ok(a.isFile()&&a.nlink===1n&&a.size<=4096n);
 const fd=fs.openSync(f,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW??0));
 try{
  const b=fs.fstatSync(fd,{bigint:true});
  ok(b.dev===a.dev&&b.ino===a.ino&&b.nlink===1n&&b.size===a.size);
  const x=JSON.parse(fs.readFileSync(fd,'utf8'));
  ok(x&&typeof x==='object'&&!Array.isArray(x));
  return x;
 }finally{fs.closeSync(fd)}
}
function autoriserOuverture(cfg,v,p){
 ok(p.profil_id===profil(cfg)&&v.droits.includes(p.action));
 if(p.action==='chat')ok(p.sujet===undefined&&typeof p.id==='string'&&v.agents.some(x=>!x.profil_id&&x.chat_id===p.id));
 else ok(p.id===undefined&&typeof p.sujet==='string'&&p.sujet.trim()&&p.sujet.length<=160);
 if(p.action==='cadreur')ok(cfg.profil_type!=='personnel');
}
async function ouverture(cfg,api,p,accord){
 const {hote}=cfg,{profil_id,action,requete,revision}=p,rejeu=p.relecture===true;
 ok(typeof hote==='string'&&hote&&typeof revision==='string'&&/^[a-f0-9]{64}$/.test(revision));
 const cible={hote,profil_id,action,requete};
 const empreinte=hash([hote,profil_id,action,requete,revision,p.sujet,p.id]);
 const dir=dossierActions(cfg.etat,!rejeu),base=path.join(dir,hash(requete));
 const f=base+'.json',recu=base+'.recu.json';
 const verifier=()=>{
  const t=lireTemoin(f);
  ok(t?.etat==='à vérifier'&&t.empreinte===empreinte);
 };
 const confirmer=chat_id=>{
  ok(typeof chat_id==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(chat_id)&&(action!=='chat'||chat_id===p.id));
  return {...accord,chat_id,...(rejeu?{rejeu:true}:{})};
 };
 let r;
 if(rejeu){
  verifier();
  const t=lireTemoin(recu);
  if(t){
   ok(t.etat==='confirmé'&&t.empreinte===hash([empreinte,t.chat_id]));
   return confirmer(t.chat_id);
  }
  r=await cfg.services460?.retrouverOuverture?.({...cible});
  ok(r?.ok===true&&r.verifie===true&&Object.entries(cible).every(([k,v])=>r[k]===v));
  ok(Object.keys(r).length===7&&['ok','verifie','chat_id',...Object.keys(cible)].every(k=>Object.hasOwn(r,k)));
 }else{
  ok(!fs.lstatSync(recu,{throwIfNoEntry:false})&&publier(f,{etat:'à vérifier',empreinte}));
  r=await api.effectuer(cfg,p);
  ok(r?.ok===true);
 }
 const resultat=confirmer(r.chat_id);
 ok(cfg.hote===hote&&dossierActions(cfg.etat,false)===dir);
 autoriserOuverture(cfg,vueAccueil(cfg,api),p);
 verifier();
 const preuve={etat:'confirmé',chat_id:resultat.chat_id,empreinte:hash([empreinte,resultat.chat_id])};
 if(!publier(recu,preuve)){
  const autre=lireTemoin(recu);
  ok(autre?.etat===preuve.etat&&autre.chat_id===preuve.chat_id&&autre.empreinte===preuve.empreinte);
 }
 return resultat;
}

export async function actionAccueil(cfg,api,p){
 p=Object.freeze({...p});
 ok(typeof p.requete==='string'&&/^[a-zA-Z0-9_-]{12,80}$/.test(p.requete));
 ok(p.profil_id===profil(cfg)&&niveau(cfg)==='detaillee');
 const v=vueAccueil(cfg,api);
 const accord={ok:true,accuse:true,requete:p.requete};
 ok(p.relecture===undefined||typeof p.relecture==='boolean');
 if(['cadreur','libre','personnel','chat'].includes(p.action)){
  ok(p.relecture===true||p.revision===v.revision);
  autoriserOuverture(cfg,v,p);
  return ouverture(cfg,api,p,accord);
 }
 ok(!p.relecture&&p.revision===v.revision&&v.droits.includes(p.action));
 if(['choix','go'].includes(p.action)){
  const d=v.decisions.find(x=>x.id===p.id&&!x.profil_id);
  ok(d&&d.droits.includes(p.action)&&d.revision===p.decision_revision&&d.options.some(o=>o.id===p.choix));
  const r=dossiers(cfg).find(x=>x.m?.arbitrage&&cible(cfg,x,{id:x.m.arbitrage})===p.id);
  ok(r);
  const result=transaction(cfg,r.id,api,b=>{
   const m=b.m,a=m.arbitrages[m.arbitrage],reg={...api.registre(cfg),...b.poste};
   const chat=actuel(reg,b.roles.cadre);
   ok(!b.clos&&a&&!a.prive&&!m.projet.prive&&a.etat==='actif'&&revision(b,a,chat)===d.revision);
   verifierActeur(b,reg,'cadre',chat);
   ok(droitsDecision(cfg,b,a).includes(p.action)&&!m.decisions[a.id]);
   const go=p.action==='go',date=new Date().toISOString(),message='avis-'+key([p.requete,a.id]);
   ok(!b.messages[message]&&!b.journalAccueil?.some(x=>x.requete===p.requete));
   const x={arbitrage:a.id,versionArbitrage:a.revision,revision:m.revision,choix:p.choix,go,date,requete:p.requete,message,cible:m.projet.id,portee:go?a.go:null};
   if(m.projet.campagne)ok(api.campagne(cfg,m.projet.campagne).statut==='en_cours');
   if(go)b.m=appliquerMemoire(m,'decision',{id:a.id,sujet:a.sujet,choix:p.choix,arbitrage:a.id,motif:'Validation explicite dans ACCUEIL',revisionAttendue:m.revision});
   api.sauver?.(cfg,m.projet.id,{type:go?'go':'decision',revision:m.revision,decisions:[a.id+' '+p.choix]});
   const precedent=b.validations?.[a.id];
   if(precedent&&b.messages[precedent.message]?.etat==='envoyee')Object.assign(b.messages[precedent.message],{etat:'cloturee',remplace:true});
   (b.validations??={})[a.id]=x;
   (b.journalAccueil??=[]).push(x);
   const detail=a.id+' · '+p.choix+' · '+(go?'GO limité à '+a.go:'Choix seul. Attendre le GO.');
   b.messages[message]={id:message,de:'cadre',vers:'cadre',validation:true,detail,etat:'envoyee',maj:Date.now(),essais:0,historique:[{etat:'envoyee',le:Date.now()}]};
   return {message,revision:b.m.revision}
  });
  return {...accord,...result,agent_confirme:false}
 }
 if(p.action==='apercu'){
  ok(v.sauvegardes.some(x=>!x.profil_id&&x.id===p.id));
  const point=api.points(cfg).find(x=>key([x.projet,x.id])===p.id);ok(point);
  return {...accord,detail:api.apercu(cfg,point)}
 }
 ok(['pause','reprendre'].includes(p.action)&&v.ateliers.some(x=>!x.profil_id&&x.id===p.id&&x.droits.includes(p.action)));
 const folder=path.join(cfg.etat,'actions-accueil');
 fs.mkdirSync(folder,{recursive:true,mode:0o700});
 const f=path.join(folder,hash(p.requete)+'.json');
 fs.writeFileSync(f,JSON.stringify({requete:p.requete,etat:'à vérifier'}),{mode:0o600,flag:'wx',flush:true});
 const res=await api.effectuer(cfg,p);ok(res?.ok===true);
 return {...accord,...res}
}
