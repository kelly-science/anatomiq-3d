importScripts('./offline-shell-280.js'); // ANATOMIQ_OFFLINE_RELIABILITY_280
// ANATOMIQ_FADE_DETAILS_239_20261026 — UI relocation, BVH renderer retained.
// ANATOMIQ_VIEW_FADE_237_20261026 — presentation-only UI controls; model caches unchanged.
/* ANATOMIQ_GITHUB_PREVIEW_TEACHER_EDIT_235_20261026 */
/* ANATOMIQ_CHAPTER_BAR_WIDTH_234_20261026 — width-only UI update */
/* ANATOMIQ_RESPONSIVE_CHAPTERS_PANELS_233_20261026 — UI-only assets */
/* ANATOMIQ_GLOBAL_GEOMETRY_LIBRARY_232_20261026 */
// AnatomIQ 2.1.0 HTML startup repair: refresh precached shell without clearing lessons.
/* Anatomy Studio 1.1 — same-origin-first installable PWA.
   Student scenes remain URL-contained. Library scenes remain in IndexedDB. */
const VERSION='anatomy-shell-2.2.200'; // ANATOMIQ_SHORT_AFTER_DISTRICT_292 // ANATOMIQ_DISTRICT_PORTAL_291 // ANATOMIQ_PUBLISH_DISSECTION_289 // ANATOMIQ_SCHOOL_HANDSHAKE_287 // ANATOMIQ_STUDENT_LABEL_LIST_252 // ANATOMIQ_SELECTION_STUDENT_251 // ANATOMIQ_LESSON_RENAME_250 // ANATOMIQ_LESSON_EXPERIENCE_249 // ANATOMIQ_TYPOGRAPHY_248 // ANATOMIQ_TAB_SIZING_247 // ANATOMIQ_TAB_MENU_POLISH_246 // ANATOMIQ_TRIQUETRUM_244
// Pass 404: aggregate counters for this worker lifetime; never store request URLs or messages.
const DIAG_COUNTS_404=Object.create(null);
function diag404(code){DIAG_COUNTS_404[code]=Math.min(1000000,(DIAG_COUNTS_404[code]||0)+1);}
const POLISH_MODELS='anatomiq-models-persistent-v1';
const SHELL=self.ANATOMIQ_OFFLINE_SHELL_280;
const MODEL_INDEX_396R9={"ecorche.glb":{"sha256":"7328ccdf8a1b86a449babc5f83fe12aa1c8941c0cfed85295e438af024d3d12c","size":21878220},"muscle-extension-383.glb":{"sha256":"e2b735b420d643f4ee0851a890293c11a39c33f7e910e2243bc9a21e9886491c","size":10644124},"muscle-landmarks-383.json":{"sha256":"13cc599be5fe832d98c10c0865c0b184afc649188f3a09e8c1d49650163108ed","size":16334},"skeletal-detailed-265c-report.json":{"sha256":"6162ad37b3e39a2b98b6ef64567064ad30c33285284b95518626a21d152ad45e","size":41629},"skeletal-detailed-265c.glb":{"sha256":"8fcdccb0715877a61cf2a3557d02e925e2b52efeb371fb38daa3cd9407c673d3","size":12417380},"skull-native-266d-report.json":{"sha256":"df4700eec9ecb9e993bd34db71048a027a0e25cdd614ec8c3f1c9e925649f4af","size":5721},"skull-native-266d.glb":{"sha256":"8d1a86658362b8cf2553114ffcecceee82a85b07cdf317563fe6d1b4c60bd20c","size":11530696}};
// ANATOMIQ_SHARED_MODELS_396R9 — content-addressed, lesson-independent geometry.
const VERIFIED_MODELS_396R9='anatomiq-verified-models-v1';
const modelFlights396r9=new Map();
let modelDeniedUntil396r9=0,modelDeniedStatus396r9=429;
function modelSpec396r9(url){
  const u=new URL(url,self.location.href),base=new URL('./models/',self.location.href);
  if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return null;
  const name=u.pathname.slice(base.pathname.length);
  if(!Object.prototype.hasOwnProperty.call(MODEL_INDEX_396R9,name))return null;
  return {name,...MODEL_INDEX_396R9[name],url:new URL(name,base).href};
}
function modelKey396r9(spec){return new URL('./__model_cache_396r9/'+spec.sha256+'/'+spec.name,self.location.href).href;}
async function validModel396r9(response,spec){
  if(!response?.ok||response.status!==200||response.type==='opaque'||/text\/html/i.test(response.headers.get('content-type')||''))return false;
  try{
    const bytes=await response.clone().arrayBuffer();
    if(bytes.byteLength!==spec.size)return false;
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    return digest===spec.sha256;
  }catch{return false;}
}
async function cachedModel396r9(spec){
  const verified=await caches.open(VERIFIED_MODELS_396R9),key=modelKey396r9(spec);
  const exact=await verified.match(key);if(exact?.ok)return exact;
  // Old builds stored query variants and unversioned files. Admit only byte-for-byte matches.
  for(const name of [POLISH_MODELS,VERSION,...(await caches.keys()).filter(x=>x.startsWith('anatomy-')&&x!==VERSION)]){
    const old=await caches.open(name);
    for(const request of await old.keys()){
      const u=new URL(request.url);if(u.origin!==new URL(spec.url).origin||u.pathname!==new URL(spec.url).pathname)continue;
      const response=await old.match(request);
      if(await validModel396r9(response,spec)){
        try{await verified.put(key,response.clone());}catch(e){diag404('cache-error');console.warn('[AnatomIQ] Shared model cache quota:',e);}
        return response;
      }
    }
  }
  return null;
}
async function sharedModel396r9(request,{download=true}={}){
  const spec=modelSpec396r9(typeof request==='string'?request:request.url);
  if(!spec)return null;
  const key=modelKey396r9(spec);
  // Read-only checks do not join a possible network operation.
  if(!download)return cachedModel396r9(spec);
  if(!modelFlights396r9.has(key)){
    const pending=(async()=>{
      let hit;try{hit=await cachedModel396r9(spec);}catch(e){diag404('cache-error');console.warn('[AnatomIQ] Cache unavailable:',e);}
      if(hit){diag404('model-cache-hit');console.info('[AnatomIQ] Shared model cache hit:',spec.name);return hit;}
      if(Date.now()<modelDeniedUntil396r9){diag404('model-backoff');return new Response('Model host temporarily unavailable: '+spec.url,{status:modelDeniedStatus396r9});}
      let response;try{response=await fetch(spec.url,{cache:'default',credentials:'same-origin'});}catch(error){diag404('model-network-failed');throw error;}
      if(!response.ok){
        diag404(response.status===403?'model-http-403':response.status===429?'model-http-429':'model-http-other');
        if(response.status===429||response.status===403){
          const value=response.headers.get('retry-after')||'';
          const retry=/^\d+$/.test(value)?Date.now()+Number(value)*1000:Date.parse(value);
          modelDeniedUntil396r9=Math.max(Date.now()+60000,Number.isFinite(retry)?retry:0);
          modelDeniedStatus396r9=response.status;
        }
        console.warn('[AnatomIQ] Model request failed:',spec.url,response.status);return response;
      }
      if(!await validModel396r9(response,spec)){
        diag404('model-integrity-failed');console.error('[AnatomIQ] Model revision mismatch:',spec.url);
        return new Response('AnatomIQ model revision mismatch: '+spec.name,{status:503,statusText:'Model revision mismatch'});
      }
      try{await (await caches.open(VERIFIED_MODELS_396R9)).put(key,response.clone());}catch(e){diag404('cache-error');console.warn('[AnatomIQ] Model cache unavailable:',e);}
      diag404('model-download');console.info('[AnatomIQ] Shared model downloaded:',spec.name);return response;
    })();
    modelFlights396r9.set(key,pending);
    pending.then(()=>modelFlights396r9.delete(key),()=>modelFlights396r9.delete(key));
  }else diag404('model-deduplicated');
  return (await modelFlights396r9.get(key)).clone();
}

