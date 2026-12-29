import { installSeasonArchive } from './fixtures/season-archive.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const schema = readFileSync('tests/fixtures/hoty.sql','utf8')

test(
  'HOTY · eligibility, edition, ties, capped top twelve, history and corrections',
  { skip: !process.env.PGLITE_MODULE },
  async () => {
    const { PGlite } = await import(process.env.PGLITE_MODULE)
    const db = new PGlite()
    try {
      await db.exec(schema + `
   insert into records select i,1,i,i,'2027-01-01',true,'verified_admin_submission',null,'club',true,150,'20:00',3000 from generate_series(1,12)i;
  `)
      const sql = readFileSync('supabase/migrations/20261228_uhl_hoty.sql', 'utf8')
      await db.exec(sql.replaceAll('now()', "timestamptz '2028-02-01 10:00Z'"))
      const read = async (id = 'null', year = 2027) =>
        (await db.query('select public.uhl_hoty(' + year + ',' + id + ') data')).rows[0].data
      assert.deepEqual(await read(1, 2026), [])
      assert.deepEqual(await read(1, 2029), [])
      assert.equal((await read(1))[0].points, 1200)
      await db.exec(`
   update records set elevation_gain=0 where id=12;
   insert into records select 13,1,13,13,'2027-12-31',true,'verified_elapsed','official_event',null,true,175,'25:00:00',3500;
   insert into records select 14,1,13,13,'2027-12-31',true,'verified_elapsed','official_event',null,true,1,'25:00',5;
   insert into records select 20+i,i,1,1,'2027-03-01',true,'verified_admin_submission',null,'club',true,52.5,'10:00',case when i=4 then 0 else 375 end from generate_series(2,5)i;
   set role anon;
  `)
      assert.deepEqual(
        (await read()).map((a) => [a.id, a.rank, a.points]),
        [
          [1, 1, 1200],
          [3, 2, 75.5],
          [2, 2, 75.5],
          [4, 4, 68.5],
        ],
      )
      assert.equal((await read(2))[0].rank, 2)
      assert.equal((await read(1))[0].events.length, 12)
      await assert.rejects(db.query('select * from uhl_hoty.results_v1(2027)'))
      await db.exec('reset role; delete from records where id=13')
      assert.equal((await read(1))[0].points, 1175)
      await db.exec(
        "update records set verified=false where id=12; update records set time_text='00:00' where id=14",
      )
      assert.equal((await read(1))[0].count, 11)
      await db.exec(`
    update records set activity_date='2028-01-01' where id=1;
    update records set record_status='verified' where id=2;
    update records set record_source='private' where id=3;
    update records set event_distance_id=2 where id=4;
    update records set is_public=false where id=5;
    update records set elevation_gain=null where id=6;
    update records set record_type='private' where id=7;
    update records set distance_km=0 where id=8;
    update records set time_text='02:67' where id=9;
    update records set elevation_gain=-1 where id=10;
    update records set distance_km=50.01,time_text='10:00',elevation_gain=125 where id=11;
    update hikers set profile_status='paused' where id=2;
    update auth.users set banned_until='2030-01-01' where id=3;
    insert into user_bans values(encode(sha256(convert_to('4@test.invalid','UTF8')),'hex'));
  `)
      assert.equal((await read(1, 2028))[0].points, 100)
      assert.deepEqual(
        (await read()).map((a) => a.points),
        [69.51],
      )
      await db.exec('update auth.users set deleted_at=now() where id=1')
      assert.deepEqual(await read(), [])
    } finally {
      await db.close()
    }
  },
)

