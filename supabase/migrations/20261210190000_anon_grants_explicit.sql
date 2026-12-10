-- Signed-out (anon) access, written down explicitly.
-- Since 2026-12-10 new functions in public are NOT executable by anon/PUBLIC by default
-- (ALTER DEFAULT PRIVILEGES). These functions are used before sign-in (public pages or
-- row policies / views that signed-out visitors read), so their anon grant must be explicit
-- here: if a later migration drops and re-creates one of them, re-run the matching GRANT.
-- Idempotent: anon already had EXECUTE on all of them when this was written.

grant execute on function public.current_user_tenant_id() to anon, authenticated, service_role;
grant execute on function public.has_role(uuid, public.app_role) to anon, authenticated, service_role;
grant execute on function public.is_platform_admin() to anon, authenticated, service_role;
grant execute on function public.request_support_callback(text, text) to anon, authenticated, service_role;
grant execute on function public.sales_lines(date, date) to anon, authenticated, service_role;
grant execute on function public.support_pass_ok() to anon, authenticated, service_role;