const LOCAL_RENDERER=[
  './vendor/three/build/three.module.js',
  './vendor/three/examples/jsm/controls/OrbitControls.js',
  './vendor/three/examples/jsm/loaders/GLTFLoader.js'
];
const REMOTE_RENDERER_BASE='https://cdn.jsdelivr.net/npm/three@0.169.0/';
const REMOTE_RENDERER=[REMOTE_RENDERER_BASE+'build/three.module.js',REMOTE_RENDERER_BASE+'examples/jsm/controls/OrbitControls.js',REMOTE_RENDERER_BASE+'examples/jsm/loaders/GLTFLoader.js'];
const ALLOWED_ORIGINS=new Set([self.location.origin,'https://cdn.jsdelivr.net','https://charleeh.github.io']);
self.addEventListener('install',event=>event.waitUntil((async()=>{
  // ANATOMIQ_DEMAND_CACHE_396R9 — no bulk network requests on install.
  await caches.open(VERSION);
  await self.skipWaiting();
})()));
// ANATOMIQ_CACHE_401 — release-scoped code; verified byte reuse only.
const APP_ROOT_401=new URL('./',self.location.href);
const SHELL_URLS_401=new Set(SHELL.map(path=>new URL(path,APP_ROOT_401).href));
const STATIC_HASHES_401=self.ANATOMIQ_STATIC_HASHES_401||{};
function localPath401(url){
  const u=new URL(url,APP_ROOT_401);
  return u.origin===APP_ROOT_401.origin&&u.pathname.startsWith(APP_ROOT_401.pathname)?u.pathname.slice(APP_ROOT_401.pathname.length):null;
}
function modelAsset401(url){return /^models\/[^/]+\.(?:glb|json)$/i.test(localPath401(url)||'');}
function staticAsset401(url){return /\.(?:js|mjs|css|wasm)$/i.test(localPath401(url)||'');}
function document401(url){const path=localPath401(url);return path===''||['index.html','muscle-builder.html','muscle-builder-play.html','schoology-embed.html'].includes(path);}
function canonicalDocument401(url){const u=new URL(url);u.search='';u.hash='';return u.href;}
function usable401(response,url){
  if(!response?.ok||response.type==='opaque'||response.status!==200)return false;
  const html=/text\/html/i.test(response.headers.get('content-type')||'');
  if(document401(url))return html;
  if(staticAsset401(url)||modelAsset401(url))return !html;
  return true;
}
function shellHash401(url){
  const u=new URL(url),path=localPath401(u.href);
  if(!SHELL_URLS_401.has(u.href))return null;
  const key=path===''?'index.html':path;
  return Object.prototype.hasOwnProperty.call(STATIC_HASHES_401,key)?STATIC_HASHES_401[key]:null;
}
async function matchesHash401(response,expected,url){
  if(!expected||!usable401(response,url))return false;
  try{const bytes=await response.clone().arrayBuffer();
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
    return digest===expected;
  }catch{return false;}
}
async function verifiedAlias401(cache,url){
  const expected=shellHash401(url);
  if(!expected||!staticAsset401(url))return null;
  // ignoreSearch is only a candidate lookup; the exact release hash must match.
  const candidate=await cache.match(url,{ignoreSearch:true});
  if(!await matchesHash401(candidate,expected,url))return null;
  try{await cache.put(url,candidate.clone());}catch(error){diag404('cache-error');console.warn('[AnatomIQ] Shell alias cache:',error);}
  return candidate;
}
function oldShell401(name){return /^anatomy-(?:shell-|v)\d/.test(name)&&name!==VERSION;}
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const oldKeys=(await caches.keys()).filter(oldShell401);
  const forever=await caches.open(POLISH_MODELS),current=await caches.open(VERSION);
  // Carry forward only exact model URLs, and shell bytes proved identical to this release.
  const targets=new Map();
  for(const url of SHELL_URLS_401){const hash=shellHash401(url);if(!hash)continue;
    const path=localPath401(url);if(!targets.has(path))targets.set(path,[]);targets.get(path).push(url);}
  for(const key of oldKeys){
    const previous=await caches.open(key);let retain=false,own=false;
    for(const request of await previous.keys()){
      const path=localPath401(request.url);
      if(path===null){if(new URL(request.url).origin===APP_ROOT_401.origin)retain=true;continue;}
      own=true;
      try{
        if(modelAsset401(request.url)){
          const value=await previous.match(request);
          if(usable401(value,request.url)&&!usable401(await forever.match(request),request.url))await forever.put(request,value);
          continue;
        }
        const urls=targets.get(path);if(!urls?.length)continue;
        const remaining=[];for(const url of urls)if(!await current.match(url))remaining.push(url);
        if(!remaining.length)continue;
        const value=await previous.match(request);
        if(await matchesHash401(value,shellHash401(remaining[0]),remaining[0]))for(const url of remaining)await current.put(url,value.clone());
      }catch(error){retain=true;diag404('cache-error');console.warn('[AnatomIQ] Cache migration retained for recovery:',error);}
    }
    // Never delete another application's cache, or the last copy after quota failure.
    if(own&&!retain)await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||request.headers.has('range'))return;
  const url=new URL(request.url);
  if(!ALLOWED_ORIGINS.has(url.origin))return;
  // The lesson loader owns mutable lesson JSON.
  if(url.origin===self.location.origin && url.pathname.startsWith(new URL('./lessons/',self.location.href).pathname))return;
  // A deliberate update check must never report stale cached release information.
  const manifest=localPath401(url.href)==='version.json';
  if(manifest&&url.search){event.respondWith(fetch(new Request(request,{cache:'no-store'})));return;}
  event.respondWith((async()=>{
    if(modelSpec396r9(url.href))return sharedModel396r9(request);
    const cache=await caches.open(VERSION);
    const modelFile=modelAsset401(url.href),staticFile=staticAsset401(url.href);
    const navigation=request.mode==='navigate';
    const cacheKey=navigation&&document401(url.href)?canonicalDocument401(url.href):request;
    let cached=await cache.match(cacheKey);
    if(!usable401(cached,url.href))cached=null;
    if(modelFile&&!cached){const saved=await (await caches.open(POLISH_MODELS)).match(request);if(usable401(saved,url.href))cached=saved;}
    if(staticFile&&!cached){cached=await verifiedAlias401(cache,url.href);if(cached)diag404('shell-verified-reuse');}
    if(!navigation&&!modelFile&&!manifest&&cached){if(staticFile)diag404('shell-cache-hit');return cached;}
    try{
      const fresh=await fetch(modelFile||staticFile||manifest?new Request(request,{cache:'no-cache'}):request);
      if(fresh.ok&&(fresh.type==='basic'||fresh.type==='cors')&&usable401(fresh,url.href)&&(!navigation||document401(url.href))){
        const copy=fresh.clone(),modelCopy=modelFile?fresh.clone():null;
        event.waitUntil((async()=>{await cache.put(cacheKey,copy);if(modelCopy)await (await caches.open(POLISH_MODELS)).put(request,modelCopy);})().catch(error=>console.warn('[AnatomIQ] Cache write:',error)));
      }
      return fresh;
    }catch(error){
      if(cached){diag404('offline-cache-fallback');return cached;}
      // A quota failure during activation may have left the only copy in a retained cache.
      if(modelFile)for(const name of (await caches.keys()).filter(oldShell401)){
        const saved=await (await caches.open(name)).match(request);
        if(usable401(saved,url.href))return saved;
      }
      throw error;
    }
  })());
});
const MODEL_REFRESH_SCOPES=Object.freeze({
  cardiovascular:['models/cardiovascular-structures.json','models/cardiovascular-standard.glb','models/cardiovascular-detailed.glb'],
  digestive:['models/anatomy-organs.glb','models/digestive-structures.json','models/digestive-standard.glb','models/digestive-detailed.glb'],
  respiratory:['models/respiratory-structures.json','models/respiratory-standard.glb','models/respiratory-detailed.glb'],
  nervous:['models/nervous-structures.json','models/nervous-standard.glb','models/nervous-detailed.glb'],
  urinary:['models/urinary-structures.json','models/urinary-standard.glb','models/urinary-detailed.glb'],
  connective:['models/connective-structures.json','models/connective-standard.glb','models/connective-detailed.glb'],
  lymphatic:['models/lymphatic-structures.json','models/lymphatic-standard.glb','models/lymphatic-detailed.glb'],
  skeletal:['models/ecorche.glb']
});
async function refreshModelAssets(scope,reply){
  const paths=MODEL_REFRESH_SCOPES[scope];
  if(!paths)throw new Error('Choose a supported model system.');
  // Stage all replacements first. A missing file must not partially overwrite
  // the cache and leave a new JSON manifest paired with an old geometry file.
  const downloads=[];
  for(const [index,path] of paths.entries()){
    const url=new URL('./'+path,self.location.href);
    url.searchParams.set('anatomy-refresh',String(Date.now()));
    const response=await fetch(url.href,{cache:'reload'});
    if(!response.ok)throw new Error(`${path}: GitHub Pages returned HTTP ${response.status}`);
    if(/text\/html/i.test(response.headers.get('content-type')||''))
      throw new Error(`${path}: server returned an HTML page instead of a model file`);
    const bytes=await response.arrayBuffer();
    let catalogData;
    if(path.endsWith('.glb')){
      const header=new Uint8Array(bytes,0,Math.min(bytes.byteLength,4));
      if(bytes.byteLength<28||String.fromCharCode(...header)!=='glTF')
        throw new Error(`${path}: downloaded data is not a valid GLB file`);
      const view=new DataView(bytes);
      const jsonLength=view.getUint32(12,true);
      if(view.getUint32(4,true)!==2 || view.getUint32(8,true)!==bytes.byteLength ||
         view.getUint32(16,true)!==0x4e4f534a || jsonLength<10 || jsonLength>bytes.byteLength-20)
        throw new Error(`${path}: malformed GLB header or JSON chunk`);
      if(scope==='cardiovascular'||scope==='respiratory'||scope==='nervous'||scope==='urinary'||scope==='lymphatic'){
        let sceneData;
        try{sceneData=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,jsonLength)));}
        catch{throw new Error(`${path}: GLB scene metadata is unreadable`);}
        const catalog=downloads.find(entry=>entry.path.endsWith(scope+'-structures.json'))?.catalog;
        const names=new Set((sceneData.nodes||[]).map(node=>node.name).filter(Boolean));
        if(!catalog || catalog.structures.length!==((sceneData.nodes||[]).filter(node=>node.mesh!==undefined).length) || !catalog.structures.every(item=>names.has(item.id)))
          throw new Error(`${path}: GLB structures do not match ${scope}-structures.json; upload the complete regenerated model set`);
      }
    }else{
      try{catalogData=JSON.parse(new TextDecoder().decode(bytes));}catch{throw new Error(`${path}: invalid JSON`);}
      if(!Array.isArray(catalogData.structures)||!catalogData.structures.length)
        throw new Error(`${path}: no structure catalog found`);
    }
    downloads.push({path,bytes,catalog:catalogData});
    reply({type:'MODEL_REFRESH_PROGRESS',completed:index+1,total:paths.length,path});
  }
  const cache=await caches.open(VERSION);
  const originals=await Promise.all(downloads.map(async ({path})=>{
    const url=new URL('./'+path,self.location.href).href;
    return {url,response:await cache.match(url)};
  }));
  try{
    for(const {path,bytes} of downloads){
      const stableURL=new URL('./'+path,self.location.href).href;
      await cache.put(stableURL,new Response(bytes,{status:200,headers:{'Content-Type':path.endsWith('.glb')?'model/gltf-binary':'application/json'}}));
    }
  }catch(error){
    // Cache quota failure: restore as much of the original model set as possible.
    await Promise.all(originals.map(({url,response})=>response?cache.put(url,response):cache.delete(url)));
    throw new Error('Browser could not save the new models (check device storage): '+String(error?.message||error));
  }
  diag404('model-refresh-ready');reply({type:'MODEL_REFRESH_RESULT',ok:true,scope,count:downloads.length});
}
self.addEventListener('message',event=>{
  if(event.data?.type==='AIQ_DIAGNOSTICS_404'){event.ports?.[0]?.postMessage({type:'AIQ_DIAGNOSTICS_404_RESULT',version:VERSION.replace(/^anatomy-shell-/,''),counters:{...DIAG_COUNTS_404}});return;}
  if(event.data?.type==='MODEL_REFRESH_PING'){
    event.ports?.[0]?.postMessage({type:'MODEL_REFRESH_PONG',version:VERSION});
    return;
  }
  if(event.data?.type==='REFRESH_MODELS'){
    const port=event.ports?.[0];
    if(!port)return;
    event.waitUntil(refreshModelAssets(event.data.scope,msg=>port.postMessage(msg))
      .catch(error=>{diag404('model-refresh-failed');port.postMessage({type:'MODEL_REFRESH_RESULT',ok:false,error:String(error?.message||error)});}));
    return;
  }
  if(!['CACHE_OFFLINE','CHECK_OFFLINE'].includes(event.data?.type))return;
  const source=event.source;
  event.waitUntil((async()=>{
    const cache=await caches.open(VERSION);
    const route=typeof event.data.route==='string'&&event.data.route.startsWith('#')?event.data.route.slice(0,12000):'';
    const full=event.data.type==='CACHE_OFFLINE';
    const modelURL=new URL('./models/ecorche.glb',self.location.href).href;
    // ANATOMIQ_OFFLINE_HTML_READINESS_282 — HTML is REQUIRED for the
    // app's homepage and index.html, but invalid for script/model assets.
    const isValid=async(response,url)=>{
      if(!response?.ok || response.type==='opaque')return false;
      const candidate=new URL(url);
      const isAppDocument=document401(candidate.href);
      const contentType=(response.headers.get('content-type')||'').toLowerCase();
      if(isAppDocument){
        if(!contentType.includes('text/html'))return false;
      }else if(contentType.includes('text/html'))return false;
      if(/\.glb$/i.test(candidate.pathname)){
        const length=Number(response.headers.get('content-length')||0);
        if(length>0&&length<28)return false;
      }
      return true;
    };
    const allow=/^(?:models\/(?:anatomy-organs|digestive-(?:standard|detailed)|cardiovascular-(?:standard|detailed)|respiratory-(?:standard|detailed)|nervous-(?:standard|detailed)|urinary-(?:standard|detailed)|lymphatic-(?:standard|detailed)|connective-(?:standard|detailed)|skull-detailed)\.glb|models\/(?:digestive|cardiovascular|respiratory|nervous|urinary|lymphatic|connective|skull)-structures\.json|vendor\/three\/examples\/jsm\/(?:loaders\/DRACOLoader\.js|libs\/draco\/gltf\/(?:draco_decoder\.wasm|draco_wasm_wrapper\.js)))$/;
    const lessonModels=Array.isArray(event.data.lessonModels)?event.data.lessonModels.filter(x=>typeof x==='string'&&allow.test(x)).map(x=>'./'+x):[];
    const extras=[
      './models/skeletal-detailed-265c.glb?rev=265c',
      './models/skeletal-detailed-265c-report.json?rev=265c',
      './models/skull-native-266d.glb?rev=skull267',
      './models/skull-native-266d-report.json?rev=skull267',
      './models/triquetrum-extension.json?rev=245',
      './models/realistic-human-eye.glb?rev=2215',
      ...(event.data.organs?['./models/anatomy-organs.glb']:[]),
      ...(event.data.detail?['./models/digestive-structures.json',`./models/digestive-${event.data.detailMode==='detailed'?'detailed':'standard'}.glb`]:[]),
      ...(event.data.cardio?['./models/cardiovascular-structures.json',`./models/cardiovascular-${event.data.cardioMode==='detailed'?'detailed':'standard'}.glb`]:[]),
      ...(event.data.respiratory?['./models/respiratory-structures.json',`./models/respiratory-${event.data.respiratoryMode==='detailed'?'detailed':'standard'}.glb`]:[]),
      ...(event.data.nervous?['./models/nervous-structures.json',`./models/nervous-${event.data.nervousMode==='detailed'?'detailed':'standard'}.glb`]:[]),
      ...(event.data.lymphatic?['./models/lymphatic-structures.json',`./models/lymphatic-${event.data.lymphaticMode==='detailed'?'detailed':'standard'}.glb`]:[]),
      ...(event.data.urinary?['./models/urinary-structures.json',`./models/urinary-${event.data.urinaryMode==='detailed'?'detailed':'standard'}.glb`]:[]),
      ...(event.data.skullDetail?['./models/skull-structures.json','./models/skull-detailed.glb']:[])
    ];
    const urls=[...new Set([...SHELL,modelURL,...Object.keys(MODEL_INDEX_396R9).map(name=>'./models/'+name),...lessonModels,...extras].map(path=>{const u=new URL(path,self.location.href).href;return modelSpec396r9(u)?.url||u;}))];
    let completed=0;
    const missing=[];
    let offlineDenied396r9=false;
    for(const url of urls){
      if(modelSpec396r9(url)){
        let saved=null;try{saved=await sharedModel396r9(url,{download:full&&!offlineDenied396r9});if(saved&&(saved.status===429||saved.status===403))offlineDenied396r9=true;}catch(error){console.warn('[AnatomIQ] Shared model offline check:',url,error);}
        if(saved?.ok&&(await (await caches.open(VERIFIED_MODELS_396R9)).match(modelKey396r9(modelSpec396r9(url))))?.ok)completed++;else missing.push(new URL(url).pathname.split('/').pop());
        source?.postMessage({type:'OFFLINE_PROGRESS',completed,total:urls.length});
        continue;
      }
      let saved=await cache.match(url);
      // A currently active cache may have the same static model saved without a
      // query suffix, but readiness records must use THIS build's actual URL.
      if(!(await isValid(saved,url)))saved=null;
      if(!saved)saved=await verifiedAlias401(cache,url);
      if(!saved&&full&&!offlineDenied396r9){
        try{
          const response=await fetch(url,{cache:'no-cache'});
          if(response.status===429||response.status===403){offlineDenied396r9=true;throw new Error('Offline host denied HTTP '+response.status+' at '+new URL(url).hostname);}
          if(await isValid(response,url)){
            await cache.put(url,response.clone());
            if(modelAsset401(url))try{await (await caches.open(POLISH_MODELS)).put(url,response.clone());}catch(error){console.warn('[AnatomIQ] Model preservation:',error);}
            saved=await cache.match(url);
          }
        }catch(error){console.warn('[AnatomIQ] Offline asset not saved',url,error);}
      }
      if(saved&&await isValid(saved,url))completed++;
      else missing.push(new URL(url).pathname.split('/').slice(-2).join('/'));
      source?.postMessage({type:'OFFLINE_PROGRESS',completed,total:urls.length});
    }
    // Published student lessons are cached independently from the SW. Verify
    // that the exact lesson can also be reopened without raw.githubusercontent.
    const lesson=String(event.data.lessonURL||'');
    if(lesson){
      const safe=/^https:\/\/raw\.githubusercontent\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/.+\/lessons\/[a-z0-9-]+\.json$/i.test(lesson);
      urls.push(lesson);
      let stored=safe?await (await caches.open('anatomiq-public-lessons-v1')).match(lesson):null;
      if(!stored&&safe&&full&&!offlineDenied396r9){
        try{
          const local=/^https:\/\/raw\.githubusercontent\.com\/kelly-science\/anatomiq-3d\/main\/lessons\/[a-z0-9-]+\.json$/i.test(lesson) && lesson.includes('/main/');
          const source=local?'https://kelly-science.github.io/anatomiq-3d/lessons/'+lesson.split('/').pop():lesson;
          const res=await fetch(source,{cache:'default',credentials:'omit'});
          if(res.ok&&/json|text\/plain/i.test(res.headers.get('content-type')||'application/json')){
            const text=await res.clone().text();
            JSON.parse(text); // A parse failure must not result in "offline ready".
            await (await caches.open('anatomiq-public-lessons-v1')).put(lesson,res);
            stored=await (await caches.open('anatomiq-public-lessons-v1')).match(lesson);
          }
        }catch(error){console.warn('[AnatomIQ] Lesson not saved offline',error);}
      }
      if(stored?.ok)completed++;else missing.push('Published lesson JSON');
      source?.postMessage({type:'OFFLINE_PROGRESS',completed,total:urls.length});
    }
    // A status is never based on attempted downloads, earlier cache versions,
    // or the older persistent model cache: only current-build cache responses.
    const complete=completed===urls.length;diag404(complete?'offline-ready':'offline-incomplete');
    source?.postMessage({type:'OFFLINE_STATUS',route,complete,completed,total:urls.length,
      missing:missing.slice(0,15),message:complete?'All current app and model assets cached.':'Missing offline assets'});
  })().catch(error=>{
    diag404('offline-error');console.error('[AnatomIQ] Offline preparation error',error);
    source?.postMessage({type:'OFFLINE_STATUS',route:typeof event.data.route==='string'?event.data.route:'',complete:false,completed:0,total:0,
      missing:[],message:'Offline cache error: '+String(error?.message||error)});
  }));
});
