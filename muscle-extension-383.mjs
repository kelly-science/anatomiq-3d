/** ANATOMIQ_MUSCLE_EXTENSION_383
 * Append-only BodyParts3D platysma and buccinator extension.
 * Four converted meshes are baked into the reference skeleton's coordinate
 * system at build time. Runtime registration uses tiny landmark JSON, not an
 * extra reference GLB, STL parser, or external network service.
 * BodyParts3D 3.0 (Database Center for Life Science), CC BY-SA 2.1 Japan.
 */
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {fitSimilarity} from './muscle-registration-383.mjs?rev=383';

const DEFINITIONS=Object.freeze([
  ['FMA45739','Right platysma','right','superficial muscles'],
  ['FMA45740','Left platysma','left','superficial muscles'],
  ['FMA46835','Right buccinator','right','deep muscles'],
  ['FMA46836','Left buccinator','left','deep muscles']
]);
const status=(value)=>{if(typeof window!=='undefined')window.__AnatomIQMuscleExtensionStatus={version:'2.2.164',...value};};

function key(name){
  return String(name||'').toLowerCase().normalize('NFKD')
    .replace(/\b(left|lft|lt)\b/g,'left').replace(/\b(right|rgt|rt)\b/g,'right')
    .replace(/[^a-z0-9]+/g,' ')
    .replace(/\b(bone|bones|skeletal|system|mesh|body|part)\b/g,'')
    .replace(/\s+/g,' ').trim();
}
function uniqueCenters(THREE,items){
  const map=new Map();
  for(const item of items){
    const name=key(item.name);if(name.length<4)continue;
    const center=item.mesh ? new THREE.Box3().setFromObject(item.mesh).getCenter(new THREE.Vector3()).toArray() : item.center;
    if(!Array.isArray(center)||center.length!==3||!center.every(Number.isFinite))continue;
    if(map.has(name))map.set(name,null);else map.set(name,center);
  }
  return new Map([...map].filter(([,center])=>center));
}
function asJSON(response,kind){
  if(!response.ok||/text\/html/i.test(response.headers.get('content-type')||''))throw Error(`${kind} missing (HTTP ${response.status}). Publish all 383 muscle extension files.`);
  return response.json();
}
/* ANATOMIQ_MUSCLE_COLOR_MATCH_384
 * The source ecorche muscle atlas may carry its red pigment in a texture.
 * Imported BodyParts3D STLs have no compatible atlas UVs. Sample existing
 * muscle UV colors once, then use the resulting opaque color with the same
 * material finish; never attach an unrelated source texture.
 */
