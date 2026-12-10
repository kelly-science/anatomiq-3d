import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import {executePublication,acceptPracticalAck} from '../publishing-service-400.mjs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const source=read('diagnostics-404.js');
const secret='student@example.test/private-token?lesson=secret';
function setup(overrides={}){
 const callbacks={};let ms=0;
 const context={performance:{now:()=>++ms},location:{pathname:'/anatomiq-3d/',href:'https://example.test/'+secret},navigator:{onLine:true},__AnatomIQRoute397:{kind:'student',url:secret},__AnatomIQBuildVersion:'2.2.182',addEventListener:(n,cb)=>callbacks[n]=cb,...overrides};
 runInNewContext(source,context);return {api:context.AnatomIQDiagnostics404,callbacks,context};
}
const plain=v=>JSON.parse(JSON.stringify(v));
test('404: page events reject arbitrary messages and never export URL, error text, credentials or identities',()=>{
 const {api,callbacks}=setup();assert.equal(api.record(secret),false);api.record('startup-failed',{url:secret});callbacks.error({message:secret,filename:secret});callbacks.unhandledrejection({reason:Error(secret)});const report=api.snapshot();assert.equal(report.route,'student');assert.equal(report.version,'2.2.182');assert.deepEqual(plain(report.events.map(e=>e.code)),['page-open','startup-failed','js-error','unhandled-rejection']);assert.ok(!JSON.stringify(report).includes(secret));assert.equal(report.worker,null);
});
test('404: event history is bounded and snapshot mutations cannot corrupt it',()=>{
 const {api}=setup();for(let i=0;i<200;i++)api.record('startup-retry');const a=api.snapshot();assert.equal(a.events.length,160);assert.equal(a.droppedEvents,41);a.events[0].code=secret;a.events.pop();assert.equal(api.snapshot().events.length,160);assert.ok(!JSON.stringify(api.snapshot()).includes(secret));assert.equal(api.snapshot().events.at(-1).seq,201);
});
test('404: worker reports accept only allowlisted counters and safe release versions',()=>{
 const {api}=setup({__AnatomIQBuildVersion:secret,__AnatomIQRoute397:{kind:secret}});const report=api.snapshot({type:'AIQ_DIAGNOSTICS_404_RESULT',version:secret,counters:{'model-cache-hit':3,'model-http-429':1,'model-download':-2,'cache-error':secret,[secret]:10},payload:secret});assert.equal(report.version,null);assert.equal(report.route,'unknown');assert.deepEqual(plain(report.worker.counters),{'model-cache-hit':3,'model-http-429':1});assert.equal(report.worker.version,null);assert.ok(!JSON.stringify(report).includes(secret));
});
test('404: explicit export queries only the controlling worker with a fixed message',async()=>{
 let channel;class Channel{constructor(){channel=this;this.port1={close(){}};this.port2={close(){}};}}
 const sent=[];const {api}=setup({MessageChannel:Channel,setTimeout,clearTimeout,navigator:{onLine:false,serviceWorker:{controller:{postMessage(msg,ports){sent.push(plain(msg));assert.equal(ports[0],channel.port2);queueMicrotask(()=>channel.port1.onmessage({data:{type:'AIQ_DIAGNOSTICS_404_RESULT',version:'2.2.182',counters:{'model-download':2},secret}}));}}}}});const report=await api.collect();assert.deepEqual(sent,[{type:'AIQ_DIAGNOSTICS_404'}]);assert.equal(report.worker.counters['model-download'],2);assert.equal(report.online,false);assert.ok(!JSON.stringify(report).includes(secret));
});
test('404: unavailable or unresponsive worker never prevents export',async()=>{
 assert.equal((await setup().api.collect()).worker,null);class Channel{constructor(){this.port1={close(){}};this.port2={close(){}};}}
 const {api}=setup({MessageChannel:Channel,setTimeout:fn=>setTimeout(fn,0),clearTimeout,navigator:{serviceWorker:{controller:{postMessage(){}}}}});assert.equal((await api.collect()).worker,null);
 const failed=setup({MessageChannel:Channel,setTimeout,clearTimeout,navigator:{serviceWorker:{controller:{postMessage(){throw Error(secret);}}}}});assert.equal((await failed.api.collect()).worker,null);
});
test('404: publication diagnostics distinguish upload failure, cancellation, commit and optional side effect failures',async()=>{
 const {api}=setup();const prior=globalThis.AnatomIQDiagnostics404;globalThis.AnatomIQDiagnostics404=api;
 try{const plan={ref:{slug:secret},project:{title:secret},registration:{url:secret}};
 await assert.rejects(executePublication(plan,{token:secret,publish:async()=>{throw Error(secret);}}));assert.equal((await executePublication(plan,{publish:async()=>({cancelled:true})})).cancelled,true);
 const r=await executePublication(plan,{publish:async()=>({commit:secret}),saveLocal:()=>{throw Error(secret);},preview:()=>{throw Error(secret);}});assert.equal(r.commit,secret);assert.equal(r.stage,'registration-pending');assert.deepEqual(plain(api.snapshot().events.map(e=>e.code)),['page-open','github-start','github-failed','github-start','github-cancelled','github-start','github-confirmed','registration-pending','publication-library-failed','publication-preview-failed']);assert.ok(!JSON.stringify(api.snapshot()).includes(secret));
 }finally{if(prior===undefined)delete globalThis.AnatomIQDiagnostics404;else globalThis.AnatomIQDiagnostics404=prior;}
});
test('404: diagnostic entry points are available on Studio, publishing, Lab setup, startup and assessment failure screens',()=>{
 for(const name of ['index.html','muscle-builder.html','muscle-builder-play.html']){const html=read(name);assert.match(html,/src="\.\/diagnostics-404\.js\?rev=404&glass=411f3"/);assert.match(html,/data-aiq-diagnostics/);}
 assert.match(read('index.html'),/id="cloud-publish-status"[^\n]+data-aiq-diagnostics/);assert.match(read('practical-start-364.mjs'),/setAttribute\('data-aiq-diagnostics'/);
 const self={};runInNewContext(read('offline-shell-280.js'),{self});assert.ok(self.ANATOMIQ_OFFLINE_SHELL_280.includes('./diagnostics-404.js?rev=404&glass=411f3'));assert.equal(self.ANATOMIQ_STATIC_HASHES_401['diagnostics-404.js'],createHash('sha256').update(source).digest('hex'));
});
test('404: download builds a local JSON file without transmitting a report',async()=>{
 let blob,clicked=0,removed=0,revoked=0;const node={click(){clicked++;},remove(){removed++;}};
 const {api}=setup({Blob,URL:{createObjectURL(value){blob=value;return 'blob:local-report';},revokeObjectURL(value){assert.equal(value,'blob:local-report');revoked++;}},setTimeout:fn=>{fn();return 1;},document:{addEventListener(){},createElement(tag){assert.equal(tag,'a');return node;},body:{append(el){assert.equal(el,node);}}}});
 api.record('startup-ready');await api.download();assert.equal(node.download,'AnatomIQ-Diagnostics.json');assert.equal(clicked,1);assert.equal(removed,1);assert.equal(revoked,1);const text=await blob.text();assert.equal(JSON.parse(text).events.at(-1).code,'startup-ready');assert.ok(!text.includes(secret));
});
