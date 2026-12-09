# Pass 405 — Classroom acceptance and release gate

Candidate: 2.2.182 (Pass 404 runtime). Pass 405 changes tests and release tooling only; no runtime version increment, backend change, or automatic deployment. Keep the baseline tag `anatomiq-pre-overhaul-396` and production `main` unchanged throughout acceptance.

## Stage 1: local automated verification

Install on `architecture-overhaul`, run the strict release stamp check and all Node tests (227 expected, zero skipped/cancelled/todo/failures). Commit the tested changes, then run the release gate:

```
python3 tools/classroom-gate-405.py --repo . \
  --report "$HOME/Downloads/AnatomIQ-405-Release-Report.json" \
  --manual-template "$HOME/Downloads/AnatomIQ-405-Manual-Checks.json"
```

This verifies the original baseline tag, clean candidate commit, release hashes, all seven indexed model sizes and SHA-256 hashes, and the full Node suite. It writes a local JSON summary and a separate raw test log. A blocked gate exits 2, including when all automatic checks pass but manual checks are pending. Do not upload the raw test log if it contains private paths or data. The summary and manual template contain no student records or credentials. If a release hash or test fails, repair it before proceeding; do not use `--allow-missing` on the complete repo.

## Stage 2: real browser and school pilot

Use Chrome on localhost for the offline and UI checks. Use a **separate HTTPS staging deployment** of the candidate, with a dedicated test repository and test Apps Script deployment/sheet if school authentication or publication is needed. Do not use production credentials, live class assignment IDs or real student submissions for intentional error tests. Localhost does not isolate remote GitHub API writes. If district OAuth/origin rules prevent staging access, leave the relevant checks pending and resolve the staging setup; do not treat localhost as proof of authentication. Do not run a synthetic load generator against GitHub or school infrastructure.

| ID | Procedure | Pass condition |
|---|---|---|
| studio | Open Studio; import a copy of an existing two-chapter lesson; edit a label, export/reopen. | Existing structures, labels, camera, visibility and draft retained. |
| exploration | Open a copied pre-overhaul student link routed to staging; navigate all chapters. | Correct chapter/structure selection; no teacher UI. |
| guided | Test identify, hotspot, short answer and tracked activity with an authorized test account. | Feedback/labels correct; dashboard receives expected response exactly once. |
| practical | Launch a graded-only school link; verify scope, restricted navigation, distractors, refresh/resume, finish. | Sign-in, selected question pool, restrictions and report/score correct; no duplicate submission. |
| muscle | Launch old school and new preview links, build with correct/wrong/empty drops, use hints, finish. | No Studio flash; correct placement rules, shared hints, camera and report; test result arrives. |
| publishing | Publish disposable exploration, guided, graded and builder activities to isolated test target. Induce a registration failure in test backend, then retry. | Correct link type and test records; retry does not rewrite lesson; no production writes. |
| cold-slow | New disposable Chrome profile, DevTools slow network throttle, open student link and Builder. | No teacher UI flash, unrelated organ geometry or uncontrolled repeated requests; usable startup. Record timings locally if useful. |
| warm-offline | Open two relevant lessons sharing anatomy, inspect Network; prepare offline, disconnect network, reload. | Indexed shared model cache reused in same browser; previously prepared lesson opens; no stale shell. School sign-in/submission may need network. |
| update | In a disposable profile on staging origin, start with previous production snapshot, prepare offline, then update that origin to candidate. | Existing local lessons and downloaded models survive; correct version after update; stale revisions not served. Do not clear storage to make it pass. |
| chromebook | Representative district Chromebook with the staging candidate. | WebGL, model rotation, student interaction and lesson startup usable on the actual device. |
| classroom | Small authorized simultaneous pilot using multiple separate browsers/devices, then expand only if healthy. | No recurring 429s, failed launches or missing test submissions. Each device has its own cold cache; no cross-device deduplication promised. |
| diagnostics | Export from Studio, Builder and a deliberately invalid test link. | JSON contains event codes and safe counters; no raw credentials, URLs, names, answers. |

Mark each case `pass` in the generated manual JSON only after verifying it; use `fail` for a failure and `pending` if not tested. Keep the `commit` and `version` unchanged. Use test accounts and keep identifiable data out of reports. Then rerun:

```
python3 tools/classroom-gate-405.py --repo . \
  --report "$HOME/Downloads/AnatomIQ-405-Release-Report.json" \
  --manual "$HOME/Downloads/AnatomIQ-405-Manual-Checks.json"
```

A new commit requires fresh evidence; generate a new checklist at a different path. Manual results are self-attested, not independently verified by the gate. A passing gate is a readiness signal, not permission to deploy automatically. Review the report, staging outcomes and rollback strategy before explicitly merging. The rollback tag is a Git code checkpoint; it does not restore external spreadsheet data, published lesson edits, or browser storage. Back those up separately before production rollout.

## Simulation limits

The three new Node tests exercise the actual service worker with fake network/cache APIs and real muscle-landmark metadata bytes. They test 32 same-worker cold requests, two 32-request waves under 429 backoff, and 16 warm-cache requests offline. They do not measure actual Chromium memory, browser Cache Storage quota behavior, full GLB transfer speed, independent Chromebook load or Apps Script quotas. Stage 2 remains mandatory.
