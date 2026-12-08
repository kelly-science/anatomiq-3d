import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {webcrypto} from 'node:crypto';

const source=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const origin='https://example.github.io/anatomy-studio/';
const goodManifest={version:1,structures:[{id:'FJ111',name:'Vessel'},{id:'FJ222',name:'Vein'}]};
function glb(ids){
  const json=new TextEncoder().encode(JSON.stringify({asset:{version:'2.0'},nodes:ids.map((name,mesh)=>({name,mesh})),meshes:ids.map(()=>({primitives:[]}))}));
  const padded=(json.byteLength+3)&~3;
  const bytes=new Uint8Array(20+padded);
  bytes.set([0x67,0x6c,0x54,0x46]);
  const view=new DataView(bytes.buffer);
  view.setUint32(4,2,true);view.setUint32(8,bytes.length,true);
  view.setUint32(12,padded,true);view.setUint32(16,0x4e4f534a,true);
  bytes.fill(0x20,20);
  bytes.set(json,20);
  return bytes;
}
function setup({absent='',wrongGeometry=false,sharedFailure=0,corruptShared=false}={}){
  const listeners={},requests=[],stores=new Map();
  const key=req=>typeof req==='string'?req:req.url;
  const cacheFor=name=>{
    if(!stores.has(name))stores.set(name,new Map());
    const stored=stores.get(name);
    return {match:async(req,options={})=>{
      const url=key(req);
      const entry=stored.get(url)??(options.ignoreSearch?[...stored].find(([k])=>k.split('?')[0]===url.split('?')[0])?.[1]:undefined);
      return entry?.clone?entry.clone():entry;
    },put:async(req,res)=>{stored.set(key(req),res.clone());},delete:async req=>stored.delete(key(req)),keys:async()=>[...stored.keys()].map(url=>new Request(url))};
  };
  const caches={open:async name=>cacheFor(name),keys:async()=>[...stores.keys()],delete:async name=>stores.delete(name)};
  async function fetcher(input,options){
    const url=new URL(typeof input==='string'?input:input.url);
    requests.push({url,options,requestCache:input.cache});
    const path=url.pathname.split('/').at(-1);
    if(path===absent)return new Response('missing',{status:404});
    if(path==='muscle-landmarks-383.json'){
      if(sharedFailure)return new Response('denied',{status:sharedFailure,headers:{'Retry-After':'120'}});
      const bytes=corruptShared?'invalid metadata':readFileSync(new URL('../models/muscle-landmarks-383.json',import.meta.url));
      return new Response(bytes,{headers:{'content-type':'application/json'}});
    }
    if(path==='cardiovascular-structures.json')return new Response(JSON.stringify(goodManifest),{headers:{'content-type':'application/json'}});
    if(path.endsWith('.glb')){
      const res=new Response(glb(wrongGeometry?['FJ111']:['FJ111','FJ222']),{headers:{'content-type':'model/gltf-binary'}});
      Object.defineProperty(res,'type',{value:'basic'}); // same-origin browser network response
      return res;
    }
    return new Response('fresh',{headers:{'content-type':'text/plain'}});
  }
  const self={location:new URL(origin),addEventListener:(name,handler)=>listeners[name]=handler,skipWaiting:async()=>{},clients:{claim:async()=>{}}};
  const context=createContext({self,caches,fetch:fetcher,URL,Request,Response,TextDecoder,Uint8Array,DataView,Date,console,crypto:webcrypto});
  context.importScripts=(...urls)=>{for(const url of urls)runInContext(readFileSync(new URL('../'+url,import.meta.url),'utf8'),context);};
  runInContext(source,context);
  const version=runInContext('VERSION',context),cache=cacheFor(version),stored=stores.get(version);
  return {listeners,stored,requests,cache,caches,stores,context};
}
async function runRefresh(setup,scope='cardiovascular'){
  const messages=[];let pending;
  setup.listeners.message({data:{type:'REFRESH_MODELS',scope},ports:[{postMessage:m=>messages.push(m)}],waitUntil:p=>pending=p});
  await pending;
  return messages;
}
test('refresh downloads and verifies catalog and both GLBs before cache commit',async()=>{
  const s=setup();
  const messages=await runRefresh(s);
  assert.equal(messages.at(-1).ok,true);
  assert.equal(messages.filter(m=>m.type==='MODEL_REFRESH_PROGRESS').length,3);
  assert.equal(s.stored.size,3);
  assert.equal(s.requests.length,3);
  for(const call of s.requests){
    assert.equal(call.options.cache,'reload');
    assert.ok(call.url.searchParams.has('anatomy-refresh'));
  }
  for(const key of s.stored.keys())assert.equal(new URL(key).search,'');
});
test('a missing GLB leaves preexisting model cache intact without a partial write',async()=>{
  const s=setup({absent:'cardiovascular-detailed.glb'});
  const old=new Response('old cached response');
  s.stored.set(new URL('models/cardiovascular-standard.glb',origin).href,old);
  const messages=await runRefresh(s);
  assert.equal(messages.at(-1).ok,false);
  assert.match(messages.at(-1).error,/cardiovascular-detailed\.glb.*404/);
  assert.equal(s.stored.size,1);
  assert.equal(await s.stored.get(new URL('models/cardiovascular-standard.glb',origin).href).clone().text(),'old cached response');
});
test('mismatched cardiovascular GLB IDs are rejected, preserving cache',async()=>{
  const s=setup({wrongGeometry:true});
  const messages=await runRefresh(s);
  assert.equal(messages.at(-1).ok,false);
  assert.match(messages.at(-1).error,/do not match/);
  assert.equal(s.stored.size,0);
});
test('normal GLB loading revalidates over network instead of using cached old data',async()=>{
  const s=setup();
  const url=new URL('models/cardiovascular-standard.glb',origin).href;
  s.stored.set(url,new Response('stale'));
  let result;const jobs=[];
  const event={request:new Request(url),respondWith:p=>result=p,waitUntil:p=>jobs.push(p)};
  s.listeners.fetch(event);
  const response=await result;
  assert.equal(response.status,200);
  assert.equal(s.requests[0].options,undefined); // The cache mode is on the Request itself.
  assert.equal(s.requests[0].requestCache,'no-cache');
  await Promise.all(jobs);
  assert.equal(s.stored.get(url).status,200);
});
test('app exposes model refresh without deleting local site storage',()=>{
  const app=readFileSync(new URL('../app.js',import.meta.url),'utf8');
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html,/id="settings-force-models"/);
  assert.match(html,/id="settings-model-refresh-result"/);
  assert.match(app,/REFRESH_MODELS/);
  assert.doesNotMatch(app.slice(app.indexOf('async function forceRefreshModels'),app.indexOf("$('settings-force-models').addEventListener")),/localStorage\.clear|indexedDB\.deleteDatabase|caches\.delete/);
});

