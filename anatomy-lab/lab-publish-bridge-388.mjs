/** Anatomy Lab 388 — explicit opt-in to automatic school registration after GitHub publish.
 * No school mutations occur from the public GitHub page; a teacher-signed-in
 * Apps Script page performs registration after successful GitHub publication.
 */
import {SCRIPT_RE,readLabPublication} from './lab-settings-398.mjs?rev=398b';
function requestId(){const bytes=new Uint8Array(16);crypto.getRandomValues(bytes);return [...bytes].map(b=>b.toString(16).padStart(2,'0')).join('');}
function encode(raw){const bytes=new TextEncoder().encode(JSON.stringify(raw));return btoa([...bytes].map(v=>String.fromCharCode(v)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
export function buildLabPublishURL(scriptURL,lessonURL,settings,id){
  if(!SCRIPT_RE.test(scriptURL))throw Error('Save your school Apps Script /exec URL in Anatomy Lab Setup first.');
  const url=new URL(lessonURL);
  if(url.origin!=='https://kelly-science.github.io'||!url.pathname.startsWith('/anatomiq-3d/')||!url.hash.startsWith('#lesson='))throw Error('Expected a published AnatomIQ lesson link.');
  if(!/^[a-f0-9]{32}$/.test(id))throw Error('Invalid publication request identity.');
  const payload=encode({requestId:id,lessonUrl:url.href,settings});
  if(payload.length>4000)throw Error('Anatomy Lab settings are too large to register.');
  return `${scriptURL.replace(/\/$/,'')}?view=publish-lab&payload=${payload}`;
}
export function initAnatomyLabPublisher388(){
  if(document.getElementById('al-publish-388'))return;
  const publish=document.getElementById('cloud-publish');if(!publish)return;
  const box=document.createElement('label');box.id='al-publish-388';box.style.cssText='display:flex;align-items:center;gap:10px;margin:12px 0;padding:13px 15px;border:1px solid #676073;border-radius:12px;color:#e9e5f3;cursor:pointer;background:#292a33';
  const toggle=document.createElement('input');toggle.type='checkbox';toggle.id='al-publish-enabled-388';box.append(toggle,document.createTextNode('Register Anatomy Lab in school dashboard after publishing'));
  const message=document.createElement('p');message.id='al-publish-status-388';message.style.cssText='margin:7px 0;color:#c8bce1;font-size:12px';
  const recovery=document.createElement('button');recovery.type='button';recovery.textContent='Finish school registration';recovery.hidden=true;recovery.style.cssText='margin:9px 0;border:1px solid #9c90b4;border-radius:10px;padding:10px;background:#373540;color:white;cursor:pointer';
  const group=document.createElement('div');group.id='pc-lab-registration';group.hidden=true;group.append(box,message,recovery);publish.parentElement.insertBefore(group,publish);
  toggle.disabled=true;
  window.dispatchEvent(new Event('anatomiq:lab-publisher-ready'));
  let pending=null;
  publish.addEventListener('click',event=>{
    pending=null;recovery.hidden=true;recovery.onclick=null;message.textContent='';
    if(!toggle.checked)return;
    let draft;
    try{draft=readLabPublication(localStorage);}
    catch(error){event.preventDefault();event.stopImmediatePropagation();message.textContent=String(error.message||error);return;}
    // Read the saved configuration at the moment of explicit publication, even if edited in a separate tab.
    pending={id:requestId(),settings:draft.settings,url:draft.scriptURL};
    recovery.hidden=true;message.textContent='Publishing to GitHub; confirm any existing-lesson overwrite here.';
  },true);
  window.addEventListener('anatomiq:cloud-published',event=>{
    if(!pending)return;
    try{
      const link=buildLabPublishURL(pending.url,event.detail?.lessonUrl,pending.settings,pending.id);
      recovery.hidden=false;recovery.onclick=()=>window.open(link,'_blank','noopener');
      message.textContent='GitHub published. Click Finish school registration to open the school tab.';
    }catch(error){message.textContent='School registration was not opened: '+(error.message||error);}
    finally{pending=null;}
  });
  window.addEventListener('anatomiq:cloud-publish-finished',()=>{
    if(!pending)return;
    pending=null;
    message.textContent='GitHub publication did not complete. School registration was not started. Check the publishing status and retry.';
  });
}
