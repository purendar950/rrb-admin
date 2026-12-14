# 5. Supabase quota near limit

1. Check the largest tables (`attempts`, `client_errors`, `audit_log`) in the dashboard.
2. Expire old `client_errors` (>30 days) — retention SQL is in 006_extra.sql.
3. Trim resolved reports older than 90 days after exporting them.
4. Check GitHub Pages published size (`du -sh _site` in the deploy job); it was ~513 MB of a 1 GB limit at build time.
5. Upgrade the plan or move the question banks out of git if growth continues.
