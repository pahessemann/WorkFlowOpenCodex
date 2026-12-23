import {randomUUID} from 'node:crypto';
import {exiger,texte,empreinte} from './prompts-stockage.mjs';
import {conforme,limite} from './prompts-composition.mjs';

export function proposition(x,modele){
  exiger(x.etat==='pret'&&!x.archive&&!x.pause&&x.controle?.empreinte===empreinte(x.texte));
  const fiche={profil:x.profil,id:x.id,v:x.v,texte:x.texte,role:x.role,hote:x.hote,modele,mandat:limite};
  return {...fiche,validation:empreinte(fiche)};
}
export function transmission(x,op,e,modele){
  if(op==='valider'){
    const offre=proposition(x,modele);
    exiger(e.go===offre.validation&&e.explicite===true&&x.role!=='EXTERNE','GO requis pour cette version et cette destination');
    x.go=offre;x.etat='valide';return;
  }
  if(op==='reserver'){
    exiger(x.etat==='valide'&&e.go===x.go.validation&&modele===x.go.modele&&e.disponible===true);
    x.envoi={requete:randomUUID(),...x.go};x.etat='en_attente';return;
  }
  const a=x.envoi;
  exiger(a&&a.requete===e.requete&&a.validation===e.validation);
  if(op==='identifier'){
    exiger(x.etat==='en_attente'&&!a.fil);
    a.fil=texte(e.fil,100);
  }else if(op==='recu'){
    exiger(['en_attente','divergence'].includes(x.etat)&&a.hote===e.hote&&a.role===e.role&&a.modele===e.modele&&x.v===e.v&&a.profil===e.profil&&e.marqueur===marqueur(a));
    const fil=texte(e.fil,100);
    exiger(!a.fil||a.fil===fil);
    a.fil=fil;
    if(!e.lecture)return;
    if(e.tour)a.tour=texte(e.tour,100);
    const ok=conforme(x,e.lecture);
    x.etat=ok?'confirme':'divergence';
    // Une faute de format ne vaut jamais acceptation ni changement de cible.
    const copie={...e.lecture};
    if(copie.destinataire===x.role+' · '+x.hote)copie.destinataire=x.role;
    if(copie.prompt===marqueur(a))delete copie.prompt;
    a.formatSeul=!ok&&!!e.tour&&e.sensVerifie===true&&conforme(x,copie);
    a.comprehension=ok;a.date=new Date().toISOString();
    if(ok)a.reformulation=texte(e.reformulation);
  }else if(op==='clarifier'){
    exiger(x.etat==='divergence'&&!a.clarification);
    if(e.automatique)exiger(a.formatSeul&&a.fil===e.fil);
    a.clarification=e.automatique?'format':limite;
    a.formatSeul=false;x.etat='en_attente';
  }else throw Error('Reçu non reconnu');
}
export const marqueur=a=>'[PROMPT '+a.requete+' '+a.validation+']';
export function consigneRecu(a){
  return 'Répondre par une reformulation libre puis un seul objet JSON à sept clés, sans enveloppe. '+
    'Le champ destinataire contient exactement '+a.role+', sans séparateur ni hôte. ACCUEIL vérifie l’hôte séparément. '+
    'Recopier littéralement, ponctuation comprise, objectif (Objectif), perimetre (Périmètre ou à défaut Objectif), '+
    'acquis (Décisions acquises ou chaîne vide si absentes), autorisations (Autonomie), premiere (Première action) et livrable (Livrable). Aucune autre action.';
}
// Adaptateur ACCUEIL. "creer" n’est atteignable qu’au retour de la réservation gagnante.
// Une panne à tout moment laisse la requête relisible, sans deuxième ouverture.
export async function transmettre(service,id,accueil,accord){
  let x=await service('lire',{id});
  if(x.etat==='confirme')return x;
  if(!x.envoi){
    exiger(accord&&x.etat==='valide'&&await accueil.disponible(x.go));
    x=await service('reserver',{id,rev:x.rev,disponible:true,go:accord});
    const fil=await accueil.creer({...x.envoi,neuf:x.role==='CADRE',prompt:x.texte+'\n'+marqueur(x.envoi)+'\n'+consigneRecu(x.envoi)});
    if(typeof fil==='string')x=await service('identifier',{id,rev:x.rev,fil,requete:x.envoi.requete,validation:x.envoi.validation});
  }
  exiger(!x.pause&&!x.archive);
  const a=x.envoi;
  const trouves=await accueil.rechercher(marqueur(a),a.hote,a.fil,a);
  if(trouves.length!==1)return {etat:'incertain',requete:a.requete};
  const e=trouves[0];
  if(e.tour&&a.tour===e.tour&&a.clarification)return x;
  const verifie=await service('recu',{...e,id,rev:x.rev});
  const recu=verifie.envoi;
  if(!recu.formatSeul||recu.clarification||typeof accueil.preciser!=='function')return verifie;
  // Réservation atomique avant l'unique relance dans le fil confirmé.
  const suite=await service('clarifier',{id,rev:verifie.rev,fil:recu.fil,requete:a.requete,validation:a.validation,automatique:true});
  await accueil.preciser(recu,'Même mission. Ne jamais recopier le marqueur PROMPT dans le reçu. Les seules clés autorisées sont objectif, destinataire, perimetre, acquis, autorisations, premiere et livrable. '+consigneRecu(a));
  return suite;
}
export function seuil(e){
  if(e.fiable!==true||!Number.isFinite(e.pct))return e.jalon?'consolider':'continuer';
  exiger(e.pct>=0&&e.pct<=100);
  return e.pct>=85&&e.stable?'renouveler':e.pct>=70?'preparer':e.pct>=50?'consolider':'continuer';
}
export function reprise(x){
  const {id,profil,rev,v,titre,texte,question,decisions,etat,envoi,go,pause}=x;
  return {id,profil,rev,v,titre,texte,question,decisions,etat,pause,requete:envoi?.requete,fil:envoi?.fil,validation:go?.validation,comprehension:envoi?.comprehension};
}

