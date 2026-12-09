/** AnatomIQ Studio 2.2.6 — static, teacher-owned GitHub lesson publishing.
 * Fine-grained personal access tokens are ONLY accepted as function arguments.
 * Never put authentication in URLs, localStorage, Cache Storage or student files.
 */
import {validateProject} from './scene-codec.js';

export const PUBLIC_LESSON_CACHE='anatomiq-public-lessons-v1';
const API='https://api.github.com';
const RAW='https://raw.githubusercontent.com';
const MAX_JSON=160_000;

export function normalizeSlug(value){
  const slug=String(value||'').trim().toLowerCase().normalize('NFKD')
    .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,62).replace(/-+$/,'');
  if(!slug)throw new Error('Enter a lesson URL name containing letters or numbers.');
  return slug;
}
function accountPart(value,kind){
  const s=String(value||'').trim();
  if(kind==='owner' && (!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(s)))throw new Error('Enter a valid GitHub owner (username or organization).');
  if(kind==='repo' && (!/^[a-z0-9_.-]{1,100}$/i.test(s)||s==='.'||s==='..'||s.endsWith('.git')))throw new Error('Enter a valid repository name.');
  return s;
}
export function normalizeRepo(owner,repo,branch='main'){
  owner=accountPart(owner,'owner');repo=accountPart(repo,'repo');
  branch=String(branch||'').trim();
  if(!branch || branch.length>160 || !/^[a-z0-9._/-]+$/i.test(branch) || /(?:^|\/)\.|\.\.|\/\/|\/\.$|\/$|^\//.test(branch) || branch.endsWith('.lock'))
    throw new Error('Enter a valid existing Git branch name.');
  return {owner,repo,branch};
}
export function lessonRef(owner,repo,branch,slug){
  const r=normalizeRepo(owner,repo,branch);return {...r,slug:normalizeSlug(slug)};
}
export function lessonPath(ref){return `lessons/${ref.slug}.json`;}
export function encodePublicReference(ref){
  const p=lessonRef(ref.owner,ref.repo,ref.branch,ref.slug);
  return `${p.owner}/${p.repo}/${p.slug}@${encodeURIComponent(p.branch)}`;
}
export function parsePublicReference(hash){
  if(!hash.startsWith('#lesson='))throw new Error('Not a live lesson URL.');
  const segment=hash.slice('#lesson='.length);
  if(segment.length>480 || !segment.includes('@'))throw new Error('Invalid live lesson reference.');
  const at=segment.lastIndexOf('@'), path=segment.slice(0,at).split('/');
  if(path.length!==3)throw new Error('Live lesson URL needs owner/repository/lesson.');
  let branch;
  try{branch=decodeURIComponent(segment.slice(at+1));}catch{throw new Error('Invalid branch encoding in lesson URL.');}
  const r=lessonRef(path[0],path[1],branch,path[2]);
  if(encodePublicReference(r)!==segment)throw new Error('Malformed live lesson URL.');
  return r;
}
export function studentLink(base,ref,{embed=false}={}){
  const url=new URL(base);
  url.hash='lesson='+encodePublicReference(ref);url.search='';
  if(embed)url.pathname=new URL('./schoology-embed.html',url).pathname; // ANATOMIQ_SCHOOLOGY_EMBED_373
  return url.href;
}
export function rawLessonURL(ref){
  const r=lessonRef(ref.owner,ref.repo,ref.branch,ref.slug);
  return `${RAW}/${encodeURIComponent(r.owner)}/${encodeURIComponent(r.repo)}/${r.branch.split('/').map(encodeURIComponent).join('/')}/${lessonPath(r)}`;
}
export function resolveLessonMedia(ref,source){
  if(typeof source!=='string')return '';
  // Fully qualified HTTPS image links can be hosted anywhere.
  if(/^https:\/\//i.test(source))return source;
  const path=source.replace(/^\.\//,'');
  if(!/^(?:media|images)\/[a-z0-9_.\/-]+$/i.test(path)||path.split('/').includes('..'))return '';
  const r=lessonRef(ref.owner,ref.repo,ref.branch,ref.slug);
  const pages=classroomPagesBase396r7(r);
  if(pages)return pages+path.split('/').map(encodeURIComponent).join('/');
  return `${RAW}/${encodeURIComponent(r.owner)}/${encodeURIComponent(r.repo)}/${r.branch.split('/').map(encodeURIComponent).join('/')}/${path.split('/').map(encodeURIComponent).join('/')}`;
}
export function contentsEndpoint(ref){
  const r=lessonRef(ref.owner,ref.repo,ref.branch,ref.slug);
  return `${API}/repos/${encodeURIComponent(r.owner)}/${encodeURIComponent(r.repo)}/contents/${lessonPath(r)}`;
}
function apiHeaders(token){
  if(typeof token!=='string'||!token.trim())throw new Error('Connect GitHub before publishing.');
  return {'Accept':'application/vnd.github+json','Authorization':`Bearer ${token.trim()}`,'X-GitHub-Api-Version':'2022-11-28'};
}
async function apiJSON(response,what){
  let json={};try{json=await response.json();}catch{}
  if(!response.ok){
    const helpful=response.status===401?'Token invalid or expired.':response.status===403?'Permission denied or API rate-limited. Check Contents: Read and write and the selected repository.':response.status===404?'Repository, branch, or file not found (or token has no access).':response.status===409?'GitHub rejected a conflicting edit. Refresh and publish again.':String(json?.message||response.statusText||response.status);
    throw new Error(`${what}: ${helpful}`);
  }
  return json;
}
export async function verifyPublishingRepository({owner,repo,token,fetchFn=fetch}){
  owner=accountPart(owner,'owner');repo=accountPart(repo,'repo');
  const response=await fetchFn(`${API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,{headers:apiHeaders(token),cache:'no-store'});
  const json=await apiJSON(response,'Could not connect to GitHub');
  if(json.private!==false)throw new Error('This repository is private. Student lessons require a public repository.');
  const result=normalizeRepo(owner,repo,json.default_branch);
  return {...result,fullName:json.full_name||`${owner}/${repo}`};
}
function utf8Base64(text){
  const bytes=new TextEncoder().encode(text);let binary='';
  // Small chunks avoid call-stack overflows and preserve unicode labels.
  for(let i=0;i<bytes.length;i+=8192){binary+=String.fromCharCode(...bytes.slice(i,i+8192));}
  return btoa(binary);
}
export async function publishToGitHub({ref,token,project,confirmOverwrite=async()=>false,fetchFn=fetch}){
  const data=validateProject(structuredClone(project));
  const r=lessonRef(ref.owner,ref.repo,ref.branch,ref.slug);
  const json=JSON.stringify(data,null,2)+'\n';
  if(new TextEncoder().encode(json).length>MAX_JSON)throw new Error('Lesson JSON exceeds 160 KB. Reduce large descriptions before publishing.');
  const uri=contentsEndpoint(r),header=apiHeaders(token);
  // Fetch the current SHA. This protects against overwriting concurrent edits.
  const currentRes=await fetchFn(`${uri}?ref=${encodeURIComponent(r.branch)}`,{headers:header,cache:'no-store'});
  let sha;
  if(currentRes.status===404){
    // Ensure 404 means the *file* is absent, not a wrong repository or branch.
    const branchRes=await fetchFn(`${API}/repos/${encodeURIComponent(r.owner)}/${encodeURIComponent(r.repo)}/branches/${encodeURIComponent(r.branch)}`,{headers:header,cache:'no-store'});
    await apiJSON(branchRes,'Cannot find publishing branch');
  }else{
    const current=await apiJSON(currentRes,'Cannot inspect lesson file');
    if(current.type!=='file'||typeof current.sha!=='string')throw new Error('This URL is not a normal GitHub file.');
    if(!await confirmOverwrite(r))return {cancelled:true};
    sha=current.sha;
  }
  const body={message:`AnatomIQ Studio: ${sha?'Update':'Publish'} ${data.t}`,content:utf8Base64(json),branch:r.branch};
  if(sha)body.sha=sha;
  const result=await apiJSON(await fetchFn(uri,{method:'PUT',headers:{...header,'Content-Type':'application/json'},body:JSON.stringify(body)}),'GitHub publish failed');
  if(!result.commit?.sha)throw new Error('GitHub did not confirm the publication commit.');
  return {cancelled:false,updated:Boolean(sha),commit:result.commit.sha,ref:r};
}
// ANATOMIQ_CLASSROOM_NETWORK_396R7
// Only the known Pages deployment mirrors main. Never map other branches/repos.
function classroomPagesBase396r7(ref){
  return ref.owner.toLowerCase()==='kelly-science' && ref.repo.toLowerCase()==='anatomiq-3d' && ref.branch==='main'
    ? 'https://kelly-science.github.io/anatomiq-3d/' : null;
}
const classroomCooldown396r7=new Map();
function classroomUntil396r7(origin){
  let stored=0;try{stored=Number(globalThis.sessionStorage?.getItem('aiq-network-cooldown:'+origin))||0;}catch{}
  return Math.max(stored,classroomCooldown396r7.get(origin)||0);
}
function classroomRateError396r7(origin,until){
  const e=new Error('Lesson host rate limit exceeded ('+new URL(origin).hostname+'). Try again in about '+Math.max(1,Math.ceil((until-Date.now())/60000))+' minute(s); avoid repeated refreshes.');
  e.rateLimited=true;return e;
}
async function classroomRequest396r7(url,fetchFn,cacheMode){
  const origin=new URL(url).origin,now=Date.now(),until=classroomUntil396r7(origin);
  if(until>now)throw classroomRateError396r7(origin,until);
  const res=await fetchFn(url,{cache:cacheMode,credentials:'omit',redirect:'follow'});
  if(res.status===429||res.status===403){
    // A 403 can also be a school network policy denial; do not hammer it.
    const retry=res.headers.get('retry-after');
    const parsed=retry && /^\d+(?:\.\d+)?$/.test(retry)?now+Number(retry)*1000:Date.parse(retry||'');
    const reset=Number(res.headers.get('x-ratelimit-reset')||0)*1000;
    const end=Math.max(now+60000,Number.isFinite(parsed)?parsed:0,Number.isFinite(reset)?reset:0);
    classroomCooldown396r7.set(origin,end);
    try{globalThis.sessionStorage?.setItem('aiq-network-cooldown:'+origin,String(end));}catch{}
    console.warn('[AnatomIQ] Lesson request denied:',url,'HTTP',res.status);
    if(res.status===403&&!retry&&!reset){const e=new Error('Lesson host denied access (HTTP 403: '+new URL(origin).hostname+'). It may be rate-limited or blocked by your network. Wait before retrying.');e.rateLimited=true;throw e;}
    const e=classroomRateError396r7(origin,end);e.message+=' HTTP '+res.status+' at '+url;e.rateLimited=true;throw e;
  }
  return res;
}
export async function fetchPublicLesson(ref,{fetchFn=fetch,cacheStorage=globalThis.caches,student=false,cacheWrite=true,allowCached=true,online=globalThis.navigator?.onLine!==false}={}){
  const r=lessonRef(ref.owner,ref.repo,ref.branch,ref.slug);
  const url=rawLessonURL(r); // Keep legacy cache identity and offline readiness protocol.
  const base=student?classroomPagesBase396r7(r):null;
  const pages=base?base+lessonPath(r):null;
  let cache;try{cache=await cacheStorage?.open(PUBLIC_LESSON_CACHE);}catch{}
  try{
    // 409: published policies are mutable. Revalidate JSON on every online launch.
    // Explicit offline launches never make a network request. Keep the same cache key.
    if(student && !online)throw new Error('Device is offline');
    const res=await classroomRequest396r7(pages||url,fetchFn,'no-cache');
    // 396r9: never send our Pages student lesson requests to raw GitHub.
    if(pages&&res.status===404)throw new Error('This lesson has not been published to GitHub Pages yet (HTTP 404: '+pages+'). Ask your teacher to check deployment.');
    if(!res.ok)throw new Error(res.status===404?'This lesson has not been published, is private, or the URL is incorrect.':`HTTP ${res.status} from ${new URL(res.url||pages||url).hostname}`);
    const text=await res.text();
    if(new TextEncoder().encode(text).length>MAX_JSON)throw new Error('Published lesson exceeds 160 KB.');
    const project=validateProject(JSON.parse(text));
    if(cacheWrite)try{await cache?.put(url,new Response(text,{headers:{'Content-Type':'application/json'}}));}catch{}
    return {project,offline:false};
  }catch(error){
    let old;
    if(allowCached)try{old=await cache?.match(url);}catch{}
    if(old?.ok)try{return {project:validateProject(await old.json()),offline:true};}catch{}
    const e=new Error(`Could not retrieve GitHub lesson: ${error.message}.`);
    e.rateLimited=!!error.rateLimited;throw e;
  }
}

// ANATOMIQ_SCHOOLOGY_EMBED_373: same GitHub connection; optional JPEG alongside lesson.
// The parent lesson was already confirmed/published before calling this helper.
export async function publishSchoologyPreview373({ref,token,dataUrl,fetchFn=fetch}){
  const r=lessonRef(ref.owner,ref.repo,ref.branch,ref.slug);
  const path=`lessons/previews/${r.slug}.jpg`;
  if(typeof dataUrl!=='string'||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(dataUrl)||dataUrl.length>550000)
    throw new Error('Invalid or oversized JPEG Schoology preview.');
  const endpoint=`${API}/repos/${encodeURIComponent(r.owner)}/${encodeURIComponent(r.repo)}/contents/${path}`;
  const headers=apiHeaders(token);
  const current=await fetchFn(`${endpoint}?ref=${encodeURIComponent(r.branch)}`,{headers,cache:'no-store'});
  const body={message:`AnatomIQ: Update Schoology preview ${r.slug}`,content:dataUrl.slice('data:image/jpeg;base64,'.length),branch:r.branch};
  if(current.status!==404){
    const info=await apiJSON(current,'Cannot inspect existing Schoology image');
    if(info.type!=='file'||typeof info.sha!=='string')throw new Error('Existing preview path is not a normal GitHub file.');
    body.sha=info.sha;
  }
  const response=await fetchFn(endpoint,{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const result=await apiJSON(response,'Schoology preview upload failed');
  if(!result.commit?.sha)throw new Error('GitHub did not confirm the preview upload.');
  return {ok:true,commit:result.commit.sha};
}
