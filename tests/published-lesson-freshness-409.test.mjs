import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {fetchPublicLesson,lessonRef,rawLessonURL} from '../lesson-publishing.js';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const source=read('app.js');
const fixture=JSON.parse(read('tests/fixtures/adv-muscular-system-396.json'));
const previous=structuredClone(fixture),latest=structuredClone(fixture);
previous.sp={...previous.sp,ex:true,ot:true,ht:false};latest.sp={...latest.sp,ex:true,ot:false,ht:true,hh:false};
const ref=lessonRef('kelly-science','anatomiq-3d','main','adv-muscular-system');
function cacheFixture(){let saved=JSON.stringify(previous);const calls=[];return {calls,storage:{async open(name){assert.equal(name,'anatomiq-public-lessons-v1');return {async match(key){assert.equal(key,rawLessonURL(ref));calls.push('read');return new Response(saved)},async put(key,r){assert.equal(key,rawLessonURL(ref));calls.push('write');saved=await r.text()}}}},get saved(){return JSON.parse(saved)}}}
async function startup(fetcher,query=''){
 const fn=source.slice(source.indexOf('async function aiq281LoadPublishedLesson(ref)'),source.indexOf('let studentUsingSavedPublication409'));
 return runInNewContext(fn+'\naiq281LoadPublishedLesson(ref)',{fetchPublicLesson:fetcher,ref,location:{hash:'#lesson=sample',search:query},window:{AnatomIQRecentLessons281:{markUpdate(){}}}});
}
test('409: actual Explore startup uses fresh Pages permissions before reading cached JSON',async()=>{
 const cache=cacheFixture();let requests=0;
 const result=await startup((r,opts)=>fetchPublicLesson(r,{...opts,online:true,cacheStorage:cache.storage,fetchFn:async(url,opts)=>{requests++;assert.match(url,/github\.io\/anatomiq-3d\/lessons\//);assert.equal(opts.cache,'no-cache');assert.equal(opts.credentials,'omit');return Response.json(latest)}}));
 assert.equal(requests,1);assert.equal(result.offline,false);assert.deepEqual(result.project.sp,latest.sp);assert.deepEqual(cache.saved,latest);assert.deepEqual(cache.calls,['write']);assert.deepEqual(result.project.chapters,previous.chapters);
});
test('409: tracked student startup uses same revalidated publication path',async()=>{let requests=0;const result=await startup((r,opts)=>fetchPublicLesson(r,{...opts,online:true,cacheStorage:null,fetchFn:async()=>{requests++;return Response.json(latest)}}),'?aiqCloud=1');assert.equal(requests,1);assert.deepEqual(result.project,latest)});
test('409: offline reopening performs zero network calls and preserves saved permissions',async()=>{const cache=cacheFixture();const result=await fetchPublicLesson(ref,{student:true,online:false,cacheStorage:cache.storage,fetchFn:async()=>{assert.fail('network used offline')}});assert.equal(result.offline,true);assert.deepEqual(result.project,previous);assert.deepEqual(cache.calls,['read'])});
test('409: online network failure falls back to validated cache without rewriting it',async()=>{const cache=cacheFixture();const result=await fetchPublicLesson(ref,{student:true,online:true,cacheStorage:cache.storage,fetchFn:async()=>{throw Error('network unavailable')}});assert.equal(result.offline,true);assert.deepEqual(result.project,previous);assert.deepEqual(cache.calls,['read']);assert.match(source,/studentUsingSavedPublication409=live\.offline/);assert.match(source,/Using a previously saved lesson/)});
test('409: fresh policy applied before geometry; no second background publication request',()=>{assert.ok(source.indexOf('await aiq281LoadPublishedLesson(activeLiveLessonRef)')<source.indexOf('AnatomIQLessonPresentation354.apply(studentProjectAtStartup.v===2?studentProjectAtStartup.sp:undefined)'));assert.doesNotMatch(source,/aiq281CheckPublicationLater|aiq281LoadedFromRecentCache/);assert.match(source,/lesson-publishing\.js\?rev=409/);assert.match(read('offline-shell-280.js'),/lesson-publishing\.js\?rev=409/)});
test('409: explorer chrome has no osteology badge, centered SVG icon and accurate permission label',()=>{const html=read('index.html');assert.doesNotMatch(html,/OSTEOLOGY|Hide and isolate bones/);assert.match(html,/Hide and Isolate Structures/);assert.match(html,/id="structure-search-icon-409"><svg/);assert.match(html,/#structure-search-icon-409\{[^}]*top:50%;transform:translateY\(-50%\)/);assert.match(html,/\.search-wrap #search\{padding-left:36px\}/)});
