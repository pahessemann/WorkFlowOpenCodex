// Une suite immuable par objet. Le lien du numéro suivant est le point de commit.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {randomUUID,createHash} from 'node:crypto';
export function exiger(x,m='Demande de prompt invalide'){if(!x)throw Error(m)}
export const empreinte=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export const texte=(x,n=12000)=>{exiger(typeof x==='string'&&x.trim()&&x.length<=n);return x.trim()};
const stat=p=>fs.lstatSync(p,{throwIfNoEntry:false});
function sur(p){
  const s=stat(p);
  exiger(!s||(!s.isSymbolicLink()&&(s.isDirectory()||s.isFile()&&s.nlink===1)),'Chemin de prompt refusé');
  return s;
}
function dossier(base,creer){
  let p=path.parse(base).root;
  for(const morceau of base.slice(p.length).split(path.sep).filter(Boolean)){
    p=path.join(p,morceau);
    if(!sur(p)){
      if(!creer)return false;
      try{fs.mkdirSync(p,{mode:0o700})}catch(e){if(e.code!=='EEXIST')throw e}
    }
    exiger(sur(p).isDirectory());
  }
  return true;
}
export function profilPrompt(cfg,perso=false){
  exiger(!(!perso&&(cfg?.profil_type==='personnel'||process.env.PILOTE_PERSO)));
  const base=perso?path.join(os.homedir(),'.prompteur-personnel'):cfg?.etat;
  exiger(base&&path.isAbsolute(base));
  const profil=perso?'perso':'pro-'+empreinte(cfg.profil_id||'principal').slice(0,20);
  return {profil,base:path.join(base,'prompts',profil),perso};
}
export function registre(ctx,avantLien=()=>{}){
  const {base,profil}=ctx;
  const dir=id=>{exiger(/^(?:[0-9a-f]{8}-[0-9a-f-]{27}|ressources)$/.test(id));return path.join(base,id)};
  function lire(id,numero){
    const d=dir(id);
    if(!dossier(d,false))return null;
    const rev=numero??fs.readdirSync(d).reduce((a,b)=>/^[1-9]\d*\.json$/.test(b)?Math.max(a,parseInt(b)):a,0);
    if(!rev)return null;
    exiger(Number.isSafeInteger(rev)&&rev>0);
    const f=path.join(d,rev+'.json');
    const st=stat(f);
    // Fenêtre entre link et unlink, y compris si le processus a été interrompu.
    if(st?.isFile()&&st.nlink===2){
      const temporaire=fs.readdirSync(d).some(n=>{
        if(!/^\.[0-9a-f-]{36}\.tmp$/.test(n))return false;
        const t=stat(path.join(d,n));return t?.isFile()&&t.dev===st.dev&&t.ino===st.ino;
      });
      exiger(temporaire||sur(f)?.isFile());
    }else exiger(sur(f)?.isFile());
    const {valeur,hash}=JSON.parse(fs.readFileSync(f,'utf8'));
    exiger(valeur.id===id&&valeur.profil===profil&&valeur.rev===rev&&empreinte(valeur)===hash,'Révision incohérente');
    return valeur;
  }
  function sauver(x,attendu){
    const d=dir(x.id);
    exiger(x.profil===profil&&Number.isSafeInteger(attendu)&&attendu>=0);
    const conflit='Conflit de révision. Conserver la proposition et relire le sujet.';
    exiger((lire(x.id)?.rev||0)===attendu,conflit);
    dossier(d,true);
    const valeur={...x,rev:attendu+1,date:new Date().toISOString()};
    const temp=path.join(d,'.'+randomUUID()+'.tmp'),f=path.join(d,valeur.rev+'.json');
    const fd=fs.openSync(temp,'wx',0o600);
    try{fs.writeFileSync(fd,JSON.stringify({valeur,hash:empreinte(valeur)}));fs.fsyncSync(fd)}finally{fs.closeSync(fd)}

    // Seule la copie temporaire jetable est détachée, y compris en cas de concurrence.
    try{avantLien();fs.linkSync(temp,f)}catch(e){if(e.code==='EEXIST')throw Error(conflit);throw e}
    finally{fs.unlinkSync(temp)}
    return valeur;
  }
  const tous=()=>dossier(base,false)?fs.readdirSync(base).filter(n=>n!=='ressources').map(n=>lire(n)).filter(Boolean):[];
  return {lire,sauver,tous};
}
