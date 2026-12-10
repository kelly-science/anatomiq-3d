/* 411F: view-only glass interaction layer. Never changes lesson settings, selected structures or renderer state. */
(()=>{'use strict';
  const body=document.body;if(!body?.classList.contains('aiq411'))return;
  const shell=document.querySelector('.app-shell'),workspace=document.querySelector('.workspace'),chapter=document.getElementById('chapter-nav');
  if(!shell||!workspace)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  // Observe only chrome dimensions, not canvas/label updates. Layout stays fixed during panel movement.
  let frame=0;const bars=new Set();
  const measure=()=>{frame=0;let h=0;
    // Direct shell children: offsetTop/offsetHeight ignore the entrance transform.
    for(const bar of bars)if(bar.isConnected&&bar.getClientRects().length)h=Math.max(h,bar.offsetTop+bar.offsetHeight);
    body.style.setProperty('--aiq-head',Math.ceil(h)+'px');
    const visible=chapter&&!chapter.hidden&&chapter.getClientRects().length;
    body.style.setProperty('--aiq-chapter-offset',visible?Math.ceil(chapter.offsetHeight+8)+'px':'0px');
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};
  const observer=new ResizeObserver(schedule);
  function attach(){for(const bar of shell.querySelectorAll(':scope > .topbar,:scope > #studio-menubar,:scope > #anat-student-menubar'))if(!bars.has(bar)){bars.add(bar);observer.observe(bar);}schedule();}
  attach();new MutationObserver(attach).observe(shell,{childList:true});if(chapter)observer.observe(chapter);
  window.addEventListener('resize',schedule,{passive:true});
  document.addEventListener('fullscreenchange',schedule);shell.addEventListener('animationend',schedule);
  // 411F.8: roll the existing camera/view nodes into the same toolbar. No cloned commands,
  // reimplemented camera actions or permission overrides. Only normal desktop drawers compact it.
  const toolbarHost=workspace.querySelector('.viewer-panel .viewer-bottom');
  function attachRollingToolbar(){
    const bar=toolbarHost?.querySelector('#anat-unified-toolbar');
    if(!bar||bar.dataset.aiq411Rolling)return;
    const cameras=bar.querySelector(':scope > .anat-orientations');
    const cameraSep=cameras?.nextElementSibling,cameraTools=cameraSep?.nextElementSibling,toolsSep=cameraTools?.nextElementSibling;
    const display=bar.lastElementChild,displaySep=display?.previousElementSibling;
    if(!cameras||!cameraSep?.matches('.anat-toolbar-separator')||!cameraTools?.contains(document.getElementById('reset-camera'))||!toolsSep?.matches('.anat-toolbar-separator')||!display?.matches('.anat-toolbar-group')||!displaySep?.matches('.anat-toolbar-separator'))return;
    bar.dataset.aiq411Rolling='true';
    const wrap=(nodes,kind)=>{
      const outer=document.createElement('div'),inner=document.createElement('div');
      outer.className='aiq411-roll aiq411-roll-'+kind;inner.className='aiq411-roll-inner';
      nodes[0].before(outer);outer.append(inner);inner.append(...nodes);return {outer,inner};
    };
    const camera=wrap([cameras,cameraSep,cameraTools,toolsSep],'camera');camera.inner.id='aiq411-camera-controls';
    const view=wrap([displaySep,display],'view');view.inner.id='aiq411-view-controls';
    const trigger=document.createElement('button');trigger.type='button';trigger.id='aiq411-camera-toggle';trigger.className='anat-tool';
    trigger.setAttribute('aria-controls','aiq411-camera-controls aiq411-view-controls');
    trigger.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="12" cy="12" r="3.5"/><path d="M8 5l1.5-2h5L16 5"/></svg>';
    bar.prepend(trigger);const toggle=wrap([trigger],'toggle');
    const desktop=matchMedia('(min-width:1024px)');
    const excluded=['anat125-active','anat-guided-access','practical-active','anat-practical-only-363'];
    let expanded=false,wasCompact=false,lastState='',pending=0;
    const groups=[camera,view,toggle];
    function update(){
      pending=0;
      const active=desktop.matches&&workspace.classList.contains('anat-panels-enabled')&&body.classList.contains('anat-responsive-panels')&&!excluded.some(c=>body.classList.contains(c))&&!document.fullscreenElement&&!document.webkitFullscreenElement;
      const open=side=>{const handle=document.getElementById(side==='left'?'anat-toggle-explorer':'anat-toggle-details');return !!handle&&!handle.hidden&&handle.getAttribute('aria-expanded')==='true'&&!body.classList.contains('anat-'+side+'-closed');};
      const compact=active&&(open('left')||open('right'));
      const state=active?[open('left'),open('right')].join(':'):'inactive';
      if(state!==lastState){expanded=false;lastState=state;bar.scrollLeft=0;}
      if(!compact)expanded=false;
      const showCamera=!compact||expanded;
      const focusCamera=!showCamera&&(camera.outer.contains(document.activeElement)||view.outer.contains(document.activeElement));
      const focusTools=!compact&&toggle.outer.contains(document.activeElement);
      // Move focus only after the destination is no longer inert.
      if(focusCamera){toggle.outer.inert=false;trigger.focus({preventScroll:true});}
      bar.classList.toggle('aiq411-roll-ready',active);
      bar.classList.toggle('aiq411-compact-toolbar',compact);
      bar.classList.toggle('aiq411-camera-expanded',compact&&expanded);
      for(const {outer,inner} of groups){
        const showing=outer===toggle.outer?compact:showCamera;
        outer.inert=!showing;
        if(active){const width=inner.offsetWidth;if(width>0&&outer.style.getPropertyValue('--aiq-roll-width')!==width+'px')outer.style.setProperty('--aiq-roll-width',width+'px');}
      }
      if(focusTools){
        const candidates=bar.querySelectorAll('#anat-tool-mode-group button:not(:disabled),.anat-history-tools button:not(:disabled),.aiq411-roll-camera button:not(:disabled)');
        [...candidates].find(b=>b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden'&&getComputedStyle(b).display!=='none')?.focus({preventScroll:true});
      }
      trigger.setAttribute('aria-expanded',String(compact&&expanded));
      trigger.setAttribute('aria-label',expanded?'Hide camera and view controls':'Show camera and view controls');
      if(compact!==wasCompact){bar.scrollLeft=0;wasCompact=compact;}
    }
    const queue=()=>{if(!pending)pending=requestAnimationFrame(update);};
    trigger.addEventListener('click',()=>{if(!wasCompact)return;expanded=!expanded;if(!expanded)bar.scrollLeft=0;update();});
    bar.addEventListener('keydown',e=>{if(e.key==='Escape'&&wasCompact&&expanded){expanded=false;bar.scrollLeft=0;trigger.focus({preventScroll:true});update();}});
    const sizeObserver=new ResizeObserver(queue);for(const {inner} of groups)sizeObserver.observe(inner);
    const stateObserver=new MutationObserver(queue);stateObserver.observe(body,{attributes:true,attributeFilter:['class']});stateObserver.observe(workspace,{attributes:true,attributeFilter:['class'],childList:true});
    function bindHandles(){for(const id of ['anat-toggle-explorer','anat-toggle-details']){const button=document.getElementById(id);if(button)stateObserver.observe(button,{attributes:true,attributeFilter:['hidden','aria-expanded']});}queue();}
    new MutationObserver(bindHandles).observe(workspace,{childList:true});bindHandles();
    desktop.addEventListener('change',queue);window.addEventListener('resize',queue,{passive:true});document.addEventListener('fullscreenchange',queue);document.addEventListener('webkitfullscreenchange',queue);
    update();
  }
  if(toolbarHost){attachRollingToolbar();new MutationObserver(attachRollingToolbar).observe(toolbarHost,{childList:true});}
  // Device-only glass switch. No lesson export/publish state is touched.
  const glass=document.getElementById('aiq411-glass-setting');let studentGlass=null;
  let enabled=true;try{enabled=localStorage.getItem('anatomiq-glass-411')!=='off';}catch{}
  const setGlass=value=>{body.classList.toggle('aiq411-no-glass',!value);if(glass)glass.checked=value;if(studentGlass)studentGlass.checked=value;};setGlass(enabled);
  function saveGlass(value){enabled=value;setGlass(value);try{localStorage.setItem('anatomiq-glass-411',value?'on':'off');}catch{}}
  glass?.addEventListener('change',()=>saveGlass(glass.checked));
  function bindStudentGlass(){
    const menu=document.getElementById('anat-student-menu-settings');if(!menu||studentGlass?.isConnected)return;
    const label=document.createElement('label');label.className='anat-menu-setting aiq411-student-glass';label.textContent='Glass effects';
    studentGlass=document.createElement('input');studentGlass.type='checkbox';studentGlass.checked=enabled;studentGlass.setAttribute('aria-label','Glass effects on this device');
    studentGlass.addEventListener('change',()=>saveGlass(studentGlass.checked));label.append(studentGlass);menu.append(label);
  }
  bindStudentGlass();new MutationObserver(bindStudentGlass).observe(shell,{childList:true});
  // Minimal text substitutions are visual only and don't remove any referenced element.
  for(const e of document.querySelectorAll('#info-sidebar .selection-content .eyebrow,#info-sidebar .paint-editor>.eyebrow,#info-sidebar .annotation-editor>.eyebrow,#left-sidebar .chapters-heading>.eyebrow')){
    const text=e.textContent.trim();if(text==='VIEW OPTIONS')e.hidden=true;else if(text==='STRUCTURE PAINT')e.textContent='PAINT';else if(text==='CUSTOM LABELS')e.textContent='LABELS';else if(text==='LESSON CHAPTERS')e.textContent='CHAPTERS';
  }
  // Tooltips use actual pointer type, not the primary device media query (iPad trackpad).
  const tooltip=document.createElement('div');tooltip.id='aiq411-tooltip';tooltip.setAttribute('role','tooltip');tooltip.hidden=true;body.append(tooltip);
  let hovered=null,tooltipTimer=0;
  const tooltipTarget=e=>e?.closest?.('#anat-unified-toolbar button,#aiq411-diagnostics');
  const hideTip=()=>{clearTimeout(tooltipTimer);tooltip.hidden=true;hovered=null;};
  function tipFor(button){
    if(!button||button.disabled||button.matches('[data-view]'))return '';
    const title=button.getAttribute('title');if(title){button.dataset.aiq411Tip=title;button.removeAttribute('title');}
    return button.getAttribute('aria-label')||button.dataset.aiq411Tip||'';
  }
  function showTip(button){
    const label=tipFor(button);if(!label)return;
    tooltip.textContent=label;const parent=document.fullscreenElement||document.webkitFullscreenElement||body;if(tooltip.parentNode!==parent)parent.append(tooltip);
    tooltip.hidden=false;const b=button.getBoundingClientRect(),t=tooltip.getBoundingClientRect();
    const left=Math.max(8,Math.min(innerWidth-t.width-8,b.left+(b.width-t.width)/2));
    const above=b.top-t.height-9;tooltip.style.left=left+'px';tooltip.style.top=Math.max(5,above>=5?above:b.bottom+7)+'px';
  }
  document.addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;const button=tooltipTarget(e.target);if(!button||button===hovered||!tipFor(button))return;hideTip();hovered=button;tooltipTimer=setTimeout(()=>{if(hovered===button&&button.isConnected&&button.getClientRects().length)showTip(button);},140);},true);
  document.addEventListener('pointerout',e=>{if(hovered&&!hovered.contains(e.relatedTarget))hideTip();},true);
  document.addEventListener('scroll',hideTip,{capture:true,passive:true});window.addEventListener('resize',hideTip);document.addEventListener('fullscreenchange',hideTip);
  document.addEventListener('focusin',e=>{const button=tooltipTarget(e.target);if(button?.matches(':focus-visible')){hideTip();hovered=button;showTip(button);}},true);
  document.addEventListener('focusout',hideTip,true);
  // Press feedback never delays a click or menu action. Nested menus are excluded.
  const pressed=new Map();const lastRelease=new WeakMap();
  const target=e=>{const b=e?.closest?.('button');if(!b||b.disabled||b.closest('.menu-dropdown,#anat324-flyout,#anat326-flyout,[role=menuitem]')||b.matches('.anat-panel-handle')||!b.closest('.app-shell,.dialog-backdrop,.anat249-modal,.anat-about-backdrop,.aiq411-confirm,#app-toast'))return null;return b;};
  const clean=b=>{b.classList.remove('aiq411-pressed','aiq411-spring');};
  function cancel(id){const rec=pressed.get(id);if(rec){clean(rec.b);pressed.delete(id);}}
  document.addEventListener('pointerdown',e=>{hideTip();body.classList.add('aiq411-pointer');if(reduce.matches||e.button!==0)return;const b=target(e.target);if(!b)return;cancel(e.pointerId);clearTimeout(lastRelease.get(b));clean(b);b.style.setProperty('--aiq-press-scale',b.matches('.bone-item,.chapter-choose')?'1.055':'1.10');b.classList.add('aiq411-pressed');pressed.set(e.pointerId,{b,x:e.clientX,y:e.clientY});},true);
  document.addEventListener('pointermove',e=>{const rec=pressed.get(e.pointerId);if(rec&&Math.hypot(e.clientX-rec.x,e.clientY-rec.y)>12)cancel(e.pointerId);},true);
  document.addEventListener('pointerup',e=>{const rec=pressed.get(e.pointerId);if(!rec)return;pressed.delete(e.pointerId);const b=rec.b;clean(b);if(!b.isConnected||!b.contains(e.target)||reduce.matches)return;b.classList.add('aiq411-spring');lastRelease.set(b,setTimeout(()=>clean(b),400));},true);
  document.addEventListener('pointercancel',e=>cancel(e.pointerId),true);
  document.addEventListener('keydown',()=>{body.classList.remove('aiq411-pointer');},true);
  document.addEventListener('animationend',e=>{if(e.animationName==='aiq411-spring'){clearTimeout(lastRelease.get(e.target));clean(e.target);}},true);
  window.addEventListener('blur',()=>{for(const id of pressed.keys())cancel(id);hideTip();});
})();
