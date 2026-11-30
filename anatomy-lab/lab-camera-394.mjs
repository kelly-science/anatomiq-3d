/** Smooth orbit to canonical +Z front, preserving model transforms. */
export function frontFrame394(size,camera,viewport={width:1,height:1}){
  const vfov=(camera.fov||45)*Math.PI/180,zoom=Math.max(.01,camera.zoom||1),tan=Math.tan(vfov/2)/zoom;
  const aspect=Math.max(.01,camera.aspect||1),width=Math.max(.12,Math.min(1,viewport.width)),height=Math.max(.12,Math.min(1,viewport.height));
  return Math.max(.25,(size.z||0)/2+1.12*Math.max(size.y/(2*tan*height),size.x/(2*tan*aspect*width)));
}
export function orbitFrame394(from,center,distance,t){
  const s=t*t*(3-2*t),mix=(a,b)=>a+(b-a)*s;
  const dx=from.position.x-from.target.x,dy=from.position.y-from.target.y,dz=from.position.z-from.target.z;
  const r=Math.hypot(dx,dy,dz)||distance;
  const az=Math.atan2(dx,dz)*(1-s),el=Math.asin(Math.max(-1,Math.min(1,dy/r)))*(1-s),radius=mix(r,distance);
  const target={x:mix(from.target.x,center.x),y:mix(from.target.y,center.y),z:mix(from.target.z,center.z)};
  return {target,position:{x:target.x+radius*Math.cos(el)*Math.sin(az),y:target.y+radius*Math.sin(el),z:target.z+radius*Math.cos(el)*Math.cos(az)}};
}
export function createCenterCamera394({camera,controls,invalidate=()=>{},raf=requestAnimationFrame,caf=cancelAnimationFrame,now=()=>performance.now(),duration=600}){
  let id=null,token=0;
  function cancel(){token++;if(id!==null)caf(id);id=null;}
  function center(target,distance,animate=true){cancel();const current=token,from={position:camera.position.clone(),target:controls.target.clone()},started=now();
    function write(t){const next=orbitFrame394(from,target,distance,t);controls.target.copy(next.target);camera.position.copy(next.position);controls.update();invalidate();}
    if(!animate){write(1);return;}
    function frame(time){if(current!==token)return;const t=Math.max(0,Math.min(1,(time-started)/duration));write(t);if(t<1)id=raf(frame);else id=null;}
    id=raf(frame);
  }
  return {center,cancel,get active(){return id!==null;}};
}
