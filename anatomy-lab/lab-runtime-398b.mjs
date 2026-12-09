/** Dedicated Muscle Builder runtime. No Studio DOM, app.js, guided or practical initialization. */
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {collectNativeAnatomy} from '../base-anatomy-catalog.mjs?rev=398b';
import {resolveLabRoute,resolveLabProject,readLabMetadata,resolveLabCatalog,selectLabChapter,chapterMusclePredicate,labNavAction} from './lab-runtime-core-398b.mjs?rev=402';
import {resolveMuscleGroups} from '../muscle-groups-270.mjs?rev=270-native-muscles-local';
import {applyApprovedFacialAlignment} from '../facial-muscle-alignment-271.mjs?rev=271-facial-pose';
import {createTriquetrumEntries} from '../triquetrum-extension.mjs?rev=245';
import {loadMuscleExtension383,registerMuscleExtension383} from '../muscle-extension-383.mjs?rev=384';
import {installSkeletalGeometryUpgrade} from '../skeletal-geometry-265.mjs?rev=268b';
import {installVertebraPilot} from '../vertebra-detail-264.mjs?rev=264';
import {createBoneAppearanceController,normalizeBoneAppearance,BONE_APPEARANCE_STORAGE_KEY} from '../bone-appearance.js?rev=natural-bone-approved-detail-v1-265b';
import {applySurfaceFinish,finishSourceAnatomy,installSurfaceLighting,normalizeSurfaceMode} from '../surface-lighting.js';
import {resolveRenderProfile,cappedPixelRatio} from '../render-performance.js';
import {createDynamicShadows,configureAnatomyShadows,normalizeShadowMode} from '../dynamic-shadows.js';
import {startLab386} from './lab.mjs?rev=398b';
const deviceStore={getItem(key){try{return localStorage.getItem(key);}catch{return null;}},setItem(key,value){try{localStorage.setItem(key,value);}catch{}}};
const preference=(key,defaultValue)=>{try{return localStorage.getItem(key)??defaultValue;}catch{return defaultValue;}};
const update=message=>window.__AnatomIQLabBoot396r8.update(message);
function paintMaterial(material,hex,fade){
 const one=m=>{const copy=m.clone();if(hex){copy.color?.set(hex);if('map'in copy)copy.map=null;if('vertexColors'in copy)copy.vertexColors=false;copy.emissive?.set('#000000');if('emissiveMap'in copy)copy.emissiveMap=null;}
 if(fade){copy.transparent=true;copy.opacity=Math.min(Number(copy.opacity??1),.26);copy.depthWrite=false;}copy.needsUpdate=true;return copy;};
 return Array.isArray(material)?material.map(one):one(material);
}
async function loadBase(){
 let last;
 for(const url of ['./models/ecorche.glb','https://cdn.jsdelivr.net/gh/Charleeh/ecorche@main/model/ecorche.glb','https://charleeh.github.io/ecorche/model/ecorche.glb']){
  try{return (await new GLTFLoader().loadAsync(url)).scene;}catch(e){last=e;globalThis.AnatomIQDiagnostics404?.record('base-model-source-failed');console.warn('[Muscle Builder] Model source unavailable:',url,e);}
 }
 throw last||Error('The anatomy model could not load.');
}
export async function startStandaloneLab(){
 const route=resolveLabRoute(location.href);window.__AnatomIQRoute397=route;
 // Resolve and validate school lesson before any geometry is fetched.
 update(route.schoolLab?'Checking published lesson…':'Reading saved Studio chapter…');
 const project=await resolveLabProject(location.href,route,{storage:route.schoolLab?null:localStorage});globalThis.AnatomIQDiagnostics404?.record('lab-lesson-resolved');
 update('Loading skeletal and muscular anatomy…');
 const [root,metadata]=await Promise.all([loadBase(),project?readLabMetadata():Promise.resolve([])]);globalThis.AnatomIQDiagnostics404?.record('lab-model-ready');
 const scene=new THREE.Scene(),materials=new Map();scene.add(root);
 const camera=new THREE.PerspectiveCamera(38,1,.001,60);camera.position.set(0,1.7,.85);
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
 renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
 const profile=resolveRenderProfile(preference('anatomy-studio-render-quality-v1','auto'),navigator);
 renderer.setPixelRatio(cappedPixelRatio(devicePixelRatio,profile.dprCap));
 document.getElementById('canvas-container').append(renderer.domElement);
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.12;controls.enablePan=true;controls.minDistance=.035;controls.maxDistance=9;controls.zoomSpeed=.9;controls.target.set(0,1.6,0);
 const surfaceMode=normalizeSurfaceMode(preference('anatomiq-surface-lighting-v1','studio'));
 const lights=installSurfaceLighting(THREE,scene,renderer,surfaceMode);
 const shadows=createDynamicShadows(THREE,renderer,lights.key,{mode:normalizeShadowMode(preference('anatomiq-dynamic-shadows-v1','on')),quality:profile.effective});
 let frame=0,drawFrames=0,updating=false,stopped=false;
 function invalidate(frames=4){if(stopped)return;shadows.markDirty();drawFrames=Math.max(drawFrames,frames);if(!document.hidden&&!frame)frame=requestAnimationFrame(draw);}
 function draw(){frame=0;if(stopped||document.hidden)return;updating=true;let moved;try{moved=controls.update();}finally{updating=false;}shadows.update(camera,controls.target,moved);renderer.render(scene,camera);drawFrames=Math.max(0,drawFrames-1);if((moved||drawFrames)&&!frame)frame=requestAnimationFrame(draw);}
 controls.addEventListener('change',()=>{if(!updating)invalidate();});
 const onVisible=()=>{if(!document.hidden)invalidate();};document.addEventListener('visibilitychange',onVisible);
 const cleanup=()=>{stopped=true;if(frame)cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',onVisible);controls.dispose();renderer.dispose();};
 // Lab owns interaction cleanup; dispose renderer after its pagehide callback.
 window.addEventListener('pagehide',()=>queueMicrotask(cleanup),{once:true});
 try{
  finishSourceAnatomy(root,surfaceMode);try{applyApprovedFacialAlignment(root,THREE);}catch(e){console.warn('[Muscle Builder] Facial alignment unavailable:',e);}
  const boneAppearance=createBoneAppearanceController(root,THREE,normalizeBoneAppearance(preference(BONE_APPEARANCE_STORAGE_KEY,'natural')));
  const {found,eyeStructures}=collectNativeAnatomy(root,materials);
  const triResponse=await fetch('./models/triquetrum-extension.json?rev=245',{cache:'no-cache'});if(!triResponse.ok)throw Error('Missing approved triquetrum geometry.');
  const triquetra=createTriquetrumEntries(THREE,scene,await triResponse.json(),applySurfaceFinish,surfaceMode,boneAppearance,materials);
  const extension=await loadMuscleExtension383(THREE,scene,materials,applySurfaceFinish,surfaceMode);
  const catalog=resolveLabCatalog([...found,...eyeStructures,...triquetra,...extension.entries],metadata,project);
  if(catalog.legacyCount<100||catalog.baseCount-catalog.legacyCount<250||catalog.structures.filter(s=>s.skull).length<12)throw Error('The model is missing expected skeletal or muscular structures.');
  // Keep catalog indices for saved chapter masks, but pass only actual renderable meshes to Lab.
  const structures=catalog.structures.filter(s=>!s.mesh.userData?.deferredAsset);
  const chapter=selectLabChapter(project,route,catalog),visible=chapterMusclePredicate(chapter);
  const groups=resolveMuscleGroups(structures);
  update('Applying approved skeletal detail and muscle registration…');
  const pilot=installVertebraPilot(structures,THREE,{invalidate,teacherMode:false,storage:deviceStore});
  const detail=installSkeletalGeometryUpgrade(structures,THREE,{invalidate,teacherMode:false,storage:deviceStore,pilot,boneAppearanceController:boneAppearance,materials,renderer});
  const detailed=await detail.apply('detailed');if(!detailed||detail.status.skullError){globalThis.AnatomIQDiagnostics404?.record('model-fallback');console.warn('[Muscle Builder] Using existing compatible skeletal fallback:',detail.status.error||detail.status.skullError);}
  registerMuscleExtension383(THREE,extension,structures);
  const paint=new Map(chapter?.pc||[]),fade=new Set(chapter?.fa||[]);
  for(const s of structures){if(paint.has(s.index)||fade.has(s.index))s.mesh.material=paintMaterial(s.mesh.material,paint.get(s.index),fade.has(s.index));}
  configureAnatomyShadows(scene,shadows.profile.enabled);
  function navigate(action){const nav=labNavAction(action);if(!nav)return false;const distance=camera.position.distanceTo(controls.target);if(nav.direction)camera.position.copy(controls.target).addScaledVector(new THREE.Vector3(...nav.direction),distance);else camera.position.sub(controls.target).multiplyScalar(nav.factor).add(controls.target);controls.update();invalidate();return true;}
  globalThis.AnatomIQDiagnostics404?.record('lab-tray-start');if(route.schoolLab)globalThis.AnatomIQDiagnostics404?.record('lab-school-waiting');update(route.schoolLab?'Preparing tray and verifying school assignment…':'Preparing muscle tray…');
  window.__AnatomIQLabRuntime398b={catalogCount:catalog.structures.length,fingerprint:catalog.fullFingerprint,chapter:chapter?.t??null,school:route.schoolLab};
  let timer;
  try{await new Promise((resolve,reject)=>{
   timer=setTimeout(()=>reject(Error('Muscle Builder did not finish initializing. Reopen the assignment and retry.')),90000);
   startLab386({THREE,scene,structures,camera,controls,renderer,getMuscleGroups:()=>groups,isChapterVisible:visible,chapterName:()=>chapter?.t||'Current chapter',invalidate,onNavigate:navigate,onLaunchReady:resolve,onLaunchError:reject});
   if(!document.getElementById('anatlab-local-386'))reject(Error('The muscle tray could not initialize.'));
  });}finally{clearTimeout(timer);}
  if(route.schoolLab)globalThis.AnatomIQDiagnostics404?.record('lab-school-ready');globalThis.AnatomIQDiagnostics404?.record('lab-ready');window.__AnatomIQLabBoot396r8.ready();invalidate();
 }catch(error){cleanup();throw error;}
}
