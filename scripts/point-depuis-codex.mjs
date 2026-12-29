// Adaptateur pour les outils du chat. La section peut contenir des fils de plusieurs hôtes.
// Le pilote n'accepte que les identifiants déjà rattachés au workflow.
export async function pointDepuisCodex(tools,filtre=''){
  if(filtre&&!/^(equipes|alertes|modeles|delegation|ressources|DEV-[0-9]+(?: --detail)?)$/.test(filtre))throw Error('Filtre inconnu');
  let vue;
  try{
    const resultat=await tools.mcp__codex_app__list_threads({limit:50});
    if(resultat.isError)throw Error('Codex indisponible');
    const donnees=JSON.parse(resultat.content[0].text);
    const noms=['01 Campagnes','02 Développement','03 Cadrage & prototypes'];
    const sections=donnees.sections.filter(s=>noms.includes(s.name)).map(({name,itemKeys})=>({
      name,itemKeys:itemKeys.filter(k=>/^codex:thread:[^'\s]+:[a-f0-9-]{36}$/i.test(k))
    }));
    const ids=new Set(sections.flatMap(s=>s.itemKeys.map(k=>k.split(':').at(-1))));
    const actifs=[...donnees.threads,...donnees.pinnedThreads||[]].filter(t=>ids.has(t.id)&&t.status==='active').map(t=>t.id);
    if(sections.length===3&&new Set(sections.map(s=>s.name)).size===3)vue={sections,actifs};
  }catch{ /* Sans inventaire, le pilote interroge le serveur configuré. */ }
  const prefixe="[Console]::OutputEncoding=$OutputEncoding=[Text.UTF8Encoding]::new($false);Set-Location $HOME/.agents/skills/dev;";
  const cmd=vue?"'"+JSON.stringify(vue).replaceAll("'","''")+"' | node scripts/pilote.mjs point --texte --json-stdin":"node scripts/pilote.mjs point --texte";
  const r=await tools.exec_command({cmd:prefixe+cmd.replace("point --texte","point "+(filtre?filtre+" ":"")+"--texte"),max_output_tokens:50000,yield_time_ms:30000});
  if(r.exit_code!==0)throw Error('Point indisponible');
  return r.output.trim();
}

