-- 008_no_mfa_gate.sql
-- Owner decision (2026-12-14): password-only admin login. The MFA gate is made
-- optional instead of deleted:
--   * to require 2FA again, restore the has_aal2() check in is_admin() (see 001),
--     set the admin_roles select policy back to `and public.has_aal2()`,
--     set REQUIRE_MFA=true for the Edge Functions, and REQUIRE_MFA=true at deploy.

create or replace function public.is_admin(min_role text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  return exists (
    select 1 from public.admin_roles ar
    where ar.user_id = auth.uid()
      and public.role_rank(ar.role) >= public.role_rank(min_role)
  );
end;
$$;
revoke all on function public.is_admin(text) from anon;
grant execute on function public.is_admin(text) to authenticated;

drop policy if exists "own role row" on public.admin_roles;
create policy "own role row" on public.admin_roles for select
  using (user_id = auth.uid());