test(
  'HOTY · Berlin receipt, cutoff, calculator, immutable seasonal results and late personal records',
  { skip: !process.env.PGLITE_MODULE },
  async () => {
    const { PGlite } = await import(process.env.PGLITE_MODULE)
    const db = new PGlite()
    try {
      await installSeasonArchive(db)
      const get = async (sql) => (await db.query('select ' + sql + ' as x')).rows[0].x
      const read = () => get('uhl_hoty(2027,1)')
      const at = (t) => db.exec("set test.clock='2027-12-31 " + t + "Z'")
      const insert = (id, h, ref = 'null') =>
        db.exec(`insert into records(id,hiker_id,event_master_id,event_distance_id,activity_date,
   verified,record_status,is_public,distance_km,time_text,elevation_gain,created_at,season_submission_id)
   values(${id},${h},${id},${id},'2027-11-01',true,'verified_admin_submission',true,50.01,'10:00',125,'2027-01-01',${ref})`)
      await at('21:59:59')
      await insert(1, 1)
      await insert(2, 2)
      await db.exec("insert into record_submissions values (9,3,'2020-01-01','pending'); select approve_garmin_event_submission(9,9,9,150,null)")
      assert.equal((await get('uhl_hoty(2027,3)'))[0].count,1)
      await db.exec("insert into record_submissions values (7,1,'2020-01-01','pending')")
      assert.equal((await read())[0].points, 69.51)
      assert.deepEqual(
        await get('uhl_hoty_calculate(150,125,null,50.01,600)'),
        await get('uhl_hoty_calculate(150,125,5.001)'),
      )
      assert.equal((await get('uhl_hoty_calculate(150,125,5.001)')).points, (await read())[0].points)
      assert.equal((await get('uhl_hoty_calculate(500,5000,10)')).annual, 1200)
      assert.equal((await get('uhl_hoty_calculate(0,0,0)')).points, 0)
      assert.equal(await get('uhl_hoty_calculate(100,300,null,10,0)'), null)
      await at('22:00:00')
      await insert(3, 1)
      await db.exec(
        "insert into record_submissions values (8,1,'2020-01-01','pending');update record_submissions set created_at='2021-01-01' where id=8",
      )
      await insert(4, 1, 8)
      assert.equal((await read())[0].count, 1)
      assert.equal(await get('(select season_records::int from hiker_season_stats where hiker_id=1)'), 1)
      await at('22:59:59')
      assert.equal(await get('(select count(*)::int from uhl_hoty.closed where season=2027)'), 0)
      await at('23:00:00')
      await insert(5, 1, 7)
      assert.equal((await read())[0].count,2)
      assert.equal(await get('(select count(*)::int from uhl_hoty.closed where season=2027)'),0)
      await db.exec("update record_submissions set status='approved';set test.clock='2028-01-01 16:59:59Z';select uhl_hoty.close_due()")
      assert.equal(await get('(select count(*)::int from uhl_hoty.closed where season=2027)'),0)
      await db.exec("set test.clock='2028-01-01 17:00:00Z'; select uhl_hoty.close_due(); select uhl_hoty.close_due()")
      const frozen = await read()
      assert.equal(frozen[0].count, 2)
      // Accept historical evidence without changing its activity year or moving it to this season.
      await db.exec(`
        insert into records(id,hiker_id,event_master_id,event_distance_id,activity_date,
          verified,record_status,is_public,distance_km,time_text,elevation_gain)
        values (10,4,10,10,'2025-03-01',true,'verified_admin_submission',true,40,'08:00',200),
               (11,4,11,11,'2026-03-01',true,'verified_admin_submission',true,50,'10:00',400)
      `)
      assert.equal(await get('(select sum(distance_km)::int from records where verified and hiker_id=4)'),90)
      assert.equal(await get('(select count(*)::int from hiker_season_stats where hiker_id=4)'),0)
      assert.deepEqual(await get('uhl_hoty(2028,4)'),[])
      assert.deepEqual(await get('uhl_hoty(2026,4)'),[])
      await db.exec(
        "delete from records where id=1;update records set elevation_gain=3000;update events_master set title='Changed';select uhl_hoty.close_due()",
      )
      assert.deepEqual(await read(), frozen)
      assert.equal(await get('(select count(*)::int from uhl_hoty.closed where season=2027)'), 1)
      assert.equal(
        await get(
          '(select distance_rank::int from uhl_hoty.annual_positions where season=2027 and hiker_id=1)',
        ),
        1,
      )
      await db.exec(`
        insert into uhl_hoty.authorizations(season,hiker,record_id,administrator,category,evidence,reason,expected,replacement)
        select 2027,1,1,'1','technical','ticket','correct gain',s,jsonb_set(s,'{annual,0,gain}','251')
        from uhl_hoty.snapshot(2027) s;
        set role anon`)
      await assert.rejects(db.query('select public.uhl_apply_season_correction(1)'))
      await db.exec('reset role;delete from admin_users;set role authenticated')
      await assert.rejects(db.query('select public.uhl_apply_season_correction(1)'))
      await db.exec('reset role;insert into admin_users values(1);set role authenticated;select public.uhl_apply_season_correction(1)')
      await assert.rejects(db.query('select public.uhl_apply_season_correction(1)'))
      await db.exec('reset role')
      assert.equal(await get('(select count(*)::int from uhl_hoty.corrections where previous<>corrected)'),1)
      await db.exec('set role anon')
      assert.equal(await get('(select season_records::int from hiker_season_stats where hiker_id=1)'), 2)
      assert.equal((await get('uhl_hoty(2027)')).length, 3)
      await assert.rejects(db.query('select * from uhl_hoty.closed'))
    } finally {
      await db.close()
    }
  },
)

