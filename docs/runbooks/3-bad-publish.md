# 3. Bad publish

1. Pipeline → identify the data commit with the bad `data-overrides.json`.
2. Use **Create revert PR** (owner only): it restores the file from the parent
   commit and opens a PR — never a force push.
3. Review the PR diff, merge it, confirm the deploy run succeeds.
4. Re-check the question in the student app and close the linked reports.
