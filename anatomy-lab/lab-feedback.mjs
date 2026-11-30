/** Anatomy Lab 393 — one teacher-defined hint allowance per BUILD.
 * Counts are kept by muscle within this build for reporting. Reset the counts
 * when a build resets, while storing the cumulative total separately. */
export const MAX_HINTS=3;
export const HINT_MS=3000;
export function hintCount(counts){
  if(!counts||typeof counts!=='object'||Array.isArray(counts))return 0;
  return Object.values(counts).reduce((n,v)=>n+(Number.isInteger(v)&&v>=0?v:0),0);
}
export function remainingHints(counts,idOrLimit,maybeLimit){
  // Compatible with the original (counts,id,limit) call signature.
  const limit=typeof idOrLimit==='number'?idOrLimit:(maybeLimit??MAX_HINTS);
  const max=Math.max(0,Math.min(10,Number.isInteger(limit)?limit:MAX_HINTS));
  return Math.max(0,max-hintCount(counts));
}
export function consumeHint(counts,id,limit=MAX_HINTS){
  const left=remainingHints(counts,limit);
  if(!id||left===0)return {allowed:false,counts:{...counts},remaining:left};
  const next={...counts,[id]:((counts&&Number.isInteger(counts[id]))?counts[id]:0)+1};
  return {allowed:true,counts:next,remaining:left-1};
}
export function readHintCounts(input,targetsById,limit=MAX_HINTS){
  const out={};if(!input||typeof input!=='object'||Array.isArray(input))return out;
  // Truncate older per-muscle inventories to the shared total, preserving the
  // fact that those prior hints have already been used.
  let remaining=Math.max(0,Math.min(10,Number.isInteger(limit)?limit:MAX_HINTS));
  for(const [id,n] of Object.entries(input)){
    if(remaining===0)break;
    if(targetsById.has(id)&&Number.isInteger(n)&&n>0){
      const used=Math.min(remaining,n);out[id]=used;remaining-=used;
    }
  }
  return out;
}
