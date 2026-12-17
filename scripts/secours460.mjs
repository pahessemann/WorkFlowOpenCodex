// Dépôt distant sans commande libre. Les octets restent dans le canal SSH épinglé.
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {liaison} from './transport-ateliers.mjs';
import {contexte,stocker,relire} from './sauvegardes-stockage.mjs';
import {exiger,json,limite,sensible,sha,verifierNoms} from './sauvegardes-git.mjs';

const exact=(x,noms)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).every(k=>noms.includes(k));
const empreinte=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const simple=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9_-]{0,95}$/.test(s);
const texte=s=>typeof s==='string'&&s.length>0&&s.length<=8192&&!sensible(s);
const types=['manuel','periodique','decision','go','attribution','etape','sensible','reduction','fin','contrat','bilan','jalon','avant-restauration'];
function controler(p,ctx,id){
 exiger(exact(p,['profil','projet','version','date','ordre','type','nom','memoire','etat','empreinte']));
 exiger(p.profil===ctx.profil&&p.projet===ctx.projet&&p.version===1&&types.includes(p.type));
 exiger(p.nom===undefined||texte(p.nom));
 exiger(new Date(p.date).toISOString()===p.date&&Number.isSafeInteger(p.ordre)&&p.ordre>0);
 const m=p.memoire;
 exiger(exact(m,['revision','mission','terminee','prochaine_action','fiche','tests','decisions'])&&json(m).length<=65536);
 for(const k of ['mission','prochaine_action','fiche'])exiger(m[k]===undefined||texte(m[k]));
 for(const k of ['tests','decisions'])exiger(m[k]===undefined||Array.isArray(m[k])&&m[k].every(texte));
 exiger((m.terminee===undefined||typeof m.terminee==='boolean')&&(m.revision===undefined||Number.isSafeInteger(m.revision)&&m.revision>=0));
 exiger(exact(p.etat,['base','fichiers'])&&/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(p.etat.base)&&Array.isArray(p.etat.fichiers));
 verifierNoms(p.etat.fichiers);
 const attendus=new Set();
 for(const f of p.etat.fichiers){
  exiger(exact(f,['nom','base','index','travail']));
  for(const k of ['base','index','travail'])if(f[k]!=null){
   exiger(exact(f[k],['hash','mode']));attendus.add(f[k].hash);
  }
 }
 exiger(sha(json(p.etat))===p.empreinte&&sha(json(p))===id);
 return attendus;
}
function connecter(cfg,vers,demande){
 if(typeof cfg.services460?.transporterSecours==='function')return cfg.services460.transporterSecours(vers,demande);
 const {args,pilote}=liaison(cfg,vers);
 const r=spawnSync('ssh',[...args,'node '+pilote+' secours-recevoir --json-stdin'],{
  windowsHide:true,shell:false,input:json(demande),encoding:'utf8',timeout:120000,maxBuffer:65536
 });
 exiger(!r.error&&!r.signal&&r.status===0);
 return JSON.parse(r.stdout);
}
// Une copie distante prouvée ne garantit pas à elle seule une indépendance physique.
export function envoyerSecours(cfg,projet,id,lecture=false){
 try{
  const c=cfg.sauvegardes?.envoi,vers=c?.vers,de=cfg.ateliers_config?.id,profil=cfg.profil_id;
  exiger(simple(vers)&&simple(de)&&de!==vers&&empreinte(id)&&simple(profil)&&simple(projet));
  exiger(Array.isArray(c.projets)&&c.projets.includes(projet)&&cfg.profil_type!=='personnel'&&cfg.ateliers_config.profil_id===profil);
  const x={version:1,de,vers,profil,projet,id,action:lecture?'relire':'deposer',defi:randomUUID()};
  exiger(cfg.services460?.autoriserEnvoi?.({...x})===true);
  if(!lecture){
   const ctx=contexte(cfg,projet,{}),{point,blocs}=relire(ctx,ctx.local,id);
   const {id:ignore,...p}=point;controler(p,ctx,id);
   x.point=p;x.blocs=[...blocs].map(([h,v])=>[h,v.toString('base64')]);
  }
  const attendu={ok:true,profil,projet,id,de:vers,vers:de,defi:x.defi};
  const r=connecter(cfg,vers,x);
  exiger(Object.entries(attendu).every(([k,v])=>r?.[k]===v));
  return {ok:true,id,vers,verifie:true};
 }catch{throw Object.assign(Error('Copie distante non vérifiée'),{code:2,refus:true})}
}

export function recevoirSecours(cfg,x){
 try{
  const a=cfg.sauvegardes?.reception;
  exiger(cfg.profil_type!=='personnel'&&a&&exact(x,['version','de','vers','profil','projet','action','id','defi','point','blocs']));
  const {profil,projet,id,defi,action,de,vers}=x;
  exiger(x.version===1&&[profil,projet,de,vers].every(simple)&&de!==vers&&empreinte(id)&&/^[a-f0-9-]{36}$/.test(defi));
  exiger(cfg.profil_id===profil&&cfg.ateliers_config?.profil_id===profil&&cfg.ateliers_config.id===vers&&a.de===de&&Array.isArray(a.projets)&&a.projets.includes(projet));
  exiger(['deposer','relire'].includes(action)&&cfg.services460?.autoriserDepot?.({profil,projet,de,vers,action})===true);
  const ctx=contexte(cfg,projet,{});
  if(action==='deposer'){
   const attendus=controler(x.point,ctx,id),blocs=new Map();
   exiger(Array.isArray(x.blocs)&&x.blocs.length===attendus.size);
   let taille=0;
   for(const paire of x.blocs){
    exiger(Array.isArray(paire)&&paire.length===2);
    const [h,str]=paire;
    exiger(attendus.delete(h)&&typeof str==='string'&&str.length<=Math.ceil(limite/3)*4);
    const v=Buffer.from(str,'base64');taille+=v.length;
    exiger(taille<=limite&&sha(v)===h&&v.toString('base64')===str&&!sensible(v));
    blocs.set(h,v);
   }
   exiger(!attendus.size);
   let connu=false;
   try{connu=relire(ctx,ctx.local,id).point.id===id}catch{}
   if(!connu)exiger(stocker(ctx,ctx.local,x.point,blocs).id===id);
  }else exiger(!x.point&&!x.blocs);
  exiger(relire(ctx,ctx.local,id).point.id===id);
  return {ok:true,profil,projet,id,de:vers,vers:de,defi};
 }catch{throw Object.assign(Error('Dépôt de secours refusé'),{code:2,refus:true})}
}
