// Exécuté par ACCUEIL sur le poste, uniquement après une demande explicite.
export async function ouvrirPersonnel(tools,{sujet,hote,requete,relecture=false}) {
  if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(requete))throw Error('Conserver un UUID par demande.');
  const app=async(op,args)=>{
    const r=await tools['mcp__codex_app__'+op](args);
    if(r.isError)throw Error('Application indisponible. Relire la demande '+requete);
    return JSON.parse(r.content[0].text);
  };
  const demande=async x=>{
    const donnees=encodeURIComponent(JSON.stringify({...x,requete,hote})).replaceAll("'","%27");
    const r=await tools.exec_command({cmd:"[Console]::OutputEncoding=$OutputEncoding=[Text.Encoding]::UTF8;[Uri]::UnescapeDataString('"+donnees+"') | node \"$HOME/.agents/skills/dev/scripts/perso.mjs\"",yield_time_ms:15000});
    let sortie=r.output,statut=r;
    while(statut.session_id){statut=await tools.write_stdin({session_id:statut.session_id,chars:'',yield_time_ms:10000});sortie+=statut.output;}
    if(statut.exit_code!==0)throw Error('Ouverture suspendue. Conserver la demande '+requete);
    return JSON.parse(sortie);
  };
  const vue=async()=>await app('list_threads',{limit:50});
  const lire=async threadId=>await app('read_thread',{hostId:'local',threadId,includeTurns:false});
  await vue();
  if(!relecture && !sujet?.trim())return {action:'preciser',requete};
  const plan=await demande(relecture?{action:'relire'}:{action:'ouvrir',sujet});
  if(!['creer','retrouver','confirme'].includes(plan.action))return {...plan,requete};
  let chat_id=plan.chat_id;
  const marqueur=plan.marqueur;
  const titre='Personnel · '+plan.hote+' · '+requete.slice(0,8);
  if(plan.action==='creer'){
    const prompt=marqueur+'\nTu es le fil personnel de la personne responsable. Ce chat hors projet sert uniquement à dialoguer. Le travail, les fichiers et les commandes du projet restent sur '+plan.hote+' dans le conteneur personnel. Aucun outil, historique, document ou registre de société. Ne charge aucun skill ni politique de société. Respecte les règles générales de la machine. N’utilise jamais le dossier courant pour le projet. Pour chaque commande de travail, envoie sur l’entrée standard de node "$HOME/.agents/skills/dev/scripts/perso.mjs" un JSON UTF-8 '+JSON.stringify({action:'travail',hote:plan.hote,requete,commande:'cat PROJET.md CONSIGNES.md'})+'. Une commande correspond à un script sh dans /projet. Attends la confirmation du rattachement avant de travailler. Si le premier accès est refusé, réessaye après quelques secondes, sans créer de fil. Si le problème persiste, suspends. Adapte le cadrage au besoin. Réponds en français. Demande initiale de la personne responsable ci-dessous.\n'+sujet;
    const c=await app('create_thread',{target:{type:'projectless',directoryName:'perso-'+requete},title:titre,prompt});
    chat_id=c.threadId??c.thread?.id??c.id;
    if(chat_id)await demande({action:'identifier',chat_id});
  }
  const inventaire=await vue();
  const candidats=[...inventaire.threads,...inventaire.pinnedThreads].filter(t=>t.hostId==='local' && t.projectId==null && (chat_id?t.id===chat_id:t.title===titre));
  const ok=new Map();
  for(const t of candidats){
    const {thread}=await lire(t.id);
    if(thread.id===t.id && thread.hostId==='local' && thread.preview?.startsWith(marqueur+'\n'))ok.set(t.id,thread);
  }
  if(ok.size!==1)return {action:'a_verifier',requete,hote:plan.hote};
  const fil=ok.values().next().value;
  if(!chat_id)await demande({action:'identifier',chat_id:fil.id});
  const resultat=await demande({action:'confirmer',chat_id:fil.id,marqueur,visible:true,sans_projet:true,dossier:fil.cwd});
  if(resultat.chat_id!==fil.id || resultat.hote!==plan.hote || resultat.action!=='confirme')throw Error('Accusé non conforme');
  return {...resultat,lien:'codex://threads/'+fil.id};
}
