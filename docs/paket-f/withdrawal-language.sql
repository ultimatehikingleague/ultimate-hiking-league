-- Optional preparation only. Enable UHL_WITHDRAWAL_LANGUAGE=1 after application.
-- Preserve original request language for asynchronous receipt retries.
begin;
alter table public.shop_withdrawals add column if not exists mail_locale text;
commit;
