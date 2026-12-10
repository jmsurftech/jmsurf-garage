# Migrations: function access rule

Since 2026-12-10 the database no longer lets signed-out visitors (the `anon` role, and
`PUBLIC`) run new functions by default. New functions in `public` are executable only by
`authenticated` and `service_role` (plus `supabase_auth_admin` for auth hooks).

**Rule:** a function that a signed-out page calls (sign-in checks, public status, public
link/receipt/shop pages), or that a row policy or view read by signed-out visitors uses,
must say so in its own migration:

```sql
grant execute on function public.my_public_fn(arg_types) to anon;
```

Also re-run that grant whenever a migration drops and re-creates such a function
(`create or replace` keeps grants; `drop function` + `create function` does not).

Everything else needs no grant line: signed-in users and the service key already get EXECUTE.
To undo the default on purpose, see the DB security notes (2026-12-10), not this folder.
