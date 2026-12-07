-- 2026-12-07 (device fixes, POS 20261207110000 counterpart): the platform owner is never locked out inside a company.
--
-- Here super_admin only counts on the super admin address (has_role -> platform_context()), so inside a company
-- the platform owner works as that company's admin (switch_company / Open company adds them as an admin member).
-- A scan of every function and policy found one place that refused them there: tenants_update only let the
-- company's OWN login (owner_user_id) change the company row, so Settings -> business name, logo and favicon did
-- nothing (no error, no change) for the platform owner and for any other admin of the company.
--
-- Company admins may now update their own company row. What only the platform owner may change stays guarded by
-- the existing BEFORE UPDATE triggers: guard_tenant_changes (status, archive, owner, activation fee) and
-- tenants_terms_guard (terms acceptance and marketing consent). Closing the account stays owner-only.
DROP POLICY IF EXISTS tenants_update_company_admin ON public.tenants;
CREATE POLICY tenants_update_company_admin ON public.tenants
  FOR UPDATE TO authenticated
  USING (id = public.current_user_tenant_id() AND public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (id = public.current_user_tenant_id() AND public.has_role(auth.uid(), 'admin'::public.app_role));
