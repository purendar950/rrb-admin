# RLS baseline — run BEFORE any migration

The current student app's SQL (`supabase/schema.sql` in the MAIN repo) is hand-run
in the SQL Editor, so the live project may have drifted. Run this in production and
staging, paste the output here, and stop if anything is open.

```sql
select tablename, policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

select table_name, row_security from information_schema.tables
where table_schema = 'public';
```

Expected: `attempts` and `profiles` have `row_security = true` and every policy
uses `auth.uid()`. Also check that anonymous sign-ins are enabled (the student app
creates anonymous sessions) and record the Auth providers list here.

## Production result (fill before proceeding)

_Paste output here._

## Staging result

_Paste output here._
