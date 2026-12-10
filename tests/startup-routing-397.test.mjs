import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createContext,runInContext} from 'node:vm';
import {assertVersionConsistency} from './support/current-contracts.mjs';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const html=read('index.html'), app=read('app.js'), lab=read('anatomy-lab/lab.mjs');
const headScript=id=>{const match=html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`));assert.ok(match,`Missing ${id}`);return match[1];};
const routeSource=headScript('aiq-route-397');
const gateSource=headScript('aiq-lab-boot-script-396r8');
const base='https://kelly-science.github.io/anatomiq-3d/';
function boot(suffix,origin=base){
 const url=new URL(suffix,origin), root={dataset:{}}, shell={inert:false}, callbacks={}, timers=[], elements=new Map();
 let redirect,removed=false,reloads=0;
 const window={},location={href:url.href,replace:href=>redirect=href,reload:()=>reloads++};
 const document={documentElement:root,querySelector:()=>shell,addEventListener:(name,fn)=>callbacks[name]=fn,getElementById:id=>{
   if(!elements.has(id))elements.set(id,{hidden:true,textContent:'',remove(){removed=true;},addEventListener:(name,fn)=>callbacks[id+':'+name]=fn});return elements.get(id);
 }};
 const context=createContext({window,location,document,URL,setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout:()=>{}});
 runInContext(routeSource,context);runInContext(gateSource,context);callbacks.DOMContentLoaded?.();
 return {route:window.__AnatomIQRoute397,gate:window.__AnatomIQLabBoot396r8,root,shell,redirect,timers,callbacks,elements,context,get removed(){return removed;},get reloads(){return reloads;}};
}
test('Studio and teacher draft links select Studio before DOM or engine initialization',()=>{
 const b=boot('?labelperf=1');assert.equal(b.route.kind,'studio');assert.equal(b.route.teacher,true);assert.equal(b.route.startRuntime,true);assert.equal(b.gate,undefined);assert.ok(Object.isFrozen(b.route));
 assert.ok(html.indexOf('id="aiq-route-397"')<html.indexOf('type="importmap"'));assert.ok(html.indexOf('id="aiq-route-397"')<html.search(/<body(?:\s|>)/));
});
test('existing encoded and published student URLs retain their nonteacher route',()=>{
 for(const suffix of ['#scene=encoded',' #lesson=x'.trim(),'?aiqCloud=1#lesson=ref','?embed=1&schoologyActive=1#lesson=ref']){const b=boot(suffix);assert.equal(b.route.kind,'student');assert.equal(b.route.teacher,false);assert.equal(b.route.startRuntime,true);assert.equal(b.gate,undefined);}
 assert.equal(boot('?embed=1&schoologyActive=1#scene=encoded').route.embedded,true);
});
test('Schoology click-to-load redirects once and preserves fragment without starting runtime',()=>{
 for(const fragment of ['#scene=encoded','#lesson=owner/repo/main/name']){const b=boot('?embed=1'+fragment);assert.equal(b.route.kind,'schoology-preview');assert.equal(b.route.startRuntime,false);assert.equal(b.redirect,base+'schoology-embed.html'+fragment);}
 assert.equal(boot('?embed=1&schoologyActive=1#lesson=ref').redirect,undefined);
});
test('school Muscle Builder wins over embed preview, never grants teacher route',()=>{
 const b=boot('?embed=1&anatomyLab=1&labSchool=1#lesson=ref');assert.equal(b.route.kind,'school-lab');assert.equal(b.route.teacher,false);assert.equal(b.route.startRuntime,false);assert.equal(b.redirect,base+'muscle-builder-play.html?embed=1&anatomyLab=1&labSchool=1#lesson=ref');assert.equal(b.root.dataset.aiqLabBoot,'pending');assert.equal(b.shell.inert,true);
});
test('school Muscle Builder without lesson or on unsupported host fails before runtime',()=>{
 for(const b of [boot('?anatomyLab=1&labSchool=1'),boot('?anatomyLab=1&labSchool=1#lesson=ref','https://other.example/')]){assert.equal(b.route.kind,'invalid-school-lab');assert.equal(b.route.teacher,false);assert.equal(b.route.startRuntime,false);assert.equal(b.root.dataset.aiqLabBoot,'failed');assert.equal(b.shell.inert,true);assert.equal(b.timers.length,0);assert.match(b.elements.get('aiq-lab-boot-detail').textContent,/Invalid school/);}
});
test('teacher Muscle Builder preview is gated, unsupported preview hosts and ordinary student links stay unchanged',()=>{
 for(const origin of [base,'http://localhost:8080/','http://127.0.0.1:8080/']){const b=boot('?anatomyLab=1',origin);assert.equal(b.route.kind,'lab-preview');assert.equal(b.route.teacher,true);assert.equal(b.route.startRuntime,false);assert.equal(b.redirect,new URL('muscle-builder-play.html?anatomyLab=1',origin).href);assert.equal(b.root.dataset.aiqLabBoot,'pending');assert.equal(b.shell.inert,true);}
 assert.equal(boot('?anatomyLab=1','https://other.example/').route.kind,'studio');assert.equal(boot('?anatomyLab=1#lesson=ref').route.kind,'student');
});
test('Lab boot gate releases only on ready, then removes loading overlay',()=>{
 const b=boot('?anatomyLab=1');assert.equal(b.removed,false);b.gate.update('Preparing tray');assert.equal(b.elements.get('aiq-lab-boot-detail').textContent,'Preparing tray');assert.equal(b.gate.ready(),true);assert.equal(b.root.dataset.aiqLabBoot,'ready');assert.equal(b.shell.inert,false);assert.equal(b.removed,true);assert.equal(b.gate.ready(),false);
});
test('Lab boot failure stays covered, cannot reveal Studio, retry reloads',()=>{
 const b=boot('?anatomyLab=1&labSchool=1#lesson=ref');b.gate.fail(new Error('network'));assert.equal(b.root.dataset.aiqLabBoot,'failed');assert.equal(b.gate.ready(),false);assert.equal(b.shell.inert,true);assert.equal(b.removed,false);assert.equal(b.elements.get('aiq-lab-boot-retry').hidden,false);b.callbacks['aiq-lab-boot-retry:click']();assert.equal(b.reloads,1);
 const timeout=boot('?anatomyLab=1');timeout.timers[0]();assert.equal(timeout.root.dataset.aiqLabBoot,'failed');assert.equal(timeout.gate.ready(),false);
});
test('Lab readiness callback waits for mounted stylesheet and school handshake, fires once',()=>{
 const body=lab.match(/function finishSchoolLaunch396r8\(\)\{([\s\S]*?)\n  \}/)?.[1];assert.ok(body);
 for(const schoolMode of [true,false]){let calls=0;const state={finished:false};const context=createContext({schoolMode,schoolLaunchSignaled396r8:false,schoolConfigDrawn396r8:false,style:{sheet:null},root:{isConnected:true},state,interactionLocked:false,layout(){},focusSkeleton(){},invalidate(){},onLaunchReady(){calls++;}});runInContext('function finish(){'+body+'}',context);runInContext('finish()',context);assert.equal(calls,0);runInContext('style.sheet={};finish()',context);assert.equal(calls,schoolMode?0:1);runInContext('schoolConfigDrawn396r8=true;finish();finish()',context);assert.equal(calls,1);}
});
test('bootstrap guards runtime import and exact entry revisions are in offline inventory',()=>{
 assert.match(html,/if\(window\.__AnatomIQRoute397\.startRuntime\)\{/);assert.match(app,/const aqRoute397=window\.__AnatomIQRoute397/);assert.match(app,/if\(aqRoute397\?\.startRuntime===false/);assert.doesNotMatch(app,/startLab386\(/);
 const uri=html.match(/await import\('([^']*app\.js[^']*)'\)/)?.[1];assert.ok(uri);assert.equal(uri,'./app.js?build='+JSON.parse(read('version.json')).version);
 const self={};runInContext(read('offline-shell-280.js'),createContext({self}));assert.ok(self.ANATOMIQ_OFFLINE_SHELL_280.includes(uri));assert.ok(self.ANATOMIQ_OFFLINE_SHELL_280.includes('./anatomy-lab/lab.mjs?rev=398b'));
 assertVersionConsistency();assert.match(app,/routeVersionBadge397\.textContent='STUDIO '\+APP_VERSION/);
});

test('actual bootstrap body skips renderer import and worker registration on non-runtime routes',async()=>{
 const source=[...html.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(s=>s.includes('ANATOMIQ_ROUTE_397'));
 assert.ok(source);const instrumented=source.replace(/await import\('([^']+)'\)/,'await importRuntime("$1")');assert.notEqual(instrumented,source);
 for(const [suffix,expected] of [['?embed=1#lesson=ref',0],['?anatomyLab=1&labSchool=1',0],['?anatomyLab=1',0],['#lesson=ref',1],['',1]]){
  const b=boot(suffix);let imports=0,registrations=0;
  const context=createContext({window:{__AnatomIQRoute397:b.route},document:{getElementById:()=>({textContent:'"./vendor/three/build/three.module.js"'})},location:new URL(suffix,base),navigator:{serviceWorker:{register(){registrations++;return Promise.resolve();}}},console:{info(){},warn(){},error(){}},importRuntime:async()=>{imports++;}});
  await runInContext('(async()=>{'+instrumented+'})()',context);assert.equal(imports,expected,suffix);assert.equal(registrations,expected,suffix);
 }
});

 test('401: generated release hash manifest matches current entry and runtime sources',()=>{
 const self={};runInContext(read('offline-shell-280.js'),createContext({self}));const hashes=self.ANATOMIQ_STATIC_HASHES_401;
 for(const name of ['app.js','index.html','muscle-builder.html','muscle-builder-play.html','publishing-service-400.mjs','anatomy-lab/lab-runtime-398b.mjs'])assert.equal(hashes[name],createHash('sha256').update(readFileSync(new URL('../'+name,import.meta.url))).digest('hex'),name);
 });
