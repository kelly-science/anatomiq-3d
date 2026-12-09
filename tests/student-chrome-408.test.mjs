import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {fetchPublicLesson,lessonRef,publishToGitHub} from '../lesson-publishing.js';
import {encodeScene,decodeScene} from '../scene-codec.js';
const read=n=>readFileSync(new URL('../'+n,import.meta.url),'utf8');
const fixture=JSON.parse(read('tests/fixtures/adv-muscular-system-396.json'));
function setup({student=true,ready='complete'}={}){
 const element=()=>{const props=new Map();return {style:{setProperty:(k,v,p='')=>props.set(k,[v,p]),getPropertyValue:k=>props.get(k)?.[0]||'',getPropertyPriority:k=>props.get(k)?.[1]||'',removeProperty:k=>props.delete(k)}}};
 const nav=element(),tools=element(),reset=element(),chapter=element(),classes=new Set(student?['student-mode']:[]),callbacks={};
 const body={classList:{contains:c=>classes.has(c),remove:c=>classes.delete(c),toggle:(c,on)=>on?classes.add(c):classes.delete(c)}};
 const document={body,readyState:ready,querySelector:s=>({'.mode-tabs':nav,'.viewer-panel .viewer-bottom':tools}[s]||null),getElementById:s=>s==='reset-camera'?reset:s==='chapter-nav'?chapter:null,addEventListener:(n,f)=>callbacks[n]=f};
 const window={dispatchEvent(){}};
 runInNewContext(read('lesson-presentation-354.js'),{document,window,location:{hash:student?'#lesson=fixture':''},Event:class{}});
 return {api:window.AnatomIQLessonPresentation354,nav,tools,reset,chapter,classes,callbacks};
}
const display=e=>e.style.getPropertyValue('display');
test('408: restricted combined-system lesson hides both hosts, including a later-mounted toolbar, without hiding chapter navigation',async()=>{
 const project=structuredClone(fixture);project.sp={...project.sp,ot:false,ht:true,hh:false,ex:true};
 assert.ok(project.chapters.some(c=>c.sb&&c.sm));
 const ref=lessonRef('test-owner','test-repo','main','combined');
 const result=await fetchPublicLesson(ref,{student:true,cacheStorage:null,fetchFn:async()=>Response.json(project)});
 const s=setup();s.api.apply(result.project.sp);
 for(const e of [s.nav,s.tools,s.reset]){assert.equal(display(e),'none');assert.equal(e.style.getPropertyPriority('display'),'important');}
 assert.equal(display(s.chapter),'');assert.ok(s.classes.has('anat355-hide-toolbar'));assert.ok(!s.classes.has('anat355-hide-header'));
 // Restoring another chapter reuses the same lesson-wide permissions.
 for(const c of project.chapters){assert.equal(c.sb,true);s.api.apply(project.sp);assert.equal(display(s.nav),'none');assert.equal(display(s.tools),'none');}
});
test('408: toolbar and organ navigation are independent, with legacy exploration fallback',()=>{
 const s=setup();for(const [policy,nav,tools] of [[{ot:false,ex:true,ht:false},'none',''],[{ot:true,ex:false,ht:true},'','none'],[{ex:false},'none',''],[{ex:true},'',''],[undefined,'','']]){s.api.apply(policy);assert.equal(display(s.nav),nav);assert.equal(display(s.tools),tools);}
});
test('408: releasing a lesson override restores prior styling rather than forcing restricted controls visible',()=>{
 const s=setup();s.nav.style.setProperty('display','grid');s.tools.style.setProperty('display','none','important');s.api.apply({ot:false,ht:true});s.api.apply({ot:false,ht:true});s.api.apply({ot:true,ht:false});assert.equal(display(s.nav),'grid');assert.equal(display(s.tools),'none');assert.equal(s.tools.style.getPropertyPriority('display'),'important');
});
test('408: teacher chrome untouched and late DOM initialization cannot reset the applied student policy',()=>{
 const t=setup({student:false});t.api.apply({ot:false,ht:true});assert.equal(display(t.nav),'');assert.equal(display(t.tools),'');
 const s=setup({ready:'loading'});s.api.apply({ot:false,ht:true});s.callbacks.DOMContentLoaded();assert.equal(display(s.nav),'none');assert.equal(display(s.tools),'none');
});
test('408: actual system handler blocks free exploration bypass before resetting state or loading models',async()=>{
 const source=read('app.js');const handler=source.slice(source.indexOf('async function changeSystemLayer(system){'),source.indexOf("for(const system of ['skeletal','muscular','digestive'",source.indexOf('async function changeSystemLayer(system){')));
 const context={teacherMode:false,studentPermissions:{ot:false},studentExplore:true,sceneRoot:{},studentAssetBusy:false,guidedAccessActive:()=>false,divisionNavReset:()=>{throw Error('must not mutate state')},loadNeededAsset:()=>{throw Error('must not load assets')}};
 await runInNewContext(handler+"\nchangeSystemLayer('muscular')",context);
 assert.match(source,/AnatomIQLessonPresentation354\.apply\(studentProjectAtStartup\.v===2\?studentProjectAtStartup\.sp:undefined\)/);
 assert.match(source,/AnatomIQLessonPresentation354\.apply\(studentPermissions\); \/\/ retain restrictions across chapter changes/);
});
test('408: GitHub upload and both student link formats preserve explicit lesson-wide permissions',async()=>{
 const p=structuredClone(fixture);p.sp={...p.sp,ex:true,ot:false,ht:true,hh:false};const ref=lessonRef('test-owner','test-repo','main','combined');
 const result=await publishToGitHub({ref,token:'mock',project:p,fetchFn:async(url,opts)=>{if(opts.method==='PUT'){const body=JSON.parse(opts.body);assert.deepEqual(JSON.parse(Buffer.from(body.content,'base64').toString()),p);return Response.json({commit:{sha:'mock-commit'}});}if(url.includes('/branches/'))return Response.json({name:'main'});return new Response('',{status:404});}});
 assert.equal(result.commit,'mock-commit');assert.deepEqual((await decodeScene(await encodeScene(p))).sp,p.sp);
 assert.match(read('index.html'),/lesson-presentation-354\.js\?rev=408/);assert.match(read('offline-shell-280.js'),/lesson-presentation-354\.js\?rev=408/);
});
