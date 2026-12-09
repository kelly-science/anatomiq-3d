// Match stable registry identities, never screen position or a partial name.
const opposite=side=>side==='left'?'right':side==='right'?'left':null;
function identityName(entry){
  const side=entry.side,other=opposite(side);
  if(!other||typeof entry.name!=='string')return null;
  const name=entry.name.trim().toLowerCase().replace(/\s+/g,' ');
  // Reject contradictory or bilateral names, and preserve anatomical component words.
  if(new RegExp(`\\b${other}\\b`).test(name))return null;
  return name.replace(new RegExp(`\\b${side}\\b`,'g'),'@side@');
}
function candidates(registry,entry){
  const side=opposite(entry.side),name=identityName(entry);
  if(!side||!name)return [];
  return registry.find({side,system:entry.system,tissue:entry.tissue,layer:entry.layer})
    .filter(other=>identityName(other)===name);
}
export function bilateralCounterpart(registry,id){
  const entry=registry?.at(id);
  if(!entry)return null;
  const matches=candidates(registry,entry);
  if(matches.length!==1)return null;
  const match=matches[0],back=candidates(registry,match);
  return back.length===1&&back[0].id===id?match:null;
}
export function updateStructureDetails(registry,overrides,id,locationText,notesText,applyBoth=false,expectedCounterpart=null){
  if(!registry?.at(id))throw Error('Select a valid anatomical structure.');
  const location=String(locationText).trim(),notes=String(notesText).trim();
  if(location.length>1200||notes.length>2000)throw Error('Location or Notes exceeds the character limit.');
  const ids=[id];
  if(applyBoth){
    const pair=bilateralCounterpart(registry,id);
    if(!pair||pair.id!==expectedCounterpart)throw Error('The matching structure changed. Reopen Location & Notes.');
    ids.push(pair.id);
  }
  // Validate all targets before mutation. Keep separate entries in the existing chapter format.
  const next=new Map(overrides);
  for(const target of ids){
    if(!location&&!notes)next.delete(target);
    else next.set(target,{location,notes});
  }
  return {overrides:next,ids};
}
