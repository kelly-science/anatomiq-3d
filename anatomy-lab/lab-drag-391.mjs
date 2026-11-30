/** Anatomy Lab 391 — anatomical drag-from-tray (never changes original meshes). */
const sideOf=s=>{const name=String(s?.name||s?.mesh?.name||'');return /\bright\b/i.test(name)?'right':/\bleft\b/i.test(name)?'left':null;};
export function anatomicalSides391(target){
  const parts=(target?.members||[]).filter(s=>s?.mesh?.isMesh);
  const right=parts.filter(s=>sideOf(s)==='right').map(s=>s.mesh);
  const left=parts.filter(s=>sideOf(s)==='left').map(s=>s.mesh);
  const other=parts.filter(s=>!sideOf(s)).map(s=>s.mesh);
  if(!parts.length)return [];
  if(right.length&&left.length)return [{side:'right',meshes:[...right,...other]},{side:'left',meshes:[...left,...other]}];
  return [{side:right.length?'right':left.length?'left':'unpaired',meshes:parts.map(s=>s.mesh)}];
}
export function pickSide391(sides,projectedPoints,pointer){
  if(!sides.length)return null;
  if(sides.length===1)return sides[0];
  if(!pointer||!Number.isFinite(pointer.x)||!Number.isFinite(pointer.y))return sides[0];
  let nearest=sides[0],best=Infinity;
  for(const side of sides){const p=projectedPoints[side.side];if(!p)continue;
    const dist=(p.x-pointer.x)**2+(p.y-pointer.y)**2;
    if(dist<best){best=dist;nearest=side;}
  }
  return nearest;
}
export function isDropInViewer391(x,y,rect,obscured=false){
  return !obscured&&Number.isFinite(x)&&Number.isFinite(y)&&rect&&rect.width>0&&rect.height>0&&
    x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom;
}
export function createAnatomyDrag391({THREE,scene,camera,canvas,invalidate=()=>{}}){
  const empty={start(){return true;},move(){},end(){},dispose(){},get active(){return false;},get side(){return null;},get previewCount(){return 0;},snapshot(){return null;}};
  if(!THREE?.Group||!THREE?.Vector3||!THREE?.Box3||!THREE?.Raycaster||!THREE?.Plane||!THREE?.Matrix4||!scene?.add)return empty;
  const group=new THREE.Group();group.name='Anatomy Lab 391 · anatomical drag';
  group.visible=false;group.renderOrder=9900;group.userData.anatomyLabPreview=true;scene.add(group);
  const raycaster=new THREE.Raycaster(),point=new THREE.Vector3(),plane=new THREE.Plane(),normal=new THREE.Vector3();
  const ndc=new THREE.Vector2();let candidates=[],selected=null,sourceMeshes=[],copies=[],center=null,active=false;
  function clearCopies(){
    for(const mesh of copies){group.remove(mesh);for(const mat of (Array.isArray(mesh.material)?mesh.material:[mesh.material]))mat?.dispose?.();}
    copies=[];sourceMeshes=[];group.visible=false;
  }
  function loadSide(candidate){
    if(!candidate||selected===candidate)return;
    clearCopies();selected=candidate;sourceMeshes=candidate.meshes;
    const box=new THREE.Box3();for(const mesh of sourceMeshes){mesh.updateWorldMatrix?.(true,false);box.expandByObject(mesh);}
    if(box.isEmpty())return;
    center=box.getCenter(new THREE.Vector3());
    const recenter=new THREE.Matrix4().makeTranslation(-center.x,-center.y,-center.z);
    for(const original of sourceMeshes){
      const copy=original.clone(false);
      // Geometry is shared read-only; all materials are clones (no source recoloring).
      copy.children?.slice().forEach(child=>copy.remove(child));
      copy.material=Array.isArray(original.material)?original.material.map(m=>m?.clone?.()):original.material?.clone?.();
      for(const mat of (Array.isArray(copy.material)?copy.material:[copy.material])){
        if(!mat)continue;mat.transparent=true;mat.opacity=.9;mat.depthTest=false;mat.depthWrite=false;
      }
      copy.matrixAutoUpdate=false;copy.matrix.copy(original.matrixWorld).premultiply(recenter);
      copy.visible=true;copy.frustumCulled=false;copy.renderOrder=9900;
      group.add(copy);copies.push(copy);
    }
    group.position.copy(center);group.quaternion.identity();group.scale.setScalar(1);
  }
  function projected(){
    const result={};for(const candidate of candidates){
      const box=new THREE.Box3();for(const mesh of candidate.meshes)box.expandByObject(mesh);
      if(!box.isEmpty()){
        const p=box.getCenter(new THREE.Vector3()).project(camera);
        result[candidate.side]={x:p.x,y:p.y};
      }
    }return result;
  }
  function move(ev){
    if(!active)return;
    const rect=canvas.getBoundingClientRect();
    const inside=rect.width>10&&rect.height>10&&ev.clientX>=rect.left&&ev.clientX<=rect.right&&ev.clientY>=rect.top&&ev.clientY<=rect.bottom;
    if(!inside){group.visible=false;invalidate();return;}
    ndc.set(((ev.clientX-rect.left)/rect.width)*2-1,1-((ev.clientY-rect.top)/rect.height)*2);
    const candidate=pickSide391(candidates,projected(),{x:ndc.x,y:ndc.y});
    if(candidate&&candidate!==selected)loadSide(candidate);
    if(!center||!copies.length){group.visible=false;return;}
    // A camera-facing plane through the actual anatomical location preserves
    // the source mesh's true world scale and rotation as the camera changes.
    camera.getWorldDirection(normal);plane.setFromNormalAndCoplanarPoint(normal,center);
    raycaster.setFromCamera(ndc,camera);
    if(!raycaster.ray.intersectPlane(plane,point)){group.visible=false;return;}
    group.position.copy(point);group.visible=true;invalidate();
  }
  function start(target,ev){
    end();candidates=anatomicalSides391(target);if(!candidates.length)return false;
    active=true;selected=null;center=null;loadSide(candidates[0]);move(ev);return true;
  }
  function end(){active=false;clearCopies();selected=null;center=null;candidates=[];invalidate();}
  function dispose(){end();scene.remove(group);}
  return {start,move,end,dispose,get active(){return active;},get side(){return selected?.side||null;},get previewCount(){return copies.length;},get group(){return group;},snapshot(){
    if(!active||!group.visible||!center||!sourceMeshes.length)return null;
    // Freeze the actual rendered copies before they are removed from the scene.
    // The scene/parent transform and matrixAutoUpdate=false on the copies make
    // a reconstructed source + translation less reliable than matrixWorld.
    group.updateWorldMatrix?.(true,true);
    const previewMeshes=copies.map(mesh=>({isMesh:true,geometry:mesh.geometry,matrixWorld:mesh.matrixWorld?.clone?.()}));
    return {sourceMeshes:[...sourceMeshes],translation:group.position.clone().sub(center),
      previewMeshes:previewMeshes.every(m=>m.geometry&&m.matrixWorld)?previewMeshes:null,side:selected?.side||null};
  }};
}
