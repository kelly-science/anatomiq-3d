/** Anatomy Lab 386r5 — lists transcribed exactly from the user's two muscle handouts. */
export const MUSCLE_SOURCE_LISTS=Object.freeze({
  "head": [
    "Temporalis",
    "Orbicularis Oculi",
    "Masseter",
    "Buccinator",
    "Orbicularis Oris",
    "Frontalis",
    "Sternocleidomastoid",
    "Platysma",
    "Zygomaticus Major",
    "Deltoid",
    "Pectoralis major",
    "Biceps brachii",
    "Triceps brachii",
    "Brachialis",
    "Extensor digitorum",
    "Extensor indicis"
  ],
  "torso": [
    "Adductor group",
    "Biceps femoris",
    "External oblique",
    "Fibularis longus",
    "Gastrocnemius",
    "Gluteus maximus",
    "Gluteus medius",
    "Gracilis",
    "Hamstring group",
    "Latissimus dorsi",
    "Quadriceps group",
    "Rectus abdominis",
    "Rectus femoris",
    "Sartorius",
    "Semimembranosus",
    "Semitendinosus",
    "Soleus",
    "Tibialis anterior",
    "Transversus abdominis",
    "Trapezius",
    "Vastus lateralis",
    "Vastus medialis"
  ]
});

const key=value=>String(value||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
// Narrow terminology aliases only. No synthetic muscle is created from a label.
const ALIASES={
  'frontalis':['frontalis','frontal belly of occipitofrontalis','frontal belly','frontal belly of epicranius'],
  'fibularis longus':['fibularis longus','peroneus longus'],
  'adductor group':['adductor group','adductor muscles','adductor group of thigh','adductor compartment','hip adductors'],
  'hamstring group':['hamstring group','hamstrings','hamstring muscles'],
  'quadriceps group':['quadriceps group','quadriceps femoris','quadriceps'],
  'transversus abdominis':['transversus abdominis','transverse abdominis','transverse abdominal muscle'],
};
// Returns exactly one row per supplied term, including names not present in the
// loaded catalog. Never fabricate muscle geometry or silently omit teaching terms.
export function resolveMuscleList(names,targets){
  const byName=new Map();
  for(const target of targets||[]){
    const name=key(target.name);
    if(!byName.has(name))byName.set(name,target);
  }
  return (names||[]).map(name=>{
    const candidates=ALIASES[key(name)]||[name];
    const target=candidates.map(candidate=>byName.get(key(candidate))).find(Boolean)||null;
    return {label:name,target,available:!!target};
  });
}
