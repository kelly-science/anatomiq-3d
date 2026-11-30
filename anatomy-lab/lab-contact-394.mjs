/** Muscle Builder 394 — actual projected triangle contact, not proximity.
 * The drag plane is camera-facing (not a physical simulation), so use the
 * visible 2-D overlap of mesh surfaces at the frozen camera. No region radius.
 */
const EPS=1e-12;
function bounds394(poly){let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const p of poly){x0=Math.min(x0,p[0]);y0=Math.min(y0,p[1]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1]);}return [x0,y0,x1,y1];}
const intersects394=(a,b)=>a[0]<=b[2]+EPS&&a[2]>=b[0]-EPS&&a[1]<=b[3]+EPS&&a[3]>=b[1]-EPS;
function area394(p){let sum=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];sum+=a[0]*b[1]-a[1]*b[0];}return Math.abs(sum)*.5;}
/** SAT for convex polygons; also handles containment and edge-only overlap. */
export function polygonsTouch394(a,b){
  if(a.length<3||b.length<3||area394(a)<EPS||area394(b)<EPS||!intersects394(bounds394(a),bounds394(b)))return false;
  for(const p of [a,b])for(let i=0;i<p.length;i++){
    const u=p[i],v=p[(i+1)%p.length],nx=u[1]-v[1],ny=v[0]-u[0];if(Math.abs(nx)+Math.abs(ny)<EPS)continue;
    let amin=Infinity,amax=-Infinity,bmin=Infinity,bmax=-Infinity;
    for(const q of a){const t=q[0]*nx+q[1]*ny;amin=Math.min(amin,t);amax=Math.max(amax,t);}
    for(const q of b){const t=q[0]*nx+q[1]*ny;bmin=Math.min(bmin,t);bmax=Math.max(bmax,t);}
    if(amax<bmin-EPS||bmax<amin-EPS)return false;
  }
  return true;
}
// Clip in homogeneous coordinates before division when Three.js matrices
// are available. This keeps near-plane crossings from creating giant false hits.
function project394(mesh,THREE,camera,shift,region){
  const g=mesh?.geometry,a=g?.attributes?.position;
  if(!mesh?.isMesh||!a?.count||!mesh.matrixWorld)return null;
  mesh.updateWorldMatrix?.(true,false);
  const v=new THREE.Vector3(),v4=THREE.Vector4&&camera.projectionMatrix&&camera.matrixWorldInverse?new THREE.Vector4():null;
  const point=(i)=>{v.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld);if(shift)v.add(shift);
    if(v4){v4.set(v.x,v.y,v.z,1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);return [v4.x,v4.y,v4.z,v4.w];}
    v.project(camera);return [v.x,v.y,v.z,1];};
  // Conservative mesh-level reject using eight bounding-box corners only when all are in front of the near plane.
  if(region&&!g.boundingBox&&v4)g.computeBoundingBox?.();
  if(region&&g.boundingBox&&v4){const box=g.boundingBox,pts=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){v.set(x,y,z).applyMatrix4(mesh.matrixWorld);if(shift)v.add(shift);v4.set(v.x,v.y,v.z,1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);if(v4.w>0&&v4.z>=-v4.w)pts.push([v4.x/v4.w,v4.y/v4.w]);}
    if(pts.length===8&&!intersects394(bounds394(pts),region))return {points:[],count:0,index:null,start:0,end:0};}
  const points=Array.from({length:a.count},(_,i)=>point(i));
  const index=g.index;const count=index?.count??a.count;const start=Math.max(0,g.drawRange?.start||0),end=Math.min(count,start+(g.drawRange?.count??Infinity));
  return {points,count,index,start,end};
}
function homogeneous394(poly,depthSweep=false){
  // Held muscle is projected along the camera ray; no near/far depth gate.
  // Keep positive w and x/y clipping so behind-camera and offscreen geometry
  // cannot generate phantom contacts. Bone geometry retains the visible frustum.
  const planes=[p=>p[3]-1e-9,p=>p[3]+p[0],p=>p[3]-p[0],p=>p[3]+p[1],p=>p[3]-p[1]];
  if(!depthSweep)planes.push(p=>p[3]+p[2],p=>p[3]-p[2]);
  for(const distance of planes){
    const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=distance(a),db=distance(b);if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const t=da/(da-db);out.push(a.map((v,j)=>v+(b[j]-v)*t));}}poly=out;if(poly.length<3)return null;
  }
  const p=poly.map(q=>[q[0]/q[3],q[1]/q[3]]);return area394(p)>EPS?p:null;
}
function* faces394(data,depthSweep=false){if(!data)return;const {points,index,start,end}=data;
  for(let i=start;i+2<end;i+=3){const a=points[index?index.getX(i):i],b=points[index?index.getX(i+1):i+1],c=points[index?index.getX(i+2):i+2];if(!a||!b||!c||![a,b,c].every(p=>p.every(Number.isFinite)))continue;
    // Fast path for triangles already within the view volume.
    let p;if([a,b,c].every(q=>q[3]>0&&Math.abs(q[0])<=q[3]&&Math.abs(q[1])<=q[3]&&(depthSweep||Math.abs(q[2])<=q[3]))){p=[a,b,c].map(q=>[q[0]/q[3],q[1]/q[3]]);if(area394(p)<EPS)continue;}else p=homogeneous394([a,b,c],depthSweep);
    if(p)yield p;
  }
}
/** True if even one real projected triangle touches another. A spatial grid
 * limits exact pair checks; whole-bone bounds only reject impossible pairs. */
