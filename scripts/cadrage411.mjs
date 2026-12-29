// Les observations viennent du cadreur. Le texte dicté ne confère aucun droit.
const unique=l=>[...new Set(l)]
export function cadrer(d,profondeur=0){
  if(profondeur>12)throw Error('Revoir la décomposition')
  const texte=String(d.demande||d.objectif||'').trim()
  const sensible=d.sensible||/\b(production|migration|irréversible|déploiement|publication)\b/i.test(texte)
  const prudence=/(?:\bsans\b|\bne\b|\bn['’]|\bpas\b|\bsauf\b)/i.test(texte)
  const manques=unique([...(d.inconnues||[]).filter(x=>!x.verifie).map(x=>x.id),
    ...(!texte?['objectif']:[]),...(!d.cible&&!d.question?['cible']:[]),
    ...(prudence&&!d.contraintesConfirmees?['contrainte']:[]),
    ...(d.contradiction?['contradiction']:[]),...(d.extension?['portée']:[])])
  const enigme=manques[0]
  const sous=(d.sujets||[]).map(x=>cadrer({...x,profil:d.profil},profondeur+1))
  const n=sous.length?6:d.multidisciplinaire?5:sensible||d.complexe||d.irreversible?4:
    d.dependances?.length||d.durable?3:enigme?2:d.question||d.directAutorise?0:1
  const niveau=Math.max(n,...sous.map(s=>s.profondeur))
  const projet=!!(d.durable||d.complexe||d.multidisciplinaire||sous.length||d.coordination)
  const references=(d.sources||[]).filter(s=>d.profil&&s.profil===d.profil&&s.autorisee===true&&s.origine&&s.revision&&s.revision===s.actuelle&&s.confiance>=0&&s.confiance<=5)
    .map(({id,origine,revision,confiance,usage})=>({id,origine,revision,confiance,usage}))
  const inconnue=d.inconnues?.find(x=>x.id===enigme)
  const question=enigme?{id:'D-'+enigme,action:inconnue?.verifiable?'vérifier':inconnue?.prototypeAutorise?'essai isolé':'arbitrer',
    options:inconnue?.options||[],consequence:inconnue?.consequence,recommandation:inconnue?.recommandation}:sous.find(x=>x.question)?.question
  const manquants=[...(niveau>=3?['objectif','cible','criteres','limites','verification','responsable']:[]),
    ...(niveau>=4?['risques','retour','comprehension']:[])].filter(k=>!d[k]||Array.isArray(d[k])&&!d[k].length)
  const qualifie=!question&&!manquants.length&&sous.every(x=>x.qualifie)
  const modification=!!(d.modificationApplicative||d.ecriture||d.indirects?.length)
  return {role:'CADRE',...(modification?{lectureSeule:true,delegation:'DEV',executant:'sous-agent'}:{}),niveau:'N'+niveau,profondeur:niveau,parcours:projet?'projet':modification?'dev-court':'direct',question,qualifie,manquants,
    transmission:qualifie&&projet?'AUTO après autorisation':null,references,sous,
    taille:['S','S','M','L','XL','XXL','XXL'][niveau]}
}

export function transmettre(fiche,agent,depuis=0){
  if(!fiche.profil||agent.profil!==fiche.profil||!fiche.destinataires.includes(agent.id)||depuis>fiche.revision)throw Error('Transmission refusée')
  const changements=fiche.changements.filter(x=>x.revision>depuis&&x.revision<=fiche.revision&&x.agents.includes(agent.id))
  return {mission:fiche.id,revision:fiche.revision,objectif:fiche.objectif,limites:fiche.limites,
    changements:changements.map(({revision,resume,reference})=>({revision,resume,reference})),
    requalifier:unique(changements.flatMap(x=>x.travaux||[])),releve:agent.occupation>=0.7?'préparer au point stable':null}
}
export const etapes=['émis','reçu','compris','pris en compte','appliqué','vérifié']
export function accuser(envoi,retour){
  const n=etapes.indexOf(envoi.etape)
  if(n<0||envoi.mission!==retour.mission||envoi.revision!==retour.revision||envoi.agent!==retour.agent||
    ![n,n+1].includes(etapes.indexOf(retour.etape)))throw Error('Accusé incompatible')
  return {...envoi,etape:retour.etape}
}

// Seule une source locale de confiance fournit le mandat, jamais le contenu de la requête.
export function autoriser(m,a,maintenant=Date.now()){
  const refus=motif=>({autorise:false,motif})
  if(!m?.id||!m.profil||!m.responsable||!Number.isSafeInteger(m.revision)||!m.cible||!m.source||
     !Number.isFinite(m.expire)||m.expire<=maintenant||m.revoque||m.pause||m.annule)return refus('mandat inactif')
  if(a.profil!==m.profil||a.revision!==m.revision||a.cible!==m.cible||a.agent!==m.responsable||
     a.mandat!==m.id||a.version!==m.version)return refus('portée')
  if(a.incertain||a.proprietaireIncertain||a.effetInconnu)return refus('vérifier avant action')
  if((a.role==='CADRE'||a.role==='DEV')&&[a.action,...(a.indirects||[])].some(x=>!['lire','observer','analyser'].includes(x)))return refus('exécutant dédié requis')
  const effets=unique([a.action,...(a.indirects||[])])
  for(const effet of effets){
    if(!effet||m.exclusions?.includes(effet)||!m.permissions?.includes(effet))return refus('hors mandat')
    if(['publier','installer','restaurer','externe','irréversible',...(m.reserves||[])].includes(effet)
      &&(!m.version||!m.go?.includes(effet)))return refus('accord ciblé requis')
  }
  if(m.conditions?.some(c=>!m.confirmees?.includes(c)))return refus('condition manquante')
  return {autorise:true,effets}
}
export function deleguer(m,agent,permissions,expire){
  if(!m.delegues?.includes(agent)||m.revoque||m.pause||m.annule||m.chaine?.includes(agent)||agent===m.responsable||
     !Number.isFinite(expire)||expire>m.expire||permissions.some(p=>!m.permissions.includes(p)||m.exclusions?.includes(p)))throw Error('Délégation refusée')
  return {...m,chaine:[...(m.chaine||[]),m.responsable],responsable:agent,delegues:[],permissions,expire,go:[]}
}