function sourceMuscleCandidates384(scene){
  const choices=[];
  scene.traverse(object=>{
    if(!object?.isMesh || object.userData?.muscleExtension383) return;
    const layer=String(object.userData?.layer||'').toLowerCase();
    if(layer!=='superficial muscles' && layer!=='deep muscles')return;
    const mats=Array.isArray(object.material)?object.material:[object.material];
    const material=mats.find(m=>m?.color && m.isMeshStandardMaterial) || mats.find(m=>m?.color);
    if(!material)return;
    const name=String(object.userData?.name||object.name||'').toLowerCase();
    const priority=/masseter|sternocleidomastoid|temporalis|trapezius|zygomatic/.test(name)?0:1;
    choices.push({mesh:object,material,priority});
  });
  return choices.sort((a,b)=>a.priority-b.priority);
}
function sourceTextureColor384(THREE,mesh,material){
  const map=material.map,geometry=mesh.geometry,uv=geometry?.attributes?.uv;
  const image=map?.image || map?.source?.data;
  if(!map || !image || !uv || !Number.isFinite(uv.count) || uv.count<3 || typeof document==='undefined')return null;
  try{
    const width=Number(image.width),height=Number(image.height);
    if(!width||!height)return null;
    const canvas=document.createElement('canvas');
    canvas.width=Math.min(512,width);canvas.height=Math.min(512,height);
    const context=canvas.getContext('2d',{willReadFrequently:true});
    if(!context)return null;
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;
    const index=geometry.index,faces=Math.floor((index?index.count:uv.count)/3);
    const count=Math.min(faces,320);
    if(count<1)return null;
    const point=new THREE.Vector2();
    let sumR=0,sumG=0,sumB=0,samples=0;
    for(let j=0;j<count;j++){
      const triangle=Math.min(faces-1,Math.floor((j+0.5)*faces/count));
      const a=index?index.getX(triangle*3):triangle*3;
      const b=index?index.getX(triangle*3+1):triangle*3+1;
      const c=index?index.getX(triangle*3+2):triangle*3+2;
      if(Math.max(a,b,c)>=uv.count)continue;
      point.set((uv.getX(a)+uv.getX(b)+uv.getX(c))/3,
                (uv.getY(a)+uv.getY(b)+uv.getY(c))/3);
      if(!Number.isFinite(point.x)||!Number.isFinite(point.y))continue;
      if(typeof map.transformUv==='function')map.transformUv(point);
      else {point.x=((point.x%1)+1)%1;point.y=((point.y%1)+1)%1;point.y=map.flipY?1-point.y:point.y;}
      const x=Math.min(canvas.width-1,Math.max(0,Math.floor(point.x*canvas.width)));
      const y=Math.min(canvas.height-1,Math.max(0,Math.floor(point.y*canvas.height)));
      const off=(y*canvas.width+x)*4;
      const r=pixels[off],g=pixels[off+1],bl=pixels[off+2],alpha=pixels[off+3];
      // Exclude transparent, background, bone and dark atlas padding pixels.
      if(alpha<180 || r<40 || r<g*1.12 || r<bl*1.1 || r-g<14)continue;
      sumR+=r;sumG+=g;sumB+=bl;samples++;
    }
    if(samples<8)return null;
    const color=new THREE.Color().setRGB(sumR/(255*samples),sumG/(255*samples),sumB/(255*samples),THREE.SRGBColorSpace);
    if(material.color?.isColor)color.multiply(material.color);
    return color;
  }catch(error){
    // A browser may refuse canvas readback of a cross-origin atlas. It must
    // not prevent the anatomy model from loading or producing its questions.
    console.info('AnatomIQ muscle color: texture sampling unavailable; using safe base match.',String(error));
    return null;
  }
}
function matchMuscleMaterial384(THREE,scene){
  const candidates=sourceMuscleCandidates384(scene);
  const deepRed=new THREE.Color(0xa02f2b);
  for(const {mesh,material} of candidates){
    if(material.map){
      const sampled=sourceTextureColor384(THREE,mesh,material);
      if(sampled)return {color:sampled,roughness:material.roughness??0.48,method:'sampled-source-atlas'};
    }else if(material.color?.isColor && !material.vertexColors){
      return {color:material.color.clone(),roughness:material.roughness??0.48,method:'source-material'};
    }
  }
  return {color:deepRed,roughness:0.48,method:'matching-deep-red-fallback'};
}