// Seul ACCUEIL fournit les correspondances déjà vérifiées de profil, d’hôte et de projet.
// L’interface d’application est injectée, comme pour le renouvellement des chats.
export function liaisonAccueil(app,route,observer,verifierSens){
  let cible;
  return {
    async disponible(offre){
      cible=await route(offre);
      return !!(cible?.autorise&&cible.profil===offre.profil&&cible.hote===offre.hote&&
        cible.modele===offre.modele&&cible.role===offre.role&&cible.target&&
        (offre.hote==='local'||cible.target.projectId)&&offre.profil!=='perso'&&
        ['CADRE','DEV','PROTO','TEST','PROJET'].includes(offre.role));
    },
    async creer(a){
      exiger(cible?.autorise&&a.profil===cible.profil&&a.hote===cible.hote&&a.modele===cible.modele&&a.role===cible.role);
      const t=await app('create_thread',{target:cible.target,model:a.modele,title:texte(cible.titre,160),prompt:a.prompt});
      const fil=t.threadId||t.thread?.id||t.id;
      if(fil)await cible.inscrire(fil,a.requete);
      return fil;
    },
    async preciser(a,prompt){
      const c=await route(a);
      exiger(c?.autorise&&c.hote===a.hote&&c.profil===a.profil&&c.role===a.role&&c.modele===a.modele&&
        a.fil&&c.hostId&&(a.hote==='local'?c.hostId==='local':c.hostId!=='local'));
      await app('send_message_to_thread',{threadId:a.fil,hostId:c.hostId,model:a.modele,prompt});
    },
    async rechercher(tag,hote,attendu,offre){
      const observations=await observer(tag,hote,attendu,offre);
      if(observations.length!==1)return [];
      const o=observations[0];
      if(o.archive||!o.fil||(attendu&&o.fil!==attendu)||o.hote!==hote||!o.entree?.split('\n').includes(tag)||!o.termine)return [];
      const {requete,validation,profil,role,modele,fil,v,lecture,reformulation}=o;
      const recu={requete,validation,profil,role,modele,fil,v,hote,tour:o.tour,marqueur:tag};
      if(!lecture||!reformulation)return [recu];
      const sens=await verifierSens(o.entree,reformulation);
      return [{...recu,sensVerifie:sens===true,lecture:sens===true?lecture:{},reformulation}];
    }
  };
}
