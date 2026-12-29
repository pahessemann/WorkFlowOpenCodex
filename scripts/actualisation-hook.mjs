// Ne jamais envoyer la saisie au pilote, la recopier dans le journal ou interrompre le tour.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {connu,soumettre} from './actualisation.mjs'
let sortie={}
try{
  const {hook_event_name,session_id,turn_id}=JSON.parse(fs.readFileSync(0,'utf8'))
  const etat=process.argv[2]
  if(hook_event_name==='UserPromptSubmit'&&etat&&connu(etat,session_id)){
    const fichier=fileURLToPath(new URL('../poste.local.json',import.meta.url))
    const {apiActualisation,lireConfig}=await import('./pilote.mjs')
    const cfg=lireConfig(fichier)
    if(path.resolve(cfg.etat)===path.resolve(etat)){
      const additionalContext=soumettre(cfg,apiActualisation(),session_id,turn_id)
      if(additionalContext)sortie={hookSpecificOutput:{hookEventName:hook_event_name,additionalContext}}
    }
  }
}catch{}
process.stdout.write(JSON.stringify(sortie)+'\n')
