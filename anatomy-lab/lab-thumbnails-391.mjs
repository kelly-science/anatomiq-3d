/** Anatomy Lab 391 — one offscreen 3D renderer, cached static muscle cards. */
import {anatomicalSides391} from './lab-drag-391.mjs?rev=396';
export function createMuscleThumbnails391({THREE}){
  const cache=new Map();let renderer=null,scene=null,camera=null,lightsReady=false;let observer=null;
  let queue=[],running=false,disposed=false;
  function setup(){
    if(renderer||!THREE?.WebGLRenderer||!THREE?.Scene||!THREE?.PerspectiveCamera)return !!renderer;
    try{
      renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
      renderer.setPixelRatio(1);renderer.setSize(112,92,false);
      if(THREE.SRGBColorSpace)renderer.outputColorSpace=THREE.SRGBColorSpace;
      scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(37,112/92,.01,100000);
      scene.add(new THREE.AmbientLight(0xffffff,1.4));
      const light=new THREE.DirectionalLight(0xffffff,2.2);light.position.set(2,4,5);scene.add(light);
      const fill=new THREE.DirectionalLight(0xffd8d8,.7);fill.position.set(-4,1,-2);scene.add(fill);
      lightsReady=true;return true;
    }catch(error){console.warn('Anatomy Lab thumbnail renderer unavailable:',error);try{renderer?.dispose();}catch{}renderer=null;return false;}
  }
  function render(target){
    if(!setup())return null;
    const sides=anatomicalSides391(target),members=sides[0]?.meshes||[];if(!members.length)return null;
    const box=new THREE.Box3();for(const mesh of members){mesh.updateWorldMatrix?.(true,false);box.expandByObject(mesh);}
    if(box.isEmpty())return null;
    const center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
    const pivot=new THREE.Group();scene.add(pivot);
    const recenter=new THREE.Matrix4().makeTranslation(-center.x,-center.y,-center.z);
    const copies=[];
    try{
      for(const original of members){
        const copy=original.clone(false);copy.children?.slice().forEach(child=>copy.remove(child));
        copy.material=Array.isArray(original.material)?original.material.map(m=>m?.clone?.()):original.material?.clone?.();
        copy.matrixAutoUpdate=false;copy.matrix.copy(original.matrixWorld).premultiply(recenter);
        copy.visible=true;copy.frustumCulled=false;pivot.add(copy);copies.push(copy);
      }
      // Thumbnail is a real render of the anatomical 3D geometry, not an icon.
      pivot.rotation.y=-.22;
      const largest=Math.max(size.x,size.y,size.z,1e-5);
      const distance=largest/(2*Math.tan(37*Math.PI/360))*1.75;
      camera.position.set(0,0,distance);camera.near=Math.max(.0001,distance/1000);camera.far=distance*20;
      camera.lookAt(0,0,0);camera.updateProjectionMatrix();
      renderer.render(scene,camera);
      return renderer.domElement.toDataURL('image/png');
    }catch(error){console.warn('Anatomy Lab muscle thumbnail failed:',target?.name,error);return null;}
    finally{
      scene.remove(pivot);for(const copy of copies){for(const mat of (Array.isArray(copy.material)?copy.material:[copy.material]))mat?.dispose?.();}
    }
  }
  function flush(){
    if(disposed)return;
    let n=0;while(queue.length&&n++<2){const [target,img]=queue.shift();if(!img.isConnected)continue;
      if(!cache.has(target.id))cache.set(target.id,render(target));
      const src=cache.get(target.id);if(src){img.src=src;img.classList.add('is-loaded');}else img.classList.add('is-fallback');
    }
    if(queue.length)requestAnimationFrame(flush);else running=false;
  }
  function schedule(target,img){
    if(disposed)return;
    const cached=cache.get(target.id);if(cached){img.src=cached;img.classList.add('is-loaded');return;}
    const enqueue=()=>{queue.push([target,img]);if(!running){running=true;requestAnimationFrame(flush);}};
    if(typeof IntersectionObserver==='function'){
      if(!observer)observer=new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting){const item=e.target.__labThumbnail;observer.unobserve(e.target);if(item)item();}}},{root:document.getElementById('al-targets'),rootMargin:'120px'});
      img.__labThumbnail=enqueue;observer.observe(img);
    }else enqueue();
  }
  function dispose(){disposed=true;queue=[];observer?.disconnect();try{renderer?.dispose();renderer?.forceContextLoss?.();}catch{}renderer=null;cache.clear();}
  return {schedule,dispose,get count(){return cache.size;},get ready(){return lightsReady;}};
}
