# AnatomIQ lesson schema and structure registry

Pass 402 (2.2.180) retains the existing wire format. `scene-codec.js` is the authoritative syntactic validator and encoder; `structure-layout.js` is the authoritative ordered catalog builder. `structure-registry-402.mjs` binds those contracts to a loaded catalog, shared by Studio and standalone Muscle Builder.

## Saved data

- Scene `v:1`: `m` anatomical mode; `n` structure count; `f` fingerprint; `b` URL-safe base64 visibility bitmap (least significant bit first); `t` title; `lm` label mode; `cam` six numeric camera values; `labels` annotation anchors (`s` is the stable numeric index). Layer and presentation flags, paint `pc`, grouped label anchors, and other optional metadata are validated by `validateScene`. See that source for supported fields and limits.
- Project `v:2`: `t` title, `start` zero-based starting chapter, `chapters` containing 1–12 complete v1 scenes with the same count and fingerprint. Optional `sp`, `practical`, and `guided` hold permissions, assessment policy and activity data. Existing limits (including 160000 UTF-8 JSON bytes) remain. Do not invent indices or geometry coordinates.
- Legacy v1 scenes are still accepted and shown as one chapter in Studio. Existing published links and v2 files are unchanged. The wire format is not bumped to v3.

## Catalog rules

Numeric indices are allocated by `catalogAnatomy`, not by a new sort or a new name hash. Preserve its historical ordering and append rules. A name can identify multiple mesh parts and sides; lookup returns all exact matches, never a guessed first match. The fingerprint is the existing non-cryptographic compatibility marker over ordered `name|side|tissue|mesh.name` strings, not a signature or security credential. It is intentionally separate from the SHA-256 release/cache hashes.

`createStructureRegistry(catalog)` exposes `count`, `fingerprint`, `at(id)`, `find({name,side,...})`, `visibilityFor(ids)`, `exportIndex()`, `compatible(scene)`, `verifyProject(project)`, `prepareScene(scene)`, and `prepareProject(project)`. The exported index contains detached metadata, not meshes, school records, lesson content or credentials. `prepareProject` validates the original, checks all chapters against recognized historical catalog fingerprints or authentic prefixes, clones it, expands visibility with new indices hidden, and validates the resulting project. Unknown fingerprints are rejected; count alone never establishes compatibility. The original remains unchanged. Existing policy defaults and the old migration algorithm remain in use. Identity fields are snapshotted before renderer geometry upgrades; changes to mesh identity during rendering must not change saved IDs. Rebuild the registry whenever a new catalog is constructed.

## Exporting a live index for lesson authoring

After the full teacher model is loaded, use DevTools Console in the teacher workspace:

```js
const index = window.__AnatomIQWorkspaceBridge.exportStructureIndex();
const url = URL.createObjectURL(new Blob([JSON.stringify(index, null, 2)], {type:'application/json'}));
const a = document.createElement('a');
a.href = url; a.download = 'AnatomIQ-Structure-Registry.json'; a.click();
setTimeout(() => URL.revokeObjectURL(url), 1000);
```

Export the live catalog for the model you intend to author against. For example, the supplied ADV Muscular System fixture matches 1484 entries, fingerprint `bghen3`; other local model inventories can differ. A catalog export supplies identity and visibility IDs, not 3D label anchor coordinates. The runtime codec is still the source of truth for full guided and practical validation. Pass 402 does not add a new visual lesson authoring wizard or stricter semantic checks for all legacy guided target fields.
