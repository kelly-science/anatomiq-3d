import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readLabDraft,saveLabDraft,readLabPublication,previewURL,SCRIPT_KEY} from '../anatomy-lab/lab-settings-398.mjs';
import {LAB_SETTINGS_KEY,DEFAULT_LAB_SETTINGS} from '../anatomy-lab/lab-policy.mjs';
const read=n=>readFileSync(new URL('../'+n,import.meta.url),'utf8');
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};};
const script='https://script.google.com/macros/s/abc123/exec';
const settings={...DEFAULT_LAB_SETTINGS,title:'Test activity',sourceKeys:['chapter'],hintLimit:2};
test('standalone editor restores legacy settings without migration or initial writes',()=>{
 const s=storage();assert.equal(readLabDraft(s).saved,false);assert.equal(s.getItem(LAB_SETTINGS_KEY),null);
 s.setItem(LAB_SETTINGS_KEY,JSON.stringify(settings));s.setItem(SCRIPT_KEY,script);
 assert.deepEqual(readLabDraft(s),{settings,scriptURL:script,saved:true});
});
test('saved config is read afresh at publication; cross-tab edits need no Studio reload',()=>{
 const s=storage();assert.throws(()=>readLabPublication(s),/Save Muscle Builder/);
 saveLabDraft(s,settings,script);assert.equal(readLabPublication(s).settings.hintLimit,2);
 saveLabDraft(s,{...settings,hintLimit:7},script);assert.equal(readLabPublication(s).settings.hintLimit,7);
 assert.match(read('anatomy-lab/lab-publish-bridge-388.mjs'),/readLabPublication\(localStorage\)/);
 assert.doesNotMatch(read('anatomy-lab/lab-publish-bridge-388.mjs'),/__AnatomIQLabTeacher387/);
});
test('invalid settings or script URL do not overwrite a saved configuration',()=>{
 const s=storage();saveLabDraft(s,settings,script);
 for(const [draft,url] of [[{...settings,hintLimit:11},script],[{...settings,sourceKeys:[]},script],[settings,'https://example.org/exec']]){
  assert.throws(()=>saveLabDraft(s,draft,url));assert.deepEqual(readLabPublication(s).settings,settings);assert.equal(s.getItem(SCRIPT_KEY),script);
 }
});
test('a failed configuration write rolls back the script URL',()=>{
 const s=storage();saveLabDraft(s,settings,script);const set=s.setItem;s.setItem=(key,value)=>{if(key===LAB_SETTINGS_KEY)throw Error('quota');set(key,value);};
 assert.throws(()=>saveLabDraft(s,{...settings,title:'Other'},'https://script.google.com/macros/s/other/exec'),/quota/);
 assert.equal(s.getItem(SCRIPT_KEY),script);assert.equal(readLabPublication(s).settings.title,settings.title);
});
test('missing or malformed saved publication configuration fails closed',()=>{
 const s=storage();saveLabDraft(s,settings,'');assert.throws(()=>readLabPublication(s),/valid school/);
 s.setItem(LAB_SETTINGS_KEY,'{invalid');assert.throws(()=>readLabPublication(s));
});
test('workspace is a real page and does not load the Studio or renderer',()=>{
 const html=read('muscle-builder.html'),editor=read('anatomy-lab/lab-studio-editor.mjs');
 assert.match(html,/id="lab-form"/);assert.match(html,/src="\.\/anatomy-lab\/lab-workspace-398\.mjs\?rev=398b"/);
 assert.doesNotMatch(html,/app\.js|three\.module|importmap|canvas-container/);
 assert.match(editor,/muscle-builder\.html/);assert.match(editor,/muscleButton\.target='_blank'/);assert.match(editor,/saveStudioDraft\(\)/);assert.doesNotMatch(editor,/panel\.innerHTML|al-teacher-editor-387/);
});
test('preview preserves GitHub Pages base path and returns to the dedicated editor',()=>{
 assert.equal(previewURL('https://kelly-science.github.io/anatomiq-3d/muscle-builder.html'),'https://kelly-science.github.io/anatomiq-3d/muscle-builder-play.html?anatomyLab=1&labReturn=setup');
 assert.equal(previewURL('http://localhost:8765/muscle-builder.html'),'http://localhost:8765/muscle-builder-play.html?anatomyLab=1&labReturn=setup');
 assert.match(read('anatomy-lab/lab.mjs'),/if\(!schoolMode\)location\.href=query\.get\('labReturn'\)==='setup'/);
});
test('preview cannot autosave modified geometry over the Studio draft or mount teacher publishing',()=>{
 const app=read('app.js'),runtime=read('anatomy-lab/lab-runtime-398b.mjs'),core=read('anatomy-lab/lab-runtime-core-398b.mjs');
 assert.match(app,/if\(aqRoute397\?\.startRuntime===false/);
 assert.doesNotMatch(app,/startLab386\(|initAnatomyLabPublisher388/);
 assert.match(app,/if\(teacherMode && labHost\)/);
 assert.doesNotMatch(runtime+core,/saveDraft\(|queueDraft\(|DRAFT_KEY[^\n]*setItem|initAnatomyLabPublisher388/);
});
