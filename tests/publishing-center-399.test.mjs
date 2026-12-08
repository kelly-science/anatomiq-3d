import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {SECTIONS,lessonPublicationKind,publicationAllowed,publicationState,publicationURL,sectionFromURL,createPublishingCenter} from '../publishing-center-399.mjs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const base='http://localhost:8765/?test=1';
const exploration={t:'Anatomy',chapters:[{},{}],guided:{free:true,chapters:[[]]}};
const guided={...exploration,guided:{free:false,chapters:[[{type:'identify'}]]}};
const practical={...guided,practical:{graded:true,tracking:'google'}};
function fixture({project=exploration,allowed=true,bridge=true}={}){
 const nodes=new Map();function node(id){if(nodes.has(id))return nodes.get(id);const attrs=new Map(),events=new Map();const n={id,dataset:{},hidden:false,inert:false,checked:false,textContent:'',setAttribute(k,v){attrs.set(k,v);},getAttribute:k=>attrs.get(k)??null,removeAttribute:k=>attrs.delete(k),addEventListener(k,v){events.set(k,v);},fire(k,event={}){events.get(k)?.(event);},focus(){doc.activeElement=this;},getClientRects:()=>[{}]};nodes.set(id,n);return n;}
 const page=node('share-dialog'),shell=node('shell'),root=node('root');page.hidden=true;const buttons=Object.keys(SECTIONS).map(k=>{const b=node(k);b.dataset.publishSection=k;return b;});page.querySelectorAll=()=>buttons;
 const doc={documentElement:root,activeElement:node('studio-button'),getElementById:node,querySelector:q=>q==='.app-shell'?shell:node('studio-button')};
 const w=node('window'),stack=[{url:base,state:null}];let pos=0;w.location={href:base};w.history={get state(){return stack[pos].state;},pushState(state,_,url){stack.splice(++pos);stack[pos]={url,state};w.location.href=url;},replaceState(state,_,url){stack[pos]={url,state};w.location.href=url;},back(){if(pos){pos--;w.location.href=stack[pos].url;w.fire('popstate');}},forward(){if(pos<stack.length-1){pos++;w.location.href=stack[pos].url;w.fire('popstate');}}};
 const calls={opens:0,returns:0,status:[]};let busy=false;const c=createPublishingCenter({document:doc,window:w,canOpen:()=>allowed,isBusy:()=>busy,getProject:()=>project,getIdentity:()=> 'No saved publication target',onOpen:()=>{calls.opens++;},onReturn:()=>{calls.returns++;},onStatus:(...args)=>calls.status.push(args),hasLabSettings:()=>bridge});return {c,w,doc,node,page,shell,root,calls,setBusy:v=>busy=v,setSaved:v=>bridge=v};
}
test('publication categories classify saved activity and assessment without changing the project',()=>{
 assert.equal(lessonPublicationKind(exploration),'exploration');assert.equal(lessonPublicationKind(guided),'guided');assert.equal(lessonPublicationKind(practical),'practical');assert.equal(lessonPublicationKind({...practical,practical:{graded:true,tracking:'local'}}),'practical');assert.equal(lessonPublicationKind({...guided,guided:{...guided.guided,free:true}}),'exploration');
});
test('category mismatches, local/settings sections, and unregistered Muscle Builder cannot initiate live publishing',()=>{
 for(const [kind,p] of [['exploration',exploration],['guided',guided],['practical',practical]]){assert.equal(publicationAllowed(kind,p),true);for(const k of ['local','github','exploration','guided','practical'].filter(k=>k!==kind))assert.notEqual(publicationAllowed(k,p),true);}
 assert.notEqual(publicationAllowed('muscle',exploration,false),true);assert.notEqual(publicationAllowed('muscle',practical,true),true);assert.equal(publicationAllowed('muscle',guided,true),true);
});
test('publication status never treats a saved URL as evidence of live content equality',()=>{
 const ref={owner:'o',repo:'r',branch:'main',slug:'test'};assert.match(publicationState(guided,null,null),/No saved/);assert.match(publicationState(guided,ref,null),/not verified/);const last={ref,snapshot:JSON.stringify(guided)};assert.match(publicationState(guided,ref,last),/Published in this tab/);assert.match(publicationState(practical,ref,last),/Modified/);assert.match(publicationState(guided,{...ref,slug:'other'},last),/not verified/);
});
test('full-page route preserves the underlying teacher URL, query and fragment',()=>{
 const initial='https://example.github.io/site/?test=1#draft=x';const url=publicationURL(initial,'guided');assert.equal(sectionFromURL(url),'guided');assert.equal(publicationURL(url,null),initial);assert.equal(sectionFromURL(publicationURL(initial,'unknown')),null);
});
test('opening and switching sections use one teacher document and restore the original Studio on back',()=>{
 const f=fixture({project:guided});assert.equal(f.c.open(),true);assert.equal(f.c.section,'guided');assert.equal(f.page.hidden,false);assert.equal(f.shell.inert,true);assert.equal(f.root.dataset.aiqPublishing,'true');assert.equal(f.calls.opens,1);
 f.c.select('github');assert.equal(f.node('pc-github').hidden,false);assert.equal(f.node('pc-live').hidden,true);assert.equal(f.calls.opens,1);f.c.select('local');assert.equal(f.node('pc-local').hidden,false);assert.equal(f.node('cloud-publishing').hidden,true);f.c.close();assert.equal(f.page.hidden,true);assert.equal(f.shell.inert,false);assert.equal(f.w.location.href,base);assert.equal(f.calls.returns,1);f.w.history.forward();assert.equal(f.c.section,'local');assert.equal(f.calls.opens,2);
});
test('Muscle Builder uses explicit registration and temporarily clears Guided tracking without altering saved settings',()=>{
 const f=fixture({project:guided});f.node('aiq283-track').checked=true;f.c.open('muscle');assert.match(f.node('pc-muscle-status').textContent,/Registration is included/);assert.equal(f.node('aiq283-track').checked,false);assert.equal(f.node('pc-school').hidden,true);f.c.select('guided');assert.equal(f.node('aiq283-track').checked,true);f.c.select('muscle');f.c.close();assert.equal(f.node('aiq283-track').checked,true);
});
 test('403: saved Muscle Builder settings update publishing status across tabs without a hidden toggle',()=>{
 const f=fixture({bridge:false});f.c.open('muscle');assert.match(f.node('pc-muscle-status').textContent,/Save the Muscle Builder/);f.setSaved(true);f.w.fire('storage');assert.match(f.node('pc-muscle-status').textContent,/Registration is included/);f.setSaved(false);f.w.fire('storage');assert.match(f.node('pc-muscle-status').textContent,/Save the Muscle Builder/);assert.doesNotMatch(read('publishing-center-399.mjs'),/al-publish-enabled-388|anatomiq:lab-publisher-ready/);
});
test('school Practical snapshot links remain disabled and incorrect categories cannot show live controls',()=>{
 const f=fixture({project:practical});f.c.open();assert.equal(f.c.section,'practical');assert.equal(f.node('generate-student-link').hidden,true);assert.equal(f.node('cloud-publish').textContent,'Publish & Register School Practical');f.c.select('local');assert.equal(f.node('pc-local-restricted').hidden,false);f.c.select('muscle');assert.equal(f.node('pc-live-controls').hidden,true);f.c.select('guided');assert.equal(f.node('pc-live-controls').hidden,true);
});
test('student cannot open teacher publisher and fresh reload never selects an unintended draft',()=>{
 const f=fixture({allowed:false});assert.equal(f.c.open(),false);assert.equal(f.page.hidden,true);const g=fixture();g.w.history.replaceState(null,'',publicationURL(base,'muscle'));g.c.resetReloadRoute();assert.equal(g.w.location.href,base);assert.equal(g.calls.opens,0);
});
test('navigation while a publication is busy does not expose Studio edits',()=>{
 const f=fixture();f.c.open();f.setBusy(true);assert.equal(f.c.select('local'),false);f.c.close();assert.equal(f.c.active,true);f.w.history.back();assert.equal(f.c.active,true);assert.equal(sectionFromURL(f.w.location.href),'exploration');f.setBusy(false);f.c.close();assert.equal(f.c.active,false);
});
test('actual publishing markup has six sections and a single copy of every existing publisher control',()=>{
 const html=read('index.html'),app=read('app.js'),practicalSource=read('practical-workspace-336.mjs');assert.match(html,/<main id="share-dialog" class="publish-center-399"/);assert.doesNotMatch(html,/<div class="dialog-backdrop" id="share-dialog"/);for(const k of Object.keys(SECTIONS))assert.match(html,new RegExp(`data-publish-section="${k}"`));for(const id of ['cloud-publish','cloud-token','cloud-slug','cloud-owner','cloud-repo','cloud-export-json','generate-student-link','aiq283-track','aiq367-practical-link','share-feedback','close-dialog'])assert.equal([...html.matchAll(new RegExp(`id="${id}"`,'g'))].length,1,id);assert.match(app,/publicationAllowed\(publishingCenter399.section,snapshotProject\(\)/);assert.match(app,/publishingCenter399.section!=='muscle'\)cloudClient.capturePublish/);assert.doesNotMatch(practicalSource,/await publishPractical\(/);assert.match(practicalSource,/close\(\);document.getElementById\('publish-open'\)\?\.click\(\)/);
});
test('new page assets and changed publisher scripts are versioned in the offline inventory',()=>{
 const html=read('index.html'),app=read('app.js'),self={};runInNewContext(read('offline-shell-280.js'),{self});const inventory=self.ANATOMIQ_OFFLINE_SHELL_280;for(const uri of ['./publishing-center-399.mjs?rev=403','./publishing-center-399.css?rev=399','./anatomy-lab/lab-publish-bridge-388.mjs?rev=403','./publishing-service-400.mjs?rev=403',html.match(/await import\('([^']*app\.js[^']*)'\)/)[1],app.match(/from '(\.\/practical-workspace-336\.mjs[^']+)'/)[1],html.match(/src="(\.\/workspace-tabs-241\.js[^\"]+)"/)[1]])assert.ok(inventory.includes(uri),uri);
});
