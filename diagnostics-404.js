/* Pass 404: local, opt-in diagnostic export. No arbitrary text, URL, payload or storage collection. */
(function(root){
  'use strict';
  const codes=new Set(['page-open','runtime-import-failed','worker-registration-failed','js-error','unhandled-rejection','startup-start','startup-ready','startup-failed','startup-retry','lesson-resolved','lesson-offline','base-model-source-failed','base-model-ready','model-fallback','lab-route-valid','lab-lesson-resolved','lab-model-ready','lab-tray-start','lab-ready','lab-failed','lab-school-waiting','lab-school-ready','publication-validation-failed','publication-validated','github-start','github-cancelled','github-failed','github-confirmed','publication-receipt-failed','publication-library-failed','publication-preview-failed','registration-pending','registration-open','registration-blocked','registration-retry-failed','registration-confirmed','practical-school-ready','practical-school-waiting','practical-submission-confirmed','practical-submission-failed','guided-school-waiting','guided-school-identity','guided-sync-failed','offline-worker-unavailable','asset-load-failed-legacyDigestive','asset-load-failed-detailedDigestive','asset-load-failed-cardiovascular','asset-load-failed-respiratory','asset-load-failed-nervous','asset-load-failed-urinary','asset-load-failed-lymphatic','asset-load-failed-connective']);
  const workerCodes=new Set(['model-cache-hit','model-download','model-http-403','model-http-429','model-http-other','model-network-failed','model-integrity-failed','model-backoff','model-deduplicated','cache-error','shell-verified-reuse','shell-cache-hit','offline-cache-fallback','offline-ready','offline-incomplete','offline-error','model-refresh-failed','model-refresh-ready']);
  const routes=new Set(['studio','student','school-lab','lab-preview','invalid-school-lab','schoology-preview','lab-setup','lab-player','unknown']);
  const MAX=160, events=[];let sequence=0;
  const now=()=>Math.max(0,Math.round(root.performance?.now?.()||0));
  function record(code){if(!codes.has(code))return false;events.push({seq:++sequence,elapsedMs:now(),code});if(events.length>MAX)events.shift();return true;}
  function route(){const kind=root.__AnatomIQRoute397?.kind;if(routes.has(kind))return kind;const path=root.location?.pathname||'';return path.endsWith('/muscle-builder.html')?'lab-setup':path.endsWith('/muscle-builder-play.html')?'lab-player':'unknown';}
  function version(value){return typeof value==='string'&&/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(value)?value:null;}
  function cleanWorker(value){
    if(!value||value.type!=='AIQ_DIAGNOSTICS_404_RESULT')return null;
    const counters={};for(const code of workerCodes){const n=value.counters?.[code];if(Number.isSafeInteger(n)&&n>=0&&n<=1000000)counters[code]=n;}
    return {version:version(value.version),scope:'shared worker lifetime (aggregate)',counters};
  }
  function snapshot(worker=null){return {schema:1,application:'AnatomIQ',version:version(root.__AnatomIQBuildVersion),route:route(),online:typeof root.navigator?.onLine==='boolean'?root.navigator.onLine:null,worker:cleanWorker(worker),events:events.map(e=>({...e})),droppedEvents:Math.max(0,sequence-events.length)};}
  async function collect(){
    const controller=root.navigator?.serviceWorker?.controller;
    if(!controller||typeof root.MessageChannel!=='function')return snapshot();
    const result=await new Promise(resolve=>{
      let channel,timer;let done=false;
      function finish(value){if(done)return;done=true;root.clearTimeout(timer);try{channel?.port1.close();channel?.port2.close();}catch{}resolve(value);}
      try{channel=new root.MessageChannel();channel.port1.onmessage=e=>finish(e.data);timer=root.setTimeout(()=>finish(null),1200);controller.postMessage({type:'AIQ_DIAGNOSTICS_404'},[channel.port2]);}catch{finish(null);}
    });return snapshot(result);
  }
  async function download(){const report=await collect();const blob=new root.Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'});const url=root.URL.createObjectURL(blob);const a=root.document.createElement('a');a.href=url;a.download='AnatomIQ-Diagnostics.json';root.document.body.append(a);try{a.click();}finally{a.remove();root.setTimeout(()=>root.URL.revokeObjectURL(url),1000);}return report;}
  root.AnatomIQDiagnostics404=Object.freeze({record,snapshot,collect,download});
  record('page-open');
  root.addEventListener?.('error',()=>record('js-error'),true);
  root.addEventListener?.('unhandledrejection',()=>record('unhandled-rejection'));
  root.document?.addEventListener('click',async event=>{
    const button=event.target?.closest?.('[data-aiq-diagnostics]');if(!button)return;
    event.preventDefault();if(button.disabled)return;
    const compact=button.id==='aiq411-diagnostics'||button.hasAttribute('data-aiq-diagnostics-icon'),original=compact?button.getAttribute('aria-label'):button.textContent;
    const label=value=>{if(compact){button.setAttribute('aria-label',value);button.title=value;}else button.textContent=value;};
    button.disabled=true;label('Preparing report…');
    try{await download();label('Report prepared');}catch{label('Could not export — retry');}
    finally{button.disabled=false;root.setTimeout(()=>{if(!button.disabled)label(original);},2500);}
  });
})(globalThis);
