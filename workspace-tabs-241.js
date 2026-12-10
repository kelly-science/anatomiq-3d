/* AnatomIQ 2.2.41. Project tabs and Teacher Lesson Settings. No anatomy or occlusion changes. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const student=()=>document.body.classList.contains('student-mode')||/^#(?:scene|lesson)=/.test(location.hash);
  const STORAGE='anatomiq-teacher-workspace-tabs-v1';
  const LIMIT=10;
  let workspaces=[],active='',switching=false,started=false,bar,tabStrip,modal;
  let renderedIds=new Set();
  const toast=msg=>{const el=$('app-toast');if(el){el.textContent=msg;el.hidden=false;}else console.info(msg);};
  const bridge=()=>window.__AnatomIQWorkspaceBridge;
  const id=()=>`w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,9)}`;
  const current=()=>workspaces.find(w=>w.id===active);
  const clone=o=>structuredClone(o);
  function persist(){
    try{localStorage.setItem(STORAGE,JSON.stringify({v:1,active,workspaces}));return true;}
    catch(e){toast('Workspace backup storage is full. Save projects to the Scene Library before opening more tabs.');console.warn('Workspace tabs could not persist',e);return false;}
  }
  function capture(){
    if(switching||!bridge()?.ready()||!current())return;
    try{current().state=bridge().capture();current().name=bridge().title;current().updated=Date.now();}
    catch(e){console.warn('Workspace snapshot failed',e);}
  }
  function syncActive(){if(!started||switching)return;capture();persist();render();}
  // ANATOMIQ_LESSON_RENAME_250 — one editor shared by the tab title and File menu.
  function renameLesson(){
    if(student()||switching||!bridge()?.ready()||!current())return;
    const tab=tabStrip?.querySelector('.anat-project-tab.active');
    const button=tab?.querySelector('.anat-project-switch');
    const label=button?.querySelector('span:nth-child(2)');
    if(!label||tab.querySelector('.anat250-tab-title-input'))return;
    const source=$('project-title');if(!source)return;
    const before=source.value.trim()||current().name||'Untitled lesson';
    const editor=document.createElement('input');
    editor.type='text';editor.className='anat250-tab-title-input';
    editor.maxLength=90;editor.value=before;
    editor.setAttribute('aria-label','Rename lesson');
    label.replaceWith(editor);editor.focus();editor.select();
    let finished=false;
    const finish=commit=>{
      if(finished)return;finished=true;
      const next=editor.value.trim();
      if(commit&&next&&next!==before){
        source.value=next;
        source.dispatchEvent(new Event('input',{bubbles:true}));
        document.title=next+' • AnatomIQ Studio';
        syncActive();
      }else render();
    };
    editor.addEventListener('keydown',e=>{
      if(e.key==='Enter'){e.preventDefault();e.stopPropagation();finish(true);}
      else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(false);}
      else e.stopPropagation();
    });
    editor.addEventListener('click',e=>e.stopPropagation());
    editor.addEventListener('blur',()=>finish(true),{once:true});
  }
  async function titleClick(target){
    if(target!==active)await switchTab(target);
    if(target===active)renameLesson();
  }

  function render(){
    if(!tabStrip)return;
    const animate=document.body.classList.contains('aiq411')&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    const existing=new Map([...tabStrip.querySelectorAll('.anat-project-tab[data-workspace-id]:not(.aiq411-closing)')].map(node=>[node.dataset.workspaceId,node]));
    const closing=animate?[...existing].filter(([key])=>!workspaces.some(w=>w.id===key)).map(([key,node])=>({node,index:[...tabStrip.children].indexOf(node),width:node.getBoundingClientRect().width})):[];
    tabStrip.replaceChildren();
    workspaces.forEach(w=>{
      const tab=document.createElement('div');tab.className='anat-project-tab'+(w.id===active?' active':'');
      tab.setAttribute('role','presentation');tab.dataset.workspaceId=w.id;
      const open=document.createElement('button');open.type='button';open.className='anat-project-switch';
      open.setAttribute('role','tab');open.setAttribute('aria-selected',String(w.id===active));open.title=w.name;
      const name=document.createElement('span');name.textContent=w.name||'Untitled lesson';
      const dot=document.createElement('span');dot.className='anat-project-dot';dot.textContent=w.state?.lastLibrarySnapshot && JSON.stringify(w.state?.project)===w.state?.lastLibrarySnapshot?'':'•';
      open.append(dot,name);open.addEventListener('click',()=>void switchTab(w.id));
      name.className='anat250-tab-title';name.title='Rename lesson';
      name.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();void titleClick(w.id);});
      const close=document.createElement('button');close.type='button';close.textContent='×';close.className='anat-project-close';
      close.setAttribute('aria-label',`Close ${w.name}`);close.title='Close project';
      close.addEventListener('click',()=>void closeTab(w.id));tab.append(open,close);tabStrip.append(tab);
      if(animate&&renderedIds.size&&!renderedIds.has(w.id)){
        const width=tab.getBoundingClientRect().width;
        tab.animate([{maxWidth:'0px',minWidth:'0px',opacity:0},{maxWidth:width+'px',minWidth:'0px',opacity:1}],{duration:240,easing:'cubic-bezier(.2,.8,.25,1)'});
        requestAnimationFrame(()=>{if(tab.isConnected){const a=tab.getBoundingClientRect(),b=tabStrip.getBoundingClientRect();if(a.right>b.right)tabStrip.scrollTo({left:tabStrip.scrollLeft+a.right-b.right+4,behavior:'smooth'});}});
      }
    });
    for(const {node,index,width} of closing){
      node.classList.add('aiq411-closing');node.inert=true;node.setAttribute('aria-hidden','true');
      tabStrip.insertBefore(node,tabStrip.children[index]||null);
      const animation=node.animate([{width:width+'px',minWidth:'0px',maxWidth:width+'px',opacity:1},{width:'0px',minWidth:'0px',maxWidth:'0px',opacity:0,borderWidth:0}],{duration:210,easing:'ease-in',fill:'forwards'});
      animation.finished.then(()=>node.remove(),()=>node.remove());
    }
    renderedIds=new Set(workspaces.map(w=>w.id));
    const activeButton=tabStrip.querySelector('.active:not(.aiq411-closing) .anat-project-switch');
    if(activeButton)activeButton.setAttribute('aria-current','page');
  }
  async function switchTab(target){
    if(switching||target===active||!bridge()?.ready())return;
    const next=workspaces.find(w=>w.id===target);if(!next)return;
    capture();if(!persist())return;
    const previous=active;
    switching=true;active=target;
    try{await bridge().activate(clone(next.state));persist();render();}
    catch(error){active=previous;toast('Could not open tab: '+error.message);console.error(error);
      try{await bridge().activate(clone(current().state));}catch(e){console.error('Could not restore previous workspace',e);}}
    finally{switching=false;}
  }
  async function newTab(){
    if(switching||!bridge()?.ready())return;
    if(workspaces.length>=LIMIT){toast(`Save or close a project first (maximum ${LIMIT} tabs).`);return;}
    capture();if(!persist())return;
    const prior=active;const next={id:id(),name:'New lesson',state:null,updated:Date.now()};
    switching=true;
    try{const state=bridge().blank();next.state=state;next.name=state.project.t||'New lesson';workspaces.push(next);active=next.id;
      if(!persist()){workspaces.pop();active=prior;await bridge().activate(clone(current().state));return;}
      render();}
    catch(e){active=prior;toast('Could not create tab: '+e.message);console.error(e);
      try{await bridge().activate(clone(current().state));}catch{}}
    finally{switching=false;}
  }
  // ANATOMIQ_DUPLICATE_TAB_356: open a NEW Teacher Studio tab for a saved copy.
  // This uses the original workspace bridge and never overwrites the source tab.
  const canDuplicate=()=>!switching&&!!bridge()?.ready()&&workspaces.length<LIMIT;
  async function openDuplicate(record){
    if(!canDuplicate())throw new Error(`Cannot open a duplicate; maximum ${LIMIT} lesson tabs or workspace not ready.`);
    if(!record?.id||!record?.project||typeof record.project.t!=='string')
      throw new Error('Invalid duplicated lesson record.');
    capture();
    if(!persist())throw new Error('Unable to preserve the original lesson tab.');
    const previous=active;
    const state={
      project:clone(record.project),
      libraryLessonId:record.id,
      lastLibrarySnapshot:JSON.stringify(record.project),
      githubEditingRef:null,
      libraryStatus:`✓ Editing: ${record.title}`
    };
    const next={id:id(),name:record.title||state.project.t,state,updated:Date.now()};
    switching=true;
    workspaces.push(next);active=next.id;
    try{
      await bridge().activate(clone(state));
      if(!persist())throw new Error('Unable to store the new lesson tab.');
      render();
      return true;
    }catch(error){
      workspaces.pop();active=previous;
      try{await bridge().activate(clone(current().state));}catch(restoreError){console.error('Could not restore original lesson after duplication',restoreError);}
      persist();render();
      throw error;
    }finally{switching=false;}
  }

  let confirmingClose=false;
  function confirmClose(message){
    if(!document.body.classList.contains('aiq411')||typeof HTMLDialogElement==='undefined')return Promise.resolve(window.confirm(message));
    return new Promise(resolve=>{
      const dialog=document.createElement('dialog');dialog.className='aiq411-confirm';dialog.setAttribute('aria-label','Close lesson tab');
      const heading=document.createElement('h2');heading.textContent='Close lesson tab?';
      const copy=document.createElement('p');copy.textContent=message;
      const form=document.createElement('form');form.method='dialog';form.className='dialog-buttons';
      for(const [label,value,cls] of [['Cancel','cancel','button'],['Close tab','close','button primary']]){
        const b=document.createElement('button');b.type='submit';b.value=value;b.textContent=label;b.className=cls;if(value==='cancel')b.autofocus=true;form.append(b);
      }
      dialog.append(heading,copy,form);document.body.append(dialog);
      dialog.addEventListener('close',()=>{const ok=dialog.returnValue==='close';dialog.remove();resolve(ok);},{once:true});
      try{dialog.showModal();}catch{dialog.remove();resolve(window.confirm(message));}
    });
  }
  async function closeTab(target){
    if(switching||confirmingClose||!bridge()?.ready())return;
    const index=workspaces.findIndex(w=>w.id===target);if(index<0)return;
    const w=workspaces[index];if(target===active)capture();
    const dirty=w.state?.lastLibrarySnapshot===null || JSON.stringify(w.state?.project)!==w.state?.lastLibrarySnapshot;
    const detail=dirty?' Unsaved changes in this tab will be discarded. Save to Library first if you want to keep them.':'';
    confirmingClose=true;
    let approved=false;try{approved=await confirmClose(`Close “${w.name}”?${detail}`);}finally{confirmingClose=false;}
    if(!approved||switching||workspaces[index]!==w)return;
    if(workspaces.length===1){
      // Closing the final tab creates a new empty workspace, never a blank viewer.
      switching=true;
      try{const blank=bridge().blank();workspaces=[{id:id(),name:blank.project.t,state:blank,updated:Date.now()}];active=workspaces[0].id;persist();render();}
      catch(e){toast('Could not close last tab: '+e.message);}finally{switching=false;}return;
    }
    if(target!==active){workspaces.splice(index,1);persist();render();return;}
    const neighbor=workspaces[index===0?1:index-1];
    switching=true;
    try{await bridge().activate(clone(neighbor.state));workspaces.splice(index,1);active=neighbor.id;persist();render();}
    catch(e){toast('Could not switch after closing: '+e.message);console.error(e);}
    finally{switching=false;}
  }
  function lessonSettings(){
    const file=$('menu-file'),barNode=$('studio-menubar');if(!file||!barNode)return;
    const item=document.createElement('button');item.type='button';item.id='anat-lesson-settings-open';item.className='menu-item';
    item.setAttribute('role','menuitem');item.textContent='Lesson Settings…';
    const publish=$('publish-open');if(publish)file.insertBefore(item,publish);else file.append(item);
    modal=document.createElement('div');modal.id='anat-lesson-settings-dialog';modal.className='dialog-backdrop';modal.hidden=true;
    modal.innerHTML='<section class="anat-lesson-settings-box" role="dialog" aria-modal="true" aria-labelledby="anat-lesson-settings-title"><header class="anat-lesson-settings-header"><h2 id="anat-lesson-settings-title">Lesson Settings</h2><button type="button" id="anat-lesson-settings-close" aria-label="Close lesson settings">×</button></header><div id="anat-lesson-settings-content"></div><footer>Changes apply to the current lesson tab. Save or publish when ready.</footer></section>';
    document.body.append(modal);
    const target=$('anat-lesson-settings-content');
    for(const sectionId of ['polish-student-controls','practical-teacher-editor']){
      const section=$(sectionId);if(!section)throw new Error('Missing lesson settings section: '+sectionId);
      target.append(section);section.hidden=false;
      section.querySelector('details')?.setAttribute('open','');
    }
    const close=()=>{modal.hidden=true;item.focus();};
    item.addEventListener('click',()=>{modal.hidden=false;document.querySelector('.studio-menubar .menu-group.is-open .menu-trigger')?.click();$('anat-lesson-settings-close').focus();});
    $('anat-lesson-settings-close').addEventListener('click',close);
    modal.addEventListener('click',e=>{if(e.target===modal)close();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.hidden){e.preventDefault();e.stopImmediatePropagation();close();}},true);
  }
  function statusPlacement(){
    const node=$('menubar-context'),status=$('connectivity');if(!node||!status)return;
    node.classList.add('anat-draft-header-status');node.title=node.textContent;
    status.insertAdjacentElement('afterend',node);
    new MutationObserver(()=>node.title=node.textContent).observe(node,{childList:true,characterData:true,subtree:true});
  }
  function shortcut(e){
    if(e.defaultPrevented||!e.shiftKey||!(e.metaKey||e.ctrlKey)||e.altKey||document.activeElement?.closest?.('input,textarea,select,[contenteditable]'))return;
    if(document.documentElement.dataset.aiqPublishing==='true'||document.querySelector('.dialog-backdrop:not([hidden])'))return;
    const key=e.key.toLowerCase();
    const teacherOnly=['i','-','_','l','p','s','o'];
    if(student()&&teacherOnly.includes(key))return;
    let handled=true;
    switch(key){
      case 'f':
        window.__AnatomIQResponsivePanels?.toggle?.('left',true);
        $('search')?.focus();$('search')?.select();break;
      case 'i':$('isolate-selected')?.click();break;
      case '-':case '_':$('fade-selected')?.click();break;
      case 'l':window.__AnatomIQTeacherTools?.setMode('labels');break;
      case 'p':window.__AnatomIQTeacherTools?.setMode('paint');break;
      case 's':window.__AnatomIQTeacherTools?.setMode('select');break;
      case 'o':window.__AnatomIQTeacherTools?.setMode('orbit');break;
      default:handled=false;
    }
    if(handled){e.preventDefault();e.stopImmediatePropagation();}
  }
  function chrome(){
    const menubar=$('studio-menubar');if(!menubar)return;
    bar=document.createElement('section');bar.id='anat-project-tabs';bar.className='anat-project-tabs';bar.setAttribute('aria-label','Open lesson projects');
    tabStrip=document.createElement('div');tabStrip.id='anat-project-tab-list';tabStrip.setAttribute('role','tablist');
    const add=document.createElement('button');add.id='anat-new-project-tab';add.type='button';add.textContent='+';add.title='New project tab';add.setAttribute('aria-label','New project tab');
    add.addEventListener('click',()=>void newTab());bar.append(tabStrip,add);menubar.append(bar);
    const file=$('menu-file'),newLesson=$('new-project');
    if(!file||!newLesson)throw new Error('File menu unavailable for rename');
    const rename=document.createElement('button');rename.type='button';rename.id='anat250-rename-lesson';
    rename.className='menu-item';rename.setAttribute('role','menuitem');rename.textContent='Rename Lesson…';
    newLesson.insertAdjacentElement('afterend',rename);
    rename.addEventListener('click',()=>{document.querySelector('.studio-menubar .menu-group.is-open .menu-trigger')?.click();renameLesson();});
    $('new-project')?.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();void newTab();},true);
  }
  function begin(){
    if(started||student()||!bridge()?.ready())return;
    started=true;
    try{chrome();statusPlacement();document.addEventListener('keydown',shortcut,true);}catch(e){console.error('AnatomIQ 2.2.41 UI:',e);} // ANATOMIQ_TEACHER_TABS_BOOT_345
    let saved=null;
    try{saved=JSON.parse(localStorage.getItem(STORAGE)||'null');}catch{}
    if(saved?.v===1&&Array.isArray(saved.workspaces)&&saved.workspaces.length&&saved.workspaces.length<=LIMIT){
      workspaces=saved.workspaces.filter(w=>w.id&&w.state?.project);active=workspaces.some(w=>w.id===saved.active)?saved.active:workspaces[0]?.id;
    }
    if(!workspaces.length){const state=bridge().capture();workspaces=[{id:id(),name:state.project.t||'Working draft',state,updated:Date.now()}];active=workspaces[0].id;persist();render();}
    else{
      switching=true;void bridge().activate(clone(current().state)).then(()=>{render();}).catch(e=>{console.error('Workspace restore failed:',e);toast('Could not restore project tabs. Your existing single working draft remains available.');workspaces=[{id:id(),name:bridge().title,state:bridge().capture(),updated:Date.now()}];active=workspaces[0].id;persist();render();}).finally(()=>switching=false);
    }
    window.__AnatomIQWorkspaceTabs={syncActive,newTab,switchTab,closeTab,renameLesson,canDuplicate,openDuplicate,get count(){return workspaces.length;}};
    window.addEventListener('beforeunload',()=>{if(!switching){capture();persist();}});
    $('project-title')?.addEventListener('input',()=>{if(current()){current().name=$('project-title').value.trim()||'Untitled lesson';render();}});
  }
  // The 3D model and the first project are loaded asynchronously by app.js.
  const timer=setInterval(()=>{if(student()){clearInterval(timer);return;}if(bridge()?.ready()){clearInterval(timer);begin();}},120);
})();
