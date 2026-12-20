-- Platform campaigns: Promotion (only people who agreed to marketing, with unsubscribe / Reply STOP) or
-- Service notice (maintenance, billing, security, terms: everyone in the audience). Data Protection Act 2019 s.37,
-- Data Protection (General) Regulations 2021 reg 15. Older campaigns count as promotions.
alter table public.platform_campaigns add column if not exists purpose text not null default 'promotion';
alter table public.platform_campaigns drop constraint if exists platform_campaigns_purpose_check;
alter table public.platform_campaigns add constraint platform_campaigns_purpose_check check (purpose in ('promotion', 'service'));
