/** 389: bone-only Muscle Builder filtering and reset presentation rules. */
export function isLabCartilageStructure(s){
  if(!s)return false;
  const kind=String(s.tissue||s.organId||'').toLowerCase();
  const name=[s.name,s.sourceName,s.mesh?.name].filter(Boolean).join(' ').toLowerCase();
  // Skeletal cartilage and ear/nasal soft anatomy are not placement surfaces.
  // Do not hide the nasal bone, nasal concha BONE, or auricularis muscle.
  return kind==='cartilage'||kind==='cartilaginous'||
    /\bcartilag(?:e|inous)\b/.test(name)||
    /\b(?:auricle|pinna|tragus|antitragus|external ear)\b/.test(name);
}
export function unregisteredCartilageMesh(mesh, registered){
  if(!mesh?.isMesh||registered.has(mesh))return false;
  const name=String(mesh.name||'').toLowerCase();
  return /\bcartilag(?:e|inous)\b/.test(name) &&
    /\b(?:ear|auricul\w*|nasal|nose|alar|pinna|septal)\b/.test(name);
}
export function resetNoticeType(state,maxIncorrect){
  if(maxIncorrect<=0)return null;
  const left=Math.max(0,maxIncorrect-state.incorrect);
  return left===0?'reset':left===1?'warning':null;
}
export const RESET_NOTICE_TIMING=Object.freeze({warningHold:2600,resetHold:1650,fade:460,muscleFade:820});
