// Seuls les identifiants, la section et l'activité de fils inscrits sont utiles.
// Aucune ouverture de fil, lecture de message ou écriture de cache.
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {connecter} from './appserver.mjs';

const script=fileURLToPath(import.meta.url);
const sections={'01 Campagnes':'campagne','02 Développement':'dev','03 Cadrage & prototypes':'cadre'};
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const categorie=nom=>Object.hasOwn(sections,nom)?sections[nom]:null;

// Codex déplace le rollout à l’archivage et le remet dans sessions au retour.
// Lecture des seuls noms sur l’hôte propriétaire, y compris les archives compressées.
// La section et la liste des fils récents ne prouvent jamais un archivage.
export function archivesCodex(reg, home=process.env.CODEX_HOME || path.join(os.homedir(),'.codex')){
  const ids=new Set();
  if(!Object.keys(reg).some(k=>uuid.test(k)))return ids;
  let fichiers;
  try{fichiers=fs.readdirSync(path.join(home,'archived_sessions'),{withFileTypes:true});}
  catch(e){if(e.code==='ENOENT')return ids;throw e;}
  for(const f of fichiers){
    if(!f.isFile())continue;
    const id=/^rollout-.+-([a-f0-9-]{36})\.jsonl(?:\.zst)?$/i.exec(f.name)?.[1];
    if(id && uuid.test(id) && Object.hasOwn(reg,id))ids.add(id);
  }
  return ids;
}

export function lireSections({sections:liste,actifs=[]}){
  if(!Array.isArray(liste)||!Array.isArray(actifs))throw Error('Sections Codex invalides');
  const vus=new Set(), lignes=new Map(), travail=new Set(actifs);
  for(const s of liste){
    const type=categorie(s.name);
    if(!type)continue;
    if(vus.has(type)||!Array.isArray(s.itemKeys))throw Error('Section Codex ambiguë');
    vus.add(type);
    for(const k of s.itemKeys){
      if(typeof k!=='string'||!k.startsWith('codex:thread:'))continue;
      const id=k.split(':').at(-1);
      if(!uuid.test(id))throw Error('Identifiant de fil invalide');
      const avant=lignes.get(id);
      lignes.set(id,{id,type:avant&&avant.type!==type?'ambigu':type,actif:travail.has(id)});
    }
  }
  if(vus.size!==3)throw Error('Sections Codex incomplètes');
  return [...lignes.values()];
}

export async function interroger(client,ids){
  const candidats=new Set(ids), lignes=new Map();
  let cursor;
  for(let page=0;page<20;page++){
    const r=await client.call('thread/list',{limit:100,archived:false,...(cursor?{cursor}:{})},4500);
    if(!Array.isArray(r.data))throw Error('Liste Codex invalide');
    for(const x of r.data){
      if(!candidats.has(x.id)||x.archived)continue;
      const type=categorie(x.section?.name);
      const actif=(x.status?.type||x.status)==='active';
      if(type||actif)lignes.set(x.id,{id:x.id,type,actif});
    }
    cursor=r.nextCursor;
    if(!cursor)return [...lignes.values()];
  }
  throw Error('Liste Codex tronquée');
}

export function lireServeur(cfg,reg){
  if(!cfg.appServerSocket)return null;
  const ids=Object.keys(reg).filter(k=>uuid.test(k)&&!reg[k].prive&&['DEV','CADRE','AUTO','SUP'].includes(reg[k].role));
  const {appServerSocket,appServerWebSocketModule}=cfg;
  const r=spawnSync(process.execPath,[script,'--lecture'],{
    input:JSON.stringify({appServerSocket,appServerWebSocketModule,ids}),encoding:'utf8',
    windowsHide:true,timeout:8500,maxBuffer:4*1024*1024
  });
  if(r.status!==0)return null;
  try{return JSON.parse(r.stdout);}catch{return null;}
}

if(process.argv[1]===script && process.argv[2]==='--lecture'){
  const {ids,...cfg}=JSON.parse(fs.readFileSync(0,'utf8'));
  const client=await connecter(cfg);
  try{process.stdout.write(JSON.stringify(await interroger(client,ids)));}
  finally{client.fermer();}
}
