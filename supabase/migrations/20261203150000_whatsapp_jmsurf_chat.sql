-- WhatsApp through JMSURF CHAT (built in, like JMSURF PAY): the company links its own WhatsApp number by scanning
-- a QR code; the app server sends through the CHAT partner API (messaging.js, tenant "garage-<tenant id>").
-- wa_mode 'chat'; wa_chat_phone = the linked number, refreshed by the app server (never typed by the company).
alter table public.tenant_messaging drop constraint if exists tenant_messaging_wa_mode_check;
alter table public.tenant_messaging add constraint tenant_messaging_wa_mode_check check (wa_mode in ('off', 'platform', 'own', 'chat'));
alter table public.tenant_messaging add column if not exists wa_chat_phone text;

create or replace function public.get_messaging_settings()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare _t uuid := public.current_user_tenant_id(); m public.tenant_messaging%rowtype; s public.tenant_sms_settings%rowtype; p jsonb;
begin
  if auth.uid() is null or _t is null then return null; end if;
  select * into m from public.tenant_messaging where tenant_id = _t;
  select * into s from public.tenant_sms_settings where tenant_id = _t;
  select value into p from public.platform_settings where key = 'messaging';
  return jsonb_build_object(
    'sms_mode', coalesce(m.sms_mode, 'off'),
    'sms_sender_id', coalesce(m.sms_sender_id, ''),
    'has_sms_key', coalesce(m.sms_api_key, '') <> '',
    'sms_provider', coalesce(m.sms_provider, 'sendbulksms'),
    'sms_account', coalesce(m.sms_account, ''),
    'sms_preferred', coalesce(m.sms_preferred, 'jmsurf'),
    'wa_mode', coalesce(m.wa_mode, 'off'),
    'has_wa_key', coalesce(m.wa_api_key, '') <> '',
    'wa_chat_phone', coalesce(m.wa_chat_phone, ''),
    'auto_receipt_sms', coalesce(m.auto_receipt_sms, false),
    'auto_receipt_whatsapp', coalesce(m.auto_receipt_whatsapp, false),
    'platform_sms_available', coalesce((p->>'sms_enabled')::boolean, false) and coalesce(p->>'sendbulksms_api_key', '') <> '',
    'platform_wa_available', coalesce((p->>'wa_enabled')::boolean, false) and coalesce(p->>'apiwap_api_key', '') <> '',
    'sms_units', coalesce(s.balance_units, 0),
    'sms_price', coalesce(s.price_per_sms, nullif(p->>'price_per_sms', '')::numeric, 1.5),
    'sms_total_sent', coalesce(s.total_sent, 0)
  );
end $$;
revoke all on function public.get_messaging_settings() from public, anon;
grant execute on function public.get_messaging_settings() to authenticated;

create or replace function public.save_messaging_settings(p_sms_mode text, p_sms_api_key text, p_sms_sender_id text, p_wa_mode text, p_wa_api_key text, p_auto_receipt_sms boolean default false, p_auto_receipt_whatsapp boolean default false)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare _uid uuid := auth.uid(); _t uuid := public.current_user_tenant_id(); _sender text := nullif(trim(coalesce(p_sms_sender_id, '')), '');
begin
  if _uid is null or _t is null then raise exception 'Sign in first'; end if;
  if not (public.has_role(_uid, 'admin') or public.has_role(_uid, 'manager')) then raise exception 'Only the owner or a manager can change messaging'; end if;
  if p_sms_mode not in ('off', 'platform', 'own') or p_wa_mode not in ('off', 'platform', 'own', 'chat') then raise exception 'Unknown option'; end if;
  if _sender is not null and _sender !~ '^[A-Za-z0-9 _.-]{1,11}$' then raise exception 'Sender ID: up to 11 letters or numbers'; end if;
  insert into public.tenant_messaging as tm (tenant_id, sms_mode, sms_api_key, sms_sender_id, wa_mode, wa_api_key, auto_receipt_sms, auto_receipt_whatsapp, updated_at, updated_by)
  values (_t, p_sms_mode, nullif(trim(p_sms_api_key), ''), _sender, p_wa_mode, nullif(trim(p_wa_api_key), ''), coalesce(p_auto_receipt_sms, false), coalesce(p_auto_receipt_whatsapp, false), now(), _uid)
  on conflict (tenant_id) do update set
    sms_mode = excluded.sms_mode,
    sms_api_key = case when p_sms_api_key is null then tm.sms_api_key else nullif(trim(p_sms_api_key), '') end,
    sms_sender_id = excluded.sms_sender_id,
    wa_mode = excluded.wa_mode,
    wa_api_key = case when p_wa_api_key is null then tm.wa_api_key else nullif(trim(p_wa_api_key), '') end,
    auto_receipt_sms = excluded.auto_receipt_sms,
    auto_receipt_whatsapp = excluded.auto_receipt_whatsapp,
    updated_at = now(), updated_by = _uid;
  return public.get_messaging_settings();
end $$;
revoke all on function public.save_messaging_settings(text, text, text, text, text, boolean, boolean) from public, anon;
grant execute on function public.save_messaging_settings(text, text, text, text, text, boolean, boolean) to authenticated;
