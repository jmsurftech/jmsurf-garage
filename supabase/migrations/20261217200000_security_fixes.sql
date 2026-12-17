-- Security fixes 2026-12-17 (applied by hand on the live database in one transaction).
--
-- 5 + 9. Helper functions are for the server (backend key) and for SECURITY DEFINER functions only:
--        no signed-in user may call them directly (cc_subscription_for created a subscription row for
--        any company id; _company_name / acc_fx_account read or wrote another company's data).
--        All in-app callers are SECURITY DEFINER functions or servers using the backend key.
do $$
declare f text;
begin
  foreach f in array array[
    'public.cc_subscription_for(uuid)', 'public.cc_sync_module(uuid)',
    'public._approval_steps(uuid,text)', 'public._linked_users(uuid)',
    'public._company_name(uuid)', 'public.acc_fx_account(uuid)'
  ] loop
    if to_regprocedure(f) is not null then
      execute format('revoke execute on function %s from public, anon, authenticated', f);
      execute format('grant execute on function %s to service_role', f);
    end if;
  end loop;
end $$;

-- 10. stock_adjustments: a row is visible only inside the company it belongs to (the old rule looked at the
--     row's branch only, so a row filed under one company but on another company's branch leaked), and a
--     new row must be filed under the caller's own company.
drop policy if exists stock_adj_select on public.stock_adjustments;
create policy stock_adj_select on public.stock_adjustments for select to authenticated
  using (tenant_id = public.current_user_tenant_id() or public.has_role(auth.uid(), 'super_admin'::public.app_role));

drop policy if exists stock_adj_insert on public.stock_adjustments;
create policy stock_adj_insert on public.stock_adjustments for insert to authenticated
  with check (
    public.has_role(auth.uid(), 'super_admin'::public.app_role)
    or (
      (public.has_role(auth.uid(), 'admin'::public.app_role) or public.has_role(auth.uid(), 'manager'::public.app_role)
        or public.has_role(auth.uid(), 'stock_manager'::public.app_role) or public.has_role(auth.uid(), 'cashier'::public.app_role))
      and tenant_id = public.current_user_tenant_id()
      and exists (select 1 from public.locations l where l.id = stock_adjustments.location_id and l.tenant_id = public.current_user_tenant_id())
      and exists (select 1 from public.products p where p.id = stock_adjustments.product_id and p.tenant_id = public.current_user_tenant_id())
    )
  );

-- The stock-transfer core (12-16) wrote the receiving company's stock line under the SENDER's company
-- (tenant_id came from the column default = the caller's company). File it under the adjustment's company.
do $$
declare d text;
begin
  if to_regprocedure('public._apply_adjustment_core(uuid)') is null then return; end if;
  d := pg_get_functiondef('public._apply_adjustment_core(uuid)'::regprocedure);
  if position('insert into public.stock_adjustments (product_id, location_id,' in d) = 0 then return; end if;
  d := replace(d, 'insert into public.stock_adjustments (product_id, location_id,', 'insert into public.stock_adjustments (tenant_id, product_id, location_id,');
  d := replace(d, 'values ((l->>''product_id'')::uuid, v_loc, v_delta,', 'values (a.tenant_id, (l->>''product_id'')::uuid, v_loc, v_delta,');
  if position('values (a.tenant_id,' in d) = 0 then raise exception '_apply_adjustment_core: values line not found'; end if;
  execute d;
end $$;

-- Rows already filed under the wrong company: give them to the company that owns the branch and the item.
update public.stock_adjustments s set tenant_id = l.tenant_id
  from public.locations l, public.products p
  where l.id = s.location_id and p.id = s.product_id and p.tenant_id = l.tenant_id and s.tenant_id is distinct from l.tenant_id;