// Use the actual local metadata bytes to exercise the worker's production hash table.
const sharedPath='models/muscle-landmarks-383.json';
async function fetchAsset(s,path){
  let result;const jobs=[];
  s.listeners.fetch({request:new Request(new URL(path,origin)),respondWith:p=>result=p,waitUntil:p=>jobs.push(p)});
  assert.ok(result,'worker should handle this asset');
  const response=await result;await Promise.all(jobs);return response;
}
test('worker installation performs no bulk downloads',async()=>{
  const s=setup();let pending;
  s.listeners.install({waitUntil:p=>pending=p});await pending;
  assert.equal(s.requests.length,0);
});
test('offline readiness inspection performs no network requests',async()=>{
  const s=setup();let pending;const messages=[];
  s.listeners.message({data:{type:'CHECK_OFFLINE'},source:{postMessage:m=>messages.push(m)},waitUntil:p=>pending=p});
  await pending;assert.equal(s.requests.length,0);
  assert.equal(messages.at(-1).type,'OFFLINE_STATUS');assert.equal(messages.at(-1).complete,false);
  assert.ok(messages.at(-1).total>0);assert.ok(messages.at(-1).missing.length>0);
});
test('verified shared model coalesces simultaneous requests and reuses across revisions',async()=>{
  const s=setup();const bytes=readFileSync(new URL('../'+sharedPath,import.meta.url));
  const [a,b]=await Promise.all([fetchAsset(s,sharedPath+'?rev=first'),fetchAsset(s,sharedPath+'?rev=second')]);
  for(const res of [a,b]){assert.equal(res.status,200);assert.deepEqual(Buffer.from(await res.arrayBuffer()),bytes);}
  assert.equal(s.requests.length,1);assert.equal(s.requests[0].url.search,'');
  const c=await fetchAsset(s,sharedPath+'?rev=third');assert.deepEqual(Buffer.from(await c.arrayBuffer()),bytes);
  assert.equal(s.requests.length,1);assert.equal(s.stores.get('anatomiq-verified-models-v1').size,1);
});
test('verified shared model rejects changed bytes and does not cache them',async()=>{
  const s=setup({corruptShared:true});const res=await fetchAsset(s,sharedPath);
  assert.equal(res.status,503);assert.equal(s.stores.get('anatomiq-verified-models-v1').size,0);
});
test('shared model denial backs off without repeated host requests',async()=>{
  const s=setup({sharedFailure:429});
  assert.equal((await fetchAsset(s,sharedPath)).status,429);
  assert.equal((await fetchAsset(s,sharedPath+'?rev=next')).status,429);
  assert.equal(s.requests.length,1);assert.equal(s.stores.get('anatomiq-verified-models-v1').size,0);
});
test('shared model migrates matching bytes from the old persistent cache without network',async()=>{
  const s=setup();const url=new URL(sharedPath+'?rev=old',origin).href;
  const bytes=readFileSync(new URL('../'+sharedPath,import.meta.url));
  await (await s.caches.open('anatomiq-models-persistent-v1')).put(url,new Response(bytes));
  const res=await fetchAsset(s,sharedPath+'?rev=new');
  assert.deepEqual(Buffer.from(await res.arrayBuffer()),bytes);assert.equal(s.requests.length,0);
  assert.equal(s.stores.get('anatomiq-verified-models-v1').size,1);
});

