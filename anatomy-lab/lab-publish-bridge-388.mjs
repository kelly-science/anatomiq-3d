/** Anatomy Lab 388 — explicit opt-in to automatic school registration after GitHub publish.
 * No school mutations occur from the public GitHub page; a teacher-signed-in
 * Apps Script page performs registration after successful GitHub publication.
 */
import {SCRIPT_RE,readLabPublication} from './lab-settings-398.mjs?rev=398b';
export function prepareLabPublication400(){return readLabPublication(localStorage);}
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
