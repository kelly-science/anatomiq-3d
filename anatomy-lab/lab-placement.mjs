/** Local-only AnatomIQ Muscle Builder: shape-aware, bilateral placement. */
import {acceptanceRadius} from './lab-core.mjs?rev=396';

// Evaluate individual mesh geometry, not the bounding box enclosing two sides.
// Vertex sampling approximates the displayed muscle surface at bounded CPU cost.
export function surfaceProximity(point,mesh,THREE,maxSamples=2400){
  mesh.updateWorldMatrix?.(true,false);
  const bounds=new THREE.Box3().setFromObject(mesh);
  if(bounds.isEmpty())return {gap:Infinity,diagonal:0,boundsGap:Infinity};
  const diagonal=bounds.getSize(new THREE.Vector3()).length();
  const boundsGap=bounds.distanceToPoint(point);
  const pos=mesh.geometry?.attributes?.position;
  if(!pos?.count||!mesh.matrixWorld||!Number.isFinite(pos.count))return {gap:boundsGap,diagonal,boundsGap};
  let nearest=Infinity;
  const temp=new THREE.Vector3();
  const stride=Math.max(1,Math.ceil(pos.count/maxSamples));
  for(let i=0;i<pos.count;i+=stride){
    temp.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
    nearest=Math.min(nearest,temp.distanceToSquared(point));
  }
  // The last vertex may lie at an important distal end.
  if((pos.count-1)%stride!==0){
    temp.fromBufferAttribute(pos,pos.count-1).applyMatrix4(mesh.matrixWorld);
    nearest=Math.min(nearest,temp.distanceToSquared(point));
  }
  return {gap:Math.sqrt(nearest),diagonal,boundsGap};
}
export function evaluatePlacement(point,meshes,THREE,bodyHeight,level='guided'){
  let nearest=null;
  for(const mesh of meshes||[]){
    if(!mesh?.isMesh)continue;
    mesh.updateWorldMatrix?.(true,false);
    const bounds=new THREE.Box3().setFromObject(mesh);
    if(bounds.isEmpty())continue;
    const diagonal=bounds.getSize(new THREE.Vector3()).length();
    const radius=acceptanceRadius(bodyHeight,diagonal,level);
    const gap=bounds.distanceToPoint(point);
    // Cheap reject: don't scan vertices across the entire body.
    if(gap>radius){
      if(!nearest||gap/radius<nearest.ratio)nearest={mesh,radius,gap,ratio:gap/radius,ok:false};
      continue;
    }
    const proximity=surfaceProximity(point,mesh,THREE);
    const result={mesh,radius,gap:proximity.gap,ratio:proximity.gap/radius,ok:proximity.gap<=radius};
    if(!nearest||result.ratio<nearest.ratio)nearest=result;
    if(result.ok)break;
  }
  return nearest||{mesh:null,gap:Infinity,radius:0,ratio:Infinity,ok:false};
}
