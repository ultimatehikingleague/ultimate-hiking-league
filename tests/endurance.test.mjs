import { installSeasonArchive } from './fixtures/season-archive.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('Endurance · verification, backfill, independent tiers, yearly repeats and sharing', {skip:!process.env.PGLITE_MODULE}, async()=>{
 const {PGlite}=await import(process.env.PGLITE_MODULE)
 const db=new PGlite()
 const exec=sql=>db.exec(sql)
 const get=async sql=>(await db.query('select '+sql+' as v')).rows[0].v
 const counts=()=>get("(select count(*)::int from uhl_awards.earned where hiker_id=1)")
 try{
 await installSeasonArchive(db)
 for(const name of ['20270105_uhl_champion_collection','20270107_uhl_endurance'])
   await exec(readFileSync('supabase/migrations/'+name+'.sql','utf8'))
 await exec(`insert into records(id,hiker_id,activity_date,verified,record_status,distance_km) values
 (1,1,'2025-01-03',true,'verified',250),(2,1,'2025-04-04',true,'verified_elapsed',250),
 (3,1,'2026-01-01',false,'verified_elapsed',100000),(4,1,'2026-01-01',true,'finisher',100000),
 (5,1,'2026-01-01',true,null,100000),(6,1,'2026-01-01',true,'user_submission',100000)`)
 assert.equal((await get("public.uhl_achievements('de')")).length,4)
 await exec("update uhl_awards.catalog set approval='test',published=true where instant_distance")
 assert.equal(await counts(),11)
 assert.equal(await get("(select count(*)::int from uhl_awards.catalog where instant_distance and (select count(*) from jsonb_object_keys(labels))=35)"),23)
 await exec(`insert into records(id,hiker_id,activity_date,verified,record_status,distance_km)
 values(7,1,'2026-05-01',true,'verified_admin_submission',499.99)`)
 assert.equal(await counts(),11)
 await exec("update records set distance_km=500 where id=7")
 assert.equal(await counts(),13)
 await exec("select uhl_awards.distance_backfill();select uhl_awards.distance_backfill()")
 assert.equal(await counts(),13)
 assert.equal(await get("(select count(*)::int from uhl_awards.history)"),13)
 assert.equal(await get("(select count(*)::int from public.uhl_title_stars(array[1::bigint]))"),0)
 assert.equal((await get("public.uhl_owned_award('uhl-en-c01',2025,'de')")).value,500)
 assert.equal((await get("public.uhl_owned_award('uhl-en-c01',2026,'de')")).season,2026)
 await exec("set test.uid='2'")
 await assert.rejects(get("public.uhl_owned_award('uhl-en-c01',2026,'de')"))
 await exec("set test.uid='1';update records set record_status='finisher' where id=7")
 assert.equal(await counts(),11)
 await exec("update records set record_status='verified',distance_km=100000 where id=7")
 assert.equal(await counts(),24)
 await exec("update records set activity_date='2025-05-01' where id=7")
 assert.equal(await counts(),23)
 await exec("delete from records where id=7")
 assert.equal(await counts(),11)
 }finally{await db.close()}
})
