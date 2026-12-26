-- Same scheduler as weekly rankings. Berlin is CET every 7 January.
do $$
begin
  if coalesce(current_setting('cron.timezone',true),'GMT') not in ('GMT','UTC','Etc/UTC','Etc/GMT') then
    raise exception 'Season close requires a UTC pg_cron timezone';
  end if;
end $$;
select cron.schedule('uhl-annual-close','0 23 7 1 *',$job$select uhl_hoty.close_due();$job$);
