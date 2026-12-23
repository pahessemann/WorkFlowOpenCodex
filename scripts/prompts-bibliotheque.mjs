import {randomUUID} from 'node:crypto';
import {exiger,texte,empreinte} from './prompts-stockage.mjs';
export const universels=[{id:'diagnostic',titre:'Diagnostic',but:'Comprendre {{symptome}} avant de proposer des options.'},{id:'idee',titre:'Explorer une idée',but:'Étudier {{idee}} avec ses contraintes.'}];
export const ressources=r=>r.lire('ressources')||{rev:0,id:'ressources',modeles:[],prefs:[]};
export function bibliotheque(ctx,r,op,e){
  const b=ressources(r),m=b.modeles.find(y=>y.id===e.id);
  if(op==='memoire')return {rev:b.rev,prefs:b.prefs};
  if(['recherche','bibliotheque'].includes(op))return {rev:b.rev,modeles:[...universels,...b.modeles].filter(y=>(!!e.archives||!y.archive)&&[y.but,y.titre].join(' ').toLowerCase().includes((e.q||'').toLowerCase()))};
  if(op==='utiliser'){
    const y=m||universels.find(y=>y.id===e.id);exiger(y&&!y.archive);
    return {titre:y.titre,but:y.but.replace(/{{([a-z0-9_]+)}}/gi,(_,k)=>texte(e.variables?.[k]))};
  }
  if(op==='comparer'){exiger(m);return [r.lire(b.id,e.avant)?.modeles.find(y=>y.id===e.id),m]}
  if(op==='sauver'){
    const x=e.sujet?r.lire(e.sujet):e;
    const titre=texte(x.titre,140),but=texte(x.but);
    const meme=b.modeles.find(y=>y.but===but&&!y.archive);
    if(meme&&!m)return {doublon:meme.id,rev:b.rev};
    if(m)Object.assign(m,{titre,but});
    else b.modeles.push({id:randomUUID(),titre,but,source:e.sujet});
  }else if(op==='promotion'){
    // Un extrait relu destiné à la revue du socle, jamais une écriture dans un autre profil.
    const extrait=texte(e.extrait);
    exiger(m&&e.anonyme===true&&e.validation===empreinte([m.id,b.rev,extrait]));
    return {revueArchi:true,extrait};
  }else if(op==='fusion'){
    const source=b.modeles.find(y=>y.id===e.source);
    exiger(m&&source&&source!==m&&e.confirmer===true);
    source.archive=true;m.but=texte(e.but);
  }else if(op==='restaurer-modele'){
    const ancien=r.lire(b.id,e.avant)?.modeles.find(y=>y.id===e.id);
    exiger(m&&ancien);b.modeles[b.modeles.indexOf(m)]={...ancien,archive:false};
  }else if(op==='archiver-modele'||op==='epingler'||op==='retour'){
    exiger(m);
    if(op==='epingler')m.favori=!m.favori;
    else if(op==='retour')m.retour=texte(e.avis,500);
    else m.archive=true;
  }else if(op==='observer'){
    if(e.apprendre===false)return {ignore:true};
    exiger(['langue','longueur','presentation','rythme'].includes(e.cle));
    const valeur=texte(e.valeur,180),source=texte(e.source,100);
    let p=b.prefs.find(y=>y.cle===e.cle);
    if(!p){p={cle:e.cle,valeur,sources:[]};b.prefs.push(p)}
    if(p.valeur!==valeur&&e.valider!==true)Object.assign(p,{etat:'a_revoir',proposition:valeur,active:false});
    else{
      if(valeur!==p.valeur)p.sources=[];
      if(!p.sources.includes(source))p.sources.push(source);
      p.valeur=valeur;delete p.proposition;
      if(e.valider===true)p.etat='validee';
      else if(!['validee','inactive','a_revoir'].includes(p.etat))p.etat=p.sources.length>=3?'acquise':p.sources.length===2?'recurrente':'observee';
      p.active=['validee','acquise'].includes(p.etat);
    }
  }else if(op==='oublier'||op==='reactiver'){
    const p=b.prefs.find(y=>y.cle===e.cle);exiger(p);p.active=op==='reactiver';p.etat=p.active?'validee':'inactive';
  }else if(op==='reinitialiser'){
    exiger(e.confirmer===true&&e.sauvegarde===b.rev&&b.rev>0);b.prefs=[];
  }else throw Error('Opération inconnue');
  return r.sauver({...b,profil:ctx.profil},e.rev);
}
