import {exiger} from './prompts-stockage.mjs';
const perso='05 Perso',relais='04 Relais & maintenance',p='04 Prompts',r='05 Relais & maintenance',s='06 Perso';
export function migration(sections,journal=null){
  const parNom=nom=>sections.filter(x=>x.name===nom);
  const unique=(a,b)=>{const v=[...parNom(a),...parNom(b)];exiger(v.length===1);return v[0]};
  exiger(sections.every(x=>x.sectionId)&&new Set(sections.map(x=>x.sectionId)).size===sections.length);
  const a=unique(perso,s),b=unique(relais,r),c=parNom(p)[0];
  exiger(parNom(p).length<=1&&sections.every(x=>!/^0[456]\b/.test(x.name)||[a,b,c].includes(x)),'Collision de section');
  if(!journal){
    exiger(!c&&a.name===perso&&b.name===relais,'Journal de migration requis');
    journal={avant:structuredClone(sections),perso:a.sectionId,relais:b.sectionId};
  }
  exiger(journal.perso===a.sectionId&&journal.relais===b.sectionId);
  exiger(!journal.prompt||journal.prompt===c?.sectionId);
  if(c)exiger(journal.creation===true&&(!journal.prompt?c.itemKeys?.length===0:true));
  if(a.name===perso)return {journal,op:'rename_sidebar_section',args:{sectionId:a.sectionId,name:s}};
  if(b.name===relais)return {journal,op:'rename_sidebar_section',args:{sectionId:b.sectionId,name:r}};
  if(!c){
    exiger(!journal.creation,'Création incertaine, relire la section');
    return {journal:{...journal,creation:true},op:'create_sidebar_section',args:{name:p}};
  }
  journal={...journal,prompt:c.sectionId};
  const ids=sections.map(x=>x.sectionId).filter(x=>x!==c.sectionId);
  ids.splice(ids.indexOf(b.sectionId),0,c.sectionId);
  if(ids.some((id,i)=>sections[i].sectionId!==id))return {journal,op:'reorder_sidebar_sections',args:{sectionIds:ids}};
  return {journal,termine:true,sectionId:c.sectionId};
}
export async function migrerSections(app,charger,sauver){
  for(let i=0;i<6;i++){
    const plan=migration((await app('list_threads',{limit:50})).sections,await charger());
    await sauver(plan.journal);
    if(plan.termine)return plan.sectionId;
    await app(plan.op,plan.args);
  }
  throw Error('Classement à vérifier');
}
export function repli(journal,sections){
  const avant=journal.avant.map(x=>{
    const y=sections.find(v=>v.sectionId===x.sectionId);exiger(y);
    return {...y,name:x.name};
  });
  return [...avant,...sections.filter(y=>!avant.some(x=>x.sectionId===y.sectionId)).map(y=>y.sectionId===journal.prompt?{...y,name:'Prompts · sauvegarde'}:y)];
}
