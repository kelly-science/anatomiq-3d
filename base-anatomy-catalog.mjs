// Shared native Écorché enumeration. Keep names and ordering inputs unchanged.
function isSkull(name,tissue){
  const n=name.toLowerCase();
  if(tissue==='tooth')return true;
  return /(?:frontal bone|parietal bone|temporal bone|occipital bone|sphenoid|ethmoid|mandible|maxilla|zygomatic|lacrimal|nasal bone|palatine|vomer|inferior nasal concha|septal nasal cartilage|nasal cartilage)/.test(n);
}
export function collectNativeAnatomy(root,materials){
  const found=[];
  const eyeStructures=[];
  root.traverse(obj=>{
    if(!obj.isMesh)return;
    const meta=obj.userData||{};
    if(String(meta.tissue||'').toLowerCase()==='eye'){
      const name=(meta.name||obj.name||'Eye').trim();
      eyeStructures.push({mesh:obj,name,side:meta.side||'midline',tissue:'eye',
        system:'ocular',layer:'eyes',skull:false});
      materials.set(obj,obj.material);obj.visible=false;
      return;
    }
    if(!['skeleton','deep muscles','superficial muscles'].includes(meta.layer)){
      obj.visible=false;return;
    }
    const system=meta.layer==='skeleton'?'skeletal':'muscular';
    const tissue=system==='muscular'?'muscle':(meta.tissue||'bone');
    if(tissue==='eye'){obj.visible=false;return;} // Defensive legacy fallback for malformed metadata
    const name=(meta.name||obj.name||'Unnamed structure').trim();
    found.push({mesh:obj,name,side:meta.side||'midline',tissue,
      system,layer:meta.layer,skull:system==='skeletal'&&isSkull(name,tissue)});
    materials.set(obj,obj.material);
  });
  return {found,eyeStructures};
}
