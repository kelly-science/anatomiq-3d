/** Pass 413A: model-scoped identity, versioned manifests and chapter planning.
 * Legacy v1/v2 projects remain unchanged. The v3 contract is development-only
 * until the renderer and publishing paths support independent scenes.
 */
import {hashForStructures,makeVisibilityBits,validateScene,validatePermissions,MAX_CHAPTERS} from './scene-codec.js';
import {chapterAssets,offlineLessonFiles} from './scene-assets.js';
export const BODY_MODEL_ID='full-body';
export const MODEL_PROJECT_VERSION=3;
const slug=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9-]{0,63}$/.test(s);
const text=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const record=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const vector=x=>Array.isArray(x)&&x.length===3&&x.every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<1e7);
const exact=(x,keys)=>record(x)&&Object.keys(x).every(k=>keys.includes(k));
const copy=x=>structuredClone(x);
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
const fail=msg=>{throw new Error(msg);};
const checkSize=x=>{if(new TextEncoder().encode(JSON.stringify(x)).length>160000)fail('Model project exceeds size limit.');};
const idKey=(id,revision)=>`${id}@${revision}`;

/** Import an independently authored catalog, without changing full-body indices.
 * Each geometry file must use model-local meters, +Y superior, +Z anterior,
 * +X anatomical left. Mesh names and structure order are part of identity.
 * Never mutate or reuse an existing published revision for different geometry.
 */
