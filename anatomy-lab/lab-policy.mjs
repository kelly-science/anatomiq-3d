/** 387: teacher-owned Muscle Builder rules shared by local editor and student prototype. */
export const LAB_SETTINGS_KEY='anatomiq-anatomy-lab-387-teacher-settings';
export const SOURCE_KEYS=Object.freeze(['chapter','head','torso','all']);
export const DEFAULT_LAB_SETTINGS=Object.freeze({
  format:'anatomiq-muscle-builder-settings-v1',
  title:'Muscle Builder',
  sourceKeys:['head','torso'],
  placementChallenge:'guided',
  maxIncorrect:8,
  hintLimit:3,
  shuffleMuscles:false
});
const validInt=(n,low,high)=>Number.isInteger(n)&&n>=low&&n<=high;
export function normalizeLabSettings(raw){
  if(!raw || typeof raw!=='object' || Array.isArray(raw))throw Error('Muscle Builder settings must be an object.');
  const title=String(raw.title||'').trim();
  if(!title||title.length>120||/[\x00-\x1f]/.test(title)||/^[=+\-@]/.test(title))throw Error('Enter a safe title of 1–120 characters.');
  const sourceKeys=raw.sourceKeys;
  if(!Array.isArray(sourceKeys)||!sourceKeys.length||sourceKeys.length>SOURCE_KEYS.length||
     new Set(sourceKeys).size!==sourceKeys.length||sourceKeys.some(x=>!SOURCE_KEYS.includes(x)))
    throw Error('Select at least one supported muscle list.');
  if(!['guided','challenge'].includes(raw.placementChallenge))throw Error('Choose Guided or Challenge placement.');
  if(!validInt(raw.maxIncorrect,0,100))throw Error('Incorrect-placement limit must be 0–100 (0 is unlimited).');
  if(!validInt(raw.hintLimit,0,10))throw Error('Hint limit must be 0–10 per build.');
  if(raw.shuffleMuscles!==undefined && typeof raw.shuffleMuscles!=='boolean')throw Error('Shuffle muscle order must be on or off.');
  return {format:DEFAULT_LAB_SETTINGS.format,title,sourceKeys:[...sourceKeys],placementChallenge:raw.placementChallenge,
    maxIncorrect:raw.maxIncorrect,hintLimit:raw.hintLimit,shuffleMuscles:raw.shuffleMuscles===true};
}
export function effectiveSource(requested,settings){
  return settings.sourceKeys.includes(requested)?requested:settings.sourceKeys[0];
}
/** The build resets at the threshold; total incorrect and lifetime hints are retained. */
export function incorrectPlacementOutcome({incorrect=0,totalIncorrect=0,resets=0},maxIncorrect){
  const next=incorrect+1;
  const reset=maxIncorrect>0&&next>=maxIncorrect;
  return {incorrect:reset?0:next,totalIncorrect:totalIncorrect+1,resets:resets+(reset?1:0),reset};
}
export function checkedProgress(progress,settings){
  const placed=Array.isArray(progress?.placed)?progress.placed:[];
  const ids=[...new Set(placed.filter(x=>typeof x==='string'&&x.length<120))].slice(0,1000);
  const max=(n,limit)=>Number.isInteger(n)&&n>=0&&n<=limit?n:0;
  const hints={};let hintRemaining=settings.hintLimit;
  for(const [key,value] of Object.entries(progress?.hintsUsed||{})){
    if(hintRemaining<=0)break;
    if(/^(group|muscle):[a-z0-9]/i.test(key)&&key.length<120&&Number.isInteger(value)&&value>0){
      const n=Math.min(value,hintRemaining);hints[key]=n;hintRemaining-=n;
    }
  }
  const buildHints=Object.values(hints).reduce((sum,n)=>sum+n,0);
  const cumulative=max(progress?.totalHintsUsed,10000);
  return {placed:ids,incorrect:max(progress?.incorrect,100),totalIncorrect:max(progress?.totalIncorrect,10000),resets:max(progress?.resets,1000),hintsUsed:hints,totalHintsUsed:Math.max(buildHints,cumulative)};
}
