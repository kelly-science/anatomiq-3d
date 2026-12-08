/** Pass 398A: Studio navigation only; no embedded editor. */
export function initAnatomyLabTeacherEditor387({saveStudioDraft}={}){
  if(!['127.0.0.1','localhost','kelly-science.github.io'].includes(location.hostname)||document.getElementById('al-menu-setup-387'))return;
  const menu=document.getElementById('menu-edit');if(!menu)return;
  const menuButton=document.createElement('button');menuButton.id='al-menu-setup-387';menuButton.type='button';menuButton.className='menu-item';menuButton.setAttribute('role','menuitem');menuButton.setAttribute('aria-haspopup','menu');menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-controls','al-lab-submenu-394');
  const label=document.createElement('span');label.textContent='Anatomy Lab Setup';const arrow=document.createElement('span');arrow.textContent='›';arrow.setAttribute('aria-hidden','true');menuButton.append(label,arrow);menu.append(menuButton);
  const submenu=document.createElement('div');submenu.id='al-lab-submenu-394';submenu.className='al-lab-submenu';submenu.setAttribute('role','menu');submenu.setAttribute('aria-label','Anatomy Lab Setup');submenu.hidden=true;
  const muscleButton=document.createElement('a');muscleButton.href=new URL('./muscle-builder.html',location.href).href;muscleButton.target='_blank';muscleButton.rel='noopener';muscleButton.id='al-menu-muscle-builder-394';muscleButton.className='menu-item';muscleButton.setAttribute('role','menuitem');muscleButton.textContent='Muscle Builder';submenu.append(muscleButton);menu.append(submenu);
  let closeTimer=0;
  function closeSubmenu(focus=false){clearTimeout(closeTimer);submenu.hidden=true;menuButton.setAttribute('aria-expanded','false');if(focus)menuButton.focus();}
  function openSubmenu(focus=false){clearTimeout(closeTimer);if(menu.hidden)return;const r=menuButton.getBoundingClientRect(),m=menu.getBoundingClientRect();const native=getComputedStyle(menu),item=getComputedStyle(menuButton);submenu.style.setProperty('--al-menu-fg',item.color);if(native.backgroundColor!=='rgba(0, 0, 0, 0)'&&native.backgroundColor!=='transparent')submenu.style.setProperty('--al-menu-bg',native.backgroundColor);submenu.style.setProperty('--al-menu-border',native.borderTopColor);submenu.hidden=false;menuButton.setAttribute('aria-expanded','true');const w=submenu.offsetWidth,h=submenu.offsetHeight;submenu.style.left=Math.max(4,Math.min(innerWidth-w-4,m.right+w<=innerWidth-4?m.right-1:m.left-w+1))+'px';submenu.style.top=Math.max(4,Math.min(innerHeight-h-4,r.top))+'px';if(focus)muscleButton.focus();}
  function scheduleClose(){clearTimeout(closeTimer);closeTimer=setTimeout(()=>closeSubmenu(),180);}
  menuButton.addEventListener('pointerenter',()=>openSubmenu());menuButton.addEventListener('pointerleave',scheduleClose);
  submenu.addEventListener('pointerenter',()=>clearTimeout(closeTimer));submenu.addEventListener('pointerleave',scheduleClose);
  menuButton.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();openSubmenu(true);});
  menuButton.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowDown'){e.preventDefault();e.stopPropagation();openSubmenu(true);}else if(e.key==='Escape'&&!submenu.hidden){e.preventDefault();e.stopPropagation();closeSubmenu(true);}});
  submenu.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='ArrowLeft'){e.preventDefault();e.stopPropagation();closeSubmenu(true);}});
  document.addEventListener('pointerdown',e=>{if(!submenu.contains(e.target)&&!menuButton.contains(e.target))closeSubmenu();},true);
  document.addEventListener('focusin',e=>{if(!submenu.contains(e.target)&&!menuButton.contains(e.target))closeSubmenu();});
  const menuObserver=new MutationObserver(()=>{if(menu.hidden||getComputedStyle(menu).display==='none'||!menuButton.getClientRects().length)closeSubmenu();});
  const menuObserverOptions={attributes:true,attributeFilter:['hidden','style','class']};menuObserver.observe(menu,menuObserverOptions);const menuGroup=menu.closest('.menu-group');if(menuGroup)menuObserver.observe(menuGroup,menuObserverOptions);
  window.addEventListener('resize',()=>closeSubmenu());
  const style=document.createElement('link');style.rel='stylesheet';style.href='./anatomy-lab/lab-editor.css?rev=398';document.head.append(style);
  muscleButton.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();muscleButton.click();}});
  muscleButton.addEventListener('click',e=>{
    e.stopPropagation();
    try{if(typeof saveStudioDraft!=='function'||!saveStudioDraft())throw Error('Unable to save the current Studio draft.');}
    catch(error){e.preventDefault();window.alert(String(error.message||error));return;}
    closeSubmenu();menu.hidden=true;menuButton.closest('.menu-group')?.querySelector('.menu-trigger')?.setAttribute('aria-expanded','false');
  });
}
