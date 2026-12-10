begin;

-- Supabase provides this built-in extension. Do not silently schedule an
-- incorrect local time if the project's scheduler timezone changes.
create extension if not exists pg_cron with schema pg_catalog;
do $$
begin
  if coalesce(current_setting('cron.timezone', true),'GMT') not in ('GMT','UTC','Etc/UTC','Etc/GMT') then
    raise exception 'Weekly ranking schedule requires a UTC pg_cron timezone';
  end if;
end $$;

select cron.schedule(
  'uhl-weekly-rankings',
  '0 22,23 * * 0',
  $job$select uhl_weekly_rankings_private.refresh();$job$
);
-- The release opens with a real, explicitly labelled partial-week comparison.
select uhl_weekly_rankings_private.refresh(clock_timestamp(), true);
commit;