test('H1 · inaugural titles, review window, ties, rollover and authorized correction',
  { skip: !process.env.PGLITE_MODULE }, async () => {
    const { PGlite } = await import(process.env.PGLITE_MODULE)
    const db = new PGlite()
    const rows = async sql => (await db.query(sql)).rows
    const winners = () => rows(`select competition,hiker_id::int id,winning_value::float8 value
      from uhl_hoty.year_titles where season=2026 order by competition,hiker_id`)
    try {
      await installSeasonArchive(db,true)
      await db.exec(`
        update hikers set division=case id when 1 then 'silver' when 2 then 'silver'
          when 3 then 'gold' when 4 then 'platinum' else 'silver' end;
        insert into records(id,hiker_id,activity_date,verified,distance_km,elevation_gain)
          values (1,1,'2025-11-02',true,90,9000),(2,1,'2026-09-01',true,10,1500),
                 (3,2,'2026-02-01',true,100,1500),(4,3,'2026-01-01',true,50,1499),
                 (5,4,'2026-10-10',true,75,0);
        insert into records(id,hiker_id,activity_date,verified,distance_km,elevation_gain,
          event_master_id,avg_speed,division,record_status)
          values (6,5,'2026-11-01',true,20,0,6,6,'gold','verified'),
                 (7,5,'2026-11-02',true,20,0,7,6,'gold','verified');
        set test.clock='2026-12-31 21:59:59Z';
        insert into record_submissions values (8,5,now(),'pending',20);
        set test.clock='2026-12-31 22:00:00Z';
        insert into records(id,hiker_id,activity_date,verified,distance_km,elevation_gain)
          values(9,2,'2026-12-30',true,500,7000);
        set test.clock='2027-01-01 00:01:00Z';
        insert into records(id,hiker_id,activity_date,verified,distance_km,elevation_gain,
          event_master_id,avg_speed,division,record_status)
          values (10,1,'2027-01-01',true,1000,9000,10,8,'platinum','verified'),
                 (11,5,'2027-01-01',true,5,0,11,4,'silver','verified');
        update hikers set division='platinum' where id=1;
        set test.clock='2027-01-01 16:59:59Z';
        insert into records(id,hiker_id,activity_date,verified,distance_km,elevation_gain,
          event_master_id,avg_speed,division,record_status,season_submission_id)
          values (8,5,'2026-12-30',true,20,0,8,6,'gold','verified_admin_submission',8);
        select uhl_hoty.close_due();`)
      assert.deepEqual(await winners(), [])
      await db.exec(`update record_submissions set status='approved';set test.clock='2027-01-01 17:00:00Z';
        update hikers set division='gold' where id=4;
        select uhl_hoty.close_due();select uhl_hoty.close_due();`)
      const initial = [
        {competition:'gold',id:5,value:60},
        {competition:'platinum',id:4,value:75},
        {competition:'silver',id:1,value:100},
        {competition:'silver',id:2,value:100},
        {competition:'skyscraper',id:1,value:1500},
        {competition:'skyscraper',id:2,value:1500},
      ]
      assert.deepEqual(await winners(), initial)
      assert.deepEqual(await rows('select * from uhl_hoty.review_divisions'), [])
      assert.deepEqual(await rows('select km::int km from uhl_hoty.annual where season=2026 and hiker_id=1'),[{km:10}])
      await assert.rejects(db.exec("insert into uhl_hoty.annual_positions select * from uhl_hoty.annual_positions where season=2026 and hiker_id=2"),/unique/)
      await db.exec(`delete from records where id=1;
        set test.clock='2028-01-01 17:00:00Z';select uhl_hoty.close_due();`)
      assert.deepEqual(await winners(),initial)
      assert.deepEqual(await rows("select winning_value::int km from uhl_hoty.year_titles where season=2027 and competition='platinum'"),[{km:1000}])
      await db.exec(`
        insert into uhl_hoty.authorizations(season,hiker,record_id,administrator,category,evidence,reason,expected,replacement)
        select 2026,1,1,'1','technical','ticket','correct prior distance',s,
          jsonb_set(jsonb_set(jsonb_set(s,'{positions,0,inaugural_km}','99'),
          '{positions,0,division_rank}','2'),'{positions,1,division_rank}','1')
        from uhl_hoty.snapshot(2026) s;
        set role authenticated;`)
      await assert.rejects(db.query('select * from uhl_hoty.year_titles'))
      await db.exec('select public.uhl_apply_season_correction(1);reset role')
      assert.deepEqual(await winners(),initial.filter(w=>w.competition!=='silver'||w.id!==1))
      await assert.rejects(db.query('select public.uhl_apply_season_correction(1)'),/Stale/)
    } finally { await db.close() }
  })

