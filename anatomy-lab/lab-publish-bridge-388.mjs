/** Anatomy Lab 388 — explicit opt-in to automatic school registration after GitHub publish.
 * No school mutations occur from the public GitHub page; a teacher-signed-in
 * Apps Script page performs registration after successful GitHub publication.
 */
const SCRIPT_RE=/^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+|macros)\/s\/[A-Za-z0-9_-]+\/exec\/?$/;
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
  publish.parentElement.insertBefore(box,publish);box.after(message,recovery);
  let pending=null;
  publish.addEventListener('click',event=>{
    if(!toggle.checked)return;
    const editor=window.__AnatomIQLabTeacher387;
    const url=editor?.getScriptURL?.()||'';
    if(!SCRIPT_RE.test(url)||!editor?.getConfig){
      event.preventDefault();event.stopImmediatePropagation();
      message.textContent='Open Edit → Anatomy Lab Setup, save the school Apps Script /exec URL and settings, then publish.';
      return;
    }
    // Pre-open only on the explicit publish click; avoids popup blockers after async GitHub upload.
    let popup=null;
    try{popup=window.open('about:blank','_blank');
      if(popup){popup.document.title='AnatomIQ School Registration';popup.document.body.textContent='Publishing lesson to GitHub. School registration will follow after it succeeds…';}}
    catch(_){popup=null;}
    pending={id:requestId(),settings:editor.getConfig(),url,popup};
    recovery.hidden=true;message.textContent='Publishing to GitHub; school registration will follow.';
  },true);
  window.addEventListener('anatomiq:cloud-published',event=>{
    if(!pending)return;
    try{
      const link=buildLabPublishURL(pending.url,event.detail?.lessonUrl,pending.settings,pending.id);
      recovery.hidden=false;recovery.onclick=()=>window.open(link,'_blank','noopener');
      if(pending.popup&&!pending.popup.closed){pending.popup.location.href=link;message.textContent='GitHub published. Continue registration in the school tab.';}
      else message.textContent='GitHub published. Click Finish school registration to open the school tab.';
    }catch(error){message.textContent='School registration was not opened: '+(error.message||error);}
    finally{pending=null;}
  });
}
