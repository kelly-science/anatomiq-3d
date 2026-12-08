import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {preparePublication,executePublication,registrationRetry,acceptPracticalAck,sameTarget} from '../publishing-service-400.mjs';
import {DEFAULT_LAB_SETTINGS} from '../anatomy-lab/lab-policy.mjs';
import {unpackPracticalPublication,PRACTICAL_PUBLISHED_362} from '../practical-publish-362.mjs';
import {publishToGitHub} from '../lesson-publishing.js';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const project=JSON.parse(read('tests/fixtures/adv-muscular-system-396.json'));
const ref={owner:'kelly-science',repo:'anatomiq-3d',branch:'main',slug:'pass-400-test'};
const schoolURL='https://script.google.com/macros/s/TEST/exec',requestId='1234567890abcdef1234567890abcdef',origin='http://localhost:8765';
const lab={settings:structuredClone(DEFAULT_LAB_SETTINGS),scriptURL:schoolURL,saved:true};
const guided=structuredClone(project);guided.guided.chapters[0].push({type:'explore',id:'act-400-test',title:'Explore',prompt:'Rotate the model',hint:'',feedback:'',action:'self'});
const practical=structuredClone(project);Object.assign(practical.practical,{on:true,graded:true,tracking:'google',assessmentChapters:[0],allowRetakes:false,practicalOnly:true});
const standard=()=>preparePublication({project,ref,verified:ref,section:'exploration',requestId,origin});
const school=(p=practical,options={})=>preparePublication({project:p,ref,verified:ref,section:'practical',schoolURL,requestId,origin,...options});
const muscle=(options={})=>preparePublication({project,ref,verified:ref,section:'muscle',lab,requestId,origin,...options});
const success=async()=>({commit:'confirmed-sha',updated:false});
test('one service validates target and lesson category before writes',()=>{
 assert.equal(standard().mode,'standard');assert.equal(sameTarget(ref,{...ref,owner:'KELLY-SCIENCE'}),true);
 assert.throws(()=>preparePublication({project,ref,verified:{...ref,branch:'other'},section:'exploration'}),/Repository settings changed/);
 assert.throws(()=>preparePublication({project,ref,verified:ref,section:'guided'}),/belongs to Exploration/);
 assert.throws(()=>preparePublication({project,ref,verified:ref,section:'muscle'}),/not ready/);
});
test('guided tracking wraps and validates the canonical student link before upload',()=>{
 const options={project:guided,ref,verified:ref,section:'guided',selectedTracking:true,wrapTracked:url=>schoolURL+'?lesson='+encodeURIComponent(url),validTracked:(u,v)=>new URL(u).searchParams.get('lesson')===v};
 const p=preparePublication(options);assert.equal(p.mode,'guided');assert.equal(p.registration,null);assert.equal(new URL(p.tracked).searchParams.get('lesson'),p.standard);
 assert.throws(()=>preparePublication({...options,validTracked:()=>false}),/could not be generated/);
});
test('practical plan prevalidates the original Apps Script contract',()=>{
 const p=school();assert.equal(p.mode,'practical');const u=new URL(p.registration.url);assert.equal(u.searchParams.get('view'),'publish-practical');const data=unpackPracticalPublication(u.searchParams.get('payload'));assert.deepEqual(data.chapters,[0]);assert.equal(data.lessonUrl,p.standard);assert.equal(data.requestId,requestId);assert.equal(data.origin,origin);
 assert.throws(()=>school(practical,{schoolURL:'https://example.org/exec'}),/Apps Script/);
});
test('mixed school grading remains blocked without a unified school backend',()=>{
 const mixed=structuredClone(guided);mixed.practical={...practical.practical,practicalOnly:false};assert.throws(()=>school(mixed),/mixed grading/);
});
test('muscle registration payload uses saved settings and valid school target',()=>{
 const p=muscle(),u=new URL(p.registration.url);assert.equal(u.searchParams.get('view'),'publish-lab');const data=JSON.parse(Buffer.from(u.searchParams.get('payload'),'base64url'));assert.deepEqual(data.settings,lab.settings);assert.equal(data.lessonUrl,p.standard);assert.equal(data.requestId,requestId);assert.throws(()=>muscle({lab:{...lab,scriptURL:'https://bad.example/exec'}}),/Apps Script/);assert.throws(()=>muscle({lab:{...lab,settings:{...lab.settings,hintLimit:999}}}),/Hint limit/);assert.throws(()=>muscle({lab:{...lab,saved:false}}),/not ready/);
});
test('actual GitHub adapter is called only once and cancellation does not run side effects',async()=>{
 let put=0,calls=0;const publish=opts=>publishToGitHub({...opts,fetchFn:async(url,req)=>{calls++;if(req.method==='PUT'){put++;return Response.json({commit:{sha:'test-commit'}});}return Response.json({type:'file',sha:'old'});}});
 let side=0;const hooks={token:'fake-test-token',publish,onCommitted:()=>side++,saveLocal:()=>side++,preview:()=>side++};
 const cancelled=await executePublication(standard(),{...hooks,confirmOverwrite:()=>false});assert.equal(cancelled.cancelled,true);assert.equal(put,0);assert.equal(side,0);assert.equal(calls,1);
 const receipt=await executePublication(standard(),{...hooks,confirmOverwrite:()=>true});assert.equal(receipt.commit,'test-commit');assert.equal(put,1);assert.equal(side,3);assert.equal(receipt.stage,'github-published');assert.ok(!JSON.stringify(receipt).includes('fake-test-token'));
});
test('commit is retained when local save and Schoology image fail',async()=>{
 const order=[];const receipt=await executePublication(muscle(),{publish:async()=>{order.push('upload');return success();},onCommitted:r=>{order.push('commit');assert.equal(r.stage,'registration-pending');},saveLocal:()=>{order.push('local');throw Error('storage quota');},preview:()=>{order.push('preview');throw Error('image failed');}});
 assert.deepEqual(order,['upload','commit','local','preview']);assert.equal(receipt.commit,'confirmed-sha');assert.equal(receipt.warnings.length,2);assert.match(receipt.warnings[0],/Local library save/);assert.match(receipt.warnings[1],/Schoology preview/);assert.equal(registrationRetry(receipt),receipt.registration.url);
});
test('GitHub failure or unconfirmed commit cannot expose registration or execute post-write hooks',async()=>{
 let ran=false;const onCommitted=()=>ran=true;await assert.rejects(executePublication(school(),{publish:async()=>{throw Error('network failure');},onCommitted}),/network failure/);await assert.rejects(executePublication(school(),{publish:async()=>({}),onCommitted}),/did not confirm/);assert.equal(ran,false);assert.throws(()=>registrationRetry(null),/No pending/);
});
test('registration retry reuses exact payload and never makes another GitHub request',async()=>{
 let writes=0;const receipt=await executePublication(school(),{publish:async()=>{writes++;return success();}});for(let i=0;i<5;i++)assert.equal(registrationRetry(receipt),receipt.registration.url);assert.equal(writes,1);assert.equal(receipt.schoolLink,'');assert.throws(()=>registrationRetry({commit:'x',stage:'github-published'}),/No pending/);
});
test('Practical acknowledgement rejects wrong request, origin, deployment and invalid key',async()=>{
 const receipt=await executePublication(school(),{publish:success});const url=schoolURL+'?view=practical&key='+'a'.repeat(32);const event={origin:'https://script.googleusercontent.com',data:{type:PRACTICAL_PUBLISHED_362,requestId,url}};
 for(const bad of [{...event,origin:'https://example.org'},{...event,data:{...event.data,requestId:'wrong'}},{...event,data:{...event.data,url:url.replace('/TEST/','/OTHER/')}},{...event,data:{...event.data,url:schoolURL+'?view=practical&key=bad'}}])assert.equal(acceptPracticalAck(receipt,bad),false);
 assert.equal(receipt.schoolLink,'');assert.equal(acceptPracticalAck(receipt,event),true);assert.equal(receipt.schoolLink,url);assert.equal(receipt.stage,'school-registered');assert.throws(()=>registrationRetry(receipt),/No pending/);assert.equal(acceptPracticalAck(receipt,event),false);
});
test('teacher app uses one transaction and registration retry is a separate school-only navigation',()=>{
 const app=read('app.js'),bridge=read('anatomy-lab/lab-publish-bridge-388.mjs');assert.equal([...app.matchAll(/await executePublication\(/g)].length,1);assert.doesNotMatch(app,/await publishToGitHub\(|publishGradedPractical362/);assert.doesNotMatch(bridge,/addEventListener\('click'|anatomiq:cloud-published/);assert.match(app,/registrationRetry\(receipt\)/);assert.match(app,/if\(r.registration\)\{/);assert.match(app,/publicationReceipt400=receipt/);
});