test('H1 · transitions, early January entry, inactive profile and Skyscraper minimum',
  { skip: !process.env.PGLITE_MODULE }, async () => {
    const { PGlite } = await import(process.env.PGLITE_MODULE)
    const db = new PGlite()
    try {
      await installSeasonArchive(db,true)
      for (const [from, ranks, expected] of [
        ['silver', 'ppp', 'gold'], ['silver', 'gg', 'silver'], ['gold', 'ppp', 'platinum'],
        ['gold', 'sssss', 'silver'], ['gold', 'ssssg', 'gold'],
        ['platinum', 'sgsgs', 'gold'], ['platinum', 'ggggp', 'platinum'],
      ]) {
        const recent = [...ranks].map(c => ({s:'silver',g:'gold',p:'platinum'})[c])
        const result = await db.query('select uhl_hoty.review_step($1,$2) next', [from, recent])
        assert.equal(result.rows[0].next, expected)
      }
      await db.exec(`
        update hikers set profile_status='paused' where id=2;
        insert into records(id,hiker_id,verified,activity_date,distance_km,elevation_gain)
          values(1,1,true,'2026-10-01',23,1499),(2,2,true,'2026-11-01',1000,5000),
          (3,1,true,'2027-01-01',50,2000);
        update hikers set division='platinum' where id=1;
        set test.clock='2027-01-09 12:00Z';
        select uhl_hoty.close_due();`)
      assert.deepEqual((await db.query('select competition,winning_value::int km from uhl_hoty.year_titles')).rows,
        [{competition:'gold',km:23}])
      await db.exec('set role anon')
      await assert.rejects(db.query('select * from uhl_hoty.review_divisions'))
    } finally { await db.close() }
  })

