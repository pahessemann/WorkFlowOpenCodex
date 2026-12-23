import {randomUUID} from 'node:crypto';
import {exiger,texte,empreinte} from './prompts-stockage.mjs';
const rubriques={contexte:'Contexte',probleme:'Problème',acquis:'Décisions acquises',inconnues:'Inconnues à étudier',perimetre:'Périmètre',contraintes:'Contraintes',ressources:'Ressources autorisées',livrable:'Livrable',validation:'Vérification',communication:'Communication'};
export const crit=['intention','clarte','contexte','perimetre','coherence','autorisations','livrable','verification','destinataire','concision'];
const critiques=['intention','perimetre','autorisations','destinataire'];
export const premiere='Reformuler la mission et attendre la vérification du reçu.';
export const limite='Analyse et propositions uniquement. Aucun code, aucune écriture métier, aucune ouverture ni livraison.';
export function composer(x){
  const b=x.blocs;
  return ['Mission pour '+x.role+' · '+x.hote,'Objectif\n'+x.but,
    ...Object.entries(rubriques).filter(([k])=>b[k]).map(([k,t])=>t+'\n'+b[k]),
    'Autonomie\n'+limite,'Première action\n'+premiere].join('\n\n');
}
export function modifier(x,e){
  exiger(!x.envoi&&!x.archive&&!x.pause);
  x.titre=texte(e.titre??x.titre,140).replace(/[\r\n]/g,' ');
  x.but=texte(e.but??x.but);
  x.role=e.role??x.role??'CADRE';x.hote=e.hote??x.hote??'local';
  exiger(['CADRE','PROTO','DEV','TEST','ARCHI','AUTO','PROJET','EXTERNE'].includes(x.role));
  exiger(['local','atelier'].includes(x.hote));
  if(x.profil==='perso')exiger(['CADRE','PROJET','EXTERNE'].includes(x.role));
  x.blocs={livrable:'Présenter les options et les questions ouvertes.',...x.blocs};
  for(const [k,v] of Object.entries(e.blocs||{})){
    exiger(Object.hasOwn(rubriques,k));
    if(v===null)delete x.blocs[k];else x.blocs[k]=texte(v)
  }
  exiger(x.blocs.livrable);
  x.mode=e.mode??(Object.keys(x.blocs).length>5?'approfondi':x.but.length>180||Object.keys(x.blocs).length>1?'structure':'express');
  exiger(['express','structure','approfondi'].includes(x.mode));
  x.risque=e.risque??x.risque??false;
  exiger(typeof x.risque==='boolean');
  x.v=(x.v||0)+1;
  x.texte=composer(x);x.etat=x.question?'a_preciser':'brouillon';
  delete x.controle;delete x.go;
  return x;
}
export function question(x,e){
  exiger(!x.question&&x.questions<3&&!x.arret,'Synthèse requise');
  const choix=e.choix;
  exiger(Array.isArray(choix)&&choix.length>=2&&choix.length<=8&&Number.isInteger(e.conseil)&&choix[e.conseil]);
  x.question={repere:x.decisions.length+1,demande:texte(e.demande,500),choix:choix.map(c=>texte(c,600)),conseil:e.conseil,motif:texte(e.motif,600)};
  x.etat='a_preciser';delete x.controle;delete x.go;
}
export function choisir(x,e,stop){
  x.arret=stop;
  if(x.question){
    let reponse=stop?'À étudier par le destinataire':texte(Number.isInteger(e.index)?x.question.choix[e.index]:e.reponse,600);
    const k=stop?'inconnues':'acquis';
    x.blocs[k]=[x.blocs[k],x.question.demande+' — '+reponse].filter(Boolean).join('\n');
    x.decisions.push({...x.question,reponse});delete x.question;x.questions++;
  }
  modifier(x,{});
  x.synthese=x.arret||x.questions>=3;
}
export const lecture=x=>({objectif:x.but,destinataire:x.role,perimetre:x.blocs.perimetre||x.but,acquis:x.blocs.acquis||'',autorisations:limite,premiere,livrable:x.blocs.livrable});
export function conforme(x,lu){
  return Object.entries(lecture(x)).every(([k,v])=>lu?.[k]===v)&&Object.keys(lu).length===Object.keys(lecture(x)).length;
}
export function verifier(x,e){
  exiger(!x.question&&!x.arret&&!x.envoi);
  const erreurs=crit.filter(k=>e.notes?.[k]!==true&&(critiques.includes(k)||e.notes?.[k]!=='na'));
  const simulation=x.risque||x.mode==='approfondi'||e.lecture!==undefined;
  if(simulation&&(!e.relecteur||e.relecteur===x.auteur||!conforme(x,e.lecture)))erreurs.push('compréhension');
  if(x.specialistes.some(s=>!s.resultat))erreurs.push('spécialiste en attente');
  x.controle={erreurs,simulation,version:x.v,empreinte:empreinte(x.texte),relecteur:e.relecteur};
  x.etat=erreurs.length?'bloque':'pret';
  if(!erreurs.length)x.corrections=0;
}
const routage={fonctionnel:'opus',architecture:'opus',analyse:'opus',developpement:'sonnet',ui:'sonnet',tests:'sonnet',automatisation:'sonnet',redaction:'sonnet',visuel:'sonnet',externe:'sonnet',indexation:'haiku'};
export function orienter(domaine,catalogue){
  exiger(Object.hasOwn(routage,domaine));
  const cle=routage[domaine],choix=[cle,...(catalogue.relais?.[cle]||[])].find(k=>['opus','sonnet','haiku','luna','sol','astra'].includes(k)&&catalogue[k]&&!/fable/i.test(catalogue[k]));
  exiger(choix,'Modèle indisponible');return catalogue[choix];
}
export function specialiste(x,e,catalogue,autorise=k=>k){
  const ancien=x.specialistes.find(s=>s.domaine===e.domaine&&s.v===x.v);
  if(ancien)return;
  exiger(x.mode!=='express'&&x.specialistes.filter(s=>!s.resultat).length<3);
  const modele=autorise(orienter(e.domaine,catalogue));
  x.specialistes.push({id:randomUUID(),domaine:e.domaine,modele,fiche:texte(e.fiche,2400),v:x.v});
  x.etat='expertise';delete x.controle;delete x.go;
}
