/** Anatomy Lab 392 — grade the held 3D muscle's projected footprint, not its pointer.
 * Coordinates are in the same scene/world space as the anatomically placed source
 * meshes. No source geometry or material is changed. No independent hit-box scale.
 */
const finite2=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y);
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

/** Sample the actual mesh surface in the frozen camera. "shift" is the held
 * copy's world translation relative to its source anatomical location. */
export function sampleMusclePixels392(meshes,THREE,camera,shift=null,maxPoints=360){
  if(!THREE?.Vector3||!camera||typeof THREE.Vector3.prototype?.project!=='function')return null;
  const entries=(meshes||[]).map(mesh=>({mesh,attr:mesh?.geometry?.attributes?.position}))
    .filter(item=>item.mesh?.isMesh&&item.attr?.count>0&&item.mesh.matrixWorld);
  if(!entries.length)return null;
  const all=entries.reduce((sum,e)=>sum+e.attr.count,0);
  const points=[],v=new THREE.Vector3();
  try{
    for(const {mesh,attr} of entries){
      mesh.updateWorldMatrix?.(true,false);
      const quota=Math.max(8,Math.round(maxPoints*attr.count/all));
      const stride=Math.max(1,Math.ceil(attr.count/quota));
      for(let i=0;i<attr.count;i+=stride){
        v.fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld);
        if(shift)v.add(shift);
        v.project(camera);
        if(finite2(v)&&Number.isFinite(v.z)&&v.z>=-1.35&&v.z<=1.35)points.push({x:v.x,y:v.y});
      }
    }
  }catch{return null;}
  return points.length>=3?points:null;
}

/** Scores actual projected muscle overlap; independent of where the student's
 * pointer happens to be at release. Fractions tighten in Challenge mode. */
export function silhouetteScore392(held,target,challenge='guided'){
  if(!Array.isArray(held)||held.length<3||!Array.isArray(target)||target.length<3)return null;
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const p of target){minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);}
  const diagonal=Math.hypot(maxX-minX,maxY-minY);
  if(!Number.isFinite(diagonal)||diagonal<.00001)return null;
  // Dynamic to the *individual anatomical silhouette*, not the skeleton or
  // a combined left/right bounding box. 0.008 NDC is ~4px at 1000px wide.
  const radius=clamp(diagonal*(challenge==='challenge'?.073:.105),.008,.062);
  const r2=radius*radius;
  let close=0;
  for(const p of held){
    for(const q of target){const dx=p.x-q.x,dy=p.y-q.y;
      if(dx*dx+dy*dy<=r2){close++;break;}
    }
  }
  const fraction=close/held.length;
  const required=challenge==='challenge'?.48:.34;
  return {fraction,required,ok:fraction>=required,radius,samples:held.length};
}

export function evaluateHeldDrop392(placement,target,THREE,camera,level='guided'){
  if(!placement?.sourceMeshes?.length||!placement.translation)return {supported:false,ok:false};
  const held=placement.previewMeshes?.length?sampleMusclePixels392(placement.previewMeshes,THREE,camera):sampleMusclePixels392(placement.sourceMeshes,THREE,camera,placement.translation);
  if(!held)return {supported:false,ok:false};
  const sides=target?.members?.filter(s=>s?.mesh?.isMesh)||[];
  const groups=new Map();
  for(const member of sides){
    const name=String(member.name||member.mesh.name||'');
    const side=/\bright\b/i.test(name)?'right':/\bleft\b/i.test(name)?'left':'other';
    if(!groups.has(side))groups.set(side,[]);
    groups.get(side).push(member.mesh);
  }
  if(!groups.size)return {supported:false,ok:false};
  let best=null;
  for(const [side,meshes] of groups){
    const actual=sampleMusclePixels392(meshes,THREE,camera);
    const score=silhouetteScore392(held,actual,level);
    if(score&&(!best||score.fraction>best.fraction))best={...score,side};
  }
  if(!best)return {supported:false,ok:false};
  return {supported:true,...best,held};
}

/** A wrong placement counts only if the dragged *muscle footprint* is over
 * bone. Empty canvas space is a free cancel, even with a remote pointer. */
export function footprintOnSkeleton392(held,THREE,camera,boneMeshes){
  if(!held?.length||!THREE?.Raycaster||!THREE?.Vector2)return false;
  const caster=new THREE.Raycaster(),ndc=new THREE.Vector2();
  const bones=(boneMeshes||[]).filter(m=>m?.isMesh&&m.visible);
  if(!bones.length)return false;
  let matches=0,attempts=0;
  const stride=Math.max(1,Math.floor(held.length/18));
  for(let i=0;i<held.length&&attempts<20;i+=stride){
    const p=held[i];ndc.set(p.x,p.y);attempts++;
    caster.setFromCamera(ndc,camera);
    if(caster.intersectObjects(bones,true).some(hit=>hit.object?.visible&&hit.point))matches++;
    if(matches>=2)return true;
  }
  return matches>0&&attempts<5;
}
