import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as read } from 'node:fs'
import { installSeasonArchive } from './fixtures/season-archive.mjs'

test(
  'Moderation: partial decisions, evidence, immutable imports and rollback',
  { skip: !process.env.PGLITE_MODULE },
  async () => {
    const { PGlite } = await import(process.env.PGLITE_MODULE)
    const db = new PGlite()
    const sql = (s) => db.exec(s)
    const migrate = (name) =>
      sql(read('supabase/migrations/202701' + name + '.sql', 'utf8'))
    const rows = async (s) => (await db.query(s)).rows
    try {
      await installSeasonArchive(db)
      await migrate('05_uhl_champion_collection')
      await migrate('07_uhl_endurance')
      await migrate('08_uhl_mountaineering')
      await sql(`alter table record_submissions add column proof_image_url text, add column garmin_source_key text;
 alter table hikers add column gender text,add column hide_private_records boolean;
 alter table records add column time_hours numeric,add column external_activity_id text;`)
      await migrate('09_uhl_annual_awards')
      await migrate('10_uhl_personal_bests')
      await migrate('11_uhl_performance')
      await migrate('12_uhl_single_record_eligibility')
      await migrate('13_uhl_dedication')
      await sql(`
alter table records add column custom_country text, add column custom_title text;
alter table record_submissions add column country text, add column submission_type text,add column activity_name text;
alter table events_master add column city text, add column format text;
create table public.events(id bigint primary key,event_name text,location text,country text,event_type text,event_date date);
create table uhl_reviews_private.editions(event_id bigint primary key,series_id bigint);
alter table events_master add column brand text,add column country text;
alter table events add column organizer text;
alter table records add column custom_location text;
alter table record_submissions add column location text;
create table uhl_reviews_private.series(id bigint primary key,name text,locality text);
update uhl_awards.catalog set published=true where category='dedication';
create schema storage;
create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
alter table record_submissions add column actual_distance_km numeric, add column user_id int,add column elapsed_time_text text,add column elevation_gain numeric,add column record_source text;
alter table records add column garmin_verified boolean default false,add column custom_description text,add column is_corrected boolean default false;
create table garmin_record_attributions(record_id bigint,device_model text);
alter table record_corrections add column id bigint,add column user_id int,add column hiker_id int,add column activity_name text, add column location text,add column country text,add column admin_note text,add column reviewed_at timestamptz,add column description text, add column official_distance_km numeric,add column actual_distance_km numeric,add column proposed_time_text text,add column elevation_gain numeric,add column record_source text;
set test.clock='2026-12-30 17:00Z';
update events_master set event_date='2026-12-12', country_code='DE',city='Hamburg' where id=1;
update event_distances set distance_km=20 where id=1;
insert into uhl_reviews_private.editions values(1,1);
insert into records(id,hiker_id,activity_date,distance_km,time_text,time_hours,avg_speed,elevation_gain,record_source,verified,record_status,garmin_verified,is_public,custom_title,custom_country)
select i,1,'2026-12-12',21.80,'07:16',7.27,3,113,case when i=1 then 'Garmin' else 'private' end,true,'verified_admin_submission',i=1,true,'Wintertour','DE' from generate_series(1,4)i;
insert into record_corrections(id,record_id,hiker_id,user_id,status,activity_name,created_at)
select i,i,1,1,'pending','Vorschlag','2026-12-30' from generate_series(1,4)i;
insert into record_submissions(id,hiker_id,user_id,submission_type,proof_image_url) values(33,1,1,'private','test');
insert into uhl_reviews_private.self_submitted_records values(3,33);
`)
      const guards=read('supabase/migrations/20261120_garmin_publication.sql','utf8')
      await sql(guards.slice(guards.indexOf('create function public.protect_garmin_record'),guards.indexOf('create function public.publish_garmin_activity')))
      const check=read('supabase/migrations/20261122_garmin_publication_rounding.sql','utf8')
      await sql(check.slice(check.indexOf('create or replace function public.check_garmin_record_correction'))+
       'create trigger check_garmin_record_correction before insert or update on record_corrections for each row execute function check_garmin_record_correction();')
      await migrate('14_uhl_exploration')
      await sql(read('supabase/migrations/20270116_uhl_record_moderation.sql','utf8').replaceAll('now()',"current_setting('test.clock')::timestamptz"))
      await sql("update uhl_awards.catalog set published=true where category='exploration'")
      const stats=async()=> (await rows("select s from jsonb_array_elements(uhl_personal_bests(1)->'stats') s where s->>'season'='0'"))[0].s
      const totals=await stats()
      const decide=(id,patch)=>db.query("select uhl_decide_correction($1,uhl_correction_context($1)->>'version',$2,'Test',true)",[id,JSON.stringify(patch)])
      const rec=async()=> (await rows('select * from records where id=1'))[0]
      await sql("alter table hikers add column name text;update hikers set display_name='  ',name='Test Name',profile_image='test.png' where id=1")
      assert.deepEqual(await rows("select * from uhl_correction_profiles()"),[{id:1,display_name:'Test Name',profile_image:'test.png'}])
      await sql("update hikers set display_name='Test Profil' where id=1")
      assert.equal((await rows("select uhl_correction_context(1)->>'name' as name"))[0].name,'Test Profil')
      const before=await rec()
      assert.equal((await rows('select uhl_hoty.pending_review(2026) pending'))[0].pending,true)
      await sql("set test.uid='2'")
      assert.equal((await rows('select * from uhl_correction_profiles()')).length,0)
      await assert.rejects(decide(1,{custom_title:'X'}),/Admin/)
      await sql("set test.uid='1'")
      await assert.rejects(decide(1,{distance_km:20}),/geschützt/)
      await assert.rejects(decide(1,{event_master_id:1,event_distance_id:2}))
      await assert.rejects(sql('update records set event_master_id=1 where id=1'),/immutable/)
      await assert.rejects(sql("select uhl_decide_correction(1,'old','{}','',true)"),/Stand/)
      const event={event_master_id:1,event_distance_id:1}
      await decide(1,event)
      assert.deepEqual(await rec(),{...before,...event,record_type:'official_event',is_corrected:true})
      assert.deepEqual(await stats(),{...totals,editions:1,ev:3})
      await assert.rejects(decide(1,event))
      await sql("insert into record_corrections(id,record_id,hiker_id,user_id,status) values(5,1,1,1,'pending')")
      await decide(5,{event_master_id:null,event_distance_id:null})
      assert.deepEqual(await rec(),{...before,is_corrected:true})
      assert.deepEqual(await stats(),totals)
      await decide(2,{custom_location:'Bremen'})
      assert.deepEqual(await rows('select custom_location,time_text,custom_title from records where id=2'),[{custom_location:'Bremen',time_text:'07:16',custom_title:'Wintertour'}])
      assert.equal((await rows("select uhl_correction_context(3)->'submission'->>'proof_image_url' proof"))[0].proof,'test')
      await decide(3,event)
      assert.equal((await rows("select max(progress) p from uhl_awards.exploration(1) where unit='series'"))[0].p>0,true)
      assert.equal((await rows("select max(progress) p from uhl_awards.dedication(1) where unit='dedication_events'"))[0].p>0,true)
      await decide(4,{custom_country:null})
      assert.equal((await rows('select count(*)::int n from records'))[0].n,4)
      assert.equal((await rows('select uhl_hoty.pending_review(2026) pending'))[0].pending,false)
      await sql("set test.clock='2027-01-01 10:00Z';insert into records(id,hiker_id,activity_date,distance_km,time_text,time_hours,avg_speed,elevation_gain,record_source,verified,record_status,garmin_verified,is_public) values(6,1,'2027-01-01',51,'10:00',10,5.1,500,'Garmin',true,'verified_admin_submission',true,true);insert into record_corrections(id,record_id,hiker_id,user_id,status) values (6,6,1,1,'pending');update event_distances set distance_km=50 where id=2")
      const hoty=()=>rows('select record_id from uhl_hoty.results_v1(2027) where record_id=6')
      assert.equal((await hoty()).length,0)
      await decide(6,{event_master_id:2,event_distance_id:2})
      assert.equal((await hoty()).length,1)
    }finally{await db.close()}
  })
