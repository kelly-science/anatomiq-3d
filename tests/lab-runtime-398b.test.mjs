import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createStructureRegistry} from '../structure-registry-402.mjs';
import {collectNativeAnatomy} from '../base-anatomy-catalog.mjs';
import {resolveLabRoute,resolveLabProject,readLabMetadata,resolveLabCatalog,selectLabChapter,chapterMusclePredicate,labNavAction} from '../anatomy-lab/lab-runtime-core-398b.mjs';
import {resolveMuscleGroups} from '../muscle-groups-270.mjs';
import {buildMuscleTargets} from '../anatomy-lab/lab-core.mjs';
import {createLabNavigation390} from '../anatomy-lab/lab-navigation-390.mjs';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const fixture=()=>JSON.parse(read('tests/fixtures/adv-muscular-system-396.json'));
const origin='https://kelly-science.github.io/anatomiq-3d/';
const preview=origin+'muscle-builder-play.html?anatomyLab=1&labReturn=setup';
const school=origin+'muscle-builder-play.html?anatomyLab=1&labSchool=1#lesson=kelly-science/anatomiq-3d/example@main';
function actualInventory(){
 const entries=JSON.parse(read('tests/fixtures/native-mesh-inventory-398b.json')).map(([name,n,layer,side,tissue])=>({name,isMesh:true,material:{},userData:{name:n,layer,side,tissue},visible:true}));
 const {found,eyeStructures}=collectNativeAnatomy({traverse(fn){entries.forEach(fn);}},new Map());
 const triquetra=['left','right'].map(side=>({name:side[0].toUpperCase()+side.slice(1)+' triquetrum',side,tissue:'bone',system:'skeletal',layer:'triquetrum-extension',sourceName:side==='left'?'FJ3285':'FJ3390',mesh:{name:side[0].toUpperCase()+side.slice(1)+'_triquetrum',isMesh:true,userData:{}}}));
 const extension=[['FMA45739','Right platysma','right','superficial muscles'],['FMA45740','Left platysma','left','superficial muscles'],['FMA46835','Right buccinator','right','deep muscles'],['FMA46836','Left buccinator','left','deep muscles']].map(([sourceName,name,side,layer])=>({name,sourceName,side,layer,tissue:'muscle',system:'muscular',extension383:true,mesh:{name,isMesh:true,userData:{}}}));
 return [...found,...eyeStructures,...triquetra,...extension];
}
async function manifestOnly(){const paths=[];const entries=await readLabMetadata(async path=>{paths.push(path);return new Response(read(path.slice(2).split('?')[0]),{headers:{'content-type':'application/json'}});});return {entries,paths};}
test('standalone route accepts existing school and preview flags, rejects untrusted and malformed entries',()=>{
 assert.equal(resolveLabRoute(preview).labPreview,true);assert.equal(resolveLabRoute(school).schoolLab,true);assert.equal(resolveLabRoute(school).teacher,false);
 for(const url of [origin+'muscle-builder-play.html',preview+'#lesson=ref',origin+'muscle-builder-play.html?anatomyLab=1&labSchool=1',school.replace('kelly-science.github.io','example.org')])assert.throws(()=>resolveLabRoute(url),/Invalid Muscle Builder/);
});
test('school project uses existing student publication service without reading local teacher storage',async()=>{
 let called=0;const p=fixture();const project=await resolveLabProject(school,resolveLabRoute(school),{storage:{getItem(){throw Error('teacher state accessed');}},fetchLesson:async(ref,opts)=>{called++;assert.equal(opts.student,true);assert.equal(ref.slug,'example');return {project:p};}});
 assert.equal(called,1);assert.equal(project.t,p.t);
 await assert.rejects(resolveLabProject(school.replace('example@main','bad'),resolveLabRoute(school),{fetchLesson:async()=>{throw Error('must not fetch');}}),/Invalid live lesson/);
});
test('preview reads saved draft without writing; absent draft remains empty',async()=>{
 const p=fixture(),storage={getItem:k=>k.endsWith('v2')?JSON.stringify(p):null,setItem(){throw Error('unexpected write');}};
 assert.equal((await resolveLabProject(preview,resolveLabRoute(preview),{storage})).t,p.t);
 assert.equal(await resolveLabProject(preview,resolveLabRoute(preview),{storage:{getItem:()=>null}}),null);
});
test('real source inventory reproduces the 1484-entry published fingerprint using metadata only',async()=>{
 const {entries,paths}=await manifestOnly();assert.equal(paths.length,7);assert.ok(paths.every(p=>p.includes('.json')&&!p.includes('.glb')));
 const catalog=resolveLabCatalog(actualInventory(),entries,fixture());assert.equal(catalog.structures.length,1484);assert.equal(catalog.fullFingerprint,'bghen3');
 const registry=createStructureRegistry(catalog),p=fixture();assert.deepEqual(registry.prepareProject(p),p);assert.deepEqual(p.chapters[0].labels.map(l=>registry.at(l.s).id),[382,538,276,277]);assert.equal(registry.at(1480).name,'Right platysma');
 assert.equal(catalog.structures[1480].name,'Right platysma');assert.equal(catalog.structures[1483].name,'Left buccinator');assert.equal(catalog.structures.filter(s=>s.mesh.userData.deferredAsset).length,844);
});
test('chapter scope uses exact saved visibility, groups, and chapter start policy',async()=>{
 const p=fixture(),{entries}=await manifestOnly();p.start=1;const c=resolveLabCatalog(actualInventory(),entries,p);
 const previewChapter=selectLabChapter(p,resolveLabRoute(preview),c),schoolChapter=selectLabChapter(p,resolveLabRoute(school),c);
 assert.equal(previewChapter.t,p.chapters[1].t);assert.equal(schoolChapter.t,p.chapters[0].t);
 const real=c.structures.filter(s=>!s.mesh.userData.deferredAsset),groups=resolveMuscleGroups(real);
 const visible=chapterMusclePredicate(schoolChapter),visible2=chapterMusclePredicate(previewChapter);
 assert.notEqual(real.filter(visible).length,real.filter(visible2).length);
 assert.ok(buildMuscleTargets(real,groups,true,visible).some(s=>s.name.toLowerCase()==='platysma'));
 assert.ok(real.filter(visible).every(s=>s.system==='muscular'));
});
test('unknown fingerprints fail closed; known legacy prefix preserves earlier IDs',async()=>{
 const {entries}=await manifestOnly(),p=fixture();p.chapters[0].f='wrong';assert.throws(()=>resolveLabCatalog(actualInventory(),entries,p),/different anatomical structure catalog/);
 const c=resolveLabCatalog(actualInventory(),entries,fixture());assert.equal(c.baseCount,630);
 const legacy={...fixture().chapters[0],n:c.baseCount,f:c.baseFingerprint};const d=resolveLabCatalog(actualInventory(),entries,legacy);assert.equal(d.baseFingerprint,c.baseFingerprint);
});
test('dedicated navigation uses Lab callbacks instead of Studio DOM',()=>{
 const events=[],node=()=>({children:[],dataset:{},classList:{add(){}},append(...x){this.children.push(...x);},setAttribute(){},addEventListener(name,fn){this[name]=fn;}});
 const doc={createElement:node,querySelector(){throw Error('Studio DOM accessed');}};
 const nav=createLabNavigation390({doc,navigate:action=>{events.push(action);return true;},onCenter:()=>events.push('center')});
 for(const child of nav.children[0].children)if(child.click)child.click();
 assert.deepEqual(events,['front','back','left','right','center','zoom-out','zoom-in']);assert.deepEqual(labNavAction('left').direction,[-1,0,0]);assert.equal(labNavAction('zoom-in').factor,.82);
});
test('play page has independent entry and exact offline inventory; runtime never imports Studio app',()=>{
 const html=read('muscle-builder-play.html'),runtime=read('anatomy-lab/lab-runtime-398b.mjs');
 assert.match(html,/id="canvas-container"/);assert.doesNotMatch(html,/app\.js|guided-workspace|practical-workspace/);
 assert.doesNotMatch(runtime,/import[^\n]*app\.js/);assert.ok(runtime.indexOf('await resolveLabProject')<runtime.indexOf('await Promise.all([loadBase()'));
 assert.match(runtime,/await detail\.apply\('detailed'\)/);assert.match(runtime,/registerMuscleExtension383\(THREE,extension,structures\)/);
 const self={};runInNewContext(read('offline-shell-280.js'),{self});for(const path of ['./muscle-builder-play.html','./anatomy-lab/lab-runtime-398b.mjs?rev=404','./anatomy-lab/lab-runtime-core-398b.mjs?rev=402','./base-anatomy-catalog.mjs?rev=398b'])assert.ok(self.ANATOMIQ_OFFLINE_SHELL_280.includes(path),path);
});
