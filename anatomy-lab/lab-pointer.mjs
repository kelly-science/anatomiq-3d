/** Anatomy Lab 386r2 — pure pointer gesture classification; no browser dependencies. */
export function createTapTracker({maxDistance=9,maxDuration=1300}={}){
  let pressed=null;
  const ignore={kind:'none'};
  return {
    press(ev){
      if(pressed||ev.isPrimary===false||ev.button!==0||!Number.isFinite(ev.clientX)||!Number.isFinite(ev.clientY))return false;
      pressed={pointerId:ev.pointerId,x:ev.clientX,y:ev.clientY,time:Number(ev.timeStamp)||0};
      return true;
    },
    release(ev){
      if(!pressed||pressed.pointerId!==ev.pointerId)return ignore;
      const started=pressed;pressed=null;
      const moved=Math.hypot(ev.clientX-started.x,ev.clientY-started.y);
      const duration=(Number(ev.timeStamp)||0)-started.time;
      const kind=moved<=maxDistance&&duration>=0&&duration<=maxDuration?'tap':'drag';
      return {kind,clientX:ev.clientX,clientY:ev.clientY,pointerId:ev.pointerId,moved};
    },
    cancel(ev){if(!ev||pressed?.pointerId===ev.pointerId)pressed=null;},
    reset(){pressed=null;}
  };
}
