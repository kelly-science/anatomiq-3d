/** Shared teacher configuration boundary. Existing storage keys remain unchanged. */
import {DEFAULT_LAB_SETTINGS,LAB_SETTINGS_KEY,normalizeLabSettings} from './lab-policy.mjs?rev=396';
export const SCRIPT_KEY='anatomiq-lab-script-url-388';
export const SCRIPT_RE=/^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+|macros)\/s\/[A-Za-z0-9_-]+\/exec\/?$/;
export function readLabDraft(storage){
 const raw=storage.getItem(LAB_SETTINGS_KEY);
 const settings=raw===null?normalizeLabSettings(DEFAULT_LAB_SETTINGS):normalizeLabSettings(JSON.parse(raw));
 return {settings,scriptURL:storage.getItem(SCRIPT_KEY)||'',saved:raw!==null};
}
export function saveLabDraft(storage,settings,scriptURL){
 const normalized=normalizeLabSettings(settings);const url=String(scriptURL||'').trim();
 if(url&&!SCRIPT_RE.test(url))throw Error('Enter a valid Google Apps Script /exec URL.');
 const old=storage.getItem(SCRIPT_KEY);
 storage.setItem(SCRIPT_KEY,url);
 try{storage.setItem(LAB_SETTINGS_KEY,JSON.stringify(normalized));}
 catch(error){try{if(old===null)storage.removeItem(SCRIPT_KEY);else storage.setItem(SCRIPT_KEY,old);}catch{}throw error;}
 return {settings:normalized,scriptURL:url,saved:true};
}
export function readLabPublication(storage){
 const draft=readLabDraft(storage);
 if(!draft.saved||!SCRIPT_RE.test(draft.scriptURL))throw Error('Save Muscle Builder settings and a valid school Apps Script /exec URL first.');
 return draft;
}
export function previewURL(base){return new URL('./muscle-builder-play.html?anatomyLab=1&labReturn=setup',base).href;}
