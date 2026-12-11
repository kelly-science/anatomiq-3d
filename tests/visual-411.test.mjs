import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const html=read('index.html'),css=read('visual-411.css'),ui=read('visual-411.js');
test('411: actual glass assets have exact release URLs and matching content hashes',()=>{
 const self={};runInNewContext(read('offline-shell-280.js'),{self});
 for(const file of ['visual-411.css','visual-411.js','loading-experience-376.css','responsive-chapters-panels.js','loading-experience-376.js','workspace-tabs-241.js','ui-chrome-323.js','diagnostics-404.js']){
  const path=html.match(new RegExp('(?:href|src)="(\\./'+file.replace('.','\\.')+'\\?[^"\\s]+)"'))?.[1];
  assert.ok(path,file);assert.ok(self.ANATOMIQ_OFFLINE_SHELL_280.includes(path),path);assert.equal(self.ANATOMIQ_STATIC_HASHES_401[file],createHash('sha256').update(read(file)).digest('hex'));
 }
 const version=JSON.parse(read('version.json')).version;
 assert.ok(/^\d+\.\d+\.\d+$/.test(version));
 assert.ok(html.includes(`await import('./app.js?build=${version}')`));
 assert.ok(read('app.js').includes(`const APP_VERSION = '${version}'`));
 assert.ok(self.ANATOMIQ_OFFLINE_SHELL_280.includes(`./app.js?build=${version}`));
});
function bootLoader(reduce=false,background=false){
 const state={hidden:false,classes:new Set(),root:new Set(['aiq376-boot']),timers:new Map(),frames:new Map(),listeners:new Map(),docListeners:new Map(),disconnected:false};let changed,seq=0;
 const list=set=>({add:(...vs)=>vs.forEach(v=>set.add(v)),remove:(...vs)=>vs.forEach(v=>set.delete(v)),contains:v=>set.has(v)});
 const shell={offsetWidth:1200,classList:list(state.classes),addEventListener:(n,f)=>state.listeners.set(n,f),removeEventListener:n=>state.listeners.delete(n)};
 const loader={get hidden(){return state.hidden;},set hidden(v){state.hidden=v;}};
 const document={hidden:background,documentElement:{classList:list(state.root),dataset:{}},body:{classList:list(new Set(['aiq411'])),appendChild(){}},querySelector:()=>shell,getElementById:()=>loader,addEventListener:(n,f)=>state.docListeners.set(n,f),removeEventListener:n=>state.docListeners.delete(n)};
 const window={};class Observer{constructor(f){changed=f;}observe(){}disconnect(){state.disconnected=true;}}
 const register=(map,fn)=>{map.set(++seq,fn);return seq;};
 runInNewContext(read('loading-experience-376.js'),{document,window,location:{search:''},URLSearchParams,MutationObserver:Observer,matchMedia:()=>({matches:reduce}),setTimeout:f=>register(state.timers,f),clearTimeout:i=>state.timers.delete(i),requestAnimationFrame:f=>register(state.frames,f),cancelAnimationFrame:i=>state.frames.delete(i)});
 const flush=map=>{const entries=[...map];for(const [id,fn] of entries){if(map.delete(id))fn();}};
 return {state,shell,document,api:window.AnatomIQLoading376,ready:()=>{state.hidden=true;changed();},frame:()=>flush(state.frames),timeout:()=>flush(state.timers)};
}
test('411F.3: explicit renderer-ready handoff stages the first frame, then plays the full 600ms entrance once',()=>{
 const {state,shell,api,frame}=bootLoader();assert.equal(state.classes.size,0);assert.ok(state.root.has('aiq376-boot'));api.complete();assert.ok(state.hidden);assert.ok(state.disconnected);assert.ok(state.classes.has('aiq411-entrance-pending'));assert.ok(!state.root.has('aiq376-boot'));assert.match(css,/animation:aiq411-entrance 600ms/);assert.match(read('app.js'),/if\(!sceneRoot\|\|!structures.length\)throw[\s\S]*?AnatomIQLoading376\?\.complete\(\);[^\n]*\n    elements.loader.hidden=true/);
 frame();assert.ok(state.classes.has('aiq411-entrance-pending'));frame();assert.ok(state.classes.has('aiq411-entrance'));assert.ok(!state.classes.has('aiq411-entrance-pending'));
 state.listeners.get('animationend')({target:{},animationName:'aiq411-entrance'});assert.ok(state.classes.has('aiq411-entrance'));
 state.listeners.get('animationend')({target:shell,animationName:'aiq411-entrance'});assert.equal(state.classes.size,0);api.complete();assert.equal(state.classes.size,0);assert.equal(state.timers.size,0);
});
test('411F.3: loader observer fallback, stalled-frame and background safety all fail open',()=>{
 const {state,ready,timeout}=bootLoader();ready();assert.ok(state.classes.has('aiq411-entrance-pending'));timeout();assert.equal(state.classes.size,0);assert.equal(state.frames.size,0);
 const active=bootLoader();active.api.complete();active.frame();active.frame();active.document.hidden=true;active.state.docListeners.get('visibilitychange')();assert.equal(active.state.classes.size,0);
 const bg=bootLoader(false,true);bg.api.complete();assert.equal(bg.state.classes.size,0);assert.ok(bg.state.hidden);
});
test('411: reduced motion skips entrance without stranding the loader',()=>{const {state,ready}=bootLoader(true);ready();assert.equal(state.classes.size,0);assert.ok(!state.root.has('aiq376-boot'));assert.ok(state.disconnected);});
for(const id of ['aiq411-diagnostics','aiq411-loader-diagnostics','aiq411-boot-diagnostics'])test('411F.3: '+id+' preserves SVG and still exports a local report',async()=>{
 assert.match(html,new RegExp('id="'+id+'"[^>]*data-aiq-diagnostics-icon[^>]*><svg'));
 let handler,clicks=0,report;const timers=[];const props=new Map([['aria-label','Download diagnostics']]);
 const button={id,hasAttribute:k=>k==='data-aiq-diagnostics-icon',disabled:false,getAttribute:k=>props.get(k),setAttribute:(k,v)=>props.set(k,v),set textContent(v){throw Error('Replacing text destroys icon');}};
 const anchor={click(){clicks++;},remove(){}};
 runInNewContext(read('diagnostics-404.js'),{document:{addEventListener:(event,fn)=>{if(event==='click')handler=fn;},createElement:()=>anchor,body:{append(){}}},navigator:{onLine:true},location:{pathname:'/'},Blob,URL:{createObjectURL:value=>{report=value;return 'blob:local';},revokeObjectURL(){}},setTimeout:f=>timers.push(f)});
 await handler({target:{closest:()=>button},preventDefault(){}});assert.equal(clicks,1);assert.equal(props.get('aria-label'),'Report prepared');assert.equal(button.disabled,false);assert.equal(JSON.parse(await report.text()).application,'AnatomIQ');for(const fn of timers)fn();assert.equal(props.get('aria-label'),'Download diagnostics');
});
test('411: normal viewport is full-size while guided and Practical layouts keep their own geometry',()=>{
 assert.match(css,/not\(\.anat125-active\):not\(\.anat-guided-access\):not\(\.practical-active\):not\(\.anat-practical-only-363\) \.workspace\.anat-panels-enabled\{\s*position:absolute!important;inset:0!important/);
 const panel=read('responsive-chapters-panels.js');assert.match(panel,/if\(open&&!permitted\(side\)\)return/);assert.match(panel,/button\.hidden=!visible/);assert.match(panel,/panel\.inert=!open/);assert.match(panel,/e\.pointerType!=='touch'/);assert.match(panel,/if\(body\.classList\.contains\('aiq411'\)&&!\[.*practical-active.*\]\.some/);
 assert.match(read('lesson-presentation-354.js'),/setProperty\('display',\s*'none',\s*'important'\)/);
});
test('411: UI feedback is independent of menu actions and keeps original teacher/student controls',()=>{
 assert.match(ui,/tooltipTimer=setTimeout\(.*140\)/);assert.match(ui,/button\.matches\('\[data-view\]'\)/);assert.match(ui,/b\.closest\('\.menu-dropdown,#anat324-flyout,#anat326-flyout,\[role=menuitem\]'\)/);assert.match(ui,/e\.pointerType==='touch'/);
 assert.match(css,/animation:aiq411-menu-in 110ms/);assert.match(css,/animation:aiq411-dialog-in 150ms/);assert.match(css,/animation:aiq411-spring 360ms/);
 for(const id of ['zoom-in','zoom-out','reset-camera','view-quality','settings-render-quality','chapter-nav','previous-chapter','next-chapter','paint-mode','place-label','aiq411-diagnostics'])assert.ok(html.includes('id="'+id+'"'),id);
 assert.match(read('workspace-tabs-241.js'),/dialog\.showModal\(\)/);assert.match(read('workspace-tabs-241.js'),/if\(!approved\|\|switching\|\|workspaces\[index\]!==w\)return/);assert.match(read('ui-chrome-323.js'),/close\.addEventListener\('click',\(\)=>\{toast\.hidden=true;\}\)/);
});

test('411F.1: chapter chevrons are vector centered, equally sized and retain accessible navigation',()=>{
 for(const id of ['previous-chapter','next-chapter']){const button=html.match(new RegExp('<button id="'+id+'"[^>]*>[\\s\\S]*?</button>'))?.[0];assert.ok(button);assert.match(button,/aria-label="(?:Previous|Next) chapter"/);assert.match(button,/<svg width="18" height="18" viewBox="0 0 24 24"/);assert.match(button,/<polyline points="(?:15 6 9 12 15 18|9 6 15 12 9 18)"/);}
 assert.match(css,/width:var\(--aiq-chapter-arrow-size\)/);assert.match(css,/height:var\(--aiq-chapter-arrow-size\)/);assert.match(css,/border-radius:50%!important;padding:0/);
});
test('411F.1: compact details and rounded chapter management stay scoped to the existing panels',()=>{
 assert.match(css,/#info-sidebar:not\(\.anat-floating-info\)\{padding-top:12px\}/);assert.match(css,/#no-selection\{padding-top:0;margin-top:0\}/);assert.match(css,/#left-sidebar #teacher-chapter-list .teacher-chapter-row>button:not\(\.anat250-chapter-name\)\{border-radius:8px!important\}/);
});

test('411F.2: internal teacher header divider is transparent; outer border and student header retained',()=>{
 assert.match(css,/body\.aiq411:not\(\.student-mode\) \.app-shell>\.topbar\{border-bottom-color:transparent!important\}/);
 assert.match(css,/body\.aiq411 #studio-menubar,body\.aiq411 #anat-student-menubar\{[^}]*border-bottom:1px solid var\(--aiq-edge\)/);
});

function progressFixture(){
 const attrs=new Map(),classes=new Set(),style={removeProperty(k){assert.equal(k,'stroke-dashoffset');delete this.strokeDashoffset;}};
 const ring={classList:{toggle(k,v){if(v)classes.add(k);else classes.delete(k);}},setAttribute(k,v){attrs.set(k,v);},removeAttribute(k){attrs.delete(k);}};
 const elements={progress:{parentElement:{parentElement:ring},style},loadText:{textContent:''}};
 const source=read('app.js').split('function setStartupProgress(value){')[1].split('function loadGLB(url)')[0];
 const api=runInNewContext('function setStartupProgress(value){'+source+';({setStartupProgress,loadingProgress})',{elements});
 return {attrs,classes,style,elements,...api};
}
test('411F.4: startup progress ring uses actual downloaded fraction and accessible progress semantics',()=>{
 assert.match(html,/id="startup-progress-ring" role="progressbar" aria-label="Model download progress"/);
 assert.match(html,/<circle id="progress-bar"[^>]*pathLength="100"/);
 assert.ok(!html.includes('<div class="progress-track"><div id="progress-bar"'));
 const f=progressFixture();f.loadingProgress({loaded:400,total:1000});assert.equal(f.style.strokeDashoffset,'60');assert.equal(f.attrs.get('aria-valuenow'),'40');assert.equal(f.elements.loadText.textContent,'40% downloaded');assert.ok(!f.classes.has('is-indeterminate'));
 f.loadingProgress({loaded:1200,total:1000});assert.equal(f.style.strokeDashoffset,'0');assert.equal(f.attrs.get('aria-valuenow'),'100');
 f.loadingProgress({loaded:0,total:1000});assert.equal(f.style.strokeDashoffset,'100');assert.ok(f.classes.has('is-empty'));
});
test('411F.4: unknown total, retry and failure never misrepresent completion or keep spinning on error',()=>{
 const f=progressFixture();f.loadingProgress({loaded:10,total:100});f.loadingProgress({loaded:1048576,total:0});assert.equal(f.elements.loadText.textContent,'1.0 MB downloaded');assert.ok(f.classes.has('is-indeterminate'));assert.ok(!f.attrs.has('aria-valuenow'));assert.equal(f.style.strokeDashoffset,undefined);
 f.setStartupProgress(0);assert.ok(!f.classes.has('is-indeterminate'));assert.ok(f.classes.has('is-empty'));assert.equal(f.attrs.get('aria-valuenow'),'0');
 f.setStartupProgress(null);assert.ok(f.classes.has('is-indeterminate'));assert.ok(!f.classes.has('is-empty'));assert.ok(!f.attrs.has('aria-valuenow'));
 const app=read('app.js');assert.match(app,/Connecting to model source…';setStartupProgress\(null\)/);assert.match(app,/setStartupProgress\(0\);elements.retry.hidden=false/);
 const loadCss=read('loading-experience-376.css');assert.match(loadCss,/prefers-reduced-motion:reduce[\s\S]*?\.is-indeterminate \.aiq411-progress-ring\{animation:none!important/);
});

test('411F.5: only the progress ring moves; startup badge is circular and glow-free',()=>{
 const css=read('loading-experience-376.css');
 const badge=css.match(/#loader \.anat-loading-icon-332\{([^}]+)\}/)[1];
 for(const rule of ['width:88px','height:88px','border-radius:50%!important','clip-path:circle(50%)','animation:none!important','transform:none!important','filter:none!important','box-shadow:none!important','transition:none!important'])assert.ok(badge.includes(rule),rule);
 assert.match(css,/\.is-indeterminate \.aiq411-progress-ring\{animation:aiq411-ring-spin/);
 assert.match(html,/loading-experience-376\.css\?rev=376&glass=411f6/);
 assert.match(read('offline-shell-280.js'),/loading-experience-376\.css\?rev=376&glass=411f6/);
});

test('411F.6: routine status is visually hidden, error remains visible and diagnostics is corner anchored',()=>{
 const css=read('loading-experience-376.css');
 assert.match(css,/#loader \.aiq411-progress-logo\{[^}]*width:132px;height:132px;margin:0;/);
 assert.match(css,/#loader #loading-progress\{[^}]*position:absolute!important;[^}]*clip-path:inset\(50%\)/);
 assert.match(css,/#loader:has\(#retry:not\(\[hidden\]\)\) #loading-progress\{[^}]*position:static!important;[^}]*clip-path:none/);
 assert.match(css,/#loader button\.aiq411-loading-info,#aiq-lab-boot-396r8 button\.aiq411-loading-info\{[^}]*position:absolute!important;[^}]*top:calc\(12px \+ env\(safe-area-inset-top, 0px\)\)!important;[^}]*right:calc\(12px \+ env\(safe-area-inset-right, 0px\)\)!important/);
 assert.match(html,/<small id="loading-progress">/);assert.match(html,/id="loader" aria-live="polite"/);
 assert.match(html,/id="retry"[^>]*hidden/);
});

test('411F.7: one measured glass surface replaces two independently blurred header rows',()=>{
 assert.match(css,/\.app-shell::before\{\s*content:"";position:absolute;inset:0 0 auto;height:var\(--aiq-head\)[^}]*backdrop-filter:var\(--aiq-blur\)/);
 assert.match(css,/\.app-shell>:is\(\.topbar,#studio-menubar,#anat-student-menubar\)\{\s*background:transparent!important;[^}]*backdrop-filter:none!important/);
 assert.match(css,/#studio-menubar #anat-project-tabs\{border-left:0!important\}/);
 assert.match(ui,/bar\.offsetTop\+bar\.offsetHeight/);
});
test('411F.7: circular mode selectors and chapter pill use balanced dimensions',()=>{
 assert.match(css,/--aiq-tool-size:36px;[^}]*width:var\(--aiq-tool-size\);min-width:var\(--aiq-tool-size\);max-width:var\(--aiq-tool-size\);[^}]*height:var\(--aiq-tool-size\);min-height:var\(--aiq-tool-size\);max-height:var\(--aiq-tool-size\);[^}]*border-radius:50%!important/);
 assert.match(css,/#chapter-nav\{\s*width:max-content!important;[^}]*padding:4px;gap:4px/);
 assert.match(css,/#chapter-nav #chapter-tabs\{width:max-content;[^}]*padding:0;gap:4px/);
});
test('411F.7: desktop panels reach the matching inset without shrinking the anatomy canvas',()=>{
 assert.match(css,/@media\(min-width:1024px\)\{[\s\S]*?\.workspace\.anat-panels-enabled\{\s*--aiq-bottom:var\(--aiq-gap\)/);
 assert.match(css,/:has\(>#anat-toggle-explorer:not\(\[hidden\]\)\)\{--aiq-left-reserve:calc\(var\(--aiq-pw\) \+ var\(--aiq-gap\)\)/);
 assert.match(css,/\.viewer-bottom\{\s*left:0;right:0;padding-inline:12px;justify-content:center/);
 assert.match(css,/#chapter-nav\{\s*left:50%;transform:translateX\(-50%\)/);
});
test('411F.7: unselected details use the requested Explore copy without a decorative graphic',()=>{
 assert.match(html,/<div id="no-selection" class="no-selection"><h2>Explore<\/h2><p>Click on a structure for more information\.<\/p><\/div>/);
 assert.match(css,/#info-sidebar #no-selection p\{display:block;margin:0/);
});

test('411F.9: centered toolbar and chapter navigation shrink with drawer timing',()=>{
 assert.match(css,/\.viewer-bottom\{\s*transition:none;/);assert.match(css,/\.aiq411-roll-ready\{gap:0;max-width:calc\(100% - var\(--aiq-left-reserve,0px\) - var\(--aiq-right-reserve,0px\)\);transition:max-width var\(--aiq-motion\)/);assert.match(css,/#chapter-nav\{\s*transition:max-width var\(--aiq-motion\)/);
 assert.match(css,/transition:width var\(--aiq-motion\),opacity 180ms ease/);
 assert.match(css,/\.aiq411-compact-toolbar:not\(\.aiq411-camera-expanded\) :is\(\.aiq411-roll-camera,\.aiq411-roll-view\)\{width:0;opacity:0;pointer-events:none\}/);
 assert.match(css,/prefers-reduced-motion:reduce[^}]*\{animation:none!important;transition:none!important/);
});
test('411F.8: camera disclosure retains original controls and never overrides permission or assessment layouts',()=>{
 assert.match(ui,/inner\.append\(\.\.\.nodes\)/);assert.match(ui,/wrap\(\[cameras,cameraSep,cameraTools,toolsSep\]/);
 assert.match(ui,/const compact=active&&\(open\('left'\)\|\|open\('right'\)\)/);
 assert.match(ui,/!handle\.hidden&&handle\.getAttribute\('aria-expanded'\)==='true'/);
 assert.match(ui,/const excluded=\['anat125-active','anat-guided-access','practical-active','anat-practical-only-363'\]/);
 assert.match(ui,/!document\.fullscreenElement&&!document\.webkitFullscreenElement/);
 assert.match(ui,/outer\.inert=!showing/);assert.match(ui,/aria-controls','aiq411-camera-controls aiq411-view-controls'/);
 assert.match(ui,/if\(state!==lastState\)\{expanded=false/);
 assert.match(read('lesson-presentation-354.js'),/restrictHost\(document\.querySelector\('\.viewer-panel \.viewer-bottom'\),state\.ht\)/);
});