export function skeletonContact394(placement,bones,THREE,camera,{authoritativeBones=false,depthSweep=false}={}){
  if(!placement?.sourceMeshes?.length||!placement.translation||!THREE?.Vector3||!camera)return {supported:false,contact:false};
  camera.updateMatrixWorld?.(true);
  const held=[];let region=[Infinity,Infinity,-Infinity,-Infinity];
  const actual=placement.previewMeshes?.length?placement.previewMeshes:null;
  for(const mesh of actual||placement.sourceMeshes){const data=project394(mesh,THREE,camera,actual?null:placement.translation);if(!data)return {supported:false,contact:false};for(const p of faces394(data,depthSweep)){const box=bounds394(p);held.push({p,box});region=[Math.min(region[0],box[0]),Math.min(region[1],box[1]),Math.max(region[2],box[2]),Math.max(region[3],box[3])];}}
  if(!held.length)return {supported:!depthSweep,contact:false};
  const n=32,w=Math.max(1e-9,region[2]-region[0]),h=Math.max(1e-9,region[3]-region[1]),grid=new Map();
  const cell=(v,origin,size)=>Math.max(0,Math.min(n-1,Math.floor((v-origin)/size*n)));
  function* cells(box){for(let x=cell(box[0],region[0],w);x<=cell(box[2],region[0],w);x++)for(let y=cell(box[1],region[1],h);y<=cell(box[3],region[1],h);y++)yield y*n+x;}
  for(const item of held)for(const id of cells(item.box)){if(!grid.has(id))grid.set(id,[]);grid.get(id).push(item);}
  for(const mesh of bones||[]){if(!mesh?.isMesh||(!authoritativeBones&&mesh.visible===false))continue;const data=project394(mesh,THREE,camera,null,region);if(!data)continue;
    for(const p of faces394(data)){const box=bounds394(p);if(!intersects394(box,region))continue;const checked=new Set();for(const id of cells(box))for(const item of grid.get(id)||[]){if(checked.has(item))continue;checked.add(item);if(intersects394(box,item.box)&&polygonsTouch394(p,item.p))return {supported:true,contact:true};}}
  }
  return {supported:true,contact:false};
}

/** Independent Three.js ray sweep from actual triangle interiors. Each ray
 * originates at the camera and extends through the displayed muscle's screen
 * footprint. There is no pointer ray, bounding-box hit or proximity padding.
 * Limit this secondary check to 24 rays for blank-space drops. */
export function raySweep395(placement,bones,THREE,camera){
  if(!camera?.isCamera||!THREE?.Raycaster||!THREE.Vector2||!THREE.Vector3)return false;
  const meshes=placement?.previewMeshes?.length?placement.previewMeshes:placement?.sourceMeshes;
  if(!meshes?.length)return false;
  const shift=placement.previewMeshes?.length?null:placement.translation;
  const candidates=(bones||[]).filter(b=>b?.isMesh&&b.geometry?.attributes?.position?.count);
  if(!candidates.length)return false;
  const caster=new THREE.Raycaster(),ndc=new THREE.Vector2(),v=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
  if(caster.layers&&camera.layers)caster.layers.mask=camera.layers.mask;
  for(const bone of candidates)bone.updateWorldMatrix?.(true,false);
  let rays=0;
  const entries=meshes.map(mesh=>{const g=mesh.geometry,p=g?.attributes?.position,index=g?.index,start=Math.max(0,g?.drawRange?.start||0),end=Math.min(index?.count??p?.count??0,start+(g?.drawRange?.count??Infinity));return {mesh,p,index,start,count:Math.floor((end-start)/3)};}).filter(e=>e.p&&e.count>0&&e.mesh.matrixWorld);
  const total=entries.reduce((sum,e)=>sum+e.count,0);
  if(!total)return false;
  try{
    for(const {mesh,p,index,start,count} of entries){
      mesh.updateWorldMatrix?.(true,false);
      const n=Math.max(1,Math.round(24*count/total));
      for(let j=0;j<Math.min(count,n)&&rays<24;j++){
        const k=start+3*Math.min(count-1,Math.floor((j+.5)*count/n));
        a.fromBufferAttribute(p,index?index.getX(k):k).applyMatrix4(mesh.matrixWorld);
        b.fromBufferAttribute(p,index?index.getX(k+1):k+1).applyMatrix4(mesh.matrixWorld);
        c.fromBufferAttribute(p,index?index.getX(k+2):k+2).applyMatrix4(mesh.matrixWorld);
        if(shift){a.add(shift);b.add(shift);c.add(shift);}
        // Project each corner first: the screen-space centroid is guaranteed
        // inside the triangle, including perspective views.
        a.project(camera);b.project(camera);c.project(camera);
        if(![a,b,c].every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y)&&Number.isFinite(q.z)&&q.z>=-1&&q.z<=1))continue;
        const x=(a.x+b.x+c.x)/3,y=(a.y+b.y+c.y)/3;
        if(Math.abs(x)>1||Math.abs(y)>1)continue;
        ndc.set(x,y);caster.setFromCamera(ndc,camera);rays++;
        if(caster.intersectObjects(candidates,false).some(hit=>{
          if(!hit.point)return false;
          v.copy(hit.point).project(camera);
          return Number.isFinite(v.z)&&v.z>=-1&&v.z<=1;
        }))return true;
      }
    }
  }catch(err){console.debug('Anatomy Lab ray sweep unavailable:',err);}
  return false;
}
/** 395: drop through the view plane, using the actual displayed held mesh and
 * Lab-authorized bones rather than temporary native visibility flags. */
export function skeletonDrop395(placement,bones,THREE,camera){
  const result=skeletonContact394(placement,bones,THREE,camera,{authoritativeBones:true,depthSweep:true});
  if(!result.contact&&raySweep395(placement,bones,THREE,camera))return {supported:true,contact:true,method:'ray-sweep'};
  return result;
}
