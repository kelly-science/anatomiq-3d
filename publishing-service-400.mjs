/** One teacher publication transaction. The backend owns school registration; no tokens in receipts. */
import {validateProject} from './scene-codec.js';
import {lessonRef,studentLink,publishToGitHub} from './lesson-publishing.js?rev=396r9';
import {schoolScriptURL,validatePracticalPublication,practicalRegistrationURL,validateSchoolPublicationAck} from './practical-publish-362.mjs?rev=362';
import {normalizeLabSettings} from './anatomy-lab/lab-policy.mjs?rev=396';
import {buildLabPublishURL} from './anatomy-lab/lab-publish-bridge-388.mjs?rev=403';
import {publicationAllowed} from './publishing-center-399.mjs?rev=403';
const BASE='https://kelly-science.github.io/anatomiq-3d/';
export function sameTarget(a,b){return Boolean(a&&b&&a.owner.toLowerCase()===b.owner.toLowerCase()&&a.repo.toLowerCase()===b.repo.toLowerCase()&&a.branch===b.branch&&a.slug===b.slug);}
export function preparePublication({project,ref,verified,section,selectedTracking=false,schoolURL='',lab=null,requestId,origin,wrapTracked,validTracked}){
 const p=validateProject(structuredClone(project));
 const r=lessonRef(ref.owner,ref.repo,ref.branch,ref.slug);
 if(!verified||!sameTarget(r,{...verified,slug:r.slug}))throw Error('Repository settings changed. Disconnect and reconnect before publishing.');
 const allowed=publicationAllowed(section,p,Boolean(lab?.saved));if(allowed!==true)throw Error(allowed);
 const guided=p.guided?.free===false&&p.guided.chapters?.some(a=>Array.isArray(a)&&a.length);
 const practical=p.practical?.graded===true&&p.practical.tracking==='google';
 if(practical&&guided&&p.practical.practicalOnly!==true)throw Error('School-tracked mixed grading requires a unified Google backend. Use Practical Only or publish Guided activities separately. Nothing was published.');
 if(selectedTracking&&!guided&&!practical)throw Error('School tracking requires saved Guided activities.');
 const mode=section==='muscle'?'muscle':practical?'practical':selectedTracking?'guided':'standard';
 if(mode!=='standard'&&(r.owner.toLowerCase()!=='kelly-science'||!['anatomiq-3d','anatomiq-lessons'].includes(r.repo.toLowerCase())))throw Error('School tracking supports the kelly-science/anatomiq-3d and anatomiq-lessons repositories.');
 const standard=studentLink(BASE,r),embed=studentLink(BASE,r,{embed:true});
 let registration=null,tracked='';
 if(mode==='practical'){
  const policy=validatePracticalPublication(p.practical);
  if(policy.chapters.some(n=>n>=p.chapters.length))throw Error('Assessment chapters do not exist in this lesson.');
  const script=schoolScriptURL(schoolURL);
  registration={kind:mode,script,requestId,url:practicalRegistrationURL(script,{lessonUrl:standard,title:p.t.trim().slice(0,120),chapters:policy.chapters,allowRetakes:policy.allowRetakes,requestId,origin})};
 }else if(mode==='muscle'){
  registration={kind:mode,requestId,url:buildLabPublishURL(lab.scriptURL,standard,normalizeLabSettings(lab.settings),requestId)};
 }else if(mode==='guided'){
  tracked=wrapTracked?.(standard)||'';
  if(!validTracked?.(tracked,standard))throw Error('The school-tracked student link could not be generated. Nothing was published.');
 }
 return {project:p,ref:r,section,mode,standard,embed,tracked,registration};
}
export async function executePublication(plan,{token,confirmOverwrite,publish=publishToGitHub,preview,saveLocal,onCommitted}){
 globalThis.AnatomIQDiagnostics404?.record('github-start');
 let result;try{result=await publish({ref:plan.ref,project:plan.project,token,confirmOverwrite});}catch(error){globalThis.AnatomIQDiagnostics404?.record('github-failed');throw error;}
 if(result.cancelled){globalThis.AnatomIQDiagnostics404?.record('github-cancelled');return {cancelled:true};}
 if(!result.commit){globalThis.AnatomIQDiagnostics404?.record('github-failed');throw Error('GitHub did not confirm the publication commit.');}
 globalThis.AnatomIQDiagnostics404?.record('github-confirmed');if(plan.registration)globalThis.AnatomIQDiagnostics404?.record('registration-pending');
 const receipt={...plan,commit:result.commit,updated:result.updated,stage:plan.registration?'registration-pending':'github-published',warnings:[],schoolLink:''};
 // Record the commit before any optional operation. No second GitHub upload on retry.
 for(const [label,action] of [['Publication receipt',onCommitted],['Local library save',saveLocal],['Schoology preview',preview]]){
  if(!action)continue;
  try{await action(receipt);}catch(error){globalThis.AnatomIQDiagnostics404?.record({'Publication receipt':'publication-receipt-failed','Local library save':'publication-library-failed','Schoology preview':'publication-preview-failed'}[label]);receipt.warnings.push(`${label} failed: ${String(error?.message||error)}`);}
 }
 return receipt;
}
export function registrationRetry(receipt){if(!receipt?.commit||!receipt.registration||receipt.stage!=='registration-pending')throw Error('No pending school registration for this publication.');return receipt.registration.url;}
export function acceptPracticalAck(receipt,event){
 if(receipt?.stage!=='registration-pending'||receipt.registration?.kind!=='practical')return false;
 const ack=validateSchoolPublicationAck(event,receipt.registration.requestId,receipt.registration.script);
 if(!ack)return false;
 globalThis.AnatomIQDiagnostics404?.record('registration-confirmed');receipt.stage='school-registered';receipt.schoolLink=ack.url;return true;
}
