/** AnatomIQ 387 — Teacher-configured Muscle Builder; experimental school reporting. */
import {buildMuscleTargets,acceptanceRadius,createQuestions,exportStudy,importStudy,sanitizeNotes,FORMAT,applyLabVisibility} from './lab-core.mjs?rev=396';
import {evaluatePlacement} from './lab-placement.mjs?rev=396';
import {MAX_HINTS,HINT_MS,remainingHints,consumeHint,readHintCounts} from './lab-feedback.mjs?rev=396';
import {MUSCLE_SOURCE_LISTS,resolveMuscleList} from './lab-sources.mjs?rev=396';
import {LAB_SETTINGS_KEY,DEFAULT_LAB_SETTINGS,normalizeLabSettings,effectiveSource,incorrectPlacementOutcome,checkedProgress} from './lab-policy.mjs?rev=396';
import {isExcludedCartilage,uniqueTeacherTargets,orderTargets,remainingBeforeReset,allMusclesComplete} from './lab-388-core.mjs?rev=396';
import {makeReportPDF,prepareReportExport} from './lab-report-388.mjs?rev=396';
import {isLabCartilageStructure,unregisteredCartilageMesh,resetNoticeType,RESET_NOTICE_TIMING} from './lab-389-core.mjs?rev=396';
import {createAnatomyDrag391,isDropInViewer391} from './lab-drag-391.mjs?rev=396';
import {evaluateHeldDrop392} from './lab-drop-392.mjs?rev=396';
import {skeletonDrop395} from './lab-contact-394.mjs?rev=396';
import {frontFrame394,createCenterCamera394} from './lab-camera-394.mjs?rev=396';
import {createMuscleThumbnails391} from './lab-thumbnails-391.mjs?rev=396';
import {createLabNavigation390} from './lab-navigation-390.mjs?rev=398b';
const ROOT_ID='anatlab-local-386';
const STORAGE='anatomiq-anatomy-lab-386-local-only';
const qs=(id)=>document.getElementById('al-'+id);
const safeText=e=>String(e?.message||e);
const short=(s,max=120)=>String(s||'').slice(0,max);
const div=(klass,text)=>{const d=document.createElement('div');if(klass)d.className=klass;if(text!==undefined)d.textContent=text;return d;};
const el=(tag,klass,text)=>{const e=document.createElement(tag);if(klass)e.className=klass;if(text!==undefined)e.textContent=text;return e;};
const btn=(text,fn,cls='')=>{const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b;};
const memberMeshes=t=>t?.members?.map(s=>s.mesh).filter(m=>m?.isMesh)||[];

