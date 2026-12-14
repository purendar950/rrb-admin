# 4. Admin account compromised

1. Roles → revoke the account; sign out all sessions (Supabase Auth → Users → revoke refresh tokens).
2. Rotate the service key, GitHub token and Telegram bot token; update CI and function secrets.
3. Audit → export the log and review every action since the last known-good time.
4. Revert every override published after that time (runbook 3).
5. If personal data was touched, notify affected students per DPDP and record it.
6. Write an incident note with timeline and actions.
