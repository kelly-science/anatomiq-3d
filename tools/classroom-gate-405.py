#!/usr/bin/env python3
"""Read-only release gate; no publishing, pushes, cache clearing or student data."""
import argparse, hashlib, json, re, subprocess, sys
from pathlib import Path

VERSION='2.2.182'
BASELINE='e928f1f7d0014ea1cb02847c1281bc0b79996597'
MIN_TESTS=227
CASES={
 'studio':'Teacher Studio, import/export and existing multi-chapter lesson',
 'exploration':'Previously published exploration link and chapter navigation',
 'guided':'Guided activities, labels, feedback and tracked submission',
 'practical':'Graded practical school sign-in, restrictions, distractors, resume and report',
 'muscle':'Standalone Muscle Builder, placement, shared hints, scoring and school submission',
 'publishing':'All four categories using isolated test repository and test school assignments; retry after a registration failure',
 'cold-slow':'Cold browser profile with slow network; correct first paint and no unexpected organ downloads',
 'warm-offline':'Warm cache across lessons, explicit offline preparation and offline reopening',
 'update':'Update a disposable browser profile from production to candidate; preserve saved lessons/models',
 'chromebook':'Representative school Chromebook, browser WebGL and usable interaction',
 'classroom':'Small authorized multi-device pilot on school network; no rate-limit or sign-in failures',
 'diagnostics':'Local diagnostic download, no credentials, student identifiers or answers',
}

def run(args,root,timeout=180):
    return subprocess.run(args,cwd=root,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,timeout=timeout)

def sha(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''):h.update(chunk)
    return h.hexdigest()

def counts(output):
    result={}
    for key in ('tests','pass','fail','cancelled','skipped','todo'):
        matches=re.findall(r'^# '+key+r' (\d+)\s*$',output,re.M)
        if len(matches)!=1:raise ValueError('Missing or ambiguous TAP summary: '+key)
        result[key]=int(matches[0])
    return result

def model_check(root):
    text=(root/'sw.js').read_text()
    match=re.search(r'^const MODEL_INDEX_396R9=(\{[^\n]+\});',text,re.M)
    if not match:raise ValueError('Shared model manifest missing')
    specs=json.loads(match[1]); expected={'ecorche.glb','muscle-extension-383.glb','muscle-landmarks-383.json','skeletal-detailed-265c-report.json','skeletal-detailed-265c.glb','skull-native-266d-report.json','skull-native-266d.glb'}
    if set(specs)!=expected:raise ValueError('Unexpected shared model inventory')
    out={}
    for name,spec in specs.items():
        p=root/'models'/name
        out[name]='pass' if p.is_file() and p.stat().st_size==spec['size'] and sha(p)==spec['sha256'] else 'fail'
    return out

def manual_status(path,head):
    if not path:return {k:'pending' for k in CASES}
    data=json.loads(path.read_text())
    if data.get('commit')!=head or data.get('version')!=VERSION:raise ValueError('Manual evidence is for a different candidate')
    statuses=data.get('checks')
    if not isinstance(statuses,dict) or set(statuses)!=set(CASES) or any(v not in ('pass','fail','pending') for v in statuses.values()):raise ValueError('Invalid manual checklist')
    return statuses

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--repo',type=Path,default=Path.cwd());p.add_argument('--report',type=Path,required=True);p.add_argument('--manual-template',type=Path);p.add_argument('--manual',type=Path);a=p.parse_args();root=a.repo.resolve()
    for path in (a.report,a.manual_template,a.manual):
        if path and path.resolve().is_relative_to(root):p.error('Keep reports/checklists outside the repository')
    if a.manual and a.manual_template:p.error('Choose either --manual-template or --manual')
    if a.manual_template and a.manual_template.exists():p.error('Manual checklist already exists; use --manual to preserve it')
    def git(*args):
        r=run(['git',*args],root)
        if r.returncode:raise ValueError('Git check failed: '+args[0])
        return r.stdout.strip()
    report={'schema':1,'version':VERSION,'automated':{},'manual':{},'approved':False}
    try:
        if Path(git('rev-parse','--show-toplevel')).resolve()!=root:raise ValueError('Use repository root')
        head=git('rev-parse','HEAD');report['commit']=head
        if git('branch','--show-current')!='architecture-overhaul':raise ValueError('Switch to architecture-overhaul')
        if git('status','--porcelain'):raise ValueError('Commit tested Pass 405 first; working tree must be clean')
        if git('rev-parse','anatomiq-pre-overhaul-396^{commit}')!=BASELINE:raise ValueError('Rollback tag does not match audited baseline')
        if run(['git','merge-base','--is-ancestor',BASELINE,head],root).returncode:raise ValueError('Candidate does not descend from baseline')
        if json.loads((root/'version.json').read_text())['version']!=VERSION:raise ValueError('Unexpected release candidate version')
        report['automated']['baseline']='pass'
        stamp=run([sys.executable,'tools/release-stamp-401.py','--repo','.','--check'],root)
        print(stamp.stdout.strip());report['automated']['release_hashes']='pass' if stamp.returncode==0 else 'fail'
        models=model_check(root);report['automated']['shared_models']=models;print(f'Shared models: {sum(v=="pass" for v in models.values())}/{len(models)}')
        files=sorted(str(f.relative_to(root)) for f in (root/'tests').glob('*.test.mjs'))
        if not files:raise ValueError('No regression tests found')
        result=run(['node','--test','--test-reporter=tap',*files],root)
        log=a.report.with_suffix('.tests.txt');log.parent.mkdir(parents=True,exist_ok=True);log.write_text(result.stdout)
        summary=counts(result.stdout);report['automated']['tests']=summary
        good=result.returncode==0 and summary['tests']>=MIN_TESTS and summary['pass']==summary['tests'] and all(summary[k]==0 for k in ('fail','cancelled','skipped','todo'))
        report['automated']['suite']='pass' if good else 'fail';print(f"Regression tests: {summary['pass']}/{summary['tests']} (minimum {MIN_TESTS})")
        if git('rev-parse','HEAD')!=head or git('status','--porcelain'):raise ValueError('Candidate changed during checks')
        report['manual']=manual_status(a.manual,head)
        auto_ok=stamp.returncode==0 and all(v=='pass' for v in models.values()) and good
        report['automated_pass']=auto_ok
        if a.manual_template:
            a.manual_template.parent.mkdir(parents=True,exist_ok=True)
            with a.manual_template.open('x') as f:json.dump({'commit':head,'version':VERSION,'checks':report['manual']},f,indent=2);f.write('\n')
        report['approved']=auto_ok and all(v=='pass' for v in report['manual'].values())
        print('Release gate: '+('PASS (manual results self-reported)' if report['approved'] else 'BLOCKED — automated failure or manual checks outstanding'))
    except (OSError,ValueError,KeyError,TypeError,subprocess.TimeoutExpired) as e:
        print('ERROR:',e,file=sys.stderr);report['automated_pass']=False
    a.report.parent.mkdir(parents=True,exist_ok=True);a.report.write_text(json.dumps(report,indent=2)+'\n')
    print('Report:',a.report)
    return 0 if report['approved'] else 2

if __name__=='__main__':sys.exit(main())
