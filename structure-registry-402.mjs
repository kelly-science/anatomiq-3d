/** Shared catalog/lesson contract. Serialized IDs remain numeric and append-only. */
import {hashForStructures,makeVisibilityBits,validateProject,validateScene} from './scene-codec.js';
import {sceneModelCompatible,upgradeLegacyScene} from './structure-layout.js';
const key=s=>`${s.name}|${s.side}|${s.tissue}|${s.mesh.name}`;
export function createStructureRegistry(catalog){
  const entries=catalog?.structures;
  if(!Array.isArray(entries)||!entries.length)throw Error('Anatomical structure catalog is not loaded.');
  const count=entries.length,fingerprint=catalog.fullFingerprint;
  if(hashForStructures(entries.map(key))!==fingerprint)throw Error('Anatomical structure catalog fingerprint mismatch.');
  // Snapshot the identity fields, not the mutable renderer objects. Geometry upgrades
  // may replace meshes, but must not change the saved structure identity.
  const index=Object.freeze(entries.map((s,id)=>Object.freeze({id,name:s.name,side:s.side,tissue:s.tissue,system:s.system,layer:s.layer,meshName:s.mesh.name,sourceName:s.sourceName??null})));
  const identity=entries.map(s=>({name:s.name,side:s.side,tissue:s.tissue,mesh:{name:s.mesh.name}}));
  const compatible=scene=>sceneModelCompatible(scene,count,fingerprint,catalog.legacyCount,catalog.legacyFingerprint,catalog.baseCount,catalog.baseFingerprint,catalog.previousCount,catalog.previousFingerprint,catalog.preCardioCount,catalog.preCardioFingerprint,catalog.originalCardioCount,catalog.originalCardioFingerprint,identity);
  function mismatch(scene){return {savedCount:scene?.n,savedFingerprint:scene?.f,currentCount:count,currentFingerprint:fingerprint,prefixFingerprint:Number.isInteger(scene?.n)&&scene.n>0&&scene.n<=count?hashForStructures(identity.slice(0,scene.n).map(key)):null};}
  function assertCompatible(scene){if(!compatible(scene))throw Error('This lesson uses a different anatomical structure catalog. Your original is preserved; open a matching older AnatomIQ version or provide its JSON for safe migration.');}
  function verifyProject(data){const project=validateProject(data);for(const scene of project.v===1?[project]:project.chapters)assertCompatible(scene);return project;}
  function prepareScene(scene){validateScene(scene);assertCompatible(scene);return validateScene(upgradeLegacyScene(scene,count,fingerprint));}
  function prepareProject(data){const project=verifyProject(data);const copy=structuredClone(project);if(copy.v===1)return prepareScene(copy);copy.chapters=copy.chapters.map(prepareScene);return validateProject(copy);}
  function find(query={}){
    const fields=Object.keys(query);
    if(!fields.length||fields.some(k=>!['name','side','tissue','system','layer','meshName','sourceName'].includes(k)))throw Error('Use explicit structure identity fields.');
    return index.filter(s=>fields.every(k=>s[k]===query[k]));
  }
  function visibilityFor(ids){if(!Array.isArray(ids)||ids.some(id=>!Number.isSafeInteger(id)||id<0||id>=count))throw Error('Invalid structure ID.');const visible=new Set(ids);return makeVisibilityBits(index.map(s=>visible.has(s.id)));}
  return Object.freeze({count,fingerprint,compatible,mismatch,assertCompatible,verifyProject,prepareScene,prepareProject,find,visibilityFor,at:id=>Number.isSafeInteger(id)?index[id]:undefined,exportIndex:()=>({count,fingerprint,structures:index.map(s=>({...s}))})});
}
