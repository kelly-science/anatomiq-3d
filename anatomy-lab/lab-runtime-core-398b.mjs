/** Muscle Builder route and saved scene scope; no DOM, renderer or Studio state. */
import {validateProject,decodeScene,readVisibilityBits} from '../scene-codec.js';
import {catalogAnatomy,sceneModelCompatible,upgradeLegacyScene} from '../structure-layout.js';
import {effectiveSystemLayers} from '../system-layers.js';
import {parsePublicReference,fetchPublicLesson} from '../lesson-publishing.js?rev=396r9';
import {digestiveMeshEntries} from '../digestive-model.js';
import {detailStructureEntries} from '../digestive-detail.js';
import {cardiovascularEntries} from '../cardiovascular-model.js';
import {respiratoryEntries} from '../respiratory-model.js';
import {nervousEntries} from '../nervous-model.js';
import {urinaryEntries} from '../urinary-model.js';
import {lymphaticEntries} from '../lymphatic-model.js';
import {connectiveEntries} from '../connective-model.js?rev=cartilage-20261025';
import {LEGACY_DIGESTIVE_MESH_NAMES} from '../scene-assets.js';
const HOSTS=['localhost','127.0.0.1','kelly-science.github.io'];
export function resolveLabRoute(url){
 const u=new URL(url),q=u.searchParams,student=/^#(?:lesson|scene)=/.test(u.hash),school=q.get('labSchool')==='1';
 if(!HOSTS.includes(u.hostname)||q.get('anatomyLab')!=='1'||student!==school)throw Error('Invalid Muscle Builder link. Reopen the activity from your teacher or school portal.');
 return Object.freeze({kind:school?'school-lab':'lab-preview',schoolLab:school,labPreview:!school,teacher:!school,labHost:true,startRuntime:true});
}
export async function resolveLabProject(url,route,{storage,fetchLesson=fetchPublicLesson,decode=decodeScene}={}){
 const u=new URL(url);
 if(route.schoolLab){
  const project=u.hash.startsWith('#lesson=')?(await fetchLesson(parsePublicReference(u.hash),{student:true})).project:await decode(u.hash.slice('#scene='.length));
  return validateProject(project);
 }
 const draft=storage.getItem('anatomy-studio-project-v2')||storage.getItem('anatomy-studio-project-v1');
 return draft?validateProject(JSON.parse(draft)):null;
}
// All non-Lab structures are represented only by manifest metadata for exact index
// verification. The 1.2 organ atlas has two observed layouts: the deferred 3-ID
// legacy prefix, and the actual shipped 5-mesh atlas (three intestine segments).
// Try both only if the saved fingerprint proves the complete catalog matches.
export const LEGACY_ORGAN_VARIANTS=Object.freeze([
 ['liver__FMA7197','stomach__FMA7148','intestines__FMA7206','intestines__FMA7207','intestines__FMA7208'],
 LEGACY_DIGESTIVE_MESH_NAMES,[]
]);
const SOURCES=[['digestive-structures.json',detailStructureEntries],['cardiovascular-structures.json',cardiovascularEntries],['respiratory-structures.json',respiratoryEntries],['nervous-structures.json',nervousEntries],['urinary-structures.json',urinaryEntries],['lymphatic-structures.json',lymphaticEntries],['connective-structures.json?rev=2211',connectiveEntries]];
function virtualRoot(names){return {traverse(fn){for(const name of names)fn({name,isMesh:true,visible:false,userData:{deferredAsset:true}});}};}
export async function readLabMetadata(fetchFn=fetch){
 const results=await Promise.all(SOURCES.map(async([path,convert])=>{
  try{const res=await fetchFn('./models/'+path);if(!res.ok||/text\/html/i.test(res.headers.get('content-type')||''))return [];const data=await res.json();return convert(virtualRoot(data.structures.map(s=>s.id)),data);}
  catch(e){console.warn('[Muscle Builder] Optional catalog unavailable:',path,e?.message||e);return [];}
 }));
 return results.flat();
}
function compatible(scene,c){return sceneModelCompatible(scene,c.structures.length,c.fullFingerprint,c.legacyCount,c.legacyFingerprint,c.baseCount,c.baseFingerprint,c.previousCount,c.previousFingerprint,c.preCardioCount,c.preCardioFingerprint,c.originalCardioCount,c.originalCardioFingerprint,c.structures);}
export function resolveLabCatalog(real,metadata,project){
 const chapters=project?(project.v===1?[project]:project.chapters):[];
 for(const names of LEGACY_ORGAN_VARIANTS){
  const legacy=names.length?digestiveMeshEntries(virtualRoot(names)):[];
  const c=catalogAnatomy([...real,...legacy,...metadata]);
  if(chapters.every(ch=>compatible(ch,c))){c.structures.forEach((s,index)=>s.index=index);return c;}
 }
 throw Error('This lesson uses a different anatomical structure catalog. Open a matching AnatomIQ version or ask your teacher to republish. No structure IDs were remapped.');
}
export function selectLabChapter(project,route,catalog){
 if(!project)return null;
 // Existing Studio preview restores project.start; student lessons start at chapter 1.
 const chapter=project.v===1?project:project.chapters[route.schoolLab?0:project.start];
 if(!compatible(chapter,catalog))throw Error('Incompatible Muscle Builder chapter catalog.');
 return upgradeLegacyScene(chapter,catalog.structures.length,catalog.fullFingerprint);
}
export function chapterMusclePredicate(chapter){
 if(!chapter)return ()=>false; // New Studio drafts default to Skull.
 const layers=effectiveSystemLayers(chapter.m,{skeletal:chapter.sb??true,deep:chapter.dm??false,superficial:chapter.sm??true,digestive:chapter.dg??false});
 const bits=readVisibilityBits(chapter.b,chapter.n);
 return s=>s.system==='muscular'&&!s.mesh?.userData?.deferredAsset&&!!bits[s.index]&&(s.layer==='deep muscles'?layers.deep:layers.superficial);
}
export function labNavAction(action){
 return ({front:{direction:[0,0,1]},back:{direction:[0,0,-1]},left:{direction:[-1,0,0]},right:{direction:[1,0,0]},'zoom-in':{factor:.82},'zoom-out':{factor:1.22}})[action]||null;
}
