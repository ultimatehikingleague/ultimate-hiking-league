import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync as read } from 'node:fs'
import { installSeasonArchive } from './fixtures/season-archive.mjs'

test(
  'Exploration: countries, series, cumulative distances and replay',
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
insert into events_master(id,title,city,country_code,event_date) select i,'Hike '||i,'Town','AT','2022-01-01' from generate_series(15,501)i;
insert into uhl_reviews_private.editions select id,id from events_master;
insert into events(id,event_name,location,country,event_type,event_date) values (100,'Hike 15','Town','AT',null,'2022-01-01'),(101,'Hike 16','Town','AT',null,'2022-01-01'),(102,'Hike 17','Wrong','AT',null,'2022-01-01');
insert into events_master values(502,'Hike 16','2022-01-01','AT','Town',null);
insert into uhl_reviews_private.editions values(502,502);
insert into records(id,hiker_id,activity_date,distance_km,verified,record_status,event_master_id)
select 10000+i,1,'2022-01-01',10,true,'verified',i from generate_series(1,500)i;
insert into records(id,hiker_id,activity_date,distance_km,verified,record_status,custom_country)
select 20000+i,1,'2022-01-01',100,true,'verified',cc from unnest(string_to_array('AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM TR UA VA XK',' ')) with ordinality t(cc,i);
insert into records(id,hiker_id,activity_date,distance_km,verified,record_status,event_id)
values (601,2,'2022-01-01',50,true,'verified',100),(602,2,'2022-01-01',50,true,'verified',101),(603,2,'2022-01-01',20,true,'verified',102);
insert into records(id,hiker_id,activity_date,distance_km,verified,record_status,custom_country,event_master_id,external_activity_id)
values (604,2,'2022-01-01',50,true,'verified','DE',15,null),(605,2,'2022-01-01',50,true,'verified','DE-NL',null,null),
(606,2,'2022-01-01',50,true,'verified',null,null,null),(607,2,'2022-01-01',50,true,'verified','US',null,null),
(608,2,'2022-01-01',50,false,'verified','IT',null,null),(609,2,'2022-01-01',50,true,'pending','IT',null,null),
(2656,2,'2022-01-01',399,true,'verified','TR',50,null),
(620,3,'2022-01-01',50,true,'verified','Deutschland',null,'abc'),(621,3,'2022-01-01',50,true,'verified','DE',null,'abc'),
(622,3,'2023-01-01',49.99,true,'verified','Germany',null,null);
insert into uhl_reviews_private.series values(19,'Example Trail','Mallorca');
update events_master set brand='Example',country_code='ES' where id=19;
insert into events values(109,'Example Trail 2022','Mallorca, Spain','ES',null,'2022-01-01','Example'),
 (110,'Test','Virtual, Germany','DE',null,'2022-01-01','Test');
insert into records(id,hiker_id,activity_date,distance_km,verified,record_status,event_id)
values(631,4,'2022-01-01',10,true,'verified',109),(632,4,'2022-01-01',100,true,'verified',110);
update events_master set format='virtual' where id=18;
insert into records(id,hiker_id,activity_date,distance_km,verified,record_status,custom_country,event_master_id)
values(623,4,'2022-01-01',100,true,'verified',null,18);
`)
      const existing = () => rows("select * from uhl_awards.history where code not like 'uhl-ex-%' order by hiker_id,code,season")
      const before = await existing()
      const totals = await rows('select * from hiker_season_stats order by hiker_id,season_year')
      await migrate('14_uhl_exploration')
      await sql("update uhl_awards.catalog set published=true where category='exploration';select uhl_awards.backfill_exploration()")
      const awards = () => rows("select * from uhl_awards.history where code like 'uhl-ex-%' order by hiker_id,code,season")
      const wins = await awards()
      assert.equal(wins.length,13)
      assert(wins.every(r=>r.hiker_id==1 && r.season==0 && !r.revoked_at))
      await sql('select uhl_awards.backfill_exploration()')
      assert.deepEqual(await awards(),wins)
      assert.deepEqual(await existing(),before)
      assert.deepEqual(await rows('select * from hiker_season_stats order by hiker_id,season_year'),totals)
      const progress = async h => (await rows("select progress::float p from uhl_awards.exploration("+h+") where code like '%01' order by code")).map(r=>r.p)
      assert.deepEqual(await progress(2),[.2,.04,.1])
      assert.deepEqual(await progress(3),[.2,0,0])
      assert.deepEqual(await progress(4),[.2,.08,0])
      await sql("update records set custom_country='TR' where id=623;update records set distance_km=50 where id=622")
      assert.deepEqual(await progress(3),[.2,0,.1])
      assert.deepEqual(await progress(4),[.4,.08,.1])
      await sql('update uhl_reviews_private.editions set series_id=18 where event_id=19')
      assert.deepEqual(await progress(4),[.4,.04,.1])
      for(const x of ['null',"'Deutschland'","'XX'"])await assert.rejects(sql("insert into record_submissions(id,submission_type,country) values(900,'private',"+x+")"),/Select a country/)
      await sql("insert into record_submissions(id,submission_type,country) values(900,'private','US')")
      assert.equal((await rows("select count(*)::int n from uhl_awards.catalog c cross join lateral jsonb_each(c.labels) where category='exploration'"))[0].n,455)
    } finally {await db.close()}
  },
)
