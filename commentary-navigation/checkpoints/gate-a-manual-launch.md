# Manual launch: isolated execution branch

GitHub requires a manual workflow to exist on default branch. Rather than modify Pages-enabled main, reuse the existing registered manual workflow path as a dispatch alias on an execution-only branch. The default and durable checkpoint versions of reader-discovery-smoke.yml are untouched; the execution branch version alone is read-only census YAML.

Execution branch: commentary-navigation-census-run-2026-12-08
Execution commit: 5d6967ccfa73ead8a715602680228675d280951b
Registered workflow ID: 422947200
Launch URL: https://github.com/SOTW-Historical-Commentaries/historical-commentary-resources/actions/workflows/reader-discovery-smoke.yml
Default UI name: SOTW reader Topics, BSB and Jacob source QA.
In Run workflow, choose the exact execution branch, not main. Never merge it or open a PR. The alias has workflow_dispatch only, exact branch/event guard, contents: read, no persisted credentials, no push/deploy/cache steps, pinned source and action revisions, and artifact-only outputs. No run has started (checked push and workflow_dispatch for execution commit, zero each). Main still 6cf36613ec7929e477bc3aa7e25c61332bdf9470. GitHub's hosted execution is not yet verified. If the UI disallows branch selection, do not modify main; use a pinned local checkout or separate non-publishing repository.

Once run exists: fetch jobs and artifacts, verify runner source pin and results manifest SHA-256, reconcile exceptions without changing source, commit compact verified summary and update Drive pointer. Artifacts expire after 14 days; retain only metadata, no source text in checkpoints.