test('route 397 entry scripts never fall back to a stale revision when offline',async()=>{
  for(const [path,oldQuery,newQuery] of [['app.js','?lab=396r9','?route=397'],['anatomy-lab/lab.mjs','?rev=396r8','?rev=397'],['app.js','?route=397','?route=398'],['anatomy-lab/lab.mjs','?rev=397','?rev=398'],['anatomy-lab/lab-workspace-398.mjs','?rev=397','?rev=398'],['anatomy-lab/lab-settings-398.mjs','?rev=397','?rev=398'],['anatomy-lab/lab-editor.css','?rev=396','?rev=398'],['app.js','?route=398','?route=398b'],['anatomy-lab/lab-runtime-398b.mjs','?rev=398','?rev=398b'],['base-anatomy-catalog.mjs','?rev=398','?rev=398b'],['app.js','?route=398b','?route=399'],['anatomy-lab/lab-publish-bridge-388.mjs','?rev=398b','?rev=399'],['publishing-center-399.mjs','?rev=398','?rev=399'],['publishing-center-399.css','?rev=398','?rev=399'],['practical-workspace-336.mjs','?rev=336','?center=399'],['workspace-tabs-241.js','?rev=250','?center=399'],['app.js','?route=399','?route=400'],['anatomy-lab/lab-publish-bridge-388.mjs','?rev=399','?rev=400'],['publishing-center-399.mjs','?rev=399','?rev=400'],['publishing-service-400.mjs','?rev=399','?rev=400']]){
    const s=setup();const oldURL=new URL(path+oldQuery,origin).href,newURL=new URL(path+newQuery,origin).href;
    s.stored.set(oldURL,new Response('stale entry'));
    // Simulate offline only after the worker has loaded; cached old entries are present.
    s.context.fetch=async()=>{throw new Error('offline');};
    let result;s.listeners.fetch({request:new Request(newURL),respondWith:p=>result=p,waitUntil:()=>{}});
    await assert.rejects(result,/offline/);
    s.stored.set(newURL,new Response('exact entry'));
    s.listeners.fetch({request:new Request(newURL),respondWith:p=>result=p,waitUntil:()=>{}});
    assert.equal(await (await result).text(),'exact entry');
  }
});
