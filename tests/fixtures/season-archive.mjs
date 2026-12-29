import { readFileSync } from 'node:fs'
const schema = readFileSync('tests/fixtures/hoty.sql', 'utf8')
export async function installSeasonArchive(db, titlesOnly = false) {
  await db.exec(
    schema +
      `
   set test.clock='2026-12-01 00:00:00Z';
   alter table events_master add column event_date date, add column country_code text default 'DE';
   alter table hikers add column profile_image text, add column total_km numeric, add column division text default 'gold';
   alter table records add column division text, add column avg_speed numeric, add column event_id bigint, add primary key(id),add column created_at timestamptz default now();
   create schema uhl_reviews_private;
   create table uhl_reviews_private.self_submitted_records(record_id int, submission_id int);
   create table record_submissions(id bigint,hiker_id bigint,created_at timestamptz,status text,distance_km numeric default 50, activity_date date,event_master_id bigint);
   create table record_corrections(record_id bigint,status text,created_at timestamptz,activity_date date);
   create table admin_users(user_id int);
   insert into admin_users values (1);
   create function auth.uid() returns integer language sql as $$select nullif(current_setting('test.uid',true),'')::int$$;
   set test.uid='1';
   create function approve_garmin_event_submission(p_id bigint,p_event_master_id bigint,p_event_distance_id bigint,numeric,text)
   returns void language plpgsql as $$
   declare submission record_submissions%rowtype;
   begin
    select * into strict submission from record_submissions where id=p_id;
    insert into public.records (hiker_id,event_master_id,event_distance_id,is_public,distance_km,
  id,activity_date,verified,record_status,time_text,elevation_gain)
    values(submission.hiker_id, p_event_master_id, p_event_distance_id, true, submission.distance_km,
  9,'2027-11-01',true,'verified_admin_submission','10:00',125);
   end $$;
   create view hiker_season_stats as select hiker_id::bigint hiker_id,2027 season_year,0::numeric season_km,
  0::numeric season_elevation_gain,0::bigint season_records from records;
   grant select on hiker_season_stats to anon;
  `,
  )
  if (!titlesOnly) await db.exec(
    readFileSync('supabase/migrations/20261221_weekly_rankings.sql', 'utf8')
      .split('create function uhl_weekly_rankings_private.refresh')[0]
      .replace('begin;', ''),
  )
  const clock = "current_setting('test.clock')::timestamptz"
  for (const file of [
    '20261228_uhl_hoty',
    '20261229_uhl_season_close',
    '20270102_uhl_year_titles',
    '20270106_uhl_season_deadline',
    ...(titlesOnly ? [] : ['20270103_uhl_weekly_leaders', '20270104_uhl_achievements']),
  ]) {
    await db.exec(
      readFileSync('supabase/migrations/' + file + '.sql', 'utf8')
        .replace(/-- Scheduler[\s\S]*$/, 'commit;')
        .replaceAll('now()', clock)
        .replaceAll('statement_timestamp()', clock),
    )
  }
}
