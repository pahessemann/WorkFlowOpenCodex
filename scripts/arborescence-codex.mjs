// Exécuté par Codex sur le poste, seul détenteur de l'ordre des rubriques.
export async function classerCodex(tools,appliquer=false){
  const app=async(op,args)=>{
    const r=await tools['mcp__codex_app__'+op](args)
    if(r.isError)throw Error(op+' refusé : '+r.content[0].text.slice(0,120))
    try{return JSON.parse(r.content[0].text)}catch{return {}}
  }
  async function lire(){
    const liste=await app('list_threads',{limit:50})
    const sections={},vue=[],refs=new Map()
    const threads=[...liste.threads,...liste.pinnedThreads||[]]
    for(const [role,nom] of [['CADRE','03 Cadrage & prototypes'],['DEV','02 Développement']]){
      const matches=liste.sections.filter(s=>s.name===nom)
      if(matches.length!==1)throw Error('Rubrique ambiguë ou absente')
      const s=matches[0]
      sections[role]=s
      for(const key of s.itemKeys){
        if(!key.startsWith('codex:thread:'))continue
        const id=key.split(':').at(-1)
        if(!/^[a-f0-9-]{36}$/i.test(id)||refs.has(id))throw Error('Fil ambigu')
        // La clé de la rubrique désigne parfois le poste même pour un fil distant.
        const t=threads.find(x=>x.id===id&&!x.archived)
        const hostId=t?.hostId||key.slice('codex:thread:'.length,-id.length-1)
        refs.set(id,{threadId:id,hostId,sectionId:s.sectionId,role,nom:t?.title})
      }
    }
    const absents=new Set([...refs.values()].filter(x=>!x.nom).map(x=>x.hostId))
    if(absents.size)for(const t of threads)if(t.hostId)absents.add(t.hostId)
    for(const hostId of absents){
      let cursor
      for(let page=0;page<40;page++){
        const r=await app('list_threads',{mode:'history',hostId,archived:false,cursor,limit:50})
        for(const t of r.threads){
          const x=refs.get(t.id)
          if(x&&!x.nom&&!t.archived){x.nom=t.title;x.hostId=t.hostId||hostId}
        }
        if(!r.nextCursor||![...refs.values()].some(x=>!x.nom))break
        cursor=r.nextCursor
      }
    }
    for(const [id,x] of refs)if(x.nom)vue.push({id,role:x.role,nom:x.nom})
    return {vue,refs,sections}
  }
  const plan=async({vue})=>{
    const ps="[Console]::OutputEncoding=$OutputEncoding=[Text.UTF8Encoding]::new($false);Set-Location $HOME/.agents/skills/dev;"
    const data=JSON.stringify(vue.filter(x=>/^(?:🟣 CADRE · |[🔵🤖] DEV · |👑 PRINCIPAL · |[├└]─ [🔵🟣] )/u.test(x.nom)))
    if(data.length>22000)throw Error('Inventaire trop long')
    const r=await tools.exec_command({cmd:ps+"'"+data.replace(/['\u2018\u2019\u201a\u201b]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))+"' | node scripts/pilote.mjs arborescence --json-stdin",max_output_tokens:30000,yield_time_ms:30000})
    if(r.exit_code!==0)throw Error('Inventaire du pilote indisponible')
    return JSON.parse(r.output)
  }
  const mouvements=({refs},p)=>{
    const ops=[]
    for(const [role,cible] of Object.entries(p.ordre)){
      const courant=[...refs.values()].filter(x=>x.role===role&&x.nom).map(x=>x.threadId)
      for(let i=0;i<cible.length;i++){
        const id=cible[i],j=courant.indexOf(id)
        if(j<i)throw Error('Fil hors rubrique')
        if(j===i)continue
        const {hostId,sectionId}=refs.get(id)
        ops.push({threadId:id,hostId,sectionId,beforeThreadId:courant[i]})
        courant.splice(i,0,...courant.splice(j,1))
      }
    }
    return ops
  }
  const v=await lire(),p=await plan(v),ops=mouvements(v,p)
  if(!appliquer)return {...p,mouvements:ops}
  if(!ops.length&&!p.titres.length)return {titres:0,deplacements:0}
  const conf=await lire()
  if(JSON.stringify(conf.vue)!==JSON.stringify(v.vue))throw Error('Inventaire modifié, recalcul nécessaire')
  for(const {id,nom,avant} of p.titres){
    if(!nom||v.refs.get(id)?.nom!==avant)throw Error('Titre à vérifier')
    await app('set_thread_title',{threadId:id,title:nom})
  }
  for(const op of ops)await app('move_thread_to_sidebar_section',op)
  const apres=await lire(),verif=await plan(apres)
  if(verif.titres.length||mouvements(apres,verif).length||p.titres.some(x=>apres.refs.get(x.id)?.nom!==x.nom))
    throw Error('Classement à vérifier dans Codex')
  return {titres:p.titres.length,deplacements:ops.length}
}
