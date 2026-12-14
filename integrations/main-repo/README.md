# MAIN-repo integration files (do NOT apply automatically)

These are ready-to-apply files for `github.com/purendar950/rrb-mock-practice`.
They were deliberately **not** pushed into that public repo. Apply them in this order:

1. Copy this whole `main-repo/` directory into the MAIN repo root, keeping the
   folder name `integrations/main-repo/`. All workflow paths below assume it.
2. Copy `data-overrides.json` to the MAIN repo root. It currently hides the
   three questions whose option images were lost by the scrape; `Q1000028313`
   is left for an editor to fix from the original source. Add the six PR 5
   fixes here with their `base_hash` before enabling strict mode.
3. Copy `.github/workflows/apply-overrides.yml` into `.github/workflows/`.
4. Apply `patches/sync-mmh-data.yml.patch` with `git apply` (review the diff first).
5. Run the tests: `python3 -m unittest discover -s integrations/main-repo/tests -v`
   from the admin repo, or from MAIN after copying the `tests/` folder.
6. Add `overrides-live.json` (`{"version":1,"items":{}}`) to the MAIN root. It is
   only used by the urgent hot-fix path and is fetched with an ETag.
7. Paste the `student-app/*.js` snippets into `index.html`'s single script scope:
   - `report-modal.js` near `toggleFlag` (line ~2339). Change the Report button
     handler at line ~15220 from `toggleFlag(q.qid)` to
     `openReportModal(q.qid, {...})`.
   - `live-overrides.js`, `runtime-bootstrap.js`, `error-beacon.js`,
     `contact-form.js` near the Supabase sync block (line ~16700). Call
     `loadLiveOverrides()` and `loadRuntimeConfig()` at startup, wrap loaded
     questions with `applyLiveOverrides(q)`, and add a "Contact support" button.
8. Add the deploy step that uploads `admin-index.ndjson` to the private Supabase
   Storage bucket `admin-index` (use the service key in CI, never in the client).
9. After Phase 4 of the plan, remove `syncHiToGitHub()` and the `ghTokInp` field
   (lines ~5672 and ~5818), and replace the unpinned `@supabase/supabase-js@2`
   CDN script with a pinned version + SRI before adding the app-level CSP.

## Important gaps this integration does not close

- `data-gk-unique-index.js`, `data-ssc-chapter-gk-testbook.js` and
  `build_unique_index.js` are generated locally and are **not** built by CI.
  Overrides that change GK questions must also be reflected there, or the
  deduplicated topic view will disagree with the exam-wise chunks.
- The six fixes referred to as "PR 5" in the plan are not in git history. Supply
  their qids before treating the migration as complete.
- `apply_overrides.py` intentionally walks only `chunks/**` (examwise and
  chapterwise). Top-level legacy bundles are build inputs, not published at runtime.
