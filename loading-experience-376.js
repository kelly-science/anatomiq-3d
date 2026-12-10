/* ANATOMIQ_LOADING_EXPERIENCE_376 — read-only theme bridge for lesson loader.
 * Does not load 3D assets, modify assessment state, or change progress reporting.
 */
(function(){
  'use strict';
  const root=document.documentElement;
  function choose(bg){
    if(bg!=='white'&&bg!=='classic')return false;
    root.dataset.aiqLoadTheme=bg==='white'?'light':'dark';
    return true;
  }
  function setProject(project){
    if(!project||typeof project!=='object')return false;
    const chapters=Array.isArray(project.chapters)?project.chapters:[];
    const idx=Number.isInteger(project.start)?project.start:0;
    const start=chapters[idx]||chapters[0];
    // Lesson presentation is stored in sp.bg: 'white' or 'classic'.
    return choose(project.sp?.bg)||choose(start?.sp?.bg);
  }
  let entranceStarted=false;
  let loader,observer;
  function complete(){
    if(entranceStarted)return;
    entranceStarted=true;
    observer?.disconnect();
    const shell=document.querySelector('.app-shell');
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const animate=!!shell&&document.body.classList.contains('aiq411')&&!motion.matches&&!document.hidden;
    // Stage opacity/scale while the opaque loader is still above the shell.
    // The initial rendered frame and the spring-free reveal must not be coalesced.
    if(animate)shell.classList.add('aiq411-entrance-pending');
    if(loader)loader.hidden=true;
    root.classList.remove('aiq376-boot');
    if(!animate)return;
    let frame=0,guard=0,finished=false;
    const finish=()=>{
      if(finished)return;finished=true;
      cancelAnimationFrame(frame);clearTimeout(guard);
      shell.classList.remove('aiq411-entrance-pending','aiq411-entrance');
      shell.removeEventListener('animationend',ended);
      shell.removeEventListener('animationcancel',ended);
      document.removeEventListener('visibilitychange',visibility);
      motion.removeEventListener?.('change',motionChanged);
    };
    const ended=e=>{if(e.target===shell&&e.animationName==='aiq411-entrance')finish();};
    const visibility=()=>{if(document.hidden)finish();};
    const motionChanged=()=>{if(motion.matches)finish();};
    shell.addEventListener('animationend',ended);
    shell.addEventListener('animationcancel',ended);
    document.addEventListener('visibilitychange',visibility);
    motion.addEventListener?.('change',motionChanged);
    // Force the staged styles to resolve; the second frame begins only after
    // the first paint opportunity. No extra model/network waits are introduced.
    void shell.offsetWidth;
    guard=setTimeout(finish,300); // fail open if frame callbacks are suspended
    frame=requestAnimationFrame(()=>{
      frame=requestAnimationFrame(()=>{
        if(finished)return;
        if(document.hidden||motion.matches){finish();return;}
        clearTimeout(guard);
        shell.classList.add('aiq411-entrance');
        shell.classList.remove('aiq411-entrance-pending');
        guard=setTimeout(finish,850); // Safari/background cancellation safety
      });
    });
  }
  window.AnatomIQLoading376=Object.freeze({setProject,complete});
  // The embed preview has already read the published theme. Carry it through
  // without waiting for another small JSON download. Ignore arbitrary values.
  const preset=new URLSearchParams(location.search).get('aiqTheme');
  if(preset==='light'||preset==='dark')root.dataset.aiqLoadTheme=preset;
  loader=document.getElementById('loader');
  if(!loader)return;
  // Detach the existing loader from the viewer's overflow/stacking contexts.
  // All existing app.js references and event handlers still target this node.
  document.body.appendChild(loader);
  // The app remains the authority for completion. The bootstrap simply shields
  // the unfinished teacher-style shell until the app marks its loader hidden.
  observer=new MutationObserver(()=>{if(loader.hidden)complete();});
  observer.observe(loader,{attributes:true,attributeFilter:['hidden']});
  if(loader.hidden)complete();
})();
