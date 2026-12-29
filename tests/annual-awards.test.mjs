import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { installSeasonArchive } from './fixtures/season-archive.mjs'

test('Annual Awards – cut, eligibility, shared wins, archive and corrections', {skip:!process.env.PGLITE_MODULE}, async()=>{
 const {PGlite}=await import(process.env.PGLITE_MODULE)
 const db=new PGlite()
 const exec=s=>db.exec(s)
 const val=async s=>(await db.query('select '+s+' v')).rows[0].v
 const win=(id,y=2026)=>val("(select array_agg(hiker_id::int order by hiker_id) from uhl_awards.earned where code='uhl-aa-"+id+"' and season="+y+")")
 try{
 await installSeasonArchive(db)
 await exec("alter table record_submissions add column proof_image_url text, add column garmin_source_key text;alter table hikers add column gender text default 'M';alter table records add column time_hours numeric,add column external_activity_id text;update hikers set gender='W' where id in (3,4)")
 for(const file of ['20270105_uhl_champion_collection','20270107_uhl_endurance','20270108_uhl_mountaineering','20270109_uhl_annual_awards'])
 await exec(readFileSync('supabase/migrations/'+file+'.sql','utf8').replaceAll('statement_timestamp()', "current_setting('test.clock')::timestamptz"))
 await exec("update uhl_awards.catalog set approval='LOCAL',published=true where category='annual'")
 const add="insert into records(id,hiker_id,activity_date,distance_km,elevation_gain,time_text,event_master_id,verified,record_status,external_activity_id) values "
 await exec(add+`(100,1,'2025-02-01',5000,10000,'500:00',null,true,'verified',null),
 (101,1,'2026-02-01',102.5,1500,'20:00',1,true,'verified','a'),
 (102,1,'2026-02-01',102.5,1500,'20:00',1,true,'verified','a'),
 (103,2,'2026-03-01',102.52,1500,'20:00',null,true,'verified',null),
 (104,3,'2026-04-01',99.99,300,'01:00',null,true,'verified',null),
 (105,3,'2026-04-02',10,500,'00:00',null,true,'verified',null),
 (106,3,'2026-04-03',7,5000,null,null,true,'verified',null),
 (107,4,'2026-04-01',60,330,'12:00',2,true,'verified',null),
 (108,4,'2026-04-02',40,200,'11:00',2,true,'verified',null),
 (109,5,'2026-04-01',900,8000,'11:00',null,true,'verified',null),
 (110,2,'2026-05-01',800,8000,'11:00',null,true,'pending',null),
 (111,1,'2026-06-01',900,8000,'11:00',null,false,'verified',null)`)
 await exec(`insert into record_submissions(id,hiker_id,status,activity_date) values(1,2,'pending','2026-12-01');
 set test.clock='2026-12-31 22:00Z';`+add+"(112,1,'2026-12-31',900,8000,'01:00',null,true,'verified',null)")
 await exec("set test.clock='2026-12-31 23:00Z';update auth.users set deleted_at=now() where id=2;update hikers set claimed_profile=false,gender='W',country='FR',division='silver' where id=2;update hikers set claimed_by_user_id=4 where id=5;"+add+"(113,1,'2027-01-01',1000,8000,'100:00',null,true,'verified',null)")
 await exec("set test.clock='2027-01-01 16:59:59Z';select uhl_hoty.close_due()")
 assert.equal(await win('b03'),null)
 await exec("set test.clock='2027-01-01 17:00Z';select uhl_hoty.close_due()")
 assert.equal(await win('b03'),null)
 await exec("update record_submissions set status='rejected' where id=1")
 assert.deepEqual(await win('b03'),[2])
 assert.deepEqual(await win('d01'),[1,2])
 assert.deepEqual(await win('d02'),[4])
 assert.deepEqual(await win('d03'),[1])
 assert.deepEqual(await win('d04'),[4])
 assert.equal(Number(await val('(select events_speed from uhl_awards.year_scores where h=4)')),4.35)
 assert.equal(await val("has_function_privilege('authenticated','uhl_awards.correct_scores(int,bigint,jsonb,jsonb,text)','execute')"),false)
 assert.equal(await val("has_table_privilege('anon','uhl_awards.year_scores','select')"),false)
 assert.deepEqual(await win('d05'),[2])
 assert.equal(await win('d06'),null)
 assert.deepEqual(await win('c01'),[1,2])
 assert.deepEqual(await win('e01'),[3])
 assert.deepEqual(await win('f04'),[3])
 assert.deepEqual(await win('f05'),[1,2])
 assert.equal(await val('(select editions from uhl_awards.year_scores where h=4)'),1)
 assert.equal(await val('(select climb::int from uhl_awards.year_scores where h=3)'),50)
 assert.equal(await val('(select overall::text::numeric from uhl_awards.year_scores where h=1)')*1,5.13)
 assert.equal(await win('a01'),null)
 assert.equal(await val("(select count(*)::int from uhl_awards.year_scores where season=2026)"),4)
 const before=await val('(select count(*) from uhl_awards.history)')
 await exec("select uhl_hoty.close_due();select uhl_awards.rank_year(2026,'retry')")
 assert.equal(await val('(select count(*) from uhl_awards.history)'),before)
 await exec("select uhl_awards.correct_scores(2026,3,to_jsonb(s),to_jsonb(s)||jsonb_build_object('country','AT'),'authorized') from uhl_awards.year_scores s where h=3")
 assert.deepEqual(await win('e01'),[2])
 await exec("select uhl_awards.correct_scores(2026,4,to_jsonb(s),to_jsonb(s)||jsonb_build_object('country','AT'),'authorized') from uhl_awards.year_scores s where h=4")
 assert.equal(await win('e01'),null)
 await exec("insert into records(id,hiker_id,activity_date,distance_km,elevation_gain,time_text,event_master_id,event_distance_id,verified,record_status) values(114,1,'2027-01-01',150,500,'30:00',1,1,true,'verified_elapsed');set test.clock='2028-01-01 17:00Z';select uhl_hoty.close_due()")
 assert.deepEqual(await win('a01',2027),[1])
 assert.deepEqual(await win('d01',2027),[1])
 assert.deepEqual(await win('d01'),[1,2])
 }finally{await db.close()}
})
