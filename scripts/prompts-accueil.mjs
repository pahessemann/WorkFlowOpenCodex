// Passerelle de lecture pour les outils Codex de l'application, injectés par ACCUEIL.
// La cible est résolue dans le profil avant la création et à chaque reprise.
import {liaisonAccueil,marqueur,consigneRecu} from './prompts-codex.mjs';
import {exiger} from './prompts-stockage.mjs';

export function analyserReponse(message){
  if(typeof message!=='string')return {};
  const debut=message.indexOf('{'),fin=message.lastIndexOf('}');
  if(debut<1||fin<=debut||message.slice(fin+1).replace(/[\x60\s]/g,''))return {};
  const reformulation=message.slice(0,debut).replace(/\x60{3}(?:json)?\s*$/i,'').trim();
  try{
    const lecture=JSON.parse(message.slice(debut,fin+1));
    if(reformulation&&lecture&&!Array.isArray(lecture)&&typeof lecture==='object')return {lecture,reformulation};
  }catch{}
  return {};
}

export function accueilCodex(app,route,verifierSens){
  const cible=async a=>{
    const hote=a.hote;
    const c=await route(a);
    exiger(c?.autorise===true&&c.profil===a.profil&&a.profil!=='perso'&&
      c.hote===hote&&c.role===a.role&&c.modele===a.modele&&c.hostId&&
      (hote==='local'?c.hostId==='local':c.hostId!=='local'&&c.target?.projectId));
    exiger(typeof c.verifierFil==='function'&&typeof c.inscrire==='function'&&c.titre);
    return c;
  };
  const observer=async(tag,hote,fil,a)=>{
    const c=await cible(a);
    // Après une réponse réseau perdue, rechercher par marqueur dans les seuls fils de la cible.
    const ids=fil?[fil]:await c.retrouver?.(tag)??[];
    if(ids.length!==1)return [];
    const id=ids[0];
    const r=await app('read_thread',{hostId:c.hostId,threadId:id,turnLimit:2,itemLimit:75,includeOutputs:false,maxOutputCharsPerItem:20000});
    const t=r.thread;
    exiger(t?.id===id&&t.hostId===c.hostId&&t.model===a.modele&&t.title===c.titre);
    exiger(await c.verifierFil(id,c));
    if(t.archived||t.status?.type!=='idle'||!r.turns?.length)return [];
    // Codex renvoie les tours les plus récents en premier. Aucun tri sur les horloges.
    const tours=r.turns,dernier=tours[0];
    if(!dernier.id||dernier.status!=='completed'||dernier.error)return [];
    const entree=a.texte+'\n'+marqueur(a)+'\n'+consigneRecu(a);
    const messages=tours.flatMap(tour=>tour.items.filter(i=>i.type==='userMessage')
      .map(i=>i.content.map(p=>p.text||'').join('')));
    if(t.preview!==entree&&!messages.includes(entree))return [];
    const reponse=dernier.items.filter(i=>i.type==='agentMessage').at(-1)?.text;
    const lu=analyserReponse(reponse);
    return [{fil:id,tour:dernier.id,entree,termine:true,modele:t.model,role:c.role,hote:c.hote,profil:c.profil,
      requete:a.requete,validation:a.validation,v:a.v,...lu}];
  };
  return liaisonAccueil(app,cible,observer,verifierSens);
}
