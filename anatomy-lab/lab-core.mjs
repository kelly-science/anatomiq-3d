/** AnatomIQ Anatomy Lab — pure, testable local prototype logic. */
export const FORMAT='anatomiq-anatomy-lab-preview-v1';
export const MAX_CARDS=100;
export function applyLabVisibility(controlledMeshes,intendedMeshes,scene){
  // The native AnatomIQ chapter reconciler may overwrite mesh.visible between
  // Lab interactions. Reconcile again immediately before each 3D render.
  for(const mesh of controlledMeshes){
    const allowed=intendedMeshes.has(mesh);
    if(mesh.visible!==allowed)mesh.visible=allowed;
  }
  for(const mesh of intendedMeshes){
    let parent=mesh.parent,depth=0;
    while(parent&&parent!==scene&&depth++<100){
      if(!parent.visible)parent.visible=true;
      parent=parent.parent;
    }
  }
}
const keyName=n=>String(n||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
export function plainMuscleName(value){
  const text=String(value||'').replace(/^(?:whole\s+)?(?:left|right)\s+/i,'').replace(/^whole\s+/i,'').replace(/\s*\((?:left|right)\)\s*$/i,'').trim();
  return text?text[0].toUpperCase()+text.slice(1):text;
}
// A whole-muscle target can contain multiple source groups and BOTH sides.
// Keep source meshes and IDs intact; only the student's task is bilateral.
export function buildMuscleTargets(structures, muscleGroups, onlyVisible=false, isChapterVisible=()=>true){
  const muscles=(structures||[]).filter(s=>s?.system==='muscular'&&s?.mesh?.isMesh&&!s.mesh.userData?.deferredAsset);
  const available=new Set(muscles.filter(s=>!onlyVisible||isChapterVisible(s)));
  const targetsByName=new Map();
  const assigned=new Set();
  const ensure=(name,grouped)=>{
    const key=keyName(name);
    if(!key)return null;
    let target=targetsByName.get(key);
    if(!target){target={id:(grouped?'group:':'muscle:')+key,name,members:[],grouped:!!grouped,aliases:[]};targetsByName.set(key,target);}
    if(grouped&&!target.grouped){target.grouped=true;target.id='group:'+key;}
    return target;
  };
  for(const g of muscleGroups||[]){
    if(!g?.ready||!Array.isArray(g.members))continue;
    const members=g.members.filter(s=>available.has(s));
    if(!members.length)continue;
    const name=plainMuscleName(g.name)||'Unnamed muscle';
    const target=ensure(name,true);
    if(!target)continue;
    const oldId='group:'+String(g.id||keyName(name));
    if(!target.aliases.includes(oldId))target.aliases.push(oldId);
    for(const s of members){if(!assigned.has(s)){target.members.push(s);assigned.add(s);}}
  }
  // Unassigned source meshes with the same side-agnostic name join the same task.
  for(const s of muscles){
    if(!available.has(s)||assigned.has(s))continue;
    const name=plainMuscleName(s.name);
    const target=ensure(name,false);
    if(target)target.members.push(s);
  }
  const targets=[...targetsByName.values()].filter(t=>t.members.length);
  for(const target of targets){
    target.aliases.push('muscle:'+keyName(target.name));
    target.aliases=[...new Set(target.aliases)];
  }
  return targets.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:'base'}));
}
// Small muscles get a usable but narrow tolerance; large muscles never gain a
// whole-torso-size halo. Applied separately to each mesh, not to a bilateral box.
export function acceptanceRadius(bodyHeight, diagonal, level='guided'){
  const h=Math.max(.001,Number(bodyHeight)||1);
  const d=Math.max(0,Number(diagonal)||0);
  const relative=Math.min(1,d/h);
  const guided=level!=='challenge';
  const min=h*(guided?.009:.005);
  const max=h*(guided?.042:.025);
  const scaled=h*(guided?.048:.028)*Math.sqrt(relative);
  return Math.max(min,Math.min(max,scaled));
}
export function shuffleUnique(items,random=Math.random){
  const values=[...items];
  for(let i=values.length-1;i>0;i--){const j=Math.max(0,Math.min(i,Math.floor(random()*(i+1))));[values[i],values[j]]=[values[j],values[i]];}
  return values;
}
export function createQuestions(cardIds, targetsById, random=Math.random){
  const cards=[...new Set(cardIds)].map(id=>targetsById.get(id)).filter(Boolean);
  if(cards.length<2)return [];
  return shuffleUnique(cards,random).map(target=>{
    const wrong=shuffleUnique(cards.filter(c=>c.id!==target.id),random).slice(0,3);
    const options=shuffleUnique([target,...wrong],random).map(t=>({id:t.id,name:t.name}));
    return {id:target.id,options,correctId:target.id};
  });
}
export function sanitizeNotes(raw){
  const val=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
  const result={};for(const key of ['origin','insertion','action','memory'])result[key]=String(val[key]||'').slice(0,750);
  return result;
}
export function exportStudy(cards,targetById){
  return {format:FORMAT,exportedAt:new Date().toISOString(),cards:[...new Set(cards.map(x=>x.id))].slice(0,MAX_CARDS).map(id=>{
    const target=targetById.get(id);const old=cards.find(x=>x.id===id);
    return target&&old?{id,name:target.name,notes:sanitizeNotes(old.notes)}:null;
  }).filter(Boolean)};
}
export function importStudy(input,targetById){
  if(!input||input.format!==FORMAT||!Array.isArray(input.cards))throw Error('Not an AnatomIQ Anatomy Lab study set.');
  if(input.cards.length>MAX_CARDS)throw Error('Study set contains too many cards.');
  const out=[];const seen=new Set();
  for(const value of input.cards){
    if(!value||typeof value.id!=='string'||seen.has(value.id)||!targetById.has(value.id))continue;
    seen.add(value.id);out.push({id:value.id,notes:sanitizeNotes(value.notes)});
  }
  return out;
}
