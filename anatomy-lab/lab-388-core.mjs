/** Anatomy Lab 388 — deterministic teacher muscle scope and visual cleanup. */
export function isExcludedCartilage(name){
  const s=String(name||'').toLowerCase().replace(/[\s_-]+/g,' ');
  // Do not mistake nasal BONES or auricular MUSCLES for removable cartilage.
  return /\bcartilag(?:e|inous)\b/.test(s)&&/\b(?:ear|auricul\w*|pinna|nose|nasal)\b/.test(s);
}
export function uniqueTeacherTargets(sourceKeys,chapterTargets,sourceRows,allTargets){
  const byId=new Map();
  for(const source of sourceKeys||[]){
    let pool=[];
    if(source==='chapter')pool=chapterTargets||[];
    else if(source==='all')pool=allTargets||[];
    else pool=(sourceRows?.[source]||[]).filter(row=>row.available&&row.target).map(row=>row.target);
    for(const t of pool)if(t?.id&&!byId.has(t.id))byId.set(t.id,t);
  }
  return [...byId.values()];
}
function hash(str){let v=2166136261>>>0;for(const c of String(str)){v^=c.charCodeAt(0);v=Math.imul(v,16777619)>>>0;}return v>>>0;}
// Stable within an assignment/browser seed, independent of the original array order.
export function orderTargets(targets,shuffle=false,seed=0){
  const base=[...targets].sort((a,b)=>String(a.name).localeCompare(String(b.name),undefined,{sensitivity:'base',numeric:true}));
  if(!shuffle)return base;
  return base.sort((a,b)=>(hash(seed+'|'+a.id)-hash(seed+'|'+b.id))||a.id.localeCompare(b.id));
}
export function remainingBeforeReset(incorrect,maxIncorrect){return maxIncorrect>0?Math.max(0,maxIncorrect-Math.max(0,incorrect)):null;}
export function allMusclesComplete(placed,targets){
  return targets.length>0&&targets.every(t=>placed.has(t.id));
}
