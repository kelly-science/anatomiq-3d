/** Lab student camera controls, without editing actions. */
export const LAB_NAV_COMMANDS=Object.freeze([
  {action:'front',label:'Front'},{action:'back',label:'Back'},
  {action:'left',label:'Left'},{action:'right',label:'Right'},
  {action:'center',label:'⌖'},
  {action:'zoom-out',label:'−'},{action:'zoom-in',label:'+'}
]);
export function nativeNavSelector390(action){
  if(['front','back','left','right'].includes(action))return `.viewer-bottom .view-presets [data-view="${action}"]`;
  if(action==='zoom-in')return '#zoom-in';
  if(action==='zoom-out')return '#zoom-out';
  return null;
}
export function forwardNativeNavigation390(action,doc=document){
  const selector=nativeNavSelector390(action);
  const target=selector?doc.querySelector(selector):null;
  if(!target||target.disabled)return false;
  target.click();return true;
}
/** Center delegates to the Lab's animated front framing; other commands
 * continue to use AnatomIQ's native navigation controls. */
export function createLabNavigation390({doc=document,onCenter=()=>{},onAction=()=>{},onBeforeAction=()=>{},navigate=null}={}){
  const nav=doc.createElement('nav');nav.className='al-navigation';
  nav.setAttribute('aria-label','Model navigation');
  const group=doc.createElement('div');group.className='al-nav-presets';
  for(const {action,label} of LAB_NAV_COMMANDS){
    if(action==='zoom-out'){
      const separator=doc.createElement('span');separator.className='al-nav-separator';separator.setAttribute('aria-hidden','true');group.append(separator);
    }
    const button=doc.createElement('button');button.type='button';button.textContent=label;
    button.dataset.nav=action;
    button.setAttribute('aria-label',action==='center'?'Center skeleton':action.startsWith('zoom')?(action==='zoom-in'?'Zoom in':'Zoom out'):`${label} view`);
    if(action==='center')button.classList.add('al-nav-center');
    button.addEventListener('click',()=>{
      if(action==='center'){onCenter();onAction(action);return;}
      onBeforeAction(action);
      if(typeof navigate==='function'?navigate(action):forwardNativeNavigation390(action,doc))onAction(action);
    });
    group.append(button);
  }
  nav.append(group);return nav;
}