export function startLab386({THREE,scene,structures,camera,controls,renderer,getMuscleGroups,isChapterVisible,chapterName,invalidate,clearNativeSelection=()=>{},onNavigate=null,onLaunchReady=()=>{},onLaunchError=()=>{}}){
  if(document.getElementById(ROOT_ID))return;
  const query=new URLSearchParams(location.search);
  const allowedLocal=['127.0.0.1','localhost','kelly-science.github.io'].includes(location.hostname);
  const allowedSchool=location.hostname==='kelly-science.github.io'&&query.get('labSchool')==='1';
  const route=window.__AnatomIQRoute397;
  if(route ? !(route.schoolLab||route.labPreview) : (!(allowedLocal||allowedSchool)||query.get('anatomyLab')!=='1'))return;
  if(!Array.isArray(structures)||structures.length<100||!renderer?.domElement)return;
  const canvas=renderer.domElement;
  const schoolMode=route?.schoolLab ?? (query.get('labSchool')==='1');
  let settings={...DEFAULT_LAB_SETTINGS,sourceKeys:[...DEFAULT_LAB_SETTINGS.sourceKeys]};
  if(!schoolMode){try{settings=normalizeLabSettings(JSON.parse(localStorage.getItem(LAB_SETTINGS_KEY)));}catch{}}
  let schoolReady=!schoolMode,schoolOrigin='',schoolKey='',schoolRevision=0;
  let schoolConfigDrawn396r8=false,schoolLaunchSignaled396r8=false;

  const muscles=structures.filter(s=>s.system==='muscular'&&s.mesh?.isMesh&&!isLabCartilageStructure(s));
  const bones=structures.filter(s=>s.system==='skeletal'&&s.mesh?.isMesh&&!isExcludedCartilage(s.name)&&!isLabCartilageStructure(s));
  const registeredMeshes=new Set(structures.map(s=>s.mesh).filter(Boolean));
  const looseCartilage=[];
  if(typeof scene.traverse==='function')scene.traverse(obj=>{if(unregisteredCartilageMesh(obj,registeredMeshes))looseCartilage.push(obj);});
  const groups=typeof getMuscleGroups==='function'?getMuscleGroups():[];
  // Check the chapter scope BEFORE visibility is temporarily modified by the lab.
  const chapterVisible=new Set(muscles.filter(s=>{try{return isChapterVisible(s);}catch{return false;}}));
  const allTargets=buildMuscleTargets(structures,groups,false);
  const visibleTargets=buildMuscleTargets(structures,groups,true,s=>chapterVisible.has(s));
  const sourceRows={head:resolveMuscleList(MUSCLE_SOURCE_LISTS.head,allTargets),torso:resolveMuscleList(MUSCLE_SOURCE_LISTS.torso,allTargets)};
  const byId=new Map(allTargets.map(t=>[t.id,t]));
  const aliases=new Map();for(const t of allTargets)for(const id of t.aliases||[])aliases.set(id,t.id);
  const canonical=id=>aliases.get(id)||id;
  if(!allTargets.length){console.error('Anatomy Lab: no selectable muscle geometry.');return;}
  const skeletonBounds=new THREE.Box3();for(const b of bones)if(b.mesh.geometry?.attributes?.position)skeletonBounds.expandByObject(b.mesh);
  const skeletonHeight=Math.max(0.01,skeletonBounds.getSize(new THREE.Vector3()).y);
  const originalVis=new Map();const materialClones=new Map();
  const originalControlsEnabled=controls.enabled;
  for(const s of structures){if(!s.mesh?.isMesh)continue;originalVis.set(s.mesh,s.mesh.visible);
    let parent=s.mesh.parent;while(parent && parent!==scene){if(!originalVis.has(parent))originalVis.set(parent,parent.visible);parent=parent.parent;}}
  for(const mesh of looseCartilage)originalVis.set(mesh,mesh.visible);
  const oldCamera={pos:camera.position.clone(),target:controls.target.clone(),near:camera.near,far:camera.far,aspect:camera.aspect};
  const originalSceneBackground=scene.background;
  const labBackground=typeof THREE.Color==='function'?new THREE.Color(0x202228):null;
  if(labBackground)scene.background=labBackground;
  const oldStyle={position:canvas.parentElement.style.position,inset:canvas.parentElement.style.inset,width:canvas.parentElement.style.width,height:canvas.parentElement.style.height};
  const style=document.createElement('link');style.rel='stylesheet';style.href='./anatomy-lab/lab.css?rev=396r6';style.id='al-style';
  style.addEventListener('error',()=>{onLaunchError(new Error('Muscle Builder styling could not load. Check your connection and retry.'));},{once:true});
  document.head.append(style);
  document.body.classList.add('anatlab-local');
  const root=document.createElement('div');root.id=ROOT_ID;
  if(schoolMode)root.classList.add('al-school-compact');
  root.innerHTML=`
    <header class="al-head"><div class="al-brand"><span class="al-mark">◈</span><div><strong>Anatomy Lab</strong><small id="al-activity-title">Muscle Builder · Teacher-configured</small></div></div>
       <div class="al-tabs" role="tablist" aria-label="Activities"><button type="button" data-mode="builder" class="active" role="tab">Muscle Builder</button></div>
       <button type="button" id="al-exit" class="al-outline">Exit preview</button></header>
    <aside class="al-panel al-left"><div class="al-side-head"><span class="al-kicker">WORKSPACE</span><h2 id="al-pane-title">Muscle Builder</h2><p id="al-pane-desc">Drag a muscle from the tray onto its location on the skeleton.</p></div>
      <label class="al-field">Find a muscle<input id="al-search" type="search" placeholder="Search muscle names…" autocomplete="off"/></label>
      <div class="al-list-head"><strong id="al-list-count">0 muscles</strong><button type="button" id="al-clear-search">Clear</button></div>
      <div class="al-scroll" id="al-targets" aria-label="Muscle tray"></div>
      <div class="al-left-foot" id="al-left-note"></div>
    </aside>
    <aside class="al-right" aria-label="Anatomy Lab activity controls"><div id="al-right-body"></div></aside>
    <div class="al-toast" id="al-toast" role="status" aria-live="polite" hidden></div>
    <section id="al-reset-notice" class="al-reset-notice" role="alertdialog" aria-modal="true" aria-labelledby="al-reset-notice-title" aria-describedby="al-reset-notice-body" hidden tabindex="-1">
      <div class="al-reset-notice-card"><span class="al-reset-notice-symbol" id="al-reset-notice-symbol" aria-hidden="true">!</span>
        <h2 id="al-reset-notice-title"></h2><p id="al-reset-notice-body"></p>
        <button id="al-reset-notice-continue" type="button">Continue building</button>
      </div>
    </section>
    <div class="al-placement-cue" id="al-placement-cue" aria-hidden="true" hidden>
      <svg viewBox="0 0 120 120" focusable="false" aria-hidden="true">
        <circle class="al-cue-circle" cx="60" cy="60" r="49"/>
        <path class="al-cue-check" d="M34 61l17 17 35-39"/>
        <path class="al-cue-cross" d="M41 41l38 38M79 41L41 79"/>
      </svg>
    </div>
    <section class="al-completion" id="al-completion" hidden aria-label="Muscle Builder report card" role="dialog" aria-modal="false">
      <div class="al-complete-hero"><span class="al-success-icon" aria-hidden="true">✓</span><span class="al-kicker">ANATOMY LAB · COMPLETED</span><h1>Muscle Builder complete</h1><p>You built the muscular system. Review your completed model and download your report.</p>
        <div id="al-completion-stats" class="al-completion-stats"></div>
        <div class="al-report-actions"><button type="button" id="al-report-pdf" class="al-primary">Prepare PDF report</button><button type="button" id="al-report-review">Review build</button></div>
        <div id="al-report-export" hidden class="al-export-controls"><p id="al-export-status" role="status">PDF ready</p><button type="button" id="al-download-pdf">Download PDF</button><button type="button" id="al-save-pdf">Save to Files</button><button type="button" id="al-share-pdf">Share</button></div>
      </div>
    </section>
    <div class="al-footer"><span id="al-footer-mode">Muscle Builder</span><span id="al-footer-progress">0 placed</span><span class="al-local">Muscle Builder · School results are student-reported</span></div>
  `;
  document.body.append(root);
  if(schoolMode)qs('exit').hidden=true;
  const navigation=createLabNavigation390({doc:document,onCenter:()=>{userCameraTouched=true;focusSkeleton();},onAction:()=>invalidate(),onBeforeAction:()=>cancelCenter(),navigate:onNavigate});
  root.append(navigation);
  const prior={scope:effectiveSource('head',settings),mode:'builder',selected:null,level:settings.placementChallenge,finished:false,reportOpen:false,placed:new Set(),tries:{},totalIncorrect:0,incorrect:0,resets:0,cards:[],quiz:[],quizIndex:0,quizAnswers:[],quizResponded:false,quizChoice:null,hint:false,hintsUsed:{},totalHintsUsed:0};
  const state=prior;
  try{
    const raw=schoolMode?null:JSON.parse(localStorage.getItem(STORAGE)||'null');
    if(raw&&raw.format===FORMAT){state.cards=importStudy({...raw.study,cards:(raw.study?.cards||[]).map(c=>({...c,id:canonical(c.id)}))},byId);state.placed=new Set((raw.placed||[]).map(canonical).filter(id=>byId.has(id)));state.tries={};for(const [oldId,n] of Object.entries(raw.tries||{})){const id=canonical(oldId);if(byId.has(id)&&Number.isSafeInteger(n)&&n>=0&&n<=1000)state.tries[id]=Math.max(state.tries[id]||0,n);}const counts={};for(const [oldId,n] of Object.entries(raw.hintsUsed||{})){const id=canonical(oldId);if(byId.has(id)&&Number.isInteger(n))counts[id]=Math.max(counts[id]||0,n);}state.hintsUsed=readHintCounts(counts,byId,settings.hintLimit);state.totalHintsUsed=Math.min(10000,Math.max(0,Number(raw.totalHintsUsed)||Object.values(counts).reduce((n,v)=>n+v,0)));state.totalIncorrect=Math.min(10000,Math.max(0,Number(raw.totalIncorrect)||0));state.incorrect=Math.min(100,Math.max(0,Number(raw.incorrect)||0));state.resets=Math.min(1000,Math.max(0,Number(raw.resets)||0));}
  }catch{}
  function restrictSources(){
    // The teacher defines the available lists. Students cannot switch sources.
    state.scope=settings.sourceKeys.join(',');
    qs('activity-title').textContent=settings.title;
    state.level=settings.placementChallenge;
  }
  restrictSources();
  const orderKey='anatomiq-lab-target-order-388-'+(schoolMode?'school':'local');
  let orderSeed=0;
  try{orderSeed=Number(localStorage.getItem(orderKey))>>>0;}catch{}
  if(!orderSeed){orderSeed=(Math.floor(Math.random()*0x7fffffff)||1738);try{localStorage.setItem(orderKey,String(orderSeed));}catch{}}
  const targetList=()=>orderTargets(uniqueTeacherTargets(settings.sourceKeys,visibleTargets,sourceRows,allTargets),settings.shuffleMuscles,orderSeed);
  const sourceItems=()=>targetList().map(target=>({label:target.name,target,available:true}));
  state.selected=targetList()[0]?.id||null;
  const getSelected=()=>targetList().find(t=>t.id===state.selected)||targetList()[0]||null;
  const activeMuscles=()=>targetList().filter(t=>t.members?.length);
  state.finished=allMusclesComplete(state.placed,activeMuscles());
  let studentLabel='Local preview';
  function persist(){
    if(schoolMode){
      if(schoolReady&&schoolOrigin&&schoolKey){
        window.parent.postMessage({type:'ANATOMIQ_LAB_PROGRESS_V1',key:schoolKey,revision:schoolRevision,
          progress:{...checkedProgress({...state,placed:[...state.placed]},settings),targetCount:activeMuscles().length}},schoolOrigin);
      }
      return;
    }
    try{localStorage.setItem(STORAGE,JSON.stringify({format:FORMAT,study:exportStudy(state.cards,byId),placed:[...state.placed],tries:state.tries,hintsUsed:state.hintsUsed,totalHintsUsed:state.totalHintsUsed,incorrect:state.incorrect,totalIncorrect:state.totalIncorrect,resets:state.resets}));}
    catch(e){console.warn('Anatomy Lab local autosave unavailable:',e);}
  }
  // Only the Google-hosted school portal can supply a school assignment.
  window.addEventListener('message',event=>{
    if(!schoolMode||event.source!==window.parent||!event.data||typeof event.data!=='object')return;
    let hostname='';try{hostname=new URL(event.origin).hostname;}catch{return;}
    if(hostname!=='script.google.com'&&!hostname.endsWith('.googleusercontent.com'))return;
    if(event.data.type==='ANATOMIQ_LAB_ACK_V1'){
      if(event.data.ok&&Number.isInteger(event.data.revision))schoolRevision=event.data.revision;
      else if(event.data.error)say('School sync failed: '+String(event.data.error).slice(0,120),'warn');
      return;
    }
    if(event.data.type!=='ANATOMIQ_LAB_CONFIG_V1'||schoolReady)return;
    try{
      const incoming=normalizeLabSettings(event.data.settings);
      if(!/^[a-f0-9]{32}$/.test(String(event.data.key||'')))throw Error('Invalid school assignment key');
      settings=incoming;schoolKey=event.data.key;schoolOrigin=event.origin;studentLabel=String(event.data.studentLabel||'School account').slice(0,110);
      const saved=checkedProgress(event.data.progress||{},settings);
      state.placed=new Set(saved.placed.filter(id=>byId.has(id)));
      state.incorrect=saved.incorrect;state.totalIncorrect=saved.totalIncorrect;state.resets=saved.resets;
      state.hintsUsed=readHintCounts(saved.hintsUsed,byId,settings.hintLimit);state.totalHintsUsed=saved.totalHintsUsed;
      schoolRevision=Number.isInteger(event.data.revision)?event.data.revision:0;
      restrictSources();const targets=targetList();state.selected=targets[0]?.id||null;
      schoolReady=true;state.finished=allMusclesComplete(state.placed,activeMuscles());drawAll();if(state.finished)showCompletion();else if(settings.maxIncorrect===1)requestAnimationFrame(()=>showResetNotice('warning'));say('School Muscle Builder ready.','success');if(schoolRevision===0)persist();
      schoolConfigDrawn396r8=true;finishSchoolLaunch396r8();
    }catch(err){say('School settings could not be verified: '+safeText(err),'warn',0);if(schoolMode)onLaunchError(err);}
  });
  if(schoolMode)window.parent.postMessage({type:'ANATOMIQ_LAB_HELLO_V1'},'*');
  const dragPreview=createAnatomyDrag391({THREE,scene,camera,canvas,invalidate});
  const thumbnails=createMuscleThumbnails391({THREE});
  let dragSession=null,userCameraTouched=false;
  const centerCamera=createCenterCamera394({camera,controls,invalidate});
  const cancelCenter=()=>{userCameraTouched=true;centerCamera.cancel();};
  canvas.addEventListener('pointerdown',cancelCenter,true);
  canvas.addEventListener('wheel',cancelCenter,true);
  controls.addEventListener?.('start',cancelCenter);
  function stopDrag(){
    const wasDragging=!!dragSession;
    dragSession=null;dragPreview.end();
    root.classList.remove('al-dragging');document.body.classList.remove('anatlab-dragging');
    if(wasDragging&&!interactionLocked)controls.enabled=originalControlsEnabled;
  }
  function startDrag(ev,target,row){
    if(ev.button!==0||ev.isPrimary===false||!schoolReady||interactionLocked||resetting||state.finished||state.mode!=='builder'||state.placed.has(target.id))return;
    cancelCenter();
    if(!dragPreview.start(target,ev))return;
    ev.preventDefault();ev.stopPropagation();
    state.selected=target.id;clearHint();drawRight();
    qs('targets').querySelectorAll('.al-muscle-row').forEach(b=>b.classList.toggle('active',b.dataset.targetId===target.id));
    dragSession={pointerId:ev.pointerId,id:target.id};
    controls.enabled=false;root.classList.add('al-dragging');document.body.classList.add('anatlab-dragging');
    try{row.setPointerCapture?.(ev.pointerId);}catch{}
    invalidate();
  }
  let hintPulseToken=0;
  let toastTimer=0,hintTimer=0,cueTimer=0,fadeToken=0;
  let noticeTimer=0,noticeFadeTimer=0,noticeToken=0,resetOutgoing=[],resetting=false,interactionLocked=false;
  function lockInteraction(){centerCamera.cancel();stopDrag();interactionLocked=true;controls.enabled=false;canvas.style.cursor='default';}
  function unlockInteraction(){interactionLocked=false;controls.enabled=originalControlsEnabled;canvas.style.cursor='';}
  // A safety net for selection from UI paths other than the native canvas handler.
  // The native pointerup picker itself is suppressed at its source in the local app patch.
  let nativeClearQueued=false;
  function onNativeSelection(ev){
    if(ev.detail?.index==null||nativeClearQueued||!root.isConnected)return;
    nativeClearQueued=true;queueMicrotask(()=>{nativeClearQueued=false;try{clearNativeSelection();}catch{}});
  }
  document.addEventListener('anatomiq:selection-change',onNativeSelection);
  try{clearNativeSelection();}catch{}
  function say(message,type='info',duration=3200){
    const node=qs('toast');clearTimeout(toastTimer);
    node.textContent=message;node.dataset.type=type;node.hidden=false;
    if(duration>0)toastTimer=setTimeout(()=>{node.hidden=true;},duration);
  }
  function clearHint(redraw=false){
    clearTimeout(hintTimer);hintTimer=0;hintPulseToken++;
    if(state.hint){state.hint=false;if(redraw){renderAnatomy();drawRight();}}
  }
  function pulseHint(target){
    const pulse=++hintPulseToken,started=performance.now();
    const members=memberMeshes(target);
    const frame=(now)=>{
      if(pulse!==hintPulseToken||!state.hint||!root.isConnected)return;
      const opacity=.15+.36*(.5-.5*Math.cos((now-started)*2*Math.PI/1450));
      for(const mesh of members){const rec=materialClones.get(mesh);if(!rec)continue;
        for(const material of rec.clones)material.opacity=opacity;
      }
      invalidate();requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  function useHint(){
    const target=getSelected();
    if(!target||!schoolReady||state.placed.has(target.id)||state.hint)return;
    const next=consumeHint(state.hintsUsed,target.id,settings.hintLimit);
    if(!next.allowed)return;
    state.hintsUsed=next.counts;state.totalHintsUsed=Math.min(10000,state.totalHintsUsed+1);state.hint=true;persist();
    renderAnatomy();drawRight();pulseHint(target);
    hintTimer=setTimeout(()=>{hintTimer=0;state.hint=false;hintPulseToken++;renderAnatomy();drawRight();},HINT_MS);
  }
  function showPlacementCue(ok){
    const node=qs('placement-cue');clearTimeout(cueTimer);
    node.hidden=false;node.className='al-placement-cue '+(ok?'is-correct':'is-incorrect');
    // Restart the same animation for consecutive attempts.
    void node.offsetWidth;node.classList.add('is-active');
    cueTimer=setTimeout(()=>{node.hidden=true;node.classList.remove('is-active');},ok?930:1050);
  }
  function showResetNotice(kind,after){
    const notice=qs('reset-notice');const title=qs('reset-notice-title');const body=qs('reset-notice-body');
    const button=qs('reset-notice-continue'),symbol=qs('reset-notice-symbol');
    const token=++noticeToken;clearTimeout(noticeTimer);clearTimeout(noticeFadeTimer);
    lockInteraction();notice.hidden=false;notice.className='al-reset-notice is-'+kind;
    if(kind==='warning'){
      title.textContent='One incorrect placement remaining';
      body.textContent='Your next incorrect placement will reset the entire build. Look carefully before choosing your next location.';
      symbol.textContent='!';button.hidden=false;
    }else{
      title.textContent='Your build has been reset';
      body.textContent='The incorrect placement limit was reached. Your placed muscles will fade away, and you can start again.';
      symbol.textContent='↺';button.hidden=true;
    }
    const finish=()=>{
      if(token!==noticeToken||!root.isConnected)return;
      clearTimeout(noticeTimer);notice.classList.add('is-hiding');
      noticeFadeTimer=setTimeout(()=>{
        if(token!==noticeToken||!root.isConnected)return;
        notice.hidden=true;notice.classList.remove('is-hiding');
        if(after)after();else unlockInteraction();
      },RESET_NOTICE_TIMING.fade);
    };
    button.onclick=()=>{button.onclick=null;finish();};
    noticeTimer=setTimeout(finish,kind==='warning'?RESET_NOTICE_TIMING.warningHold:RESET_NOTICE_TIMING.resetHold);
    notice.focus({preventScroll:true});
  }
  function fadeResetBuild(){
    const meshes=[...new Set(resetOutgoing)].filter(m=>m?.isMesh);
    // Any placement or hint material clone must be released first.
    cleanMaterials();
    const fades=[];
    for(const mesh of meshes){
      const originals=Array.isArray(mesh.material)?mesh.material:[mesh.material];
      const clones=originals.map(m=>{const c=m.clone();c.transparent=true;c.depthWrite=false;c.opacity=m.opacity??1;return c;});
      mesh.material=Array.isArray(mesh.material)?clones:clones[0];
      materialClones.set(mesh,{original:Array.isArray(mesh.material)?originals:originals[0],clones});
      for(let i=0;i<clones.length;i++)fades.push({material:clones[i],opacity:originals[i]?.opacity??1});
    }
    const token=++fadeToken,start=performance.now();
    const frame=now=>{
      if(token!==fadeToken||!root.isConnected)return;
      const fraction=Math.min(1,Math.max(0,(now-start)/RESET_NOTICE_TIMING.muscleFade));
      const eased=fraction*fraction*(3-2*fraction);
      for(const {material,opacity} of fades)material.opacity=opacity*(1-eased);
      invalidate();
      if(fraction<1)requestAnimationFrame(frame);
      else{
        cleanMaterials();resetOutgoing=[];resetting=false;
        renderAnatomy();drawTargets();drawRight();requestPlacementFrame();unlockInteraction();
        say('Build reset. Start again from the skeleton.','info',3000);
      }
    };
    if(fades.length)requestAnimationFrame(frame);
    else {resetOutgoing=[];resetting=false;renderAnatomy();drawAll();unlockInteraction();}
  }
  function beginBuildReset(){
    resetting=true;lockInteraction();
    resetOutgoing=[...new Set([...state.placed].flatMap(id=>memberMeshes(byId.get(id))))];
    state.finished=false;state.placed.clear();state.tries={};state.hintsUsed={};clearHint();stopDrag();
    persist();drawTargets();drawRight();renderAnatomy();requestPlacementFrame();
    showResetNotice('reset',fadeResetBuild);
  }
  // This preview alone controls mesh visibility; original scene state is restored on exit.
  function cleanMaterials(){
    fadeToken++; // Any scheduled fade frame must stop before touching disposed clones.
    for(const [mesh,{original,clones}] of materialClones){mesh.material=original;clones.forEach(m=>m.dispose?.());}
    materialClones.clear();
  }
  function fadePlacedMuscle(target){
    const meshes=memberMeshes(target);
    if(!meshes.length||(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches))return;
    const materials=[];
    for(const mesh of meshes){
      const originals=Array.isArray(mesh.material)?mesh.material:[mesh.material];
      const clones=originals.map(m=>{
        const c=m.clone();c.transparent=true;c.opacity=0;c.depthWrite=false;return c;
      });
      materialClones.set(mesh,{original:mesh.material,clones});
      mesh.material=Array.isArray(mesh.material)?clones:clones[0];
      materials.push(...clones.map((c,i)=>({clone:c,opacity:originals[i].opacity??1})));
    }
    const token=++fadeToken;
    const start=performance.now(),duration=560;
    const frame=now=>{
      if(token!==fadeToken||!root.isConnected)return;
      const t=Math.min(1,(now-start)/duration),alpha=t*t*(3-2*t);
      for(const {clone,opacity} of materials)clone.opacity=opacity*alpha;
      invalidate();
      if(t<1)requestAnimationFrame(frame);
      else{
        for(const mesh of meshes){const record=materialClones.get(mesh);if(!record)continue;
          mesh.material=record.original;record.clones.forEach(m=>m.dispose?.());materialClones.delete(mesh);
        }
        invalidate();
      }
    };
    requestAnimationFrame(frame);
  }
  function showGhost(mesh){
    if(materialClones.has(mesh))return;
    const originals=Array.isArray(mesh.material)?mesh.material:[mesh.material];
    const clones=originals.map(m=>{const c=m.clone();c.transparent=true;c.opacity=.15;c.depthWrite=false;c.side=THREE.DoubleSide;
      c.map=null;c.color?.setHex?.(0xff435d);c.emissive?.setHex?.(0x611220);c.emissiveIntensity=.48;
      return c;});
    materialClones.set(mesh,{original:mesh.material,clones});mesh.material=Array.isArray(mesh.material)?clones:clones[0];
  }
  // Keep the preview's own visibility model independent from AnatomIQ's chapter
  // visibility reconciler. Native rendering may re-hide bones after a Lab state
  // change; enforce immediately before the actual scene render as well.
  const controlledMeshes=[...new Set([...structures.map(s=>s.mesh),...looseCartilage].filter(m=>m?.isMesh))];
  let intendedMeshes=new Set();
  function enforceLabVisibility(){
    if(!root.isConnected)return;
    applyLabVisibility(controlledMeshes,intendedMeshes,scene);
  }
  const nativeRender=renderer.render;
  if(typeof nativeRender==='function'){
    renderer.render=function(...args){
      if(args[0]===scene&&document.body.classList.contains('anatlab-local')){
        enforceLabVisibility();if(labBackground&&scene.background!==labBackground)scene.background=labBackground;
      }
      return nativeRender.apply(this,args);
    };
  }
  function renderAnatomy(){
    cleanMaterials();
    let active=[];
    if(state.mode==='builder'){
      if(state.finished)active=[...muscles.map(s=>s.mesh)];
      for(const id of state.placed){const t=byId.get(id);if(t)active.push(...memberMeshes(t));}
      if(resetting)active.push(...resetOutgoing);
      if(state.hint&&!state.finished){const t=getSelected();if(t&&!state.placed.has(t.id)){
        for(const m of memberMeshes(t)){active.push(m);showGhost(m);}
      }}
    }else if(state.mode==='study'){
      active=memberMeshes(getSelected());
    }else if(state.mode==='quiz'){
      const q=state.quiz[state.quizIndex];if(q)active=memberMeshes(byId.get(q.id));
    }
    // Build the allowed set atomically, so one redraw never drops the bones.
    intendedMeshes=new Set([...bones.map(b=>b.mesh),...active]);
    enforceLabVisibility();
    invalidate();
  }
  function focusTarget(target=getSelected()){
    centerCamera.cancel();
    if(!target)return;
    const box=new THREE.Box3();for(const m of memberMeshes(target))box.expandByObject(m);
    if(box.isEmpty())return;
    const c=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
    const dir=camera.position.clone().sub(controls.target).normalize();if(dir.lengthSq()<.5)dir.set(0,0,1);
    const distance=Math.max(size.length()*2.7,skeletonHeight*.17);
    controls.target.copy(c);camera.position.copy(c).addScaledVector(dir,distance);
    camera.near=Math.max(.001,distance/1000);camera.far=Math.max(50,distance*80);
    camera.updateProjectionMatrix();controls.update();invalidate();
  }
  function focusSkeleton(animate=true){
    if(skeletonBounds.isEmpty()||interactionLocked||dragSession)return;
    const center=skeletonBounds.getCenter(new THREE.Vector3()),size=skeletonBounds.getSize(new THREE.Vector3());
    const styled=getComputedStyle(root).position==='fixed';
    const rect=canvas.getBoundingClientRect(),left=styled?root.querySelector('.al-left')?.getBoundingClientRect():null,right=styled?root.querySelector('.al-right')?.getBoundingClientRect():null;
    const head=styled&&!schoolMode?root.querySelector('.al-head')?.getBoundingClientRect():null,nav=styled?navigation.getBoundingClientRect():null;
    const halfWidth=Math.min(rect.width/2,rect.left+rect.width/2-(left?.right??rect.left),(right?.left??rect.right)-(rect.left+rect.width/2));
    const halfHeight=Math.min(rect.height/2,rect.top+rect.height/2-(head?.bottom??rect.top),(nav?.top??rect.bottom)-(rect.top+rect.height/2));
    const distance=frontFrame394(size,camera,{width:2*Math.max(0,halfWidth)/Math.max(1,rect.width),height:2*Math.max(0,halfHeight)/Math.max(1,rect.height)});
    camera.near=Math.max(.001,Math.min(camera.near,distance/1000));camera.far=Math.max(camera.far,50,distance*80);camera.updateProjectionMatrix();
    centerCamera.center(center,distance,animate&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  }
  function download(name,content){
    const url=URL.createObjectURL(new Blob([content],{type:'application/json'}));
    const a=document.createElement('a');a.download=name;a.href=url;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function drawTargets(){
    const list=qs('targets');list.replaceChildren();
    const needle=qs('search').value.toLowerCase().trim();
    const items=sourceItems().filter(row=>row.label.toLowerCase().includes(needle));
    const availableCount=items.filter(row=>row.available).length;
    qs('list-count').textContent=sourceRows[state.scope]?`${items.length} terms · ${availableCount} available`:`${items.length} muscle${items.length===1?'':'s'}`;
    for(const entry of items){
      const target=entry.target;
      const row=el('button','al-muscle-row');row.type='button';if(target)row.dataset.targetId=target.id;
      row.classList.toggle('active',!!target&&target.id===state.selected);
      row.disabled=!entry.available;
      if(!entry.available)row.classList.add('unavailable');
      const name=div('al-muscle-name',entry.label);
      const meta=div('al-muscle-meta',!entry.available?'Not in current model':target.grouped?'Whole muscle · either side':target.members.length>1?'Either side':'One location');
      const box=div('al-muscle-text');box.append(name,meta);
      const thumb=el('span','al-muscle-thumbnail');
      if(entry.available){const img=el('img','al-muscle-image');img.alt='';img.draggable=false;img.setAttribute('aria-hidden','true');thumb.append(img);thumbnails.schedule(target,img);}
      row.append(thumb,box);
      const pill=el('span','al-mini-pill');
      if(entry.available){
        const done=state.mode==='builder'?state.placed.has(target.id):state.cards.some(c=>c.id===target.id);
        pill.classList.toggle('done',done);
        pill.classList.toggle('is-add',!done);
        pill.textContent=done?'✓':'';
        pill.setAttribute('aria-label',done?'Completed':'Not yet completed');
      }else{
        pill.classList.add('unavailable');pill.textContent='—';
      }
      row.append(pill);
      if(target){row.addEventListener('pointerdown',ev=>startDrag(ev,target,row));row.addEventListener('click',()=>{
        state.selected=target.id;
        try{clearNativeSelection();}catch{}
        if(state.mode==='quiz')state.mode='study';
        clearHint();drawAll();
        if(state.mode==='study')focusTarget(target);
      });}
      list.append(row);
    }
    if(!items.length)list.append(div('al-empty','No muscles match this search.'));
    qs('left-note').textContent='';
  }
  function field(title,content){const item=div('al-stat');item.append(el('span','',title),el('strong','',String(content)));return item;}
  function drawBuilder(panel){
    const t=getSelected();if(!t){panel.append(div('al-builder-card','No compatible muscles are available in this source.'));return;}
    const placed=state.placed.has(t.id);
    const current=targetList();
    const done=current.filter(target=>state.placed.has(target.id)).length;
    const incorrect=state.totalIncorrect;
    const progress=div('al-builder-card al-progress-card');
    progress.append(el('span','al-kicker','PROGRESS'),el('h2','','Build progress'));
    const stats=div('al-stats');
    stats.append(field('Muscles completed',`${done} / ${current.length}`),field('Incorrect placements',incorrect));
    progress.append(stats);
    if(settings.maxIncorrect>0){const left=remainingBeforeReset(state.incorrect,settings.maxIncorrect);progress.append(el('p','al-muted',`Total incorrect placements: ${state.totalIncorrect} · Build resets: ${state.resets}`));const remaining=el('div','al-remaining-placements',`Incorrect placements left this attempt: ${left}`);if(left===1)remaining.classList.add('is-warning');progress.append(remaining);}
    const progressTrack=div('al-progress-track');
    const progressFill=div('al-progress-fill');progressFill.style.width=`${current.length?Math.round(100*done/current.length):0}%`;
    progressTrack.append(progressFill);progress.append(progressTrack);
    panel.append(progress);

    const selected=div('al-builder-card al-selected-card');
    selected.append(el('span','al-kicker','SELECTED MUSCLE'),el('h2','',t.name));
    selected.append(el('p','al-muted',placed?'Muscle placed on your skeleton.':'Drag this muscle from the tray onto either side of the skeleton.'));
    const actions=div('al-actions');
    const remaining=remainingHints(state.hintsUsed,settings.hintLimit);
    const hintButton=btn(`Hint (${remaining} remaining)`,useHint);
    hintButton.disabled=placed||state.hint||remaining===0;
    hintButton.setAttribute('aria-label',`Hint for ${t.name}; ${remaining} remaining for this build`);
    actions.append(hintButton);selected.append(actions);
    if(!schoolMode&&placed)selected.append(btn('Remove this muscle',()=>{
      state.placed.delete(t.id);state.finished=false;root.classList.remove('al-finished');qs('completion').hidden=true;clearHint();persist();drawAll();say('Muscle removed. Place it again to practice.');
    },'al-wide'));
    if(!schoolMode)selected.append(btn('Reset entire build',()=>{
      if(!confirm('Reset all placed muscles and attempts in this local prototype?'))return;
      state.placed.clear();state.finished=false;root.classList.remove('al-finished');qs('completion').hidden=true;state.tries={};state.incorrect=0;state.totalIncorrect=0;state.resets=0;state.hintsUsed={};state.totalHintsUsed=0;clearHint();persist();drawAll();say('Skeleton reset.');
    },'al-wide al-danger'));
    panel.append(selected);
  }
  function drawStudy(panel){
    const t=getSelected();const existing=state.cards.find(c=>c.id===t.id);
    panel.append(el('h2','',t.name),el('p','al-muted','Create your own study cards, then use the same AnatomIQ meshes for a 3D self-test.'));
    const tools=div('al-actions');tools.append(btn('Focus 3D muscle',()=>focusTarget(t),'al-primary'),btn(existing?'Remove card':'Add to study set',()=>{
      if(existing)state.cards=state.cards.filter(c=>c.id!==t.id);
      else if(state.cards.length<100)state.cards.push({id:t.id,notes:sanitizeNotes({})});
      else{say('Maximum 100 cards for this local prototype.','warn');return;}
      persist();drawAll();
    }));panel.append(tools);
    const count=el('p','al-subhead',`${state.cards.length} study card${state.cards.length===1?'':'s'} created`);panel.append(count);
    if(existing){
      const labels=[['origin','Origin'],['insertion','Insertion'],['action','Action'],['memory','Memory clue / description']];
      for(const [key,title] of labels){const wrap=el('label','al-field',title);const field=el('textarea','al-textarea');field.rows=key==='memory'?3:2;field.maxLength=750;field.value=existing.notes[key]||'';
        field.placeholder='Write in your own words…';field.addEventListener('input',()=>{existing.notes[key]=field.value;persist();});wrap.append(field);panel.append(wrap);}
    }else panel.append(div('al-instructions','Select “Add to study set” to write what you know about this muscle.'));
    const footer=div('al-actions');footer.append(btn('Export study set',()=>{
      if(!state.cards.length){say('Add at least one muscle card first.','warn');return;}
      download('AnatomIQ-Student-Muscle-Study-Set.json',JSON.stringify(exportStudy(state.cards,byId),null,2));say('Study set exported as JSON.');
    }));footer.append(btn('Start self-test',()=>startQuiz(),'al-primary'));panel.append(footer);
    const importer=btn('Import study set JSON',()=>qs('import').click(),'al-wide');panel.append(importer);
    const cardList=div('al-card-list');for(const c of state.cards){const target=byId.get(c.id);if(!target)continue;
      cardList.append(btn(target.name,()=>{state.selected=c.id;drawAll();focusTarget(target);},'al-card-chip'));}panel.append(cardList);
  }
  function startQuiz(){
    clearHint();
    const ids=state.cards.map(c=>c.id);
    const q=createQuestions(ids,byId);
    if(q.length<2){say('Create at least two study cards for the 3D self-test.','warn');return;}
    state.quiz=q;state.quizIndex=0;state.quizAnswers=[];state.quizResponded=false;state.quizChoice=null;state.mode='quiz';drawAll();focusTarget(byId.get(q[0].id));
  }
  function drawQuiz(panel){
    const n=state.quiz.length,i=state.quizIndex;
    if(!n){panel.append(el('h2','','3D Self-Test'),el('p','al-muted','Generate a practice quiz from the muscles in your student-created study set.'));
      panel.append(btn('Start practice',startQuiz,'al-primary al-wide'));return;}
    if(i>=n){const correct=state.quizAnswers.filter(a=>a.ok).length;
      panel.append(el('h2','','Self-test complete'),el('p','al-muted',`${correct} of ${n} correct · ${Math.round(100*correct/n)}%`));
      panel.append(btn('Try again',startQuiz,'al-primary al-wide'));panel.append(btn('Edit study cards',()=>{state.mode='study';drawAll();},'al-wide'));return;}
    const q=state.quiz[i];panel.append(el('span','al-kicker',`QUESTION ${i+1} OF ${n}`),el('h2','','Identify the muscle'),el('p','al-muted','Look at the isolated muscle on the real 3D skeleton, then select its name. Rotate or zoom the model as needed.'));
    const choices=div('al-choices');for(const option of q.options){const b=btn(option.name,()=>{
      if(state.quizResponded)return;
      state.quizChoice=option.id;state.quizResponded=true;const ok=option.id===q.correctId;
      state.quizAnswers.push({id:q.id,choice:option.id,ok});drawRight();say(ok?'Correct identification.':'Incorrect — review the highlighted muscle and its shape.',ok?'success':'warn');
    },'al-choice');if(state.quizResponded){b.disabled=true;if(option.id===q.correctId)b.classList.add('correct');else if(option.id===state.quizChoice)b.classList.add('incorrect');}
      choices.append(b);}panel.append(choices);
    if(state.quizResponded){panel.append(el('p','al-feedback',state.quizChoice===q.correctId?'Correct! This muscle is '+byId.get(q.id).name+'.':'Correct answer: '+byId.get(q.id).name+'.'));
      panel.append(btn(i===n-1?'View results':'Next question',()=>{state.quizIndex++;state.quizResponded=false;state.quizChoice=null;drawAll();if(state.quizIndex<n)focusTarget(byId.get(state.quiz[state.quizIndex].id));},'al-primary al-wide'));}
    panel.append(btn('Edit study set',()=>{state.mode='study';drawAll();},'al-wide'));
  }
  // Completion is a presentation state. Student-reported counters remain intact.
  let reportExport=null;
  function focusFrontComplete(){
    centerCamera.cancel();
    const box=new THREE.Box3();for(const mesh of [...bones.map(b=>b.mesh),...muscles.map(m=>m.mesh)])if(mesh)box.expandByObject(mesh);
    if(box.isEmpty())return;
    const center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
    const vfov=THREE.MathUtils?.degToRad?THREE.MathUtils.degToRad(camera.fov):camera.fov*Math.PI/180;
    const hfov=2*Math.atan(Math.tan(vfov/2)*Math.max(.25,camera.aspect));
    const distance=Math.max(size.y/(2*Math.tan(vfov/2)),size.x/(2*Math.tan(hfov/2)),size.z/(2*Math.tan(vfov/2)))*1.48;
    controls.target.copy(center);camera.position.set(center.x,center.y,center.z+Math.max(.25,distance));
    camera.near=Math.max(.001,distance/10000);camera.far=Math.max(50,distance*80);
    camera.updateProjectionMatrix();controls.update();invalidate();
  }
  function reportData(){const targets=activeMuscles();return {title:settings.title,student:studentLabel,
    completed:targets.filter(t=>state.placed.has(t.id)).map(t=>t.name),total:targets.length,
    incorrect:state.totalIncorrect,resets:state.resets,
    hints:state.totalHintsUsed,date:new Date().toISOString(),
    note:'Student-reported practice activity; not an independently verified assessment.'};}
  function showCompletion(){
    if(!state.finished||!root.isConnected)return;
    renderAnatomy();focusFrontComplete();
    root.classList.add('al-finished');
    const data=reportData(),stats=qs('completion-stats');stats.replaceChildren();
    for(const [name,value] of [['Muscles completed',data.completed.length+' / '+data.total],['Incorrect placements',data.incorrect],['Build resets',data.resets],['Hints used',data.hints]])stats.append(field(name,value));
    qs('completion').hidden=false;qs('report-export').hidden=true;reportExport=null;
    say('Muscle Builder complete.','success',3500);
  }
  qs('report-pdf').addEventListener('click',()=>{try{
    reportExport=prepareReportExport(reportData(),makeReportPDF);
    qs('report-export').hidden=false;
    qs('export-status').textContent='Your PDF is ready. Choose Download, Save to Files, or Share.';
  }catch(err){say('PDF could not be prepared: '+safeText(err),'warn');}});
  qs('download-pdf').addEventListener('click',()=>{if(reportExport)reportExport.download();});
  qs('save-pdf').addEventListener('click',async()=>{if(!reportExport)return;try{await reportExport.saveToFiles();qs('export-status').textContent='Save completed or download started.';}catch(err){qs('export-status').textContent='Save unavailable: '+safeText(err);}});
  qs('share-pdf').addEventListener('click',async()=>{if(!reportExport)return;try{await reportExport.share();}catch(err){qs('export-status').textContent='Sharing unavailable: '+safeText(err);}});
  qs('report-review').addEventListener('click',()=>{qs('completion').hidden=true;root.classList.remove('al-finished');state.reportOpen=false;drawAll();focusFrontComplete();});
  function drawRight(){
    const pane=qs('right-body');pane.replaceChildren();
    if(state.mode==='builder')drawBuilder(pane);
    else{
      const card=div('al-builder-card al-secondary-card');
      card.append(el('span','al-kicker',state.mode==='study'?'STUDY SET':'SELF-TEST'));
      if(state.mode==='study')drawStudy(card);else drawQuiz(card);
      pane.append(card);
    }
  }
  function drawAll(){
    if(state.mode!=='builder')state.mode='builder';
    root.dataset.mode=state.mode;
    qs('pane-title').textContent={builder:'Muscle Builder',study:'Study Set Creator',quiz:'3D Self-Test'}[state.mode];
    qs('pane-desc').textContent={builder:'Drag a muscle from the tray onto its location on the skeleton.',study:'Choose muscles and write your own study notes.',quiz:'Test yourself with 3D muscle identification.'}[state.mode];
    qs('footer-mode').textContent=qs('pane-title').textContent;
    qs('footer-progress').textContent=state.mode==='builder'?`${state.placed.size} placed`:state.mode==='study'?`${state.cards.length} cards`:`${state.quizAnswers.length} answers`;
    root.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===state.mode);b.setAttribute('aria-selected',String(b.dataset.mode===state.mode));});
    drawTargets();drawRight();renderAnatomy();
  }
  const raycaster=new THREE.Raycaster();const mouse=new THREE.Vector2();
  function locatePlacement(ev){
    const rect=canvas.getBoundingClientRect();if(rect.width<10||rect.height<10)return null;
    mouse.x=((ev.clientX-rect.left)/rect.width)*2-1;
    mouse.y=-((ev.clientY-rect.top)/rect.height)*2+1;
    raycaster.setFromCamera(mouse,camera);
    return raycaster.intersectObjects(bones.map(s=>s.mesh).filter(Boolean),true).find(hit=>hit.object?.visible&&hit.point);
  }
  function requestPlacementFrame(){
    // AnatomIQ's renderer is usually demand-driven. Notify the same camera
    // change listeners that a drag would, rather than waiting for movement.
    const notify=()=>{try{controls.dispatchEvent?.({type:'change'});}catch(e){console.debug('Lab redraw notification:',e);}invalidate();};
    notify();
    requestAnimationFrame(()=>{if(!root.isConnected||state.mode!=='builder')return;
      enforceLabVisibility();notify();
    });
  }
  function placeAtScreen(point,heldPlacement=null){
    if(!schoolReady){say('Waiting for verified school assignment.','warn');return;}
    const t=getSelected();
    if(state.finished||interactionLocked||resetting)return;
    if(!t||state.placed.has(t.id)){say('Select an unplaced muscle from the tray.');return;}
    // Anatomical correctness remains based on the HELD MUSCLE, not the cursor.
    camera.updateMatrixWorld?.(true);
    enforceLabVisibility();
    const visual=evaluateHeldDrop392(heldPlacement,t,THREE,camera,state.level);
    // Legacy minimal renderer fallback only when the 3D drag API is unavailable.
    // Real 3D drops never substitute the cursor for the held mesh.
    const legacy=!THREE.Group||!THREE.Plane||!THREE.Matrix4||!scene.add;
    const hit=!visual.supported&&legacy?locatePlacement(point):null;
    const ok=visual.supported?visual.ok:(hit?evaluatePlacement(hit.point,memberMeshes(t),THREE,skeletonHeight,state.level).ok:false);
    const contact=ok?null:legacy?{supported:true,contact:!!hit}:skeletonDrop395(heldPlacement,bones.map(s=>s.mesh),THREE,camera);
    // Local diagnostic only; no student data or identifiers, no network.
    if(allowedLocal)window.AnatomIQDrop395={correct:ok,contact:contact?.contact??null,supported:contact?.supported??visual.supported,previewMeshes:heldPlacement?.previewMeshes?.length||0,boneCount:bones.length,method:contact?.method||(ok?'correctness':'projected-triangles')};
    try{clearNativeSelection();}catch(e){console.debug('Lab selection cleanup:',e);}
    enforceLabVisibility();
    requestAnimationFrame(()=>{try{clearNativeSelection();}catch{}enforceLabVisibility();});
    if(!ok){
      if(!contact.supported){say('Placement could not be evaluated — try again.','info',1800);return;}
      if(!contact.contact){say('Outside skeleton — reposition the muscle.','info',1800);return;}
    }
    if(ok){
      clearHint();state.placed.add(t.id);persist();drawAll();
      fadePlacedMuscle(t);
      showPlacementCue(true);requestPlacementFrame();say(`${t.name} placed correctly.`, 'success');
      if(allMusclesComplete(state.placed,activeMuscles())){state.finished=true;clearHint();persist();setTimeout(showCompletion,780);}
    }else{
      state.tries[t.id]=(state.tries[t.id]||0)+1;
      const outcome=incorrectPlacementOutcome(state,settings.maxIncorrect);
      state.incorrect=outcome.incorrect;state.totalIncorrect=outcome.totalIncorrect;state.resets=outcome.resets;
      if(outcome.reset){beginBuildReset();return;}
      drawRight();persist();showPlacementCue(false);
      if(resetNoticeType(state,settings.maxIncorrect)==='warning')showResetNotice('warning');
      else say(`Not quite — reposition ${t.name}.`,'warn',4100);
    }
  }

  // Pointer capture stays with the tray item while the gesture crosses into
  // the WebGL viewer. A camera freeze prevents any model rotation mid-drag.
  window.addEventListener('pointermove',ev=>{
    if(!dragSession||ev.pointerId!==dragSession.pointerId)return;
    ev.preventDefault();dragPreview.move(ev);
  },true);
  window.addEventListener('pointerup',ev=>{
    if(!dragSession||ev.pointerId!==dragSession.pointerId)return;
    ev.preventDefault();ev.stopPropagation();
    const rect=canvas.getBoundingClientRect();
    const top=document.elementFromPoint?.(ev.clientX,ev.clientY);
    const obscured=!!top?.closest?.('.al-panel,.al-right,.al-head,.al-navigation,.al-completion,.al-reset-notice,.al-footer');
    const valid=isDropInViewer391(ev.clientX,ev.clientY,rect,obscured);
    // Use the released 3D muscle's projected geometry *before* it is disposed.
    // Pointer coordinates are only used to check that the gesture ends in the
    // viewport (not to decide whether the muscle is anatomically correct).
    if(valid)dragPreview.move(ev);
    const held=valid?dragPreview.snapshot():null;
    stopDrag();
    if(valid)placeAtScreen(ev,held);
  },true);
  const cancelDrag=ev=>{if(!dragSession||(!ev||ev.pointerId===dragSession.pointerId))stopDrag();};
  window.addEventListener('pointercancel',cancelDrag,true);
  window.addEventListener('blur',()=>stopDrag());
  canvas.addEventListener('contextmenu',ev=>{if(dragSession)ev.preventDefault();});
  for(const tab of root.querySelectorAll('[data-mode]'))tab.addEventListener('click',()=>{
      if(tab.dataset.mode!=='builder')return;
    clearHint();state.mode=tab.dataset.mode;drawAll();
    focusSkeleton();
  });
  qs('search').addEventListener('input',drawTargets);
  qs('clear-search').addEventListener('click',()=>{qs('search').value='';drawTargets();});
  const file=el('input');file.id='al-import';file.type='file';file.accept='.json,application/json';file.hidden=true;root.append(file);
  file.addEventListener('change',async()=>{try{const raw=JSON.parse(await file.files[0].text());state.cards=importStudy(raw,byId);persist();state.mode='study';drawAll();say(`Imported ${state.cards.length} compatible cards.`,'success');}catch(e){say('Import failed: '+safeText(e),'warn');}finally{file.value='';}});
  qs('exit').addEventListener('click',()=>{
    // A page reload is the safest way to restore every native renderer callback and project UI.
    if(!schoolMode)location.href=query.get('labReturn')==='setup'?new URL('./muscle-builder.html',location.href).href:new URL('./',location.href).href;
  });
  function layout(){centerCamera.cancel();try{renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/Math.max(1,innerHeight);camera.updateProjectionMatrix();controls.update();invalidate();}catch(e){console.warn('Anatomy Lab resize:',e);}}
  window.addEventListener('resize',layout);
  const onPageHide=()=>{centerCamera.cancel();controls.removeEventListener?.('start',cancelCenter);canvas.removeEventListener('pointerdown',cancelCenter,true);canvas.removeEventListener('wheel',cancelCenter,true);hintPulseToken++;stopDrag();thumbnails.dispose();clearTimeout(hintTimer);clearTimeout(toastTimer);clearTimeout(cueTimer);clearTimeout(noticeTimer);clearTimeout(noticeFadeTimer);noticeToken++;document.removeEventListener('anatomiq:selection-change',onNativeSelection);unlockInteraction();dragPreview.dispose();if(typeof nativeRender==='function')renderer.render=nativeRender;cleanMaterials();for(const [obj,v] of originalVis)obj.visible=v;camera.position.copy(oldCamera.pos);controls.target.copy(oldCamera.target);camera.near=oldCamera.near;camera.far=oldCamera.far;camera.aspect=oldCamera.aspect;scene.background=originalSceneBackground;};
  window.addEventListener('pagehide',onPageHide,{once:true});
  const stateAPI={type:'AnatomIQ Anatomy Lab 396',targets:allTargets.length,groups:allTargets.filter(t=>t.grouped).length,chapterTargets:visibleTargets.length,loaded:true};
  window.__AnatomIQLocalLab386=stateAPI;
  drawAll();layout();focusSkeleton(false);
  function finishSchoolLaunch396r8(){
    if(schoolLaunchSignaled396r8||(schoolMode&&!schoolConfigDrawn396r8)||!style.sheet||!root.isConnected)return;
    layout();if(!state.finished&&!interactionLocked)focusSkeleton(false);invalidate();
    schoolLaunchSignaled396r8=true;onLaunchReady();
  }
  if(!style.sheet)style.addEventListener('load',()=>{try{
    if(!userCameraTouched&&!state.finished&&!interactionLocked&&root.isConnected){layout();focusSkeleton(false);}
    finishSchoolLaunch396r8();
  }catch(err){onLaunchError(err);console.warn('Muscle Builder layout:',err);}}, {once:true});
  finishSchoolLaunch396r8();
  if(state.finished)requestAnimationFrame(showCompletion);
  if(schoolReady&&!state.finished&&settings.maxIncorrect===1)requestAnimationFrame(()=>showResetNotice('warning'));
  say(schoolMode?'Waiting for school assignment…':'Drag a muscle from the tray onto the skeleton to start.', 'info', schoolMode?0:4000);
}
