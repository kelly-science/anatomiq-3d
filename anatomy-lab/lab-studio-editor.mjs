/** AnatomIQ Anatomy Lab 387 — Teacher Studio editor, local preview only. */
import {DEFAULT_LAB_SETTINGS,LAB_SETTINGS_KEY,SOURCE_KEYS,normalizeLabSettings} from './lab-policy.mjs?rev=396';
const LABELS={chapter:'Current chapter muscles',head:'Head, Neck & Upper Limb (16)',torso:'Torso & Lower Limb (22)',all:'All available muscles'};
const E_ID='al-teacher-editor-387';
const targetUrl=()=>new URL('./?anatomyLab=1',location.href).href;
function copy(text){if(navigator.clipboard?.writeText)return navigator.clipboard.writeText(text);const t=document.createElement('textarea');t.value=text;document.body.append(t);t.select();document.execCommand('copy');t.remove();return Promise.resolve();}
export function initAnatomyLabTeacherEditor387(){
  if(!['127.0.0.1','localhost','kelly-science.github.io'].includes(location.hostname)||document.getElementById(E_ID)||document.getElementById('al-menu-setup-387'))return;
  const menu=document.getElementById('menu-edit');if(!menu)return;
  const menuButton=document.createElement('button');menuButton.id='al-menu-setup-387';menuButton.type='button';menuButton.className='menu-item';menuButton.setAttribute('role','menuitem');menuButton.setAttribute('aria-haspopup','menu');menuButton.setAttribute('aria-expanded','false');menuButton.setAttribute('aria-controls','al-lab-submenu-394');
  const label=document.createElement('span');label.textContent='Anatomy Lab Setup';const arrow=document.createElement('span');arrow.textContent='›';arrow.setAttribute('aria-hidden','true');menuButton.append(label,arrow);menu.append(menuButton);
  const submenu=document.createElement('div');submenu.id='al-lab-submenu-394';submenu.className='al-lab-submenu';submenu.setAttribute('role','menu');submenu.setAttribute('aria-label','Anatomy Lab Setup');submenu.hidden=true;
  const muscleButton=document.createElement('button');muscleButton.id='al-menu-muscle-builder-394';muscleButton.type='button';muscleButton.className='menu-item';muscleButton.setAttribute('role','menuitem');muscleButton.textContent='Muscle Builder';submenu.append(muscleButton);menu.append(submenu);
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
  let value;try{value=normalizeLabSettings(JSON.parse(localStorage.getItem(LAB_SETTINGS_KEY)));}catch{value={...DEFAULT_LAB_SETTINGS,sourceKeys:[...DEFAULT_LAB_SETTINGS.sourceKeys]};}
  const style=document.createElement('link');style.rel='stylesheet';style.href='./anatomy-lab/lab-editor.css?rev=396';document.head.append(style);
  const panel=document.createElement('section');panel.id=E_ID;panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','Muscle Builder setup');
  panel.innerHTML=`<header><div><div class="al-ed-kicker">TEACHER STUDIO · LOCAL DRAFT</div><h2>Muscle Builder</h2><p>Configure Muscle Builder before students open the activity.</p></div><button type="button" id="al-ed-close" aria-label="Close">×</button></header>
    <div class="al-ed-body"><label>Activity title<input id="al-ed-title" maxlength="120" /></label>
      <fieldset><legend>Muscle lists available to students</legend><div id="al-ed-sources"></div></fieldset>
      <label>Placement challenge<select id="al-ed-challenge"><option value="guided">Guided — more forgiving</option><option value="challenge">Challenge — tighter targets</option></select></label>
      <label>Incorrect placements before entire build resets<input id="al-ed-max" type="number" min="0" max="100" step="1" /><small>Set 0 for unlimited. Automatic resets keep the cumulative incorrect count and spent hints.</small></label>
      <label>Hints per build<input id="al-ed-hints" type="number" min="0" max="10" step="1" /></label>
      <label class="al-ed-checkbox"><input id="al-ed-shuffle" type="checkbox"/> Shuffle muscle order for students</label>
      <label>School Apps Script /exec URL<input id="al-ed-script-url" type="url" placeholder="https://script.google.com/macros/s/…/exec"/><small>Stored only in this browser. Used to register the assignment after successful publication; no secret is saved.</small></label>
      <div class="al-ed-note">Study Set Creator and Self-Test are unavailable to students in this release. This beta stores settings in this browser. Select “Register Anatomy Lab” in the publish dialog to connect the lesson to your school account automatically.</div>
      <div id="al-ed-message" role="status"></div></div>
    <footer><button type="button" id="al-ed-save" class="al-ed-primary">Save draft</button><button type="button" id="al-ed-preview">Student preview</button><button type="button" id="al-ed-publish-help">Publishing setup</button></footer>`;
  document.body.append(panel);
  const $=id=>panel.querySelector('#al-ed-'+id);
  for(const name of SOURCE_KEYS){const l=document.createElement('label');l.className='al-ed-checkbox';const box=document.createElement('input');box.type='checkbox';box.value=name;box.name='al-source';l.append(box,document.createTextNode(LABELS[name]));$('sources').append(l);}
  const SCRIPT_KEY='anatomiq-lab-script-url-388';
  function draw(){ $('title').value=value.title;$('challenge').value=value.placementChallenge;$('max').value=String(value.maxIncorrect);$('hints').value=String(value.hintLimit);$('shuffle').checked=value.shuffleMuscles===true;$('script-url').value=localStorage.getItem(SCRIPT_KEY)||'';
    for(const cb of panel.querySelectorAll('[name=al-source]'))cb.checked=value.sourceKeys.includes(cb.value);
  }
  function read(){return normalizeLabSettings({title:$('title').value,sourceKeys:[...panel.querySelectorAll('[name=al-source]:checked')].map(x=>x.value),placementChallenge:$('challenge').value,maxIncorrect:Number($('max').value),hintLimit:Number($('hints').value),shuffleMuscles:$('shuffle').checked});}
  function save(){try{value=read();const url=$('script-url').value.trim();if(url && !/^https:\/\/script\.google\.com\/(?:a\/macros\/[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+|macros)\/s\/[A-Za-z0-9_-]+\/exec\/?$/.test(url))throw Error('Enter a valid Google Apps Script /exec URL.');localStorage.setItem(SCRIPT_KEY,url);localStorage.setItem(LAB_SETTINGS_KEY,JSON.stringify(value));$('message').textContent='Draft saved locally.';return true;}
    catch(e){$('message').textContent=String(e?.message||e);return false;}}
  muscleButton.addEventListener('click',e=>{e.stopPropagation();closeSubmenu();draw();panel.hidden=false;menu.hidden=true;menuButton.closest('.menu-group')?.querySelector('.menu-trigger')?.setAttribute('aria-expanded','false');$('title').focus();});
  $('close').addEventListener('click',()=>panel.hidden=true);
  $('save').addEventListener('click',save);
  $('preview').addEventListener('click',()=>{if(save())window.open(targetUrl(),'_blank','noopener');});
  $('publish-help').addEventListener('click',()=>{if(!save())return;$('message').textContent='Now use File → Publish Lesson; enable Register Anatomy Lab in the publisher. After the GitHub publish succeeds, the school registration page opens automatically.';});
  panel.addEventListener('keydown',e=>{if(e.key==='Escape')panel.hidden=true;});
  window.__AnatomIQLabTeacher387={getConfig:()=>({...value}),getScriptURL:()=>localStorage.getItem(SCRIPT_KEY)||''};
}