/** Must run before catalog creation, but after the original Écorché root loads. */
export async function loadMuscleExtension383(THREE,scene,materials,applySurfaceFinish,surfaceMode){
  status({ready:false,stage:'loading'});
  const response=await fetch('./models/muscle-landmarks-383.json?rev=383',{cache:'no-cache'});
  const config=await asJSON(response,'Muscle landmark registry');
  if(config.version!==383 || !Array.isArray(config.landmarks)||config.landmarks.length<30 ||
     !Array.isArray(config.ids)||DEFINITIONS.some(([id])=>!config.ids.includes(id)))throw Error('Invalid 383 muscle landmark registry');
  const gltf=await new GLTFLoader().loadAsync('./models/muscle-extension-383.glb?rev=383');
  const byId=new Map();gltf.scene.traverse(obj=>{
    if(!obj.isMesh)return;
    const id=obj.userData?.sourceName;
    if(byId.has(id))throw Error('Duplicate muscle mesh ID: '+id);
    byId.set(id,obj);
  });
  if(byId.size!==4||DEFINITIONS.some(([id])=>!byId.has(id)))throw Error('Incorrect 383 GLB inventory; four named muscles required');
  const root=gltf.scene;root.name='AnatomIQ_Platysma_Buccinator_383';root.visible=false;
  // No atlas UV exists for the added BodyParts3D meshes. Use a single simple
  // shared muscle material; do not apply Écorché's source texture to them.
  const matchedMuscle384=matchMuscleMaterial384(THREE,scene); // ANATOMIQ_MUSCLE_COLOR_MATCH_384
  const muscleMaterial=new THREE.MeshStandardMaterial({color:matchedMuscle384.color,roughness:matchedMuscle384.roughness,metalness:0,side:THREE.DoubleSide});
  if(typeof window!=='undefined')window.__AnatomIQMuscleColorMatch={method:matchedMuscle384.method,color:'#'+matchedMuscle384.color.getHexString()};
  applySurfaceFinish(muscleMaterial,'muscular',surfaceMode);
  const entries=DEFINITIONS.map(([id,name,side,layer])=>{
    const mesh=byId.get(id);mesh.name=name;mesh.material=muscleMaterial;
    mesh.userData={...mesh.userData,sourceName:id,name,side,layer,tissue:'muscle',muscleExtension383:true};
    // New meshes are individually addressable and share existing pick/paint logic.
    materials.set(mesh,muscleMaterial);
    return {mesh,name,side,layer,tissue:'muscle',system:'muscular',skull:false,sourceName:id,extension383:true};
  });
  // A retry may reload the atlas within the same page. Never duplicate meshes.
  const previous=scene.getObjectByName('AnatomIQ_Platysma_Buccinator_383');
  if(previous)scene.remove(previous);
  scene.add(root);
  status({ready:false,stage:'awaiting skeletal registration',count:4});
  return {root,entries,landmarks:config.landmarks,registered:false};
}

/** Register after AnatomIQ's detailed skeleton upgrade completes. */
export function registerMuscleExtension383(THREE,extension,structures){
  if(!extension||extension.entries.length!==4)throw Error('Muscle extension not loaded');
  const source=uniqueCenters(THREE,extension.landmarks);
  const native=uniqueCenters(THREE,structures.filter(s=>s.system==='skeletal').map(s=>({name:s.name,mesh:s.mesh})));
  const matches=[];
  for(const [k,x] of source){const y=native.get(k);if(y)matches.push([x,y]);}
  if(matches.length<25)throw Error(`Only ${matches.length} matching bones; cannot safely register new muscles.`);
  const fit=fitSimilarity(matches);
  const targetSize=new THREE.Box3();
  for(const s of structures)if(s.system==='skeletal')targetSize.expandByObject(s.mesh);
  const span=targetSize.getSize(new THREE.Vector3()).length();
  if(!Number.isFinite(span)||span<0.05||fit.used<25||fit.rms>span*0.025){
    throw Error(`Muscle registration failed quality checks: ${fit.used}/${fit.total} bones, RMS=${fit.rms}.`);
  }
  extension.root.matrixAutoUpdate=false;
  extension.root.matrix.fromArray(fit.matrix);
  extension.root.matrixWorldNeedsUpdate=true;
  extension.root.updateMatrixWorld(true);
  extension.root.visible=true;
  extension.registered=true;
  const result={ready:true,stage:'registered',count:4,matchedBones:fit.used,totalMatches:fit.total,
    rms:fit.rms,scale:fit.scale,source:'BodyParts3D 3.0',license:'CC BY-SA 2.1 Japan'};
  status(result);
  return result;
}
