export async function renouvelerCodex(tools, signaler=()=>{}) {
  const app=async (op,args)=>{
    const r=await tools['mcp__codex_app__'+op](args);
    if(r.isError)throw Error(op+' refusé '+r.content[0].text.slice(0,200));
    try{return JSON.parse(r.content[0].text);}catch{return {};}
  };
  const pilote=async(op='plan',e={})=>{
    const donnees=JSON.stringify(e).replaceAll("'","''");
    let r=await tools.exec_command({cmd:"[Console]::OutputEncoding=$OutputEncoding=[Text.Encoding]::UTF8;Set-Location $HOME/.agents/skills/dev;'"+donnees+"' | node scripts/pilote.mjs usages "+op+" --json-stdin",yield_time_ms:30000,max_output_tokens:24000});
    while(r.session_id) {
      const suite=await tools.write_stdin({session_id:r.session_id,chars:'',yield_time_ms:15000});
      r={...suite,output:r.output+suite.output};
    }
    if(r.exit_code!==0)throw Error(op+' suspendu');
    return JSON.parse(r.output);
  };
  const vue=()=>app('list_threads',{limit:50});
  const lire=(x,threadId)=>app('read_thread',{hostId:x.hostId,threadId,turnLimit:1,itemLimit:75,includeOutputs:false,maxOutputCharsPerItem:12000});
  // Codex peut exposer le premier message dans preview sans userMessage dans le tour.
  const recu=(obs,x)=>obs.thread.preview===x.prompt || obs.turns[0]?.items.some(i=>i.type==='userMessage'&&i.content.some(c=>c.text===x.prompt));
  const libre=t=>t.thread.status.type!=='active' && !t.turns.some(v=>v.status==='inProgress');
  const liste=v=>[...v.threads,...v.pinnedThreads];
  const range=(v,x,id)=>v.sections.find(s=>s.sectionId===x.sectionId)?.itemKeys.some(k=>k.endsWith(':'+id));
  async function archive(x,id){
    let cursor;
    do{
      const page=await app('list_threads',{mode:'history',hostId:x.hostId,archived:true,limit:50,cursor});
      if(page.threads.some(t=>t.id===id))return true;
      cursor=page.nextCursor;
    }while(cursor);
    return false;
  }
  const debut=await pilote();
  if(debut.migration)throw Error('Migrer les sections puis inscrire le canal prompt');
  if (!debut.termine) {
    const etat=await pilote('catalogue');
    if (!['conforme','sans atelier','hors atelier'].includes(etat.etat)) {
      signaler(['catalogue atelier',etat]);
      return {termine:false};
    }
  }
  const adoption=await pilote('actualiser')
  signaler(['actualisation DEV et CADRE',adoption])
  for(const x of debut.fils){
    if(x.action==='conforme'||x.action==='archiver')continue;
    const ancien=x.id?await lire(x,x.id):null;
    if(ancien&&(!libre(ancien)||ancien.thread.title!==x.title))throw Error(x.canal+' ancien fil occupé ou renommé');
    const donnees={canal:x.canal,ancien:x.id,cle:x.cle,libre:true};
    let nouveau=x.reservation?.id;
    if(x.action==='creer'){
      await pilote('reserve',donnees);
      const target=x.projectId?{type:'project',environment:{type:'local'},projectId:x.projectId}:{type:'projectless'};
      const creation=await app('create_thread',{target,title:x.title,model:x.model,prompt:x.prompt,...(x.reasoningEffort?{thinking:x.reasoningEffort}:{})});
      nouveau=creation.threadId??creation.thread?.id??creation.id;
    }
    if(!nouveau){
      const ids=[];
      for(const t of liste(await vue()).filter(t=>t.hostId===x.hostId&&t.title===x.title&&t.id!==x.id)){
        const obs=await lire(x,t.id);
        if(recu(obs,x))ids.push(t.id);
      }
      if(ids.length!==1)throw Error(x.canal+' création incertaine, vérifier le marqueur sans relancer');
      nouveau=ids[0];
    }
    if(!x.reservation?.id)await pilote('identifier',{...donnees,nouveau});
    signaler([x.canal,'créé',nouveau]);
  }
  for(const x of (await pilote()).fils){
    if(x.action!=='retrouver')continue;
    const nouveau=x.reservation.id;
    const v=await vue(), section=v.sections.find(s=>s.sectionId===x.sectionId);
    const avant=section.itemKeys.map(k=>k.split(':').at(-1)).find(id=>id!==nouveau && !(x.canal==='aide'&&id===v.sections.find(s=>s.sectionId===x.sectionId).itemKeys[0].split(':').at(-1)));
    if(!range(v,x,nouveau)||(x.canal==='prompt'&&!section.itemKeys[0]?.endsWith(':'+nouveau)))await app('move_thread_to_sidebar_section',{hostId:x.hostId,threadId:nouveau,sectionId:x.sectionId,...(avant?{beforeThreadId:avant}:{})});
  }
  for(const x of (await pilote()).fils){
    if(x.action!=='retrouver')continue;
    const nouveau=x.reservation.id;
    const obs=await lire(x,nouveau), tour=obs.turns[0];
    if(!libre(obs)){signaler([x.canal,'en cours']);continue;}
    const v=await vue(), t=liste(v).find(t=>t.id===nouveau);
    const reponse=tour?.items.filter(i=>i.type==='agentMessage').at(-1)?.text??'';
    const version=(await pilote()).version;
    if(!t||!range(v,x,nouveau)||(x.canal==='prompt'&&!v.sections.find(s=>s.sectionId===x.sectionId).itemKeys[0]?.endsWith(':'+nouveau))||tour.status!=='completed'||!reponse.includes(version)||
      (!x.canal.startsWith('relais')&&!reponse.includes('$dev perso'))||
      !recu(obs,x)||
      (x.canal==='prompt'&&!reponse.includes('PROMPTEUR'))|| (x.id&&!libre(await lire(x,x.id))))throw Error(x.canal+' vérification du nouveau fil requise');
    await pilote('confirmer',{role:x.canal==='prompt'?'PROMPT':undefined,canal:x.canal,ancien:x.id,cle:x.cle,libre:true,termine:true,nouveau,marqueur:x.marqueur,title:t.title,model:t.model,hostId:t.hostId,projectId:t.projectId??null,sectionId:x.sectionId,version});
    signaler([x.canal,'confirmé']);
  }
  const plan=await pilote();
  if(plan.fils.some(x=>!['conforme','archiver'].includes(x.action)))return {termine:false};
  for(const x of plan.fils.filter(x=>x.action==='archiver')){
    const id=x.archiveEnAttente;
    if(!range(await vue(),x,x.id))throw Error('successeur absent');
    if(!await archive(x,id)){
      if(!libre(await lire(x,id)))throw Error('ancien fil actif');
      await app('set_thread_archived',{threadId:id,hostId:x.hostId,archived:true});
    }
    if(!await archive(x,id))throw Error('archive à relire');
    await pilote('archive',{canal:x.canal,ancien:x.id,archive:id,verifie:true});
    signaler([x.canal,'historique archivé']);
  }
  return {termine:(await pilote()).termine,adoption};
}
