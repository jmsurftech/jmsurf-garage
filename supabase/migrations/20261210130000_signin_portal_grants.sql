-- Customer portals (shop.js / water.js) keep their per-account sign-in counts in the same
-- table as staff sign-in (auth_signin_locks), through the app server's service key only.
grant execute on function public.auth_signin_fail(text) to service_role;
grant usage, select on sequence public.auth_reset_sends_id_seq to service_role;
