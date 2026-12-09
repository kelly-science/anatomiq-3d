import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
export const readSource=name=>readFileSync(new URL('../../'+name,import.meta.url),'utf8');
export function assertVersionConsistency(){
 const {version}=JSON.parse(readSource('version.json'));
 assert.match(version,/^\d+\.\d+\.\d+$/);
 assert.equal(readSource('app.js').match(/\bconst APP_VERSION\s*=\s*['"]([^'"]+)['"]/)?.[1],version);
 const worker=readSource('sw.js').match(/\bconst VERSION\s*=\s*['"]([^'"]+)['"]/)?.[1];
 assert.ok(worker?.startsWith('anatomy-shell-'+version+'-')||worker==='anatomy-shell-'+version,`Worker version ${worker} does not match ${version}`);
}
export function assertRuntimeVersionUI(){
 const app=readSource('app.js'),ui=readSource('interface-2221.js');
 assert.match(app,/window\.__AnatomIQBuildVersion\s*=\s*APP_VERSION/);
 assert.match(app,/\$\('settings-installed'\)\.textContent\s*=\s*APP_VERSION/);
 assert.match(ui,/\$\('anat-about-version'\)\.textContent\s*=\s*window\.__AnatomIQBuildVersion/);
}
export function shellAssets(){
 const worker=readSource('sw.js');
 assert.match(worker,/importScripts\('\.\/offline-shell-280\.js'\)/);
 assert.match(worker,/const SHELL=self\.ANATOMIQ_OFFLINE_SHELL_280/);
 const self={};runInNewContext(readSource('offline-shell-280.js'),{self});
 return Array.from(self.ANATOMIQ_OFFLINE_SHELL_280,p=>new URL(p,'https://example.test/').pathname.slice(1));
}
export function assertShellAsset(name){assert.ok(shellAssets().includes(name),`Missing offline shell asset ${name}`);}