test('H · catalogue visibility, combined evidence, access to sharing and corrections', {skip:!process.env.PGLITE_MODULE}, async()=>{
 const {PGlite}=await import(process.env.PGLITE_MODULE)
 const db=new PGlite()
 try{
  await installSeasonArchive(db)
  const read=async(expr)=>(await db.query('select '+expr+' as result')).rows[0].result
  const labels=Object.fromEntries('de en fr nl it es pl cs da nb hu sv is pt el fi sl sk et lt lv sr ro bg hr ca lb ga mt tr rm cnr nn uk ru'.split(' ').map(l=>[l,{title:l,description:'Demo',requirements:'20 km + 200 m'}]))
  await db.exec(`
   insert into records(id,hiker_id,activity_date,distance_km,elevation_gain,verified) values(1,1,'2026-03-02',20,200,true);
   update hikers set total_km=100 where id in (1,2);
   select uhl_weekly_rankings_private.refresh('2026-12-28 00:00Z',true);
   insert into uhl_awards.catalog(code,category,difficulty,scope,thresholds) values('draft','endurance',1,'lifetime','{"km":1}');
  `)
  assert.equal(Number(await read('(select count(*) from uhl_weekly_rankings_private.positions where division_rank=1)')),2)
  await db.query(`insert into uhl_awards.catalog(code,category,difficulty,scope,thresholds,labels,emblem,overlay,approval,published)
   values('pair','versatility',2,'lifetime','{"km":20,"gain":200}',$1,'/awards/a.png','/awards/b.webp','test',true)`,[JSON.stringify(labels)])
  await db.exec("set test.uid='';set role anon")
  const guest=await read("public.uhl_achievements('de')")
  assert.equal(guest.length,1)
  assert.equal('holders' in guest[0],false)
  assert.equal('total' in guest[0],false)
  assert.equal(guest[0].rarity,1)
  assert.equal(guest[0].progress,null)
  const owned="public.uhl_owned_award('pair',0,'de',true)"
  await assert.rejects(read(owned))
  await db.exec("reset role;set test.uid='2';set role authenticated")
  await assert.rejects(read(owned))
  await assert.rejects(read("public.uhl_achievements('de',1,true)"))
  await db.exec("reset role;set test.uid='1';set role authenticated")
  const unread=async()=>(await read("public.uhl_achievements('de',1,true)"))[0].awards[0].unread
  assert.equal(await unread(),true)
  assert.equal((await read(owned)).title,'de')
  assert.equal(await unread(),false)
  await db.exec('reset role;select uhl_awards.backfill();update records set elevation_gain=199 where id=1')
  await assert.rejects(read(owned))
  await db.exec('update records set elevation_gain=200 where id=1')
  assert.equal(await unread(),true)
  assert.equal(Number(await read('(select count(*) from uhl_awards.history)')),2)
 }finally{await db.close()}
})

test('H5 · pending review delays closure and last decision retries even past 8 January',
 {skip:!process.env.PGLITE_MODULE}, async()=>{
  const {PGlite}=await import(process.env.PGLITE_MODULE)
  const db=new PGlite()
  const check=async()=> (await db.query('select public.uhl_season_closed(2026) done')).rows[0].done
  try {
    await installSeasonArchive(db,true)
    await db.exec(`
      insert into records(id,hiker_id,activity_date,verified,distance_km,elevation_gain) values(1,1,'2026-10-01',true,60,1500);
      set test.clock='2026-12-31 21:59:59Z';
      insert into record_submissions values (1,1,now(),'pending',10,'2026-12-31'),(2,1,now(),'pending',10,'2027-01-01');
      insert into record_corrections values(1,'pending','2026-12-31 21:59:59Z',null);
      set test.clock='2026-12-31 22:00Z';
      insert into record_submissions values(3,1,now(),'pending',10,'2026-12-31');
      set test.clock='2027-01-01 17:00Z'; select uhl_hoty.close_due();`)
    assert.equal(await check(),false)
    await db.exec(`set test.clock='2027-01-09 10:00Z';
      update hikers set division='platinum' where id=1;
      update record_corrections set status='rejected'; select uhl_hoty.close_due();`)
    assert.equal(await check(),false)
    await db.exec(`insert into records(id,hiker_id,activity_date,verified,distance_km,elevation_gain,season_submission_id)
      values(2,1,'2026-12-31',true,10,0,1);
      update record_submissions set status='approved' where id=1;`)
    assert.equal(await check(),true)
    await db.exec('select uhl_hoty.close_due()')
    assert.deepEqual((await db.query("select competition,winning_value::int as v from uhl_hoty.year_titles where season=2026 order by competition")).rows,
      [{competition:'gold',v:70},{competition:'skyscraper',v:1500}])
  }finally{await db.close()}
})
