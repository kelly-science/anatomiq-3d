import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as bridge from '../anatomy-lab/lab-publish-bridge-388.mjs';
import {saveLabDraft} from '../anatomy-lab/lab-settings-398.mjs';
import {DEFAULT_LAB_SETTINGS} from '../anatomy-lab/lab-policy.mjs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const app=read('app.js');
const guard=app.slice(app.indexOf('const aqRoute397=window.'),app.indexOf('window.__AnatomIQBuildVersion='));
const check=(suffix,route,host='localhost',gate=false)=>runInNewContext(guard,{window:{__AnatomIQRoute397:route,__AnatomIQLabBoot396r8:{active:gate}},location:new URL(suffix,'https://'+host+'/'),URLSearchParams});
test('403: obsolete or mismatched Lab HTML cannot initialize Studio even if an old route allowed runtime',()=>{
 for(const [suffix,route,host,gate] of [['?anatomyLab=1',{startRuntime:true,labPreview:true}],['?anatomyLab=1&labSchool=1#lesson=x',{startRuntime:true,schoolLab:true}],['?anatomyLab=1&labSchool=1#lesson=x',undefined,'localhost'],['?anatomyLab=1',undefined,'localhost'],['',undefined,'localhost',true],['?embed=1#lesson=x',{startRuntime:false}]])assert.throws(()=>check(suffix,route,host,gate),/dedicated workspace/);
 for(const [suffix,route,host] of [['',{startRuntime:true}],['#lesson=x',{startRuntime:true}],['#scene=x',undefined],['?anatomyLab=1#lesson=x',undefined],['?anatomyLab=1',undefined,'other.example']])assert.doesNotThrow(()=>check(suffix,route,host));
});
test('403: only dedicated runtime mounts Lab; Studio retains editor menu and normal school practical startup',()=>{
 assert.doesNotMatch(app,/startLab386|aqDirectLab396r8|aqLabPreview397|directLabStarted396r8|initAnatomyLabPublisher388/);
 assert.match(app,/initAnatomyLabTeacherEditor387/);assert.match(app,/practicalCloud360\.start\(\)/);assert.match(app,/await guided\.load\(project\.v===2\?project\.guided:null,project\)/);
 assert.match(read('anatomy-lab/lab-runtime-398b.mjs'),/startLab386\(\{/);assert.match(read('index.html'),/new URL\('\.\/muscle-builder-play\.html',url\)/);
});
test('403: publication bridge has no DOM side effects and validation reads saved settings on demand',()=>{
 assert.deepEqual(Object.keys(bridge).sort(),['buildLabPublishURL','prepareLabPublication400']);
 const values=new Map();const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,String(v)),removeItem:k=>values.delete(k)};
 const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');Object.defineProperty(globalThis,'localStorage',{configurable:true,value:storage});
 try{assert.throws(()=>bridge.prepareLabPublication400(),/Save Muscle Builder/);saveLabDraft(storage,{...DEFAULT_LAB_SETTINGS,title:'Cleanup test',hintLimit:3},'https://script.google.com/macros/s/abc123/exec');assert.equal(bridge.prepareLabPublication400().settings.hintLimit,3);saveLabDraft(storage,{...DEFAULT_LAB_SETTINGS,title:'Cleanup test',hintLimit:5},'https://script.google.com/macros/s/abc123/exec');assert.equal(bridge.prepareLabPublication400().settings.hintLimit,5);}finally{if(original===undefined)delete globalThis.localStorage;else Object.defineProperty(globalThis,'localStorage',original);}
 assert.match(app,/publicationAllowed\(publishingCenter399\.section,snapshotProject\(\),hasLabPublicationSettings403\(\)\)/);
});
