/** Pass 399: page navigation only. No credentials, GitHub requests or lesson writes. */
export const SECTIONS=Object.freeze({local:'Local publishing',github:'GitHub settings',exploration:'Exploration Lessons',guided:'Guided Lessons',practical:'Graded Practicals',muscle:'Muscle Builder'});
const descriptions={local:'Export the active lesson or create a fixed snapshot link.',github:'Connect or unlock the repository used by all live lesson types.',exploration:'Publish a lesson for independent anatomy exploration.',guided:'Publish activities and optionally track progress through school sign-in.',practical:'Publish the saved assessment and, when selected, register it with your school.',muscle:'Publish the anatomy source and register the saved Muscle Builder activity.'};
export function lessonPublicationKind(project){
 if(project?.practical?.graded===true)return 'practical';
 if(project?.guided?.free===false&&Array.isArray(project.guided.chapters)&&project.guided.chapters.some(a=>Array.isArray(a)&&a.length))return 'guided';
 return 'exploration';
}
export function publicationAllowed(section,project,labReady=false){
 const kind=lessonPublicationKind(project);
 if(section==='muscle'){
  if(kind==='practical')return 'Muscle Builder needs a non-graded anatomy source. Return to Studio and select a different lesson.';
  if(!labReady)return 'Muscle Builder registration is not ready. Open its setup page and save the activity and school URL.';
  return true;
 }
 if(!['exploration','guided','practical'].includes(section))return 'Choose a live lesson type before publishing.';
 if(section!==kind)return `The current lesson belongs to ${SECTIONS[kind]}. Select that section or edit the lesson in Studio.`;
 return true;
}
export function publicationState(project,ref,last){
 if(!ref)return 'No saved publication target';
 const same=last?.ref&&['owner','repo','branch','slug'].every(k=>last.ref[k]===ref[k]);
 if(!same)return 'Previously linked · live contents not verified';
 return last.snapshot===JSON.stringify(project)?'Published in this tab · school registration separate':'Modified since publication in this tab';
}
export function publicationURL(href,section){const u=new URL(href);if(section&&Object.hasOwn(SECTIONS,section)){u.searchParams.set('workspace','publishing');u.searchParams.set('section',section);}else if(u.searchParams.get('workspace')==='publishing'){u.searchParams.delete('workspace');u.searchParams.delete('section');}return u.href;}
export function sectionFromURL(href){const u=new URL(href);if(u.searchParams.get('workspace')!=='publishing')return null;const section=u.searchParams.get('section');return Object.hasOwn(SECTIONS,section)?section:null;}
export function createPublishingCenter({document,window,canOpen,isBusy,getProject,getIdentity,onOpen,onReturn,onStatus,hasLabBridge,onSection}){
 const $=id=>document.getElementById(id),page=$('share-dialog'),shell=document.querySelector('.app-shell'),root=document.documentElement;
 const buttons=[...page.querySelectorAll('[data-publish-section]')];
 let section=null,active=false,project=null,oldInert=false,oldAria=null,returnFocus=null,trackBeforeMuscle=null;
 const track=$('aiq283-track');
 function restoreTracking(){if(trackBeforeMuscle!==null){track.checked=trackBeforeMuscle;trackBeforeMuscle=null;}}
 function syncLab(){const lab=$('al-publish-enabled-388'),group=$('pc-lab-registration');if(group)group.hidden=section!=='muscle';if(lab)lab.checked=section==='muscle';if(section==='muscle')$('pc-muscle-status').textContent=hasLabBridge()?'Registration is included when you explicitly publish. Finish school registration after the GitHub upload; share only the resulting school link.':'School registration is not available yet. Reopen Studio online if it remains unavailable.';}
 function render(next){
  section=next;page.dataset.section=section;
  if(section==='muscle'){if(trackBeforeMuscle===null)trackBeforeMuscle=track.checked;track.checked=false;}else restoreTracking();
  const kind=lessonPublicationKind(project),local=section==='local',github=section==='github',muscle=section==='muscle',gradeSchool=project?.practical?.graded===true&&project.practical.tracking==='google';
  const allowed=publicationAllowed(section,project,muscle);
  for(const button of buttons){const selected=button.dataset.publishSection===section;button.setAttribute('aria-current',selected?'page':'false');}
  $('dialog-heading').textContent=SECTIONS[section];$('pc-description').textContent=descriptions[section];
  $('pc-lesson-title').textContent=project.t||'Untitled lesson';$('pc-lesson-type').textContent=SECTIONS[kind];$('pc-lesson-chapters').textContent=`${project.chapters?.length||1} chapter${project.chapters?.length===1?'':'s'}`;
  $('pc-lesson-state').textContent=getIdentity?.(project)||'';
  $('pc-local').hidden=!local;$('pc-github').hidden=!github;$('pc-live').hidden=local||github;$('cloud-publishing').hidden=local;
  $('pc-local-restricted').hidden=!gradeSchool;$('generate-student-link').hidden=gradeSchool;
  $('pc-live-controls').hidden=allowed!==true;$('pc-live-notice').textContent=allowed===true?'Review the current lesson and permanent URL before publishing.':(local||github?'':allowed);
  $('pc-muscle').hidden=!muscle;$('pc-school').hidden=muscle;$('pc-tracking-label').hidden=gradeSchool||!(project?.guided?.free===false&&project.guided.chapters?.some(a=>Array.isArray(a)&&a.length));
  $('cloud-publish').textContent=muscle?'Publish & Register Muscle Builder':gradeSchool?'Publish & Register School Practical':'Publish / Update Live Lesson';
  syncLab();onSection?.(section);
 }
 function select(next,{history=true,focus=true}={}){
  if(!active||!Object.hasOwn(SECTIONS,next))return false;
  if(isBusy()){onStatus('Publication is in progress. Finish the current operation before changing sections.',true);return false;}
  render(next);
  if(history)window.history.replaceState(window.history.state,'',publicationURL(window.location.href,next));
  if(focus)$('dialog-heading').focus();return true;
 }
 function open(next,{history=true}={}){
  if(!canOpen())return false;
  if(active)return select(next||section);
  if(isBusy()){onStatus('Finish the current publication operation first.',true);return false;}
  try{project=getProject();onOpen();}catch(error){onStatus(String(error.message||error),true);window.alert?.(String(error.message||error));return false;}
  returnFocus=document.activeElement;oldInert=shell.inert;oldAria=shell.getAttribute('aria-hidden');
  active=true;page.hidden=false;shell.inert=true;shell.setAttribute('aria-hidden','true');root.dataset.aiqPublishing='true';
  render(Object.hasOwn(SECTIONS,next)?next:lessonPublicationKind(project));
  if(history)window.history.pushState({...window.history.state,aiqPublish399:true},'',publicationURL(window.location.href,section));
  $('dialog-heading').focus();return true;
 }
 function hide(){
  if(!active)return;
  restoreTracking();section=null;delete page.dataset.section;syncLab();active=false;page.hidden=true;shell.inert=oldInert;
  if(oldAria===null)shell.removeAttribute('aria-hidden');else shell.setAttribute('aria-hidden',oldAria);
  delete root.dataset.aiqPublishing;onReturn();if(returnFocus?.getClientRects?.().length)returnFocus.focus();else document.querySelector('#studio-menubar .menu-trigger')?.focus();
 }
 function close(){if(!active)return;if(isBusy()){onStatus('Publication is in progress. Finish the current operation before returning.',true);return;}if(window.history.state?.aiqPublish399){window.history.back();}else{window.history.replaceState(window.history.state,'',publicationURL(window.location.href,null));hide();}}
 for(const button of buttons)button.addEventListener('click',()=>select(button.dataset.publishSection));
 $('pc-connect-shortcut').addEventListener('click',()=>select('github'));
 $('close-dialog').addEventListener('click',close);
 page.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();close();}event.stopPropagation();});
 window.addEventListener('anatomiq:lab-publisher-ready',()=>{if(active)syncLab();});
 window.addEventListener('popstate',()=>{
  const next=sectionFromURL(window.location.href);
  if(active&&isBusy()){window.history.pushState({...window.history.state,aiqPublish399:true},'',publicationURL(window.location.href,section));onStatus('Finish the current publication operation first.',true);return;}
  if(next){if(active)select(next,{history:false});else open(next,{history:false});}else hide();
 });
 return {open,select,close,refreshIdentity(){if(active){try{project=getProject();$('pc-lesson-state').textContent=getIdentity?.(project)||'';}catch{}}},get active(){return active;},get section(){return section;},
  // A fresh document may restore a different draft or workspace tab. Never infer a publishing target from the URL alone.
  resetReloadRoute(){if(!active&&new URL(window.location.href).searchParams.get('workspace')==='publishing')window.history.replaceState(window.history.state,'',publicationURL(window.location.href,null));}
 };
}
