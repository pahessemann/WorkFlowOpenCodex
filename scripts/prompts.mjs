import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {exiger,texte,profilPrompt,registre} from './prompts-stockage.mjs';
import {modifier,question,choisir,verifier,specialiste,orienter} from './prompts-composition.mjs';
import {bibliotheque,ressources} from './prompts-bibliotheque.mjs';
import {proposition,transmission,seuil,reprise} from './prompts-codex.mjs';

export const nomPrompt='🪄 PROMPTEUR · workflow';
const ressourcesOps='bibliotheque recherche sauver utiliser memoire observer oublier reactiver reinitialiser promotion fusion restaurer-modele archiver-modele comparer epingler retour'.split(' ');
const actions='nouveau idee express optimiser lire point modifier question choisir arreter continuer pause reprendre historique dupliquer restaurer archiver desarchiver favori verifier corriger specialiste resultat transmettre annuler valider reserver identifier recu clarifier contexte synthese'.split(' ').concat(ressourcesOps);
export function principal(cfg){
  const f=path.join(cfg.etat,'usages.json');
  const canal=fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')).fils.find(x=>x.canal==='prompt'):null;
  return {role:'PROMPT',titre:nomPrompt,id:canal?.id||null,action:canal?.reservation?'attendre_renouvellement':canal?.id?'retrouver':'attendre_installation'};
}
export function servicePrompts(cfg,perso=false,archives=new Set()){
  const ctx=profilPrompt(cfg,perso),r=registre(ctx);
  const m=perso?{}:cfg?.modeles||{};
  const catalogue=m.prompts||{opus:m.cerveau||'claude-opus-5-6',sonnet:m.controle?.[0]||'claude-sonnet-5-6',haiku:m.ouvrier?.[0]||'claude-haiku-5-5'};
  const autorise=(modele,agent=false)=>{
    exiger(modele&&!m.reserve_paul?.includes(modele)&&(!agent||!m.sous_agents?.length||m.sous_agents.includes(modele)),'Modèle non disponible');
    return m.catalogue?.[modele]||modele;
  };
  function modele(x){
    if(x.role==='EXTERNE')return 'manuel';
    if(!perso&&cfg.routerPrompt)return cfg.routerPrompt(x.role);
    return autorise(orienter(['PROTO','DEV','TEST'].includes(x.role)?'developpement':'analyse',catalogue));
  }
  function creer(e){
    const prefs=ressources(r).prefs.filter(p=>p.active).map(({cle,valeur})=>({cle,valeur}));
    const x=modifier({id:randomUUID(),profil:ctx.profil,decisions:[],questions:0,corrections:0,specialistes:[],auteur:process.env.CODEX_THREAD_ID||'PROMPT',prefs},e);
    if(e.idee)x.etat='idee';
    return r.sauver(x,0);
  }
  return function traiter(op,e={}){
    if(op==='principal')return perso?{role:'PROMPT',profil:'perso',action:'espace_isole'}:principal(cfg);
    if(op==='point'){
      const sujets=r.tous().filter(x=>!archives.has(x.auteur)&&!archives.has(x.envoi?.fil)&&(!x.archive||e.archives)&&(!e.favoris||x.favori));
      return sujets.sort((a,b)=>b.date.localeCompare(a.date)).map(x=>({id:x.id,titre:x.titre,v:x.v,rev:x.rev,etat:x.etat,role:x.role,hote:x.hote,pause:x.pause,archive:x.archive,favori:x.favori,attente:!x.archive&&!x.pause&&['a_preciser','pret','divergence'].includes(x.etat)}));
    }
    if(ressourcesOps.includes(op)){
      const y=bibliotheque(ctx,r,op,e);
      return op==='utiliser'?creer(y):y;
    }
    if(['nouveau','express','idee','optimiser'].includes(op))return creer({...e,mode:op==='express'?'express':e.mode,idee:op==='idee'});
    const x=r.lire(e.id);exiger(x,'Sujet inconnu');
    if(op==='lire'||(op==='reprendre'&&!x.pause))return x;
    if(op==='historique')return Array.from({length:x.rev},(_,i)=>r.lire(x.id,x.rev-i));
    if(op==='synthese')return reprise(x);
    if(op==='contexte')return {action:seuil(e),reprise:reprise(x)};
    if(op==='transmettre')return proposition(x,modele(x));
    if(op==='annuler'){exiger(e.rev===x.rev&&!x.envoi&&x.go);annuler(x);return r.sauver(x,x.rev)}
    if(op==='dupliquer')return creer(x);
    exiger(e.rev===x.rev,'Révision périmée');
    if(op==='favori')x.favori=!x.favori;
    else if(op==='archiver'){exiger(!x.envoi||x.etat==='confirme');x.archive=true;annuler(x)}
    else if(op==='desarchiver'){exiger(x.archive);x.archive=false}
    else if(op==='pause'){exiger(!x.archive);x.pause=true;annuler(x)}
    else if(op==='reprendre'){exiger(x.pause&&!x.archive);x.pause=false}
    else{
      exiger(!x.pause&&!x.archive);
      if(['valider','reserver','identifier','recu','clarifier'].includes(op))transmission(x,op,e,x.envoi?.modele||modele(x));
      else{
        exiger(!x.envoi);
        switch(op){
          case 'modifier':modifier(x,e);break;
          case 'restaurer':{
            const old=r.lire(e.id,e.avant);exiger(old);
            x.blocs={};x.question=old.question;x.decisions=old.decisions;x.questions=old.questions;x.arret=old.arret;
            modifier(x,old);break;
          }
          case 'question':question(x,e);break;
          case 'choisir':case 'arreter':choisir(x,e,op==='arreter');break;
          case 'continuer':x.arret=false;x.synthese=false;x.questions=0;break;
          case 'verifier':verifier(x,e);break;
          case 'corriger':exiger(x.etat==='bloque'&&x.corrections<2);x.corrections++;modifier(x,e);break;
          case 'specialiste':specialiste(x,e,catalogue,k=>autorise(k,true));break;
          case 'resultat':{
            const s=x.specialistes.find(y=>y.id===e.mission);
            exiger(s&&!s.resultat&&e.verifie===true);
            s.resultat=texte(e.resultat);s.archive=true;break;
          }
          default:throw Error('Commande de prompt inconnue');
        }
      }
    }
    return r.sauver(x,e.rev);
  }
}
function annuler(x){
  if(!x.envoi&&x.go){delete x.go;x.etat='pret'}
}
export function lignePrompt(args,e={}){
  const [a,...reste]=args;
  if(!a)return ['principal',{}];
  if(a==='perso')return lignePrompt(reste,e);
  if(a==='favoris')return ['point',{favoris:true}];
  const op=actions.includes(a)?a:'nouveau';
  const sujet=(actions.includes(a)?reste:args).join(' ').trim();
  if(!sujet)return [op,e];
  if(['nouveau','idee','express','optimiser'].includes(op))return [op,{...e,titre:sujet.slice(0,140),but:sujet}];
  if(op==='recherche')return [op,{...e,q:sujet}];
  return [op,{...e,id:sujet}];
}