export function validateIndependentManifest(input){
  if(!exact(input,['v','id','revision','title','system','frame','assets','structures'])||input.v!==1||!slug(input.id)||input.id===BODY_MODEL_ID||!slug(input.revision)||!text(input.title,90)||!slug(input.system))fail('Invalid independent model manifest.');
  const {id,revision,frame,assets,structures}=input;
  if(!exact(frame,['units','axes','center','radius'])||frame.units!=='m'||frame.axes!=='x-left-y-superior-z-anterior'||!vector(frame.center)||typeof frame.radius!=='number'||!Number.isFinite(frame.radius)||frame.radius<=0||frame.radius>1000)fail('Invalid model-local coordinate frame.');
  const prefix=`models/independent/${id}/${revision}/`;
  const pathOK=(p,ext)=>typeof p==='string'&&p.startsWith(prefix)&&p.slice(prefix.length).length<=100&&new RegExp(`^[a-zA-Z0-9_-]+\\.${ext}$`).test(p.slice(prefix.length));
  if(!exact(assets,['standard','detailed','metadata'])||!pathOK(assets.standard,'glb')||!pathOK(assets.metadata,'json')||(assets.detailed!==undefined&&(!pathOK(assets.detailed,'glb')||assets.detailed===assets.standard)))fail('Independent assets must use revision-scoped local paths.');
  if(!Array.isArray(structures)||structures.length<1||structures.length>2000)fail('Invalid independent structure count.');
  const ids=new Set(),meshes=new Set();
  const entries=structures.map((s,index)=>{
    if(!exact(s,['id','name','meshName','side','tissue','group'])||!slug(s.id)||!text(s.name,120)||!text(s.meshName,200)||!['left','right','midline','bilateral','unspecified'].includes(s.side)||!slug(s.tissue)||!slug(s.group)||ids.has(s.id)||meshes.has(s.meshName))fail('Invalid or duplicate independent structure identity.');
    ids.add(s.id);meshes.add(s.meshName);
    return {index,id:s.id,name:s.name,meshName:s.meshName,side:s.side,tissue:s.tissue,group:s.group};
  });
  // Canonical order of fields, including the coordinate frame and asset paths.
  const normalized={v:1,id,revision,title:input.title,system:input.system,frame:{units:frame.units,axes:frame.axes,center:[...frame.center],radius:frame.radius},assets:{standard:assets.standard,metadata:assets.metadata,...(assets.detailed?{detailed:assets.detailed}:{})},structures:entries};
  const fingerprint=hashForStructures([JSON.stringify(normalized)]);
  return freeze({...normalized,kind:'independent',count:entries.length,fingerprint});
}
const reference=m=>({id:m.id,revision:m.revision,fingerprint:m.fingerprint});
const sceneKeys=['v','t','n','f','b','lm','x','te','ca','cam','labels','pc','fa','sd'];
function validateIndependentScene(scene,model){
  if(!exact(scene,sceneKeys)||scene.v!==3||scene.n!==model.count||scene.f!==model.fingerprint)fail('Independent scene does not match its model revision and catalog.');
  // Reuse established validation for all model-local index and annotation fields.
  // This temporary adapter is never serialized or passed to the legacy renderer.
  validateScene({...scene,v:1,m:'systems',sb:false,dm:false,sm:false});
  if(scene.labels.some(l=>l.mg!==undefined))fail('Full-body muscle group labels are not supported on independent models.');
  return scene;
}
export function createAnatomyModelLibrary({bodyRegistry}={}){
  const models=new Map();
  const body=bodyRegistry?freeze({id:BODY_MODEL_ID,revision:'legacy',kind:'body',title:'Full-body anatomy',count:bodyRegistry.count,fingerprint:bodyRegistry.fingerprint}):null;
  if(body)models.set(idKey(body.id,body.revision),body);
  function register(manifest){
    const model=validateIndependentManifest(manifest),key=idKey(model.id,model.revision),old=models.get(key);
    if(old){if(JSON.stringify(old)!==JSON.stringify(model))fail('Model revision already registered with different identity.');return old;}
    models.set(key,model);return model;
  }
  function resolve(ref){
    if(!exact(ref,['id','revision','fingerprint'])||!slug(ref.id)||!slug(ref.revision)||!text(ref.fingerprint,16))fail('Invalid model reference.');
    const model=models.get(idKey(ref.id,ref.revision));
    if(!model||model.fingerprint!==ref.fingerprint)fail('Unknown model revision or catalog fingerprint.');
    return model;
  }
  function modelRef(id,revision){const m=models.get(idKey(id,revision));if(!m)fail('Unknown model revision.');return reference(m);}
  function resolveStructure(ref,index){
    const m=resolve(ref);if(!Number.isSafeInteger(index)||index<0||index>=m.count)fail('Invalid model-local structure index.');
    return {...reference(m),index,structure:copy(m.kind==='body'?bodyRegistry.at(index):m.structures[index])};
  }
  function prepareChapter(chapter){
    if(!exact(chapter,['model','scene']))fail('Invalid model chapter.');
    const m=resolve(chapter.model);
    const scene=m.kind==='body'?bodyRegistry.prepareScene(chapter.scene):validateIndependentScene(chapter.scene,m);
    return {model:reference(m),scene:copy(scene)};
  }
  function prepareProject(project){
    if(project?.v===1||project?.v===2){if(!bodyRegistry)fail('Full-body registry is not available.');return bodyRegistry.prepareProject(project);}
    if(!exact(project,['v','t','start','chapters','sp'])||project.v!==MODEL_PROJECT_VERSION||!text(project.t,90)||!Array.isArray(project.chapters)||project.chapters.length<1||project.chapters.length>MAX_CHAPTERS||!Number.isInteger(project.start)||project.start<0||project.start>=project.chapters.length)fail('Invalid model project; Guided and Practical settings are not yet supported for v3.');
    if(project.sp!==undefined)validatePermissions(project.sp);
    checkSize(project);
    const chapters=project.chapters.map(prepareChapter);
    if(chapters.reduce((n,c)=>n+c.scene.labels.length,0)>240)fail('Maximum 240 annotations across all chapters.');
    const result={...copy(project),chapters};checkSize(result);return result;
  }
  function createChapter(ref,title,{visible,cam}={}){
    const m=resolve(ref);if(m.kind!=='independent')fail('Use the existing Studio to create full-body chapters.');
    const ids=visible??m.structures.map(s=>s.index);
    if(!Array.isArray(ids)||ids.some(i=>!Number.isSafeInteger(i)||i<0||i>=m.count))fail('Invalid visible structure index.');
    const set=new Set(ids),[x,y,z]=m.frame.center;
    return prepareChapter({model:reference(m),scene:{v:3,t:title,n:m.count,f:m.fingerprint,b:makeVisibilityBits(m.structures.map(s=>set.has(s.index))),lm:'shown',x:true,te:true,ca:true,cam:cam??[x,y,z+m.frame.radius*3,x,y,z],labels:[]}});
  }
  function planChapter(chapter,{quality='standard',bodyOptions={}}={}){
    const c=prepareChapter(chapter),m=resolve(c.model);
    if(!['standard','detailed'].includes(quality))fail('Invalid model geometry quality.');
    if(m.kind==='body')return {model:reference(m),requiresBody:true,bodyAssets:chapterAssets(c.scene),files:offlineLessonFiles(c.scene,bodyOptions)};
    return {model:reference(m),requiresBody:false,bodyAssets:null,files:[m.assets.metadata,quality==='detailed'?(m.assets.detailed??m.assets.standard):m.assets.standard]};
  }
  function planProject(project,options={}){
    const prepared=prepareProject(project),chapters=prepared.v===3?prepared.chapters:(prepared.v===1?[prepared]:prepared.chapters).map(scene=>({model:reference(body),scene}));
    const plans=chapters.map(c=>planChapter(c,options));
    return {start:prepared.v===1?0:prepared.start,chapters:plans,requiresBody:plans.some(p=>p.requiresBody),files:[...new Set(plans.flatMap(p=>p.files))]};
  }
  function verifyMeshes(ref,names){
    const m=resolve(ref);if(m.kind!=='independent')fail('Use the existing full-body geometry loader.');
    if(!Array.isArray(names)||names.length!==m.count||new Set(names).size!==names.length||m.structures.some(s=>!names.includes(s.meshName)))fail('Model geometry does not match registered mesh identities.');
    return true;
  }
  return Object.freeze({register,modelRef,resolve,resolveStructure,prepareChapter,prepareProject,createChapter,planChapter,planProject,verifyMeshes,list:()=>Array.from(models.values()),verifyLegacyProject:project=>{if(!bodyRegistry)fail('Full-body registry is not available.');return bodyRegistry.verifyProject(project);}});
}
