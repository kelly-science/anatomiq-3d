import {readLabDraft,saveLabDraft,previewURL,SCRIPT_KEY} from './lab-settings-398.mjs?rev=398b';
import {DEFAULT_LAB_SETTINGS,LAB_SETTINGS_KEY} from './lab-policy.mjs?rev=396';
const $=id=>document.getElementById(id),form=$('lab-form'),status=$('status');
let dirty=false,conflict=false;
function message(text,error=false){status.textContent=text;status.dataset.error=String(error);}
function draw({settings:s,scriptURL}){
 $('title').value=s.title;$('challenge').value=s.placementChallenge;$('max').value=s.maxIncorrect;$('hints').value=s.hintLimit;$('shuffle').checked=s.shuffleMuscles;$('script-url').value=scriptURL;
 for(const cb of form.querySelectorAll('[name=source]'))cb.checked=s.sourceKeys.includes(cb.value);
}
function read(){return {title:$('title').value,sourceKeys:[...form.querySelectorAll('[name=source]:checked')].map(cb=>cb.value),placementChallenge:$('challenge').value,maxIncorrect:$('max').valueAsNumber,hintLimit:$('hints').valueAsNumber,shuffleMuscles:$('shuffle').checked};}
function save(){
 if(conflict){message('Settings changed in another tab. Reload this page before saving.',true);return false;}
 if(!form.reportValidity())return false;
 try{saveLabDraft(localStorage,read(),$('script-url').value);dirty=false;message('Draft saved locally.');return true;}
 catch(error){message(String(error.message||error),true);return false;}
}
try{const draft=readLabDraft(localStorage);draw(draft);message(draft.saved?'Saved draft restored.':'New activity — save your settings before publishing.');}
catch(error){draw({settings:DEFAULT_LAB_SETTINGS,scriptURL:''});message('Saved settings could not be read. Review the form before saving. '+String(error.message||error),true);}
form.addEventListener('input',()=>{dirty=true;message('Unsaved changes');});
form.addEventListener('submit',event=>{event.preventDefault();save();});
$('preview').addEventListener('click',()=>{if(save())location.assign(previewURL(location.href));});
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
// A separate tab can save a draft while this page is open. Never overwrite silently.
window.addEventListener('storage',event=>{if(event.key===LAB_SETTINGS_KEY||event.key===SCRIPT_KEY){
 if(dirty){conflict=true;message('Settings changed in another tab. Reload this page before saving.',true);return;}
 try{draw(readLabDraft(localStorage));message('Saved settings refreshed.');}catch(error){message(String(error.message||error),true);}
}});
